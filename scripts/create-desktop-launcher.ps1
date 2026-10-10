param([string]$Destination)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$runtime = Join-Path $projectRoot 'node_modules\electron\dist\electron.exe'
$entry = Join-Path $projectRoot 'out\src\main\main.js'
$icon = Join-Path $projectRoot 'assets\icons\void-horizon.ico'
foreach ($required in @($runtime, $entry, $icon)) {
    if (-not (Test-Path -LiteralPath $required -PathType Leaf)) { throw "Missing $required. Run npm ci, npm run setup:electron, and npm run build first." }
}
if (-not $Destination) { $Destination = [Environment]::GetFolderPath('Desktop') }
if (-not (Test-Path -LiteralPath $Destination -PathType Container)) { throw 'Shortcut destination must be an existing folder.' }
$linkPath = Join-Path $Destination 'VOID HORIZON.lnk'
if (Test-Path -LiteralPath $linkPath) { throw "Shortcut already exists: $linkPath. Rename or remove it explicitly before creating another." }
$shortcutShell = New-Object -ComObject WScript.Shell
$shortcut = $shortcutShell.CreateShortcut($linkPath)
$shortcut.TargetPath = $runtime
$shortcut.Arguments = '"' + $projectRoot + '"'
$shortcut.WorkingDirectory = $projectRoot
$shortcut.IconLocation = $icon + ',0'
$shortcut.Description = 'VOID HORIZON - Own your horizon. Phase 1a development preview.'
$shortcut.Save()
$verified = $shortcutShell.CreateShortcut($linkPath)
if ($verified.TargetPath -ne $runtime -or $verified.Arguments -ne ('"' + $projectRoot + '"') -or $verified.IconLocation -ne ($icon + ',0')) { throw 'Shortcut verification failed.' }
Write-Output "Created and verified $linkPath"
