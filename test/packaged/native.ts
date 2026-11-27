/** Companion ASAR fixture, never the production entry point or an app IPC capability. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { app, dialog, type SaveDialogOptions, type WebContents } from 'electron';
import { BookmarkImporter } from '../../src/main/bookmark-import';
import { BookmarkStore } from '../../src/main/bookmarks';
import { HistoryStore } from '../../src/main/history';
import { BrowserShell } from '../../src/main/browser-shell';
import { cleanShareUrl } from '../../src/main/page-share';
import { downloadFolderChecks } from '../download-folder/checks';
import { blobPopupChecks } from '../blob-popups/checks';
import { textEditingChecks } from '../text-editing/checks';
import { holdFixtureFile } from '../fixtures/file-lock';
import { applyThirdPartyCookiePolicy } from '../../src/main/cookie-policy';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { parseOffThread } from '../../src/main/shield/parse-off-thread';
import { initializeShield } from '../../src/main/shield/startup';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { CookieServer } from '../fixtures/cookie-server';
import { FixtureServer } from '../fixtures/server';
import { disableNativeOcclusionForTests } from '../harness';
import { verifyPrivateStorage } from './private-storage';
import { verifyPackagedFrameCosmetics } from './frame-cosmetics';
import { verifyPackagedPlayer } from './player';
import { dailyFeatureChecks } from './daily-features';
import { viewerSaveHistoryChecks } from '../viewer-save-history/checks';
import { PlayerFixture } from '../fixtures/youtube-player';
import { minimalPdf } from '../fixtures/pdf';
import { minimalDocx } from '../fixtures/zip';

const ROOT = path.join(__dirname, '../../..');
const DATA = process.argv.find((arg) => arg.startsWith('--fixture-dir='))?.slice(14) ?? '';
if (path.dirname(DATA) !== os.tmpdir() || !path.basename(DATA).startsWith('void-horizon-packaged-')) throw new Error('Use test:packaged with a disposable fixture folder');
const defaultProfile = app.getPath('userData');
assert.equal(defaultProfile, path.join(app.getPath('appData'), 'VOID HORIZON'));
app.setPath('userData', path.join(DATA, 'native-profile'));
fs.mkdirSync(path.join(DATA, 'downloads'), { recursive: true });
app.setPath('downloads', path.join(DATA, 'downloads'));
applyAppHardening(); disableNativeOcclusionForTests(); registerUiScheme();
applyThirdPartyCookiePolicy(true);
app.on('window-all-closed', () => undefined);
const results: string[] = [];
let stage = 'startup';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
  const until = Date.now() + 15000;
  while (Date.now() < until) { if (await check()) return; await delay(40); }
  throw new Error(`Timed out: ${stage}`);
}
function pass(name: string): void { results.push(name); console.log(`PASS [packaged-native] ${name}`); stage = name; }
async function js<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }

async function run(): Promise<void> {
  await app.whenReady();
  assert.equal(app.isPackaged, true);
  assert.ok(ROOT.includes('app.asar'));
  pass('ASAR runtime uses the app-data default; only disposable fixture paths are opened');
  for (const [raw, expected] of [
    ['https://www.youtube.com/results?search_query=ambient+music&si=x', 'https://www.youtube.com/results?search_query=ambient+music'],
    ['https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2F&si=x', 'https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2F'],
    ['https://www.youtube.com/embed/abc?start=30&autoplay=0&si=x#part', 'https://www.youtube.com/embed/abc?start=30&autoplay=0#part'],
    ['https://music.youtube.com/future?custom=one&custom=two&feature=share', 'https://music.youtube.com/future?custom=one&custom=two'],
  ]) assert.equal(cleanShareUrl(raw!), expected);
  assert.equal(cleanShareUrl('https://www.youtube.com/results?search_query=ambient+music'), undefined);
  pass('ASAR clean links preserve YouTube search, redirect, embed and unknown functional queries');
  const initialized = await initializeShield(ROOT, () => false);
  assert.ok(initialized);
  assert.equal(initialized.status.state, 'active');
  pass('bundled hash-verified Balanced and Strict initialize without downloads');
  stage = 'ASAR filter worker';
  const parsed = await parseOffThread([['||ads.localhost^']], 10000);
  assert.equal(parsed.length, 1); assert.ok(parsed[0]!.main.length > 0 && parsed[0]!.popups.length > 0);
  pass('production filter parser worker executes inside the package');
  const playerFixture = new PlayerFixture(); await playerFixture.start();
  installCosmeticIpc(isWebsiteTab, [playerFixture.origin()]);
  const profile = createNormalProfile(initialized.shield, 'persist:packaged-native', app.getPath('userData'));
  profile.pipeline.configureModes(initialized.status, initialized.strict);
  const shell = new BrowserShell(ROOT, profile, initialized.status);
  const fixture = new FixtureServer(); await fixture.start();
  const cookies = new CookieServer(); await cookies.start();
  let retryRequests = 0; let embeddedPdfRequests = 0;
  const server = http.createServer((request, response) => {
    if (request.url === '/embedded-original') {
      response.writeHead(200, { 'content-type': 'text/html' });
      response.end('<!doctype html><iframe src="/embedded-original.pdf" width="600" height="500"></iframe>'); return;
    }
    if (request.url === '/embedded-original.pdf') {
      embeddedPdfRequests++;
      if (embeddedPdfRequests > 1) { response.writeHead(410); response.end('expired'); return; }
      response.writeHead(200, { 'content-type': 'application/pdf', 'cache-control': 'no-store' });
      response.end(minimalPdf('PACKAGED ORIGINAL PDF')); return;
    }
    const viewerDocument = request.url === '/viewer.md' ? { type: 'text/markdown', body: Buffer.from('# Packaged viewer\n\n<script>window.__ran = 1</script>') }
      : request.url === '/viewer.docx' ? { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', body: minimalDocx(['Packaged viewer', { text: 'script link', link: 'javascript:alert(1)' }]) }
        : request.url === '/viewer.pdf' ? { type: 'application/pdf', body: minimalPdf('PACKAGED VIEWER') } : undefined;
    if (viewerDocument) {
      response.writeHead(200, { 'content-type': viewerDocument.type, ...(viewerDocument.type === 'application/pdf' ? {} : { 'content-disposition': `attachment; filename="${request.url!.slice(1)}"` }) });
      response.end(viewerDocument.body); return;
    }
    if (request.url === '/retry' && ++retryRequests === 1) {
      response.writeHead(200, { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename="retry.txt"', 'content-length': 1000 });
      response.write('incomplete'); return; // Hold a real partial transfer until the Cancel click.
    }
    response.writeHead(200, { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename="packaged-fixture.txt"' });
    response.end('VOID HORIZON packaged download fixture');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    await shell.open(); shell.window.show();
    const tab = shell.tabs.active!;
    await shell.tabs.navigate(tab, `${fixture.origin('site')}/annoyance.html?t=native`);
    await wait(() => !tab.contents.isLoading());
    assert.ok(fixture.seen('native').some((r) => r.path === '/ordinary.js'));
    assert.equal(fixture.seen('native').some((r) => r.path === '/ad_header.js'), false);
    assert.deepEqual(await js(tab.contents, '[typeof require, typeof process, typeof window.horizon]'), ['undefined', 'undefined', 'undefined']);
    profile.pipeline.setMode('strict');
    await shell.tabs.navigate(tab, `${fixture.origin('site')}/annoyance.html?t=strict`);
    await wait(() => !tab.contents.isLoading());
    await wait(() => js<boolean>(tab.contents, 'getComputedStyle(document.querySelector(".js-cookie-light")).display === "none"'));
    pass('packaged network blocking, top-frame cosmetics and website isolation work');
    await tab.contents.executeJavaScript('window.packagedAudioTicks = 0; document.querySelector("audio").addEventListener("timeupdate", () => window.packagedAudioTicks++); document.querySelector("audio").play()', true);
    const media = await js<{ marker: number; ticks: number }>(tab.contents, '({marker: window.pageMarker, ticks: window.packagedAudioTicks})');
    await parseOffThread([['||ads.localhost^']]);
    profile.pipeline.setMode('balanced');
    const background = shell.tabs.createTab(profile);
    await delay(350);
    const playing = await js<{ marker: number; ticks: number; paused: boolean }>(tab.contents, '({marker: window.pageMarker, ticks: window.packagedAudioTicks, paused: document.querySelector("audio").paused})');
    assert.equal(playing.marker, media.marker); assert.equal(playing.paused, false); assert.ok(playing.ticks > media.ticks);
    await shell.tabs.closeTab(background.id); shell.tabs.activate(tab.id);
    pass('packaged started audio advances on the same document across worker parsing, mode changes and tab switching');
    stage = 'ASAR bookmark worker';
    const html = path.join(DATA, 'bookmarks.html');
    fs.writeFileSync(html, `<!DOCTYPE NETSCAPE-Bookmark-file-1><DL><DT><A HREF="${fixture.origin('site')}/annoyance.html">Fixture</A></DL>`);
    const original = dialog.showOpenDialog.bind(dialog);
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [html] });
    const importer = new BookmarkImporter(shell.window, BookmarkStore.open(app.getPath('userData')), () => undefined);
    try {
      importer.choose(); await wait(() => ['ready', 'failed'].includes(importer.state().phase));
      assert.equal(importer.state().phase, 'ready', importer.state().detail);
      importer.confirm(importer.state().token!); assert.equal(importer.state().phase, 'done');
    } finally { importer.dispose(); dialog.showOpenDialog = original; }
    pass('production bookmark worker previews and atomically saves from ASAR (picker answer stubbed)');
    stage = 'BUG-050 packaged library capacity';
    const capacity = path.join(DATA, 'capacity');
    const longUrl = (index: number): string => `https://capacity.example/${index}?q=${'x'.repeat(1980)}`;
    const longTitle = '\ud800😀"\\'.repeat(75);
    const largeBookmarks = BookmarkStore.open(capacity);
    assert.equal(largeBookmarks.importEntries(Array.from({ length: 5000 }, (_, index) => ({ url: longUrl(index), title: longTitle }))), 5000);
    assert.ok(fs.statSync(path.join(capacity, 'bookmarks.json')).size > 4 * 1024 * 1024);
    assert.equal(BookmarkStore.open(capacity).size, 5000);
    const largeHistory = HistoryStore.open(capacity);
    for (let index = 0; index < 5000; index++) largeHistory.record(index, longUrl(index), longTitle);
    largeHistory.flush();
    assert.ok(fs.statSync(path.join(capacity, 'history.json')).size > 8 * 1024 * 1024);
    assert.equal(HistoryStore.open(capacity).size, 5000);
    pass('BUG-050 packaged 5000-entry Unicode libraries reopen intact above the old byte limits');
    stage = 'packaged download';
    const address = server.address(); assert.ok(address && typeof address !== 'string');
    tab.contents.downloadURL(`http://127.0.0.1:${address.port}/file`);
    await wait(() => profile.downloads.list(shell.window.id).some((entry) => entry.status === 'completed'));
    const entry = profile.downloads.list(shell.window.id)[0]!;
    assert.equal(path.dirname(entry.path), path.join(DATA, 'downloads', 'VOID HORIZON'));
    assert.match(fs.readFileSync(`${entry.path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
    assert.equal(fs.readFileSync(entry.path, 'utf8'), 'VOID HORIZON packaged download fixture');
    pass('packaged Chromium download keeps NTFS ZoneId=3 in a disposable destination');
    stage = 'packaged page-generated downloads';
    const downloadRows = () => profile.downloads.list(shell.window.id);
    const latest = () => downloadRows().at(-1)!;
    const generated = async (name: string, data = false): Promise<void> => {
      await tab.contents.executeJavaScript(`{ const link = document.createElement('a'); link.href = ${data ? "'data:text/plain;base64,' + btoa('VOID packaged page file')" : "URL.createObjectURL(new Blob(['VOID packaged page file'], { type: 'text/plain' }))"}; link.download = ${JSON.stringify(name)}; document.body.append(link); link.click(); }`, true);
      await wait(() => latest()?.name === name && ['completed', 'cancelled'].includes(latest().status) && !latest().choosing);
    };
    for (const data of [false, true]) {
      await generated(data ? 'packaged-data.txt' : 'packaged-blob.txt', data);
      assert.equal(latest().status, 'completed');
      assert.equal(fs.readFileSync(latest().path, 'utf8'), 'VOID packaged page file');
      assert.match(fs.readFileSync(`${latest().path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
      assert.equal(latest().initiator, fixture.origin('site') + '/');
      assert.equal(latest().source, data ? 'Generated by the page (data: URL)' : `Generated by the page at ${fixture.origin('site')}`);
      assert.equal(latest().retryable, false);
    }
    pass('BUG-046 packaged blob and data link downloads save exact bytes with page attribution and ZoneId=3');

    stage = 'packaged document viewer';
    const viewerBase = `http://127.0.0.1:${address.port}`;
    for (const [name, selector] of [['viewer.md', 'article h1'], ['viewer.docx', 'article p'], ['viewer.pdf', '']] as const) {
      const documentTab = shell.tabs.createTab(profile);
      await shell.tabs.navigate(documentTab, `${viewerBase}/${name}`).catch(() => undefined);
      await wait(() => documentTab.contents.getURL().startsWith('horizon-viewer://document/') && !documentTab.contents.isLoading());
      assert.equal(shell.state().tabs.find((item) => item.id === documentTab.id)?.viewer?.status, 'ready', name);
      if (selector) {
        await wait(async () => await js<string | null>(documentTab.contents, `document.querySelector(${JSON.stringify(selector)})?.textContent ?? null`) === 'Packaged viewer');
        assert.equal(await js(documentTab.contents, "document.querySelectorAll('script, a[href]').length + (window.__ran ?? 0)"), 0);
      } else {
        const documentUrl = documentTab.contents.getURL();
        await wait(() => documentTab.contents.mainFrame.framesInSubtree.some((frame) => frame !== documentTab.contents.mainFrame && frame.url === documentUrl));
      }
      await shell.tabs.closeTab(documentTab.id);
    }
    assert.equal(profile.downloads.list(shell.window.id).some((row) => row.name.startsWith('viewer.')), false);
    pass('packaged viewer converts Markdown/DOCX in its ASAR worker, cleans them with DOMPurify and shows inline PDFs in the built-in viewer');
    stage = 'BUG-076 packaged original PDF save';
    const embedded = shell.tabs.createTab(profile);
    await shell.tabs.navigate(embedded, `${viewerBase}/embedded-original`);
    await wait(async () => {
      const component = embedded.contents.mainFrame.framesInSubtree.find((frame) => frame.url === 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/index.html');
      return !!component && await component.executeJavaScript("document.querySelector('pdf-viewer')?.loadProgress_ ?? 0") === 100;
    });
    const previousPdfIds = new Set(downloadRows().map((row) => row.id));
    await shell.command({ action: 'viewer-download', id: embedded.id });
    await wait(() => downloadRows().some((row) => !previousPdfIds.has(row.id) && row.status === 'completed'));
    const savedPdf = downloadRows().find((row) => !previousPdfIds.has(row.id))!;
    assert.deepEqual(fs.readFileSync(savedPdf.path), minimalPdf('PACKAGED ORIGINAL PDF'));
    assert.match(fs.readFileSync(`${savedPdf.path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
    assert.equal(embeddedPdfRequests, 1); assert.equal(savedPdf.retryable, false);
    await shell.tabs.closeTab(embedded.id);
    pass('BUG-076 ASAR original PDF export saves identical bytes with ZoneId and no expired-URL refetch');

    stage = 'packaged page Save As and Retry controls';
    const chosen = path.join(DATA, 'chosen'); fs.mkdirSync(chosen);
    const originalSave = dialog.showSaveDialog.bind(dialog);
    let cancelSave = false; let saveCalls = 0;
    dialog.showSaveDialog = (...args: unknown[]) => {
      const [owner, options] = args as [unknown, SaveDialogOptions];
      assert.equal(owner, shell.window); assert.equal(path.basename(options.defaultPath!), cancelSave ? 'cancelled-page.txt' : 'page-save-as.txt');
      saveCalls++;
      return Promise.resolve({ canceled: cancelSave, filePath: cancelSave ? '' : path.join(chosen, 'page-save-as.txt') });
    };
    try {
      await shell.command({ action: 'downloads-panel', open: true });
      await shell.command({ action: 'download-ask', enabled: true });
      await generated('page-save-as.txt');
      assert.equal(latest().path, path.join(fs.realpathSync(chosen), 'page-save-as.txt'));
      assert.equal(fs.readFileSync(latest().path, 'utf8'), 'VOID packaged page file');
      assert.match(fs.readFileSync(`${latest().path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
      cancelSave = true; await generated('cancelled-page.txt');
      const cancelled = latest(); assert.equal(cancelled.status, 'cancelled'); assert.equal(cancelled.path, '');
      await wait(() => js<boolean>(shell.ui.webContents, `document.querySelector('[data-id="${cancelled.id}"] [data-action=download-retry]')?.hidden === true`));
      await assert.rejects(shell.command({ action: 'download-retry', id: cancelled.id }), /download it again from the page/);
      assert.equal(saveCalls, 2);
      assert.equal(fs.readdirSync(profile.downloads.folder).some((name) => name.endsWith('.vhpart')), false);
    } finally { dialog.showSaveDialog = originalSave; profile.downloads.setAskWhereToSave(false); }
    pass('BUG-046/047 packaged page Save As saves or cancels safely; cancelled page files hide Retry and explain re-download (dialog answers stubbed)');

    stage = 'BUG-048 packaged sanitized collision';
    const protectedFile = path.join(chosen, 'report.txt');
    fs.writeFileSync(protectedFile, 'existing fixture must survive');
    const saveBeforeCollision = dialog.showSaveDialog.bind(dialog);
    let selectedName = 'ｒｅｐｏｒｔ.txt';
    dialog.showSaveDialog = (...args: unknown[]) => {
      assert.equal(args[0], shell.window);
      return Promise.resolve({ canceled: false, filePath: path.join(chosen, selectedName) });
    };
    try {
      profile.downloads.setAskWhereToSave(true);
      for (const transformed of [true, false]) {
        selectedName = transformed ? 'ｒｅｐｏｒｔ.txt' : 'report.txt';
        const before = downloadRows().length;
        tab.contents.downloadURL(`http://127.0.0.1:${address.port}/file`);
        await wait(() => downloadRows().length > before && latest().status === 'completed' && !latest().choosing);
        assert.equal(path.basename(latest().path), transformed ? 'report (1).txt' : 'report.txt');
        assert.equal(fs.readFileSync(protectedFile, 'utf8'), transformed ? 'existing fixture must survive' : 'VOID HORIZON packaged download fixture');
        assert.equal(fs.readFileSync(latest().path, 'utf8'), 'VOID HORIZON packaged download fixture');
        assert.match(fs.readFileSync(`${latest().path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
      }
    } finally { dialog.showSaveDialog = saveBeforeCollision; profile.downloads.setAskWhereToSave(false); }
    pass('BUG-048 packaged normalized collision preserves the original; unchanged replacement and zone marking work (picker stubbed)');

    stage = 'BUG-064 packaged locked replacement';
    const retryMedia = await js<{ marker: number; ticks: number }>(tab.contents, '({marker: window.pageMarker, ticks: window.packagedAudioTicks})');
    const locked = path.join(chosen, 'locked-replacement.txt');
    fs.writeFileSync(locked, 'existing packaged fixture');
    let unlock = await holdFixtureFile(locked);
    const saveBeforeLocked = dialog.showSaveDialog.bind(dialog);
    let cancelLocked = false; let lockedCalls = 0;
    dialog.showSaveDialog = (...args: unknown[]) => {
      assert.equal(args[0], shell.window); lockedCalls++;
      return Promise.resolve({ canceled: cancelLocked, filePath: cancelLocked ? '' : locked });
    };
    try {
      profile.downloads.setAskWhereToSave(true);
      const before = downloadRows().length;
      await tab.contents.executeJavaScript("{ const link=document.createElement('a'); link.href=URL.createObjectURL(new Blob(['VOID retained page bytes'],{type:'text/plain'})); link.download='locked-replacement.txt'; document.body.append(link); link.click(); }", true);
      await wait(() => downloadRows().length > before && latest().status === 'save-failed' && !latest().choosing);
      const failedSave = latest(); const retained = failedSave.path;
      assert.equal(fs.readFileSync(locked, 'utf8'), 'existing packaged fixture');
      assert.equal(fs.readFileSync(retained, 'utf8'), 'VOID retained page bytes');
      assert.match(fs.readFileSync(`${retained}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
      assert.equal(failedSave.retryable, false); assert.match(failedSave.detail, /EPERM/);
      await shell.command({ action: 'downloads-panel', open: true });
      await wait(() => js<boolean>(shell.ui.webContents, `document.querySelector('[data-id="${failedSave.id}"] [data-action=download-save-again]')?.hidden === false`));
      await unlock(); unlock = () => Promise.resolve();
      cancelLocked = true; await shell.command({ action: 'download-save-again', id: failedSave.id });
      await wait(() => lockedCalls === 2 && !latest().choosing);
      assert.equal(latest().status, 'save-failed'); assert.equal(fs.readFileSync(retained, 'utf8'), 'VOID retained page bytes');
      cancelLocked = false; await shell.command({ action: 'download-save-again', id: failedSave.id });
      await wait(() => latest().status === 'completed' && !latest().choosing);
      assert.equal(latest().path, locked); assert.equal(latest().id, failedSave.id); assert.equal(downloadRows().length, before + 1);
      const afterRetryMedia = await js<{ marker: number; ticks: number; paused: boolean }>(tab.contents, '({marker: window.pageMarker, ticks: window.packagedAudioTicks, paused: document.querySelector("audio").paused})');
      assert.equal(afterRetryMedia.marker, retryMedia.marker); assert.ok(afterRetryMedia.ticks > retryMedia.ticks); assert.equal(afterRetryMedia.paused, false);
      assert.equal(fs.existsSync(retained), false); assert.equal(fs.readFileSync(locked, 'utf8'), 'VOID retained page bytes');
      assert.match(fs.readFileSync(`${locked}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
    } finally { await unlock(); dialog.showSaveDialog = saveBeforeLocked; profile.downloads.setAskWhereToSave(false); }
    pass('BUG-064 packaged page-generated locked replacement reports Save failed, preserves bytes/ZoneId, and Save again replaces after unlock without a new transfer');

    stage = 'packaged web Retry';
    tab.contents.downloadURL(`http://127.0.0.1:${address.port}/retry`);
    await wait(() => latest()?.name === 'retry.txt' && latest().received > 0 && latest().active === true);
    const partial = latest();
    await wait(() => js<boolean>(shell.ui.webContents, `document.querySelector('[data-id="${partial.id}"] [data-action=download-cancel]')?.hidden === false`));
    await js(shell.ui.webContents, `document.querySelector('[data-id="${partial.id}"] [data-action=download-cancel]').click()`);
    await wait(() => latest().status === 'cancelled' && !latest().active);
    const interrupted = latest(); assert.equal(interrupted.retryable, true);
    await wait(() => js<boolean>(shell.ui.webContents, `document.querySelector('[data-id="${interrupted.id}"] [data-action=download-retry]')?.hidden === false`));
    await js(shell.ui.webContents, `document.querySelector('[data-id="${interrupted.id}"] [data-action=download-retry]').click()`);
    await wait(() => latest().id !== interrupted.id && latest().status === 'completed');
    assert.equal(retryRequests, 2); assert.notEqual(latest().path, interrupted.path);
    assert.equal(fs.readFileSync(latest().path, 'utf8'), 'VOID HORIZON packaged download fixture');
    assert.match(fs.readFileSync(`${latest().path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
    assert.equal(downloadRows().find((row) => row.id === interrupted.id)!.retryPending, false);
    pass('packaged HTTP Retry button sends a second server-observed request and completes at a collision-safe path');

    stage = 'packaged text editing';
    await textEditingChecks(ROOT, pass);

    stage = 'packaged owned blob popups';
    await blobPopupChecks(ROOT, pass);

    stage = 'packaged early player hook';
    await verifyPackagedPlayer(ROOT, initialized, playerFixture);
    pass('ASAR early player hook prevents server-observed initial/fetch/text-XHR ad selections; live Off/on, content APIs and isolation hold');

    stage = 'packaged frame cosmetics';
    await verifyPackagedFrameCosmetics(ROOT, initialized);
    pass('packaged YouTube-rule frame CSS works under restrictive style CSP; exception restores it, controls/isolation and first-request blocking hold');

    stage = 'packaged private cookie blocking';
    const privateProfile = createPrivateProfile(initialized.shield);
    const privateShell = new BrowserShell(ROOT, privateProfile, initialized.status);
    await privateShell.open(); privateShell.window.show();
    const privateTab = privateShell.tabs.active!;
    await privateShell.tabs.navigate(privateTab, `${cookies.origin('embed')}/set`);
    await wait(() => !privateTab.contents.isLoading());
    await privateShell.tabs.navigate(privateTab, `${cookies.origin('site')}/page?t=packaged-private`);
    await wait(() => cookies.cookies('packaged-private', '/frame').length === 1 && cookies.cookies('packaged-private', '/pixel').length === 1);
    assert.deepEqual(cookies.cookies('packaged-private', '/frame'), ['']);
    assert.deepEqual(cookies.cookies('packaged-private', '/pixel'), ['']);
    await verifyPrivateStorage(ROOT, shell, privateShell, fixture, pass);
    pass('packaged private session honors cookie blocking and clears cookies on disposal');
    stage = 'packaged default download folder';
    const folderResults = await downloadFolderChecks(ROOT, path.join(DATA, 'folder-checks'), initialized.shield, initialized.status, DATA);
    for (const label of folderResults) pass(`ASAR folder: ${label}`);
    stage = 'packaged cached document save history';
    await viewerSaveHistoryChecks(ROOT, path.join(DATA, 'viewer-save-history'), label => pass(`ASAR document history: ${label}`));
    stage = 'packaged daily features';
    await dailyFeatureChecks(ROOT, DATA, fixture, pass);
    stage = 'packaged bookmark completion';
    const completionDirectory = path.join(DATA, 'completion-library');
    const completionLibrary = { bookmarks: BookmarkStore.open(completionDirectory), history: HistoryStore.open(completionDirectory) };
    const completionUrl = `${fixture.origin('site')}/basic.html?t=packaged-completion`;
    completionLibrary.bookmarks.toggle(completionUrl, 'Saved fixture');
    const completionShell = new BrowserShell(ROOT, profile, initialized.status, undefined, undefined, completionLibrary);
    try {
      await completionShell.open();
      const completionUi = completionShell.ui.webContents;
      assert.equal(completionShell.state().library.bookmarks.length, 0);
      assert.equal(await js(completionUi, "window.horizon.completeAddress('site.local').then(result => result.url)"), completionUrl);
      await js(completionUi, "{ const a=document.getElementById('address'); a.focus(); a.value='site.local'; a.setSelectionRange(10,10); a.dispatchEvent(new InputEvent('input',{inputType:'insertText'})); }");
      await wait(() => js<boolean>(completionUi, `document.getElementById('address').value === ${JSON.stringify(completionUrl.slice(7))}`));
      assert.equal(await js(completionUi, "document.getElementById('address').selectionStart"), 10);
      await js(completionUi, "document.getElementById('navigation').requestSubmit()");
      await wait(() => completionShell.tabs.active!.contents.getURL() === completionUrl && !completionShell.tabs.active!.contents.isLoading());
    } finally {
      const completionContents = [completionShell.ui.webContents, ...completionShell.tabs.all.map((item) => item.contents)];
      completionShell.window.destroy(); await wait(() => completionContents.every((item) => item.isDestroyed()));
    }
    pass('ASAR bookmark lookup and inline suffix load from the allowlisted renderer module and submit the exact saved URL');
    shell.window.close(); await wait(() => shell.window.isDestroyed());
  } finally { await playerFixture.stop(); await fixture.stop(); await cookies.stop(); server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve())); }
  fs.writeFileSync(path.join(DATA, 'native-results.json'), JSON.stringify({ results, passed: results.length, defaultProfile, versions: process.versions }, null, 2));
}
const timer = setTimeout(() => { console.error(`Packaged native timeout: ${stage}`); app.exit(1); }, 90000);
void run().then(() => { clearTimeout(timer); app.exit(0); }).catch((error: unknown) => { console.error(`Packaged failure: ${stage}`, error); app.exit(1); });
