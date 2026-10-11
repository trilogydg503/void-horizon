"""Observe/close the owned hidden fixture window without changing launch visibility."""
from patchlib import apply

apply('BUG-051 hidden fixture window', [
    ('test/launcher/run.ps1', '$browserProcess = Start-Process -FilePath $linkPath -WindowStyle Hidden -PassThru', "Add-Type -Path (Join-Path $PSScriptRoot 'WindowProbe.cs')\n$browserProcess = Start-Process -FilePath $linkPath -WindowStyle Hidden -PassThru"),
    ('test/launcher/run.ps1', "    } while ($browserProcess.MainWindowTitle -ne 'VOID HORIZON' -and [DateTime]::UtcNow -lt $deadline)\n    if ($browserProcess.MainWindowTitle -ne 'VOID HORIZON') { throw 'Launcher did not open the expected window.' }", "    } while (-not [VoidHorizon.LauncherFixture.WindowProbe]::HasWindow($browserProcess.Id) -and [DateTime]::UtcNow -lt $deadline)\n    if (-not [VoidHorizon.LauncherFixture.WindowProbe]::HasWindow($browserProcess.Id)) { throw 'Launcher did not open the expected window.' }"),
    ('test/launcher/run.ps1', "        if (-not $browserProcess.CloseMainWindow()) { throw 'Unable to close launcher test window.' }\n        if (-not $browserProcess.WaitForExit(10000)) { throw 'Launcher test window did not exit after normal close.' }", """        $normalClose = [VoidHorizon.LauncherFixture.WindowProbe]::CloseWindow($browserProcess.Id)
        if (-not $normalClose -or -not $browserProcess.WaitForExit(10000)) {
            # Only the process returned by our guarded, fresh-profile fixture launch.
            Stop-Process -Id $browserProcess.Id -Force -ErrorAction SilentlyContinue
            throw 'Fixture required forced cleanup instead of normal window close.'
        }"""),
])
