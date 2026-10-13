param(
    [Parameter(Mandatory = $true)][ValidateRange(1, 2147483647)][int]$RootId
)
$ErrorActionPreference = 'Stop'
Add-Type -Path (Join-Path $PSScriptRoot '..\launcher\WindowProbe.cs')
$fixtureProcess = Get-Process -Id $RootId -ErrorAction Stop
$deadline = [DateTime]::UtcNow.AddSeconds(20)
while (-not [VoidHorizon.LauncherFixture.WindowProbe]::HasWindow($RootId)) {
    if ($fixtureProcess.HasExited) { throw 'Fixture process exited before its window was ready.' }
    if ([DateTime]::UtcNow -ge $deadline) { throw 'Fixture window readiness timed out.' }
    Start-Sleep -Milliseconds 100
    $fixtureProcess.Refresh()
}
if (-not [VoidHorizon.LauncherFixture.WindowProbe]::CloseWindow($RootId)) {
    throw 'Could not post WM_CLOSE to the fixture-owned VOID HORIZON window.'
}
Write-Output 'Posted WM_CLOSE to the fixture-owned ready window.'
