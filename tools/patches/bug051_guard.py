"""Add a fail-closed profile assertion before the old launcher can start any process."""
from patchlib import ROOT, apply

# Later fixture patches extend the guard's initial replacement block. Its invariant
# markers still establish that this earlier patch is present; never reinsert it.
current = (ROOT / 'test/launcher/run.ps1').read_text(encoding='utf-8')
if all(marker in current for marker in (
    'param([switch]$IsolationOnly)',
    'function Assert-IsolatedShortcut {',
    "throw 'Unsafe launcher fixture: explicit isolated profile arguments or shortcut metadata do not match.'",
)):
    print('BUG-051 prelaunch guard: already present (including later fixture changes)')
    raise SystemExit(0)

apply('BUG-051 prelaunch guard', [
    ('test/launcher/run.ps1', "$ErrorActionPreference = 'Stop'", "param([switch]$IsolationOnly)\n$ErrorActionPreference = 'Stop'"),
    ('test/launcher/run.ps1', '# This launches only the new fixture shortcut, with about:blank in the normal profile.\n$browserProcess = Start-Process -FilePath $linkPath -PassThru', '''# No launch is permitted until exact shortcut arguments bind it to this fresh profile.
$profileDirectory = Join-Path $env:TEMP ('void-horizon-launcher ' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $profileDirectory | Out-Null
$expectedArguments = '"' + $projectRoot + '" "--user-data-dir=' + $profileDirectory + '"'
$shortcutShell = New-Object -ComObject WScript.Shell
function Assert-IsolatedShortcut {
    $verified = $shortcutShell.CreateShortcut($linkPath)
    if ($verified.TargetPath -ne (Join-Path $projectRoot 'node_modules\\electron\\dist\\electron.exe') -or
        $verified.WorkingDirectory -ne $projectRoot -or
        $verified.IconLocation -ne ((Join-Path $projectRoot 'assets\\icons\\void-horizon.ico') + ',0') -or
        $verified.Arguments -cne $expectedArguments) {
        throw 'Unsafe launcher fixture: explicit isolated profile arguments or shortcut metadata do not match.'
    }
}
Assert-IsolatedShortcut
if ($IsolationOnly) { Write-Output 'PASS: isolated shortcut verified without launching.'; exit 0 }
$browserProcess = Start-Process -FilePath $linkPath -WindowStyle Hidden -PassThru'''),
])
