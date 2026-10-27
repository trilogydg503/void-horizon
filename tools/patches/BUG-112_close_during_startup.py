"""BUG-112: closing the window while it starts is a normal quit, and the launcher test proves it.

- src/main/browser-shell.ts: open() returns quietly when its own window was closed (or is
  closing) before startup finished, instead of rejecting into main.ts's startup-failure
  path (app.exit(1)). `initializing` stays set, so saved tabs are never overwritten.
- test/shell/run.ts: deterministic regression (close right after open() starts).
- test/launcher/run.ps1: wait for real startup completion before the normal close, require
  exit code 0, and add an end-to-end early-close case through the production entry.

Run: python "tools\\patches\\BUG-112_close_during_startup.py"  (idempotent)
"""
from patchlib import apply

SHELL_OPEN_OLD = (
    '  async open(input?: string): Promise<void> {\n'
    '    await this.ui.webContents.loadURL(UI_URL);\n'
    '    const restored = this.savedSession?.snapshot;\n'
    '    if (restored?.tabs.length) {\n'
    '      // An explicit launch address opens beside saved tabs without loading them.\n'
    '      if (input !== undefined) { this.tabs.createTab(this.profile); await this.command({ action: \'navigate\', input }); }\n'
    '      else this.tabs.activate(this.tabs.all[restored.activeIndex]!.id, false);\n'
    '    } else await this.command({ action: \'navigate\', input: input ?? \'about:blank\' });\n'
    '    this.initializing = false;\n'
)
SHELL_OPEN_NEW = (
    '  async open(input?: string): Promise<void> {\n'
    '    try {\n'
    '      await this.ui.webContents.loadURL(UI_URL);\n'
    '      const restored = this.savedSession?.snapshot;\n'
    '      if (restored?.tabs.length) {\n'
    '        // An explicit launch address opens beside saved tabs without loading them.\n'
    '        if (input !== undefined) { this.tabs.createTab(this.profile); await this.command({ action: \'navigate\', input }); }\n'
    '        else this.tabs.activate(this.tabs.all[restored.activeIndex]!.id, false);\n'
    '      } else await this.command({ action: \'navigate\', input: input ?? \'about:blank\' });\n'
    '    } catch (error: unknown) {\n'
    '      // BUG-112: the user closed this window while it was starting. That is a normal close,\n'
    '      // not a startup failure; `initializing` stays set so saved tabs are never overwritten.\n'
    '      if (this.window.isDestroyed() || this.closing) return;\n'
    '      throw error;\n'
    '    }\n'
    '    this.initializing = false;\n'
)

TEST_IMPORT_OLD = "import { registerUiScheme, uiAsset } from '../../src/main/ui-protocol';\n"
TEST_IMPORT_NEW = (
    "import { registerUiScheme, uiAsset } from '../../src/main/ui-protocol';\n"
    "import { SESSION_FILE, SessionStore } from '../../src/main/session-restore';\n"
)
TEST_CASE_OLD = "    pass('closing the window while its last tab closes does not reopen a tab');\n"
TEST_CASE_NEW = TEST_CASE_OLD + (
    '\n'
    '    // BUG-112: a window closed while open() is still loading the trusted UI is a normal close.\n'
    "    const savedDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-bug112-'));\n"
    '    const seeded = SessionStore.open(savedDirectory);\n'
    "    seeded.update([{ url: 'https://saved.example/', title: 'Saved fixture' }], 0); seeded.flush();\n"
    '    const savedBytes = fs.readFileSync(path.join(savedDirectory, SESSION_FILE));\n'
    '    const earlyShell = new BrowserShell(ROOT, profile, fixtureStatus, undefined, undefined, undefined, SessionStore.open(savedDirectory));\n'
    '    const earlyUi = earlyShell.ui.webContents;\n'
    '    const earlyOpen = earlyShell.open();\n'
    '    earlyShell.window.close();\n'
    '    await earlyOpen; // Rejecting here is the old startup-failure path (main.ts exits 1).\n'
    '    await wait(() => earlyShell.window.isDestroyed() && earlyUi.isDestroyed());\n'
    '    assert.deepEqual(fs.readFileSync(path.join(savedDirectory, SESSION_FILE)), savedBytes);\n'
    "    pass('BUG-112: closing the window while it starts resolves normally and leaves saved tabs unchanged');\n"
)

