"""Restore the working install when a junction swap or native launch throws."""
from patchlib import apply

apply('BUG-096 restart recovery', [
    ('scripts/update-helper.ps1',
     """Set-Current $target
$process = Start-Version $Version

# 3. Wait for the new version to report that it started.
$ok = $false
$deadline = (Get-Date).AddSeconds($StartTimeoutSeconds)
while ((Get-Date) -lt $deadline) {
    if (Test-Path -LiteralPath $started) {
        try { if (([string](Get-Content -LiteralPath $started -Raw | ConvertFrom-Json).version) -eq $Version) { $ok = $true; break } } catch { }
    }
    if ($process.HasExited) { Log "version $Version exited with code $($process.ExitCode) before it started"; break }
    Start-Sleep -Milliseconds 250
}
""",
     """$ok = $false
$failure = "Version $Version did not start within $StartTimeoutSeconds seconds."
try {
    Set-Current $target
    $process = Start-Version $Version

    # 3. Wait for the new version to report that it started.
    $deadline = (Get-Date).AddSeconds($StartTimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        if (Test-Path -LiteralPath $started) {
            try { if (([string](Get-Content -LiteralPath $started -Raw | ConvertFrom-Json).version) -eq $Version) { $ok = $true; break } } catch { }
        }
        if ($process.HasExited) { Log "version $Version exited with code $($process.ExitCode) before it started"; break }
        Start-Sleep -Milliseconds 250
    }
} catch {
    # Start-Process can throw before returning a Process (invalid exe, access denied,
    # missing runtime). A failed junction creation may also have removed current.
    Log "could not switch to or start version ${Version}: $_"
    $failure = "Version $Version could not be started."
}
"""),
    ('scripts/update-helper.ps1',
     """Set-Current $active
Start-Version $activeVersion | Out-Null
if ($Mode -eq 'update') { Write-Result 'reverted' $Version $activeVersion "Version $Version did not start within $StartTimeoutSeconds seconds." }
else { Write-Result 'failed' $Version $activeVersion "Version $Version did not start, so VOID HORIZON stayed on $activeVersion." }
""",
     """try {
    Set-Current $active
    Start-Version $activeVersion | Out-Null
} catch {
    Log "could not restore or relaunch version ${activeVersion}: $_"
    Write-Result 'failed' $Version $activeVersion "$failure Recovery could not relaunch $activeVersion. Check the install link and restart VOID HORIZON manually."
    exit 1
}
if ($Mode -eq 'update') { Write-Result 'reverted' $Version $activeVersion $failure }
else { Write-Result 'failed' $Version $activeVersion "$failure VOID HORIZON returned to $activeVersion." }
"""),
    ('src/main/update/app-updater.ts',
     'default: return `The last restart on ${at} could not finish: ${result.detail} Nothing was changed.`;',
     'default: return `The last restart on ${at} could not finish: ${result.detail}`;'),
])
