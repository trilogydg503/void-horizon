/**
 * Updater U4 (docs/UPDATES.md): end to end with real production packages.
 *
 * Builds 0.1.0 and 0.1.1 into TEMP with a throwaway release key, publishes both to a TEMP
 * share with the real publish script, installs 0.1.0 with the real install.ps1, then runs
 * the installed packaged browser on a TEMP profile with automatic checks on. The app's own
 * utility process must find, download and verify 0.1.1. The Restart click itself is
 * covered in test:app-update; here the same verified helper is started the way the app
 * starts it, and the browser is closed through its window (WM_CLOSE, the normal quit
 * path). Never uses the owner's key, share, install folder, shortcuts or profile.
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { launchHelper } from '../../src/main/update/app-updater';
import { helperRunning, readResult } from '../../src/main/update/install-config';
import { makeReleaseKey, publishTo, ROOT, sha256 } from '../update/fixtures';
import { makeBootstrap } from '../update/bootstrap';

const TEMP = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'vh-e2e-update-')));
const INSTALL = path.join(TEMP, 'install'); const PROFILE = path.join(TEMP, 'profile'); const SHARE = path.join(TEMP, 'share');
const results: string[] = []; let stage = 'startup';
function pass(name: string): void { results.push(name); console.log(`PASS [e2e-update] ${name}`); stage = `after ${name}`; }
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait<T>(probe: () => T | undefined | false, ms: number): Promise<T> {
  const end = Date.now() + ms;
  while (Date.now() < end) { const value = probe(); if (value) return value; await delay(250); }
  throw new Error(`Timed out: ${stage}`);
}
const quote = (value: string): string => `'${value.replaceAll("'", "''")}'`;
function powershell(command: string, timeout = 180_000): { status: number | null; output: string } {
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command], { encoding: 'utf8', timeout });
  return { status: result.status, output: `${result.stdout}${result.stderr}`.trim() };
}
const readJson = <T>(file: string): T | undefined => { try { return JSON.parse(fs.readFileSync(file, 'utf8')) as T; } catch { return undefined; } };
const started = (version: string): { pid: number } | undefined => {
  const marker = readJson<{ version: string; pid: number }>(path.join(INSTALL, 'update-started.json'));
  return marker?.version === version ? marker : undefined;
};
const commandLine = (pid: number): string => powershell(`(Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}').CommandLine`).output;
const current = (): string => path.basename(fs.realpathSync.native(path.join(INSTALL, 'current')));
const notes: string[] = [];
/** WM_CLOSE to the browser window: the same quit path as the window's close button. */
function closeBrowser(pid: number): void {
  notes.push(`close ${pid}: ${powershell(`$p = Get-Process -Id ${pid} -ErrorAction SilentlyContinue; if ($p) { 'window ' + $p.MainWindowHandle + ' title ' + $p.MainWindowTitle + ' closed ' + $p.CloseMainWindow() } else { 'not running' }`).output}`);
}
/** Kept on failure: what the helper and the browsers did (TEMP is removed afterwards). */
function keepEvidence(): void {
  const out = path.join(ROOT, 'test-results', 'e2e-update-evidence');
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  for (const name of ['update-helper.log', 'update-result.json', 'update-started.json', 'install.json']) {
    if (fs.existsSync(path.join(INSTALL, name))) fs.copyFileSync(path.join(INSTALL, name), path.join(out, name));
  }
  if (fs.existsSync(path.join(TEMP, 'browser-0.1.0-stderr.txt'))) fs.copyFileSync(path.join(TEMP, 'browser-0.1.0-stderr.txt'), path.join(out, 'browser-0.1.0-stderr.txt'));
  const processes = powershell(`Get-CimInstance Win32_Process -Filter "Name='VOID HORIZON.exe'" | ForEach-Object { '' + $_.ProcessId + ' ' + $_.ParentProcessId + ' ' + $_.CommandLine }`).output;
  fs.writeFileSync(path.join(out, 'notes.txt'), [...notes, `current: ${fs.existsSync(path.join(INSTALL, 'current')) ? current() : 'missing'}`, 'processes:', processes].join('\n'));
  console.error(`Evidence kept in ${out}`);
}
function stopInstall(): void {
  powershell(`Get-Process -Name 'VOID HORIZON' -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith(${quote(TEMP + '\\')}, [StringComparison]::OrdinalIgnoreCase) } | Stop-Process -Force`);
}
/** Exactly the app's own will-quit launch (launchHelper), with the arguments the app passes. */
function startHelper(from: string, version: string, mode: 'update' | 'rollback', parentPid: number): void {
  assert.equal(launchHelper(path.join(INSTALL, from, 'resources', 'update-helper.ps1'),
    ['-InstallRoot', INSTALL, '-Version', version, '-Mode', mode, '-ParentPid', String(parentPid), '-UserDataDir', PROFILE]), true, 'helper launched');
}
function build(version: string, publicKey: string): string {
  const label = `e2e-${version.replaceAll('.', '-')}`;
  const result = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'package-windows.mjs'), `--build-label=${label}`, `--out-dir=${path.join(TEMP, 'packages')}`,
    `--version=${version}`, `--release-key=${publicKey}`], { encoding: 'utf8', timeout: 900_000 });
  assert.equal(result.status, 0, `${result.stdout}${result.stderr}`);
  return path.join(TEMP, 'packages', label, 'VOID HORIZON-win32-x64');
}

