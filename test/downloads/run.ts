import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { listenLoopback } from '../fixtures/loopback';
import { app, dialog, shell as electronShell, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { disableNativeOcclusionForTests } from '../harness';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { isWebsiteTab } from '../../src/main/tabs';
import { FixtureServer } from '../fixtures/server';
import { captureArtifact } from '../capture';
import type { BrowserCommand, BrowserState, DownloadState, ShieldStatus } from '../../src/shared/browser';

const ROOT = path.join(__dirname, '../../..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-downloads-'));
app.setPath('userData', path.join(temporary, 'profile'));
fs.mkdirSync(path.join(temporary, 'files'));
app.setPath('downloads', path.join(temporary, 'files'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
let uncaught = false;
process.on('uncaughtException', (error) => { uncaught = true; console.error('UNCAUGHT:', error); app.exit(1); });
const results: string[] = [];
let stage = 'startup';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 10000;
  while (Date.now() < end) { if (await predicate()) return; await delay(50); }
  throw new Error('Download condition timed out');
}
const evaluate = async <T>(contents: WebContents, code: string): Promise<T> => await contents.executeJavaScript(code) as T;
const pass = (label: string): void => { results.push(label); console.log(`PASS [downloads] ${label}`); };

async function run(): Promise<void> {
  await app.whenReady();
  installCosmeticIpc(isWebsiteTab);
  const mediaFixture = new FixtureServer(); await mediaFixture.start();
  const seen: string[] = [];
  let slowClosed = 0;
  let streamClosed = 0;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url!, 'http://site.localhost'); seen.push(`${req.headers.host}${url.pathname}`);
    if (url.pathname === '/page') { res.end('<!doctype html><title>Download fixture</title><p>Download fixture</p>'); return; }
    if (url.pathname === '/redirect') { res.writeHead(302, { location: `http://ads.localhost:${(server.address() as AddressInfo).port}/small` }); res.end(); return; }
    if (url.pathname === '/stream' || url.pathname === '/unsized') {
      // BUG-154: a radio station's MP3 stream sent as a download has no length; /unsized ends, /stream never does.
      res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-disposition': 'attachment; filename=station.mp3', 'cache-control': 'no-store' });
      res.write(Buffer.alloc(65536, 77));
      if (url.pathname === '/unsized') { res.end(); return; }
      const timer = setInterval(() => { if (!res.destroyed) res.write(Buffer.alloc(16384, 77)); }, 100);
      res.on('close', () => { clearInterval(timer); streamClosed++; });
      return;
    }
    const payload = Buffer.from('VOID fixture download; never executable.');
    const name = url.pathname === '/hostile' ? '<img src=x onerror=alert(1)>.exe' : 'CON.txt';
    res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
      'content-length': url.pathname === '/slow' ? 8 * 1024 * 1024 : payload.length, 'cache-control': 'no-store' });
    if (url.pathname !== '/slow') { res.end(payload); return; }
    res.write(Buffer.alloc(65536, 65));
    const timer = setInterval(() => { if (!res.destroyed) res.write(Buffer.alloc(65536, 65)); }, 100);
    res.on('close', () => { clearInterval(timer); slowClosed++; });
  });
  await listenLoopback(server);
  const origin = `http://site.localhost:${(server.address() as AddressInfo).port}`;
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'Download fixtures', version: 'test' }], detail: '' };
  const shield = HorizonShield.fromLists([{ name: 'Download fixtures', text: '||ads.localhost^' }]);
  const profile = createNormalProfile(shield, 'persist:download-fixture');
  const browser = new BrowserShell(ROOT, profile, status);
  const other = new BrowserShell(ROOT, profile, status);
  const ui = browser.ui.webContents;
  const command = (value: BrowserCommand): Promise<BrowserState> => evaluate(ui, `window.horizon.command(${JSON.stringify(value)})`);
  const downloads = (): DownloadState[] => browser.state().downloads;
  const latest = (): DownloadState => downloads().at(-1)!;
  let revealCalls = 0;
  const originalReveal = electronShell.showItemInFolder.bind(electronShell);
  electronShell.showItemInFolder = () => { revealCalls++; };
  // Open is stubbed: no Windows app or program runs. The confirmation's answer is scripted.
  const opened: string[] = []; let openFailure = '';
  const originalOpen = electronShell.openPath.bind(electronShell);
  electronShell.openPath = (file: string) => { opened.push(file); return Promise.resolve(openFailure); };
  const prompts: Electron.MessageBoxOptions[] = []; let promptAnswer = 0;
  const originalMessageBox = dialog.showMessageBox.bind(dialog);
  dialog.showMessageBox = (...args: unknown[]) => {
    assert.equal(args[0], browser.window); prompts.push(args[1] as Electron.MessageBoxOptions);
    return Promise.resolve({ response: promptAnswer, checkboxChecked: false });
  };
  try {
    await browser.open(`${origin}/page`); await other.open();
    const tab = browser.tabs.active!;
    await wait(() => !tab.contents.isLoading());
    assert.equal(profile.session.listenerCount('will-download'), 1);
    assert.equal(other.state().downloads.length, 0);
    pass('one session handler serves two separate window owners');

    // Real renderer link click; initiator must be the website origin, not the download URL.
    await tab.contents.executeJavaScript(`{ const link = document.createElement('a'); link.href = ${JSON.stringify(origin + '/hostile?token=fake-secret#fragment')}; document.body.append(link); link.click(); }`, true);
    await wait(() => latest()?.status === 'completed');
    const completed = latest();
    assert.equal(fs.readFileSync(completed.path, 'utf8'), 'VOID fixture download; never executable.');
    assert.equal(path.dirname(completed.path), profile.downloads.folder);
    assert.equal(completed.initiator, origin + '/');
    assert.equal(completed.source, origin + '/hostile');
    assert.ok(completed.name.endsWith('.exe')); assert.doesNotMatch(completed.name, /[<>:"/\\|?*]/);
    assert.equal(revealCalls, 0); assert.equal(opened.length + prompts.length, 0);
    pass('website download completes with sanitized filename, redacted source and real initiating origin; no auto-open');

    await command({ action: 'downloads-panel', open: true });
    await wait(async () => evaluate(ui, "!document.getElementById('downloads-panel').hidden && document.querySelectorAll('#download-list article').length === 1"));
    assert.equal(browser.window.contentView.children.at(-1), browser.ui);
    assert.equal(await evaluate(ui, "document.querySelectorAll('#download-list img').length"), 0);
    assert.match(await evaluate<string>(ui, "document.getElementById('download-list').textContent"), /completed/);
    assert.doesNotMatch(await evaluate<string>(ui, "document.getElementById('download-list').textContent"), /fake-secret/);
    await evaluate(ui, "document.querySelector('[data-action=download-reveal]').click()");
    await wait(() => revealCalls === 1);
    pass('trusted panel renders progress and hostile labels as text; reveal requires an explicit click');

    await assert.rejects(other.command({ action: 'download-cancel', id: completed.id }), /does not belong/);
    await assert.rejects(other.command({ action: 'download-reveal', id: completed.id }), /does not belong/);
    await assert.rejects(other.command({ action: 'download-retry', id: completed.id }), /does not belong/);
    pass('cancel, retry and reveal reject another window’s download IDs');

    stage = 'open program';
    await assert.rejects(other.command({ action: 'download-open', id: completed.id }), /Open Downloads first/);
    await other.command({ action: 'downloads-panel', open: true });
    await assert.rejects(other.command({ action: 'download-open', id: completed.id }), /does not belong/);
    assert.equal(opened.length + prompts.length, 0);
    pass('Open needs the Downloads panel and rejects another window’s download IDs');
    const openButton = `document.querySelector('[data-id="${completed.id}"] [data-action=download-open]')`;
    assert.equal(await evaluate(ui, `${openButton}.hidden`), false);
    await evaluate(ui, `${openButton}.click()`);
    await wait(() => prompts.length === 1);
    await delay(200);
    assert.equal(opened.length, 0);
    assert.deepEqual(prompts[0]!.buttons, ['Cancel', 'Open']); assert.equal(prompts[0]!.defaultId, 0); assert.equal(prompts[0]!.cancelId, 0);
    assert.ok(prompts[0]!.message.includes(completed.name));
    assert.match(prompts[0]!.detail ?? '', /run a program/); assert.doesNotMatch(prompts[0]!.detail ?? '', /fake-secret/);
    pass('Open on a downloaded program asks first; Cancel, the default, opens nothing');
    promptAnswer = 1;
    await evaluate(ui, `${openButton}.click()`);
    await wait(() => opened.length === 1);
    assert.equal(opened[0], completed.path); assert.equal(prompts.length, 2);
    promptAnswer = 0;
    pass('confirming Open hands exactly that saved file to Windows');

    const oldContent = fs.readFileSync(completed.path);
    tab.contents.downloadURL(origin + '/hostile');
    await wait(() => downloads().length === 2 && latest().status === 'completed');
    assert.notEqual(latest().path, completed.path); assert.deepEqual(fs.readFileSync(completed.path), oldContent);
    pass('duplicate filenames do not overwrite an existing download');

    // Observe native Windows origin/security metadata before adding any app fallback.
    let zone: string;
    try { zone = fs.readFileSync(completed.path + ':Zone.Identifier', 'utf8'); } catch { zone = 'ABSENT'; }
    // Read only: preserve Chromium's original NTFS security metadata unchanged.
    assert.match(zone, /ZoneId=3/);
    pass('completed file retains Windows Internet-zone metadata on NTFS');

    tab.contents.downloadURL(origin + '/slow');
    await wait(() => latest().status === 'progressing' && latest().received > 0);
    const slow = latest();
    await wait(async () => evaluate(ui, `!!document.querySelector('[data-id="${slow.id}"] [data-action=download-cancel]')`));
    await evaluate(ui, `document.querySelector('[data-id="${slow.id}"] [data-action=download-cancel]').click()`);
    await wait(() => downloads().find((record) => record.id === slow.id)?.status === 'cancelled' && slowClosed > 0);
    pass('progress comes from received bytes and Cancel stops the actual server transfer');

    await wait(async () => evaluate(ui, `!document.querySelector('[data-id="${slow.id}"] [data-action=download-retry]').hidden`));
    await evaluate(ui, `document.querySelector('[data-id="${slow.id}"] [data-action=download-retry]').click()`);
    await wait(() => downloads().length === 4 && latest().received > 0);
    assert.notEqual(latest().path, slow.path);
    await command({ action: 'download-cancel', id: latest().id });
    await wait(() => latest().status === 'cancelled');
    pass('Retry makes a new Chromium request with a new collision-safe destination');

    stage = 'unknown-size bar';
    // BUG-154: a running transfer of unknown size may slide; once its row has ended the bar must stand still.
    const meter = (id: number): Promise<{ value: number | null; max: number }> => evaluate(ui,
      `(() => { const m = document.querySelector('[data-id="${id}"] progress'); return { value: m.hasAttribute('value') ? m.value : null, max: m.max }; })()`);
    const shown = (id: number, text: RegExp): Promise<void> => wait(async () => text.test(await evaluate<string>(ui,
      `document.querySelector('[data-id="${id}"] [data-field=progress]')?.textContent ?? ''`)));
    tab.contents.downloadURL(origin + '/stream');
    await wait(() => latest().source === origin + '/stream' && latest().status === 'progressing' && latest().received > 0);
    const stream = latest();
    assert.equal(stream.total, 0, 'the stream fixture sends no length');
    await shown(stream.id, /^progressing/);
    assert.equal((await meter(stream.id)).value, null, 'a running stream of unknown size shows a sliding bar');
    await command({ action: 'download-cancel', id: stream.id });
    await wait(() => downloads().find((record) => record.id === stream.id)?.status === 'cancelled' && streamClosed > 0);
    await shown(stream.id, /^cancelled/);
    const cancelledBar = await meter(stream.id);
    console.log('CHECK [cancelled stream bar]', JSON.stringify(cancelledBar));
    assert.deepEqual(cancelledBar, { value: 0, max: 1 }, 'a cancelled stream bar stands still, empty');
    tab.contents.downloadURL(origin + '/unsized');
    await wait(() => latest().source === origin + '/unsized' && latest().status === 'completed');
    const unsized = latest();
    await shown(unsized.id, /^completed/);
    const completedBar = await meter(unsized.id);
    console.log('CHECK [completed unknown-size bar]', JSON.stringify(completedBar), unsized.total);
    assert.notEqual(completedBar.value, null, 'a completed download of unknown size does not slide');
    assert.equal(completedBar.value, completedBar.max, 'a completed bar is full');
    pass('BUG-154: an unknown-size stream slides only while it runs; cancelled stands still empty, completed full');

    stage = 'download redirect';
    // Wait for Shield's own decision on the redirect target, not a fixed delay (BUG-015).
    let redirectBlocked = false;
    const stopWatching = profile.pipeline.addObserver((event) => {
      if (event.url.startsWith('http://ads.localhost:') && event.decision.action === 'block') redirectBlocked = true;
    });
    try {
      tab.contents.downloadURL(origin + '/redirect');
      await wait(() => redirectBlocked && seen.some((request) => request.endsWith('/redirect')));
    } finally { stopWatching(); }
    await delay(200);
    assert.equal(seen.some((request) => request.includes('ads.localhost')), false);
    assert.ok(downloads().length === 4 || latest().status === 'interrupted');
    const countAfterRedirect = downloads().length;
    pass('download redirects cannot bypass the existing Shield network pipeline');

    // A filesystem error is an honest failed row; no fallback to Electron’s unmanaged dialog.
    fs.renameSync(profile.downloads.folder, profile.downloads.folder + '-saved');
    fs.writeFileSync(profile.downloads.folder, 'not a directory');
    tab.contents.downloadURL(origin + '/small');
    await wait(() => downloads().length === countAfterRedirect + 1);
    assert.equal(latest().status, 'interrupted'); assert.equal(latest().path, '');
    assert.match(latest().detail, /Could not create/);
    fs.unlinkSync(profile.downloads.folder); fs.renameSync(profile.downloads.folder + '-saved', profile.downloads.folder);
    pass('unwritable download destination reports failure without unmanaged fallback');

    stage = 'create private browser';
    const privateProfile = createPrivateProfile(shield);
    const privateBrowser = new BrowserShell(ROOT, privateProfile, status);
    await privateBrowser.open();
    await wait(() => !privateBrowser.tabs.active!.contents.isLoading());
    stage = 'private download completion';
    assert.equal(privateBrowser.state().downloads.length, 0);
    privateBrowser.tabs.active!.contents.downloadURL(origin + '/small');
    await wait(() => privateBrowser.state().downloads.at(-1)?.status === 'completed');
    const savedPrivate = privateBrowser.state().downloads[0]!.path;
    const privateOwner = privateBrowser.window.id;
    stage = 'private guard';
    await assert.rejects(disposePrivateProfile(privateProfile), /Close private website contents/);
    const privateContents = privateBrowser.tabs.all.map((tab) => tab.contents);
    await privateBrowser.tabs.closeAll();
    privateBrowser.window.destroy();
    stage = 'private contents destruction';
    await wait(() => privateContents.every((contents) => contents.isDestroyed()));
    stage = 'private storage disposal';
    await disposePrivateProfile(privateProfile);
    stage = 'private disposal assertions';
    assert.equal(privateProfile.downloads.list(privateOwner).length, 0);
    assert.equal(fs.existsSync(savedPrivate), true);
    assert.equal(downloads().length, countAfterRedirect + 1);
    pass('private download records stay separate and are forgotten on close; saved files remain');

    stage = 'page-generated downloads';
    // BUG-046: files a page builds itself (claude.ai, export buttons) save like any download.
    await tab.contents.executeJavaScript(`{ const url = URL.createObjectURL(new Blob(['VOID blob fixture'], { type: 'text/plain' })); const link = document.createElement('a'); link.href = url; link.download = 'page-blob.txt'; document.body.append(link); link.click(); }`, true);
    await wait(() => latest()?.name === 'page-blob.txt' && latest().status === 'completed');
    const blobDownload = latest();
    assert.equal(fs.readFileSync(blobDownload.path, 'utf8'), 'VOID blob fixture');
    assert.equal(path.dirname(blobDownload.path), profile.downloads.folder);
    assert.equal(blobDownload.source, `Generated by the page at ${origin}`);
    assert.equal(blobDownload.initiator, origin + '/');
    let blobZone: string;
    try { blobZone = fs.readFileSync(blobDownload.path + ':Zone.Identifier', 'utf8'); } catch { blobZone = 'ABSENT'; }
    assert.match(blobZone, /ZoneId=3/);
    await tab.contents.executeJavaScript("{ const link = document.createElement('a'); link.href = 'data:text/plain;base64,' + btoa('VOID data fixture'); link.download = 'page-data.txt'; document.body.append(link); link.click(); }", true);
    await wait(() => latest()?.name === 'page-data.txt' && latest().status === 'completed');
    assert.equal(fs.readFileSync(latest().path, 'utf8'), 'VOID data fixture');
    assert.equal(latest().source, 'Generated by the page (data: URL)');
    pass('BUG-046: page-generated blob: and data: downloads save with page labels and Internet-zone metadata');
    // BUG-047: a page-generated file cannot be fetched again, so Retry is neither offered nor accepted.
    assert.equal(blobDownload.retryable, false);
    assert.equal(downloads().find((record) => record.status === 'completed' && record.source.startsWith(origin))?.retryable, true);
    await assert.rejects(browser.command({ action: 'download-retry', id: blobDownload.id }), /download it again from the page/);
    pass('BUG-047: page-generated downloads are marked unretryable and Retry explains where to get them again');

    stage = 'open ordinary file';
    await command({ action: 'downloads-panel', open: true });
    const blobOpen = `document.querySelector('[data-id="${blobDownload.id}"] [data-action=download-open]')`;
    const blobRow = (): DownloadState => downloads().find((record) => record.id === blobDownload.id)!;
    await wait(async () => evaluate(ui, `!!${blobOpen} && !${blobOpen}.hidden`));
    const promptsBefore = prompts.length;
    await evaluate(ui, `${blobOpen}.click()`);
    await wait(() => opened.length === 2);
    assert.equal(opened[1], blobDownload.path); assert.equal(prompts.length, promptsBefore);
    pass('Open on an ordinary file asks Windows directly, without a program warning');
    openFailure = 'Fixture open refusal';
    await evaluate(ui, `${blobOpen}.click()`);
    await wait(() => blobRow().detail === 'Windows could not open it: Fixture open refusal');
    openFailure = '';
    fs.renameSync(blobDownload.path, blobDownload.path + '.moved');
    await evaluate(ui, `${blobOpen}.click()`);
    await wait(() => blobRow().path === '');
    assert.match(blobRow().detail, /moved, renamed or deleted/); assert.equal(opened.length, 3);
    await wait(async () => evaluate(ui, `${blobOpen}.hidden && document.querySelector('[data-id="${blobDownload.id}"] [data-action=download-reveal]').hidden`));
    pass('a Windows refusal is shown on the row; a moved file is explained and Open is withdrawn');

    stage = 'background audio';
    const audio = browser.tabs.createTab(profile, { activate: false });
    await browser.tabs.navigate(audio, `${mediaFixture.origin('site')}/media.html?t=downloads-audio`);
    await audio.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => audio.contents.isCurrentlyAudible());
    const audioBefore = await evaluate<number>(audio.contents, "document.querySelector('audio').currentTime");
    await tab.contents.executeJavaScript("window.__downloadMarker = 'kept'");
    await command({ action: 'downloads-panel', open: true });
    tab.contents.downloadURL(origin + '/slow');
    await wait(() => latest().received > 0 && latest().active === true);
    await delay(400);
    assert.equal(await evaluate(tab.contents, 'window.__downloadMarker'), 'kept');
    assert.ok(await evaluate<number>(audio.contents, "document.querySelector('audio').currentTime") > audioBefore);
    pass('opening the download panel and transferring a file preserve page state and background audio');
    await captureArtifact(ui, path.join(ROOT, 'test-results/download-panel.png'));
    const owner = browser.window.id;
    const beforeClose = slowClosed;
    stage = 'normal window destroy';
    browser.window.destroy();
    stage = 'normal download cancellation';
    await wait(() => slowClosed > beforeClose);
    assert.equal(profile.downloads.list(owner).length, 0);
    assert.equal(profile.session.listenerCount('will-download'), 1);
    pass('window disposal cancels active transfers and forgets records without accumulating session handlers');
  } catch (error: unknown) { console.error(`Failure during ${stage}:`, error); throw error; } finally {
    electronShell.showItemInFolder = originalReveal; electronShell.openPath = originalOpen; dialog.showMessageBox = originalMessageBox;
    if (!browser.window.isDestroyed()) browser.window.destroy();
    if (!other.window.isDestroyed()) other.window.destroy();
    server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve()));
    await mediaFixture.stop();
  }
}

const timeout = setTimeout(() => { console.error(`Downloads suite timed out during: ${stage}`); app.exit(1); }, 60000);
void run().then(() => {
  if (uncaught) { app.exit(1); return; }
  clearTimeout(timeout); fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/download-results.json'), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Downloads summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(error); app.exit(1); });
