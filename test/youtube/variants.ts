/** BUG-128 YT-2a: real preload, IPC gates and page hooks for each fixed pruning arm. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, WebContentsView, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { initializeShield } from '../../src/main/shield/startup';
import { HorizonShield } from '../../src/main/shield/shield';
import { PRUNING_VARIANTS, type PruningVariant } from '../../src/main/shield/youtube-policy';
import { isWebsiteTab, WEBSITE_WEB_PREFERENCES, type Tab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { disableNativeOcclusionForTests } from '../harness';
import { FixtureServer } from '../fixtures/server';
import { PlayerFixture } from '../fixtures/youtube-player';

const ROOT = path.join(__dirname, '../../..');
applyAppHardening(); disableNativeOcclusionForTests(); registerUiScheme();
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-variants-')));
app.on('window-all-closed', () => undefined);
const results: string[] = [];
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 10_000;
  while (Date.now() < end) { if (await check()) return; await delay(40); }
  throw new Error('Variant fixture wait timed out');
}
async function js<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }
function pass(name: string): void { results.push(name); console.log(`PASS [variants] ${name}`); }

const ALL = ['adPlacements', 'playerAds', 'adSlots'];
type Surfaces = { initial: string[]; parse: string[]; fetched: string[]; xhr: string[] };
/** Each surface as a page consumes it: the inline global, JSON.parse, Response.json and JSON-XHR. */
const READ = `(async()=>{const left=(v)=>${JSON.stringify(ALL)}.filter((k)=>Object.hasOwn(v,k));
  const fetched=await(await fetch('/youtubei/v1/player?t=variant-read')).json();
  const xhr=await new Promise((resolve,reject)=>{const x=new XMLHttpRequest();x.open('GET','/youtubei/v1/player?t=variant-read');
    x.responseType='json';x.onload=()=>resolve(x.response);x.onerror=()=>reject(Error('fixture XHR failed'));x.send();});
  return {initial:left(window.ytInitialPlayerResponse),parse:left(JSON.parse(JSON.stringify(window.makePlayer()))),fetched:left(fetched),xhr:left(xhr)};})()`;

function expected(variant: PruningVariant): Surfaces {
  const field = { 'field-placements': 'adPlacements', 'field-player-ads': 'playerAds', 'field-ad-slots': 'adSlots' } as Partial<Record<PruningVariant, string>>;
  const only = field[variant];
  const all = (removed: boolean): string[] => only ? ALL.filter((name) => name !== only) : removed ? [] : ALL;
  return { initial: all(variant === 'full' || variant === 'surface-initial'), parse: all(variant === 'full' || variant === 'surface-parse'),
    fetched: all(variant === 'full' || variant === 'surface-response'), xhr: all(variant === 'full' || variant === 'surface-response') };
}

