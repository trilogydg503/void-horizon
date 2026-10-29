/** Actual DownloadItems, byte identity, range server, private isolation and process restart. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import type { AddressInfo } from 'node:net';
import { app, shell as electronShell, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { DownloadHistoryStore, DOWNLOAD_HISTORY_FILE } from '../../src/main/download-history';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserCommand, BrowserState, DownloadState } from '../../src/shared/browser';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { listenLoopback } from '../fixtures/loopback';
import { disableNativeOcclusionForTests } from '../harness';
import { captureArtifact } from '../capture';

const ROOT = path.join(__dirname, '../../..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-download-resume-'));
const checkHistory = process.argv.find(arg => arg.startsWith('--check-history='))?.slice('--check-history='.length);
app.setPath('userData', path.join(temporary, 'profile'));
fs.mkdirSync(path.join(temporary, 'downloads')); app.setPath('downloads', path.join(temporary, 'downloads'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
const delay = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));
let stage = 'startup'; let passed = 0;
async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 15000;
  while (Date.now() < end) { if (await check()) return; await delay(30); }
  throw new Error(`Download resume condition timed out: ${stage}`);
}
const js = async <T>(contents: WebContents, code: string): Promise<T> => await contents.executeJavaScript(code) as T;
const pass = (label: string): void => { passed++; stage = label; console.log(`PASS [download-resume] ${label}`); };
const status = { state: 'active' as const, lists: [], detail: '' };
async function close(shell: BrowserShell): Promise<void> {
  const contents = [shell.ui.webContents, ...shell.tabs.all.map(t => t.contents)];
  shell.window.destroy(); await wait(() => contents.every(c => c.isDestroyed()));
}

async function restartCheck(directory: string): Promise<void> {
  const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);
  const profile = createNormalProfile(shield, 'persist:history-after-restart');
  profile.downloads.setHistory(DownloadHistoryStore.open(directory));
  const shell = new BrowserShell(ROOT, profile, status);
  const reveal = electronShell.showItemInFolder.bind(electronShell); let revealed = '';
  electronShell.showItemInFolder = file => { revealed = file; };
  try {
    await shell.open(); await shell.command({ action: 'downloads-panel', open: true });
    const rows = shell.state().downloads;
    assert.equal(rows.length, 5); assert.ok(rows.every(r => r.fromHistory && !r.active && !r.retryable && !r.canResume));
    const completed = rows.find(r => r.status === 'completed')!; assert.ok(completed);
    const bytes = fs.readFileSync(completed.path);
    assert.ok(rows.some(r => r.status === 'interrupted'));
    await shell.command({ action: 'download-reveal', id: completed.id }); assert.equal(revealed, completed.path);
    // BUG-126: a deleted file is explained and forgotten; an offline drive keeps its location.
    const gone = rows.find(r => r.name === 'gone.txt')!; const offline = rows.find(r => r.name === 'offline.txt')!;
    revealed = '';
    await shell.command({ action: 'download-reveal', id: gone.id }); await shell.command({ action: 'download-reveal', id: offline.id });
    const row = (id: number): DownloadState => shell.state().downloads.find(r => r.id === id)!;
    assert.equal(revealed, ''); assert.equal(row(gone.id).path, ''); assert.match(row(gone.id).detail, /no longer at its saved location/);
    assert.equal(row(offline.id).path, offline.path); assert.match(row(offline.id).detail, /not available right now/);
    const button = (id: number): string => `document.querySelector('[data-id="${id}"] [data-action=download-reveal]').hidden`;
    await wait(async () => await js<boolean>(shell.ui.webContents, button(gone.id)) && !await js<boolean>(shell.ui.webContents, button(offline.id)));
    assert.match(await js<string>(shell.ui.webContents, `document.querySelector('[data-id="${gone.id}"] [data-field=detail]').textContent`), /moved, renamed or deleted/);
    profile.downloads.flushHistory();
    const reopened = DownloadHistoryStore.open(directory).list();
    assert.equal(reopened.find(r => r.name === 'gone.txt')!.path, ''); assert.equal(reopened.find(r => r.name === 'offline.txt')!.path, offline.path);
    await assert.rejects(shell.command({ action: 'download-resume', id: completed.id }));
    await wait(async () => await js<number>(shell.ui.webContents, "document.querySelectorAll('#download-list article').length") === 5);
    assert.equal(await js(shell.ui.webContents, "[...document.querySelectorAll('[data-action=download-resume]')].every(b=>b.hidden)"), true);
    await js(shell.ui.webContents, "document.getElementById('download-clear-finished').click()");
    await wait(() => shell.state().downloads.length === 0);
    assert.deepEqual(fs.readFileSync(completed.path), bytes);
    assert.deepEqual(DownloadHistoryStore.open(directory).list(), []);
    console.log('PASS [download-resume-child] new process loads history without transfers; reveal is explicit; a deleted file is explained and forgotten, an offline drive kept; clear keeps files');
  } finally { electronShell.showItemInFolder = reveal; await close(shell); }
}

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  if (checkHistory) { await restartCheck(checkHistory); return; }
  const fixture = new FixtureServer(); await fixture.start();
  const body = Buffer.alloc(2 * 1024 * 1024); for (let i = 0; i < body.length; i++) body[i] = i % 251;
  const requests: Array<{ path: string; range: string }> = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url!, 'http://site.localhost'); requests.push({ path: url.pathname, range: req.headers.range ?? '' });
    if (url.pathname === '/page') { res.end('<!doctype html><title>Pause/resume</title>'); return; }
    const supported = url.pathname !== '/no-range';
    const range = supported ? /^bytes=(\d+)-/.exec(req.headers.range ?? '') : null;
    let offset = range ? Number(range[1]) : 0;
    const headers: http.OutgoingHttpHeaders = { 'content-type': 'application/octet-stream', 'content-disposition': `attachment; filename="${url.pathname.slice(1)}.bin"`, 'content-length': body.length - offset, 'cache-control': 'no-store' };
    if (supported) { headers['accept-ranges'] = 'bytes'; headers['etag'] = '"vh-fixture-v1"'; headers['last-modified'] = 'Wed, 21 Oct 2026 07:28:00 GMT'; }
    if (range) headers['content-range'] = `bytes ${offset}-${body.length - 1}/${body.length}`;
    res.writeHead(range ? 206 : 200, headers);
    const timer = setInterval(() => {
      if (res.destroyed) return;
      const end = Math.min(body.length, offset + 32768); res.write(body.subarray(offset, end)); offset = end;
      if (offset === body.length) { clearInterval(timer); res.end(); }
    }, 40);
    res.on('close', () => clearInterval(timer));
  });
  await listenLoopback(server); const origin = `http://site.localhost:${(server.address() as AddressInfo).port}`;
  const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);
  const profile = createNormalProfile(shield, 'persist:download-resume');
  const directory = path.join(temporary, 'history');
  profile.downloads.setHistory(DownloadHistoryStore.open(directory));
  const shell = new BrowserShell(ROOT, profile, status); const other = new BrowserShell(ROOT, profile, status);
  const privateProfile = createPrivateProfile(shield); const privateShell = new BrowserShell(ROOT, privateProfile, status);
  const command = (payload: BrowserCommand): Promise<BrowserState> => js(shell.ui.webContents, `window.horizon.command(${JSON.stringify(payload)})`);
  const rows = (): DownloadState[] => shell.state().downloads;
  const latest = (): DownloadState => rows().at(-1)!;
  try {
    await shell.open(`${fixture.origin('site')}/media.html?t=download-resume-music`); await other.open();
    const music = shell.tabs.active!; await wait(() => !music.contents.isLoading());
    await music.contents.executeJavaScript("window.mediaTicks=0;document.querySelector('audio').addEventListener('timeupdate',()=>window.mediaTicks++);document.querySelector('audio').play()", true); await wait(() => music.contents.isCurrentlyAudible());
    const time = await js<number>(music.contents, "window.mediaTicks");
    const tab = shell.tabs.createTab(profile); await shell.tabs.navigate(tab, origin + '/page');
    await command({ action: 'downloads-panel', open: true });
    stage = 'first download'; tab.contents.downloadURL(origin + '/range?token=never-persist');
    await wait(() => latest()?.received > 65536);
    const id = latest().id;
    // The new row is saved once (1-second timer); the rest of the 2 MB transfer must not rewrite it.
    const historyFile = path.join(directory, DOWNLOAD_HISTORY_FILE);
    const saved = (): string => { const stat = fs.statSync(historyFile, { bigint: true }); return `${stat.ino}:${stat.mtimeNs}`; };
    await wait(() => { try { return fs.readFileSync(historyFile, 'utf8').includes('range.bin'); } catch { return false; } }); const startSaved = saved();
    await wait(async () => await js<boolean>(shell.ui.webContents, `!!document.querySelector('[data-id="${id}"] [data-action="download-pause"]')`));
    await js(shell.ui.webContents, `document.querySelector('[data-id="${id}"] [data-action="download-pause"]').click()`);
    await wait(() => latest().status === 'paused'); await delay(150);
    const pausedAt = latest().received; await delay(250); assert.equal(latest().received, pausedAt);
    assert.equal(latest().canResume, true);
    // Past the save timer armed by the last progress tick: the old code rewrote here.
    await delay(1100); assert.equal(saved(), startSaved, 'progress and pause did not rewrite saved history (BUG-125)');
    await assert.rejects(other.command({ action: 'download-resume', id }));
    await assert.rejects(other.command({ action: 'download-pause', id }));
    await captureArtifact(shell.ui.webContents, path.join(ROOT, 'test-results/download-paused.png'));
    pass('Pause stops native byte progress; another window cannot control the transfer');

    await wait(async () => await js<boolean>(shell.ui.webContents, `!document.querySelector('[data-id="${id}"] [data-action="download-resume"]').hidden`));
    await js(shell.ui.webContents, `document.querySelector('[data-id="${id}"] [data-action="download-resume"]').click()`);
    await wait(() => latest().status === 'completed');
    assert.deepEqual(fs.readFileSync(latest().path), body);
    assert.match(fs.readFileSync(`${latest().path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
    pass('Resume completes the original file byte-for-byte and preserves Windows Internet marking');

    tab.contents.downloadURL(origin + '/no-range'); await wait(() => rows().length === 2 && latest().received > 65536);
    const noRange = latest().id; await command({ action: 'download-pause', id: noRange }); await wait(() => latest().status === 'paused');
    console.log(`No-range fixture canResume=${String(latest().canResume)}`);
    if (latest().canResume) {
      await command({ action: 'download-resume', id: noRange }); await wait(() => latest().status === 'completed');
      assert.deepEqual(fs.readFileSync(latest().path), body);
    } else { await assert.rejects(command({ action: 'download-resume', id: noRange })); await command({ action: 'download-cancel', id: noRange }); await wait(() => latest().status === 'cancelled'); }
    pass('a server without range validators follows actual native resume capability without false byte claims');

    tab.contents.downloadURL(origin + '/unfinished'); await wait(() => rows().length === 3 && latest().received > 0);
    await command({ action: 'download-pause', id: latest().id });
    await command({ action: 'download-clear-finished' });
    assert.equal(rows().length, 1); assert.equal(latest().status, 'paused');
    // Re-add two terminal records so the fresh process sees completed and cancelled history too.
    tab.contents.downloadURL(origin + '/kept'); await wait(() => rows().length === 2 && latest().status === 'completed');
    tab.contents.downloadURL(origin + '/cancelled'); await wait(() => rows().length === 3 && latest().received > 0);
    await command({ action: 'download-cancel', id: latest().id }); await wait(() => latest().status === 'cancelled');
    profile.downloads.flushHistory();
    assert.doesNotMatch(fs.readFileSync(path.join(directory, DOWNLOAD_HISTORY_FILE), 'utf8'), /never-persist|token=/);
    assert.equal(music.contents.isCurrentlyAudible(), true);
    assert.ok(await js<number>(music.contents, "window.mediaTicks") > time);
    pass('Clear finished keeps paused transfers; saved metadata omits query tokens and media continues');

    await privateShell.open(origin + '/page');
    assert.throws(() => privateProfile.downloads.setHistory(DownloadHistoryStore.open(directory)));
    privateShell.tabs.active!.contents.downloadURL(origin + '/private');
    await wait(() => (privateShell.state().downloads.at(-1)?.received ?? 0) > 0);
    const privateId = privateShell.state().downloads.at(-1)!.id;
    await privateShell.command({ action: 'download-pause', id: privateId });
    await privateShell.command({ action: 'download-resume', id: privateId });
    await wait(() => privateShell.state().downloads.at(-1)!.status === 'completed');
    profile.downloads.flushHistory(); assert.doesNotMatch(fs.readFileSync(path.join(directory, DOWNLOAD_HISTORY_FILE), 'utf8'), /private/);
    pass('private downloads pause/resume but cannot attach or enter persistent normal history');
    await close(privateShell); await disposePrivateProfile(privateProfile);
    await close(other); await close(shell); profile.downloads.flushHistory();
    // BUG-126: two more completed records, one deleted, one on a drive letter that does not exist.
    const savedHistory = JSON.parse(fs.readFileSync(historyFile, 'utf8')) as { schema: number; entries: Array<Record<string, unknown>> };
    const keptRecord = savedHistory.entries.find(entry => entry.status === 'completed')!;
    const offlineDrive = [...'ZYXWVUTSRQPONMLKJIHGFED'].find(letter => !fs.existsSync(`${letter}:\\`));
    assert.ok(keptRecord && offlineDrive, 'a completed record and an unused drive letter');
    savedHistory.entries.push({ ...keptRecord, name: 'gone.txt', path: path.join(temporary, 'downloads', 'gone.txt') },
      { ...keptRecord, name: 'offline.txt', path: `${offlineDrive}:\\VOID HORIZON\\offline.txt` });
    fs.writeFileSync(historyFile, JSON.stringify(savedHistory));
    const beforeRestart = requests.length;
    await new Promise<void>((resolve, reject) => {
      const child = spawn(process.execPath, [__filename, `--check-history=${directory}`], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
      let output = ''; child.stdout.on('data', data => { output += String(data); }); child.stderr.on('data', data => { output += String(data); });
      child.on('error', reject); child.on('exit', code => { console.log(output.slice(-5000)); if (code === 0) resolve(); else reject(new Error(`Restart child exited ${code}: ${output.slice(-5000)}`)); });
    });
    assert.equal(requests.length, beforeRestart, 'restart must not retry any download');
    pass('a fresh Electron process restores bounded history, never restarts transfers, and clears metadata without deleting files');
  } finally {
    for (const browser of [shell, other, privateShell]) if (!browser.window.isDestroyed()) await close(browser);
    await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); }); await fixture.stop();
  }
}
const timeout = setTimeout(() => { console.error(`Download resume suite timed out: ${stage}`); app.exit(1); }, 120000);
void run().then(() => { clearTimeout(timeout); console.log(`Download resume summary: ${passed} PASS`); app.exit(0); })
  .catch((error: unknown) => { console.error(`During ${stage}:`, error); app.exit(1); });
