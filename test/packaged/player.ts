/** Early player preload runs from ASAR with the production sender/policy path. */
import assert from 'node:assert/strict';
import { BrowserShell } from '../../src/main/browser-shell';
import { createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import type { ShieldStartup } from '../../src/main/shield/startup';
import type { PlayerFixture } from '../fixtures/youtube-player';

export async function verifyPackagedPlayer(root: string, startup: ShieldStartup, fixture: PlayerFixture): Promise<void> {
  const shield = HorizonShield.fromLists(startup.records.map((record) => ({ name: record.title,
    text: record.text.replaceAll('||youtube.com/', '||youtube.localhost^*/').replaceAll('youtube.com', 'youtube.localhost') })));
  const profile = createPrivateProfile(shield), shell = new BrowserShell(root, profile, startup.status);
  // BUG-128: video-ad removal is opt-in; this check verifies the opted-in packaged path.
  profile.pipeline.setRemoveYouTubeVideoAds(true);
  const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
  async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
    const end = Date.now() + 10_000;
    while (Date.now() < end) { if (await check()) return; await delay(40); }
    throw new Error('Packaged player preload timeout');
  }
  try {
    await shell.open(); const tab = shell.tabs.active!;
    await shell.tabs.navigate(tab, `${fixture.origin()}/watch?t=packaged-player`);
    await wait(async () => !tab.contents.isLoading() && await tab.contents.executeJavaScript('window.done===true') as boolean);
    assert.equal(await tab.contents.executeJavaScript('window.firstHasAd'), false);
    // BUG-128: packaged builds run the shipped setting, adSlots only.
    assert.deepEqual(await tab.contents.executeJavaScript("['adPlacements','playerAds'].filter((key)=>Object.hasOwn(window.ytInitialPlayerResponse,key))"), ['adPlacements', 'playerAds']);
    for (const phase of ['initial', 'fetch', 'xhr', 'json-xhr']) assert.equal(fixture.seen(`packaged-player-${phase}`), false);
    assert.ok(fixture.seen('packaged-player-fetch', '/video-control'));
    assert.equal(fixture.seen('packaged-player', '/youtubei/v1/player/ad_break'), false);
    assert.deepEqual(await tab.contents.executeJavaScript('[typeof require,typeof process,typeof window.horizon]'), ['undefined','undefined','undefined']);
    profile.pipeline.exceptions.set('youtube.localhost', true); await delay(100);
    assert.equal((await tab.contents.executeJavaScript("window.decide('/youtubei/v1/player','packaged-off')") as { hasAd: boolean }).hasAd, true);
    assert.ok(fixture.seen('packaged-off'));
    assert.equal((await tab.contents.executeJavaScript("window.jsonXhr('/youtubei/v1/player','packaged-json-off')") as { hasAd: boolean }).hasAd, true); assert.ok(fixture.seen('packaged-json-off'));
    profile.pipeline.exceptions.set('youtube.localhost', false); await delay(100);
    assert.equal((await tab.contents.executeJavaScript("window.decide('/youtubei/v1/player','packaged-on')") as { hasAd: boolean }).hasAd, false);
    assert.equal(fixture.seen('packaged-on'), false);
    assert.equal((await tab.contents.executeJavaScript("window.jsonXhr('/youtubei/v1/player','packaged-json-on')") as { hasAd: boolean }).hasAd, false); assert.equal(fixture.seen('packaged-json-on'), false);
  } finally {
    const contents = shell.tabs.all.map((tab) => tab.contents), ui = shell.ui.webContents;
    shell.window.destroy(); await wait(() => ui.isDestroyed() && contents.every((item) => item.isDestroyed()));
    await disposePrivateProfile(profile);
  }
}