async function run(): Promise<void> {
  await app.whenReady();
  const lines: string[] = [];
  const log = console.log.bind(console);
  console.log = (...args: unknown[]): void => {
    if (typeof args[0] === 'string' && args[0].startsWith('[BUG-128 diagnostic]')) lines.push(args[0]);
    log(...args);
  };
  const fixture = new PlayerFixture(); await fixture.start();
  const audio = new FixtureServer(); await audio.start();
  let arm: PruningVariant | undefined = 'full';
  // Explicit test-bootstrap loopback policy, never a command-line production bypass.
  installCosmeticIpc(isWebsiteTab, [fixture.origin()], undefined, () => arm);
  const startup = await initializeShield(ROOT, () => assert.fail('bundled protection required'));
  assert.ok(startup?.strict);
  const balanced = HorizonShield.fromLists(startup.records.filter((record) => !record.strictOnly)
    .map((record) => ({ name: record.title, text: record.text.replaceAll('||youtube.com/', '||youtube.localhost^*/').replaceAll('youtube.com', 'youtube.localhost') })));
  const normal = createNormalProfile(balanced, 'persist:variant-fixture');
  normal.pipeline.configureModes(startup.status, { shield: balanced, status: startup.status });
  const privateProfile = createPrivateProfile(balanced); normal.pipeline.copyProtectionTo(privateProfile.pipeline);
  const shell = new BrowserShell(ROOT, normal, startup.status), privateShell = new BrowserShell(ROOT, privateProfile, startup.status);
  const load = async (owner: BrowserShell, token: string, tab: Tab = owner.tabs.active!): Promise<Tab> => {
    await owner.tabs.navigate(tab, `${fixture.origin()}/watch?t=${token}`);
    await wait(async () => !tab.contents.isLoading() && await js<boolean>(tab.contents, 'window.done===true')); return tab;
  };
  try {
    await shell.open(); await privateShell.open();
    // Setting off: the full Off control on every arm, including the hooks every arm installs.
    assert.equal(normal.pipeline.removeYouTubeVideoAds, false);
    for (const variant of PRUNING_VARIANTS) {
      arm = variant;
      const tab = await load(shell, `off-${variant}`);
      assert.deepEqual(await js<Surfaces>(tab.contents, READ), { initial: ALL, parse: ALL, fetched: ALL, xhr: ALL }, variant);
      assert.ok(lines.includes(`[BUG-128 diagnostic] page load variant=${variant} removal=off`), variant);
    }
    pass('setting off removes nothing on any arm and records removal=off at load');

    normal.pipeline.setRemoveYouTubeVideoAds(true); privateProfile.pipeline.setRemoveYouTubeVideoAds(true);
    for (const variant of PRUNING_VARIANTS) {
      arm = variant;
      lines.length = 0;
      const tab = await load(shell, `on-${variant}`);
      assert.deepEqual(await js<Surfaces>(tab.contents, READ), expected(variant), variant);
      assert.ok(lines.includes(`[BUG-128 diagnostic] page load variant=${variant} removal=on`), variant);
      await wait(() => lines.some((line) => line.startsWith(`[BUG-128 diagnostic] variant=${variant} removal=on removed:`)));
      for (const line of lines) assert.match(line, /^\[BUG-128 diagnostic\] (page load variant=[a-z-]+ removal=(on|off)|variant=[a-z-]+ removal=(on|off) removed: initial\((\w+=\d+ ?){3}\) parse\((\w+=\d+ ?){3}\) response\((\w+=\d+ ?){3}\)|at=\d\d:\d\d:\d\d data: initial\([\w= ]+\) parse\([\w= ]+\) response\([\w= ]+\) enforcement: initial=\d+ parse=\d+ response=\d+ warning=(none|\d+s) player=[\w-]+( player-enforcement=(yes|no))?)$/, line);
      // Unaffected by any arm: endpoint scope, fixture content, CSS, network blocks and isolation.
      assert.equal(fixture.seen(`on-${variant}`, '/youtubei/v1/player/ad_break'), false, variant);
      assert.ok(fixture.seen(`on-${variant}-frame-initial`), 'embedded frames keep no player hook');
      assert.equal(await js(tab.contents, "getComputedStyle(document.getElementById('sponsor')).display"), 'none', variant);
      assert.equal((await js<{ hasAd: boolean; legitimate: string; caption: string }>(tab.contents, "window.decide('/unrelated','variant-unrelated')")).hasAd, true, variant);
      assert.deepEqual(await js(tab.contents, '[typeof require,typeof process,typeof ipcRenderer,typeof window.horizon]'), ['undefined', 'undefined', 'undefined', 'undefined'], variant);
    }
    pass('each arm removes exactly its field/surface and reports aggregate labels only; network, CSS, endpoint scope and isolation hold');

    arm = 'surface-response';
    const privateTab = await load(privateShell, 'private-variant');
    assert.deepEqual(await js<Surfaces>(privateTab.contents, READ), expected('surface-response'));
    pass('private windows follow the same arm and gates');

    arm = 'full';
    normal.pipeline.exceptions.set('youtube.localhost', true);
    const excepted = await load(shell, 'variant-site-off');
    assert.deepEqual(await js<Surfaces>(excepted.contents, READ), { initial: ALL, parse: ALL, fetched: ALL, xhr: ALL });
    normal.pipeline.exceptions.set('youtube.localhost', false);
    const other = shell.tabs.createTab(normal); await shell.tabs.navigate(other, `${fixture.origin('other.localhost')}/watch?t=variant-other`); await delay(300);
    assert.equal(await js(other.contents, 'window.firstHasAd'), true); assert.ok(fixture.seen('variant-other-initial'));
    await shell.tabs.closeTab(other.id); shell.tabs.activate(excepted.id);
    const unowned = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: normal.session } });
    try {
      await unowned.webContents.loadURL(`${fixture.origin()}/watch?t=variant-unowned`); await delay(200);
      assert.equal(await js(unowned.webContents, 'window.firstHasAd'), true); assert.ok(fixture.seen('variant-unowned-initial'));
    } finally { unowned.webContents.close(); }
    pass('Off for this site, other origins and unowned contents acquire no arm');

    arm = 'surface-parse';
    const tab = await load(shell, 'variant-audio');
    await js(tab.contents, `document.body.insertAdjacentHTML('beforeend', '<audio id="tone" loop src="${audio.origin('cdn')}/tone.wav"></audio>'); true`);
    await tab.contents.executeJavaScript("document.getElementById('tone').play()", true); await wait(() => tab.contents.isCurrentlyAudible());
    const marker = await js<number>(tab.contents, 'window.pageMarker'), before = await js<number>(tab.contents, "document.getElementById('tone').currentTime");
    await delay(1300);
    normal.pipeline.setRemoveYouTubeVideoAds(false); await delay(100);
    assert.deepEqual((await js<Surfaces>(tab.contents, READ)).parse, ALL);
    normal.pipeline.setRemoveYouTubeVideoAds(true); await delay(100);
    assert.deepEqual((await js<Surfaces>(tab.contents, READ)).parse, []);
    assert.equal(await js(tab.contents, 'window.pageMarker'), marker); assert.equal(tab.contents.isCurrentlyAudible(), true);
    assert.ok(await js<number>(tab.contents, "document.getElementById('tone').currentTime") > before);
    pass('count reporting and live off/on under an arm change future decisions without reload or audio interruption');

    // BUG-128 source-only report: a refusal in parsed data, then a warning on screen, then the warning clearing.
    arm = 'full'; lines.length = 0;
    const refused = await load(shell, 'variant-refusal');
    await wait(() => lines.some((line) => /data: initial\(OK=1\) .* warning=none player=not-read$/.test(line)));
    await js(refused.contents, `(() => { const data = '{"videoDetails":{"videoId":"fixture0001"},"playabilityStatus":{"status":"ERROR","reason":"SECRET-REASON","errorScreen":{"playerEnforcementRenderer":{}}}}';
      JSON.parse(data);
      const player = document.createElement('div'); player.id = 'movie_player'; player.textContent = "Ad blockers violate YouTube's Terms of Service";
      player.getPlayerResponse = () => JSON.parse(data); document.body.append(player); return true; })()`);
    await wait(() => lines.some((line) => /data: initial\(OK=1\) parse\(.*ERROR=\d.*\) .*enforcement: initial=0 parse=[1-9]\d* response=0 warning=\d+s player=ERROR player-enforcement=yes$/.test(line)));
    await js(refused.contents, "document.getElementById('movie_player').remove(); true");
    await wait(() => / warning=none player=not-read$/.test(lines[lines.length - 1] ?? ''));
    for (const line of lines) assert.doesNotMatch(line, /SECRET|fixture0001|Terms of Service|variant-refusal/, line);
    pass('the source-only report shows player data, the warning and the player state as fixed labels, with no page text');

    // A source run with no arm selected: no reply, no reporting, the shipped adSlots-only behavior.
    arm = undefined; lines.length = 0;
    await load(shell, 'no-arm');
    assert.deepEqual(await js<Surfaces>(shell.tabs.active!.contents, READ), expected('field-ad-slots'));
    await delay(1300); assert.deepEqual(lines, []);
    pass('with no arm selected the shipped adSlots-only behavior applies and nothing is reported');
  } catch (error: unknown) { console.error('Variant fixture failure:', error); throw error; } finally {
    for (const owner of [shell, privateShell]) {
      const contents = owner.tabs.all.map((item) => item.contents), ui = owner.ui.webContents;
      owner.window.destroy(); await wait(() => ui.isDestroyed() && contents.every((item) => item.isDestroyed()));
    }
    await disposePrivateProfile(privateProfile); await fixture.stop(); await audio.stop();
  }
  fs.writeFileSync(path.join(ROOT, 'test-results/youtube-variant-results.json'), JSON.stringify({ passed: results.length, results }, null, 2));
  console.log(`Variant fixture summary: ${results.length} PASS`); app.exit(0);
}
const timer = setTimeout(() => app.exit(1), 120_000);
void run().catch((error: unknown) => { clearTimeout(timer); console.error(error); app.exit(1); });
