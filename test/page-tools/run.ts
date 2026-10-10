/** Phase 3a: native find, zoom and media continuity in isolated Windows Electron fixtures. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { BookmarkStore } from '../../src/main/bookmarks';
import { HistoryStore } from '../../src/main/history';
import { applyAppHardening } from '../../src/main/hardening';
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
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-page-tools-'));
app.setPath('userData', path.join(temporary, 'profile'));
app.on('window-all-closed', () => undefined);
let stage = 'startup';
const results: string[] = [];
process.on('uncaughtException', (error) => { console.error(stage, error); app.exit(1); });
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 10000;
  while (Date.now() < end) { if (await predicate()) return; await delay(40); }
  throw new Error(`Timed out: ${stage}`);
}
async function evaluate<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }
function pass(name: string): void { results.push(name); console.log(`PASS [page-tools] ${name}`); stage = `after ${name}`; }
async function key(contents: WebContents, value: string, modifiers: Array<'control' | 'shift'> = []): Promise<void> {
  contents.focus(); contents.sendInputEvent({ type: 'keyDown', keyCode: value, modifiers });
  contents.sendInputEvent({ type: 'keyUp', keyCode: value, modifiers }); await delay(150);
}

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start();
  const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'EasyList', version: 'test' }, { title: 'EasyPrivacy', version: 'test' }], detail: '' };
  const profile = createNormalProfile(shield, 'persist:page-tools');
  const library = { bookmarks: BookmarkStore.open(temporary), history: HistoryStore.open(temporary) };
  const shell = new BrowserShell(ROOT, profile, status, undefined, undefined, library);
  let privateProfile: BrowsingProfile | undefined;
  let privateShell: BrowserShell | undefined;
  const ui = shell.ui.webContents;
  const command = (payload: BrowserCommand): Promise<BrowserState> => evaluate(ui, `window.horizon.command(${JSON.stringify(payload)})`);
  const find = async (tab: Tab, query: string, matches: number, matchCase = false): Promise<void> => {
    stage = `find ${query}`;
    await command({ action: 'page-find', id: tab.id, query, matchCase });
    await wait(() => !shell.state().pageTools.searching && shell.state().pageTools.matches === matches);
  };
  const visit = async (tab: Tab, url: string): Promise<void> => {
    stage = 'navigation'; await shell.tabs.navigate(tab, url); await wait(() => !tab.contents.isLoading());
  };
  try {
    await shell.open(); shell.window.show();
    const a = shell.tabs.active!;
    const target = `${fixture.origin('site')}/page-tools.html?t=tools`;
    await visit(a, target);
    await key(a.contents, 'F', ['control']);
    await wait(async () => await evaluate(ui, "document.activeElement.id === 'page-find'"));
    await evaluate(ui, "document.getElementById('page-find').value = 'horizon'; document.getElementById('page-find').dispatchEvent(new Event('input', { bubbles: true }))");
    await wait(() => !shell.state().pageTools.searching && shell.state().pageTools.matches === 4);
    assert.equal(await evaluate(ui, "document.getElementById('page-results').textContent"), '1 of 4 matches');
    await find(a, 'horizon', 4); // includes a cross-origin frame
    assert.equal(shell.state().pageTools.activeMatch, 1);
    await key(ui, 'Enter'); await wait(() => shell.state().pageTools.activeMatch === 2);
    await key(ui, 'F3'); await wait(() => shell.state().pageTools.activeMatch === 3);
    await key(ui, 'F3', ['shift']); await wait(() => shell.state().pageTools.activeMatch === 2);
    await command({ action: 'page-find-next', id: a.id, forward: false }); await wait(() => shell.state().pageTools.activeMatch === 1);
    await command({ action: 'page-find-next', id: a.id, forward: false }); await wait(() => shell.state().pageTools.activeMatch === 4);
    await key(ui, 'F', ['control']);
    assert.equal(shell.state().pageTools.activeMatch, 4, 'Ctrl+F must focus the current query without advancing its match');
    await find(a, 'Horizon', 1, true);
    await find(a, 'missing phrase', 0);
    await find(a, '<img src=x onerror=alert(1)>', 1);
    assert.equal(await evaluate(ui, "document.querySelector('#page-tools-panel img') === null"), true);
    await find(a, '', 0);
    pass('Ctrl+F, Enter, F3 and Shift+F3 use native matches, frames, case sensitivity, wrapping and literal text safely');

    stage = 'rapid queries and stale results';
    await command({ action: 'page-find', id: a.id, query: 'horizon', matchCase: false });
    await find(a, 'HORIZON', 1, true);
    // A late result from a superseded request must never overwrite the final counter.
    a.contents.emit('found-in-page', {}, { requestId: -1, matches: 999, activeMatchOrdinal: 999, finalUpdate: true });
    assert.equal(shell.state().pageTools.matches, 1);
    await key(ui, 'Escape');
    await wait(() => !shell.state().pageToolsPanelOpen);
    assert.equal(shell.state().pageTools.matches, 0);
    await key(a.contents, 'F3'); await wait(() => shell.state().pageTools.matches === 1);
    await visit(a, target);
    assert.equal(shell.state().pageTools.query, '');
    pass('superseded results are ignored; Escape clears selection, F3 resumes and real navigation clears the query');

    stage = 'zoom isolation';
    await key(a.contents, '=', ['control']);
    assert.equal(Math.round(a.contents.getZoomFactor() * 100), 110);
    assert.equal(a.contents.getZoomMode(), 'isolated');
    const b = shell.tabs.createTab(profile); await visit(b, target);
    assert.equal(b.contents.getZoomFactor(), 1);
    assert.equal(ui.getZoomFactor(), 1);
    await assert.rejects(command({ action: 'page-zoom', id: a.id, direction: 'in' }), /active owned tab/);
    await assert.rejects(command({ action: 'page-find', id: 999999, query: 'x', matchCase: false }), /active owned tab/);
    shell.tabs.activate(a.id);
    assert.equal(Math.round(a.contents.getZoomFactor() * 100), 110);
    await visit(a, `${fixture.origin('cdn')}/annoyance.html?t=zoom-nav`);
    assert.equal(Math.round(a.contents.getZoomFactor() * 100), 110);
    await key(a.contents, '-', ['control']); assert.equal(Math.round(a.contents.getZoomFactor() * 100), 100);
    for (let i = 0; i < 22; i++) await command({ action: 'page-zoom', id: a.id, direction: 'in' });
    assert.equal(Math.round(a.contents.getZoomFactor() * 100), 500);
    for (let i = 0; i < 22; i++) await command({ action: 'page-zoom', id: a.id, direction: 'out' });
    assert.equal(Math.round(a.contents.getZoomFactor() * 100), 25);
    await key(a.contents, '0', ['control']); assert.equal(a.contents.getZoomFactor(), 1);
    await visit(a, target);
    await command({ action: 'page-zoom', id: a.id, direction: 'in' });
    a.contents.sendInputEvent({ type: 'mouseDown', x: 20, y: 20, button: 'left', clickCount: 1 });
    a.contents.sendInputEvent({ type: 'mouseUp', x: 20, y: 20, button: 'left', clickCount: 1 });
    await delay(100);
    await a.contents.executeJavaScript(`void window.open(${JSON.stringify(`${fixture.origin('site')}/popup.html?t=tools-popup`)})`, true);
    await wait(() => shell.tabs.all.some((tab) => tab.openerId === a.id));
    const popup = shell.tabs.all.find((tab) => tab.openerId === a.id)!;
    await wait(() => !popup.contents.isLoading());
    assert.equal(popup.contents.getZoomMode(), 'isolated');
    assert.equal(popup.contents.getZoomFactor(), 1);
    assert.equal(fixture.seen('tools-popup', 'ads').length, 0);
    await shell.tabs.closeTab(popup.id); shell.tabs.activate(a.id);
    await command({ action: 'page-zoom', id: a.id, direction: 'reset' });
    pass('zoom shortcuts are bounded to 25–500%, isolated from same-origin tabs and chrome, and survive navigation');

    stage = 'tab-local queries and IPC isolation';
    await visit(a, target); await command({ action: 'page-tools-panel', open: true }); await find(a, 'horizon', 4);
    await command({ action: 'activate', id: b.id });
    assert.equal(shell.state().pageTools.query, ''); assert.equal(shell.state().pageToolsPanelOpen, false);
    await command({ action: 'activate', id: a.id });
    await command({ action: 'page-tools-panel', open: true });
    await wait(() => shell.state().pageTools.matches === 4);
    assert.equal(await evaluate(a.contents, "typeof window.horizon + '|' + typeof require"), 'undefined|undefined');
    const dormant = shell.tabs.createTab(profile, { restore: { url: `${fixture.origin('site')}/page-tools.html?t=dormant-tools`, title: 'Saved' }, activate: false });
    shell.tabs.activate(dormant.id, false);
    await command({ action: 'page-tools-panel', open: true });
    await command({ action: 'page-find', id: dormant.id, query: 'horizon', matchCase: false });
    await command({ action: 'page-zoom', id: dormant.id, direction: 'in' });
    await delay(200);
    assert.equal(shell.state().pageTools.available, false);
    assert.equal(fixture.seen('dormant-tools').length, 0);
    await shell.tabs.closeTab(dormant.id);
    pass('queries belong to their tab, privileged commands reject stale/foreign IDs and dormant tabs stay unrequested');

    stage = 'media continuity'; shell.tabs.activate(a.id); await visit(a, target);
    await a.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => a.contents.isCurrentlyAudible());
    const marker = await evaluate<number>(a.contents, 'window.pageMarker');
    const documentCount = fixture.seen('tools').filter((r) => r.path === '/page-tools.html').length;
    await command({ action: 'page-tools-panel', open: true }); await find(a, 'horizon', 4);
    await command({ action: 'page-zoom', id: a.id, direction: 'in' });
    await command({ action: 'activate', id: b.id }); await delay(300);
    assert.equal(a.contents.isCurrentlyAudible(), true);
    assert.equal(await evaluate(a.contents, 'window.pageMarker'), marker);
    assert.equal(await evaluate(a.contents, "document.querySelector('audio').paused"), false);
    assert.equal(fixture.seen('tools').filter((r) => r.path === '/page-tools.html').length, documentCount);
    assert.equal(fixture.seen('tools', 'ads').length, 0);
    await wait(async () => await evaluate(a.contents, "getComputedStyle(document.querySelector('#ad-banner')).display === 'none'"));
    pass('find, zoom and tab switching preserve started audio and document identity while Shield still blocks and hides ads');

    stage = 'private tools';
    privateProfile = createPrivateProfile(shield); privateShell = new BrowserShell(ROOT, privateProfile, status);
    await privateShell.open(target); await wait(() => !privateShell!.tabs.active!.contents.isLoading());
    const p = privateShell.tabs.active!;
    await privateShell.command({ action: 'page-tools-panel', open: true });
    await privateShell.command({ action: 'page-find', id: p.id, query: 'horizon', matchCase: false });
    await wait(() => !privateShell!.state().pageTools.searching && privateShell!.state().pageTools.matches === 4);
    assert.equal(p.contents.getZoomFactor(), 1);
    await privateShell.command({ action: 'page-zoom', id: p.id, direction: 'in' });
    assert.equal(Math.round(p.contents.getZoomFactor() * 100), 110);
    privateShell.window.destroy(); await wait(() => p.contents.isDestroyed());
    await disposePrivateProfile(privateProfile); privateProfile = undefined;
    pass('private sessions have native search and independent zoom without persistent tool state');

    stage = 'lifecycle';
    const contents: WebContents[] = [];
    for (let i = 0; i < 12; i++) {
      const tab = shell.tabs.createTab(profile); contents.push(tab.contents);
      assert.equal(tab.contents.listenerCount('found-in-page'), 1);
      await shell.tabs.closeTab(tab.id);
    }
    assert.ok(contents.every((c) => c.isDestroyed() && c.listenerCount('found-in-page') === 0 && c.listenerCount('zoom-changed') === 0));
    pass('repeated tab creation and destruction removes native search and zoom listeners');

    stage = 'minimum window panel'; shell.tabs.activate(a.id);
    shell.window.setContentSize(640, 400); await command({ action: 'page-tools-panel', open: true });
    await find(a, 'horizon', 4); await delay(300);
    assert.equal(await evaluate(ui, `['shield', 'downloads', 'bookmarks', 'history', 'page-tools'].every(id => {
      const rect = document.getElementById(id).getBoundingClientRect(); return rect.left >= 0 && rect.right <= innerWidth;
    })`), true, 'all toolbar panel buttons must remain reachable at minimum width');
    assert.equal(await evaluate(ui, `(() => {
      const panel = document.getElementById('page-tools-panel'); const rect = panel.getBoundingClientRect();
      document.getElementById('page-zoom-reset').focus();
      const button = document.getElementById('page-zoom-reset').getBoundingClientRect();
      return rect.left >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight && button.bottom <= innerHeight;
    })()`), true);
    await captureArtifact(ui, path.join(ROOT, 'test-results/page-tools-minimum.png'));
    pass('the find/zoom panel stays within a 640×400 content area and keyboard focus scrolls its controls into view');
  } finally {
    if (privateShell && !privateShell.window.isDestroyed()) privateShell.window.destroy();
    if (privateProfile) { await delay(200); await disposePrivateProfile(privateProfile); }
    shell.window.destroy(); await fixture.stop();
    // Electron may retain profile file handles until process exit. Leave isolated
    // fixture files for inspection rather than masking a result with cleanup errors.
  }
  console.log(`Page tools summary: ${results.length} PASS`);
}
void run().then(() => app.exit(0)).catch((error: unknown) => { console.error(`FAIL [page-tools] ${stage}`, error); app.exit(1); });
