# VOID HORIZON uninstaller (INSTALL.md, "Removing it from a PC"). Windows PowerShell 5.1, no administrator rights.
# install.ps1 copies it to <install folder>\uninstall.ps1 and lists it in Settings > Apps > Installed apps; an
# install kit runs it from its authenticated bootstrap ("Uninstall VOID HORIZON.cmd").
#
# It removes only what install.ps1 and the updater create:
#   - shortcuts in the Desktop and Start menu folders whose target is inside the install folder;
#   - the "current" link (the link only), the app-<version> and staging-<hex> folders, install.json,
#     the update helper's files and uninstall.ps1, then the install folder itself once it is empty;
#   - the Settings > Apps entry, only when it names this install folder;
#   - leftover authenticated bootstrap folders (%LOCALAPPDATA%\VoidHorizonBootstrap-<32 hex>).
# Links inside a folder are removed as links: nothing outside them is ever deleted through one.
# Anything else in the install folder is left where it is and listed. The browser profile
# (%APPDATA%\VOID HORIZON: bookmarks, history, settings) is kept unless you answer yes or pass -RemoveProfile.
# Nothing is removed while VOID HORIZON runs from the install folder or an update restart is still under way.
param(
    [string]$InstallRoot = (Join-Path $env:LOCALAPPDATA 'Programs\VOID HORIZON'),
    [string[]]$ShortcutFolders = @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs')),
    [string]$AppsEntryKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\VOID HORIZON',
    [string]$ProfileFolder = (Join-Path $env:APPDATA 'VOID HORIZON'),
    [string]$BootstrapParent = $env:LOCALAPPDATA,
    [string]$PinnedFolder = (Join-Path $env:APPDATA 'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar'),
    [switch]$RemoveProfile,
    # Answer yes to removing VOID HORIZON; the profile and set-aside shortcuts are still kept unless asked for.
    [switch]$Yes,
    # Settings > Apps starts this in a new console window: keep it open until Enter so the result can be read.
    [switch]$PauseAtEnd
)
$ErrorActionPreference = 'Stop'

