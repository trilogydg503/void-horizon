/**
 * Phase 3l: per-list Horizon Shield choices in real Electron windows.
 *
 * Server-observed evidence: a downloaded EasyPrivacy update adds one rule for the fixture's
 * ordinary script, so turning EasyPrivacy off/on is visible at the fixture server while
 * EasyList keeps blocking its ad script. Real net.request transport to a loopback list
 * server; the approved-source policy is unchanged.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, session, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { applyEngineSet, applyShieldPreferences, PreferenceStore } from '../../src/main/preferences';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { FilterCache } from '../../src/main/shield/filter-cache';
import { FilterUpdater } from '../../src/main/shield/filter-updates';
import { initializeShield } from '../../src/main/shield/startup';
import { electronTransport } from '../../src/main/shield/update-transport';
import { isWebsiteTab, type Tab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserState } from '../../src/shared/browser';
import { captureArtifact } from '../capture';
import { FixtureServer } from '../fixtures/server';
import { bundledText, ListServer, loopbackTransport, newerList } from '../fixtures/list-server';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-lists-'));
const PROFILE = path.join(DATA, 'profile'); app.setPath('userData', PROFILE);
const CACHE = path.join(PROFILE, 'filters');
app.on('window-all-closed', () => undefined);
const results: string[] = [];
let stage = 'startup';
let uncaught = false;
process.on('uncaughtException', (error) => { uncaught = true; console.error(error); app.exit(1); });
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>, ms = 20000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await predicate()) return; await delay(40); }
  throw new Error(`Timed out: ${stage}`);
}
const evaluate = async <T>(contents: WebContents, code: string, gesture = false): Promise<T> => await contents.executeJavaScript(code, gesture) as T;
function pass(name: string): void { results.push(name); console.log(`PASS [lists] ${name}`); stage = `after ${name}`; }

const lists = new ListServer();
// The EasyPrivacy update adds one server-observable rule; EasyList keeps blocking ad_header.js.
const PRIVACY = newerList(bundledText(ROOT, 'easyprivacy'), '209912312359', ['||cdn.localhost^*/ordinary.js']);
const savedLists = (): unknown => (JSON.parse(fs.readFileSync(path.join(PROFILE, 'preferences.json'), 'utf8')) as { disabledLists?: unknown }).disabledLists;

async function launch(partition: string): Promise<{ shell: BrowserShell; updater: FilterUpdater; preferences: PreferenceStore }> {
  // Same order as main.ts: preferences first, so turned-off lists are never parsed.
  const preferences = PreferenceStore.open(PROFILE);
  const startup = await initializeShield(ROOT, () => assert.fail('lists must load'), { cacheDir: CACHE, disabled: preferences.values.disabledLists });
  assert.ok(startup);
  const profile = createNormalProfile(startup.shield, `persist:${partition}`);
  profile.pipeline.configureModes(startup.status, startup.strict);
  applyShieldPreferences(profile, preferences);
  const created: { shell?: BrowserShell } = {};
  const updater = new FilterUpdater({
    cache: new FilterCache(CACHE), transport: loopbackTransport(electronTransport(session.fromPartition(`${partition}-lists`)), lists),
    records: startup.records, bundled: startup.bundled, updatedAt: startup.updatedAt, available: true,
    startupNotice: startup.cacheNotice, strictError: startup.strictError,
    disabled: startup.disabled, saveSelection: (disabled) => { preferences.update({ disabledLists: disabled }); },
    apply: (set) => applyEngineSet(profile.pipeline, preferences, set), onChange: () => created.shell?.refresh(),
  });
  const shell = new BrowserShell(ROOT, profile, startup.status, preferences, updater);
  created.shell = shell;
  await shell.open();
  return { shell, updater, preferences };
}

async function close(shell: BrowserShell): Promise<void> {
  const owned = [shell.ui.webContents, ...shell.tabs.all.map((tab) => tab.contents)];
  shell.window.destroy();
  await wait(() => owned.every((contents) => contents.isDestroyed()));
}

