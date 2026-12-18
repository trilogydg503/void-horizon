# VOID HORIZON first install: run only from an independently authenticated bootstrap.
# Use trusted scripts/start-install.ps1 with the ZIP SHA-256 obtained separately from
# the build PC. Never execute scripts directly from the untrusted update share.
# The bootstrap includes hash-pinned portable Node, this installer, the reviewed
# verifier/parser and release public key. No Node installation is required.
# Ed25519 verification precedes parsing or any installation changes.
# It never overwrites an app folder, a real folder named "current", or a shortcut to
# another program without asking. Your browser profile (%APPDATA%\VOID HORIZON) is untouched.
# -Share is where this release is read from. -UpdateShare (default: -Share) is recorded for
# later update checks, so an install kit on USB can keep the home share (BUG-105).
# It also copies uninstall.ps1 into the install folder and, for the default install folder, lists VOID HORIZON
# in Settings > Apps > Installed apps (a per-user entry; no administrator rights).
param(
    [Parameter(Mandatory = $true)][string]$Share,
    [string]$UpdateShare,
    [string]$InstallRoot = (Join-Path $env:LOCALAPPDATA 'Programs\VOID HORIZON'),
    [string[]]$ShortcutFolders = @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs')),
    [ValidateSet('ask', 'on', 'off')][string]$Checks = 'ask',
    # The Settings > Apps entry. Written for the default install folder, or for any folder when given here ('' for none).
    [string]$AppsEntryKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\VOID HORIZON',
    [switch]$Yes
)
$ErrorActionPreference = 'Stop'

