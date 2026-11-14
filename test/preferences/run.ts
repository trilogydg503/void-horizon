/** Phase 2a: saved normal-profile preferences in real Electron windows with server-observed requests. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { applyShieldPreferences, PREFERENCES_BACKUP, PREFERENCES_FILE, PreferenceStore } from '../../src/main/preferences';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile, type BrowsingProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab, type Tab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserCommand, BrowserState, ShieldStatus } from '../../src/shared/browser';
import { captureArtifact } from '../capture';
import { FixtureServer } from '../fixtures/server';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-preferences-'));
app.setPath('userData', path.join(temporary, 'profile'));
// The store gets its own folder so the test can inspect exactly what is written.
const STORE = path.join(temporary, 'app-data');
const PREFS = path.join(STORE, PREFERENCES_FILE);
app.on('window-all-closed', () => undefined);
const results: string[] = [];
let stage = 'startup';
let uncaught = false;
process.on('uncaughtException', (error) => { uncaught = true; console.error(error); app.exit(1); });
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 8000;
  while (Date.now() < end) { if (await predicate()) return; await delay(50); }
  throw new Error(`Timed out: ${stage}`);
}
async function evaluate<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }
function pass(name: string): void { results.push(name); console.log(`PASS [preferences] ${name}`); stage = `after ${name}`; }

// Deterministic fixture engines: Balanced blocks the ad header, Strict also the newsletter popup.
const BASE = '||cdn.localhost^*/ad_header.js';
const balanced = HorizonShield.fromLists([{ name: 'Fixture base', text: BASE }]);
const strict = HorizonShield.fromLists([{ name: 'Fixture base', text: BASE }, { name: 'Fixture annoyances', text: '||cdn.localhost^*/newsletterpopup.js' }]);
const lists = [{ title: 'Fixture base', version: 'test' }];
const status: ShieldStatus = { state: 'active', lists, detail: '', mode: 'balanced', strictAvailable: true, strictError: '' };
const strictStatus: ShieldStatus = { ...status, mode: 'strict', lists: [...lists, { title: 'Fixture annoyances', version: 'test' }] };

