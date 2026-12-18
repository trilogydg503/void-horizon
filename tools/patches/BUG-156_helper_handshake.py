"""BUG-156: a restart whose helper never starts closed VOID HORIZON silently, every time (third PC, 2026-12-18).

The app started the restart helper only at will-quit, after its windows had closed, and quit whatever happened. On the
third PC the trampoline ran five times and the helper never once: the browser just closed. Now:

- The app starts the helper while its windows are still open (asynchronously) and passes a one-time -Token.
- The helper writes update-helper-ready.json with that token once it holds its lock and has checked the version, then
  waits. The app quits only after it sees that report (20 s). Otherwise it stays open, says the update helper could not
  start, and writes update-helper-cancel.json so a late helper stands down.
- As the app really quits (will-quit) it writes update-go.json with the token. After the app has exited the helper
  switches only if that note is there; a cancelled close (a page that stayed) changes nothing, and so does a cancel.
- A go note still there at the next start (older than 5 s, helper lock free) means the helper stopped when the app
  closed: the app records a failed result, so About says the restart did not finish instead of nothing.
- A helper script without the handshake (from 0.1.33 or older) is still started at will-quit exactly as before. Note:
  the update *to* 0.1.34 is run by the old app, so on a PC with BUG-156 it still needs the install kit.
- The helper logs each step; the uninstaller also removes the three handshake files.

Run: python "tools\\patches\\BUG-156_helper_handshake.py"  (idempotent)
RED first: python "tools\\patches\\BUG-156_helper_handshake.py" --tests-only
"""
import sys

from patchlib import apply

NAME = 'BUG-156_helper_handshake'
UPDATER = 'src/main/update/app-updater.ts'
CONFIG = 'src/main/update/install-config.ts'
HELPER = 'scripts/update-helper.ps1'