function Ask([string]$question, [bool]$default) {
    if ($Yes) { return $default }
    $suffix = if ($default) { ' [Y/n] ' } else { ' [y/N] ' }
    $answer = Read-Host ($question + $suffix)
    if ([string]::IsNullOrWhiteSpace($answer)) { return $default }
    return $answer.Trim() -match '^(y|yes)$'
}
function Test-SafePath([string]$value) {
    if ([string]::IsNullOrEmpty($value) -or $value.Length -gt 200) { return $false }
    foreach ($segment in $value.Split('/')) {
        if ($segment -cnotmatch '^[A-Za-z0-9_()+-][A-Za-z0-9 ._()+-]*$') { return $false }
        if ($segment -match '^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$' -or $segment -match '[ .]$') { return $false }
    }
    return $true
}
function Test-ReparsePoint([string]$path) {
    return [bool]((Get-Item -LiteralPath $path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)
}
# BUG-107: .NET hashing, not Get-FileHash. A Windows PowerShell started from PowerShell 7's
# environment (for example by Node) can inherit a module path in which Get-FileHash fails to load.
function Get-Sha256([string]$path) {
    $stream = [IO.File]::Open($path, 'Open', 'Read', 'Read'); $hasher = [Security.Cryptography.SHA256]::Create()
    try { return ([BitConverter]::ToString($hasher.ComputeHash($stream)) -replace '-', '').ToLowerInvariant() }
    finally { $hasher.Dispose(); $stream.Dispose() }
}
# Never write more than the manifest permits, including if a source changes mid-copy.
function Copy-Bounded([string]$from, [string]$to, [long]$expected) {
    $inputFile = $null; $outputFile = $null
    try {
        $inputFile = [IO.File]::Open($from, 'Open', 'Read', 'Read')
        if ($inputFile.Length -gt $expected) { throw 'The share file exceeds its manifest size; nothing was installed.' }
        $outputFile = [IO.File]::Open($to, 'CreateNew', 'Write', 'None')
        $buffer = New-Object byte[] 65536
        $copied = [long]0
        while (($count = $inputFile.Read($buffer, 0, $buffer.Length)) -gt 0) {
            if ($count -gt ($expected - $copied)) { throw 'The share file exceeds its manifest size; nothing was installed.' }
            $outputFile.Write($buffer, 0, $count); $copied += $count
        }
    } finally {
        if ($null -ne $outputFile) { $outputFile.Dispose() }
        if ($null -ne $inputFile) { $inputFile.Dispose() }
    }
}
function Write-JsonAtomic([string]$path, $value) {
    $temporary = $path + '.' + [guid]::NewGuid().ToString('N') + '.tmp'
    [IO.File]::WriteAllText($temporary, ($value | ConvertTo-Json -Depth 4), (New-Object Text.UTF8Encoding($false)))
    # [NullString]: PowerShell would pass $null to .NET as "" (no backup file wanted).
    if (Test-Path -LiteralPath $path) { [IO.File]::Replace($temporary, $path, [NullString]::Value) } else { [IO.File]::Move($temporary, $path) }
}

# 1. Read and check latest.json (size, UTF-8, every field and path).
# A device that cannot reach the share gets directions, not a raw Resolve-Path error (BUG-105).
if (-not (Test-Path -LiteralPath $Share -PathType Container)) {
    throw "This PC cannot reach $Share, so nothing was installed. Use an install kit made on the build PC (docs/INSTALL-BOOTSTRAP.md, Install kit), or first check that File Explorer on this PC can open that folder."
}
$shareRoot = (Resolve-Path -LiteralPath $Share).ProviderPath
# Need not be reachable now: an absolute drive or \\server\share folder.
if ([string]::IsNullOrWhiteSpace($UpdateShare)) { $updateRoot = $shareRoot }
elseif ($UpdateShare.Length -gt 400 -or $UpdateShare -notmatch '^([A-Za-z]:\\|\\\\[^\\/:*?"<>|]+\\[^\\/:*?"<>|]+)') { throw 'Give -UpdateShare as an absolute folder such as \\PC\VoidHorizonUpdates; nothing was installed.' }
else { $updateRoot = $UpdateShare }
$node = Join-Path $PSScriptRoot 'node.exe'
$verifier = Join-Path $PSScriptRoot 'verify-install.mjs'
foreach ($required in @($node, $verifier, (Join-Path $PSScriptRoot 'manifest.cjs'), (Join-Path $PSScriptRoot 'release-public-key.pem'), (Join-Path $PSScriptRoot 'uninstall.ps1'))) {
    if (-not (Test-Path -LiteralPath $required -PathType Leaf)) { throw 'Run install.ps1 from an independently authenticated install-bootstrap ZIP, not from the share or source folder.' }
}
$verifyWork = Join-Path ([IO.Path]::GetTempPath()) ('vh-install-verify-' + [guid]::NewGuid().ToString('N'))
[IO.Directory]::CreateDirectory($verifyWork) | Out-Null
try {
    $snapshot = Join-Path $verifyWork 'verified.json'
    # Backslashes before a closing quote must be doubled: "Z:\" would swallow it (BUG-101).
    $verifyArgs = @($verifier, $shareRoot, $snapshot) | ForEach-Object { '"' + ($_ -replace '(\\+)$', '$1$1') + '"' }
    $savedNodeOptions = [Environment]::GetEnvironmentVariable('NODE_OPTIONS', 'Process')
    $savedNodePath = [Environment]::GetEnvironmentVariable('NODE_PATH', 'Process')
    try {
        [Environment]::SetEnvironmentVariable('NODE_OPTIONS', $null, 'Process')
        [Environment]::SetEnvironmentVariable('NODE_PATH', $null, 'Process')
        $verifyProcess = Start-Process -FilePath $node -ArgumentList $verifyArgs -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $verifyWork 'stdout.txt') -RedirectStandardError (Join-Path $verifyWork 'stderr.txt')
    } finally {
        [Environment]::SetEnvironmentVariable('NODE_OPTIONS', $savedNodeOptions, 'Process')
        [Environment]::SetEnvironmentVariable('NODE_PATH', $savedNodePath, 'Process')
    }
    $null = $verifyProcess.Handle
    if (-not $verifyProcess.WaitForExit(45000)) { $verifyProcess.Kill(); $verifyProcess.WaitForExit(); throw 'First-install verification timed out; nothing was installed.' }
    if ($verifyProcess.ExitCode -ne 0) { throw ([IO.File]::ReadAllText((Join-Path $verifyWork 'stderr.txt'))) }
    if ((Get-Item -LiteralPath $snapshot).Length -gt 1MB) { throw 'Verified manifest snapshot exceeds 1 MiB.' }
    $strict = New-Object Text.UTF8Encoding($false, $true)
    $manifest = $strict.GetString([IO.File]::ReadAllBytes($snapshot)) | ConvertFrom-Json
} finally {
    $tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') + '\'
    $verifyFull = [IO.Path]::GetFullPath($verifyWork)
    if ($verifyFull.StartsWith($tempRoot, [StringComparison]::OrdinalIgnoreCase) -and (Split-Path -Leaf $verifyFull) -match '^vh-install-verify-[0-9a-f]{32}$') { Remove-Item -LiteralPath $verifyFull -Recurse -Force }
}
$version = [string]$manifest.version
if ($manifest.schema -ne 1 -or $manifest.product -ne 'void-horizon' -or $manifest.platform -ne 'win32-x64') { throw 'latest.json is not a VOID HORIZON Windows x64 release.' }
if ($version -notmatch '^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$') { throw 'latest.json has an invalid version.' }
if ([string]$manifest.keyFingerprint -cnotmatch '^[0-9a-f]{64}$') { throw 'latest.json has an invalid key fingerprint.' }
$files = @($manifest.files)
if ($files.Count -eq 0 -or $files.Count -gt 5000) { throw 'latest.json has an invalid file list.' }
$seen = @{}; $total = [long]0
foreach ($file in $files) {
    if (-not (Test-SafePath ([string]$file.path))) { throw "latest.json names an unsafe file path: $($file.path)" }
    if ($seen.ContainsKey([string]$file.path)) { throw "latest.json lists a file twice: $($file.path)" }
    if ($file.size -isnot [int] -and $file.size -isnot [long] -or $file.size -lt 0 -or $file.size -gt 1GB) { throw "latest.json has an invalid size for $($file.path)" }
    if ([string]$file.sha256 -cnotmatch '^[0-9a-f]{64}$') { throw "latest.json has an invalid hash for $($file.path)" }
    $seen[[string]$file.path] = $true; $total += [long]$file.size
}
if (-not $seen.ContainsKey('VOID HORIZON.exe') -or -not $seen.ContainsKey('resources/app.asar')) { throw 'latest.json does not list the browser executable and application archive.' }
if ($total -gt 4GB) { throw 'latest.json exceeds the 4 GiB release limit.' }
$source = Join-Path (Join-Path $shareRoot 'releases') $version

