/** Companion ASAR fixture, never the production entry point or an app IPC capability. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { app, dialog, type WebContents } from 'electron';
import { BookmarkImporter } from '../../src/main/bookmark-import';
import { BookmarkStore } from '../../src/main/bookmarks';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyThirdPartyCookiePolicy } from '../../src/main/cookie-policy';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { parseOffThread } from '../../src/main/shield/parse-off-thread';
import { initializeShield } from '../../src/main/shield/startup';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { CookieServer } from '../fixtures/cookie-server';
import { FixtureServer } from '../fixtures/server';
import { disableNativeOcclusionForTests } from '../harness';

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
  const initialized = await initializeShield(ROOT, () => false);
  assert.ok(initialized);
  assert.equal(initialized.status.state, 'active');
  pass('bundled hash-verified Balanced and Strict initialize without downloads');
  stage = 'ASAR filter worker';
  const parsed = await parseOffThread([['||ads.localhost^']], 10000);
  assert.equal(parsed.length, 1); assert.ok(parsed[0]!.length > 0);
  pass('production filter parser worker executes inside the package');
  installCosmeticIpc(isWebsiteTab);
  const profile = createNormalProfile(initialized.shield, 'persist:packaged-native', app.getPath('userData'));
  profile.pipeline.configureModes(initialized.status, initialized.strict);
  const shell = new BrowserShell(ROOT, profile, initialized.status);
  const fixture = new FixtureServer(); await fixture.start();
  const cookies = new CookieServer(); await cookies.start();
  const server = http.createServer((_request, response) => {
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
    await tab.contents.executeJavaScript('document.querySelector("audio").play()', true);
    const media = await js<{ marker: number; time: number }>(tab.contents, '({marker: window.pageMarker, time: document.querySelector("audio").currentTime})');
    await parseOffThread([['||ads.localhost^']]);
    profile.pipeline.setMode('balanced');
    const background = shell.tabs.createTab(profile);
    await delay(350);
    const playing = await js<{ marker: number; time: number; paused: boolean }>(tab.contents, '({marker: window.pageMarker, time: document.querySelector("audio").currentTime, paused: document.querySelector("audio").paused})');
    assert.equal(playing.marker, media.marker); assert.equal(playing.paused, false); assert.ok(playing.time > media.time);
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
    stage = 'packaged download';
    const address = server.address(); assert.ok(address && typeof address !== 'string');
    tab.contents.downloadURL(`http://127.0.0.1:${address.port}/file`);
    await wait(() => profile.downloads.list(shell.window.id).some((entry) => entry.status === 'completed'));
    const entry = profile.downloads.list(shell.window.id)[0]!;
    assert.equal(path.dirname(entry.path), path.join(DATA, 'downloads', 'VOID HORIZON'));
    assert.match(fs.readFileSync(`${entry.path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
    assert.equal(fs.readFileSync(entry.path, 'utf8'), 'VOID HORIZON packaged download fixture');
    pass('packaged Chromium download keeps NTFS ZoneId=3 in a disposable destination');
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
    await js(privateTab.contents, 'localStorage.setItem("packaged", "fixture")');
    assert.equal(privateProfile.session.isPersistent(), false);
    const privateContents = privateTab.contents; const privateUi = privateShell.ui.webContents;
    privateShell.window.close();
    await wait(() => privateShell.window.isDestroyed() && privateContents.isDestroyed() && privateUi.isDestroyed());
    await disposePrivateProfile(privateProfile);
    assert.deepEqual(await privateProfile.session.cookies.get({}), []);
    pass('packaged private session honors cookie blocking and clears cookies on disposal');
    shell.window.close(); await wait(() => shell.window.isDestroyed());
  } finally { await fixture.stop(); await cookies.stop(); server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve())); }
  fs.writeFileSync(path.join(DATA, 'native-results.json'), JSON.stringify({ results, passed: results.length, defaultProfile, versions: process.versions }, null, 2));
}
const timer = setTimeout(() => { console.error(`Packaged native timeout: ${stage}`); app.exit(1); }, 90000);
void run().then(() => { clearTimeout(timer); app.exit(0); }).catch((error: unknown) => { console.error(`Packaged failure: ${stage}`, error); app.exit(1); });
