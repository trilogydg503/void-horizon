import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile, type BrowsingProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { INSPECTOR_CAPACITY } from '../../src/main/shield/inspector';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserCommand, BrowserState, ShieldStatus } from '../../src/shared/browser';
import { captureArtifact } from '../capture';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-inspector-'));
app.setPath('userData', path.join(temporary, 'profile'));
app.on('window-all-closed', () => undefined);
let stage = 'startup';
const results: string[] = [];
process.on('uncaughtException', (error) => { console.error(stage, error); app.exit(1); });
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 15000;
  while (Date.now() < end) { if (await predicate()) return; await delay(40); }
  throw new Error(`Timed out: ${stage}`);
}
async function evaluate<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }
function pass(name: string): void { results.push(name); console.log(`PASS [inspector] ${name}`); stage = name; }
async function key(contents: WebContents, value: string, shift = false): Promise<void> {
  contents.focus(); const modifiers: Array<'shift'> = shift ? ['shift'] : [];
  contents.sendInputEvent({ type: 'keyDown', keyCode: value, modifiers });
  if (value === 'Enter' || value === 'Space') contents.sendInputEvent({ type: 'char', keyCode: value === 'Enter' ? '\r' : ' ', modifiers });
  contents.sendInputEvent({ type: 'keyUp', keyCode: value, modifiers }); await delay(120);
}

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start();
  const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'Fixture', version: 'test' }], detail: '' };
  const profile = createNormalProfile(shield, 'persist:inspector');
  const shell = new BrowserShell(ROOT, profile, status);
  const other = new BrowserShell(ROOT, profile, status);
  let privateProfile: BrowsingProfile | undefined, privateShell: BrowserShell | undefined;
  const ui = shell.ui.webContents;
  const command = (payload: BrowserCommand): Promise<BrowserState> => evaluate(ui, `window.horizon.command(${JSON.stringify(payload)})`);
  const capture = async (owner: BrowserShell): Promise<void> => {
    await owner.command({ action: 'shield-panel', open: true }); await owner.command({ action: 'inspector-open', open: true });
  };
  const requests = async (contents: WebContents, tag: string, count = 1, blocked = true): Promise<void> => {
    const urls = Array.from({ length: count }, (_, i) => `${fixture.origin('cdn')}/ok.png?t=${tag}&token=PRIVATE_QUERY_${i}#PRIVATE_FRAGMENT`);
    if (blocked) urls.push(`${fixture.origin('ads')}/PRIVATE_PATH/ad.js?t=${tag}&token=PRIVATE_QUERY#PRIVATE_FRAGMENT`);
    await evaluate(contents, `Promise.allSettled(${JSON.stringify(urls)}.map(url => fetch(url, {mode:'no-cors',cache:'no-store'}))).then(() => undefined)`);
  };
  try {
    await shell.open(`${fixture.origin('site')}/page-tools.html?t=inspector-media`); shell.window.show();
    const tab = shell.tabs.active!;
    const scale = await evaluate<number>(ui, 'devicePixelRatio');
    const requestedScale = app.commandLine.getSwitchValue('force-device-scale-factor');
    if (requestedScale) assert.equal(scale, Number(requestedScale));
    await wait(() => !tab.contents.isLoading());
    assert.equal(shell.state().inspector.open, false); assert.deepEqual(shell.state().inspector.entries, []);
    await assert.rejects(command({ action: 'inspector-open', open: true }), /Open Horizon Shield first/);
    assert.equal(await evaluate(tab.contents, 'typeof window.horizon + "|" + typeof require'), 'undefined|undefined');
    pass('capture defaults off; only the owned trusted UI can control it with Shield open');

    await tab.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => tab.contents.isCurrentlyAudible());
    const marker = await evaluate(tab.contents, 'window.pageMarker');
    const documents = fixture.seen('inspector-media').filter((request) => request.path === '/page-tools.html').length;
    await capture(shell);
    const stopThrowing = profile.pipeline.addObserver(() => { throw new Error('Deliberate observer failure'); });
    await requests(tab.contents, 'inspector-first'); stopThrowing();
    await wait(() => shell.state().inspector.entries.some((entry) => entry.action === 'block'));
    const first = shell.state().inspector;
    assert.equal(fixture.seen('inspector-first', 'ads').length, 0);
    assert.equal(fixture.seen('inspector-first', 'cdn').length, 1);
    assert.ok(first.entries.some((entry) => entry.action === 'allow' && entry.type === 'xhr'));
    assert.ok(first.entries.some((entry) => entry.action === 'block' && entry.rule === '||ads.localhost^'));
    assert.equal(JSON.stringify(first).includes('PRIVATE_'), false);
    await wait(async () => (await evaluate<string>(ui, "document.getElementById('inspector-entries').textContent")).includes('||ads.localhost^'));
    assert.equal(await evaluate(ui, "document.getElementById('inspector-content').textContent.includes('Matching list: unavailable')"), true);
    await evaluate(ui, "document.getElementById('inspector-entries').scrollIntoView({block:'end'})");
    await captureArtifact(ui, path.join(ROOT, `test-results/inspector-${scale}-entries.png`));
    pass('real allowed traffic reaches the server; blocked traffic does not, even with a throwing observer; rule and redacted rows render honestly');

    stage = 'pause and clear';
    await command({ action: 'inspector-pause', paused: true });
    const blockedBefore = shell.state().blockedTotal;
    const pausedEntries = shell.state().inspector.entries;
    await requests(tab.contents, 'inspector-paused');
    assert.deepEqual(shell.state().inspector.entries, pausedEntries);
    assert.equal(shell.state().blockedTotal, blockedBefore + 1); assert.equal(fixture.seen('inspector-paused', 'ads').length, 0);
    await command({ action: 'inspector-clear' });
    assert.equal(shell.state().inspector.entries.length, 0); assert.equal(shell.state().inspector.paused, true);
    assert.equal(shell.state().blockedTotal, blockedBefore + 1);
    await command({ action: 'inspector-pause', paused: false });
    await requests(tab.contents, 'inspector-cap', INSPECTOR_CAPACITY + 15, false);
    assert.equal(fixture.seen('inspector-cap', 'cdn').length, INSPECTOR_CAPACITY + 15);
    const capped = shell.state().inspector;
    assert.equal(capped.entries.length, INSPECTOR_CAPACITY); assert.equal(capped.dropped, 15);
    assert.equal(shell.state().blockedTotal, blockedBefore + 1);
    await wait(async () => await evaluate(ui, "document.querySelectorAll('#inspector-entries li').length === 200"));
    pass('pause and Clear leave protection/counters intact; 215 real requests evict exactly 15 old records at the 200-entry cap');

    stage = 'keyboard and narrow geometry';
    shell.window.setContentSize(640, 400); await delay(200);
    await evaluate(ui, "document.getElementById('inspector-pause').focus()"); await key(ui, 'Space');
    await wait(() => shell.state().inspector.paused);
    await key(ui, 'Tab');
    assert.equal(await evaluate(ui, 'document.activeElement.id'), 'inspector-clear');
    assert.equal(await evaluate(ui, `(() => { const p=document.getElementById('shield-panel').getBoundingClientRect(); const b=document.activeElement.getBoundingClientRect(); return p.left>=0&&p.right<=innerWidth&&p.bottom<=innerHeight&&b.top>=p.top&&b.bottom<=p.bottom; })()`), true);
    await key(ui, 'Enter'); assert.equal(shell.state().inspector.entries.length, 0);
    await key(ui, 'Tab'); assert.equal(await evaluate(ui, 'document.activeElement.id'), 'shield-close');
    await key(ui, 'Tab', true); assert.equal(await evaluate(ui, 'document.activeElement.id'), 'inspector-clear');
    await captureArtifact(ui, path.join(ROOT, `test-results/inspector-${scale}-minimum.png`));
    await key(ui, 'Escape');
    await wait(async () => !shell.state().panelOpen && await evaluate(ui, 'document.activeElement.id === "shield"'));
    assert.equal(shell.state().inspector.open, false); assert.deepEqual(shell.state().inspector.entries, []);
    await requests(tab.contents, 'inspector-closed'); assert.deepEqual(shell.state().inspector.entries, []);
    pass('native Space/Enter and Tab wrapping reach inspector controls at 640×400; Escape returns focus and clears/stops capture');

    stage = 'shared profile ownership';
    await capture(shell); await requests(tab.contents, 'inspector-owned');
    const owned = shell.state().inspector.entries;
    await other.open(`${fixture.origin('site')}/basic.html?t=inspector-other`); await capture(other);
    const otherTab = other.tabs.active!; await wait(() => !otherTab.contents.isLoading());
    await requests(otherTab.contents, 'inspector-foreign');
    assert.deepEqual(shell.state().inspector.entries, owned);
    assert.ok(other.state().inspector.entries.every((entry) => entry.tabId === otherTab.id));
    assert.ok(shell.state().inspector.entries.every((entry) => entry.tabId === tab.id));
    await command({ action: 'downloads-panel', open: true });
    assert.equal(shell.state().inspector.open, false); assert.deepEqual(shell.state().inspector.entries, []);
    pass('same-profile windows retain only their owned tabs; switching panels purges capture');

    stage = 'exception decisions'; await capture(shell);
    await command({ action: 'shield-site', id: tab.id, enabled: false }); await requests(tab.contents, 'inspector-exception');
    assert.equal(fixture.seen('inspector-exception', 'ads').length, 1);
    assert.ok(shell.state().inspector.entries.every((entry) => entry.action === 'exception'));
    await command({ action: 'shield-site', id: tab.id, enabled: true }); await requests(tab.contents, 'inspector-protected');
    assert.equal(fixture.seen('inspector-protected', 'ads').length, 0);
    assert.ok(shell.state().inspector.entries.some((entry) => entry.action === 'block'));
    pass('explicit site Off produces exception decisions and reaches the server; restoring protection blocks immediately');

    stage = 'private isolation';
    privateProfile = createPrivateProfile(shield); privateShell = new BrowserShell(ROOT, privateProfile, status);
    await privateShell.open(`${fixture.origin('site')}/page-tools.html?t=inspector-private`);
    const privateTab = privateShell.tabs.active!; await wait(() => !privateTab.contents.isLoading()); await capture(privateShell);
    const normalBefore = shell.state().inspector.entries;
    await requests(privateTab.contents, 'inspector-private-detail');
    assert.equal(privateShell.state().inspector.private, true);
    assert.ok(privateShell.state().inspector.entries.length >= 2);
    assert.ok(privateShell.state().inspector.entries.every((entry) => entry.tabId === privateTab.id));
    assert.deepEqual(shell.state().inspector.entries, normalBefore);
    assert.equal(fixture.seen('inspector-private-detail', 'ads').length, 0);
    privateShell.window.destroy(); await wait(() => privateTab.contents.isDestroyed());
    assert.deepEqual(privateShell.state().inspector.entries, []);
    await disposePrivateProfile(privateProfile); privateProfile = undefined; privateShell = undefined;
    pass('private capture is independent, redacted and erased on window destruction before ephemeral session disposal');

    stage = 'popup disposal and media';
    shell.tabs.activate(tab.id); await capture(shell); await requests(tab.contents, 'inspector-popup-before');
    tab.contents.sendInputEvent({ type: 'mouseDown', x: 20, y: 20, button: 'left', clickCount: 1 });
    tab.contents.sendInputEvent({ type: 'mouseUp', x: 20, y: 20, button: 'left', clickCount: 1 });
    await tab.contents.executeJavaScript(`void window.open(${JSON.stringify(`${fixture.origin('site')}/popup.html?t=inspector-popup`)})`, true);
    await wait(() => shell.tabs.all.some((item) => item.openerId === tab.id));
    const popup = shell.tabs.all.find((item) => item.openerId === tab.id)!; await wait(() => !popup.contents.isLoading());
    assert.equal(shell.state().inspector.open, false); assert.deepEqual(shell.state().inspector.entries, []);
    assert.equal(fixture.seen('inspector-popup', 'ads').length, 0);
    await shell.tabs.closeTab(popup.id); shell.tabs.activate(tab.id);
    assert.equal(tab.contents.isCurrentlyAudible(), true);
    assert.equal(await evaluate(tab.contents, 'window.pageMarker'), marker);
    assert.equal(await evaluate(tab.contents, "document.querySelector('audio').paused"), false);
    assert.equal(fixture.seen('inspector-media').filter((request) => request.path === '/page-tools.html').length, documents);
    pass('a protected popup closes/purges the hidden inspector; all controls and captures preserve started audio and document identity');

    stage = 'documents frames redirects and sockets';
    await other.command({ action: 'inspector-clear' });
    const beforeReload = fixture.seen('inspector-other', 'cdn').length;
    await other.command({ action: 'reload' }); await wait(() => !otherTab.contents.isLoading());
    await wait(() => other.state().inspector.entries.some((entry) => entry.type === 'webSocket'));
    const reloadEntries = other.state().inspector.entries;
    for (const type of ['mainFrame', 'subFrame', 'webSocket', 'script', 'image'])
      assert.ok(reloadEntries.some((entry) => entry.type === type), type);
    assert.equal(fixture.seen('inspector-other', 'ads').length, 0);
    assert.ok(fixture.seen('inspector-other', 'cdn').length > beforeReload);
    assert.ok(reloadEntries.some((entry) => entry.type === 'webSocket' && entry.action === 'block'));
    assert.ok(reloadEntries.some((entry) => entry.type === 'webSocket' && entry.action === 'allow'));
    assert.equal(shell.state().inspector.entries.length, 0);
    assert.equal(tab.contents.isCurrentlyAudible(), true);
    pass('explicit reload captures document/frame/image/script/WebSocket decisions and still blocks redirect targets at the server');

    stage = 'repeated window disposal';
    const observerCount = (profile.pipeline as unknown as { observers: Set<unknown> }).observers.size;
    for (let i = 0; i < 5; i++) {
      const repeated = new BrowserShell(ROOT, profile, status); await repeated.open(); await capture(repeated);
      repeated.window.destroy(); assert.deepEqual(repeated.state().inspector.entries, []);
      assert.equal((profile.pipeline as unknown as { observers: Set<unknown> }).observers.size, observerCount);
    }
    pass('repeated inspector/window creation leaves no observer accumulation and disposed windows retain no records');
  } finally {
    if (privateShell && !privateShell.window.isDestroyed()) privateShell.window.destroy();
    if (privateProfile) { await delay(200); await disposePrivateProfile(privateProfile); }
    shell.window.destroy(); other.window.destroy(); await fixture.stop();
  }
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/inspector-results.json'), JSON.stringify({ results, environment: process.versions }, null, 2));
  console.log(`Inspector summary: ${results.length} PASS`);
}
void run().then(() => app.exit(0)).catch((error: unknown) => { console.error(`FAIL [inspector] ${stage}`, error); app.exit(1); });