Write-Host "VOID HORIZON $version (Electron $($manifest.electron)) from $shareRoot"
if ($updateRoot -ne $shareRoot) { Write-Host "Later updates are checked at: $updateRoot" }
Write-Host "Release key fingerprint: $($manifest.keyFingerprint)"
Write-Host 'The signed manifest was verified with the release key pinned in this authenticated bootstrap.'
Write-Host "Install folder: $InstallRoot"
# BUG-150: Smart App Control blocks programs without a Windows code-signing certificate, and this browser has none
# (the Ed25519 release signature is ours, not Windows'). Read only; 1 = on, 2 = evaluation, 0 or absent = off.
$smartAppControl = (Get-ItemProperty -LiteralPath 'HKLM:\SYSTEM\CurrentControlSet\Control\CI\Policy' -ErrorAction SilentlyContinue).VerifiedAndReputablePolicyState
if ($smartAppControl -eq 1) {
    Write-Host ''
    Write-Host 'WARNING: Smart App Control is ON on this PC.' -ForegroundColor Yellow
    Write-Host 'Windows will most likely block VOID HORIZON from starting, because it has no Windows code-signing certificate.'
    Write-Host 'Smart App Control has no exception for a single app. The setting is in Windows Security, App & browser control.'
    Write-Host 'Turning it off lowers protection for the whole PC, and Windows may not let you turn it back on.'
    Write-Host ''
    $goAhead = Ask 'Install VOID HORIZON anyway?' $false
} else {
    if ($smartAppControl -eq 2) {
        Write-Host 'Note: Smart App Control is being evaluated by Windows on this PC. If Windows turns it on later, it will most likely block VOID HORIZON.'
    }
    $goAhead = Ask 'Install VOID HORIZON?' $true
}
if (-not $goAhead) { Write-Host 'Nothing was installed.'; return }

