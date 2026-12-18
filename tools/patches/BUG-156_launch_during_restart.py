"""BUG-156 (rest): opening VOID HORIZON during an update restart never breaks the restart.

- A launch by hand (shortcut, taskbar) while a restart helper holds its lock exits at once in main.ts, before it takes
  the instance lock or opens anything. A browser opened then would hold the install folder open (the helper then gives
  up: "Another VOID HORIZON window ... stayed open") or take the single-instance lock from the version the helper
  starts. The helper passes --void-horizon-restart to the versions it starts, so they start normally.
- The quitting browser ignores a launch forwarded to it while its status is "restarting": a new window would stop the
  quit.
- The helper: a start that exits because it handed over to a VOID HORIZON window already open (single instance) is not
  a failed start any more; the helper keeps waiting for that window's start report. Before, it reverted the update and
  closed the owner's window.

Run: python "tools\\patches\\BUG-156_launch_during_restart.py"  (idempotent)
RED first: python "tools\\patches\\BUG-156_launch_during_restart.py" --tests-only
"""
import sys

from patchlib import apply

NAME = 'BUG-156_launch_during_restart'
CONFIG = 'src/main/update/install-config.ts'
MAIN = 'src/main/main.ts'
HELPER = 'scripts/update-helper.ps1'
HELPER_TEST = 'test/app-update/helper.ts'
E2E = 'test/e2e-update/run.ts'

SOURCE = [
    (CONFIG,
     "  finally { if (handle !== undefined) fs.closeSync(handle); }\n"
     "}\n",
     "  finally { if (handle !== undefined) fs.closeSync(handle); }\n"
     "}\n"
     "/** BUG-156: the switch the restart helper gives each version it starts. */\n"
     "export const RESTART_SWITCH = 'void-horizon-restart';\n"
     "/**\n"
     " * BUG-156: true for a launch by hand (shortcut, taskbar) while a restart helper switches versions. Such a launch\n"
     " * must not start a browser: it would block or undo the switch. The helper's own start carries RESTART_SWITCH.\n"
     " */\n"
     "export function restartUnderWay(root: string, startedByHelper: boolean): boolean {\n"
     "  return !startedByHelper && helperRunning(root);\n"
     "}\n"),

    (MAIN,
     "import { createAppUpdater } from './update/setup';\n",
     "import { findInstallation, restartUnderWay, RESTART_SWITCH } from './update/install-config';\n"
     "import { createAppUpdater } from './update/setup';\n"),
    (MAIN,
     "const target = launchTarget(process.argv, app.isPackaged);\n"
     "const primary = app.requestSingleInstanceLock(forwardedLaunch(target));\n",
     "const target = launchTarget(process.argv, app.isPackaged);\n"
     "// BUG-156: a launch by hand while the restart helper switches versions exits here at once, before it takes the\n"
     "// instance lock or opens anything. The version the helper starts carries RESTART_SWITCH and starts normally.\n"
     "const updating = restartUnderWayHere();\n"
     "const primary = !updating && app.requestSingleInstanceLock(forwardedLaunch(target));\n"),
    (MAIN,
     "const pending: (string | undefined)[] = [];\n",
     "const pending: (string | undefined)[] = [];\n"
     "let restarting = (): boolean => false;\n"
     "\n"
     "function restartUnderWayHere(): boolean {\n"
     "  try {\n"
     "    const lookup = findInstallation(process.execPath, app.getVersion(), app.isPackaged);\n"
     "    return lookup.installed && restartUnderWay(lookup.installation.root, app.commandLine.hasSwitch(RESTART_SWITCH));\n"
     "  } catch { return false; }\n"
     "}\n"),
    (MAIN,
     "  app.on('second-instance', (_event, _argv, _directory, data) => {\n",
     "  app.on('second-instance', (_event, _argv, _directory, data) => {\n"
     "    // BUG-156: no window while quitting for an update restart; it would stop the quit. The new version opens itself.\n"
     "    if (restarting()) return;\n"),
    (MAIN,
     "  app.once('will-quit', () => { appUpdater.willQuit(); appUpdater.dispose(); });\n",
     "  app.once('will-quit', () => { appUpdater.willQuit(); appUpdater.dispose(); });\n"
     "  restarting = () => appUpdater.state.status === 'restarting';\n"),

    (HELPER,
     "    if ($UserDataDir) { return Start-Process -FilePath $exe -WorkingDirectory $current -ArgumentList ('\"--user-data-dir=' + ($UserDataDir -replace '(\\\\+)$', '$1$1') + '\"') -PassThru }\n"
     "    return Start-Process -FilePath $exe -WorkingDirectory $current -PassThru\n",
     "    # BUG-156: the browser knows this start is the helper's; a launch by hand during the switch exits at once.\n"
     "    $arguments = @('--void-horizon-restart')\n"
     "    if ($UserDataDir) { $arguments += '\"--user-data-dir=' + ($UserDataDir -replace '(\\\\+)$', '$1$1') + '\"' }\n"
     "    return Start-Process -FilePath $exe -WorkingDirectory $current -ArgumentList $arguments -PassThru\n"),
    (HELPER,
     "    $deadline = (Get-Date).AddSeconds($StartTimeoutSeconds)\n"
     "    while ((Get-Date) -lt $deadline) {\n",
     "    $deadline = (Get-Date).AddSeconds($StartTimeoutSeconds)\n"
     "    $handedOver = $false\n"
     "    while ((Get-Date) -lt $deadline) {\n"),
    (HELPER,
     "        if ($process.HasExited) { Log \"version $Version exited with code $($process.ExitCode) before it started\"; break }\n",
     "        if ($process.HasExited) {\n"
     "            # BUG-156: a start that handed over to a VOID HORIZON window already open (single instance): that window\n"
     "            # reports the start instead, so keep waiting while one runs.\n"
     "            if (-not $handedOver -and (Get-InstallProcesses).Count -gt 0) { $handedOver = $true; Log \"version $Version handed over to a VOID HORIZON window that was already open (exit code $($process.ExitCode)); waiting for its start report\" }\n"
     "            elseif (-not $handedOver) { Log \"version $Version exited with code $($process.ExitCode) before it started\"; break }\n"
     "            elseif ((Get-InstallProcesses).Count -eq 0) { Log 'that window closed before it reported a start'; break }\n"
     "        }\n"),
]