async function run(): Promise<void> {
  await app.whenReady();
  installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start(); await lists.start();
  const open: BrowserShell[] = [];
  const ui = (shell: BrowserShell): WebContents => shell.ui.webContents;
  const text = (shell: BrowserShell, id: string): Promise<string> => evaluate(ui(shell), `document.getElementById(${JSON.stringify(id)}).textContent`);
  const command = (shell: BrowserShell, payload: unknown): Promise<BrowserState> => evaluate(ui(shell), `window.horizon.command(${JSON.stringify(payload)})`);
  const settled = (shell: BrowserShell): Promise<void> => wait(() => shell.state().lists?.status !== 'checking', 60000);
  const choose = async (shell: BrowserShell, name: string, enabled: boolean): Promise<void> => {
    await command(shell, { action: 'shield-list-enabled', name, enabled }); await settled(shell);
    assert.equal(shell.state().lists?.status, 'applied', shell.state().lists?.detail);
  };
  const enabled = (shell: BrowserShell, name: string): boolean | undefined => shell.state().listCatalog?.find((list) => list.name === name)?.enabled;
  const load = async (shell: BrowserShell, token: string, tab = shell.tabs.active!): Promise<Tab> => {
    stage = `load ${token}`;
    await shell.tabs.navigate(tab, `${fixture.origin('cdn')}/annoyance.html?t=${token}`);
    await wait(() => !tab.contents.isLoading()); await delay(400);
    return tab;
  };
  const sent = (token: string, file: string): boolean => fixture.seen(token).some((request) => request.path === `/${file}`);
  try {
    lists.serveBundled(ROOT);
    lists.serve('/easylist/easyprivacy.txt', PRIVACY);
    const first = await launch('lists-a'); open.push(first.shell);
    const { shell } = first;
    assert.deepEqual(shell.state().listCatalog?.map((list) => `${list.name}:${list.enabled}:${list.origin}:${list.strictOnly}`),
      ['easylist:true:bundled:false', 'easyprivacy:true:bundled:false', 'fanboy-annoyance:true:bundled:true', 'ublock-filters:true:bundled:false']);
    await command(shell, { action: 'shield-panel', open: true });
    await command(shell, { action: 'shield-lists-check' }); await settled(shell);
    assert.equal(shell.state().lists?.status, 'updated', shell.state().lists?.detail);
    await command(shell, { action: 'shield-panel', open: false });
    const playing = await load(shell, 'updated');
    assert.equal(sent('updated', 'ordinary.js'), false); assert.equal(sent('updated', 'ad_header.js'), false);
    pass('baseline: every approved list is listed with provenance; the downloaded EasyPrivacy rule blocks at the server');

    stage = 'panel provenance';
    await playing.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => playing.contents.isCurrentlyAudible());
    const marker = await evaluate<number>(playing.contents, 'window.pageMarker');
    const elapsed = await evaluate<number>(playing.contents, "document.querySelector('audio').currentTime");
    await command(shell, { action: 'shield-panel', open: true });
    await wait(async () => !(await evaluate<boolean>(ui(shell), "document.getElementById('filter-lists').hidden")));
    assert.equal(await evaluate<string>(ui(shell), "getComputedStyle(document.getElementById('list-choices')).display"), 'none', 'collapsed choices are out of the focus inventory');
    await evaluate(ui(shell), "document.getElementById('filter-lists').open = true");
    assert.match(await text(shell, 'list-easyprivacy-meta'), /^On · 2099-12-31 23:59 UTC \(downloaded\) · Source: https:\/\/easylist\.to\/easylist\/easyprivacy\.txt · License: GPL-3\.0-or-later OR CC-BY-SA-3\.0.* · The EasyList authors \(https:\/\/easylist\.to\/\)$/);
    assert.match(await text(shell, 'list-easylist-meta'), /\(bundled\) · Source: https:\/\/easylist\.to\/easylist\/easylist\.txt/);
    assert.match(await evaluate<string>(ui(shell), "document.getElementById('list-fanboy-annoyance').parentElement.textContent"), /^Fanboy's Annoyance List · Annoyances.* · Strict mode only$/);
    pass('Filter lists shows purpose, version, origin, approved source, license and attribution as plain text');

    stage = 'keyboard turn off';
    // BUG-143: uBlock filters is also an ads list. Off first, so EasyList becomes the last ads/tracker list
    // once EasyPrivacy is off, and the guard below is exercised as before.
    await choose(shell, 'ublock-filters', false);
    ui(shell).focus(); await evaluate(ui(shell), "document.getElementById('list-easyprivacy').focus()");
    ui(shell).sendInputEvent({ type: 'keyDown', keyCode: 'Space' }); ui(shell).sendInputEvent({ type: 'keyUp', keyCode: 'Space' });
    await wait(() => enabled(shell, 'easyprivacy') === false && shell.state().lists?.status === 'applied', 60000);
    assert.match(shell.state().lists?.detail ?? '', /^EasyPrivacy is off\. New requests use the change now; pages already open are not reloaded\.$/);
    assert.deepEqual(savedLists(), ['easyprivacy', 'ublock-filters']);
    await wait(async () => evaluate<boolean>(ui(shell), "document.getElementById('list-easylist').disabled && !document.getElementById('list-easyprivacy').checked"));
    assert.deepEqual(shell.state().shield.lists.map((list) => list.title), ['EasyList']);
    await command(shell, { action: 'shield-panel', open: false });
    assert.equal(await evaluate<number>(playing.contents, 'window.pageMarker'), marker);
    assert.ok(await evaluate<number>(playing.contents, "document.querySelector('audio').currentTime") > elapsed);
    assert.ok(playing.contents.isCurrentlyAudible());
    assert.equal(fixture.seen('updated').filter((request) => request.path === '/annoyance.html').length, 1, 'no reload');
    await command(shell, { action: 'new-tab' });
    await load(shell, 'privacy-off');
    assert.ok(sent('privacy-off', 'ordinary.js')); assert.equal(sent('privacy-off', 'ad_header.js'), false);
    pass('keyboard Space turns EasyPrivacy off, saves it, never reloads or interrupts playback; new requests reach the server while EasyList still blocks');

    stage = 'refusals';
    await command(shell, { action: 'shield-panel', open: true });
    await assert.rejects(command(shell, { action: 'shield-list-enabled', name: 'easylist', enabled: false }));
    await assert.rejects(command(shell, { action: 'shield-list-enabled', name: 'future-list', enabled: false }));
    await assert.rejects(command(shell, { action: 'shield-list-enabled', name: 'easyprivacy', enabled: true, source: 'https://evil.example/list.txt' }));
    assert.equal(enabled(shell, 'easylist'), true); assert.deepEqual(savedLists(), ['easyprivacy', 'ublock-filters']);
    await command(shell, { action: 'shield-panel', open: false });
    await assert.rejects(command(shell, { action: 'shield-list-enabled', name: 'easyprivacy', enabled: true }), 'panel must be open');
    lists.requests.length = 0;
    await command(shell, { action: 'shield-panel', open: true });
    await command(shell, { action: 'shield-lists-check' }); await settled(shell);
    assert.equal(shell.state().lists?.status, 'current', shell.state().lists?.detail);
    assert.doesNotMatch(shell.state().lists?.detail ?? '', /EasyPrivacy/);
    assert.deepEqual(lists.requests.sort(), ['/easylist/easylist.txt', '/easylist/fanboy-annoyance.txt']);
    pass('the last ads/tracker list, unknown names, extra fields and closed-panel choices are refused; checks never download a list that is off');

    stage = 'strict follows its list';
    await command(shell, { action: 'shield-mode', mode: 'strict' });
    await choose(shell, 'fanboy-annoyance', false);
    assert.equal(shell.state().shield.mode, 'balanced'); assert.equal(shell.state().shield.strictAvailable, false);
    await wait(async () => /Strict unavailable: Fanboy's Annoyance List is turned off in Filter lists\./.test(await text(shell, 'mode-note')));
    assert.equal(first.preferences.values.shieldMode, 'strict', 'the saved Strict choice is kept');
    await choose(shell, 'fanboy-annoyance', true);
    assert.equal(shell.state().shield.mode, 'strict'); assert.deepEqual(savedLists(), ['easyprivacy', 'ublock-filters']);
    await command(shell, { action: 'shield-mode', mode: 'balanced' });
    pass('turning annoyances off makes Strict unavailable with a reason; turning them on restores the saved Strict choice');

    stage = 'private window';
    const privateProfile = createPrivateProfile(shell.tabs.active!.profile.pipeline.shieldEngine);
    shell.tabs.active!.profile.pipeline.copyProtectionTo(privateProfile.pipeline);
    const privateShell = new BrowserShell(ROOT, privateProfile, shell.state().shield);
    await privateShell.open();
    assert.equal(privateShell.state().listCatalog, null);
    await privateShell.command({ action: 'shield-panel', open: true });
    assert.equal(await evaluate<boolean>(ui(privateShell), "document.getElementById('filter-lists').hidden"), true);
    await assert.rejects(privateShell.command({ action: 'shield-list-enabled', name: 'easyprivacy', enabled: true }));
    await privateShell.command({ action: 'shield-panel', open: false });
    await load(privateShell, 'private-off');
    assert.ok(sent('private-off', 'ordinary.js')); assert.equal(sent('private-off', 'ad_header.js'), false);
    const privateContents = [ui(privateShell), ...privateShell.tabs.all.map((tab) => tab.contents)];
    privateShell.window.destroy(); await wait(() => privateContents.every((contents) => contents.isDestroyed()));
    await disposePrivateProfile(privateProfile);
    pass('private windows get the normal list choice when opened, show no list controls and cannot change it');

    stage = 'minimum size';
    await command(shell, { action: 'shield-panel', open: true });
    shell.window.setSize(640, 400); await delay(250);
    await evaluate(ui(shell), "document.getElementById('filter-lists').open = true; document.getElementById('list-easyprivacy').scrollIntoView({block:'center'})"); await delay(180);
    assert.ok(await evaluate<boolean>(ui(shell), "(()=>{const r=document.getElementById('list-easyprivacy').getBoundingClientRect(); return r.top>=126 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth})()"));
    await captureArtifact(ui(shell), path.join(ROOT, 'test-results/lists-panel.png'));
    await close(shell);
    pass('list choices stay reachable at the 640×400 minimum window; UI capture recorded');

    stage = 'restart';
    const second = await launch('lists-b'); open.push(second.shell);
    assert.equal(second.updater.catalog.find((list) => list.name === 'easyprivacy')?.enabled, false);
    assert.equal(second.updater.catalog.find((list) => list.name === 'easyprivacy')?.origin, 'downloaded');
    await load(second.shell, 'restart');
    assert.ok(sent('restart', 'ordinary.js')); assert.equal(sent('restart', 'ad_header.js'), false);
    await command(second.shell, { action: 'shield-panel', open: true });
    await choose(second.shell, 'easyprivacy', true);
    assert.deepEqual(savedLists(), ['ublock-filters']);
    await choose(second.shell, 'ublock-filters', true);
    assert.deepEqual(savedLists(), []);
    await command(second.shell, { action: 'shield-panel', open: false });
    await command(second.shell, { action: 'new-tab' });
    await load(second.shell, 'privacy-on');
    assert.equal(sent('privacy-on', 'ordinary.js'), false); assert.equal(sent('privacy-on', 'ad_header.js'), false);
    pass('a restart applies the saved choice before the first request; turning the list back on blocks at the server again');
  } finally {
    for (const shell of open) if (!shell.window.isDestroyed()) await close(shell);
    await fixture.stop(); await lists.stop();
  }
}

const timer = setTimeout(() => { console.error(`Lists suite timeout: ${stage}`); app.exit(1); }, 240000);
void run().then(() => {
  clearTimeout(timer); if (uncaught) { app.exit(1); return; }
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/lists-results.json'), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Lists summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(`Failure during ${stage}:`, error); app.exit(1); });
