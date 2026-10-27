/** Phase 3b: real native fullscreen, locally encoded VP8 and user-started PCM audio. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, dialog, webContents, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { canPageFullscreen, FULLSCREEN_STRIP_HEIGHT } from '../../src/main/fullscreen';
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
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-media-'));
app.setPath('userData', path.join(temporary, 'profile'));
app.on('window-all-closed', () => undefined);
let stage = 'startup'; const results: string[] = [];
process.on('uncaughtException', (error) => { console.error(`FAIL [media] ${stage}`, error); app.exit(1); });
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 15000;
  while (Date.now() < end) { if (await predicate()) return; await delay(60); }
  throw new Error(`Timed out: ${stage}`);
}
async function evaluate<T>(contents: WebContents, code: string, gesture = false): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([contents.executeJavaScript(code, gesture) as Promise<T>, new Promise<T>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error(`Renderer operation timed out: ${stage}`)), 8000);
    })]);
  } finally { clearTimeout(timer); }
}
async function key(contents: WebContents, value: string, modifiers: Array<'control' | 'shift'> = []): Promise<void> {
  contents.focus(); contents.sendInputEvent({ type: 'keyDown', keyCode: value, modifiers });
  contents.sendInputEvent({ type: 'keyUp', keyCode: value, modifiers }); await delay(150);
}
async function click(contents: WebContents, selector: string): Promise<void> {
  const point = await evaluate<{ x: number; y: number }>(contents, `(() => {
    const rect = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
    return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
  })()`);
  contents.focus(); contents.sendInputEvent({ type: 'mouseDown', ...point, button: 'left', clickCount: 1 });
  contents.sendInputEvent({ type: 'mouseUp', ...point, button: 'left', clickCount: 1 }); await delay(100);
}
function pass(name: string): void { results.push(name); console.log(`PASS [media] ${name}`); stage = `after ${name}`; }
async function playing(tab: Tab): Promise<boolean> {
  return tab.contents.isCurrentlyAudible() && await evaluate<boolean>(tab.contents, "!document.getElementById('a').paused && !document.getElementById('v').paused && document.getElementById('v').videoWidth === 160");
}

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start();
  const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'Fixture', version: 'test' }], detail: '' };
  const profile = createNormalProfile(shield, 'persist:media');
  const shell = new BrowserShell(ROOT, profile, status); const ui = shell.ui.webContents;
  const command = (payload: BrowserCommand): Promise<BrowserState> => evaluate(ui, `window.horizon.command(${JSON.stringify(payload)})`);
  let privateProfile: BrowsingProfile | undefined; let privateShell: BrowserShell | undefined;
  const visit = async (tab: Tab, token: string): Promise<void> => {
    stage = `video ready ${token}`;
    console.log(`CHECK [media] ${stage}`);
    await shell.tabs.navigate(tab, `${fixture.origin('site')}/media-lifecycle.html?t=${token}`);
    if (token === 'media-a') assert.equal(await evaluate(tab.contents, 'document.body.requestFullscreen().then(()=>true,()=>false)'), false);
    await click(tab.contents, '#prepare');
    try { await wait(async () => await evaluate(tab.contents, 'window.videoReady === true')); }
    catch (error: unknown) {
      // BUG-115: record how far the fixture got; the deadline and assertions are unchanged.
      const evidence = await evaluate<unknown>(tab.contents, "({ stage: window.prepareStage, mediaError: window.mediaError, focused: document.hasFocus(), visibility: document.visibilityState, videoReadyState: document.getElementById('v').readyState })")
        .catch(() => 'page state unavailable');
      console.error(`EVIDENCE [media] ${stage} ${JSON.stringify(evidence)} contentsFocused=${tab.contents.isFocused()} windowFocused=${shell.window.isFocused()}`);
      throw error;
    }
    assert.equal(await evaluate(tab.contents, 'window.mediaError'), '');
  };
  const pageFull = async (tab: Tab): Promise<void> => {
    stage = 'enter page fullscreen';
    // Native close/Stay can return before DOM fullscreen exit is painted. Wait for
    // the actual page controls to be available, as a user must, before clicking.
    await wait(async () => canPageFullscreen(tab.contents, true) && await evaluate(tab.contents, 'document.fullscreenElement === null'));
    await click(tab.contents, '#full');
    await wait(() => shell.state().fullscreen.pageId === tab.id && shell.window.isFullScreen());
    assert.equal(await evaluate(tab.contents, "document.fullscreenElement?.id"), 'v');
  };
  try {
    await shell.open(); shell.window.show(); const normalBounds = shell.window.getBounds();
    const a = shell.tabs.active!; await visit(a, 'media-a');
    stage = 'gesture-free fullscreen';
    assert.equal(await evaluate(a.contents, "document.getElementById('a').paused && document.getElementById('v').paused"), true);
    await click(a.contents, '#play'); await wait(() => playing(a));
    const marker = await evaluate<number>(a.contents, 'window.pageMarker');
    const frames = await evaluate<number>(a.contents, "document.getElementById('v').getVideoPlaybackQuality().totalVideoFrames");
    await wait(async () => await evaluate<number>(a.contents, "document.getElementById('v').getVideoPlaybackQuality().totalVideoFrames") > frames + 3);
    assert.equal(fixture.seen('media-a', 'ads').length, 0);
    await wait(async () => await evaluate(a.contents, "getComputedStyle(document.getElementById('ad-banner')).display === 'none'"));
    pass('gesture-free fullscreen is rejected; a real click starts decoded VP8/Opus video and PCM audio with Shield active');

    stage = 'F11 native window'; await key(a.contents, 'F11'); await wait(() => shell.window.isFullScreen());
    assert.equal(shell.state().fullscreen.pageId, null); assert.equal(a.view.getBounds().y, 132);
    assert.equal(await playing(a), true);
    await key(a.contents, 'Escape'); await wait(() => !shell.window.isFullScreen());
    assert.deepEqual(shell.window.getBounds(), normalBounds);
    await key(ui, 'F11'); await wait(() => shell.window.isFullScreen());
    await command({ action: 'fullscreen-toggle' }); await wait(() => !shell.window.isFullScreen());
    shell.window.maximize(); await wait(() => shell.window.isMaximized());
    await key(a.contents, 'F11'); await wait(() => shell.window.isFullScreen());
    await key(a.contents, 'F11'); await wait(() => !shell.window.isFullScreen() && shell.window.isMaximized());
    shell.window.unmaximize(); await wait(() => !shell.window.isMaximized());
    assert.deepEqual(shell.window.getBounds(), normalBounds);
    pass('F11 works from page and UI; Escape/toggle restore exact window bounds without replacing the playing document');

    await pageFull(a); stage = 'fullscreen geometry and trusted exit';
    const bounds = shell.window.getContentBounds();
    assert.deepEqual(a.view.getBounds(), { x: 0, y: FULLSCREEN_STRIP_HEIGHT, width: bounds.width, height: bounds.height - FULLSCREEN_STRIP_HEIGHT });
    assert.equal(ui.getZoomFactor(), 1); assert.equal(shell.ui.getBounds().height, FULLSCREEN_STRIP_HEIGHT);
    assert.equal(shell.state().fullscreen.origin, fixture.origin('site'));
    assert.equal(await evaluate(ui, "document.documentElement.classList.contains('page-fullscreen')"), true);
    assert.match(await evaluate<string>(ui, "document.getElementById('fullscreen-origin').textContent"), /site\.localhost:.*Esc to exit/);
    await captureArtifact(ui, path.join(ROOT, 'test-results/media-fullscreen-strip.png'));
    await captureArtifact(a.contents, path.join(ROOT, 'test-results/media-fullscreen-video.png'));
    shell.window.minimize(); await wait(() => shell.window.isMinimized()); await delay(400);
    assert.equal(await playing(a), true);
    shell.window.restore(); await wait(() => !shell.window.isMinimized() && shell.window.isFullScreen());
    shell.window.focus(); assert.equal(shell.state().fullscreen.pageId, a.id);
    await click(ui, '#fullscreen-exit');
    await wait(async () => !shell.window.isFullScreen() && await evaluate(a.contents, 'document.fullscreenElement === null'));
    assert.equal(a.view.getBounds().y, 132); assert.deepEqual(shell.window.getBounds(), normalBounds);
    assert.equal(await playing(a), true);
    pass('page fullscreen uses a 40px trusted origin/exit strip and remaining native bounds; Exit restores chrome and keeps playback');

    stage = 'nested window/page fullscreen'; await key(a.contents, 'F11');
    await pageFull(a); await key(a.contents, 'Escape');
    await wait(async () => shell.state().fullscreen.pageId === null && await evaluate(a.contents, 'document.fullscreenElement === null'));
    assert.equal(shell.window.isFullScreen(), true); assert.equal(a.view.getBounds().y, 132);
    await key(a.contents, 'F11'); assert.equal(shell.window.isFullScreen(), false);
    pass('leaving page fullscreen preserves a pre-existing F11 window mode; F11 then exits the native mode');

    await pageFull(a); stage = 'hostile exit overrides';
    await evaluate(a.contents, "document.exitFullscreen = () => Promise.resolve(); Document.prototype.exitFullscreen = () => Promise.resolve(); window.addEventListener('keydown', event => event.preventDefault());");
    await key(a.contents, 'Escape');
    await wait(async () => !shell.window.isFullScreen() && await evaluate(a.contents, 'document.fullscreenElement === null'));
    assert.equal(await evaluate(a.contents, 'typeof window.horizon + "|" + typeof require'), 'undefined|undefined');
    pass('Escape exits even when the page overrides DOM exit and keyboard handlers, with no privileged page bridge');

    await visit(a, 'media-a2'); await click(a.contents, '#play'); await wait(() => playing(a));
    const b = shell.tabs.createTab(profile); await visit(b, 'media-b');
    shell.tabs.activate(a.id); await pageFull(a);
    stage = 'tab switch and hidden owners'; await key(a.contents, 'Tab', ['control']);
    await wait(() => shell.tabs.active?.id === b.id && !shell.window.isFullScreen());
    console.log('CHECK [media] hidden owner DOM exit');
    await wait(async () => await evaluate(a.contents, 'document.fullscreenElement === null'));
    assert.equal(canPageFullscreen(a.contents, true), false);
    console.log('CHECK [media] hidden request');
    // A runtime-denied request poisons later fullscreen calls in that document
    // (BUG-021). Keep this compatibility probe separate from the playing owner.
    const denied = shell.tabs.createTab(profile, { activate: false });
    await shell.tabs.navigate(denied, `${fixture.origin('site')}/media.html?t=denied-hidden`);
    await evaluate(denied.contents, "window.hiddenFullscreenResult = 'pending'; void document.body.requestFullscreen().then(()=>window.hiddenFullscreenResult='allowed',()=>window.hiddenFullscreenResult='denied'); true", true);
    await delay(300);
    assert.equal(shell.state().fullscreen.pageId, null); assert.equal(shell.window.isFullScreen(), false);
    assert.notEqual(await evaluate(denied.contents, 'window.hiddenFullscreenResult'), 'allowed');
    await shell.tabs.closeTab(denied.id);
    console.log('CHECK [media] hidden audio');
    assert.equal(await playing(a), true);
    console.log('CHECK [media] UI request');
    assert.equal(canPageFullscreen(ui, true), false);
    await evaluate(ui, "window.deniedFullscreenResult = 'pending'; void document.body.requestFullscreen().then(()=>window.deniedFullscreenResult='allowed',()=>window.deniedFullscreenResult='denied'); true", true);
    await delay(300);
    assert.equal(shell.window.isFullScreen(), false);
    assert.notEqual(await evaluate(ui, 'window.deniedFullscreenResult'), 'allowed');
    pass('switching tabs exits page fullscreen while background audio continues; hidden tabs and trusted UI cannot request page fullscreen');

    shell.tabs.activate(a.id); await pageFull(a); await key(a.contents, 'F', ['control']);
    await wait(() => shell.state().pageToolsPanelOpen && shell.state().fullscreen.pageId === null);
    assert.equal(a.view.getBounds().y, 132);
    await command({ action: 'page-find', id: a.id, query: 'horizon', matchCase: false });
    await wait(() => !shell.state().pageTools.searching && shell.state().pageTools.matches === 1);
    await command({ action: 'page-zoom', id: a.id, direction: 'in' });
    await command({ action: 'shield-panel', open: true }); await command({ action: 'downloads-panel', open: true });
    await command({ action: 'shield-panel', open: false });
    await command({ action: 'stop' });
    assert.equal(await playing(a), true);
    const marker2 = await evaluate<number>(a.contents, 'window.pageMarker');
    const docCount = fixture.seen('media-a2').filter(r => r.path === '/media-lifecycle.html').length;
    stage = 'minimize and restore'; shell.window.minimize(); await wait(() => shell.window.isMinimized());
    const audioTime = await evaluate<number>(a.contents, "document.getElementById('a').currentTime"); await delay(700);
    assert.equal(await playing(a), true);
    assert.notEqual(await evaluate(a.contents, "document.getElementById('a').currentTime"), audioTime);
    shell.window.restore(); await wait(() => !shell.window.isMinimized()); shell.window.focus(); a.contents.focus();
    const restoredFrames = await evaluate<number>(a.contents, "document.getElementById('v').getVideoPlaybackQuality().totalVideoFrames");
    await wait(async () => await evaluate<number>(a.contents, "document.getElementById('v').getVideoPlaybackQuality().totalVideoFrames") > restoredFrames + 2);
    assert.equal(await evaluate(a.contents, 'window.pageMarker'), marker2);
    assert.equal(fixture.seen('media-a2').filter(r => r.path === '/media-lifecycle.html').length, docCount);
    pass('find, zoom, panels, Stop and native minimize/restore keep audio running, video resumes decoding and no page reload occurs');

    stage = 'explicit pause and play'; await click(a.contents, '#pause');
    await wait(async () => !a.contents.isCurrentlyAudible() && await evaluate(a.contents, "document.getElementById('a').paused && document.getElementById('v').paused"));
    await delay(250); const pausedTime = await evaluate<number>(a.contents, "document.getElementById('a').currentTime");
    await delay(250); assert.equal(await evaluate(a.contents, "document.getElementById('a').currentTime"), pausedTime);
    await click(a.contents, '#play'); await wait(() => playing(a));
    assert.equal(await evaluate(a.contents, 'window.pageMarker'), marker2);
    pass('explicit page Pause stops playback without ghost audio; Play resumes the same document');

    await pageFull(a); stage = 'navigation exits fullscreen';
    await visit(a, 'media-a3');
    await wait(() => !shell.window.isFullScreen() && shell.state().fullscreen.pageId === null);
    assert.equal(a.view.getBounds().y, 132);
    await click(a.contents, '#play'); await wait(() => playing(a));
    await click(a.contents, '#popup'); await wait(() => shell.tabs.all.some(tab => tab.openerId === a.id));
    const popup = shell.tabs.all.find(tab => tab.openerId === a.id)!;
    await wait(() => !popup.contents.isLoading()); await click(popup.contents, '#prepare');
    await wait(async () => await evaluate(popup.contents, 'window.videoReady === true'));
    await click(popup.contents, '#play'); await wait(() => playing(popup)); await pageFull(popup);
    await shell.tabs.closeTab(popup.id); await wait(() => popup.contents.isDestroyed() && !shell.window.isFullScreen());
    assert.equal(await playing(a), true); assert.equal(fixture.seen('media-a3-popup', 'ads').length, 0);
    pass('real navigation exits page fullscreen; a protected media popup owns fullscreen and closing it preserves opener playback');

    stage = 'embedded fullscreen policy'; shell.tabs.activate(b.id);
    await shell.tabs.navigate(b, `${fixture.origin('site')}/media-embed.html?t=media-embed`);
    const frame = b.contents.mainFrame.frames.find(frame => frame.url.startsWith(fixture.origin('cdn')))!;
    assert.ok(frame);
    await frame.executeJavaScript("window.deniedFullscreenResult = 'pending'; void document.body.requestFullscreen().then(()=>window.deniedFullscreenResult='allowed',()=>window.deniedFullscreenResult='denied'); true", true);
    await delay(300);
    assert.notEqual(await frame.executeJavaScript('window.deniedFullscreenResult'), 'allowed');
    assert.equal(shell.window.isFullScreen(), false);
    pass('cross-origin embedded fullscreen is explicitly denied until embedded-origin attribution is implemented');

    stage = 'private media fullscreen'; privateProfile = createPrivateProfile(shield);
    privateShell = new BrowserShell(ROOT, privateProfile, status);
    await privateShell.open(`${fixture.origin('site')}/media-lifecycle.html?t=media-private`); privateShell.window.show();
    const p = privateShell.tabs.active!;
    await wait(() => !p.contents.isLoading()); await click(p.contents, '#prepare');
    await wait(async () => await evaluate(p.contents, 'window.videoReady === true'));
    await click(p.contents, '#play'); await wait(() => playing(p)); await click(p.contents, '#full');
    await wait(() => privateShell!.state().fullscreen.pageId === p.id && privateShell!.window.isFullScreen());
    await key(p.contents, 'Escape'); await wait(() => !privateShell!.window.isFullScreen());
    privateShell.window.destroy(); await wait(() => p.contents.isDestroyed());
    await disposePrivateProfile(privateProfile); privateProfile = undefined;
    pass('private windows support user-started media/fullscreen and destroy website contents before storage cleanup');

    stage = 'fullscreen beforeunload Stay'; shell.tabs.activate(a.id); await pageFull(a);
    await evaluate(a.contents, "window.onbeforeunload = event => { event.preventDefault(); event.returnValue = ''; }; undefined");
    const originalPrompt = dialog.showMessageBoxSync.bind(dialog); dialog.showMessageBoxSync = () => 0;
    try { await shell.tabs.closeTab(a.id); } finally { dialog.showMessageBoxSync = originalPrompt; }
    assert.equal(a.contents.isDestroyed(), false); assert.equal(shell.window.isFullScreen(), false);
    assert.equal(await playing(a), true);
    await evaluate(a.contents, 'window.onbeforeunload = null');
    pass('Stay on an unsaved fullscreen page restores browser controls and retains the playing document');

    stage = 'direct owner destruction'; shell.tabs.activate(a.id); await pageFull(a);
    a.contents.close(); await wait(() => a.contents.isDestroyed() && !shell.window.isFullScreen() && shell.state().fullscreen.pageId === null);
    assert.ok(!webContents.getAllWebContents().some(contents => contents.id === a.id));
    assert.equal(a.contents.listenerCount('enter-html-full-screen'), 0);
    stage = 'fullscreen renderer crash';
    const crashed = shell.tabs.createTab(profile); await visit(crashed, 'media-crash');
    await click(crashed.contents, '#play'); await wait(() => playing(crashed)); await pageFull(crashed);
    crashed.contents.forcefullyCrashRenderer();
    await wait(() => crashed.contents.isCrashed() && !shell.window.isFullScreen() && shell.state().fullscreen.pageId === null);
    assert.equal(crashed.view.getBounds().y, 132);
    await shell.tabs.closeTab(crashed.id);
    for (let i = 0; i < 10; i++) {
      const tab = shell.tabs.createTab(profile); assert.equal(tab.contents.listenerCount('enter-html-full-screen'), 1);
      await shell.tabs.closeTab(tab.id);
      assert.equal(tab.contents.listenerCount('enter-html-full-screen'), 0); assert.equal(canPageFullscreen(tab.contents, true), false);
    }
    assert.equal(shell.window.listenerCount('enter-full-screen'), 1);
    assert.notEqual(marker, undefined);
    pass('direct owner destruction and renderer crash exit fullscreen; repeated teardown removes fullscreen handlers and permission gates');
  } finally {
    console.log(`CLEANUP [media] ${stage}`);
    if (privateShell && !privateShell.window.isDestroyed()) privateShell.window.destroy();
    if (privateProfile) { await delay(250); await disposePrivateProfile(privateProfile); }
    if (!shell.window.isDestroyed()) shell.window.destroy(); await fixture.stop();
  }
  console.log(`Media summary: ${results.length} PASS`);
}
void run().then(() => app.exit(0)).catch((error: unknown) => { console.error(`FAIL [media] ${stage}`, error); app.exit(1); });