LAUNCH_OLD = (
    "    Pass 'idle launcher profile prunes expired history without opening any website'\n"
    '} finally {\n'
    '    if (-not $browserProcess.HasExited) {\n'
    '        $normalClose = [VoidHorizon.LauncherFixture.WindowProbe]::CloseWindow($browserProcess.Id)\n'
    '        if (-not $normalClose -or -not $browserProcess.WaitForExit(10000)) {\n'
    '            # Only the process returned by our guarded, fresh-profile fixture launch.\n'
    '            Stop-Process -Id $browserProcess.Id -Force -ErrorAction SilentlyContinue\n'
    "            throw 'Fixture required forced cleanup instead of normal window close.'\n"
    '        }\n'
    '    }\n'
    '}\n'
    '$history = Get-Content -LiteralPath $historyFile -Raw | ConvertFrom-Json\n'
    "if ($history.entries.Count -ne 1 -or $history.entries[0].url -ne $recent.url) { throw 'Idle close did not preserve pruned fixture history.' }\n"
    "Pass 'normal window close exits the fixture process and preserves pruned history'\n"
)
LAUNCH_NEW = (
    "    Pass 'idle launcher profile prunes expired history without opening any website'\n"
    '    # BUG-112: a window exists before the trusted UI has loaded. A fresh profile writes its\n'
    '    # session snapshot only after startup finished, so wait for it before the normal close.\n'
    "    $sessionFile = Join-Path $profileDirectory 'session.json'\n"
    '    $deadline = [DateTime]::UtcNow.AddSeconds(15)\n'
    '    while (-not (Test-Path -LiteralPath $sessionFile) -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 100 }\n'
    "    if (-not (Test-Path -LiteralPath $sessionFile)) { throw 'Launcher did not finish starting (no session snapshot).' }\n"
    '} finally {\n'
    '    if (-not $browserProcess.HasExited) {\n'
    '        $normalClose = [VoidHorizon.LauncherFixture.WindowProbe]::CloseWindow($browserProcess.Id)\n'
    '        if (-not $normalClose -or -not $browserProcess.WaitForExit(10000)) {\n'
    '            # Only the process returned by our guarded, fresh-profile fixture launch.\n'
    '            Stop-Process -Id $browserProcess.Id -Force -ErrorAction SilentlyContinue\n'
    "            throw 'Fixture required forced cleanup instead of normal window close.'\n"
    '        }\n'
    '    }\n'
    '}\n'
    '$browserProcess.WaitForExit()\n'
    "if ($browserProcess.ExitCode -ne 0) { throw ('Normal window close exited with code ' + $browserProcess.ExitCode + ', not 0.') }\n"
    '$history = Get-Content -LiteralPath $historyFile -Raw | ConvertFrom-Json\n'
    "if ($history.entries.Count -ne 1 -or $history.entries[0].url -ne $recent.url) { throw 'Idle close did not preserve pruned fixture history.' }\n"
    "Pass 'normal window close after startup exits 0 and preserves pruned history'\n"
    '# BUG-112: closing the window while it is still starting is a normal quit (exit 0), not a\n'
    '# startup failure. Same production entry, its own fresh TEMP profile, no address.\n'
    "$electronExe = Join-Path $projectRoot 'node_modules\\electron\\dist\\electron.exe'\n"
    '$exercised = $false\n'
    'for ($attempt = 1; $attempt -le 3 -and -not $exercised; $attempt++) {\n'
    "    $earlyProfile = Join-Path $env:TEMP ('void-horizon-launcher-early ' + [Guid]::NewGuid().ToString('N'))\n"
    '    New-Item -ItemType Directory -Path $earlyProfile | Out-Null\n'
    "    $earlyLog = Join-Path $destination ('early-close-' + $attempt + '.log')\n"
    "    $early = Start-Process -FilePath $electronExe -ArgumentList @(('\"' + $projectRoot + '\"'), ('\"--user-data-dir=' + $earlyProfile + '\"')) -RedirectStandardError $earlyLog -PassThru\n"
    '    $null = $early.Handle # Cache the handle so ExitCode is still readable after exit.\n'
    '    $deadline = [DateTime]::UtcNow.AddSeconds(15)\n'
    '    while (-not [VoidHorizon.LauncherFixture.WindowProbe]::HasWindow($early.Id) -and -not $early.HasExited -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 10 }\n'
    '    $earlyClose = [VoidHorizon.LauncherFixture.WindowProbe]::CloseWindow($early.Id)\n'
    '    if (-not $earlyClose -or -not $early.WaitForExit(15000)) {\n'
    '        if (-not $early.HasExited) { Stop-Process -Id $early.Id -Force -ErrorAction SilentlyContinue }\n'
    "        throw 'Early-close fixture did not open a window or required forced cleanup.'\n"
    '    }\n'
    '    $early.WaitForExit()\n'
    "    if ($early.ExitCode -ne 0) { throw ('Closing during startup exited with code ' + $early.ExitCode + ', not 0.') }\n"
    "    if ((Get-Content -LiteralPath $earlyLog -Raw) -match 'startup failed') { throw 'Closing during startup was reported as a startup failure.' }\n"
    '    # No snapshot means the close really landed before startup finished; otherwise retry.\n'
    "    $exercised = -not (Test-Path -LiteralPath (Join-Path $earlyProfile 'session.json'))\n"
    '}\n'
    "if (-not $exercised) { throw 'The early close never landed before startup finished in 3 attempts.' }\n"
    "Pass 'BUG-112: closing the window during startup quits normally (exit 0) without a startup error'\n"
)

apply('BUG-112_close_during_startup', [
    ('src/main/browser-shell.ts', SHELL_OPEN_OLD, SHELL_OPEN_NEW),
    ('test/shell/run.ts', TEST_IMPORT_OLD, TEST_IMPORT_NEW),
    ('test/shell/run.ts', TEST_CASE_OLD, TEST_CASE_NEW),
    ('test/launcher/run.ps1', LAUNCH_OLD, LAUNCH_NEW),
])
