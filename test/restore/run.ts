/** Lazy restore in real protected windows. All profiles and files are disposable fixtures. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, dialog, screen, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { BrowserWindows } from '../../src/main/browser-windows';
import { CASCADE, defaultBounds, WINDOW_FILE, WindowPlacementStore, type Rect } from '../../src/main/window-placement';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { SESSION_FILE, SessionStore } from '../../src/main/session-restore';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { HorizonShield } from '../../src/main/shield/shield';
import { isFreshTab, isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { ShieldStatus } from '../../src/shared/browser';
import { captureArtifact } from '../capture';
import { FIXTURE_FILTERS, FixtureServer } from '../fixtures/server';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-restore-'));
const STORE = path.join(temporary, 'data'); fs.mkdirSync(STORE);
app.setPath('userData', path.join(temporary, 'profile'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
process.on('uncaughtException', (error) => { console.error(error); app.exit(1); });
const results: string[] = []; let stage = 'startup';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 10000;
  while (Date.now() < end) { if (await predicate()) return; await delay(50); }
  throw new Error(`Timed out: ${stage}`);
}
async function evaluate<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }
function pass(name: string): void { results.push(name); console.log(`PASS [restore] ${name}`); }
const status: ShieldStatus = { state: 'active', lists: [{ title: 'Fixture', version: 'test' }], detail: '' };
const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);

async function destroyed(shell: BrowserShell, normal = false): Promise<void> {
  const owned = [shell.ui.webContents, ...shell.tabs.all.map((tab) => tab.contents)];
  if (normal) shell.window.close(); else shell.window.destroy();
  await wait(() => shell.window.isDestroyed() && owned.every((contents) => contents.isDestroyed()));
}

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start();
  const shells: BrowserShell[] = [];
  let serial = 0;
  const open = (directory = STORE): { shell: BrowserShell; store: SessionStore } => {
    const store = SessionStore.open(directory);
    const profile = createNormalProfile(shield, `persist:restore-${++serial}`);
    const shell = new BrowserShell(ROOT, profile, status, undefined, undefined, undefined, store);
    shells.push(shell); return { shell, store };
  };
  const file = path.join(STORE, SESSION_FILE);
  const basic = `${fixture.origin('site')}/basic.html?t=restored-basic`;
  const background = `${fixture.origin('cdn')}/annoyance.html?t=restored-background`;
  const media = `${fixture.origin('site')}/media.html?t=restored-media`;
  try {
    stage = 'save actual tabs';
    const a = open(); await a.shell.open();
    await a.shell.tabs.navigate(a.shell.tabs.active!, basic);
    a.shell.tabs.createTab(a.shell.tabs.all[0]!.profile);
    await a.shell.tabs.navigate(a.shell.tabs.active!, background);
    a.shell.tabs.createTab(a.shell.tabs.all[0]!.profile);
    await a.shell.tabs.navigate(a.shell.tabs.active!, media);
    a.shell.tabs.createTab(a.shell.tabs.all[0]!.profile);
    a.shell.tabs.activate(a.shell.tabs.all[0]!.id);
    a.store.flush(); const before = fs.readFileSync(file, 'utf8');
    assert.equal(a.store.snapshot.activeIndex, 0); assert.equal(a.store.snapshot.tabs.length, 4);
    await destroyed(a.shell, true);
    assert.equal(fs.readFileSync(file, 'utf8'), before);
    pass('normal window close saves tab order, titles, blank tabs and active index before destruction');

    stage = 'lazy restart';
    const b = open(); await b.shell.open();
    await delay(350);
    assert.equal(b.shell.tabs.active!.restorePending, true);
    assert.equal(b.shell.tabs.active!.contents.getURL(), '');
    // BUG-044: the saved blank tab returns as an ordinary new tab, not a dormant "Saved" one.
    assert.equal(b.shell.state().tabs[3]!.deferred, false); assert.equal(isFreshTab(b.shell.tabs.all[3]!), true);
    assert.equal(fixture.seen('restored-basic').filter((request) => request.path === '/basic.html').length, 1);
    assert.equal(b.shell.state().tabs.every((tab) => !tab.audible && !tab.loading), true);
    assert.equal(await evaluate<boolean>(b.shell.ui.webContents, "document.getElementById('open-saved').hidden"), false);
    await captureArtifact(b.shell.ui.webContents, path.join(ROOT, 'test-results/restore-ready.png'));
    await evaluate(b.shell.ui.webContents, "document.getElementById('open-saved').click()");
    await wait(() => !b.shell.tabs.active!.contents.isLoading() && b.shell.tabs.active!.contents.getURL() === basic);
    const pending = b.shell.tabs.all[1]!;
    assert.equal(pending.contents.getURL(), ''); assert.equal(pending.restorePending, true);
    assert.equal(isFreshTab(pending), false);
    assert.equal(b.shell.state().tabs[1]!.url, background);
    assert.equal(fixture.seen('restored-background').filter((request) => request.path === '/annoyance.html').length, 1);
    assert.equal(fixture.seen('restored-media').filter((request) => request.path === '/media.html').length, 1);
    assert.equal(fixture.seen('restored-basic').some((request) => request.host === 'ads.localhost' || request.host === 'tracker.localhost'), false);
    await wait(async () => await evaluate<string>(b.shell.tabs.active!.contents, "getComputedStyle(document.getElementById('ad-banner')).display") === 'none');
    pass('restart requests no saved websites; Open saved tab loads only the selected tab with first-request Shield and cosmetics');

    stage = 'selection and media policy';
    await b.shell.command({ action: 'activate', id: pending.id });
    await wait(() => pending.contents.getURL() === background && !pending.contents.isLoading());
    assert.equal(fixture.seen('restored-background').filter((request) => request.path === '/annoyance.html').length, 2);
    const mediaTab = b.shell.tabs.all[2]!;
    await b.shell.command({ action: 'activate', id: mediaTab.id });
    await wait(() => mediaTab.contents.getURL() === media && !mediaTab.contents.isLoading());
    // executeJavaScript without userGesture: restored audio/video must reject script playback.
    const attempts = await evaluate<string[]>(mediaTab.contents, "(async () => { const a = document.getElementById('a'); const v = document.createElement('video'); v.src = a.src; document.body.append(v); const muted = document.createElement('video'); muted.src = a.src; muted.muted = true; document.body.append(muted); const out = []; for (const m of [a, v, muted]) { try { await m.play(); out.push('played'); m.pause(); } catch(e) { out.push(e.name); } } return out; })()");
    // BUG-017: native policy permits muted video. It is allowed only after explicitly
    // opening this tab; the restart itself was proven to make no website requests.
    assert.deepEqual(attempts, ['NotAllowedError', 'NotAllowedError', 'played']);
    await evaluate(mediaTab.contents, "document.body.insertAdjacentHTML('beforeend', '<button id=play style=\"position:absolute;left:10px;top:10px;width:100px;height:40px\">Play</button>'); window.playClicks = 0; document.getElementById('play').onclick = () => { window.playClicks++; document.getElementById('a').play().catch(e => window.playError = e.name); }; undefined;");
    await delay(200); b.shell.window.focus(); mediaTab.contents.focus();
    mediaTab.contents.sendInputEvent({ type: 'mouseDown', x: 30, y: 25, button: 'left', clickCount: 1 });
    mediaTab.contents.sendInputEvent({ type: 'mouseUp', x: 30, y: 25, button: 'left', clickCount: 1 });
    try {
      await wait(async () => await evaluate<boolean>(mediaTab.contents, "!document.getElementById('a').paused && document.getElementById('a').currentTime > 0.1"));
    } catch (error: unknown) {
      console.error('Media click diagnostics', await evaluate(mediaTab.contents, "({ clicks: window.playClicks, error: window.playError, activation: navigator.userActivation.hasBeenActive, paused: document.getElementById('a').paused, visibility: document.visibilityState, hit: document.elementFromPoint(30,25)?.id })"));
      throw error;
    }
    const time = await evaluate<number>(mediaTab.contents, "document.getElementById('a').currentTime");
    await b.shell.command({ action: 'activate', id: b.shell.tabs.all[0]!.id });
    await delay(350);
    assert.ok(await evaluate<number>(mediaTab.contents, "document.getElementById('a').currentTime") > time);
    pass('explicitly opened tabs require activation for audible media; muted playback follows runtime policy; started audio continues in background');

    stage = 'tab close and successor';
    await b.shell.command({ action: 'close', id: pending.id });
    b.store.flush(); assert.equal(b.store.snapshot.tabs.length, 3);
    await b.shell.command({ action: 'close', id: b.shell.tabs.active!.id });
    // Closing a neighbor isn't consent to open a saved tab. The successor is the restored blank tab (BUG-044).
    assert.equal(isFreshTab(b.shell.tabs.active!) || b.shell.tabs.active!.restorePending, true);
    assert.equal(b.shell.tabs.active!.contents.getURL(), '');
    await destroyed(b.shell, true);
    pass('closing a tab updates the saved snapshot and keeps its dormant successor unrequested');

    stage = 'explicit target';
    const c = open(); await c.shell.open(`${fixture.origin('site')}/nav.html?t=explicit-target`);
    await wait(() => !c.shell.tabs.active!.contents.isLoading());
    assert.equal(c.shell.tabs.all.at(-1)!.contents.getURL().includes('explicit-target'), true);
    assert.equal(c.shell.tabs.all[0]!.restorePending, true); assert.equal(isFreshTab(c.shell.tabs.all[1]!), true);
    assert.equal(fixture.seen('restored-media').filter((request) => request.path === '/media.html').length, 2);
    await destroyed(c.shell, true);
    pass('an explicit launch target opens beside dormant restored tabs; shutdown never wakes them');

    stage = 'damaged session';
    const damaged = path.join(temporary, 'damaged'); fs.mkdirSync(damaged);
    fs.writeFileSync(path.join(damaged, SESSION_FILE), 'corrupt');
    const d = open(damaged); await d.shell.open();
    assert.equal(d.shell.tabs.all.length, 1);
    assert.match(d.shell.state().message, /Starting with one new tab/);
    await wait(async () => (await evaluate<string>(d.shell.ui.webContents, "document.getElementById('restore-notice').textContent")).includes('could not be restored'));
    assert.equal(fs.readdirSync(damaged).some((name) => name.startsWith('session.unreadable-')), true);
    await captureArtifact(d.shell.ui.webContents, path.join(ROOT, 'test-results/restore-notice.png'));
    await destroyed(d.shell);
    pass('a damaged session starts with one new tab, preserves evidence and displays recovery notice');

    stage = 'asynchronous save failure notice';
    const failure = path.join(temporary, 'write-failure'); fs.mkdirSync(failure);
    const f = open(failure); await f.shell.open(); f.store.flush();
    fs.unlinkSync(path.join(failure, SESSION_FILE)); fs.mkdirSync(path.join(failure, SESSION_FILE));
    await f.shell.tabs.navigate(f.shell.tabs.active!, `${fixture.origin('site')}/nav.html?t=save-failure`);
    await wait(async () => (await evaluate<string>(f.shell.ui.webContents, "document.getElementById('message').textContent")).includes('Tabs could not be saved'));
    assert.equal(f.shell.state().restore.saved, false);
    await destroyed(f.shell);
    pass('a coalesced save failure reaches the trusted UI without needing another browser action');

    stage = 'rearranged order is saved';
    const moved = path.join(temporary, 'rearranged'); fs.mkdirSync(moved);
    const seededTabs = ['one', 'two', 'three'].map((name) => ({ url: `${fixture.origin('site')}/basic.html?t=rearrange-${name}`, title: `Saved ${name}` }));
    const seed = SessionStore.open(moved); seed.update(seededTabs, 2); seed.flush();
    const r = open(moved); await r.shell.open();
    const [one, two, three] = r.shell.tabs.all;
    assert.equal(r.shell.tabs.active, three);
    await r.shell.command({ action: 'move-tab', id: three!.id, index: 0 });
    await r.shell.command({ action: 'move-tab', id: one!.id, index: 2 });
    assert.deepEqual(r.shell.tabs.all, [three, two, one]);
    r.store.flush();
    assert.deepEqual(r.store.snapshot.tabs.map((tab) => tab.title), ['Saved three', 'Saved two', 'Saved one']);
    assert.equal(r.store.snapshot.activeIndex, 0);
    await destroyed(r.shell, true);
    const s = open(moved); await s.shell.open(); await delay(350);
    assert.deepEqual(s.shell.state().tabs.map((tab) => tab.title), ['Saved three', 'Saved two', 'Saved one']);
    assert.equal(s.shell.tabs.active, s.shell.tabs.all[0]);
    assert.equal(s.shell.tabs.all.every((tab) => tab.restorePending), true);
    for (const name of ['one', 'two', 'three']) assert.equal(fixture.seen(`rearrange-${name}`).length, 0, name);
    await destroyed(s.shell, true);
    pass('a rearranged window saves its new order and selected tab; restart restores both without requesting saved websites');

    stage = 'window placement (BUG-146)';
    const placed = path.join(temporary, 'placement'); fs.mkdirSync(placed);
    const placementFile = path.join(placed, WINDOW_FILE);
    const area = screen.getPrimaryDisplay().workArea;
    const manager = (): BrowserWindows => new BrowserWindows(ROOT, createNormalProfile(shield, `persist:restore-${++serial}`), status, { placement: WindowPlacementStore.open(placed) });
    const near = (actual: Rect, expected: Rect): void => {
      for (const key of ['x', 'y', 'width', 'height'] as const) assert.ok(Math.abs(actual[key] - expected[key]) <= 2, `${key}: ${JSON.stringify(actual)} vs ${JSON.stringify(expected)}`);
    };
    const savedPlacement = (): { bounds: Rect; maximized: boolean } => JSON.parse(fs.readFileSync(placementFile, 'utf8')) as { bounds: Rect; maximized: boolean };
    let windows = manager(); let normal = await windows.revealNormal(); shells.push(normal);
    near(normal.window.getBounds(), defaultBounds(area)); assert.equal(normal.window.isMaximized(), false);
    // On a work area at least 800 tall (the owner's is 852) the page area clears YouTube's 632 px Shorts minimum.
    if (area.height >= 800) assert.ok(normal.window.getContentBounds().height - 132 >= 632, `page height ${normal.window.getContentBounds().height - 132}`);
    const chosen = { x: area.x + 40, y: area.y + 30, width: 900, height: 600 };
    normal.window.setBounds(chosen); await delay(200);
    await destroyed(normal, true);
    near(savedPlacement().bounds, chosen); assert.equal(savedPlacement().maximized, false);
    windows = manager(); normal = await windows.revealNormal(); shells.push(normal);
    near(normal.window.getBounds(), chosen);
    normal.window.maximize(); await wait(() => normal.window.isMaximized()); await delay(150);
    await destroyed(normal, true);
    near(savedPlacement().bounds, chosen); assert.equal(savedPlacement().maximized, true);
    windows = manager(); normal = await windows.revealNormal(); shells.push(normal);
    await wait(() => normal.window.isMaximized() && normal.window.isVisible());
    near(normal.window.getNormalBounds(), chosen);
    const placementBytes = fs.readFileSync(placementFile);
    const privateShell = await windows.openPrivate(); shells.push(privateShell);
    await wait(() => privateShell.window.isMaximized() && privateShell.window.isVisible());
    near(privateShell.window.getNormalBounds(), { ...chosen, x: chosen.x + CASCADE, y: chosen.y + CASCADE });
    await destroyed(privateShell, true); await windows.privateClosed(privateShell);
    assert.deepEqual(fs.readFileSync(placementFile), placementBytes);
    await destroyed(normal, true);
    fs.writeFileSync(placementFile, JSON.stringify({ schema: 1, bounds: { x: area.x + 40, y: area.y + area.height - 100, width: 900, height: 600 }, maximized: false }));
    windows = manager(); normal = await windows.revealNormal(); shells.push(normal);
    near(normal.window.getBounds(), { x: area.x + 40, y: area.y + area.height - 600, width: 900, height: 600 });
    await destroyed(normal, true);
    pass('BUG-146: the first window fills the work-area height; size, position and Maximize are saved on close and restored; private windows cascade and save nothing; off-screen bounds open on screen');

    stage = 'private isolation';
    const profile = createPrivateProfile(shield);
    assert.throws(() => new BrowserShell(ROOT, profile, status, undefined, undefined, undefined, c.store), /Private profiles never use saved tabs/);
    const p = new BrowserShell(ROOT, profile, status); shells.push(p);
    const bytes = fs.readFileSync(file); await p.open();
    await p.tabs.navigate(p.tabs.active!, `${fixture.origin('site')}/media.html?t=private-only`);
    await destroyed(p, true); await disposePrivateProfile(profile);
    assert.deepEqual(fs.readFileSync(file), bytes);
    pass('private tabs reject persistent restoration and leave normal session bytes unchanged');

    stage = 'unsaved page Stay';
    const e = open(); await e.shell.open();
    const tab = e.shell.tabs.active!;
    await e.shell.command({ action: 'activate', id: tab.id });
    await wait(() => !tab.contents.isLoading());
    await evaluate(tab.contents, "window.onbeforeunload = () => 'stay'; undefined;");
    // Activation makes Chromium honor the page's beforeunload handler.
    tab.contents.sendInputEvent({ type: 'mouseDown', x: 20, y: 20, button: 'left', clickCount: 1 });
    tab.contents.sendInputEvent({ type: 'mouseUp', x: 20, y: 20, button: 'left', clickCount: 1 });
    await delay(100);
    // Save the native function for restoration, never invoke it unbound.
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const original = dialog.showMessageBoxSync; let prompts = 0;
    dialog.showMessageBoxSync = () => { prompts++; return 0; };
    try { e.shell.window.close(); await wait(() => prompts > 0); await delay(150); }
    finally { dialog.showMessageBoxSync = original; }
    assert.equal(e.shell.window.isDestroyed(), false);
    assert.equal(tab.contents.isDestroyed(), false);
    e.store.flush(); assert.ok(e.store.snapshot.tabs.some((item) => item.url === tab.contents.getURL()));
    await destroyed(e.shell);
    pass('Stay retains the live unsaved page and its recoverable tab snapshot');
  } finally {
    for (const shell of shells) if (!shell.window.isDestroyed()) await destroyed(shell);
    await fixture.stop();
  }
}

const timer = setTimeout(() => { console.error(`Restore timeout: ${stage}`); app.exit(1); }, 120000);
void run().then(() => {
  clearTimeout(timer); fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/restore-results.json'), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Restore summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(`Failure during ${stage}:`, error); app.exit(1); });
