# VOID HORIZON restart helper (docs/UPDATES.md). Packaged as resources\update-helper.ps1
# and listed in every signed release manifest. The app starts it hidden, from the verified
# folder, only after the owner chose Restart or Use previous version, then quits normally.
#
# 1. Wait for that VOID HORIZON process (and every process from the install folder) to exit.
# 2. Point the "current" junction at app-<Version> and start it.
# 3. If that version does not report a successful start (update-started.json) within the
#    timeout, stop it, point "current" back and start the previous version again.
# 4. Report the outcome in update-result.json; keep the active and previous versions.
# BUG-156: with -Token (apps from 0.1.34 on) the app starts this helper before it closes and waits for
# update-helper-ready.json; the helper switches only if the app left update-go.json as it really quit, and stands
# down on update-helper-cancel.json. Without -Token it behaves as before (started at quit by older apps).
# It never touches the browser profile, shortcuts or anything outside the install folder.
param(
    [Parameter(Mandatory = $true)][string]$InstallRoot,
    [Parameter(Mandatory = $true)][string]$Version,
    [ValidateSet('update', 'rollback')][string]$Mode = 'update',
    [Parameter(Mandatory = $true)][int]$ParentPid,
    [int]$StartTimeoutSeconds = 60,
    [int]$CloseTimeoutSeconds = 300,
    # The profile folder the browser was started with (--user-data-dir); empty for the normal profile.
    [string]$UserDataDir = '',
    # BUG-156: this restart's one-time handshake token (32 hex); empty for older apps.
    [string]$Token = ''
)
$ErrorActionPreference = 'Stop'
$InstallRoot = (Get-Item -LiteralPath $InstallRoot).FullName
$log = Join-Path $InstallRoot 'update-helper.log'
Set-Content -LiteralPath $log -Value "VOID HORIZON restart helper: $Mode to $Version" -Encoding UTF8
function Log([string]$text) { Add-Content -LiteralPath $log -Value ((Get-Date).ToString('o') + ' ' + $text) -Encoding UTF8 }
function Write-JsonAtomic([string]$path, $value) {
    $temporary = $path + '.' + [guid]::NewGuid().ToString('N') + '.tmp'
    [IO.File]::WriteAllText($temporary, ($value | ConvertTo-Json -Depth 4), (New-Object Text.UTF8Encoding($false)))
    if (Test-Path -LiteralPath $path) { [IO.File]::Replace($temporary, $path, [NullString]::Value) } else { [IO.File]::Move($temporary, $path) }
}
function Write-Result([string]$outcome, [string]$resultVersion, [string]$previous, [string]$detail) {
    Log "result: $outcome $resultVersion (previous $previous) $detail"
    Write-JsonAtomic (Join-Path $InstallRoot 'update-result.json') ([ordered]@{
        schema = 1; outcome = $outcome; version = $resultVersion; previous = $previous
        at = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.fffZ'); detail = $detail
    })
}
function Get-InstallProcesses {
    @(Get-Process -Name 'VOID HORIZON' -ErrorAction SilentlyContinue | Where-Object {
        $path = $null; try { $path = $_.Path } catch { }
        $path -and $path.StartsWith($InstallRoot + '\', [StringComparison]::OrdinalIgnoreCase)
    })
}
function Set-Current([string]$target) {
    $item = Get-Item -LiteralPath $current -Force -ErrorAction SilentlyContinue
    if ($item) {
        if (-not ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw "$current is not the install link." }
        [IO.Directory]::Delete($current)
    }
    New-Item -ItemType Junction -Path $current -Target $target | Out-Null
}
function Start-Version([string]$label) {
    Log "starting $label"
    $exe = Join-Path $current 'VOID HORIZON.exe'
    # Backslashes before the closing quote must be doubled, or Chromium reads \" as a quote (BUG-101).
    # BUG-156: the browser knows this start is the helper's; a launch by hand during the switch exits at once.
    $arguments = @('--void-horizon-restart')
    if ($UserDataDir) { $arguments += '"--user-data-dir=' + ($UserDataDir -replace '(\\+)$', '$1$1') + '"' }
    return Start-Process -FilePath $exe -WorkingDirectory $current -ArgumentList $arguments -PassThru
}

# One helper at a time; the lock is released when this process ends.
$lock = $null
try { $lock = [IO.File]::Open((Join-Path $InstallRoot 'update-helper.lock'), 'OpenOrCreate', 'ReadWrite', 'None') }
catch { Log 'another restart helper is running'; exit 1 }

if ($UserDataDir -and (-not [IO.Path]::IsPathRooted($UserDataDir) -or -not (Test-Path -LiteralPath $UserDataDir -PathType Container))) { Log "profile folder not found: $UserDataDir"; exit 1 }
if ($Token -and $Token -cnotmatch '^[0-9a-f]{32}$') { Log 'invalid handshake token'; exit 1 }
$current = Join-Path $InstallRoot 'current'
$currentItem = Get-Item -LiteralPath $current -Force -ErrorAction SilentlyContinue
$active = if ($currentItem -and ($currentItem.Attributes -band [IO.FileAttributes]::ReparsePoint)) { [string]@($currentItem.Target)[0] } else { '' }
$activeVersion = if ($active -and (Split-Path -Leaf $active) -match '^app-(\d+\.\d+\.\d+)$') { $Matches[1] } else { '' }
$target = Join-Path $InstallRoot "app-$Version"
if ($Version -notmatch '^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$' -or -not (Test-Path -LiteralPath (Join-Path $target 'VOID HORIZON.exe') -PathType Leaf) -or -not $activeVersion) {
    Write-Result 'failed' $(if ($Version -match '^\d+\.\d+\.\d+$') { $Version } else { '0.0.0' }) $activeVersion 'The version folder or the install link was not found.'
    exit 1
}

# 1. Wait for the browser to finish quitting (beforeunload, saved tabs, private cleanup).
$parent = Get-Process -Id $ParentPid -ErrorAction SilentlyContinue
if ($Token) {
    $readyFile = Join-Path $InstallRoot 'update-helper-ready.json'
    $goFile = Join-Path $InstallRoot 'update-go.json'
    $cancelFile = Join-Path $InstallRoot 'update-helper-cancel.json'
    function Read-Token([string]$path) { try { return [string](Get-Content -LiteralPath $path -Raw -ErrorAction Stop | ConvertFrom-Json).token } catch { return '' } }
    Write-JsonAtomic $readyFile ([ordered]@{ schema = 1; token = $Token; pid = $PID })
    Log "ready; waiting for VOID HORIZON (process $ParentPid) to close"
    $deadline = (Get-Date).AddSeconds($CloseTimeoutSeconds)
    while ($parent -and -not $parent.HasExited) {
        if ((Read-Token $cancelFile) -eq $Token) { Log 'VOID HORIZON cancelled the restart; nothing was changed'; Remove-Item -LiteralPath $readyFile, $cancelFile -Force -ErrorAction SilentlyContinue; exit 0 }
        if ((Get-Date) -gt $deadline) { Log 'VOID HORIZON did not close; nothing was changed'; Remove-Item -LiteralPath $readyFile -Force -ErrorAction SilentlyContinue; exit 0 }
        Start-Sleep -Milliseconds 250
    }
    Remove-Item -LiteralPath $readyFile -Force -ErrorAction SilentlyContinue
    if ((Read-Token $goFile) -ne $Token) { Log 'VOID HORIZON closed without confirming the restart; nothing was changed'; exit 0 }
    Remove-Item -LiteralPath $goFile -Force -ErrorAction SilentlyContinue
    Log 'VOID HORIZON closed for the restart'
} elseif ($parent -and -not $parent.WaitForExit($CloseTimeoutSeconds * 1000)) {
    Write-Result 'failed' $Version $activeVersion 'VOID HORIZON did not close, so nothing was changed.'
    exit 1
}
$deadline = (Get-Date).AddSeconds(30)
while ((Get-InstallProcesses).Count -gt 0) {
    if ((Get-Date) -gt $deadline) { Write-Result 'failed' $Version $activeVersion 'Another VOID HORIZON window from the install folder stayed open, so nothing was changed.'; exit 1 }
    Start-Sleep -Milliseconds 250
}

# 2. Switch and start.
$started = Join-Path $InstallRoot 'update-started.json'
Remove-Item -LiteralPath $started -Force -ErrorAction SilentlyContinue
$ok = $false
$failure = "Version $Version did not start within $StartTimeoutSeconds seconds."
try {
    Set-Current $target
    $process = Start-Version $Version

    # 3. Wait for the new version to report that it started.
    $deadline = (Get-Date).AddSeconds($StartTimeoutSeconds)
    $handedOver = $false
    while ((Get-Date) -lt $deadline) {
        if (Test-Path -LiteralPath $started) {
            try { if (([string](Get-Content -LiteralPath $started -Raw | ConvertFrom-Json).version) -eq $Version) { $ok = $true; break } } catch { }
        }
        if ($process.HasExited) {
            # BUG-156: a start that handed over to a VOID HORIZON window already open (single instance): that window
            # reports the start instead, so keep waiting while one runs.
            if (-not $handedOver -and (Get-InstallProcesses).Count -gt 0) { $handedOver = $true; Log "version $Version handed over to a VOID HORIZON window that was already open (exit code $($process.ExitCode)); waiting for its start report" }
            elseif (-not $handedOver) { Log "version $Version exited with code $($process.ExitCode) before it started"; break }
            elseif ((Get-InstallProcesses).Count -eq 0) { Log 'that window closed before it reported a start'; break }
        }
        Start-Sleep -Milliseconds 250
    }
} catch {
    # Start-Process can throw before returning a Process (invalid exe, access denied,
    # missing runtime). A failed junction creation may also have removed current.
    Log "could not switch to or start version ${Version}: $_"
    $failure = "Version $Version could not be started."
}

if ($ok) {
    if ($Mode -eq 'update') {
        Write-Result 'updated' $Version $activeVersion ''
        # Keep the active and previous versions; remove older ones and stale staging folders.
        foreach ($entry in Get-ChildItem -LiteralPath $InstallRoot -Directory -Force) {
            if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
            $keep = $entry.Name -eq "app-$Version" -or $entry.Name -eq "app-$activeVersion"
            if (-not $keep -and ($entry.Name -match '^app-\d+\.\d+\.\d+$' -or $entry.Name -match '^staging-[0-9a-f]{16}$')) {
                try { Remove-Item -LiteralPath $entry.FullName -Recurse -Force; Log "removed $($entry.Name)" } catch { Log "could not remove $($entry.Name): $_" }
            }
        }
    } else {
        Write-Result 'rolled-back' $activeVersion $Version ''
    }
    exit 0
}

# Did not start: stop what we started, go back and start the version that worked.
foreach ($stray in Get-InstallProcesses) { try { Stop-Process -Id $stray.Id -Force } catch { } }
$deadline = (Get-Date).AddSeconds(15)
while ((Get-InstallProcesses).Count -gt 0 -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 250 }
try {
    Set-Current $active
    Start-Version $activeVersion | Out-Null
} catch {
    Log "could not restore or relaunch version ${activeVersion}: $_"
    Write-Result 'failed' $Version $activeVersion "$failure Recovery could not relaunch $activeVersion. Check the install link and restart VOID HORIZON manually."
    exit 1
}
if ($Mode -eq 'update') { Write-Result 'reverted' $Version $activeVersion $failure }
else { Write-Result 'failed' $Version $activeVersion "$failure VOID HORIZON returned to $activeVersion." }
exit 1
