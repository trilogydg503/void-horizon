/**
 * Appearance: Dark / Light / Match Windows theme and "Force dark mode on light websites" in real
 * Electron windows. Pixels are read from captured website tabs (Chromium's auto dark mode changes
 * painting, not computed styles). Fails when a runtime upgrade stops turning light pages dark.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, nativeTheme, type WebContents } from 'electron';
import { attachForceDark, setForceDarkPages, setTheme, trackedForceDarkTabs } from '../../src/main/appearance';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { PREFERENCES_FILE, PreferenceStore } from '../../src/main/preferences';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile, type BrowsingProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab, type Tab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserCommand, BrowserState, ShieldStatus } from '../../src/shared/browser';
import { captureArtifact } from '../capture';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-appearance-'));
app.setPath('userData', path.join(temporary, 'profile'));
const STORE = path.join(temporary, 'app-data');
app.on('window-all-closed', () => undefined);
let stage = 'startup'; const results: string[] = [];
process.on('uncaughtException', (error) => { console.error(`FAIL [appearance] ${stage}`, error); app.exit(1); });
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>, ms = 15000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await predicate()) return; await delay(60); }
  throw new Error(`Timed out: ${stage}`);
}
async function evaluate<T>(contents: WebContents, code: string, gesture = false): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([contents.executeJavaScript(code, gesture) as Promise<T>, new Promise<T>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error(`Renderer operation timed out: ${stage}`)), 8000);
    })]);
  } finally { clearTimeout(timer); }
}
async function click(contents: WebContents, selector: string): Promise<void> {
  const point = await evaluate<{ x: number; y: number }>(contents, `(() => {
    const rect = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
    return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
  })()`);
  contents.focus(); contents.sendInputEvent({ type: 'mouseDown', ...point, button: 'left', clickCount: 1 });
  contents.sendInputEvent({ type: 'mouseUp', ...point, button: 'left', clickCount: 1 }); await delay(100);
}
function pass(name: string): void { results.push(name); console.log(`PASS [appearance] ${name}`); stage = `after ${name}`; }

type Rgb = [number, number, number];
/** The painted colour at the lower-right quarter of a tab (clear of fixture buttons). */
async function painted(contents: WebContents): Promise<Rgb> {
  let failure = 'empty image';
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      contents.invalidate(); await delay(120);
      const image = await contents.capturePage();
      if (!image.isEmpty()) {
        const { width, height } = image.getSize();
        const pixel = image.crop({ x: Math.floor(width * 0.75), y: Math.floor(height * 0.75), width: 1, height: 1 }).toBitmap();
        return [pixel[2]!, pixel[1]!, pixel[0]!]; // BGRA
      }
    } catch (error: unknown) { failure = error instanceof Error ? error.message : String(error); }
    await delay(200 * attempt);
  }
  throw new Error(`Could not capture ${stage}: ${failure}`);
}
const isWhite = ([r, g, b]: Rgb): boolean => r > 240 && g > 240 && b > 240;
const isDark = ([r, g, b]: Rgb): boolean => r < 60 && g < 60 && b < 60;
const near = (actual: Rgb, expected: Rgb): boolean => actual.every((value, index) => Math.abs(value - expected[index]!) <= 6);
async function settlesTo(contents: WebContents, check: (rgb: Rgb) => boolean, label: string): Promise<void> {
  let last: Rgb = [-1, -1, -1];
  try { await wait(async () => check(last = await painted(contents)), 8000); }
  catch { throw new Error(`${label}: painted rgb(${last.join(',')}) at ${stage}`); }
}

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start();
  const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'Fixture', version: 'test' }], detail: '' };
  const store = PreferenceStore.open(STORE);
  // The same order as main.ts: saved appearance before any window.
  setTheme(store.values.theme); setForceDarkPages(store.values.forceDarkPages);
  const profile = createNormalProfile(shield, 'persist:appearance');
  const shell = new BrowserShell(ROOT, profile, status, store); const ui = shell.ui.webContents;
  const command = (target: BrowserShell, payload: BrowserCommand): Promise<BrowserState> =>
    evaluate(target.ui.webContents, `window.horizon.command(${JSON.stringify(payload)})`);
  const saved = (): Record<string, unknown> => JSON.parse(fs.readFileSync(path.join(STORE, PREFERENCES_FILE), 'utf8')) as Record<string, unknown>;
  const css = (selector: string, property: string): Promise<string> =>
    evaluate(ui, `getComputedStyle(document.querySelector(${JSON.stringify(selector)})).${property}`);
  const page = (host: 'site' | 'cdn', name: string, token: string): string => `${fixture.origin(host)}/${name}?t=${token}`;
  const visit = async (tab: Tab, url: string): Promise<void> => { await shell.tabs.navigate(tab, url); await wait(() => !tab.contents.isLoading()); };
  const documents = (token: string, file: string): number => fixture.seen(token).filter((request) => request.path === `/${file}`).length;
  let privateProfile: BrowsingProfile | undefined; let privateShell: BrowserShell | undefined;
  try {
    await shell.open(); shell.window.show();
    const light = shell.tabs.active!;
    await visit(light, page('site', 'appearance-light.html', 'light-1'));
    const aware = shell.tabs.createTab(profile, { activate: false });
    await visit(aware, page('site', 'appearance-aware.html', 'aware-1'));

    stage = 'defaults';
    assert.deepEqual(shell.state().appearance, { available: true, theme: 'dark', forceDarkPages: false, error: '' });
    assert.equal(nativeTheme.themeSource, 'dark');
    assert.equal(await css('header', 'backgroundColor'), 'rgb(13, 21, 27)');
    assert.equal(await evaluate(light.contents, "matchMedia('(prefers-color-scheme: dark)').matches"), true);
    await settlesTo(light.contents, isWhite, 'a light page keeps its colours by default');
    shell.tabs.activate(aware.id); await settlesTo(aware.contents, (rgb) => near(rgb, [18, 52, 86]), 'a dark-aware page uses its dark design under Dark');
    assert.equal(light.contents.debugger.isAttached(), false);
    pass('defaults: Dark theme, force dark off; websites are told dark, light pages keep their colours, no debugger session');

    stage = 'commands refused outside About';
    await assert.rejects(command(shell, { action: 'appearance-theme', theme: 'light' }), /not available/);
    await assert.rejects(command(shell, { action: 'force-dark-pages', enabled: true }), /not available/);
    assert.equal(store.values.theme, 'dark'); assert.equal(nativeTheme.themeSource, 'dark');
    pass('appearance commands are refused unless the About panel is open');

    stage = 'theme light through the UI';
    const awareMarker = await evaluate<number>(aware.contents, 'window.marker = Math.random()');
    await command(shell, { action: 'about-panel', open: true });
    await evaluate(ui, "(() => { const s = document.getElementById('appearance-theme'); s.value = 'light'; s.dispatchEvent(new Event('change')); })()");
    await wait(() => store.values.theme === 'light');
    assert.equal(nativeTheme.themeSource, 'light'); assert.equal(saved()['theme'], 'light'); assert.equal(saved()['schema'], 8);
    await wait(async () => await css('header', 'backgroundColor') === 'rgb(255, 255, 255)');
    assert.equal(await css('#about-panel', 'backgroundColor'), 'rgb(255, 255, 255)');
    assert.equal(await evaluate(ui, "document.getElementById('appearance-theme').value"), 'light');
    await settlesTo(aware.contents, isWhite, 'a dark-aware page switches to its light design live');
    assert.equal(await evaluate(aware.contents, 'window.marker'), awareMarker);
    assert.equal(documents('aware-1', 'appearance-aware.html'), 1);
    await captureArtifact(ui, path.join(ROOT, 'test-results/appearance-light-about.png'));
    pass('Light from the About panel: saved (schema 8), browser UI turns light, websites switch live without reloading');

    stage = 'match windows';
    await evaluate(ui, "(() => { const s = document.getElementById('appearance-theme'); s.value = 'system'; s.dispatchEvent(new Event('change')); })()");
    await wait(() => store.values.theme === 'system');
    assert.equal(nativeTheme.themeSource, 'system');
    const header = nativeTheme.shouldUseDarkColors ? 'rgb(13, 21, 27)' : 'rgb(255, 255, 255)';
    await wait(async () => await css('header', 'backgroundColor') === header);
    assert.match(await evaluate<string>(ui, "document.getElementById('appearance-note').textContent"), /Match Windows follows/);
    pass(`Match Windows follows the Windows app mode (this run: ${nativeTheme.shouldUseDarkColors ? 'dark' : 'light'})`);

    stage = 'force dark on, theme dark';
    await command(shell, { action: 'appearance-theme', theme: 'dark' });
    await wait(async () => await css('header', 'backgroundColor') === 'rgb(13, 21, 27)');
    shell.tabs.activate(light.id);
    const lightMarker = await evaluate<number>(light.contents, 'window.marker = Math.random()');
    await command(shell, { action: 'about-panel', open: true });
    await evaluate(ui, "document.getElementById('force-dark').click()");
    await wait(() => store.values.forceDarkPages);
    assert.equal(saved()['forceDarkPages'], true);
    await command(shell, { action: 'about-panel', open: false });
    await settlesTo(light.contents, isDark, 'an open light page turns dark live');
    assert.equal(await evaluate(light.contents, 'window.marker'), lightMarker);
    assert.equal(documents('light-1', 'appearance-light.html'), 1);
    assert.equal(light.contents.debugger.isAttached(), true);
    shell.tabs.activate(aware.id);
    await settlesTo(aware.contents, (rgb) => near(rgb, [18, 52, 86]), 'a page with its own dark design keeps it');
    pass('force dark: an open light page turns dark without reloading; a site with its own dark design keeps it');

    stage = 'new tabs, cross-origin navigation and popups';
    const fresh = shell.tabs.createTab(profile);
    await visit(fresh, page('site', 'appearance-light.html', 'light-2'));
    await settlesTo(fresh.contents, isDark, 'a tab opened after enabling is dark');
    await visit(fresh, page('cdn', 'appearance-light.html', 'light-3'));
    await settlesTo(fresh.contents, isDark, 'cross-origin navigation stays dark');
    await visit(fresh, page('site', 'appearance-light.html', 'light-4'));
    await click(fresh.contents, '#popup'); await wait(() => shell.tabs.all.some((tab) => tab.openerId === fresh.id));
    const popup = shell.tabs.all.find((tab) => tab.openerId === fresh.id)!;
    await wait(() => !popup.contents.isLoading() && popup.contents.getURL().includes('light-4-popup'));
    await settlesTo(popup.contents, isDark, 'a popup is dark');
    pass('new tabs, cross-origin navigations and popups are dark too');

    stage = 'trusted UI is never attached';
    assert.equal(ui.debugger.isAttached(), false);
    attachForceDark(light.contents); const count = trackedForceDarkTabs();
    attachForceDark(light.contents); assert.equal(trackedForceDarkTabs(), count);
    assert.equal(await evaluate(light.contents, 'typeof window.horizon + "|" + typeof require'), 'undefined|undefined');
    pass('only website tabs are attached (trusted UI untouched, no page bridge); attaching twice is a no-op');

    stage = 'media keeps playing';
    const media = shell.tabs.createTab(profile);
    await visit(media, page('site', 'media-lifecycle.html', 'appearance-media'));
    await click(media.contents, '#prepare'); await wait(async () => await evaluate(media.contents, 'window.videoReady === true'));
    await click(media.contents, '#play');
    const playing = async (): Promise<boolean> => media.contents.isCurrentlyAudible()
      && await evaluate<boolean>(media.contents, "!document.getElementById('a').paused && !document.getElementById('v').paused");
    await wait(playing);
    const mediaMarker = await evaluate<number>(media.contents, 'window.pageMarker');
    await command(shell, { action: 'about-panel', open: true });
    for (const step of [{ action: 'force-dark-pages', enabled: false }, { action: 'appearance-theme', theme: 'light' },
      { action: 'force-dark-pages', enabled: true }, { action: 'appearance-theme', theme: 'dark' }] as BrowserCommand[]) {
      await command(shell, step); await delay(300);
      assert.equal(await playing(), true, `playing after ${JSON.stringify(step)}`);
    }
    await command(shell, { action: 'about-panel', open: false });
    const time = await evaluate<number>(media.contents, "document.getElementById('a').currentTime"); await delay(500);
    assert.notEqual(await evaluate(media.contents, "document.getElementById('a').currentTime"), time);
    assert.equal(await evaluate(media.contents, 'window.pageMarker'), mediaMarker);
    assert.equal(documents('appearance-media', 'media-lifecycle.html'), 1);
    pass('Audio is King: theme and force-dark changes keep user-started audio/video playing in the same document');

    stage = 'private window follows';
    privateProfile = createPrivateProfile(shield);
    privateShell = new BrowserShell(ROOT, privateProfile, status);
    await privateShell.open(page('site', 'appearance-light.html', 'light-private')); privateShell.window.show();
    const privateTab = privateShell.tabs.active!; await wait(() => !privateTab.contents.isLoading());
    assert.deepEqual(privateShell.state().appearance, { available: false, theme: 'dark', forceDarkPages: true, error: '' });
    await settlesTo(privateTab.contents, isDark, 'a private tab follows force dark');
    await command(privateShell, { action: 'about-panel', open: true });
    await assert.rejects(command(privateShell, { action: 'force-dark-pages', enabled: false }), /not available/);
    assert.equal(await evaluate(privateShell.ui.webContents, "document.getElementById('force-dark').disabled"), true);
    assert.equal(store.values.forceDarkPages, true);
    pass('private windows follow the choice but cannot change or save it');

    stage = 'force dark off';
    await command(shell, { action: 'about-panel', open: true });
    await command(shell, { action: 'force-dark-pages', enabled: false });
    assert.equal(saved()['forceDarkPages'], false);
    await command(shell, { action: 'about-panel', open: false });
    shell.tabs.activate(light.id);
    await settlesTo(light.contents, isWhite, 'an open page returns to its own colours live');
    await settlesTo(privateTab.contents, isWhite, 'the private tab returns to its own colours');
    assert.equal(await evaluate(light.contents, 'window.marker'), lightMarker);
    for (const tab of [light, fresh, popup, media, privateTab]) assert.equal(tab.contents.debugger.isAttached(), false);
    pass('turning it off restores page colours live in every window and detaches every session it opened');

    stage = 'restart reads the saved choices';
    const reopened = PreferenceStore.open(STORE);
    assert.equal(reopened.values.theme, 'dark'); assert.equal(reopened.values.forceDarkPages, false);
    assert.equal(reopened.notice, '');
    pass('saved choices survive a restart');
  } finally {
    console.log(`CLEANUP [appearance] ${stage}`);
    setForceDarkPages(false); setTheme('dark');
    if (privateShell && !privateShell.window.isDestroyed()) privateShell.window.destroy();
    if (privateProfile) { await delay(250); await disposePrivateProfile(privateProfile); }
    if (!shell.window.isDestroyed()) shell.window.destroy(); await fixture.stop();
  }
  console.log(`Appearance summary: ${results.length} PASS`);
}
void run().then(() => app.exit(0)).catch((error: unknown) => { console.error(`FAIL [appearance] ${stage}`, error); app.exit(1); });
