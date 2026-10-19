/** Phase 2c: bookmarks and history in real Electron windows with server-observed requests. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net, { type AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { app, type WebContents } from 'electron';
import { BOOKMARKS_FILE, BookmarkStore } from '../../src/main/bookmarks';
import { BrowserShell, type Library } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { HISTORY_FILE, HistoryStore } from '../../src/main/history';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile, type BrowsingProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab, type Tab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserCommand, BrowserState, ShieldStatus } from '../../src/shared/browser';
import { captureArtifact } from '../capture';
import { FIXTURE_FILTERS, FixtureServer } from '../fixtures/server';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-library-'));
app.setPath('userData', path.join(temporary, 'profile'));
const STORE = path.join(temporary, 'app-data');
app.on('window-all-closed', () => undefined);
const results: string[] = [];
let stage = 'startup';
let uncaught = false;
process.on('uncaughtException', (error) => { uncaught = true; console.error(error); app.exit(1); });
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 10000;
  while (Date.now() < end) { if (await predicate()) return; await delay(50); }
  throw new Error(`Timed out: ${stage}`);
}
async function evaluate<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }
function pass(name: string): void { results.push(name); console.log(`PASS [library] ${name}`); stage = `after ${name}`; }

const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);
const status: ShieldStatus = { state: 'active', lists: [{ title: 'Fixture', version: 'test' }], detail: '' };
const HOSTILE = '<img src=x onerror="window.pwned=1">Hostile ‮title';

function open(partition: string): { shell: BrowserShell; library: Library; profile: BrowsingProfile } {
  const library = { bookmarks: BookmarkStore.open(STORE), history: HistoryStore.open(STORE) };
  const profile = createNormalProfile(shield, `persist:${partition}`);
  return { shell: new BrowserShell(ROOT, profile, status, undefined, undefined, library), library, profile };
}

async function close(shell: BrowserShell): Promise<void> {
  const owned = [shell.ui.webContents, ...shell.tabs.all.map((tab) => tab.contents)];
  shell.window.destroy();
  await wait(() => owned.every((contents) => contents.isDestroyed()));
}

async function run(): Promise<void> {
  await app.whenReady();
  installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start();
  const shells: BrowserShell[] = [];
  let privateProfile: BrowsingProfile | undefined;
  const ui = (shell: BrowserShell): WebContents => shell.ui.webContents;
  const command = (shell: BrowserShell, payload: BrowserCommand): Promise<BrowserState> => evaluate(ui(shell), `window.horizon.command(${JSON.stringify(payload)})`);
  const click = (shell: BrowserShell, selector: string): Promise<unknown> => evaluate(ui(shell), `document.querySelector(${JSON.stringify(selector)}).click()`);
  const text = (shell: BrowserShell, selector: string): Promise<string> => evaluate(ui(shell), `document.querySelector(${JSON.stringify(selector)})?.textContent ?? ''`);
  const visit = async (shell: BrowserShell, url: string): Promise<Tab> => {
    stage = `visit ${url}`;
    const tab = shell.tabs.active!;
    await shell.tabs.navigate(tab, url);
    await wait(() => !tab.contents.isLoading()); await delay(300);
    return tab;
  };
  const documents = (token: string, file: string): number => fixture.seen(token).filter((request) => request.path === `/${file}`).length;
  try {
    const a = open('library-a'); shells.push(a.shell);
    await a.shell.open();
    const basic = `${fixture.origin('site')}/basic.html?t=h1`;
    const annoyance = `${fixture.origin('cdn')}/annoyance.html?t=h2`;
    await visit(a.shell, basic);
    await visit(a.shell, annoyance);
    // A real connection failure: a loopback port that was just free, on a port Chromium permits.
    const closed = await new Promise<number>((resolve) => { const probe = net.createServer().listen(0, '127.0.0.1', () => { const { port } = probe.address() as AddressInfo; probe.close(() => resolve(port)); }); });
    await a.shell.tabs.navigate(a.shell.tabs.active!, `http://127.0.0.1:${closed}/`).catch(() => undefined);
    await delay(500);
    await a.shell.tabs.navigate(a.shell.tabs.active!, annoyance);
    await wait(() => !a.shell.tabs.active!.contents.isLoading());
    const visits = a.library.history.search('', 50);
    // about:blank, the iframe inside basic.html and the failed load are not visits; the
    // reload of the same URL in the same tab updates its entry.
    assert.deepEqual(visits.map((entry) => `${entry.url}|${entry.title}`), [`${annoyance}|annoyance fixture`, `${basic}|basic`]);
    pass('history records committed top-level web navigations only, with page titles');

    stage = 'bookmark a playing page';
    const tab = a.shell.tabs.active!;
    await tab.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => tab.contents.isCurrentlyAudible());
    await tab.contents.executeJavaScript(`document.title = ${JSON.stringify(HOSTILE)}`);
    await wait(() => a.library.history.search('Hostile', 1).length === 1);
    const marker = await evaluate<number>(tab.contents, 'window.pageMarker');
    const elapsed = await evaluate<number>(tab.contents, "document.querySelector('audio').currentTime");
    await wait(async () => !(await evaluate<boolean>(ui(a.shell), "document.getElementById('bookmark').disabled")));
    await click(a.shell, '#bookmark');
    await wait(() => a.shell.state().library.bookmarked);
    await wait(async () => (await text(a.shell, '#bookmark')) === '★');
    const saved = JSON.parse(fs.readFileSync(path.join(STORE, BOOKMARKS_FILE), 'utf8')) as { bookmarks: { url: string; title: string }[] };
    assert.deepEqual(saved.bookmarks.map((item) => item.url), [annoyance]);
    assert.equal(saved.bookmarks[0]!.title, '<img src=x onerror="window.pwned=1">Hostile title');
    await click(a.shell, '#bookmarks');
    await wait(async () => (await text(a.shell, '#bookmark-list [data-field="name"]')).includes('Hostile'));
    assert.equal(await text(a.shell, '#bookmark-list [data-field="name"]'), '<img src=x onerror="window.pwned=1">Hostile title');
    assert.equal(await evaluate<number>(ui(a.shell), "document.querySelectorAll('#bookmarks-panel img').length"), 0);
    assert.equal(await evaluate<unknown>(ui(a.shell), 'window.pwned'), undefined);
    assert.match(await text(a.shell, '#bookmarks-note'), /Saved for this profile\./);
    await captureArtifact(ui(a.shell), path.join(ROOT, 'test-results/library-bookmarks.png'));
    await command(a.shell, { action: 'bookmarks-panel', open: false });
    assert.equal(await evaluate<number>(tab.contents, 'window.pageMarker'), marker);
    assert.ok(await evaluate<number>(tab.contents, "document.querySelector('audio').currentTime") > elapsed);
    assert.equal(documents('h2', 'annoyance.html'), 2);
    pass('bookmarking a playing page and opening the panel keep playback; hostile titles stay text');

    stage = 'history panel';
    await command(a.shell, { action: 'new-tab' });
    await click(a.shell, '#history');
    await wait(() => a.shell.state().historyPanelOpen);
    await evaluate(ui(a.shell), "(() => { const s = document.getElementById('history-search'); s.value = 'basic'; s.dispatchEvent(new Event('input')); })()");
    await wait(async () => (await evaluate<number>(ui(a.shell), "document.querySelectorAll('#history-list article').length")) === 1);
    assert.equal(await text(a.shell, '#history-list [data-field="url"]'), basic);
    await click(a.shell, '#history-list [data-action="history-open"]');
    await wait(() => documents('h1', 'basic.html') === 2 && !a.shell.tabs.active!.contents.isLoading());
    assert.equal(a.shell.tabs.active!.contents.getURL(), basic);
    assert.equal(fixture.seen('h1', 'ads').length, 0);
    assert.equal(a.shell.state().historyPanelOpen, false);
    pass('opening a history entry uses the address-bar path with Shield protection');

    stage = 'remove and clear';
    await click(a.shell, '#history');
    await evaluate(ui(a.shell), "(() => { const s = document.getElementById('history-search'); s.value = ''; s.dispatchEvent(new Event('input')); })()");
    // basic.html now has two visits (two tabs) plus the annoyance page.
    const annoyanceRow = "[...document.querySelectorAll('#history-list article')].find((row) => row.textContent.includes('annoyance.html'))";
    await wait(async () => await evaluate<boolean>(ui(a.shell), `!!${annoyanceRow}`));
    assert.equal(a.library.history.size, 3);
    await evaluate(ui(a.shell), `${annoyanceRow}.querySelector('[data-action="history-remove"]').click()`);
    await wait(() => a.library.history.size === 2);
    assert.doesNotMatch(fs.readFileSync(path.join(STORE, HISTORY_FILE), 'utf8'), /annoyance/);
    await click(a.shell, '#history-clear');
    assert.equal(await evaluate<boolean>(ui(a.shell), "document.getElementById('history-confirm').hidden"), false);
    assert.equal(a.library.history.size, 2); // the first click only asks for confirmation
    await click(a.shell, '#history-clear-confirm');
    await wait(() => a.library.history.size === 0);
    assert.equal(fs.existsSync(path.join(STORE, HISTORY_FILE)), false);
    assert.match(await text(a.shell, '#history-summary'), /No history saved\./);
    await command(a.shell, { action: 'history-panel', open: false });
    pass('removing an entry and a confirmed Clear history delete it from disk');
    await close(a.shell);

    stage = 'restart';
    const b = open('library-b'); shells.push(b.shell);
    await b.shell.open();
    assert.deepEqual(b.library.bookmarks.list().map((item) => item.url), [annoyance]);
    assert.equal(b.library.history.size, 0);
    await visit(b.shell, annoyance);
    await wait(async () => (await text(b.shell, '#bookmark')) === '★');
    assert.equal(b.shell.state().library.bookmarked, true);

    stage = 'bookmark opens in a new tab';
    const current = b.shell.tabs.active!;
    await current.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => current.contents.isCurrentlyAudible());
    const keptMarker = await evaluate<number>(current.contents, 'window.pageMarker');
    const keptTime = await evaluate<number>(current.contents, "document.querySelector('audio').currentTime");
    const loads = documents('h2', 'annoyance.html'); const count = b.shell.tabs.all.length;
    await click(b.shell, '#bookmarks');
    await wait(() => b.shell.state().bookmarksPanelOpen);
    await click(b.shell, '#bookmark-list [data-action="bookmark-open"]');
    await wait(() => documents('h2', 'annoyance.html') === loads + 1 && !b.shell.tabs.active!.contents.isLoading());
    await delay(300);
    const opened = b.shell.tabs.active!;
    assert.equal(b.shell.tabs.all.length, count + 1, 'a bookmark opens in an added tab');
    assert.notEqual(opened.id, current.id); assert.equal(opened.contents.getURL(), annoyance);
    assert.equal(b.shell.state().bookmarksPanelOpen, false);
    assert.equal(current.contents.getURL(), annoyance);
    assert.equal(await evaluate<number>(current.contents, 'window.pageMarker'), keptMarker, 'the current page is never reloaded');
    assert.ok(await evaluate<number>(current.contents, "document.querySelector('audio').currentTime") > keptTime);
    assert.equal(current.contents.isCurrentlyAudible(), true);
    pass('opening a bookmark adds a new active tab and leaves the current playing page untouched');

    await command(b.shell, { action: 'new-tab' });
    const blank = b.shell.tabs.active!; const total = b.shell.tabs.all.length;
    await command(b.shell, { action: 'bookmarks-panel', open: true });
    await click(b.shell, '#bookmark-list [data-action="bookmark-open"]');
    await wait(() => documents('h2', 'annoyance.html') === loads + 2 && !blank.contents.isLoading());
    assert.equal(b.shell.tabs.all.length, total, 'no empty tab is left behind');
    assert.equal(b.shell.tabs.active, blank); assert.equal(blank.contents.getURL(), annoyance);
    assert.equal(current.contents.isCurrentlyAudible(), true);
    pass('a bookmark opened from an untouched new tab loads there instead of leaving an empty tab');
    await click(b.shell, '#bookmarks');
    await click(b.shell, '#bookmark-list [data-action="bookmark-remove"]');
    await wait(() => b.library.bookmarks.size === 0 && !b.shell.state().library.bookmarked);
    assert.deepEqual((JSON.parse(fs.readFileSync(path.join(STORE, BOOKMARKS_FILE), 'utf8')) as { bookmarks: unknown[] }).bookmarks, []);
    await command(b.shell, { action: 'bookmarks-panel', open: false });
    pass('bookmarks survive a restart, mark their page and can be removed');
    await close(b.shell);

    stage = 'damaged file';
    fs.writeFileSync(path.join(STORE, BOOKMARKS_FILE), '{"schema":1,"bookmarks":');
    const c = open('library-c'); shells.push(c.shell);
    await c.shell.open();
    await wait(async () => (await text(c.shell, '#library-notice')).includes('Bookmarks could not be read'));
    assert.equal(await evaluate<boolean>(ui(c.shell), "document.getElementById('library-notice').hidden"), false);
    pass('a damaged bookmarks file is explained on the new-tab page and set aside');

    stage = 'private';
    privateProfile = createPrivateProfile(shield);
    const refused = privateProfile;
    assert.throws(() => new BrowserShell(ROOT, refused, status, undefined, undefined, c.library), /Private profiles never use saved bookmarks or history/);
    const privateShell = new BrowserShell(ROOT, privateProfile, status); shells.push(privateShell);
    await privateShell.open();
    const snapshot = (): string[] => fs.readdirSync(STORE).sort().map((name) => `${name}:${fs.readFileSync(path.join(STORE, name)).toString('base64')}`);
    const before = snapshot();
    await visit(privateShell, `${fixture.origin('site')}/basic.html?t=p1`);
    assert.equal(await evaluate<boolean>(ui(privateShell), "document.getElementById('bookmark').hidden"), true);
    assert.equal(await evaluate<boolean>(ui(privateShell), "document.getElementById('history').hidden"), true);
    await assert.rejects(command(privateShell, { action: 'bookmark-toggle', id: privateShell.tabs.active!.id }));
    c.library.history.flush();
    await delay(1200);
    assert.deepEqual(snapshot(), before);
    assert.equal(c.library.history.search('p1', 5).length, 0);
    pass('private windows have no bookmarks or history and never touch the files');
  } finally {
    for (const shell of shells) if (!shell.window.isDestroyed()) await close(shell);
    if (privateProfile) await disposePrivateProfile(privateProfile);
    await fixture.stop();
  }
}

const timer = setTimeout(() => { console.error(`Library suite timeout: ${stage}`); app.exit(1); }, 120000);
void run().then(() => {
  clearTimeout(timer); if (uncaught) { app.exit(1); return; }
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/library-results.json'), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Library summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(`Failure during ${stage}:`, error); app.exit(1); });
