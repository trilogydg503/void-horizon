/** Repeated document/SPA transitions in a fresh profile; no live YouTube or owner data. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { initializeShield } from '../../src/main/shield/startup';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { FixtureServer } from '../fixtures/server';
import { PlayerFixture } from '../fixtures/youtube-player';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
const arms = ['default', 'full', 'field-ad-slots'] as const;
const arm = arms.find((value) => process.argv.includes(`--arm=${value}`));
assert.ok(arm, 'runner must select one fixed lifecycle arm');
const variant = arm === 'default' ? undefined : arm;
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-yt-lifecycle-'));
applyAppHardening(); disableNativeOcclusionForTests(); registerUiScheme();
app.setPath('userData', data);
app.on('window-all-closed', () => undefined);
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 10_000;
  while (Date.now() < end) { if (await check()) return; await delay(40); }
  throw new Error('YouTube lifecycle fixture timed out');
}
async function js<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }
const fields = ['adPlacements', 'playerAds', 'adSlots'];
const results: string[] = [];
function pass(name: string): void { results.push(name); console.log(`PASS [youtube-lifecycle] ${arm}: ${name}`); }

async function run(): Promise<void> {
  await app.whenReady();
  const fixture = new PlayerFixture(), audio = new FixtureServer();
  await fixture.start(); await audio.start();
  installCosmeticIpc(isWebsiteTab, [fixture.origin()], undefined, variant ? () => variant : undefined);
  const startup = await initializeShield(ROOT, () => assert.fail('bundled protection required'));
  assert.ok(startup?.strict);
  const engine = (strict: boolean): HorizonShield => HorizonShield.fromLists(startup.records
    .filter((record) => strict || !record.strictOnly)
    .map((record) => ({ name: record.title, text: record.text.replaceAll('||youtube.com/', '||youtube.localhost^*/').replaceAll('youtube.com', 'youtube.localhost') })));
  const normal = createNormalProfile(engine(false), 'persist:youtube-lifecycle');
  normal.pipeline.configureModes(startup.status, { shield: engine(true), status: startup.strict.status });
  normal.pipeline.setRemoveYouTubeVideoAds(true);
  normal.pipeline.setMode('strict');
  const shell = new BrowserShell(ROOT, normal, startup.status);
  const expected = (enabled: boolean): string[] => enabled ? variant === 'field-ad-slots' ? fields.slice(0, 2) : [] : fields;
  const check = async (surface: string, token: string, enabled: boolean): Promise<void> => {
    // Synthetic slot consumer: records a real request when adSlots survives. This models the
    // fixture's decision only; it makes no claim about YouTube's current ad-selection code.
    const kept = await js<string[]>(shell.tabs.active!.contents, `(async()=>{
      const value=${surface};
      if(Object.hasOwn(value,'adSlots')) await fetch('/player-slot?t=${token}');
      await fetch('/video-control?t=${token}');
      if(value.streamingData.fixture!=='legitimate'||value.captions.fixture!=='caption'||value.playabilityStatus.status!=='OK') throw Error('content changed');
      return ${JSON.stringify(fields)}.filter(k=>Object.hasOwn(value,k));
    })()`);
    assert.deepEqual(kept, expected(enabled), token);
    assert.equal(fixture.seen(token), !enabled, token);
    assert.ok(fixture.seen(token, '/video-control'), token);
  };
  try {
    await shell.open();
    const tab = shell.tabs.active!;
    await shell.tabs.navigate(tab, `${fixture.origin()}/watch?t=cold-on`);
    await wait(async () => !tab.contents.isLoading() && await js<boolean>(tab.contents, 'window.done===true'));
    await check('window.ytInitialPlayerResponse', 'cold-on-slot', true);
    assert.equal(await js(tab.contents, 'window.firstHasAd'), variant === 'field-ad-slots');
    pass('setting On before first navigation preserves the exact arm and legitimate content');

    for (const enabled of [true, false, true]) {
      normal.pipeline.setRemoveYouTubeVideoAds(enabled);
      for (let reload = 0; reload < 3; reload++) {
        const previous = await js<number>(tab.contents, 'window.pageMarker');
        tab.contents.reload();
        await wait(async () => !tab.contents.isLoading() && await js<number>(tab.contents, 'window.pageMarker') !== previous && await js<boolean>(tab.contents, 'window.done===true'));
        await check('window.ytInitialPlayerResponse', `reload-${enabled}-${reload}`, enabled);
        assert.equal(fixture.seen('cold-on', '/youtubei/v1/player/ad_break'), false);
        assert.deepEqual(await js(tab.contents, '[typeof require,typeof process,typeof ipcRenderer,typeof window.horizon]'), ['undefined', 'undefined', 'undefined', 'undefined']);
      }
    }
    pass('nine actual reloads cover On/Off/On with server-observed slot controls and isolation');

    const marker = await js<number>(tab.contents, 'window.pageMarker');
    for (let video = 0; video < 6; video++) {
      await js(tab.contents, `history.pushState({},'', '/watch?t=spa-${video}'); window.ytInitialPlayerResponse=window.makePlayer(); true`);
      await check('window.ytInitialPlayerResponse', `spa-${video}-initial`, true);
      await check("await (await fetch('/youtubei/v1/next')).json()", `spa-${video}-fetch`, true);
      await check('JSON.parse(JSON.stringify(window.makePlayer()))', `spa-${video}-parse`, true);
      await check("await new Promise((resolve,reject)=>{const x=new XMLHttpRequest();x.open('GET','/youtubei/v1/player');x.responseType='json';x.onload=()=>resolve(x.response);x.onerror=()=>reject(Error('XHR failed'));x.send();})", `spa-${video}-xhr`, true);
    }
    assert.equal(await js(tab.contents, 'window.pageMarker'), marker);
    pass('six same-document fixture video changes cover initial/parse/fetch/JSON-XHR without reloading');

    await js(tab.contents, `document.body.insertAdjacentHTML('beforeend','<audio id="tone" loop src="${audio.origin('cdn')}/tone.wav"></audio>'); true`);
    await tab.contents.executeJavaScript("document.getElementById('tone').play()", true);
    await wait(() => tab.contents.isCurrentlyAudible());
    const before = await js<number>(tab.contents, "document.getElementById('tone').currentTime");
    for (const enabled of [false, true, false, true]) {
      normal.pipeline.setRemoveYouTubeVideoAds(enabled); await delay(100);
      await check("await (await fetch('/youtubei/v1/player')).json()", `live-${enabled}-${results.length}-${before}-${Date.now()}`, enabled);
    }
    normal.pipeline.exceptions.set('youtube.localhost', true); await delay(100);
    await check("await (await fetch('/youtubei/v1/player')).json()", 'site-off', false);
    normal.pipeline.exceptions.set('youtube.localhost', false); await delay(100);
    await check("await (await fetch('/youtubei/v1/player')).json()", 'site-on', true);
    await delay(300);
    assert.equal(await js(tab.contents, 'window.pageMarker'), marker);
    assert.equal(tab.contents.isCurrentlyAudible(), true);
    assert.ok(await js<number>(tab.contents, "document.getElementById('tone').currentTime") > before);
    pass('live setting/site exceptions change future data while started audio and document continue');
  } finally {
    const contents = shell.tabs.all.map((tab) => tab.contents), ui = shell.ui.webContents;
    shell.window.destroy(); await wait(() => ui.isDestroyed() && contents.every((item) => item.isDestroyed()));
    await fixture.stop(); await audio.stop();
  }
  pass('closing destroys every owned website/UI contents including the playing tab');
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, `test-results/youtube-lifecycle-${arm}.json`), JSON.stringify({ passed: results.length, results, scope: 'synthetic loopback lifecycle; no live ads/refusal claim' }, null, 2));
  app.exit(0);
}
const timer = setTimeout(() => { console.error('YouTube lifecycle deadline exceeded'); app.exit(1); }, 120_000);
void run().catch((error: unknown) => { clearTimeout(timer); console.error(error); app.exit(1); });
