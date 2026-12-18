/**
 * Updater U3 (docs/UPDATES.md): the real restart helper (scripts/update-helper.ps1) under
 * Windows PowerShell, against a TEMP install whose "VOID HORIZON.exe" is a tiny compiled
 * stand-in: it reports a start like the app does, or exits early, or hangs. Never touches
 * the owner's install folder, shortcuts or profile.
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launchHelper } from '../../src/main/update/app-updater';
import { readResult, restartUnderWay } from '../../src/main/update/install-config';

const ROOT = path.join(__dirname, '..', '..', '..');
const TEMP = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'vh-helper-')));
const INSTALL = path.join(TEMP, 'install');
const results: string[] = [];
function pass(name: string): void { results.push(name); console.log(`PASS [update-helper] ${name}`); }
const quote = (value: string): string => `'${value.replaceAll("'", "''")}'`;
function powershell(command: string): { status: number | null; output: string } {
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command], { encoding: 'utf8', timeout: 180_000 });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

// A stand-in browser: reads its version and behaviour beside itself, records the launch,
// then reports a start (ok), exits early (broken) or never reports (hang).
const STUB = [
  'using System; using System.IO; using System.Threading;',
  'public static class VoidHorizonStub {',
  '  public static int Main() {',
  '    string dir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);',
  '    string root = Path.GetDirectoryName(dir);',
  '    string version = File.ReadAllText(Path.Combine(dir, "version.txt")).Trim();',
  '    string mode = File.ReadAllText(Path.Combine(dir, "mode.txt")).Trim();',
  '    File.AppendAllText(Path.Combine(root, "launches.txt"), version + Environment.NewLine);',
  '    File.WriteAllText(Path.Combine(root, "commandline-" + version + ".txt"), Environment.CommandLine);',
  '    File.WriteAllText(Path.Combine(root, "args-" + version + ".txt"), String.Join("\\n", Environment.GetCommandLineArgs(), 1, Environment.GetCommandLineArgs().Length - 1));',
  '    if (mode == "handover" && Array.IndexOf(Environment.GetCommandLineArgs(), "--child") < 0) { System.Diagnostics.Process.Start(System.Reflection.Assembly.GetExecutingAssembly().Location, "--child"); return 0; }',
  '    if (mode == "handover") Thread.Sleep(1500);',
  '    if (mode == "broken") return 3;',
  '    if (mode == "hang") { Thread.Sleep(120000); return 0; }',
  '    string json = "{\\"schema\\":1,\\"version\\":\\"" + version + "\\",\\"pid\\":" + System.Diagnostics.Process.GetCurrentProcess().Id + "}";',
  '    File.WriteAllText(Path.Combine(root, "update-started.json"), json);',
  '    Thread.Sleep(60000); return 0;',
  '  }',
  '}',
].join('\n');

function appFolder(version: string, mode: 'ok' | 'broken' | 'hang' | 'handover', stub: string): void {
  const folder = path.join(INSTALL, `app-${version}`);
  fs.mkdirSync(path.join(folder, 'resources'), { recursive: true });
  fs.copyFileSync(stub, path.join(folder, 'VOID HORIZON.exe'));
  fs.copyFileSync(path.join(ROOT, 'scripts', 'update-helper.ps1'), path.join(folder, 'resources', 'update-helper.ps1'));
  fs.writeFileSync(path.join(folder, 'version.txt'), version); fs.writeFileSync(path.join(folder, 'mode.txt'), mode);
}
const current = (): string => path.basename(fs.realpathSync.native(path.join(INSTALL, 'current')));
const launches = (): string[] => fs.readFileSync(path.join(INSTALL, 'launches.txt'), 'utf8').trim().split(/\r?\n/);
function stopStubs(): void {
  powershell(`Get-Process -Name 'VOID HORIZON' -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith(${quote(INSTALL + '\\')}, [StringComparison]::OrdinalIgnoreCase) } | Stop-Process -Force`);
}
/** Stands in for the quitting browser: exits after `seconds`. */
function parent(seconds: number): { pid: number; stop: () => void } {
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Start-Sleep -Seconds ${seconds}`], { stdio: 'ignore', windowsHide: true });
  return { pid: child.pid!, stop: () => { child.kill(); } };
}
function helper(from: string, version: string, mode: 'update' | 'rollback', parentPid: number, extra: string[] = []): { status: number | null; output: string } {
  const script = path.join(INSTALL, from, 'resources', 'update-helper.ps1');
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-InstallRoot', INSTALL,
    '-Version', version, '-Mode', mode, '-ParentPid', String(parentPid), ...extra], { encoding: 'utf8', timeout: 240_000, windowsHide: true });
  return { status: result.status, output: `${result.stdout}${result.stderr}${fs.existsSync(path.join(INSTALL, 'update-helper.log')) ? fs.readFileSync(path.join(INSTALL, 'update-helper.log'), 'utf8') : ''}` };
}

function main(): void {
  const stub = path.join(TEMP, 'stub', 'VOID HORIZON.exe'); fs.mkdirSync(path.dirname(stub));
  const compiled = powershell(`Add-Type -TypeDefinition ${quote(STUB)} -OutputAssembly ${quote(stub)} -OutputType WindowsApplication`);
  assert.equal(compiled.status, 0, compiled.output);
  for (const version of ['0.0.9', '0.1.0', '0.1.1']) appFolder(version, 'ok', stub);
  fs.mkdirSync(path.join(INSTALL, 'staging-0123456789abcdef')); fs.mkdirSync(path.join(INSTALL, 'keep-me'));
  fs.symlinkSync(path.join(INSTALL, 'app-0.1.0'), path.join(INSTALL, 'current'), 'junction');

  let quitting = parent(2);
  const profileDir = path.join(TEMP, 'profile with spaces'); fs.mkdirSync(profileDir);
  const updated = helper('app-0.1.1', '0.1.1', 'update', quitting.pid, ['-StartTimeoutSeconds', '30', '-UserDataDir', profileDir]);
  assert.equal(updated.status, 0, updated.output);
  assert.equal(current(), 'app-0.1.1');
  assert.deepEqual(launches(), ['0.1.1']);
  assert.deepEqual({ ...readResult(INSTALL), at: '' }, { outcome: 'updated', version: '0.1.1', previous: '0.1.0', at: '', detail: '' });
  assert.deepEqual(fs.readdirSync(INSTALL).filter((name) => name.startsWith('app-') || name.startsWith('staging-') || name === 'keep-me').sort(), ['app-0.1.0', 'app-0.1.1', 'keep-me']);
  assert.ok(fs.readFileSync(path.join(INSTALL, 'commandline-0.1.1.txt'), 'utf8').includes(`"--user-data-dir=${profileDir}"`), 'the same profile folder is passed on');
  assert.equal(fs.readFileSync(path.join(INSTALL, 'args-0.1.1.txt'), 'utf8').split('\n')[0], '--void-horizon-restart', 'BUG-156: the helper marks its own start');
  pass('waits for the quitting browser, switches current, starts the new version with the same profile and keeps only active + previous');

  stopStubs(); appFolder('0.1.2', 'broken', stub);
  quitting = parent(1);
  const broken = helper('app-0.1.2', '0.1.2', 'update', quitting.pid, ['-StartTimeoutSeconds', '20']);
  assert.equal(broken.status, 1, broken.output);
  assert.equal(current(), 'app-0.1.1');
  assert.deepEqual(launches().slice(-2), ['0.1.2', '0.1.1']);
  assert.equal(readResult(INSTALL)?.outcome, 'reverted'); assert.equal(readResult(INSTALL)?.version, '0.1.2'); assert.equal(readResult(INSTALL)?.previous, '0.1.1');
  pass('a version that exits before reporting a start is reverted and the working version starts again');

  stopStubs(); appFolder('0.1.4', 'broken', stub);
  // Windows refuses this executable before a Process exists (unlike the early-exit case).
  fs.writeFileSync(path.join(INSTALL, 'app-0.1.4', 'VOID HORIZON.exe'), 'not a Windows executable');
  quitting = parent(1);
  const unlaunchable = helper('app-0.1.4', '0.1.4', 'update', quitting.pid, ['-StartTimeoutSeconds', '5']);
  assert.equal(unlaunchable.status, 1, unlaunchable.output);
  assert.equal(current(), 'app-0.1.1', unlaunchable.output);
  assert.equal(readResult(INSTALL)?.outcome, 'reverted');
  assert.equal(readResult(INSTALL)?.version, '0.1.4');
  assert.equal(launches().at(-1), '0.1.1', 'the working browser relaunches after a native launch exception');
  pass('an executable Windows cannot launch restores current and relaunches the working browser');

  stopStubs(); appFolder('0.1.3', 'hang', stub);
  quitting = parent(1);
  const hung = helper('app-0.1.3', '0.1.3', 'update', quitting.pid, ['-StartTimeoutSeconds', '4']);
  assert.equal(hung.status, 1, hung.output);
  assert.equal(current(), 'app-0.1.1');
  assert.equal(readResult(INSTALL)?.outcome, 'reverted'); assert.equal(readResult(INSTALL)?.version, '0.1.3');
  assert.equal(powershell(`@(Get-Process -Name 'VOID HORIZON' -ErrorAction SilentlyContinue | Where-Object { $_.Path -like ${quote(path.join(INSTALL, 'app-0.1.3') + '*')} }).Count`).output.trim(), '0');
  pass('a version that never reports a start is stopped after the timeout and reverted');

  stopStubs();
  quitting = parent(1);
  const rolled = helper('app-0.1.1', '0.1.0', 'rollback', quitting.pid, ['-StartTimeoutSeconds', '30']);
  assert.equal(rolled.status, 0, rolled.output);
  assert.equal(current(), 'app-0.1.0');
  assert.deepEqual({ ...readResult(INSTALL), at: '' }, { outcome: 'rolled-back', version: '0.1.1', previous: '0.1.0', at: '', detail: '' });
  assert.ok(fs.existsSync(path.join(INSTALL, 'app-0.1.1')), 'rollback keeps the newer version on disk');
  pass('Use previous version switches back and keeps the newer folder');

  stopStubs();
  const stays = parent(60);
  try {
    const blocked = helper('app-0.1.0', '0.1.1', 'update', stays.pid, ['-CloseTimeoutSeconds', '2']);
    assert.equal(blocked.status, 1, blocked.output);
    assert.equal(current(), 'app-0.1.0');
    assert.equal(readResult(INSTALL)?.outcome, 'failed'); assert.match(readResult(INSTALL)?.detail ?? '', /did not close, so nothing was changed/);
  } finally { stays.stop(); }
  pass('if the browser does not close (a page stayed), nothing changes');

  const missing = helper('app-0.1.0', '0.9.9', 'update', process.pid);
  assert.equal(missing.status, 1); assert.equal(current(), 'app-0.1.0');
  assert.equal(readResult(INSTALL)?.outcome, 'failed');
  pass('an absent version folder is refused without touching current');

  // BUG-101: the real launchHelper with values ending in a backslash, as a drive-root install has.
  const probe = path.join(TEMP, 'bind-probe.ps1'); const bound = path.join(TEMP, 'bound.json');
  fs.writeFileSync(probe, ['param([string]$InstallRoot, [string]$Version, [string]$UserDataDir, [string]$Out)',
    '[IO.File]::WriteAllText($Out + \'.tmp\', (@{ InstallRoot = $InstallRoot; Version = $Version; UserDataDir = $UserDataDir; Unbound = @($args) } | ConvertTo-Json -Compress))',
    '[IO.File]::Move($Out + \'.tmp\', $Out)'].join('\r\n'));
  const driveRoot = path.parse(TEMP).root; const slashedProfile = profileDir + '\\';
  assert.equal(launchHelper(probe, ['-InstallRoot', driveRoot, '-Version', '0.1.1', '-UserDataDir', slashedProfile, '-Out', bound]), true);
  for (const deadline = Date.now() + 20_000; !fs.existsSync(bound) && Date.now() < deadline;) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
  assert.ok(fs.existsSync(bound), 'the launched helper bound its -Out parameter');
  assert.deepEqual(JSON.parse(fs.readFileSync(bound, 'utf8')), { InstallRoot: driveRoot, Version: '0.1.1', UserDataDir: slashedProfile, Unbound: [] });
  pass('BUG-101: launchHelper passes a drive-root install folder and a profile ending in a backslash intact');

  stopStubs();
  quitting = parent(1);
  const slashed = helper('app-0.1.1', '0.1.1', 'update', quitting.pid, ['-StartTimeoutSeconds', '30', '-UserDataDir', slashedProfile]);
  assert.equal(slashed.status, 0, slashed.output);
  assert.equal(current(), 'app-0.1.1');
  assert.deepEqual(fs.readFileSync(path.join(INSTALL, 'args-0.1.1.txt'), 'utf8').split('\n'), ['--void-horizon-restart', `--user-data-dir=${slashedProfile}`]);
  pass('BUG-101: the restarted browser receives a profile folder ending in a backslash as one intact argument');

  // BUG-156: the handshake. A stand-in for the app waits for the helper's report, then confirms, cancels or just exits.
  const token = 'ab'.repeat(16);
  const appSide = (behaviour: 'go' | 'cancel' | 'nogo'): { pid: number; stop: () => void } => {
    const ready = path.join(INSTALL, 'update-helper-ready.json');
    const note = `{"schema":1,"token":"${token}","at":"${new Date().toISOString()}"}`;
    const act = behaviour === 'go' ? `[IO.File]::WriteAllText(${quote(path.join(INSTALL, 'update-go.json'))}, ${quote(note)})`
      : behaviour === 'cancel' ? `[IO.File]::WriteAllText(${quote(path.join(INSTALL, 'update-helper-cancel.json'))}, ${quote(note)}); Start-Sleep -Seconds 60` : '';
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      `$end = (Get-Date).AddSeconds(60); while ((Get-Date) -lt $end -and -not ((Test-Path -LiteralPath ${quote(ready)}) -and (Get-Content -LiteralPath ${quote(ready)} -Raw) -match ${quote(token)})) { Start-Sleep -Milliseconds 100 }; ${act}`],
    { stdio: 'ignore', windowsHide: true });
    return { pid: child.pid!, stop: () => { child.kill(); } };
  };
  const log = (): string => fs.readFileSync(path.join(INSTALL, 'update-helper.log'), 'utf8');
  const resultBefore = fs.readFileSync(path.join(INSTALL, 'update-result.json'), 'utf8');
  stopStubs();
  const cancelling = appSide('cancel');
  try {
    const started = Date.now();
    const cancelled = helper('app-0.1.1', '0.1.0', 'rollback', cancelling.pid, ['-Token', token]);
    assert.equal(cancelled.status, 0, cancelled.output);
    assert.ok(Date.now() - started < 30_000, 'a cancel ends the wait at once');
    assert.match(log(), /ready; waiting for VOID HORIZON/); assert.match(log(), /cancelled the restart; nothing was changed/);
  } finally { cancelling.stop(); }
  assert.equal(current(), 'app-0.1.1'); assert.equal(fs.readFileSync(path.join(INSTALL, 'update-result.json'), 'utf8'), resultBefore);
  const silent = appSide('nogo');
  const unconfirmed = helper('app-0.1.1', '0.1.0', 'rollback', silent.pid, ['-Token', token]);
  assert.equal(unconfirmed.status, 0, unconfirmed.output); assert.match(log(), /closed without confirming the restart; nothing was changed/);
  assert.equal(current(), 'app-0.1.1'); assert.equal(fs.readFileSync(path.join(INSTALL, 'update-result.json'), 'utf8'), resultBefore);
  const confirming = appSide('go');
  const confirmed = helper('app-0.1.1', '0.1.0', 'rollback', confirming.pid, ['-Token', token, '-StartTimeoutSeconds', '30']);
  assert.equal(confirmed.status, 0, confirmed.output); assert.match(log(), /closed for the restart/);
  assert.equal(current(), 'app-0.1.0'); assert.equal(readResult(INSTALL)?.outcome, 'rolled-back');
  assert.deepEqual(['update-helper-ready.json', 'update-go.json', 'update-helper-cancel.json'].filter((name) => fs.existsSync(path.join(INSTALL, name))), []);
  assert.equal(helper('app-0.1.1', '0.1.1', 'update', process.pid, ['-Token', 'not-a-token']).status, 1);
  pass('BUG-156: with a token the helper reports that it waits, stands down on cancel, changes nothing without the go note and switches with it');

  // BUG-156: a start that hands over to a VOID HORIZON window already open (single instance) is not a failed start.
  stopStubs(); appFolder('0.1.5', 'handover', stub);
  quitting = parent(1);
  const handed = helper('app-0.1.5', '0.1.5', 'update', quitting.pid, ['-StartTimeoutSeconds', '30']);
  assert.equal(handed.status, 0, handed.output);
  assert.match(handed.output, /handed over to a VOID HORIZON window that was already open/);
  assert.equal(current(), 'app-0.1.5'); assert.equal(readResult(INSTALL)?.outcome, 'updated'); assert.equal(readResult(INSTALL)?.version, '0.1.5');
  pass('BUG-156: a start that hands over to a window already open waits for that window\'s report instead of reverting');

  // BUG-156: while a restart helper holds its lock, a launch by hand stands back; the helper's own start does not.
  stopStubs();
  const sleep = (ms: number): void => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };
  assert.equal(restartUnderWay(INSTALL, false), false, 'no helper, no restart');
  const holder = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    `$f = [IO.File]::Open(${quote(path.join(INSTALL, 'update-helper.lock'))}, 'OpenOrCreate', 'ReadWrite', 'None'); Start-Sleep -Seconds 60`], { stdio: 'ignore', windowsHide: true });
  try {
    for (const end = Date.now() + 20_000; !restartUnderWay(INSTALL, false) && Date.now() < end;) sleep(100);
    assert.equal(restartUnderWay(INSTALL, false), true, 'a launch by hand during the switch');
    assert.equal(restartUnderWay(INSTALL, true), false, 'the version the helper starts');
  } finally { holder.kill(); }
  for (const end = Date.now() + 20_000; restartUnderWay(INSTALL, false) && Date.now() < end;) sleep(100);
  assert.equal(restartUnderWay(INSTALL, false), false, 'the lock is free again');
  pass('BUG-156: a held helper lock marks a launch by hand as during a restart; the helper\'s own start is not');

  console.log(`Update helper summary: ${results.length} PASS`);
}

try { main(); } catch (error: unknown) {
  console.error('FAIL [update-helper]', error);
  process.exitCode = 1;
} finally {
  stopStubs();
  try { fs.rmSync(TEMP, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch (error: unknown) { console.error('Cleanup failed', TEMP, error); }
}