/** The same ordering as main.ts: profile, modes, saved choices, then the first window. */
function launch(partition: string, store: PreferenceStore, strictAvailable = true): { profile: BrowsingProfile; shell: BrowserShell } {
  const profile = createNormalProfile(balanced, `persist:${partition}`);
  profile.pipeline.configureModes(strictAvailable ? status : { ...status, strictError: 'fixture optional list is corrupt' },
    strictAvailable ? { shield: strict, status: strictStatus } : undefined);
  applyShieldPreferences(profile, store);
  return { profile, shell: new BrowserShell(ROOT, profile, status, store) };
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
  const command = (shell: BrowserShell, payload: BrowserCommand): Promise<BrowserState> =>
    evaluate(shell.ui.webContents, `window.horizon.command(${JSON.stringify(payload)})`);
  const text = (shell: BrowserShell, id: string): Promise<string> => evaluate(shell.ui.webContents, `document.getElementById(${JSON.stringify(id)}).textContent`);
  const load = async (shell: BrowserShell, token: string, host: 'site' | 'cdn' = 'site'): Promise<Tab> => {
    stage = `load ${token}`;
    const tab = shell.tabs.active!;
    await shell.tabs.navigate(tab, `${fixture.origin(host)}/annoyance.html?t=${token}`);
    await wait(() => !tab.contents.isLoading()); await delay(400);
    return tab;
  };
  const sent = (token: string, file: string): boolean => fixture.seen(token).some((request) => request.path === `/${file}`);
  const saved = (): unknown => JSON.parse(fs.readFileSync(PREFS, 'utf8'));
  const open: BrowserShell[] = [];
  let privateProfile: BrowsingProfile | undefined;
  try {
    // First run: nothing saved yet; explicit choices are written without touching the page.
    stage = 'first run';
    const first = PreferenceStore.open(STORE);
    assert.equal(first.outcome, 'defaults');
    const a = launch('prefs-a', first); open.push(a.shell);
    await a.shell.open();
    assert.deepEqual(a.shell.state().preferences, { saved: true, notice: '' });
    assert.equal(fs.existsSync(PREFS), false);
    const tab = await load(a.shell, 'a-balanced');
    assert.ok(sent('a-balanced', 'newsletterpopup.js')); assert.equal(sent('a-balanced', 'ad_header.js'), false);
    await tab.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => tab.contents.isCurrentlyAudible());
    const marker = await evaluate<number>(tab.contents, 'window.pageMarker');
    const before = await evaluate<number>(tab.contents, "document.querySelector('audio').currentTime");
    stage = 'save choices';
    await command(a.shell, { action: 'search-provider', provider: 'bing' });
    await command(a.shell, { action: 'shield-panel', open: true });
    await command(a.shell, { action: 'shield-mode', mode: 'strict' });
    await command(a.shell, { action: 'shield-site', id: tab.id, enabled: false });
    assert.deepEqual(saved(), { schema: 8, searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['site.localhost'], askDownloadDestination: false, autoUpdateLists: false, disabledLists: [], blockThirdPartyCookies: false, downloadFolder: null, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });
    await wait(async () => (await text(a.shell, 'mode-note')).includes('Saved for this profile.'));
    assert.match(await text(a.shell, 'panel-note'), /Site choices are saved for this profile\./);
    await command(a.shell, { action: 'shield-panel', open: false });
    await delay(500);
    assert.equal(await evaluate<number>(tab.contents, 'window.pageMarker'), marker);
    assert.ok(await evaluate<number>(tab.contents, "document.querySelector('audio').currentTime") > before);
    assert.ok(tab.contents.isCurrentlyAudible());
    assert.equal(fixture.seen('a-balanced').filter((request) => request.path === '/annoyance.html').length, 1);
    assert.equal(fs.readdirSync(STORE).some((entry) => entry.endsWith('.tmp')), false);
    pass('choices made in the trusted UI are saved atomically without reloading or interrupting playback');
    await close(a.shell);

    // Restart: saved choices are in place before the first navigation of a fresh session.
    stage = 'restart';
    const second = PreferenceStore.open(STORE);
    assert.equal(second.outcome, 'loaded');
    const b = launch('prefs-b', second); open.push(b.shell);
    assert.equal(b.profile.pipeline.protectionStatus?.mode, 'strict');
    assert.equal(b.profile.pipeline.exceptions.has('site.localhost'), true);
    await b.shell.open();
    assert.equal(b.shell.state().provider, 'bing');
    assert.equal(await evaluate<string>(b.shell.ui.webContents, "document.getElementById('provider').value"), 'bing');
    assert.equal(await text(b.shell, 'shield'), 'Horizon Shield · Strict');
    await load(b.shell, 'b-cdn', 'cdn');
    assert.equal(sent('b-cdn', 'newsletterpopup.js'), false); assert.equal(sent('b-cdn', 'ad_header.js'), false);
    assert.ok(sent('b-cdn', 'ordinary.js'));
    await load(b.shell, 'b-site');
    assert.ok(sent('b-site', 'newsletterpopup.js')); assert.ok(sent('b-site', 'ad_header.js'));
    assert.equal(await text(b.shell, 'shield'), 'Horizon Shield · Off for site.localhost');
    pass('restart restores search provider, Strict and the scoped site exception before the first request');
    await close(b.shell);

    // Saved Strict with unavailable optional filters: working Balanced, explained, choice kept.
    stage = 'strict unavailable';
    const third = PreferenceStore.open(STORE);
    const c = launch('prefs-c', third, false); open.push(c.shell);
    assert.equal(c.profile.pipeline.protectionStatus?.mode, 'balanced');
    await c.shell.open();
    assert.match(c.shell.state().preferences.notice, /saved Strict mode is unavailable \(fixture optional list is corrupt\)/);
    await wait(async () => (await text(c.shell, 'prefs-notice')).includes('Balanced protection is active'));
    assert.equal(await evaluate<boolean>(c.shell.ui.webContents, "document.getElementById('prefs-notice').hidden"), false);
    await load(c.shell, 'c-cdn', 'cdn');
    assert.equal(sent('c-cdn', 'ad_header.js'), false); assert.ok(sent('c-cdn', 'newsletterpopup.js'));
    assert.equal((saved() as { shieldMode: string }).shieldMode, 'strict');
    pass('saved Strict with unavailable optional filters keeps working Balanced, explains it and keeps the choice');
    await close(c.shell);

    // Corrupt file and backup: protected defaults, a visible explanation, damaged bytes kept.
    stage = 'corrupt recovery';
    fs.writeFileSync(PREFS, '{"schema":1,"shieldMode":');
    fs.writeFileSync(path.join(STORE, PREFERENCES_BACKUP), 'garbage');
    const fourth = PreferenceStore.open(STORE);
    assert.equal(fourth.outcome, 'reset');
    const d = launch('prefs-d', fourth); open.push(d.shell);
    await d.shell.open();
    await wait(async () => (await text(d.shell, 'prefs-notice')).includes('Defaults are in use: Balanced protection'));
    await captureArtifact(d.shell.ui.webContents, path.join(ROOT, 'test-results/preferences-notice.png'));
    await load(d.shell, 'd-site');
    assert.equal(sent('d-site', 'ad_header.js'), false); assert.ok(sent('d-site', 'newsletterpopup.js'));
    assert.equal(d.shell.state().shield.mode, 'balanced');
    assert.ok(fs.readdirSync(STORE).some((entry) => entry.startsWith('preferences.unreadable-')));
    pass('corrupt preferences recover to protected Balanced defaults with a visible explanation');

    // Private windows: refused a store, and their choices never reach the file.
    stage = 'private isolation';
    privateProfile = createPrivateProfile(balanced);
    privateProfile.pipeline.configureModes(status, { shield: strict, status: strictStatus });
    const refusedProfile = privateProfile;
    assert.throws(() => new BrowserShell(ROOT, refusedProfile, status, fourth), /Private profiles never use saved preferences/);
    assert.throws(() => applyShieldPreferences(refusedProfile, fourth), /Private profiles never use saved preferences/);
    const privateShell = new BrowserShell(ROOT, privateProfile, status); open.push(privateShell);
    await privateShell.open();
    const bytes = fs.readFileSync(PREFS);
    const privateTab = await load(privateShell, 'p-site');
    await command(privateShell, { action: 'search-provider', provider: 'bing' });
    await command(privateShell, { action: 'shield-mode', mode: 'strict' });
    await command(privateShell, { action: 'shield-site', id: privateTab.id, enabled: false });
    await command(privateShell, { action: 'shield-panel', open: true });
    await wait(async () => (await text(privateShell, 'mode-note')).includes('not saved'));
    assert.match(await text(privateShell, 'panel-note'), /Site choices last for this run only\./);
    assert.deepEqual(privateShell.state().preferences, { saved: false, notice: '' });
    assert.deepEqual(fs.readFileSync(PREFS), bytes);
    assert.equal(d.profile.pipeline.exceptions.has('site.localhost'), false);
    pass('private windows never read or write saved preferences');
  } finally {
    for (const shell of open) if (!shell.window.isDestroyed()) await close(shell);
    if (privateProfile) await disposePrivateProfile(privateProfile);
    await fixture.stop();
  }
}

const timer = setTimeout(() => { console.error(`Preferences suite timeout: ${stage}`); app.exit(1); }, 90000);
void run().then(() => {
  clearTimeout(timer); if (uncaught) { app.exit(1); return; }
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/preferences-results.json'), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Preferences summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(`Failure during ${stage}:`, error); app.exit(1); });
