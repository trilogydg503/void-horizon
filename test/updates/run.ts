/** Phase 2b: manual list updates in real Electron windows, with the production net.request transport. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, session, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { MAX_LIST_BYTES } from '../../src/main/shield/baseline';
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
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-updates-'));
app.setPath('userData', path.join(temporary, 'profile'));
const CACHE = path.join(temporary, 'filters');
app.on('window-all-closed', () => undefined);
const results: string[] = [];
let stage = 'startup';
let uncaught = false;
process.on('uncaughtException', (error) => { uncaught = true; console.error(error); app.exit(1); });
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>, ms = 15000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await predicate()) return; await delay(50); }
  throw new Error(`Timed out: ${stage}`);
}
async function evaluate<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }
function pass(name: string): void { results.push(name); console.log(`PASS [updates] ${name}`); stage = `after ${name}`; }

const lists = new ListServer();
// The update adds one rule that blocks the fixture's ordinary script, so its effect is server-observable.
const UPDATED = newerList(bundledText(ROOT, 'easylist'), '209912312359', ['||cdn.localhost^*/ordinary.js']);

async function launch(partition: string): Promise<{ shell: BrowserShell; updater: FilterUpdater }> {
  const startup = await initializeShield(ROOT, () => assert.fail('lists must load'), { cacheDir: CACHE });
  assert.ok(startup);
  const profile = createNormalProfile(startup.shield, `persist:${partition}`);
  profile.pipeline.configureModes(startup.status, startup.strict);
  const created: { shell?: BrowserShell } = {};
  const updater = new FilterUpdater({
    cache: new FilterCache(CACHE), transport: loopbackTransport(electronTransport(session.fromPartition(`${partition}-lists`)), lists),
    records: startup.records, bundled: startup.bundled, updatedAt: startup.updatedAt, available: true,
    startupNotice: startup.cacheNotice, strictError: startup.strictError,
    apply: (set) => profile.pipeline.replaceEngines(set.balanced, set.strict), onChange: () => created.shell?.refresh(),
  });
  const shell = new BrowserShell(ROOT, profile, startup.status, undefined, updater);
  created.shell = shell;
  await shell.open();
  return { shell, updater };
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
  const click = (shell: BrowserShell, id: string): Promise<unknown> => evaluate(ui(shell), `document.getElementById(${JSON.stringify(id)}).click()`);
  const command = (shell: BrowserShell, payload: unknown): Promise<BrowserState> => evaluate(ui(shell), `window.horizon.command(${JSON.stringify(payload)})`);
  const load = async (shell: BrowserShell, token: string): Promise<Tab> => {
    stage = `load ${token}`;
    const tab = shell.tabs.active!;
    await shell.tabs.navigate(tab, `${fixture.origin('cdn')}/annoyance.html?t=${token}`);
    await wait(() => !tab.contents.isLoading()); await delay(400);
    return tab;
  };
  const sent = (token: string, file: string): boolean => fixture.seen(token).some((request) => request.path === `/${file}`);
  try {
    lists.serveBundled(ROOT);
    lists.serve('/easylist/easylist.txt', UPDATED);
    const { shell } = await launch('updates-a'); open.push(shell);
    assert.deepEqual(shell.state().lists?.status, 'idle');
    const tab = await load(shell, 'before');
    assert.ok(sent('before', 'ordinary.js')); assert.equal(sent('before', 'ad_header.js'), false);
    await command(shell, { action: 'shield-mode', mode: 'strict' });
    await tab.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => tab.contents.isCurrentlyAudible());
    const marker = await evaluate<number>(tab.contents, 'window.pageMarker');
    const elapsed = await evaluate<number>(tab.contents, "document.querySelector('audio').currentTime");

    // BUG-063: the incoming list must repair an oversized hash-named cache entry.
    // This is only the fresh fixture cache, while real user-started fixture audio plays.
    const updatedBytes = Buffer.from(UPDATED);
    const cached = path.join(CACHE, `${createHash('sha256').update(updatedBytes).digest('hex')}.txt`);
    fs.mkdirSync(CACHE, { recursive: true });
    const corrupt = fs.openSync(cached, 'wx');
    try { fs.ftruncateSync(corrupt, MAX_LIST_BYTES + 1); } finally { fs.closeSync(corrupt); }

    stage = 'update from the panel';
    await command(shell, { action: 'shield-panel', open: true });
    assert.match(await text(shell, 'panel-lists'), /EasyList \d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC \(bundled\)/);
    // Main-thread responsiveness while downloading, verifying and parsing three real lists.
    let lag = 0; let last = performance.now();
    const ticker = setInterval(() => { const now = performance.now(); lag = Math.max(lag, now - last - 20); last = now; }, 20);
    await click(shell, 'lists-check');
    await wait(async () => (await text(shell, 'lists-check')) === 'Checking…' || shell.state().lists?.status === 'updated');
    await wait(() => shell.state().lists?.status !== 'checking', 60000);
    clearInterval(ticker);
    const state = shell.state();
    assert.equal(state.lists?.status, 'updated', state.lists?.detail);
    await wait(async () => (await text(shell, 'lists-status')).startsWith('Updated EasyList 2099-12-31 23:59 UTC.'));
    assert.match(await text(shell, 'lists-status'), /No browsing data is sent/);
    assert.match(await text(shell, 'panel-lists'), /EasyList 2099-12-31 23:59 UTC \(downloaded\)/);
    // BUG-038: the new-tab notice names each list's real origin, never "bundled" after an update.
    assert.match(await text(shell, 'shield-notice'), /EasyList 2099-12-31 \(downloaded\)/);
    assert.doesNotMatch(await text(shell, 'shield-notice'), /bundled EasyList/);
    assert.equal(await evaluate<boolean>(ui(shell), "document.getElementById('lists-revert').hidden"), false);
    assert.equal(state.shield.mode, 'strict');
    console.log(`Longest main-thread stall during the update: ${lag.toFixed(0)} ms (one run; a main-thread parse of both engines measured about 550 ms)`);
    assert.ok(lag < 250, `main thread stalled ${lag.toFixed(0)} ms`);
    await captureArtifact(ui(shell), path.join(ROOT, 'test-results/updates-panel.png'));
    await command(shell, { action: 'shield-panel', open: false });
    assert.equal(await evaluate<number>(tab.contents, 'window.pageMarker'), marker);
    assert.ok(await evaluate<number>(tab.contents, "document.querySelector('audio').currentTime") > elapsed);
    assert.equal(fixture.seen('before').filter((request) => request.path === '/annoyance.html').length, 1);
    pass('a panel update swaps engines off the main thread without reloading or interrupting playback');
    assert.deepEqual(fs.readFileSync(cached), updatedBytes);
    assert.equal(fs.readdirSync(CACHE).some((name) => name.endsWith('.tmp')), false);
    pass('BUG-063: the panel update atomically repairs oversized cache bytes while playback continues');

    await command(shell, { action: 'new-tab' });
    await load(shell, 'after');
    assert.equal(sent('after', 'ordinary.js'), false);
    assert.equal(sent('after', 'ad_header.js'), false); assert.equal(sent('after', 'newsletterpopup.js'), false);
    pass('new requests use the updated lists and keep Strict mode');

    stage = 'refused redirect';
    lists.redirect('/easylist/easylist.txt', 'https://evil.example/easylist.txt');
    await click(shell, 'lists-check');
    await wait(() => shell.state().lists?.status === 'failed', 30000);
    assert.match(shell.state().lists?.detail ?? '', /refused redirect to https:\/\/evil\.example.*The current lists stay active\./);
    await load(shell, 'after-failure');
    assert.equal(sent('after-failure', 'ordinary.js'), false);
    pass('the real transport reports redirects to the policy, which refuses another host and keeps current lists');
    await close(shell);

    stage = 'restart';
    lists.serve('/easylist/easylist.txt', UPDATED);
    const restarted = await launch('updates-b'); open.push(restarted.shell);
    assert.deepEqual(restarted.shell.state().shield.lists.map((list) => list.origin), ['downloaded', 'bundled', 'bundled']);
    await load(restarted.shell, 'restart');
    assert.equal(sent('restart', 'ordinary.js'), false);
    pass('a restart uses the verified downloaded lists before the first request');

    stage = 'rollback';
    await command(restarted.shell, { action: 'shield-panel', open: true });
    await click(restarted.shell, 'lists-revert');
    await wait(() => restarted.shell.state().lists?.status === 'reverted', 30000);
    assert.deepEqual(restarted.shell.state().shield.lists.map((list) => list.origin), ['bundled', 'bundled', 'bundled']);
    await command(restarted.shell, { action: 'shield-panel', open: false });
    await load(restarted.shell, 'reverted');
    assert.ok(sent('reverted', 'ordinary.js')); assert.equal(sent('reverted', 'ad_header.js'), false);
    pass('Use previous lists restores the last known-good set; protection stays on');
  } finally {
    for (const shell of open) if (!shell.window.isDestroyed()) await close(shell);
    await fixture.stop(); await lists.stop();
  }
}

const timer = setTimeout(() => { console.error(`Updates suite timeout: ${stage}`); app.exit(1); }, 180000);
void run().then(() => {
  clearTimeout(timer); if (uncaught) { app.exit(1); return; }
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/updates-results.json'), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Updates summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(`Failure during ${stage}:`, error); app.exit(1); });
