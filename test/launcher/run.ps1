$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$destination = Join-Path $projectRoot ('test-results\launcher-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $destination | Out-Null
& (Join-Path $projectRoot 'scripts\create-desktop-launcher.ps1') -Destination $destination
$refusedOverwrite = $false
try { & (Join-Path $projectRoot 'scripts\create-desktop-launcher.ps1') -Destination $destination }
catch { $refusedOverwrite = $_.Exception.Message -like 'Shortcut already exists:*' }
if (-not $refusedOverwrite) { throw 'Existing shortcut overwrite was not refused.' }
$linkPath = Join-Path $destination 'VOID HORIZON.lnk'
# This launches only the new fixture shortcut, with about:blank in the normal profile.
$browserProcess = Start-Process -FilePath $linkPath -PassThru
try {
    $deadline = [DateTime]::UtcNow.AddSeconds(15)
    do {
        Start-Sleep -Milliseconds 100
        $browserProcess.Refresh()
        if ($browserProcess.HasExited) { throw 'Launcher process exited before opening its window.' }
    } while ($browserProcess.MainWindowTitle -ne 'VOID HORIZON' -and [DateTime]::UtcNow -lt $deadline)
    if ($browserProcess.MainWindowTitle -ne 'VOID HORIZON') { throw 'Launcher did not open the expected window.' }
    Write-Output 'PASS: shortcut creation/readback, overwrite refusal, and actual Windows launch.'
} finally {
    if (-not $browserProcess.HasExited) {
        if (-not $browserProcess.CloseMainWindow()) { throw 'Unable to close launcher test window.' }
        if (-not $browserProcess.WaitForExit(10000)) { throw 'Launcher test window did not exit after normal close.' }
    }
}
Write-Output 'PASS: normal window close exits the launched browser.'
