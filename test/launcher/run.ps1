param([switch]$IsolationOnly)
$ErrorActionPreference = 'Stop'
$results = [Collections.Generic.List[string]]::new()
function Pass([string]$label) {
    $results.Add($label)
    Write-Output ('PASS [launcher] ' + $label)
}
$projectRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$destination = Join-Path $projectRoot ('test-results\launcher-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $destination | Out-Null
& (Join-Path $projectRoot 'scripts\create-desktop-launcher.ps1') -Destination $destination
$refusedOverwrite = $false
try { & (Join-Path $projectRoot 'scripts\create-desktop-launcher.ps1') -Destination $destination }
catch { $refusedOverwrite = $_.Exception.Message -like 'Shortcut already exists:*' }
if (-not $refusedOverwrite) { throw 'Existing shortcut overwrite was not refused.' }
Pass 'shortcut creation/readback and existing-shortcut overwrite refusal'
$linkPath = Join-Path $destination 'VOID HORIZON.lnk'
# No launch is permitted until exact shortcut arguments bind it to this fresh profile.
$profileDirectory = Join-Path $env:TEMP ('void-horizon-launcher ' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $profileDirectory | Out-Null
$expectedArguments = '"' + $projectRoot + '" "--user-data-dir=' + $profileDirectory + '"'
$shortcutShell = New-Object -ComObject WScript.Shell
function Assert-IsolatedShortcut {
    $verified = $shortcutShell.CreateShortcut($linkPath)
    if ($verified.TargetPath -ne (Join-Path $projectRoot 'node_modules\electron\dist\electron.exe') -or
        $verified.WorkingDirectory -ne $projectRoot -or
        $verified.IconLocation -ne ((Join-Path $projectRoot 'assets\icons\void-horizon.ico') + ',0') -or
        $verified.Arguments -cne $expectedArguments) {
        throw 'Unsafe launcher fixture: explicit isolated profile arguments or shortcut metadata do not match.'
    }
}
# Prove that the default shortcut and extra navigation arguments fail closed.
foreach ($unsafeArguments in @(('"' + $projectRoot + '"'), ($expectedArguments + ' "https://must-not-open.example/"'))) {
    $fixtureShortcut = $shortcutShell.CreateShortcut($linkPath)
    $fixtureShortcut.Arguments = $unsafeArguments
    $fixtureShortcut.Save()
    $refused = $false
    try { Assert-IsolatedShortcut }
    catch { $refused = $_.Exception.Message -like 'Unsafe launcher fixture:*' }
    if (-not $refused) { throw 'An unsafe fixture shortcut passed the prelaunch guard.' }
}
Pass 'prelaunch guard refuses missing profile isolation and extra navigation arguments'
# Alter only this test-results shortcut. The real desktop launcher is never read or changed.
$fixtureShortcut = $shortcutShell.CreateShortcut($linkPath)
$fixtureShortcut.Arguments = $expectedArguments
$fixtureShortcut.Save()
Assert-IsolatedShortcut
Pass 'exact fixture profile arguments and metadata read back correctly with spaces in paths'
function Write-Results {
    $report = @{ passed = $results.Count; results = @($results.ToArray()); shortcut = $linkPath; profile = $profileDirectory; arguments = $expectedArguments }
    [IO.File]::WriteAllText((Join-Path $projectRoot 'test-results\launcher-results.json'), ($report | ConvertTo-Json -Depth 5), [Text.UTF8Encoding]::new($false))
}
if ($IsolationOnly) { Write-Results; exit 0 }
$now = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$recent = @{ url = 'https://recent-fixture.example/'; title = 'Recent fixture'; visitedAt = $now }
$historyFile = Join-Path $profileDirectory 'history.json'
$historySeed = @{ schema = 1; entries = @(
    @{ url = 'https://expired-fixture.example/'; title = 'Expired fixture'; visitedAt = $now - 91 * 86400000L },
    $recent
) }
[IO.File]::WriteAllText($historyFile, ($historySeed | ConvertTo-Json -Depth 5), [Text.UTF8Encoding]::new($false))
# Guard again immediately before launching; the shortcut must contain no address.
Assert-IsolatedShortcut
Add-Type -Path (Join-Path $PSScriptRoot 'WindowProbe.cs')
$browserProcess = Start-Process -FilePath $linkPath -WindowStyle Hidden -PassThru
try {
    $deadline = [DateTime]::UtcNow.AddSeconds(15)
    do {
        Start-Sleep -Milliseconds 100
        $browserProcess.Refresh()
        if ($browserProcess.HasExited) { throw 'Launcher process exited before opening its window.' }
    } while (-not [VoidHorizon.LauncherFixture.WindowProbe]::HasWindow($browserProcess.Id) -and [DateTime]::UtcNow -lt $deadline)
    if (-not [VoidHorizon.LauncherFixture.WindowProbe]::HasWindow($browserProcess.Id)) { throw 'Launcher did not open the expected window.' }
    Pass 'fixture shortcut actually launches the Windows browser in its own profile'
    $history = Get-Content -LiteralPath $historyFile -Raw | ConvertFrom-Json
    if ($history.entries.Count -ne 1 -or $history.entries[0].url -ne $recent.url) {
        throw 'Idle fixture launch did not prune its expired history on disk.'
    }
    Pass 'idle launcher profile prunes expired history without opening any website'
    # BUG-112: a window exists before the trusted UI has loaded. A fresh profile writes its
    # session snapshot only after startup finished, so wait for it before the normal close.
    $sessionFile = Join-Path $profileDirectory 'session.json'
    $deadline = [DateTime]::UtcNow.AddSeconds(15)
    while (-not (Test-Path -LiteralPath $sessionFile) -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 100 }
    if (-not (Test-Path -LiteralPath $sessionFile)) { throw 'Launcher did not finish starting (no session snapshot).' }
} finally {
    if (-not $browserProcess.HasExited) {
        $normalClose = [VoidHorizon.LauncherFixture.WindowProbe]::CloseWindow($browserProcess.Id)
        if (-not $normalClose -or -not $browserProcess.WaitForExit(10000)) {
            # Only the process returned by our guarded, fresh-profile fixture launch.
            Stop-Process -Id $browserProcess.Id -Force -ErrorAction SilentlyContinue
            throw 'Fixture required forced cleanup instead of normal window close.'
        }
    }
}
$browserProcess.WaitForExit()
if ($browserProcess.ExitCode -ne 0) { throw ('Normal window close exited with code ' + $browserProcess.ExitCode + ', not 0.') }
$history = Get-Content -LiteralPath $historyFile -Raw | ConvertFrom-Json
if ($history.entries.Count -ne 1 -or $history.entries[0].url -ne $recent.url) { throw 'Idle close did not preserve pruned fixture history.' }
Pass 'normal window close after startup exits 0 and preserves pruned history'
# BUG-112: closing the window while it is still starting is a normal quit (exit 0), not a
# startup failure. Same production entry, its own fresh TEMP profile, no address.
$electronExe = Join-Path $projectRoot 'node_modules\electron\dist\electron.exe'
$exercised = $false
for ($attempt = 1; $attempt -le 3 -and -not $exercised; $attempt++) {
    $earlyProfile = Join-Path $env:TEMP ('void-horizon-launcher-early ' + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $earlyProfile | Out-Null
    $earlyLog = Join-Path $destination ('early-close-' + $attempt + '.log')
    $early = Start-Process -FilePath $electronExe -ArgumentList @(('"' + $projectRoot + '"'), ('"--user-data-dir=' + $earlyProfile + '"')) -RedirectStandardError $earlyLog -PassThru
    $null = $early.Handle # Cache the handle so ExitCode is still readable after exit.
    $deadline = [DateTime]::UtcNow.AddSeconds(15)
    while (-not [VoidHorizon.LauncherFixture.WindowProbe]::HasWindow($early.Id) -and -not $early.HasExited -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 10 }
    $earlyClose = [VoidHorizon.LauncherFixture.WindowProbe]::CloseWindow($early.Id)
    if (-not $earlyClose -or -not $early.WaitForExit(15000)) {
        if (-not $early.HasExited) { Stop-Process -Id $early.Id -Force -ErrorAction SilentlyContinue }
        throw 'Early-close fixture did not open a window or required forced cleanup.'
    }
    $early.WaitForExit()
    if ($early.ExitCode -ne 0) { throw ('Closing during startup exited with code ' + $early.ExitCode + ', not 0.') }
    if ((Get-Content -LiteralPath $earlyLog -Raw) -match 'startup failed') { throw 'Closing during startup was reported as a startup failure.' }
    # No snapshot means the close really landed before startup finished; otherwise retry.
    $exercised = -not (Test-Path -LiteralPath (Join-Path $earlyProfile 'session.json'))
}
if (-not $exercised) { throw 'The early close never landed before startup finished in 3 attempts.' }
Pass 'BUG-112: closing the window during startup quits normally (exit 0) without a startup error'
Write-Results
Write-Output ('Launcher summary: ' + $results.Count + ' PASS')