# 2. Never replace files of a running copy.
$running = @(Get-Process -Name 'VOID HORIZON' -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($InstallRoot, [StringComparison]::OrdinalIgnoreCase) })
if ($running.Count -gt 0) { throw 'Close every VOID HORIZON window started from the install folder, then run this again.' }
New-Item -ItemType Directory -Force -Path $InstallRoot | Out-Null
# Long names (no 8.3 forms): shortcuts store and report targets that way.
$InstallRoot = (Get-Item -LiteralPath $InstallRoot).FullName
$appDir = Join-Path $InstallRoot "app-$version"

# 3. Copy into a fresh staging folder, checking every size and hash, then rename.
if (Test-Path -LiteralPath $appDir) {
    foreach ($file in $files) {
        $target = Join-Path $appDir ($file.path.Replace('/', '\'))
        if (-not (Test-Path -LiteralPath $target -PathType Leaf) -or (Get-Item -LiteralPath $target).Length -ne $file.size -or (Get-Sha256 $target) -ne $file.sha256) {
            throw "$appDir exists but does not match this release. Rename it aside yourself, then run this again."
        }
    }
    Write-Host "app-$version is already installed and matches; repairing the shortcuts and the current link only."
} else {
    $drive = Get-PSDrive -Name ([IO.Path]::GetPathRoot($InstallRoot).Substring(0, 1)) -ErrorAction SilentlyContinue
    if ($drive -and $drive.Free -lt ($total + 256MB)) { throw "Not enough free space for $([math]::Round($total / 1MB)) MiB." }
    $staging = Join-Path $InstallRoot ('staging-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $staging | Out-Null
    try {
        $index = 0
        foreach ($file in $files) {
            $index++
            Write-Progress -Activity 'Copying VOID HORIZON' -Status $file.path -PercentComplete ([int](100 * $index / $files.Count))
            $from = Join-Path $source ($file.path.Replace('/', '\'))
            if (-not (Test-Path -LiteralPath $from -PathType Leaf) -or (Test-ReparsePoint $from)) { throw "The share is missing $($file.path) or it is a link." }
            $to = Join-Path $staging ($file.path.Replace('/', '\'))
            New-Item -ItemType Directory -Force -Path (Split-Path -Parent $to) | Out-Null
            if ((Get-Item -LiteralPath $from).Length -gt $file.size) { throw "$($file.path) on the share does not match latest.json; nothing was installed (exceeds manifest size)." }
            Copy-Bounded $from $to ([long]$file.size)
            if ((Get-Item -LiteralPath $to).Length -ne $file.size -or (Get-Sha256 $to) -ne $file.sha256) { throw "$($file.path) on the share does not match latest.json; nothing was installed." }
        }
        Write-Progress -Activity 'Copying VOID HORIZON' -Completed
        [IO.Directory]::Move($staging, $appDir)
    } catch {
        # Only our own freshly created staging folder of plain copied files.
        if ((Split-Path -Leaf $staging) -like 'staging-*' -and (Test-Path -LiteralPath $staging)) { Remove-Item -LiteralPath $staging -Recurse -Force }
        throw
    }
}

# 4. Point "current" at the new folder. A junction needs no administrator rights;
#    deleting it removes only the link, never the folder it points to.
$current = Join-Path $InstallRoot 'current'
# Get-Item -Force also finds a link whose target folder is gone (Test-Path does not).
$currentItem = Get-Item -LiteralPath $current -Force -ErrorAction SilentlyContinue
if ($currentItem) {
    if (-not ($currentItem.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw "$current is a real folder, not the install link. Rename it aside yourself, then run this again." }
    [IO.Directory]::Delete($current)
}
New-Item -ItemType Junction -Path $current -Target $appDir | Out-Null

# 5. The owner's explicit choice about automatic checks, kept in install.json.
$configPath = Join-Path $InstallRoot 'install.json'
$previousChecks = $null
if (Test-Path -LiteralPath $configPath) { try { $previousChecks = [bool]((Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json).checks) } catch { $previousChecks = $null } }
$checksOn = switch ($Checks) {
    'on' { $true } 'off' { $false }
    default { Ask "Check $updateRoot for VOID HORIZON updates automatically? Each update is verified and only applied when you restart." $(if ($null -ne $previousChecks) { $previousChecks } else { $true }) }
}
Write-JsonAtomic $configPath ([ordered]@{ schema = 1; share = $updateRoot; checks = [bool]$checksOn })

# 6. The uninstaller beside the version folders, where an update never removes it. For the default install
#    folder (or an explicit -AppsEntryKey) also a per-user Settings > Apps entry that runs it.
$uninstaller = Join-Path $InstallRoot 'uninstall.ps1'
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'uninstall.ps1') -Destination $uninstaller -Force
$defaultRoot = [IO.Path]::GetFullPath((Join-Path $env:LOCALAPPDATA 'Programs\VOID HORIZON')).TrimEnd('\')
$listed = $false
if ($AppsEntryKey -and ($PSBoundParameters.ContainsKey('AppsEntryKey') -or $InstallRoot.TrimEnd('\') -ieq $defaultRoot)) {
    $powershellExe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    if (-not (Test-Path -LiteralPath $AppsEntryKey)) { New-Item -Path $AppsEntryKey -Force | Out-Null }
    $entryValues = [ordered]@{
        DisplayName = 'VOID HORIZON'
        DisplayIcon = (Join-Path $current 'VOID HORIZON.exe') + ',0'
        InstallLocation = $InstallRoot
        UninstallString = '"' + $powershellExe + '" -NoProfile -ExecutionPolicy Bypass -File "' + $uninstaller + '" -InstallRoot "' + $InstallRoot + '" -PauseAtEnd'
    }
    foreach ($name in @($entryValues.Keys)) { New-ItemProperty -LiteralPath $AppsEntryKey -Name $name -PropertyType String -Value $entryValues[$name] -Force | Out-Null }
    foreach ($name in @('NoModify', 'NoRepair')) { New-ItemProperty -LiteralPath $AppsEntryKey -Name $name -PropertyType DWord -Value 1 -Force | Out-Null }
    $listed = $true
}

# 7. Shortcuts to current\VOID HORIZON.exe; a shortcut to anything else is only replaced on request.
$exe = Join-Path $current 'VOID HORIZON.exe'
$shell = New-Object -ComObject WScript.Shell
foreach ($folder in $ShortcutFolders) {
    if (-not (Test-Path -LiteralPath $folder -PathType Container)) { continue }
    $link = Join-Path $folder 'VOID HORIZON.lnk'
    if (Test-Path -LiteralPath $link) {
        $existing = $shell.CreateShortcut($link)
        if ($existing.TargetPath -eq $exe) { continue }
        if (-not (Ask "Replace the existing shortcut $link (it opens $($existing.TargetPath))?" $false)) { Write-Host "Kept $link unchanged."; continue }
        $backups = Join-Path $InstallRoot 'shortcut-backups'
        New-Item -ItemType Directory -Force -Path $backups | Out-Null
        Move-Item -LiteralPath $link -Destination (Join-Path $backups ((Get-Date -Format 'yyyyMMdd-HHmmssfff') + ' ' + (Split-Path -Leaf (Split-Path -Parent $link)) + '.lnk'))
    }
    $shortcut = $shell.CreateShortcut($link)
    $shortcut.TargetPath = $exe; $shortcut.WorkingDirectory = $current
    $shortcut.IconLocation = $exe + ',0'; $shortcut.Description = 'VOID HORIZON - Own your horizon.'
    $shortcut.Save()
    if ($shell.CreateShortcut($link).TargetPath -ne $exe) { throw "Shortcut verification failed: $link" }
    Write-Host "Shortcut: $link"
}
Write-Host "Installed VOID HORIZON $version in $appDir"
Write-Host "Automatic update checks: $(if ($checksOn) { 'on' } else { 'off' })"
if ($listed) { Write-Host 'To uninstall: Settings > Apps > Installed apps > VOID HORIZON, or run uninstall.ps1 in the install folder.' }
else { Write-Host "To uninstall: run $uninstaller" }