TESTS = [
    # --- helper: a hand-over start, the restart switch, and the launch guard ---
    (HELPER_TEST,
     "import { readResult } from '../../src/main/update/install-config';\n",
     "import { readResult, restartUnderWay } from '../../src/main/update/install-config';\n"),
    (HELPER_TEST,
     "  '    if (mode == \"broken\") return 3;',\n",
     "  '    if (mode == \"handover\" && Array.IndexOf(Environment.GetCommandLineArgs(), \"--child\") < 0) { System.Diagnostics.Process.Start(System.Reflection.Assembly.GetExecutingAssembly().Location, \"--child\"); return 0; }',\n"
     "  '    if (mode == \"handover\") Thread.Sleep(1500);',\n"
     "  '    if (mode == \"broken\") return 3;',\n"),
    (HELPER_TEST,
     "function appFolder(version: string, mode: 'ok' | 'broken' | 'hang', stub: string): void {\n",
     "function appFolder(version: string, mode: 'ok' | 'broken' | 'hang' | 'handover', stub: string): void {\n"),
    (HELPER_TEST,
     "  assert.ok(fs.readFileSync(path.join(INSTALL, 'commandline-0.1.1.txt'), 'utf8').includes(`\"--user-data-dir=${profileDir}\"`), 'the same profile folder is passed on');\n",
     "  assert.ok(fs.readFileSync(path.join(INSTALL, 'commandline-0.1.1.txt'), 'utf8').includes(`\"--user-data-dir=${profileDir}\"`), 'the same profile folder is passed on');\n"
     "  assert.equal(fs.readFileSync(path.join(INSTALL, 'args-0.1.1.txt'), 'utf8').split('\\n')[0], '--void-horizon-restart', 'BUG-156: the helper marks its own start');\n"),
    (HELPER_TEST,
     "  assert.deepEqual(fs.readFileSync(path.join(INSTALL, 'args-0.1.1.txt'), 'utf8').split('\\n'), [`--user-data-dir=${slashedProfile}`]);\n",
     "  assert.deepEqual(fs.readFileSync(path.join(INSTALL, 'args-0.1.1.txt'), 'utf8').split('\\n'), ['--void-horizon-restart', `--user-data-dir=${slashedProfile}`]);\n"),
    (HELPER_TEST,
     "  console.log(`Update helper summary: ${results.length} PASS`);\n",
     "  // BUG-156: a start that hands over to a VOID HORIZON window already open (single instance) is not a failed start.\n"
     "  stopStubs(); appFolder('0.1.5', 'handover', stub);\n"
     "  quitting = parent(1);\n"
     "  const handed = helper('app-0.1.5', '0.1.5', 'update', quitting.pid, ['-StartTimeoutSeconds', '30']);\n"
     "  assert.equal(handed.status, 0, handed.output);\n"
     "  assert.match(handed.output, /handed over to a VOID HORIZON window that was already open/);\n"
     "  assert.equal(current(), 'app-0.1.5'); assert.equal(readResult(INSTALL)?.outcome, 'updated'); assert.equal(readResult(INSTALL)?.version, '0.1.5');\n"
     "  pass('BUG-156: a start that hands over to a window already open waits for that window\\'s report instead of reverting');\n"
     "\n"
     "  // BUG-156: while a restart helper holds its lock, a launch by hand stands back; the helper's own start does not.\n"
     "  stopStubs();\n"
     "  const sleep = (ms: number): void => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };\n"
     "  assert.equal(restartUnderWay(INSTALL, false), false, 'no helper, no restart');\n"
     "  const holder = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',\n"
     "    `$f = [IO.File]::Open(${quote(path.join(INSTALL, 'update-helper.lock'))}, 'OpenOrCreate', 'ReadWrite', 'None'); Start-Sleep -Seconds 60`], { stdio: 'ignore', windowsHide: true });\n"
     "  try {\n"
     "    for (const end = Date.now() + 20_000; !restartUnderWay(INSTALL, false) && Date.now() < end;) sleep(100);\n"
     "    assert.equal(restartUnderWay(INSTALL, false), true, 'a launch by hand during the switch');\n"
     "    assert.equal(restartUnderWay(INSTALL, true), false, 'the version the helper starts');\n"
     "  } finally { holder.kill(); }\n"
     "  for (const end = Date.now() + 20_000; restartUnderWay(INSTALL, false) && Date.now() < end;) sleep(100);\n"
     "  assert.equal(restartUnderWay(INSTALL, false), false, 'the lock is free again');\n"
     "  pass('BUG-156: a held helper lock marks a launch by hand as during a restart; the helper\\'s own start is not');\n"
     "\n"
     "  console.log(`Update helper summary: ${results.length} PASS`);\n"),

    # --- e2e: the real packaged browser, launched by hand while the lock is held ---
    (E2E,
     "import { readResult } from '../../src/main/update/install-config';\n",
     "import { helperRunning, readResult } from '../../src/main/update/install-config';\n"),
    (E2E,
     "  stage = 'first launch';\n",
     "  stage = 'launch during a restart';\n"
     "  // BUG-156: while a restart helper holds its lock, the installed browser launched by hand exits at once.\n"
     "  const lock = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',\n"
     "    `$f = [IO.File]::Open(${quote(path.join(INSTALL, 'update-helper.lock'))}, 'OpenOrCreate', 'ReadWrite', 'None'); Start-Sleep -Seconds 120`], { stdio: 'ignore', windowsHide: true });\n"
     "  try {\n"
     "    await wait(() => helperRunning(INSTALL), 20_000);\n"
     "    const byHand = spawnSync(path.join(INSTALL, 'current', 'VOID HORIZON.exe'), [`--user-data-dir=${PROFILE}`], { timeout: 60_000, windowsHide: false });\n"
     "    assert.equal(byHand.status, 0, `exits at once (status ${byHand.status}, signal ${byHand.signal})`);\n"
     "    assert.equal(started('0.1.0'), undefined, 'it never started a browser');\n"
     "  } finally { lock.kill(); }\n"
     "  await wait(() => !helperRunning(INSTALL), 20_000);\n"
     "  pass('BUG-156: launched by hand while a restart helper holds its lock, the installed browser exits at once and opens nothing');\n"
     "\n"
     "  stage = 'first launch';\n"),
]

if __name__ == '__main__':
    # --tests-and-export: the tests plus only the new install-config export, for a behavioural RED of the helper.
    if '--tests-only' in sys.argv: apply(NAME, TESTS)
    elif '--tests-and-export' in sys.argv: apply(NAME, TESTS + SOURCE[:1])
    else: apply(NAME, TESTS + SOURCE)
