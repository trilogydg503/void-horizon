/** Actual document-start player-data prevention, with raw fixture-server negative controls. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, ipcMain, WebContentsView, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { applyShieldPreferences, PreferenceStore } from '../../src/main/preferences';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { initializeShield } from '../../src/main/shield/startup';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab, WEBSITE_WEB_PREFERENCES, type Tab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { disableNativeOcclusionForTests } from '../harness';
import { FixtureServer } from '../fixtures/server';
import { PlayerFixture } from '../fixtures/youtube-player';
import { PlayerPathTally } from './player-paths';

const ROOT = path.join(__dirname, '../../..');
applyAppHardening(); disableNativeOcclusionForTests(); registerUiScheme();
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-player-')));
app.on('window-all-closed', () => undefined);
const results: string[] = [];
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 10_000;
  while (Date.now() < end) { if (await check()) return; await delay(40); }
  throw new Error('Player fixture wait timed out');
}
async function js<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }
function pass(name: string): void { results.push(name); console.log(`PASS [player] ${name}`); }

async function run(): Promise<void> {
  await app.whenReady();
  const fixture = new PlayerFixture(); await fixture.start();
  const audio = new FixtureServer(); await audio.start();
  // Explicit test-bootstrap loopback policy, never a command-line production bypass.
  installCosmeticIpc(isWebsiteTab, [fixture.origin()]);
  const startup = await initializeShield(ROOT, () => assert.fail('bundled protection required'));
  assert.ok(startup?.strict);
  const make = (strict: boolean, ads = true): HorizonShield => HorizonShield.fromLists(startup.records
    .filter((record) => (strict || !record.strictOnly) && (ads || record.name !== 'easylist'))
    .map((record) => ({ name: record.title, text: record.text.replaceAll('||youtube.com/', '||youtube.localhost^*/').replaceAll('youtube.com', 'youtube.localhost') })));
  const balanced = make(false), strict = make(true), disabled = make(false, false);
  const normal = createNormalProfile(balanced, 'persist:player-fixture');
  normal.pipeline.configureModes(startup.status, { shield: strict, status: startup.strict.status });
  const privateProfile = createPrivateProfile(balanced); normal.pipeline.copyProtectionTo(privateProfile.pipeline);
  const paths = new PlayerPathTally();
  const stopPaths = normal.pipeline.addObserver((event) => {
    const url = new URL(event.url);
    // Test-only origin mapping after an exact fixture origin check.
    if (url.origin === fixture.origin()) paths.observe(`https://www.youtube.com${url.pathname}`, event.resourceType, event.decision.action);
  });
  const preferences = PreferenceStore.open(app.getPath('userData'));
  applyShieldPreferences(normal, preferences); // As main.ts does before any window or navigation.
  const shell = new BrowserShell(ROOT, normal, startup.status, preferences), privateShell = new BrowserShell(ROOT, privateProfile, startup.status);
  const ui = shell.ui.webContents;
  const command = (c: unknown): Promise<unknown> => js(ui, `window.horizon.command(${JSON.stringify(c)})`);
  const status = (): Promise<string> => js<string>(ui, "document.getElementById('youtube-ads-status').textContent");
  const load = async (owner: BrowserShell, token: string, tab = owner.tabs.active!): Promise<Tab> => {
    await owner.tabs.navigate(tab, `${fixture.origin()}/watch?t=${token}`);
    await wait(async () => !tab.contents.isLoading() && await js<boolean>(tab.contents, 'window.done===true')); await delay(200); return tab;
  };
  try {
    await shell.open(); await privateShell.open();
    // On by default since 2026-12-16 (owner decision): a fresh profile applies it before the first navigation.
    assert.equal(preferences.values.removeYouTubeVideoAds, true); assert.equal(normal.pipeline.removeYouTubeVideoAds, true);
    await command({ action: 'shield-panel', open: true });
    await wait(async () => /^On\..*ad-blocker warning/.test(await status()));
    // Off (BUG-128): ads stay in player data; network and cosmetic protection are unchanged.
    await command({ action: 'youtube-video-ads', enabled: false });
    await wait(() => !preferences.values.removeYouTubeVideoAds && !normal.pipeline.removeYouTubeVideoAds);
    await command({ action: 'shield-panel', open: false });
    assert.equal(ipcMain.listenerCount('horizon:youtube-player-counts'), 0, 'production wiring accepts no diagnostic counts');
    assert.equal(ipcMain.listenerCount('horizon:youtube-player-playability'), 0, 'production wiring accepts no diagnostic report');
    const defaultTab = await load(shell, 'default-off');
    assert.equal(await js(defaultTab.contents, 'window.firstHasAd'), true);
    for (const phase of ['initial', 'fetch', 'xhr', 'json-xhr']) assert.ok(fixture.seen(`default-off-${phase}`), phase);
    assert.equal(await js(defaultTab.contents, "getComputedStyle(document.getElementById('sponsor')).display"), 'none');
    assert.ok(paths.snapshot().some((row) => row.route === 'player' && row.action === 'allow' && row.count >= 3));
    assert.equal(fixture.seen('default-off', '/youtubei/v1/player/ad_break'), false);
    pass('YT-1 aggregate path observer sees real player requests while the existing ad-break rule still prevents server receipt');
    // The Shield panel checkbox (keyboard) turns it on, saves it and applies without a reload.
    const defaultMarker = await js<number>(defaultTab.contents, 'window.pageMarker');
    await command({ action: 'shield-panel', open: true });
    await wait(async () => /^Off\./.test(await status()));
    assert.equal(await js(ui, "document.getElementById('youtube-ads').disabled"), false);
    ui.focus(); await js(ui, "document.getElementById('youtube-ads').focus()");
    ui.sendInputEvent({ type: 'keyDown', keyCode: 'Space' }); ui.sendInputEvent({ type: 'keyUp', keyCode: 'Space' });
    await wait(() => preferences.values.removeYouTubeVideoAds && normal.pipeline.removeYouTubeVideoAds);
    await wait(async () => /^On\..*ad-blocker warning/.test(await status()));
    assert.equal((JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'preferences.json'), 'utf8')) as { removeYouTubeVideoAds: boolean }).removeYouTubeVideoAds, true);
    await delay(100);
    assert.equal((await js<{ hasAd: boolean }>(defaultTab.contents, "window.decide('/youtubei/v1/player','default-on-live')")).hasAd, false);
    assert.equal(fixture.seen('default-on-live'), false); assert.equal(await js(defaultTab.contents, 'window.pageMarker'), defaultMarker);
    await command({ action: 'shield-panel', open: false });
    // A private window copies the choice when it opens (browser-windows.ts calls copyProtectionTo then);
    // one already open keeps its own copy. The open one is then set as a newly opened window would be.
    assert.equal(privateProfile.pipeline.removeYouTubeVideoAds, false);
    const laterPrivate = createPrivateProfile(balanced);
    try { normal.pipeline.copyProtectionTo(laterPrivate.pipeline); assert.equal(laterPrivate.pipeline.removeYouTubeVideoAds, true); }
    finally { await disposePrivateProfile(laterPrivate); }
    privateProfile.pipeline.setRemoveYouTubeVideoAds(true);
    pass('a fresh profile starts On; Off keeps player ad data (network/CSS unchanged); the panel checkbox saves On and applies live without reload; private windows copy it at open');
    for (const [owner, mode, token] of [[shell, 'balanced', 'normal'], [shell, 'strict', 'strict'], [privateShell, 'balanced', 'private'], [privateShell, 'strict', 'private-strict']] as const) {
      owner.tabs.active!.profile.pipeline.setMode(mode);
      const tab = await load(owner, token);
      assert.equal(await js(tab.contents, 'window.firstHasAd'), false, 'hook must precede the first inline script');
      for (const phase of ['initial', 'fetch', 'xhr', 'json-xhr']) assert.equal(fixture.seen(`${token}-${phase}`), false);
      assert.ok(fixture.seen(`${token}-fetch`, '/video-control'));
      assert.equal(fixture.seen(token, '/youtubei/v1/player/ad_break'), false);
      // Embedded frames retain isolation and network/CSS, but deliberately have no player hook.
      assert.ok(fixture.seen(`${token}-frame-initial`));
      assert.equal(await js(tab.contents, "getComputedStyle(document.getElementById('sponsor')).display"), 'none');
      assert.deepEqual(await js(tab.contents, '[typeof require,typeof process,typeof ipcRenderer,typeof window.horizon]'), ['undefined','undefined','undefined','undefined']);
      pass(`${token}: initial/fetch/text-XHR/JSON-XHR ad decisions prevent actual slot requests; legitimate content, CSS and network protection remain`);
    }
    const tab = shell.tabs.active!;
    const fetchResult = await js<{ hasAd: boolean; status: number; header: string; bodyUsed: boolean; legitimate: string; caption: string }>(tab.contents, "window.decide('/youtubei/v1/player','preserve')");
    assert.deepEqual(fetchResult, { hasAd: false, status: 200, header: 'application/json', bodyUsed: true, legitimate: 'legitimate', caption: 'caption' });
    assert.equal((await js<{ hasAd: boolean }>(tab.contents, "window.decide('/unrelated','unrelated')")).hasAd, true);
    assert.ok(fixture.seen('unrelated'));
    pass('Response metadata/body consumption/captions remain real; unrelated JSON endpoints are untouched');
    // Native Chromium can return different JSON objects across asynchronous reads.
    // Establish that behavior independently with no player hook before comparing.
    const nativeControl = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: normal.session } });
    let nativeIdentity: boolean;
    try {
      await nativeControl.webContents.loadURL(`${fixture.origin()}/frame?t=json-native-control`);
      const result = await js<{ same: boolean; hasAd: boolean }>(nativeControl.webContents, "window.jsonXhr('/youtubei/v1/player','json-native-control')");
      assert.equal(result.hasAd, true); assert.ok(fixture.seen('json-native-control'));
      nativeIdentity = result.same;
    } finally { nativeControl.webContents.close(); }
    const jsonResult = await js(tab.contents, "window.jsonXhr('/youtubei/v1/player','json-preserve')");
    assert.deepEqual(jsonResult, { hasAd: false, early: null, same: nativeIdentity, status: 200, header: 'application/json', textError: 'InvalidStateError', legitimate: 'legitimate', caption: 'caption' });
    assert.equal(fixture.seen('json-preserve'), false); assert.ok(fixture.seen('json-preserve', '/video-control'));
    assert.equal((await js<{ hasAd: boolean }>(tab.contents, "window.jsonXhr('/unrelated','json-unrelated',window.lastXhr)")).hasAd, true);
    assert.ok(fixture.seen('json-unrelated'));
    assert.equal((await js<{ hasAd: boolean }>(tab.contents, "window.jsonXhr('/youtubei/v1/next','json-reuse',window.lastXhr)")).hasAd, false);
    assert.equal(fixture.seen('json-reuse'), false);
    assert.equal(await js(tab.contents, "(()=>{const x=new XMLHttpRequest();x.open('GET','/youtubei/v1/player');x.responseType='json';x.send();x.abort();return x.readyState===0&&x.response===null;})()"), true);
    assert.equal(await js(tab.contents, "(()=>{try{Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype,'response').get.call({});return false;}catch(error){return error instanceof TypeError;}})()"), true);
    pass('native JSON-XHR preserves identity, loading/abort nulls, receiver/text errors, headers and captions; unrelated endpoints and reused requests stay native');
    normal.pipeline.exceptions.set('youtube.localhost', true);
    await load(shell, 'cold-off'); assert.equal(await js(tab.contents, 'window.firstHasAd'), true);
    assert.ok(fixture.seen('cold-off-initial')); assert.ok(fixture.seen('cold-off-fetch')); assert.ok(fixture.seen('cold-off-xhr')); assert.ok(fixture.seen('cold-off-json-xhr'));
    normal.pipeline.exceptions.set('youtube.localhost', false); await delay(100);
    assert.equal((await js<{ hasAd: boolean }>(tab.contents, "window.decide('/youtubei/v1/player','cold-on')")).hasAd, false);
    pass('cold site Off retains initial/fetch/text-XHR ad decisions; enabling resumes future pruning without reload');
    await js(tab.contents, `document.body.insertAdjacentHTML('beforeend', '<audio id="tone" loop src="${audio.origin('cdn')}/tone.wav"></audio>'); true`);
    await tab.contents.executeJavaScript("document.getElementById('tone').play()", true); await wait(() => tab.contents.isCurrentlyAudible());
    const marker = await js<number>(tab.contents, 'window.pageMarker'), before = await js<number>(tab.contents, "document.getElementById('tone').currentTime");
    normal.pipeline.exceptions.set('youtube.localhost', true); await delay(100);
    assert.equal((await js<{ hasAd: boolean }>(tab.contents, "window.decide('/youtubei/v1/player','off-live')")).hasAd, true); assert.ok(fixture.seen('off-live'));
    assert.equal((await js<{ hasAd: boolean }>(tab.contents, "window.jsonXhr('/youtubei/v1/player','json-off-live')")).hasAd, true); assert.ok(fixture.seen('json-off-live'));
    normal.pipeline.exceptions.set('youtube.localhost', false); await delay(100);
    assert.equal((await js<{ hasAd: boolean }>(tab.contents, "window.decide('/youtubei/v1/player','on-live')")).hasAd, false); assert.equal(fixture.seen('on-live'), false);
    assert.equal((await js<{ hasAd: boolean }>(tab.contents, "window.jsonXhr('/youtubei/v1/player','json-on-live')")).hasAd, false); assert.equal(fixture.seen('json-on-live'), false);
    // BUG-128: pruning no longer follows EasyList; only the setting (or Off for this site) stops it.
    normal.pipeline.replaceEngines({ shield: disabled, status: startup.status }); await delay(100);
    assert.equal((await js<{ hasAd: boolean }>(tab.contents, "window.decide('/youtubei/v1/player','list-off')")).hasAd, false);
    await command({ action: 'shield-panel', open: true }); await command({ action: 'youtube-video-ads', enabled: false });
    assert.equal(preferences.values.removeYouTubeVideoAds, false); await delay(100);
    assert.equal((await js<{ hasAd: boolean }>(tab.contents, "window.decide('/youtubei/v1/player','setting-off')")).hasAd, true); assert.ok(fixture.seen('setting-off'));
    await command({ action: 'youtube-video-ads', enabled: true }); await command({ action: 'shield-panel', open: false });
    normal.pipeline.replaceEngines({ shield: balanced, status: startup.status }, { shield: strict, status: startup.strict.status }); await delay(100);
    assert.equal((await js<{ hasAd: boolean }>(tab.contents, "window.decide('/youtubei/v1/player','rollback')")).hasAd, false);
    normal.pipeline.setMode('strict'); normal.pipeline.setMode('balanced'); await delay(100);
    await js(tab.contents, "history.pushState({},'', '/watch?t=spa');window.ytInitialPlayerResponse=window.makePlayer();true");
    assert.equal(await js(tab.contents, "Object.hasOwn(window.ytInitialPlayerResponse,'adSlots')"), false);
    // BUG-128: the real preload path, with no test mode, leaves the other two fields in place.
    assert.deepEqual(await js(tab.contents, "['adPlacements','playerAds'].filter((key)=>Object.hasOwn(window.ytInitialPlayerResponse,key))"), ['adPlacements', 'playerAds']);
    assert.equal(await js(tab.contents, 'window.pageMarker'), marker); assert.equal(tab.contents.isCurrentlyAudible(), true);
    assert.ok(await js<number>(tab.contents, "document.getElementById('tone').currentTime") > before);
    pass('live Off/on, EasyList disable (pruning kept), setting off/on, rollback, modes and SPA player assignments change future decisions without interrupting audio or reloading');
    shell.window.focus(); tab.contents.focus();
    const point = await js<{ x: number; y: number }>(tab.contents, "(()=>{const r=document.getElementById('pop').getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()");
    await wait(async () => tab.view.getVisible() && await js<boolean>(tab.contents, `document.elementFromPoint(${point.x},${point.y})?.id==='pop'`));
    const beforePopup = shell.tabs.all.length;
    for (let attempt = 0; attempt < 3; attempt++) {
      tab.contents.sendInputEvent({ type: 'mouseDown', x: point.x, y: point.y, button: 'left', clickCount: 1 });
      tab.contents.sendInputEvent({ type: 'mouseUp', x: point.x, y: point.y, button: 'left', clickCount: 1 });
      await delay(300);
      if (await js<number>(tab.contents, 'window.popupClicks') > 0) break;
    }
    assert.equal(await js(tab.contents, 'window.popupClicks'), 1, 'exactly one real page click must arrive');
    await wait(() => shell.tabs.all.length > beforePopup);
    const popup = shell.tabs.active!;
    await wait(async () => !popup.contents.isLoading() && await js<boolean>(popup.contents, 'window.done===true'));
    assert.equal(await js(popup.contents, 'window.firstHasAd'), false); assert.equal(fixture.seen('popup-initial'), false);
    assert.equal(popup.openerId, tab.id); assert.equal(tab.contents.isCurrentlyAudible(), true);
    await shell.tabs.closeTab(popup.id); shell.tabs.activate(tab.id);
    pass('native user-initiated popup receives the same early player protection before first scripts and preserves opener audio');
    const saved = shell.tabs.createTab(normal, { activate: false, restore: { url: `${fixture.origin()}/watch?t=restore`, title: 'Player fixture' } });
    assert.equal(fixture.seen('restore', '/youtubei/v1/player'), false); shell.tabs.activate(saved.id);
    await wait(async () => !saved.contents.isLoading() && await js<boolean>(saved.contents, 'window.done===true'));
    assert.equal(await js(saved.contents, 'window.firstHasAd'), false); assert.equal(fixture.seen('restore-initial'), false);
    shell.tabs.activate(tab.id); assert.equal(tab.contents.isCurrentlyAudible(), true);
    await shell.tabs.closeTab(saved.id);
    pass('dormant restored tabs install the early policy before first scripts; background audio continues across activation/close');
    const unowned = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: normal.session } });
    try {
      await unowned.webContents.loadURL(`${fixture.origin()}/watch?t=unowned`); await delay(200);
      assert.equal(await js(unowned.webContents, 'window.firstHasAd'), true); assert.ok(fixture.seen('unowned-initial'));
    } finally { unowned.webContents.close(); }
    const other = shell.tabs.createTab(normal); await shell.tabs.navigate(other, `${fixture.origin('other.localhost')}/watch?t=other`); await delay(300);
    assert.equal(await js(other.contents, 'window.firstHasAd'), true); assert.ok(fixture.seen('other-initial'));
    pass('unowned contents, embedded and other-origin pages cannot acquire the fixed player hook');
    await shell.tabs.closeTab(other.id); shell.tabs.activate(tab.id);
    tab.contents.stop(); assert.equal(tab.contents.isCurrentlyAudible(), true);
    await tab.contents.executeJavaScript("document.getElementById('tone').pause();true"); await wait(() => !tab.contents.isCurrentlyAudible());
    await tab.contents.executeJavaScript("document.getElementById('tone').play()", true); await wait(() => tab.contents.isCurrentlyAudible());
    await shell.tabs.closeTab(tab.id); assert.equal(tab.contents.isDestroyed(), true);
    pass('Stop/pause/play/close retain media control and destroy playback with the document');
  } catch (error: unknown) { console.error('Player fixture failure:', error); throw error; } finally {
    stopPaths();
    for (const owner of [shell, privateShell]) {
      const contents = owner.tabs.all.map((tab) => tab.contents), ui = owner.ui.webContents;
      owner.window.destroy(); await wait(() => ui.isDestroyed() && contents.every((item) => item.isDestroyed()));
    }
    await disposePrivateProfile(privateProfile); await fixture.stop(); await audio.stop();
  }
  fs.writeFileSync(path.join(ROOT, 'test-results/youtube-player-results.json'), JSON.stringify({ passed: results.length, results }, null, 2));
  console.log(`Player fixture summary: ${results.length} PASS`); app.exit(0);
}
const timer = setTimeout(() => app.exit(1), 90_000);
void run().catch((error: unknown) => { clearTimeout(timer); console.error(error); app.exit(1); });