function Ask([string]$question, [bool]$default) {
    $suffix = if ($default) { ' [Y/n] ' } else { ' [y/N] ' }
    $answer = Read-Host ($question + $suffix)
    if ([string]::IsNullOrWhiteSpace($answer)) { return $default }
    return $answer.Trim() -match '^(y|yes)$'
}
function Test-ReparsePoint($item) { return [bool]($item.Attributes -band [IO.FileAttributes]::ReparsePoint) }
function Get-FullPath([string]$path) { return [IO.Path]::GetFullPath($path).TrimEnd('\') }
function Test-Inside([string]$path, [string]$folder) {
    if ([string]::IsNullOrWhiteSpace($path)) { return $false }
    try { $full = [IO.Path]::GetFullPath($path) } catch { return $false }
    return $full.StartsWith($folder + '\', [StringComparison]::OrdinalIgnoreCase)
}
# True when another process holds the file open without sharing (the update helper's lock, Chromium's profile lockfile).
function Test-Held([string]$path) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { return $false }
    try { $stream = [IO.File]::Open($path, 'Open', 'ReadWrite', 'None'); $stream.Dispose(); return $false } catch { return $true }
}
# Delete a file or folder tree without following links: a junction or symbolic link is removed as a link.
function Remove-Tree([string]$path) {
    $item = Get-Item -LiteralPath $path -Force
    if (Test-ReparsePoint $item) {
        if ($item.PSIsContainer) { [IO.Directory]::Delete($item.FullName) } else { [IO.File]::Delete($item.FullName) }
        return
    }
    if (-not $item.PSIsContainer) { $item.Attributes = [IO.FileAttributes]::Normal; [IO.File]::Delete($item.FullName); return }
    foreach ($child in @(Get-ChildItem -LiteralPath $item.FullName -Force)) { Remove-Tree $child.FullName }
    $item.Attributes = [IO.FileAttributes]::Directory
    [IO.Directory]::Delete($item.FullName)
}
function Find-Shortcuts([string[]]$folders, [string]$root) {
    $shell = New-Object -ComObject WScript.Shell
    $found = @()
    foreach ($folder in $folders) {
        if ([string]::IsNullOrWhiteSpace($folder) -or -not (Test-Path -LiteralPath $folder -PathType Container)) { continue }
        foreach ($file in @(Get-ChildItem -LiteralPath $folder -Filter '*.lnk' -File -Force)) {
            $target = ''
            try { $target = $shell.CreateShortcut($file.FullName).TargetPath } catch { }
            if (Test-Inside $target $root) { $found += $file.FullName }
        }
    }
    return $found
}

function Invoke-Uninstall {
    # Never hold the install folder open as the working directory.
    Set-Location -LiteralPath ([IO.Path]::GetTempPath())
    [Environment]::CurrentDirectory = [IO.Path]::GetTempPath()
    $root = Get-FullPath $InstallRoot
    $problems = New-Object 'System.Collections.Generic.List[string]'

    # 1. Is this a VOID HORIZON install folder, and is it safe to change now?
    $rootItem = Get-Item -LiteralPath $root -Force -ErrorAction SilentlyContinue
    $installed = $false
    if ($rootItem) {
        if ((Test-ReparsePoint $rootItem) -or -not $rootItem.PSIsContainer) { throw "$root is not a VOID HORIZON install folder, so nothing was removed." }
        # Without install.json, a current link or an app-<version> folder nothing in it is ours (or it was already removed).
        $markers = @(Get-ChildItem -LiteralPath $root -Force | Where-Object { $_.Name -eq 'install.json' -or $_.Name -eq 'current' -or ($_.PSIsContainer -and $_.Name -match '^app-\d+\.\d+\.\d+$') })
        $installed = $markers.Count -gt 0
    }
    if ($installed) {
        $running = @(Get-Process -Name 'VOID HORIZON' -ErrorAction SilentlyContinue | Where-Object { $exe = $null; try { $exe = $_.Path } catch { }; Test-Inside $exe $root })
        if ($running.Count -gt 0) { throw 'VOID HORIZON is still running. Close every VOID HORIZON window (check the taskbar and the system tray), then run this again. Nothing was removed.' }
        if (Test-Held (Join-Path $root 'update-helper.lock')) { throw 'A VOID HORIZON update restart is still under way. Wait a few minutes, then run this again. Nothing was removed.' }
    }
    $shortcuts = @(Find-Shortcuts $ShortcutFolders $root)
    $pinned = @(Find-Shortcuts @($PinnedFolder) $root)
    $entry = ''
    if ($AppsEntryKey -and (Test-Path -LiteralPath $AppsEntryKey)) {
        $location = [string](Get-ItemProperty -LiteralPath $AppsEntryKey).InstallLocation
        if ($location -and (Get-FullPath $location) -ieq $root) { $entry = $AppsEntryKey }
    }
    $bootstraps = @()
    if ($BootstrapParent -and (Test-Path -LiteralPath $BootstrapParent -PathType Container)) {
        $bootstraps = @(Get-ChildItem -LiteralPath $BootstrapParent -Directory -Force | Where-Object { $_.Name -match '^VoidHorizonBootstrap-[0-9a-f]{32}$' } | ForEach-Object { $_.FullName })
    }
    # Leftover bootstrap folders alone are no install: they are only cleaned up along with one.
    if (-not $installed -and $shortcuts.Count -eq 0 -and -not $entry) {
        Write-Host "VOID HORIZON is not installed in $root, so there is nothing to remove."
        if ($ProfileFolder -and (Test-Path -LiteralPath $ProfileFolder -PathType Container)) { Write-Host "Your profile is still in $ProfileFolder. Delete that folder yourself if you no longer want it." }
        return 0
    }

    # 2. Say what will go, then ask.
    Write-Host 'VOID HORIZON uninstaller'
    if ($installed) {
        $versions = @(Get-ChildItem -LiteralPath $root -Directory -Force | Where-Object { $_.Name -match '^app-\d+\.\d+\.\d+$' } | ForEach-Object { $_.Name.Substring(4) })
        Write-Host "Install folder: $root (versions: $(if ($versions.Count) { $versions -join ', ' } else { 'none' }))"
    }
    foreach ($link in $shortcuts) { Write-Host "Shortcut: $link" }
    if ($entry) { Write-Host 'Settings > Apps entry: VOID HORIZON' }
    if ($bootstraps.Count) { Write-Host "Leftover install helper folders: $($bootstraps.Count)" }
    if (-not $Yes -and -not (Ask 'Remove VOID HORIZON from this PC?' $false)) { Write-Host 'Nothing was removed.'; return 0 }

    $profileFull = if ($ProfileFolder) { Get-FullPath $ProfileFolder } else { '' }
    $removeProfileNow = $false
    if ($profileFull -and (Test-Path -LiteralPath $profileFull -PathType Container)) {
        if ($RemoveProfile) { $removeProfileNow = $true }
        elseif (-not $Yes) {
            Write-Host "Your profile is in $profileFull : bookmarks, history, saved sign-ins, settings and download history."
            $removeProfileNow = Ask 'Also delete your profile? This cannot be undone.' $false
        }
        if ($removeProfileNow -and (Test-Held (Join-Path $profileFull 'lockfile'))) {
            throw 'Your profile is in use by a running VOID HORIZON (perhaps a copy started from another folder). Close it, then run this again. Nothing was removed.'
        }
    }

    # 3. Shortcuts first, so nothing can start VOID HORIZON while its folders go.
    foreach ($link in $shortcuts) {
        try { Remove-Item -LiteralPath $link -Force } catch { $problems.Add("Could not delete the shortcut ${link}: $($_.Exception.Message)") }
    }
    $leftovers = @()
    if ($installed) {
        $current = Join-Path $root 'current'
        $currentItem = Get-Item -LiteralPath $current -Force -ErrorAction SilentlyContinue
        if ($currentItem -and (Test-ReparsePoint $currentItem)) {
            try { [IO.Directory]::Delete($current) } catch { $problems.Add("Could not delete the link ${current}: $($_.Exception.Message)") }
        }
        $ours = '^(app-\d+\.\d+\.\d+|staging-[0-9a-f]{16,32})$'
        $json = '(install|update-result|update-started|update-helper-ready|update-go|update-helper-cancel)\.json'
        $files = '^(' + $json + '|update-helper\.log|update-helper\.lock|' + $json + '\.([0-9a-f]{32}|\d+)\.tmp)$'
        foreach ($item in @(Get-ChildItem -LiteralPath $root -Force)) {
            if ($item.PSIsContainer -and $item.Name -match $ours) {
                # BUG-157: rename first. A file in use makes the rename fail before anything is deleted, and a failure
                # while deleting leaves a staging- folder, never a half version folder that the updater would refuse.
                $trash = $item.FullName
                if ($item.Name -notmatch '^staging-') {
                    $trash = Join-Path $root ('staging-' + [guid]::NewGuid().ToString('N').Substring(0, 16))
                    try { [IO.Directory]::Move($item.FullName, $trash) }
                    catch { $problems.Add("Could not remove $($item.FullName): a file in it is in use. $($_.Exception.Message)"); continue }
                }
                try { Remove-Tree $trash } catch { $problems.Add("Could not finish deleting $trash (was $($item.Name)): $($_.Exception.Message)") }
            } elseif (-not $item.PSIsContainer -and $item.Name -match $files) {
                try { Remove-Tree $item.FullName } catch { $problems.Add("Could not delete $($item.FullName): $($_.Exception.Message)") }
            }
        }
        # Shortcuts to other programs that install.ps1 once replaced: kept unless the owner says otherwise.
        $backups = Join-Path $root 'shortcut-backups'
        if (Test-Path -LiteralPath $backups -PathType Container) {
            $count = @(Get-ChildItem -LiteralPath $backups -Force).Count
            if ($count -eq 0 -or (-not $Yes -and (Ask "Delete the $count old shortcut(s) that the installer set aside in $backups ? They open other programs." $false))) {
                try { Remove-Tree $backups } catch { $problems.Add("Could not delete ${backups}: $($_.Exception.Message)") }
            }
        }
        # The uninstaller itself last: Settings > Apps can run it again if anything above failed.
        if ($problems.Count -eq 0) {
            $self = Join-Path $root 'uninstall.ps1'
            if (Test-Path -LiteralPath $self -PathType Leaf) { try { Remove-Tree $self } catch { $problems.Add("Could not delete ${self}: $($_.Exception.Message)") } }
        }
        $leftovers = @(Get-ChildItem -LiteralPath $root -Force | ForEach-Object { $_.Name } | Sort-Object)
        if ($leftovers.Count -eq 0) { try { [IO.Directory]::Delete($root) } catch { $problems.Add("Could not delete the empty folder ${root}: $($_.Exception.Message)") } }
    }
    if ($entry -and $problems.Count -eq 0) {
        try { Remove-Item -LiteralPath $entry -Recurse -Force } catch { $problems.Add("Could not remove the Settings > Apps entry: $($_.Exception.Message)") }
    }
    if ($removeProfileNow) {
        try { Remove-Tree $profileFull } catch { $problems.Add("Could not delete all of your profile in ${profileFull}: $($_.Exception.Message)") }
    }
    # Each kit install leaves its authenticated bootstrap behind (about 80 MB); this one included.
    $helpersLeft = 0
    foreach ($folder in $bootstraps) { try { Remove-Tree $folder } catch { $helpersLeft++ } }

    # 4. Report.
    Write-Host ''
    if ($problems.Count) {
        foreach ($problem in $problems) { Write-Host $problem -ForegroundColor Yellow }
        Write-Host 'VOID HORIZON was not completely removed. Close anything that may be using those files, then run this again.' -ForegroundColor Yellow
        if ($entry) { Write-Host 'Settings > Apps still lists VOID HORIZON, so you can uninstall it from there again.' }
        return 1
    }
    Write-Host 'VOID HORIZON was removed from this PC.'
    if ($leftovers.Count) { Write-Host "Kept in ${root}: $($leftovers -join ', ')" }
    if ($helpersLeft) { Write-Host "$helpersLeft leftover install helper folder(s) in $BootstrapParent could not be deleted; they are safe to delete yourself." }
    if ($pinned.Count) { Write-Host 'VOID HORIZON is still pinned to the taskbar: right-click its icon and choose Unpin from taskbar.' }
    if ($removeProfileNow) { Write-Host "Your profile in $profileFull was deleted." }
    elseif ($profileFull -and (Test-Path -LiteralPath $profileFull -PathType Container)) { Write-Host "Your profile was kept in $profileFull. Delete that folder yourself if you no longer want it; installing VOID HORIZON again uses it." }
    return 0
}

$code = 1
try { $code = Invoke-Uninstall }
catch { Write-Host $_.Exception.Message -ForegroundColor Red; $code = 1 }
finally { if ($PauseAtEnd) { [void](Read-Host 'Press Enter to close') } }
exit $code
