/** Real bundled YouTube rules with hostname-only translation to disposable loopback origins. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { listenLoopback } from '../fixtures/loopback';
import { app, WebContentsView, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { initializeShield } from '../../src/main/shield/startup';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab, WEBSITE_WEB_PREFERENCES, type Tab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { disableNativeOcclusionForTests } from '../harness';
import { FixtureServer } from '../fixtures/server';

const ROOT = path.join(__dirname, '../../..');
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-youtube-')));
app.on('window-all-closed', () => undefined);
const results: string[] = [];
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 10_000;
  while (Date.now() < end) { if (await check()) return; await delay(50); }
  throw new Error('YouTube fixture wait timed out');
}
async function evaluate<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }
function pass(name: string): void { results.push(name); console.log(`PASS [youtube] ${name}`); }

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const startup = await initializeShield(ROOT, () => assert.fail('bundled protection must initialize'));
  assert.ok(startup?.strict);
  const sets = (strict: boolean, withoutAds = false): HorizonShield => HorizonShield.fromLists(startup.records
    .filter((record) => (strict || !record.strictOnly) && (!withoutAds || record.name !== 'easylist'))
    // Ghostery's path anchors include the authority separator: permit the fixture's
    // random port. Real-host production rules are checked independently above.
    .map((record) => ({ name: record.name, text: record.text.replaceAll('||youtube.com/', '||youtube.localhost^*/').replaceAll('youtube.com', 'youtube.localhost') })));
  const balanced = sets(false), strict = sets(true), disabled = sets(false, true);
  // Independently prove the production engines recognize real hosts and keep video APIs allowed.
  for (const shield of [startup.shield, startup.strict.shield]) {
    assert.match(shield.cosmeticsFor('https://www.youtube.com/watch', undefined).styles, /ytd-ad-slot-renderer/);
    assert.doesNotMatch(shield.cosmeticsFor('https://www.youtube.com.attacker.test/watch', undefined).styles, /ytd-ad-slot-renderer/);
    for (const [route, action] of [['/youtubei/v1/player/ad_break', 'block'], ['/youtubei/v1/player', 'allow'], ['/youtubei/v1/next', 'allow']] as const) {
      const frame = { origin: 'https://www.youtube.com', parent: null };
      const details = { id: 1, url: `https://www.youtube.com${route}`, method: 'GET', resourceType: 'xhr', referrer: '', timestamp: 0, uploadData: [], frame } as unknown as Electron.OnBeforeRequestListenerDetails;
      assert.equal(shield.decide(details).action, action);
    }
  }
  pass('real YouTube host CSS/ad-break rules match; lookalike host and legitimate player/next APIs stay unblocked');
  const audioFixture = new FixtureServer(); await audioFixture.start();
  const requests: { token: string; host: string; route: string }[] = [];
  let port = 0;
  const origin = (host = 'www.youtube.localhost'): string => `http://${host}:${port}`;
  const sponsor = '<div class="ytd-watch-flexy"><div class="ytd-watch-next-secondary-results-renderer"><ytd-ad-slot-renderer id="sponsor" class="ytd-watch-next-secondary-results-renderer">Sponsored</ytd-ad-slot-renderer></div></div>';
  const server = http.createServer((request, response) => {
    const url = new URL(request.url!, `http://${request.headers.host}`), token = url.searchParams.get('t') ?? '';
    requests.push({ token, host: url.hostname, route: url.pathname });
    response.setHeader('cache-control', 'no-store');
    if (url.pathname.startsWith('/youtubei/')) {
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify({ videoDetails: { title: 'Legitimate fixture video' }, adPlacements: ['fixture-ad-decision'], streamingData: { url: 'fixture-only' } })); return;
    }
    response.setHeader('content-type', 'text/html');
    if (token.startsWith('csp')) response.setHeader('content-security-policy', "style-src 'none'");
    const frame = url.pathname === '/frame';
    response.end(`<!doctype html><title>YouTube fixture</title>${sponsor}<button id="legitimate">Video control</button>
      ${frame ? '' : `<iframe src="${origin('m.youtube.localhost')}/frame?t=${token}-frame"></iframe><iframe src="${origin('other.localhost')}/frame?t=${token}-other"></iframe>
      <audio loop src="${audioFixture.origin('cdn')}/tone.wav"></audio>`}
      <script>window.marker = Math.random(); window.done = false;
      Promise.allSettled([fetch('/youtubei/v1/player/ad_break?t=${token}'), fetch('/youtubei/v1/next?t=${token}'),
      fetch('/youtubei/v1/player?t=${token}').then(r=>r.json()).then(r=>window.playerDecision=r)])
      .then(()=>window.done=true);</script>`);
  });
  await listenLoopback(server); port = (server.address() as AddressInfo).port;
  const normal = createNormalProfile(balanced, 'persist:youtube-fixture');
  normal.pipeline.configureModes(startup.status, { shield: strict, status: startup.strict.status });
  const privateProfile = createPrivateProfile(balanced);
  normal.pipeline.copyProtectionTo(privateProfile.pipeline);
  const shell = new BrowserShell(ROOT, normal, startup.status);
  const privateShell = new BrowserShell(ROOT, privateProfile, startup.status);
  const seen = (token: string, route: string): boolean => requests.some((item) => item.token === token && item.route === route);
  const load = async (owner: BrowserShell, token: string, tab = owner.tabs.active!): Promise<Tab> => {
    await owner.tabs.navigate(tab, `${origin()}/watch?t=${token}`);
    await wait(async () => !tab.contents.isLoading() && await evaluate<boolean>(tab.contents, 'window.done === true'));
    await wait(() => tab.contents.mainFrame.frames.length === 2); await delay(300); return tab;
  };
  const hidden = async (tab: Tab, host: string): Promise<boolean> => {
    const frame = tab.contents.mainFrame.frames.find((item) => new URL(item.url).hostname === host)!;
    return await frame.executeJavaScript("getComputedStyle(document.getElementById('sponsor')).display === 'none'") as boolean;
  };
  try {
    await shell.open(); await privateShell.open();
    await wait(async () => evaluate<boolean>(shell.ui.webContents, "document.getElementById('shield').textContent.includes('EasyList')"));
    for (const [owner, mode, token] of [[shell, 'balanced', 'cold'], [shell, 'strict', 'strict'], [privateShell, 'balanced', 'private'], [privateShell, 'strict', 'private-strict']] as const) {
      owner.tabs.active!.profile.pipeline.setMode(mode);
      const tab = await load(owner, token);
      assert.equal(seen(token, '/youtubei/v1/player/ad_break'), false);
      assert.ok(seen(token, '/youtubei/v1/player')); assert.ok(seen(token, '/youtubei/v1/next'));
      assert.equal(await evaluate(tab.contents, "getComputedStyle(document.getElementById('sponsor')).display"), 'none');
      assert.equal(await hidden(tab, 'm.youtube.localhost'), true);
      assert.equal(await hidden(tab, 'other.localhost'), false);
      assert.equal(seen(`${token}-frame`, '/youtubei/v1/player/ad_break'), false);
      assert.equal(await evaluate(tab.contents, "getComputedStyle(document.getElementById('legitimate')).display === 'none'"), false);
      assert.deepEqual(await evaluate(tab.contents, 'window.playerDecision.adPlacements'), ['fixture-ad-decision']);
      assert.equal(await evaluate(tab.contents, 'typeof window.horizon + ":" + typeof require'), 'undefined:undefined');
      const child = tab.contents.mainFrame.frames.find((frame) => new URL(frame.url).hostname === 'm.youtube.localhost')!;
      assert.equal(await child.executeJavaScript('typeof window.horizon + ":" + typeof require + ":" + typeof process'), 'undefined:undefined:undefined');
      pass(`${token}: server-observed ad-break prevention, scoped top/frame CSS and usable controls; first-party ad decisions remain (known gap)`);
    }
    const csp = await load(shell, 'csp');
    assert.equal(await hidden(csp, 'm.youtube.localhost'), true);
    const cspChild = csp.contents.mainFrame.frames.find((frame) => new URL(frame.url).hostname === 'm.youtube.localhost')!;
    await cspChild.executeJavaScript("document.getElementById('sponsor').remove(); document.body.insertAdjacentHTML('beforeend', " + JSON.stringify(sponsor) + "); true");
    assert.equal(await hidden(csp, 'm.youtube.localhost'), true);
    const frameRequests = requests.length;
    await cspChild.executeJavaScript(`location.href = ${JSON.stringify(`${origin('other.localhost')}/frame?t=frame-navigate`)}; true`);
    await wait(() => requests.length > frameRequests && csp.contents.mainFrame.frames.some((frame) => frame.url.includes('frame-navigate'))); await delay(300);
    const changedFrame = csp.contents.mainFrame.frames.find((frame) => frame.url.includes('frame-navigate'))!;
    assert.notEqual(await changedFrame.executeJavaScript("getComputedStyle(document.getElementById('sponsor')).display"), 'none');
    pass('frame CSS works with restrictive page style CSP and late insertions; navigating to another site removes old hiding');
    normal.pipeline.exceptions.set('youtube.localhost', true);
    const excepted = await load(shell, 'excepted');
    assert.ok(seen('excepted', '/youtubei/v1/player/ad_break'));
    assert.equal(await hidden(excepted, 'm.youtube.localhost'), false);
    assert.notEqual(await evaluate(excepted.contents, "getComputedStyle(document.getElementById('sponsor')).display"), 'none');
    await load(privateShell, 'private-independent'); assert.equal(seen('private-independent', '/youtubei/v1/player/ad_break'), false);
    normal.pipeline.exceptions.clear();
    pass('top-site Off restores frame/page content and requests on explicit reload; private protection stays independent');
    const newTab = shell.tabs.createTab(normal);
    await load(shell, 'new', newTab); assert.equal(seen('new', '/youtubei/v1/player/ad_break'), false); assert.equal(await hidden(newTab, 'm.youtube.localhost'), true);
    const restored = shell.tabs.createTab(normal, { activate: false, restore: { url: `${origin()}/watch?t=restored`, title: 'Fixture saved tab' } });
    assert.equal(seen('restored', '/youtubei/v1/player'), false); shell.tabs.activate(restored.id);
    await wait(async () => !restored.contents.isLoading() && await evaluate<boolean>(restored.contents, 'window.done === true')); await delay(300);
    assert.equal(seen('restored', '/youtubei/v1/player/ad_break'), false); assert.equal(await hidden(restored, 'm.youtube.localhost'), true);
    pass('new and dormant-restored tabs receive frame cosmetics and protection before first requests');
    await evaluate(restored.contents, "history.pushState({}, '', '/watch?t=spa'); document.getElementById('sponsor').remove(); document.body.insertAdjacentHTML('beforeend', " + JSON.stringify(sponsor) + "); true");
    assert.equal(await evaluate(restored.contents, "getComputedStyle(document.getElementById('sponsor')).display"), 'none');
    pass('YouTube CSS remains effective for sponsored content inserted during SPA navigation');
    await restored.contents.executeJavaScript("document.querySelector('audio').play()", true); await wait(() => restored.contents.isCurrentlyAudible());
    const marker = await evaluate<number>(restored.contents, 'window.marker');
    const before = await evaluate<number>(restored.contents, "document.querySelector('audio').currentTime");
    normal.pipeline.replaceEngines({ shield: disabled, status: startup.status });
    await evaluate(restored.contents, "fetch('/youtubei/v1/player/ad_break?t=disabled').catch(()=>{}); true");
    await wait(() => seen('disabled', '/youtubei/v1/player/ad_break'));
    normal.pipeline.replaceEngines({ shield: balanced, status: startup.status }, { shield: strict, status: startup.strict.status });
    normal.pipeline.setMode('strict'); shell.tabs.activate(newTab.id); await delay(300); shell.tabs.activate(restored.id);
    assert.equal(await evaluate(restored.contents, 'window.marker'), marker); assert.equal(restored.contents.isCurrentlyAudible(), true);
    assert.ok(await evaluate<number>(restored.contents, "document.querySelector('audio').currentTime") > before);
    await evaluate(restored.contents, "fetch('/youtubei/v1/player/ad_break?t=rollback').catch(()=>{}); true"); await delay(300);
    assert.equal(seen('rollback', '/youtubei/v1/player/ad_break'), false);
    pass('list disable/rollback and mode/tab switches change new requests while document and background audio continue');
    await restored.contents.executeJavaScript("document.querySelector('audio').pause(); true"); await wait(() => !restored.contents.isCurrentlyAudible());
    await restored.contents.executeJavaScript("document.querySelector('audio').play()", true); await wait(() => restored.contents.isCurrentlyAudible());
    restored.contents.stop(); assert.equal(restored.contents.isCurrentlyAudible(), true);
    await shell.tabs.closeTab(restored.id); assert.equal(restored.contents.isDestroyed(), true);
    pass('explicit pause/play works; navigation Stop preserves started audio; close destroys the playing contents');
    const unowned = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: normal.session } });
    try {
      await unowned.webContents.loadURL(`${origin()}/watch?t=unowned`); await delay(400);
      const child = unowned.webContents.mainFrame.frames.find((item) => new URL(item.url).hostname === 'm.youtube.localhost')!;
      assert.equal(await child.executeJavaScript("getComputedStyle(document.getElementById('sponsor')).display === 'none'"), false);
      assert.equal(seen('unowned', '/youtubei/v1/player/ad_break'), false);
    } finally { unowned.webContents.close(); }
    pass('an unregistered contents in a protected session receives no cosmetic IPC authority; network blocking remains active');
  } catch (error: unknown) { console.error('YouTube fixture failure:', error); throw error; } finally {
    for (const owner of [shell, privateShell]) {
      const owned = owner.tabs.all.map((tab) => tab.contents), ui = owner.ui.webContents;
      owner.window.destroy(); await wait(() => ui.isDestroyed() && owned.every((contents) => contents.isDestroyed()));
    }
    await disposePrivateProfile(privateProfile);
    server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve())); await audioFixture.stop();
  }
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/youtube-results.json'), JSON.stringify({ passed: results.length, results, scope: 'real rules, translated loopback hostnames; no live YouTube ad-removal claim' }, null, 2));
  console.log(`YouTube fixture summary: ${results.length} PASS`); app.exit(0);
}
void run().catch((error: unknown) => { console.error(error); app.exit(1); });
