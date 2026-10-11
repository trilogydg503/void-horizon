import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { app, dialog, WebContentsView, type WebContents } from 'electron';
import { BrowserWindows } from '../../src/main/browser-windows';
import { type BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { BookmarkStore } from '../../src/main/bookmarks';
import { HistoryStore } from '../../src/main/history';
import { PreferenceStore } from '../../src/main/preferences';
import { SessionStore } from '../../src/main/session-restore';
import { createNormalProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { PolicyPipeline } from '../../src/main/shield/pipeline';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { isWebsiteTab, WEBSITE_WEB_PREFERENCES } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { type BrowserCommand, type BrowserState, type ShieldStatus } from '../../src/shared/browser';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { disableNativeOcclusionForTests } from '../harness';
import { captureArtifact } from '../capture';

const ROOT = path.join(__dirname, '../../..');
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-private-'));
app.setPath('userData', DATA); fs.mkdirSync(path.join(DATA, 'files')); app.setPath('downloads', path.join(DATA, 'files'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
const results: string[] = [];
let stage = 'startup';
const timeout = setTimeout(() => { console.error(`Private tests timed out: ${stage}`); app.exit(1); }, 90000);
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 8000;
  while (Date.now() < end) { if (await predicate()) return; await delay(25); }
  throw new Error(`Condition timed out: ${stage}`);
}
async function evaluate<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }
const command = (shell: BrowserShell, payload: BrowserCommand): Promise<BrowserState> => evaluate(shell.ui.webContents, `window.horizon.command(${JSON.stringify(payload)})`);
function pass(name: string): void { results.push(name); console.log(`PASS [private] ${name}`); stage = `after ${name}`; }

async function run(): Promise<void> {
  await app.whenReady();
  const fixture = new FixtureServer(); await fixture.start(); installCosmeticIpc(isWebsiteTab);
  const balanced = HorizonShield.fromLists([{ name: 'Fixture Balanced', text: FIXTURE_FILTERS }]);
  const strict = HorizonShield.fromLists([{ name: 'Fixture Strict', text: `${FIXTURE_FILTERS}\n||cdn.localhost/ordinary.js$script` }]);
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'Fixture Balanced', version: '1' }], detail: '' };
  const strictSet = { shield: strict, status: { ...status, lists: [{ title: 'Fixture Strict', version: '1' }] } };
  const profile = createNormalProfile(balanced, 'persist:private-normal'); profile.pipeline.configureModes(status, strictSet);
  const preferences = PreferenceStore.open(DATA);
  const library = { bookmarks: BookmarkStore.open(DATA), history: HistoryStore.open(DATA) };
  const savedSession = SessionStore.open(DATA);
  let cleanupErrors = 0;
  const windows = new BrowserWindows(ROOT, profile, status, { preferences, library, savedSession, cleanupFailed: () => { cleanupErrors++; } });
  let normal = await windows.revealNormal();
  let downloadRequests = 0;
  const server = http.createServer((_req, res) => { downloadRequests++; res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename="private-fixture.txt"' }); res.end('Private fixture saved by explicit download.'); });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const downloadUrl = `http://127.0.0.1:${(server.address() as import('node:net').AddressInfo).port}/file`;
  const originalDialog = dialog.showMessageBoxSync.bind(dialog);
  try {
    await command(normal, { action: 'navigate', input: `${fixture.origin('site')}/media.html?t=normal` });
    await normal.tabs.active!.contents.executeJavaScript("window.documentToken = Math.random(); localStorage.setItem('scope', 'normal'); document.querySelector('audio').play();", true);
    await wait(() => normal.tabs.active!.contents.isCurrentlyAudible());
    const normalToken = await evaluate<number>(normal.tabs.active!.contents, 'window.documentToken');
    await profile.session.cookies.set({ url: fixture.origin('site'), name: 'scope', value: 'normal' });
    await command(normal, { action: 'search-provider', provider: 'bing' }); await command(normal, { action: 'download-ask', enabled: true });
    await command(normal, { action: 'shield-mode', mode: 'strict' });
    await command(normal, { action: 'shield-site', id: normal.tabs.active!.id, enabled: false });
    await command(normal, { action: 'bookmark-toggle', id: normal.tabs.active!.id });
    await delay(350); library.history.flush(); savedSession.flush();
    const files = ['preferences.json', 'bookmarks.json', 'history.json', 'session.json'];
    const before = files.map((file) => fs.readFileSync(path.join(DATA, file)));

    stage = 'open via toolbar';
    await evaluate(normal.ui.webContents, "document.getElementById('new-private-window').focus()");
    normal.ui.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Space' }); normal.ui.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Space' });
    await wait(() => windows.privateWindows.length === 1);
    const first = windows.privateWindows[0]!;
    await wait(async () => evaluate(first.ui.webContents, "!document.getElementById('private-indicator').hidden && document.getElementById('welcome-title').textContent === 'Your private horizon.'"));
    const privateProfile = first.tabs.active!.profile;
    assert.equal(first.window.getTitle(), 'VOID HORIZON — Private window'); assert.equal(first.state().profile, 'private');
    assert.equal(first.state().provider, 'duckduckgo'); assert.equal(first.state().downloadAsk, false); assert.equal(first.state().shield.mode, 'balanced');
    assert.equal(privateProfile.pipeline.exceptions.size, 0); assert.equal(privateProfile.session.isPersistent(), false); assert.equal(privateProfile.session.storagePath, null);
    assert.equal(first.state().preferences.saved, false); assert.equal(first.state().library.available, false); assert.equal(first.state().restore.saved, false);
    assert.equal(await evaluate(first.ui.webContents, "document.getElementById('private-note').textContent.includes('Saved downloads remain')"), true);
    // BUG-038: private windows have no list controls, so their notice never offers them.
    assert.doesNotMatch(await evaluate<string>(first.ui.webContents, "document.getElementById('shield-notice').textContent"), /Check lists manually|automatic daily checks/);
    pass('keyboard-operated toolbar opens a visibly private in-memory window with independent defaults and an honest privacy notice');

    stage = 'private first navigation';
    await command(first, { action: 'navigate', input: `${fixture.origin('site')}/basic.html?t=private-cold` }); await delay(350);
    assert.equal(fixture.seen('private-cold', 'ads').length, 0); assert.equal(fixture.seen('private-cold', 'tracker').length, 0); assert.ok(fixture.seen('private-cold', 'cdn').length > 0);
    assert.equal(await evaluate(first.tabs.active!.contents, "getComputedStyle(document.getElementById('ad-banner')).display"), 'none');
    assert.equal(await evaluate(first.tabs.active!.contents, 'typeof window.horizon'), 'undefined');
    assert.equal(await evaluate(first.tabs.active!.contents, "localStorage.getItem('scope')"), null); assert.equal((await privateProfile.session.cookies.get({ name: 'scope' })).length, 0);
    pass('private cold requests and cosmetics stay protected despite normal Strict/site Off; normal cookies and storage are absent');

    stage = 'protected private popup';
    await command(first, { action: 'navigate', input: `${fixture.origin('site')}/popup-opener.html?t=private-popup` });
    const opener = first.tabs.active!;
    await wait(() => opener.contents.getTitle() === 'opener' && !opener.contents.isLoading());
    first.window.focus(); opener.contents.focus();
    first.tabs.active!.contents.sendInputEvent({ type: 'mouseDown', x: 25, y: 20, button: 'left', clickCount: 1 });
    first.tabs.active!.contents.sendInputEvent({ type: 'mouseUp', x: 25, y: 20, button: 'left', clickCount: 1 });
    await wait(() => first.tabs.all.length === 2);
    const popup = first.tabs.all.find((tab) => tab.openerId === opener.id)!;
    await wait(() => popup.contents.getURL().includes('/popup.html') && !popup.contents.isLoading()
      && fixture.seen('private-popup', 'cdn').some((request) => request.path === '/popup-ok.png'));
    assert.equal(popup.profile, privateProfile); assert.equal(fixture.seen('private-popup', 'ads').length, 0);
    assert.ok(fixture.seen('private-popup', 'cdn').some((request) => request.path === '/popup-ok.png'));
    await command(first, { action: 'close', id: popup.id });
    pass('user-clicked private popup remains in the same isolated window/session and blocks its first ad at the server');

    stage = 'private shortcut';
    normal.tabs.active!.contents.sendInputEvent({ type: 'keyDown', keyCode: 'N', modifiers: ['control', 'shift'] });
    normal.tabs.active!.contents.sendInputEvent({ type: 'keyUp', keyCode: 'N', modifiers: ['control', 'shift'] });
    await wait(() => windows.privateWindows.length === 2); const second = windows.privateWindows[1]!;
    await wait(async () => evaluate(second.ui.webContents, "!document.getElementById('private-indicator').hidden"));
    const secondProfile = second.tabs.active!.profile; assert.notEqual(secondProfile.partition, privateProfile.partition);
    await privateProfile.session.cookies.set({ url: fixture.origin('site'), name: 'scope', value: 'private' });
    await command(first, { action: 'search-provider', provider: 'bing' }); await command(first, { action: 'shield-mode', mode: 'strict' });
    await command(first, { action: 'shield-site', id: first.tabs.active!.id, enabled: false }); await command(first, { action: 'download-ask', enabled: true });
    assert.equal(second.state().provider, 'duckduckgo'); assert.equal(second.state().shield.mode, 'balanced'); assert.equal(second.state().downloadAsk, false);
    assert.equal(secondProfile.pipeline.exceptions.size, 0); assert.equal((await secondProfile.session.cookies.get({ name: 'scope' })).length, 0);
    assert.equal((await profile.session.cookies.get({ name: 'scope' }))[0]?.value, 'normal');
    pass('Ctrl+Shift+N from a website opens an independent private session; cookies, mode, exceptions, search and download choices stay scoped');

    stage = 'private storage and media';
    await command(first, { action: 'navigate', input: `${fixture.origin('site')}/media.html?t=private-media` });
    await first.tabs.active!.contents.executeJavaScript("window.documentToken = Math.random(); window.ticks = 0; document.querySelector('audio').addEventListener('timeupdate', () => window.ticks++); document.querySelector('audio').play(); localStorage.setItem('scope','private');", true);
    await wait(() => first.tabs.active!.contents.isCurrentlyAudible()); const privateToken = await evaluate<number>(first.tabs.active!.contents, 'window.documentToken');
    await evaluate(first.tabs.active!.contents, `(async () => {
      await new Promise((resolve,reject) => { const r = indexedDB.open('private-test',1); r.onupgradeneeded = () => r.result.createObjectStore('entries'); r.onsuccess = () => { r.result.close(); resolve(); }; r.onerror = reject; });
      const c = await caches.open('private-test'); await c.put('/stored', new Response('private'));
      await navigator.serviceWorker.register('/sw.js?t=private-storage'); await navigator.serviceWorker.ready;
    })()`);
    await command(second, { action: 'navigate', input: `${fixture.origin('site')}/media.html?t=private-second` });
    assert.equal(await evaluate(second.tabs.active!.contents, "localStorage.getItem('scope')"), null); assert.deepEqual(await evaluate(second.tabs.active!.contents, 'caches.keys()'), []);
    assert.deepEqual(await evaluate(second.tabs.active!.contents, 'indexedDB.databases().then(x=>x.map(d=>d.name))'), []);
    assert.equal(await evaluate(first.tabs.active!.contents, 'Notification.permission'), 'denied');
    const ticks = await evaluate<number>(first.tabs.active!.contents, 'window.ticks'); await delay(350); assert.ok(await evaluate<number>(first.tabs.active!.contents, 'window.ticks') > ticks);
    assert.equal(await evaluate(normal.tabs.active!.contents, 'window.documentToken'), normalToken); assert.equal(normal.tabs.active!.contents.isCurrentlyAudible(), true);
    pass('IndexedDB, Cache Storage and local storage stay scoped; permissions deny while normal/private audio advance on unchanged documents');

    stage = 'IPC and inspector';
    await assert.rejects(command(first, { action: 'close', id: normal.tabs.active!.id }));
    await assert.rejects(evaluate(first.ui.webContents, "window.horizon.command({action:'new-private-window', partition:'persist:horizon'})"));
    await assert.rejects(command(first, { action: 'history-clear' })); await assert.rejects(command(first, { action: 'shield-lists-check' }));
    await command(first, { action: 'shield-panel', open: true }); await command(first, { action: 'inspector-open', open: true });
    await evaluate(first.tabs.active!.contents, `fetch('${fixture.origin('site')}/allowed-fetch?t=private-inspector').then(()=>undefined)`);
    await wait(() => first.state().inspector.entries.length > 0); assert.equal(second.state().inspector.entries.length, 0); assert.equal(normal.state().inspector.entries.length, 0);
    before.forEach((value, i) => assert.deepEqual(fs.readFileSync(path.join(DATA, files[i]!)), value));
    pass('IPC remains owner-bound; private library/list updates are unavailable and diagnostics/choices leave normal application files unchanged');

    stage = 'private download';
    await command(first, { action: 'download-ask', enabled: false }); first.tabs.active!.contents.downloadURL(downloadUrl);
    await wait(() => first.state().downloads.at(-1)?.status === 'completed'); const saved = first.state().downloads.at(-1)!.path;
    assert.equal(downloadRequests, 1); assert.equal(fs.readFileSync(saved, 'utf8'), 'Private fixture saved by explicit download.');
    assert.equal(second.state().downloads.length, 0); assert.equal(normal.state().downloads.length, 0);
    pass('explicit private download reaches the server once and saves into the fixture folder with separate records');

    stage = 'Stay and cleanup';
    await first.tabs.active!.contents.executeJavaScript("window.onbeforeunload = () => ''; void 0;", true);
    dialog.showMessageBoxSync = () => 0; first.window.close(); await delay(250);
    assert.equal(first.window.isDestroyed(), false); assert.equal(await evaluate(first.tabs.active!.contents, 'window.documentToken'), privateToken);
    assert.equal(first.tabs.active!.contents.isCurrentlyAudible(), true); assert.equal((await privateProfile.session.cookies.get({ name: 'scope' }))[0]?.value, 'private');
    const closed = windows.privateClosed(first); dialog.showMessageBoxSync = () => 1;
    const clearCache = privateProfile.session.clearCache.bind(privateProfile.session);
    let protectedDuringCleanup = false;
    privateProfile.session.clearCache = async () => {
      // Exercise a real request during asynchronous cleanup, after renderers die.
      // Shield must remain attached until storage/service-worker clearing finishes.
      await assert.rejects(privateProfile.session.fetch(`${fixture.origin('ads')}/cleanup-ad.js?t=private-cleanup`));
      assert.equal(fixture.seen('private-cleanup', 'ads').length, 0);
      protectedDuringCleanup = true; await clearCache();
    };
    const owned = first.tabs.all.map((tab) => tab.contents); const privateUi = first.ui.webContents; first.window.close(); await closed;
    privateProfile.session.clearCache = clearCache; assert.equal(protectedDuringCleanup, true);
    assert.ok(owned.every((contents) => contents.isDestroyed())); assert.equal(privateUi.isDestroyed(), true); assert.equal(first.state().inspector.entries.length, 0);
    assert.equal((await privateProfile.session.cookies.get({})).length, 0); assert.equal(privateProfile.pipeline.exceptions.size, 0);
    assert.equal(PolicyPipeline.forSession(privateProfile.session), undefined); assert.equal(privateProfile.session.listenerCount('will-download'), 0);
    assert.equal(fs.existsSync(saved), true); assert.equal(second.window.isDestroyed(), false);
    pass('Stay retains playing private contents/data; Leave destroys contents before cleanup, removes BUG-031 handlers/exceptions and keeps saved downloads');

    stage = 'retired storage probe';
    // Test-only read of the retired session: production never reuses its partition.
    const probe = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: privateProfile.session } });
    try {
      await probe.webContents.loadURL(`${fixture.origin('site')}/media.html?t=cleared-probe`);
      assert.equal(await evaluate(probe.webContents, "localStorage.getItem('scope')"), null);
      assert.deepEqual(await evaluate(probe.webContents, 'indexedDB.databases().then(x=>x.map(d=>d.name))'), []); assert.deepEqual(await evaluate(probe.webContents, 'caches.keys()'), []);
      assert.equal(await evaluate(probe.webContents, 'navigator.serviceWorker.getRegistrations().then(x=>x.length)'), 0);
    } finally { probe.webContents.close(); }
    pass('retired local storage, IndexedDB, Cache Storage and service workers are actually cleared');

    stage = 'normal reopen';
    normal.window.close(); await wait(() => normal.window.isDestroyed()); assert.equal(second.window.isDestroyed(), false);
    normal = await windows.revealNormal(); assert.equal(normal.state().profile, 'normal'); assert.ok(normal.state().tabs.every((tab) => tab.deferred));
    assert.equal(normal.state().provider, 'bing'); assert.equal((await profile.session.cookies.get({ name: 'scope' }))[0]?.value, 'normal');
    const secondDone = windows.privateClosed(second); second.window.close(); await secondDone; await windows.settleClosures(); assert.equal(cleanupErrors, 0);
    pass('normal close leaves private browsing alive; a normal launch reopens only dormant normal tabs and private cleanup stays independent');

    stage = 'latest lists and repeated destruction';
    profile.pipeline.replaceEngines({ shield: balanced, status: { ...status, lists: [{ title: 'Fixture newer', version: '2' }] } }, strictSet);
    for (let cycle = 0; cycle < 6; cycle++) {
      const fresh = await windows.openPrivate(); const p = fresh.tabs.active!.profile;
      assert.equal(fresh.state().shield.lists[0]?.version, '2'); assert.equal(fresh.state().shield.mode, 'balanced');
      const done = windows.privateClosed(fresh); fresh.window.destroy(); await done;
      assert.equal(p.session.listenerCount('will-download'), 0); assert.equal(PolicyPipeline.forSession(p.session), undefined);
    }
    assert.equal(windows.privateWindows.length, 0); assert.equal(profile.session.listenerCount('will-download'), 1);
    pass('new private windows get the current validated list set; six force-destroy cycles retire private handlers while normal stays protected');

    stage = 'minimum size and capture';
    const preview = await windows.openPrivate(); preview.window.setContentSize(640, 400);
    await delay(200);
    console.log('Private minimum bounds', preview.window.getContentBounds(), await evaluate(preview.ui.webContents, '({width:innerWidth,height:innerHeight,scale:devicePixelRatio})'));
    // Windows at 200% can round requested 640×400 content to 641×401 DIP.
    await wait(async () => evaluate(preview.ui.webContents, 'innerWidth >= 640 && innerWidth <= 642 && innerHeight >= 400 && innerHeight <= 402'));
    assert.equal(await evaluate(preview.ui.webContents, "(() => { const r = document.getElementById('new-private-window').getBoundingClientRect(); return r.right <= innerWidth && r.bottom <= 132 && !document.getElementById('private-indicator').hidden; })()"), true);
    assert.ok(await captureArtifact(preview.ui.webContents, path.join(ROOT, 'test-results/private-preview.png')));
    const previewDone = windows.privateClosed(preview); preview.window.close(); await previewDone;
    pass('private identity and keyboard launch control fit 640×400; trusted new-tab UI capture recorded');
  } finally {
    dialog.showMessageBoxSync = originalDialog; for (const shell of windows.privateWindows) shell.window.destroy(); if (!normal.window.isDestroyed()) normal.window.destroy();
    await windows.settleClosures(); server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve())); await fixture.stop();
  }
}
void run().then(() => {
  clearTimeout(timeout); fs.writeFileSync(path.join(ROOT, 'test-results/private-results.json'), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Private summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(stage, error); app.exit(1); });
