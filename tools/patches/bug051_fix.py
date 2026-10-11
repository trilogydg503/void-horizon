"""Isolate only the disposable launcher fixture and exercise its prelaunch guard."""
from patchlib import apply

apply('BUG-051 fixture isolation', [
    ('test/launcher/run.ps1', "$ErrorActionPreference = 'Stop'", '''$ErrorActionPreference = 'Stop'
$results = [Collections.Generic.List[string]]::new()
function Pass([string]$label) {
    $results.Add($label)
    Write-Output ('PASS [launcher] ' + $label)
}'''),
    ('test/launcher/run.ps1', "$linkPath = Join-Path $destination 'VOID HORIZON.lnk'", '''Pass 'shortcut creation/readback and existing-shortcut overwrite refusal'
$linkPath = Join-Path $destination 'VOID HORIZON.lnk' '''.rstrip()),
    ('test/launcher/run.ps1', "Assert-IsolatedShortcut\nif ($IsolationOnly) { Write-Output 'PASS: isolated shortcut verified without launching.'; exit 0 }", '''# Prove that the default shortcut and extra navigation arguments fail closed.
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
    [IO.File]::WriteAllText((Join-Path $projectRoot 'test-results\\launcher-results.json'), ($report | ConvertTo-Json -Depth 5), [Text.UTF8Encoding]::new($false))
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
Assert-IsolatedShortcut'''),
    ('test/launcher/run.ps1', "    Write-Output 'PASS: shortcut creation/readback, overwrite refusal, and actual Windows launch.'", '''    Pass 'fixture shortcut actually launches the Windows browser in its own profile'
    $history = Get-Content -LiteralPath $historyFile -Raw | ConvertFrom-Json
    if ($history.entries.Count -ne 1 -or $history.entries[0].url -ne $recent.url) {
        throw 'Idle fixture launch did not prune its expired history on disk.'
    }
    Pass 'idle launcher profile prunes expired history without opening any website' '''.rstrip()),
    ('test/launcher/run.ps1', "Write-Output 'PASS: normal window close exits the launched browser.'", '''$history = Get-Content -LiteralPath $historyFile -Raw | ConvertFrom-Json
if ($history.entries.Count -ne 1 -or $history.entries[0].url -ne $recent.url) { throw 'Idle close did not preserve pruned fixture history.' }
Pass 'normal window close exits the fixture process and preserves pruned history'
Write-Results
Write-Output ('Launcher summary: ' + $results.Count + ' PASS')'''),
    ('package.json', '    "test:instance": "node out/test/instance/run.js",', '    "test:instance": "node out/test/instance/run.js",\n    "test:launcher": "powershell -NoProfile -ExecutionPolicy Bypass -File test/launcher/run.ps1",'),
    ('package.json', ' && npm run test:https && npm run test:instance",', ' && npm run test:https && npm run test:instance && npm run test:launcher",'),
])