SOURCE = [
    # --- install-config.ts: the handshake files ---
    (CONFIG,
     "export const RESULT_FILE = 'update-result.json';\n",
     "export const RESULT_FILE = 'update-result.json';\n"
     "/** BUG-156: the restart handshake. The helper reports that it waits; the app confirms as it quits, or cancels. */\n"
     "export const READY_FILE = 'update-helper-ready.json';\n"
     "export const GO_FILE = 'update-go.json';\n"
     "export const CANCEL_FILE = 'update-helper-cancel.json';\n"),
    (CONFIG,
     "export interface HelperResult {",
     "/** BUG-156: the waiting helper's report for this restart's token. */\n"
     "export function helperReady(root: string, token: string): boolean {\n"
     "  const read = readVersionedJson(path.join(root, READY_FILE), MAX_CONFIG_BYTES, 1);\n"
     "  return read.kind === 'ok' && read.record['token'] === token;\n"
     "}\n"
     "export function writeHandoff(root: string, file: typeof GO_FILE | typeof CANCEL_FILE, token: string, extra: Record<string, string> = {}): void {\n"
     "  writeJsonAtomic(path.join(root, file), { schema: 1, token, at: new Date().toISOString(), ...extra }, undefined, MAX_CONFIG_BYTES);\n"
     "}\n"
     "export function clearHandoff(root: string): void {\n"
     "  for (const file of [READY_FILE, GO_FILE, CANCEL_FILE]) fs.rmSync(path.join(root, file), { force: true });\n"
     "}\n"
     "/** True while a restart helper holds its lock (it opens it without sharing). */\n"
     "export function helperRunning(root: string): boolean {\n"
     "  let handle: number | undefined;\n"
     "  try { handle = fs.openSync(path.join(root, 'update-helper.lock'), 'r+'); return false; }\n"
     "  catch (error: unknown) { return ['EBUSY', 'EPERM', 'EACCES'].includes((error as NodeJS.ErrnoException).code ?? ''); }\n"
     "  finally { if (handle !== undefined) fs.closeSync(handle); }\n"
     "}\n"
     "/**\n"
     " * BUG-156: a go note that no helper took (older than `minAgeMs`, no helper running) means the helper stopped when\n"
     " * VOID HORIZON closed. Record it as a failed restart so About says so; true when one was recorded.\n"
     " */\n"
     "export function reportUnfinishedRestart(root: string, minAgeMs: number, now = Date.now()): boolean {\n"
     "  const file = path.join(root, GO_FILE);\n"
     "  const read = readVersionedJson(file, MAX_CONFIG_BYTES, 1);\n"
     "  if (read.kind === 'missing') return false;\n"
     "  const record: Record<string, unknown> = read.kind === 'ok' ? read.record : {};\n"
     "  const { version, previous, at, mode } = record;\n"
     "  const when = typeof at === 'string' ? Date.parse(at) : NaN;\n"
     "  if (read.kind === 'ok' && (!Number.isNaN(when) && now - when < minAgeMs || helperRunning(root))) return false;\n"
     "  fs.rmSync(file, { force: true });\n"
     "  if (!parseVersion(version) || typeof previous !== 'string' || previous !== '' && !parseVersion(previous)) return false;\n"
     "  writeJsonAtomic(path.join(root, RESULT_FILE), {\n"
     "    schema: 1, outcome: 'failed', version, previous, at: new Date(Number.isNaN(when) ? now : when).toISOString(),\n"
     "    detail: `The ${mode === 'rollback' ? 'switch-back' : 'update'} helper stopped when VOID HORIZON closed, so nothing was changed. Its log is update-helper.log in the install folder.`,\n"
     "  }, undefined, MAX_CONFIG_BYTES);\n"
     "  return true;\n"
     "}\n"
     "\n"
     "export interface HelperResult {"),

    # --- app-updater.ts ---
    (UPDATER,
     "import { spawnSync } from 'node:child_process';\n",
     "import { spawn, spawnSync } from 'node:child_process';\n"
     "import crypto from 'node:crypto';\n"),
    (UPDATER,
     "import { keptPrevious, markStarted, readResult, saveChecks, STARTED_FILE, type HelperResult, type InstallLookup, type Installation } from './install-config';\n",
     "import { CANCEL_FILE, clearHandoff, GO_FILE, helperReady, keptPrevious, markStarted, READY_FILE, readResult, reportUnfinishedRestart, saveChecks, STARTED_FILE, writeHandoff, type HelperResult, type InstallLookup, type Installation } from './install-config';\n"),
    (UPDATER,
     "const HELPER_RESULT_MS = 90_000;\n",
     "const HELPER_RESULT_MS = 90_000;\n"
     "// BUG-156: how long the app waits for a started helper to report that it waits, and when an untaken go note counts.\n"
     "const HELPER_READY_MS = 20_000;\n"
     "const UNFINISHED_GO_MS = 5_000;\n"),
    (UPDATER,
     "  readonly spawnHelper?: (helper: string, args: string[]) => void;\n",
     "  readonly spawnHelper?: (helper: string, args: string[]) => void | boolean | Promise<boolean>;\n"
     "  /** Internal test seam; production waits 20 seconds for the helper's report. */\n"
     "  readonly helperReadyMs?: number;\n"),
    (UPDATER,
     "type Pending = { readonly helper: string; readonly target: string; readonly mode: 'update' | 'rollback' };\n",
     "type Pending = { readonly helper: string; readonly target: string; readonly mode: 'update' | 'rollback'; readonly token?: string };\n"),
    (UPDATER,
     "export function launchHelper(helper: string, args: readonly string[]): boolean {\n"
     "  const powershell = path.join(process.env['SystemRoot'] ?? 'C:\\\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');\n"
     "  const literal = (value: string): string => `'${value.replaceAll(\"'\", \"''\")}'`;\n"
     "  // Start-Process joins ArgumentList with spaces, so each element carries its own double quotes.\n"
     "  // Backslashes before a closing quote are doubled, or a drive-root \"D:\\\" swallows it (BUG-101).\n"
     "  const list = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', helper, ...args]\n"
     "    .map((value) => literal(`\"${value.replace(/(\\\\+)$/, '$1$1')}\"`)).join(',');\n"
     "  const result = spawnSync(powershell, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command',\n"
     "    `Start-Process -FilePath ${literal(powershell)} -WindowStyle Hidden -ArgumentList ${list}`], { stdio: 'ignore', windowsHide: true, timeout: 15_000 });\n"
     "  // False: the app simply finishes quitting on the current version; nothing was changed.\n"
     "  return result.status === 0;\n"
     "}\n",
     "export function launchHelper(helper: string, args: readonly string[]): boolean {\n"
     "  const { powershell, argv } = trampoline(helper, args);\n"
     "  const result = spawnSync(powershell, argv, { stdio: 'ignore', windowsHide: true, timeout: 15_000 });\n"
     "  // False: the app simply finishes quitting on the current version; nothing was changed.\n"
     "  return result.status === 0;\n"
     "}\n"
     "/** BUG-156: the same launch while the windows are still open, without blocking the main process. */\n"
     "export function launchHelperAsync(helper: string, args: readonly string[]): Promise<boolean> {\n"
     "  const { powershell, argv } = trampoline(helper, args);\n"
     "  return new Promise((resolve) => {\n"
     "    let timer: NodeJS.Timeout | undefined;\n"
     "    const done = (ok: boolean): void => { clearTimeout(timer); resolve(ok); };\n"
     "    try {\n"
     "      const child = spawn(powershell, argv, { stdio: 'ignore', windowsHide: true });\n"
     "      timer = setTimeout(() => { child.kill(); done(false); }, 15_000);\n"
     "      child.once('error', () => done(false));\n"
     "      child.once('exit', (code) => done(code === 0));\n"
     "    } catch { done(false); }\n"
     "  });\n"
     "}\n"
     "/** BUG-156: helpers from 0.1.34 on report that they wait; older ones are still started at quit, as they expect. */\n"
     "export function supportsHandshake(helper: string): boolean {\n"
     "  try { return fs.readFileSync(helper, 'utf8').includes(READY_FILE); } catch { return false; }\n"
     "}\n"
     "function trampoline(helper: string, args: readonly string[]): { powershell: string; argv: string[] } {\n"
     "  const powershell = path.join(process.env['SystemRoot'] ?? 'C:\\\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');\n"
     "  const literal = (value: string): string => `'${value.replaceAll(\"'\", \"''\")}'`;\n"
     "  // Start-Process joins ArgumentList with spaces, so each element carries its own double quotes.\n"
     "  // Backslashes before a closing quote are doubled, or a drive-root \"D:\\\" swallows it (BUG-101).\n"
     "  const list = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', helper, ...args]\n"
     "    .map((value) => literal(`\"${value.replace(/(\\\\+)$/, '$1$1')}\"`)).join(',');\n"
     "  return { powershell, argv: ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command',\n"
     "    `Start-Process -FilePath ${literal(powershell)} -WindowStyle Hidden -ArgumentList ${list}`] };\n"
     "}\n"),
    (UPDATER,
     "    const since = Date.now();\n"
     "    try { markStarted(this.installation, process.pid); } catch { /* The helper then reverts; it reports why. */ }\n",
     "    const since = Date.now();\n"
     "    // BUG-156: a go note that no helper took: the last restart stopped as VOID HORIZON closed. About says so.\n"
     "    try { if (reportUnfinishedRestart(this.installation.root, UNFINISHED_GO_MS)) this.refresh(); } catch { /* Checked again next start. */ }\n"
     "    try { markStarted(this.installation, process.pid); } catch { /* The helper then reverts; it reports why. */ }\n"),
    (UPDATER,
     "    this.begin({ helper, target: version, mode: 'update' }, `Restarting into VOID HORIZON ${version}…`);\n",
     "    void this.handOver({ helper, target: version, mode: 'update' }, `Restarting into VOID HORIZON ${version}…`);\n"),
    (UPDATER,
     "    this.begin({ helper, target: previous, mode: 'rollback' }, `Restarting into VOID HORIZON ${previous}…`);\n",
     "    void this.handOver({ helper, target: previous, mode: 'rollback' }, `Restarting into VOID HORIZON ${previous}…`);\n"),
    (UPDATER,
     "    this.pending = undefined;\n"
     "    (this.options.spawnHelper ?? launchHelper)(pending.helper, ['-InstallRoot', installation.root, '-Version', pending.target, '-Mode', pending.mode, '-ParentPid', String(process.pid), ...(this.options.relaunchArgs ?? [])]);\n"
     "  }\n",
     "    this.pending = undefined;\n"
     "    if (pending.token) {\n"
     "      // BUG-156: the helper already waits; it switches only on this note, written as the app really quits.\n"
     "      try { writeHandoff(installation.root, GO_FILE, pending.token, { version: pending.target, previous: this.options.version, mode: pending.mode }); } catch { /* The helper then changes nothing. */ }\n"
     "      return;\n"
     "    }\n"
     "    void (this.options.spawnHelper ?? launchHelper)(pending.helper, this.helperArgs(pending));\n"
     "  }\n"
     "\n"
     "  private helperArgs(pending: Pending): string[] {\n"
     "    return ['-InstallRoot', this.installation!.root, '-Version', pending.target, '-Mode', pending.mode, '-ParentPid', String(process.pid), ...(this.options.relaunchArgs ?? [])];\n"
     "  }\n"
     "\n"
     "  /**\n"
     "   * BUG-156: start the helper while the windows are still open and quit only once it reports that it waits. A helper\n"
     "   * that never reports (security software, say) leaves the browser open with a sentence, never closed silently.\n"
     "   */\n"
     "  private async handOver(pending: Pending, detail: string): Promise<void> {\n"
     "    const installation = this.installation!;\n"
     "    if (!supportsHandshake(pending.helper)) { this.begin(pending, detail); return; }\n"
     "    const before = this.current.status;\n"
     "    const token = crypto.randomBytes(16).toString('hex');\n"
     "    this.pending = { ...pending, token };\n"
     "    this.clearSchedule();\n"
     "    this.set({ status: 'restarting', detail: 'Starting the update helper…' });\n"
     "    let launched: boolean;\n"
     "    try {\n"
     "      clearHandoff(installation.root);\n"
     "      launched = await (this.options.spawnHelper ?? launchHelperAsync)(pending.helper, [...this.helperArgs(pending), '-Token', token]) !== false;\n"
     "    } catch { launched = false; }\n"
     "    const deadline = Date.now() + (this.options.helperReadyMs ?? HELPER_READY_MS);\n"
     "    while (launched && !this.disposed && !helperReady(installation.root, token) && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 100));\n"
     "    if (this.disposed) return;\n"
     "    this.pending = undefined;\n"
     "    if (!launched || !helperReady(installation.root, token)) {\n"
     "      try { writeHandoff(installation.root, CANCEL_FILE, token); } catch { /* A late helper then times out; it changes nothing without a go note. */ }\n"
     "      this.set({ status: before === 'ready' ? 'ready' : 'idle', detail: [\n"
     "        'VOID HORIZON could not start its update helper, so nothing changed and it stays open.',\n"
     "        `Security software may have stopped the hidden Windows PowerShell that switches versions. The helper's log is update-helper.log in ${installation.root}.`,\n"
     "        'Try again, or update with an install kit.'].join(' ') });\n"
     "      if (before !== 'ready') this.schedule(this.options.intervalMs ?? CHECK_INTERVAL_MS);\n"
     "      return;\n"
     "    }\n"
     "    this.begin({ ...pending, token }, detail, before);\n"
     "  }\n"),
    (UPDATER,
     "  private begin(pending: Pending, detail: string): void {\n"
     "    this.clearSchedule();\n"
     "    this.pending = pending;\n"
     "    const before = this.current.status;\n",
     "  private begin(pending: Pending, detail: string, before = this.current.status): void {\n"
     "    this.clearSchedule();\n"
     "    this.pending = pending;\n"),
    (UPDATER,
     "    this.cancelTimer = setTimeout(() => {\n"
     "      if (!this.pending || this.disposed) return;\n"
     "      this.pending = undefined;\n",
     "    this.cancelTimer = setTimeout(() => {\n"
     "      if (!this.pending || this.disposed) return;\n"
     "      // BUG-156: the waiting helper stands down at once instead of after its own timeout.\n"
     "      if (this.pending.token) try { writeHandoff(this.installation!.root, CANCEL_FILE, this.pending.token); } catch { /* It times out instead. */ }\n"
     "      this.pending = undefined;\n"),

    # --- update-helper.ps1 ---
    (HELPER,
     "# 4. Report the outcome in update-result.json; keep the active and previous versions.\n",
     "# 4. Report the outcome in update-result.json; keep the active and previous versions.\n"
     "# BUG-156: with -Token (apps from 0.1.34 on) the app starts this helper before it closes and waits for\n"
     "# update-helper-ready.json; the helper switches only if the app left update-go.json as it really quit, and stands\n"
     "# down on update-helper-cancel.json. Without -Token it behaves as before (started at quit by older apps).\n"),
    (HELPER,
     "    [string]$UserDataDir = ''\n"
     ")\n",
     "    [string]$UserDataDir = '',\n"
     "    # BUG-156: this restart's one-time handshake token (32 hex); empty for older apps.\n"
     "    [string]$Token = ''\n"
     ")\n"),
    (HELPER,
     "$current = Join-Path $InstallRoot 'current'\n"
     "$currentItem",
     "if ($Token -and $Token -cnotmatch '^[0-9a-f]{32}$') { Log 'invalid handshake token'; exit 1 }\n"
     "$current = Join-Path $InstallRoot 'current'\n"
     "$currentItem"),
    (HELPER,
     "# 1. Wait for the browser to finish quitting (beforeunload, saved tabs, private cleanup).\n"
     "$parent = Get-Process -Id $ParentPid -ErrorAction SilentlyContinue\n"
     "if ($parent -and -not $parent.WaitForExit($CloseTimeoutSeconds * 1000)) {\n",
     "# 1. Wait for the browser to finish quitting (beforeunload, saved tabs, private cleanup).\n"
     "$parent = Get-Process -Id $ParentPid -ErrorAction SilentlyContinue\n"
     "if ($Token) {\n"
     "    $readyFile = Join-Path $InstallRoot 'update-helper-ready.json'\n"
     "    $goFile = Join-Path $InstallRoot 'update-go.json'\n"
     "    $cancelFile = Join-Path $InstallRoot 'update-helper-cancel.json'\n"
     "    function Read-Token([string]$path) { try { return [string](Get-Content -LiteralPath $path -Raw -ErrorAction Stop | ConvertFrom-Json).token } catch { return '' } }\n"
     "    Write-JsonAtomic $readyFile ([ordered]@{ schema = 1; token = $Token; pid = $PID })\n"
     "    Log \"ready; waiting for VOID HORIZON (process $ParentPid) to close\"\n"
     "    $deadline = (Get-Date).AddSeconds($CloseTimeoutSeconds)\n"
     "    while ($parent -and -not $parent.HasExited) {\n"
     "        if ((Read-Token $cancelFile) -eq $Token) { Log 'VOID HORIZON cancelled the restart; nothing was changed'; Remove-Item -LiteralPath $readyFile, $cancelFile -Force -ErrorAction SilentlyContinue; exit 0 }\n"
     "        if ((Get-Date) -gt $deadline) { Log 'VOID HORIZON did not close; nothing was changed'; Remove-Item -LiteralPath $readyFile -Force -ErrorAction SilentlyContinue; exit 0 }\n"
     "        Start-Sleep -Milliseconds 250\n"
     "    }\n"
     "    Remove-Item -LiteralPath $readyFile -Force -ErrorAction SilentlyContinue\n"
     "    if ((Read-Token $goFile) -ne $Token) { Log 'VOID HORIZON closed without confirming the restart; nothing was changed'; exit 0 }\n"
     "    Remove-Item -LiteralPath $goFile -Force -ErrorAction SilentlyContinue\n"
     "    Log 'VOID HORIZON closed for the restart'\n"
     "} elseif ($parent -and -not $parent.WaitForExit($CloseTimeoutSeconds * 1000)) {\n"),

    # --- uninstall.ps1: the handshake files are the updater's too ---
    ('scripts/uninstall.ps1',
     "        $files = '^(install\\.json|update-result\\.json|update-started\\.json|update-helper\\.log|update-helper\\.lock|(install|update-result|update-started)\\.json\\.([0-9a-f]{32}|\\d+)\\.tmp)$'\n",
     "        $json = '(install|update-result|update-started|update-helper-ready|update-go|update-helper-cancel)\\.json'\n"
     "        $files = '^(' + $json + '|update-helper\\.log|update-helper\\.lock|' + $json + '\\.([0-9a-f]{32}|\\d+)\\.tmp)$'\n"),
]