async function main(): Promise<void> {
  const key = makeReleaseKey(TEMP);
  const publicKey = key.keyArgs[1]!.slice('--public-key='.length);
  stage = 'packaging';
  const first = build('0.1.0', publicKey); const second = build('0.1.1', publicKey);
  for (const app of [first, second]) {
    assert.ok(fs.existsSync(path.join(app, 'resources', 'update-helper.ps1')), 'helper packaged');
    assert.equal(fs.readFileSync(path.join(app, 'resources', 'update-helper.ps1'), 'utf8'), fs.readFileSync(path.join(ROOT, 'scripts', 'update-helper.ps1'), 'utf8'));
  }
  pass('two production packages (0.1.0, 0.1.1) build into TEMP with a throwaway key and the restart helper');

  fs.mkdirSync(SHARE); fs.mkdirSync(PROFILE); fs.mkdirSync(path.join(TEMP, 'links'));
  for (const app of [first]) { const published = publishTo(SHARE, app, key); assert.equal(published.status, 0, published.output); }
  const bootstrap = makeBootstrap(TEMP, first);
  const install = powershell(`& ${quote(path.join(bootstrap.folder, 'install.ps1'))} -Share ${quote(SHARE)} -InstallRoot ${quote(INSTALL)} -ShortcutFolders ${quote(path.join(TEMP, 'links'))} -Checks on -Yes`, 600_000);
  assert.equal(install.status, 0, install.output);
  assert.equal(current(), 'app-0.1.0');
  const published = publishTo(SHARE, second, key); assert.equal(published.status, 0, published.output);
  pass('publish 0.1.0, install it from the share with checks on, then publish 0.1.1');

  stage = 'launch during a restart';
  // BUG-156: while a restart helper holds its lock, the installed browser launched by hand exits at once.
  const lock = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    `$f = [IO.File]::Open(${quote(path.join(INSTALL, 'update-helper.lock'))}, 'OpenOrCreate', 'ReadWrite', 'None'); Start-Sleep -Seconds 120`], { stdio: 'ignore', windowsHide: true });
  try {
    await wait(() => helperRunning(INSTALL), 20_000);
    const byHand = spawnSync(path.join(INSTALL, 'current', 'VOID HORIZON.exe'), [`--user-data-dir=${PROFILE}`], { timeout: 60_000, windowsHide: false });
    assert.equal(byHand.status, 0, `exits at once (status ${byHand.status}, signal ${byHand.signal})`);
    assert.equal(started('0.1.0'), undefined, 'it never started a browser');
  } finally { lock.kill(); }
  await wait(() => !helperRunning(INSTALL), 20_000);
  pass('BUG-156: launched by hand while a restart helper holds its lock, the installed browser exits at once and opens nothing');

  stage = 'first launch';
  const stderr = fs.openSync(path.join(TEMP, 'browser-0.1.0-stderr.txt'), 'w');
  const browser = spawn(path.join(INSTALL, 'current', 'VOID HORIZON.exe'), [`--user-data-dir=${PROFILE}`], { detached: true, stdio: ['ignore', 'ignore', stderr] });
  const launched = Date.now();
  browser.once('exit', (code, signal) => { notes.push(`browser ${browser.pid} exited after ${Math.round((Date.now() - launched) / 1000)} s: code ${code} signal ${signal}`); });
  browser.unref();
  const marker = await wait(() => started('0.1.0'), 60_000);
  assert.equal(marker.pid, browser.pid);
  pass('the installed packaged browser recognises its install and reports its start');

  stage = 'automatic download';
  // First automatic check after 60 s; the folder appears only after every hash matched.
  await wait(() => fs.existsSync(path.join(INSTALL, 'app-0.1.1', 'VOID HORIZON.exe')), 240_000);
  const manifest = readJson<{ files: { path: string; sha256: string }[] }>(path.join(SHARE, 'latest.json'))!;
  for (const file of manifest.files) assert.equal(sha256(path.join(INSTALL, 'app-0.1.1', ...file.path.split('/'))), file.sha256, file.path);
  assert.deepEqual(fs.readdirSync(INSTALL).filter((name) => name.startsWith('staging-')), []);
  assert.equal(current(), 'app-0.1.0', 'nothing switches before a restart');
  assert.ok(started('0.1.0'), 'the running browser kept running');
  pass('the packaged app\'s own utility process downloads 0.1.1 and verifies every file (app.asar included); nothing restarts');

  stage = 'restart into 0.1.1';
  startHelper('app-0.1.1', '0.1.1', 'update', browser.pid!);
  closeBrowser(browser.pid!);
  const next = await wait(() => started('0.1.1'), 120_000);
  assert.equal(current(), 'app-0.1.1');
  assert.equal((await wait(() => readResult(INSTALL)?.outcome === 'updated' && readResult(INSTALL), 30_000)).previous, '0.1.0');
  assert.match(commandLine(next.pid), new RegExp(`--user-data-dir=${PROFILE.replaceAll('\\', '\\\\')}`), 'the same TEMP profile, never the owner\'s');
  pass('after the window closes, the helper starts 0.1.1 from current with the same profile and records the update');

  stage = 'rollback';
  startHelper('app-0.1.1', '0.1.0', 'rollback', next.pid);
  closeBrowser(next.pid);
  const back = await wait(() => started('0.1.0'), 120_000);
  assert.equal(current(), 'app-0.1.0');
  const rolled = await wait(() => readResult(INSTALL)?.outcome === 'rolled-back' && readResult(INSTALL), 30_000);
  assert.deepEqual([rolled.version, rolled.previous], ['0.1.1', '0.1.0']);
  assert.ok(fs.existsSync(path.join(INSTALL, 'app-0.1.1')));
  closeBrowser(back.pid);
  pass('Use previous version returns to 0.1.0 and keeps 0.1.1 on disk');
  console.log(`E2E update summary: ${results.length} PASS`);
}

main().catch((error: unknown) => {
  console.error('FAIL [e2e-update]', stage, error);
  process.exitCode = 1;
  try { keepEvidence(); } catch (evidence: unknown) { console.error('Evidence could not be kept', evidence); }
}).finally(async () => {
  await delay(3000); stopInstall(); await delay(1000);
  try { fs.rmSync(TEMP, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); } catch (error: unknown) { console.error('Cleanup failed', TEMP, error); }
});