HELPER_TEST = 'test/app-update/helper.ts'
RUN_TEST = 'test/app-update/run.ts'

TESTS = [
    # --- the real helper: handshake go, cancel and no go ---
    (HELPER_TEST,
     "  console.log(`Update helper summary: ${results.length} PASS`);\n",
     "  // BUG-156: the handshake. A stand-in for the app waits for the helper's report, then confirms, cancels or just exits.\n"
     "  const token = 'ab'.repeat(16);\n"
     "  const appSide = (behaviour: 'go' | 'cancel' | 'nogo'): { pid: number; stop: () => void } => {\n"
     "    const ready = path.join(INSTALL, 'update-helper-ready.json');\n"
     "    const note = `{\"schema\":1,\"token\":\"${token}\",\"at\":\"${new Date().toISOString()}\"}`;\n"
     "    const act = behaviour === 'go' ? `[IO.File]::WriteAllText(${quote(path.join(INSTALL, 'update-go.json'))}, ${quote(note)})`\n"
     "      : behaviour === 'cancel' ? `[IO.File]::WriteAllText(${quote(path.join(INSTALL, 'update-helper-cancel.json'))}, ${quote(note)}); Start-Sleep -Seconds 60` : '';\n"
     "    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',\n"
     "      `$end = (Get-Date).AddSeconds(60); while ((Get-Date) -lt $end -and -not ((Test-Path -LiteralPath ${quote(ready)}) -and (Get-Content -LiteralPath ${quote(ready)} -Raw) -match ${quote(token)})) { Start-Sleep -Milliseconds 100 }; ${act}`],\n"
     "    { stdio: 'ignore', windowsHide: true });\n"
     "    return { pid: child.pid!, stop: () => { child.kill(); } };\n"
     "  };\n"
     "  const log = (): string => fs.readFileSync(path.join(INSTALL, 'update-helper.log'), 'utf8');\n"
     "  const resultBefore = fs.readFileSync(path.join(INSTALL, 'update-result.json'), 'utf8');\n"
     "  stopStubs();\n"
     "  const cancelling = appSide('cancel');\n"
     "  try {\n"
     "    const started = Date.now();\n"
     "    const cancelled = helper('app-0.1.1', '0.1.0', 'rollback', cancelling.pid, ['-Token', token]);\n"
     "    assert.equal(cancelled.status, 0, cancelled.output);\n"
     "    assert.ok(Date.now() - started < 30_000, 'a cancel ends the wait at once');\n"
     "    assert.match(log(), /ready; waiting for VOID HORIZON/); assert.match(log(), /cancelled the restart; nothing was changed/);\n"
     "  } finally { cancelling.stop(); }\n"
     "  assert.equal(current(), 'app-0.1.1'); assert.equal(fs.readFileSync(path.join(INSTALL, 'update-result.json'), 'utf8'), resultBefore);\n"
     "  const silent = appSide('nogo');\n"
     "  const unconfirmed = helper('app-0.1.1', '0.1.0', 'rollback', silent.pid, ['-Token', token]);\n"
     "  assert.equal(unconfirmed.status, 0, unconfirmed.output); assert.match(log(), /closed without confirming the restart; nothing was changed/);\n"
     "  assert.equal(current(), 'app-0.1.1'); assert.equal(fs.readFileSync(path.join(INSTALL, 'update-result.json'), 'utf8'), resultBefore);\n"
     "  const confirming = appSide('go');\n"
     "  const confirmed = helper('app-0.1.1', '0.1.0', 'rollback', confirming.pid, ['-Token', token, '-StartTimeoutSeconds', '30']);\n"
     "  assert.equal(confirmed.status, 0, confirmed.output); assert.match(log(), /closed for the restart/);\n"
     "  assert.equal(current(), 'app-0.1.0'); assert.equal(readResult(INSTALL)?.outcome, 'rolled-back');\n"
     "  assert.deepEqual(['update-helper-ready.json', 'update-go.json', 'update-helper-cancel.json'].filter((name) => fs.existsSync(path.join(INSTALL, name))), []);\n"
     "  assert.equal(helper('app-0.1.1', '0.1.1', 'update', process.pid, ['-Token', 'not-a-token']).status, 1);\n"
     "  pass('BUG-156: with a token the helper reports that it waits, stands down on cancel, changes nothing without the go note and switches with it');\n"
     "\n"
     "  console.log(`Update helper summary: ${results.length} PASS`);\n"),

    # --- the app: helper first, quit on its report, go note at quit; a silent helper leaves the browser open ---
    (RUN_TEST,
     "  const spawned: { helper: string; args: string[] }[] = [];\n",
     "  const spawned: { helper: string; args: string[] }[] = [];\n"
     "  // BUG-156: stands in for a helper that reports it waits (or, with helperAnswers false, one that never starts).\n"
     "  let helperAnswers = true;\n"
     "  const fakeHelper = (script: string, args: string[]): void => {\n"
     "    spawned.push({ helper: script, args });\n"
     "    const at = args.indexOf('-Token');\n"
     "    if (helperAnswers && at >= 0) fs.writeFileSync(path.join(DATA, 'install', 'update-helper-ready.json'), JSON.stringify({ schema: 1, token: args[at + 1], pid: 1 }));\n"
     "  };\n"
     "  const note = (name: string): { token?: string; version?: string; mode?: string } => JSON.parse(fs.readFileSync(path.join(DATA, 'install', name), 'utf8')) as { token?: string; version?: string; mode?: string };\n"),
    (RUN_TEST,
     "    quit: () => { quits++; }, spawnHelper: (script, args) => { spawned.push({ helper: script, args }); },\n"
     "    firstCheckMs: 400, intervalMs: 60 * 60 * 1000,\n",
     "    quit: () => { quits++; }, spawnHelper: fakeHelper,\n"
     "    firstCheckMs: 400, intervalMs: 60 * 60 * 1000,\n"),
    (RUN_TEST,
     "    answer = true;\n"
     "    await click('about-restart'); await wait(() => quits === 1);\n"
     "    assert.equal(updater.state.status, 'restarting');\n"
     "    assert.equal(spawned.length, 0, 'the helper starts only once the app really quits');\n"
     "    updater.willQuit(); updater.willQuit();\n"
     "    assert.equal(spawned.length, 1);\n"
     "    assert.equal(spawned[0]!.helper, path.join(install, 'app-0.1.1', 'resources', 'update-helper.ps1'));\n"
     "    assert.deepEqual(spawned[0]!.args, ['-InstallRoot', install, '-Version', '0.1.1', '-Mode', 'update', '-ParentPid', String(process.pid)]);\n"
     "    pass('Restart quits through the normal path and hands over to the verified helper exactly once');\n",
     "    answer = true;\n"
     "    await click('about-restart'); await wait(() => quits === 1);\n"
     "    assert.equal(updater.state.status, 'restarting');\n"
     "    assert.equal(spawned.length, 1, 'BUG-156: the helper starts before the app quits');\n"
     "    assert.equal(spawned[0]!.helper, path.join(install, 'app-0.1.1', 'resources', 'update-helper.ps1'));\n"
     "    const token = spawned[0]!.args.at(-1)!; assert.match(token, /^[0-9a-f]{32}$/);\n"
     "    assert.deepEqual(spawned[0]!.args, ['-InstallRoot', install, '-Version', '0.1.1', '-Mode', 'update', '-ParentPid', String(process.pid), '-Token', token]);\n"
     "    assert.equal(fs.existsSync(path.join(install, 'update-go.json')), false, 'no go note before the app really quits');\n"
     "    updater.willQuit(); updater.willQuit();\n"
     "    assert.equal(spawned.length, 1, 'nothing else is started at quit');\n"
     "    assert.deepEqual({ ...note('update-go.json'), at: undefined }, { schema: 1, token, version: '0.1.1', previous: '0.1.0', mode: 'update', at: undefined });\n"
     "    pass('Restart starts the verified helper first, quits through the normal path once it reports, and confirms with a one-time go note (BUG-156)');\n"),
    (RUN_TEST,
     "      audible: () => false, privateWindows: () => 0, quit: () => { quits++; }, spawnHelper: (script, args) => { spawned.push({ helper: script, args }); },\n"
     "      firstCheckMs: 60 * 60 * 1000, intervalMs: 60 * 60 * 1000,\n",
     "      audible: () => false, privateWindows: () => 0, quit: () => { quits++; }, spawnHelper: fakeHelper, helperReadyMs: 1500,\n"
     "      firstCheckMs: 60 * 60 * 1000, intervalMs: 60 * 60 * 1000,\n"),
    (RUN_TEST,
     "      const quitsBefore: number = quits; const spawnedBefore: number = spawned.length;\n"
     "      await backClick('about-restart'); await wait(() => quits === quitsBefore + 1);\n"
     "      back.willQuit();\n"
     "      assert.equal(spawned.length, spawnedBefore + 1);\n"
     "      assert.deepEqual(spawned.at(-1)!.args, ['-InstallRoot', install, '-Version', '0.1.1', '-Mode', 'update', '-ParentPid', String(process.pid)]);\n",
     "      const quitsBefore: number = quits; const spawnedBefore: number = spawned.length;\n"
     "      // BUG-156: a helper that never reports (as on the third PC) never closes the browser, and is told to stand down.\n"
     "      helperAnswers = false;\n"
     "      await backClick('about-restart'); await wait(() => spawned.length === spawnedBefore + 1);\n"
     "      await wait(() => back.state.status === 'ready', 10_000);\n"
     "      assert.equal(quits, quitsBefore, 'the browser stays open');\n"
     "      assert.match(back.state.detail, /could not start its update helper, so nothing changed and it stays open/);\n"
     "      await wait(async () => (await backText('about-status')).includes('could not start its update helper'));\n"
     "      assert.equal(note('update-helper-cancel.json').token, spawned.at(-1)!.args.at(-1));\n"
     "      helperAnswers = true;\n"
     "      await backClick('about-restart'); await wait(() => quits === quitsBefore + 1);\n"
     "      back.willQuit();\n"
     "      assert.equal(spawned.length, spawnedBefore + 2);\n"
     "      const backToken = spawned.at(-1)!.args.at(-1)!;\n"
     "      assert.deepEqual(spawned.at(-1)!.args, ['-InstallRoot', install, '-Version', '0.1.1', '-Mode', 'update', '-ParentPid', String(process.pid), '-Token', backToken]);\n"
     "      assert.equal(note('update-go.json').token, backToken);\n"
     "      assert.equal(fs.existsSync(path.join(install, 'update-helper-cancel.json')), false, 'a new attempt clears the old cancel');\n"),
    (RUN_TEST,
     "    pass('BUG-116: once the waiting helper reports, About shows the kept previous version, the update line and Return; a vanished version never closes the browser');\n",
     "    pass('BUG-116: once the waiting helper reports, About shows the kept previous version, the update line and Return; a vanished version never closes the browser');\n"
     "\n"
     "    // BUG-156: a go note no helper took (it stopped as the app closed) becomes a failed restart in About; a fresh one waits.\n"
     "    const unfinishedRoot = path.join(DATA, 'install-156');\n"
     "    const unfinishedLookup = fakeInstall('install-156', ['0.1.1', '0.1.2']);\n"
     "    const goNote = (age: number): void => fs.writeFileSync(path.join(unfinishedRoot, 'update-go.json'),\n"
     "      JSON.stringify({ schema: 1, token: 'cd'.repeat(16), at: new Date(Date.now() - age).toISOString(), version: '0.1.3', previous: '0.1.2', mode: 'update' }));\n"
     "    goNote(0);\n"
     "    const fresh = freshUpdater(unfinishedLookup);\n"
     "    try { fresh.start(); assert.equal(fresh.state.lastResult, ''); assert.ok(fs.existsSync(path.join(unfinishedRoot, 'update-go.json')), 'a helper may still take a fresh note'); } finally { fresh.dispose(); }\n"
     "    goNote(60_000);\n"
     "    const later = freshUpdater(unfinishedLookup);\n"
     "    try {\n"
     "      later.start();\n"
     "      assert.match(later.state.lastResult, /^The last restart on .+ could not finish: The update helper stopped when VOID HORIZON closed, so nothing was changed\\./);\n"
     "      assert.equal(fs.existsSync(path.join(unfinishedRoot, 'update-go.json')), false);\n"
     "      assert.equal(readResult(unfinishedRoot)?.outcome, 'failed'); assert.equal(readResult(unfinishedRoot)?.version, '0.1.3');\n"
     "    } finally { later.dispose(); }\n"
     "    pass('BUG-156: a restart whose helper stopped as the browser closed is reported at the next start, never silent');\n"),
    (RUN_TEST,
     "import { findInstallation } from '../../src/main/update/install-config';\n",
     "import { findInstallation, readResult } from '../../src/main/update/install-config';\n"),
]

if __name__ == '__main__':
    apply(NAME, TESTS if '--tests-only' in sys.argv else TESTS + SOURCE)
