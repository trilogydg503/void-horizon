/** Shared source/ASAR blob policy checks. TEMP profiles, loopback and synthetic input only. */
import assert from 'node:assert/strict';
import http from 'node:http';
import { app, WebContentsView, type WebContents, type WebFrameMain } from 'electron';
import { guardBlobPopup } from '../../src/main/blob-popup';
import { BrowserShell } from '../../src/main/browser-shell';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { WEBSITE_WEB_PREFERENCES, type Tab } from '../../src/main/tabs';
import { FixtureServer } from '../fixtures/server';
import { listenLoopback } from '../fixtures/loopback';
import { emulateFocusedPageForTests } from '../harness';

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 10000;
  while (Date.now() < end) { if (await check()) return; await delay(25); }
  throw new Error('Blob popup fixture condition timed out');
}

export async function blobPopupChecks(root: string, pass: (label: string) => void): Promise<void> {
  const shield = HorizonShield.fromLists([{ name: 'Blob fixture', text: '||ads.localhost^' }]);
  const status = { state: 'active' as const, lists: [], detail: 'Blob fixture' };
  const profile = createNormalProfile(shield, `persist:blob-popup-${process.pid}`);
  const browser = new BrowserShell(root, profile, status);
  const media = new FixtureServer(); await media.start();
  let port = 0; let token = 0;
  const seen = new Set<string>(); const blocked: string[] = [];
  const origin = (host = 'site'): string => `http://${host}.localhost:${port}`;
  const server = http.createServer((request, response) => {
    const url = new URL(request.url!, origin());
    response.setHeader('access-control-allow-origin', '*');
    if (url.pathname === '/mark') seen.add(url.searchParams.get('id')!);
    if (url.pathname === '/blocked') blocked.push(url.search);
    response.setHeader('content-type', 'text/html');
    response.end(url.pathname === '/parent' ? `<!doctype html><title>Blob parent</title>
      <iframe src="${origin('cdn')}/child"></iframe><iframe sandbox="allow-scripts" src="${origin('cdn')}/opaque"></iframe>` : '<!doctype html><p>Frame</p>');
  });
  port = await listenLoopback(server);
  let privateBrowser: BrowserShell | undefined;
  let privateProfile: ReturnType<typeof createPrivateProfile> | undefined;
  try {
    await browser.open(`${media.origin('site')}/media.html?t=blob-popups`);
    const music = browser.tabs.active!;
    await wait(() => !music.contents.isLoading());
    await music.contents.executeJavaScript("window.blobTicks = 0; document.querySelector('audio').addEventListener('timeupdate', () => window.blobTicks++); document.querySelector('audio').play()", true);
    await wait(() => music.contents.isCurrentlyAudible());
    const musicUrl = music.contents.getURL();
    const parent = browser.tabs.createTab(profile);
    await browser.tabs.navigate(parent, `${origin()}/parent`);
    await wait(() => !parent.contents.isLoading() && parent.contents.mainFrame.frames.length === 2);
    const top = parent.contents.mainFrame;
    const child = top.frames.find((frame) => frame.url.endsWith('/child'))!;
    const opaque = top.frames.find((frame) => frame.url.endsWith('/opaque'))!;
    await wait(async () => await opaque.executeJavaScript('document.readyState') === 'complete');
    assert.equal(opaque.origin, 'null');

    const blob = async (frame: WebFrameMain): Promise<{ url: string; id: string }> => {
      const id = `case-${++token}`;
      const html = `<!doctype html><title>${id}</title><p>Owned document</p><script>window.blobMarker=${JSON.stringify(id)};fetch(${JSON.stringify(`${origin()}/mark?id=${id}`)});fetch(${JSON.stringify(`${origin('ads')}/blocked?id=${id}`)});</script>`;
      return { id, url: await frame.executeJavaScript(`URL.createObjectURL(new Blob([${JSON.stringify(html)}],{type:'text/html'}))`) as string };
    };
    const open = async (shell: BrowserShell, source: Tab, frame: WebFrameMain, target: { url: string; id: string }, allowed: boolean, features = '', activated = true): Promise<void> => {
      shell.tabs.activate(source.id); shell.window.show(); shell.window.focus(); source.contents.focus();
      await emulateFocusedPageForTests(source.contents);
      if (activated) {
        source.contents.sendInputEvent({ type: 'keyDown', keyCode: 'Shift' });
        source.contents.sendInputEvent({ type: 'keyUp', keyCode: 'Shift' });
        await wait(() => Date.now() - source.lastUserActivation < 5000);
      } else source.lastUserActivation = 0;
      const before = shell.tabs.all.length; const log = shell.tabs.popupLog.length;
      const created: WebContents[] = [];
      const capture = (_event: Electron.Event, contents: WebContents): void => { created.push(contents); };
      app.on('web-contents-created', capture);
      try {
        const opened = await frame.executeJavaScript(`window.open(${JSON.stringify(target.url)}, '_blank', ${JSON.stringify(features)}) !== null`, true);
        console.log('CHECK [blob-popups]', frame.origin, target.id, { opened, created: created.length, decisions: shell.tabs.popupLog.slice(log) });
        if (opened === false && shell.tabs.popupLog.length === log) {
          assert.equal(allowed, false, 'Chromium refused before the application handler');
          assert.equal(created.length, 0); assert.equal(seen.has(target.id), false);
          return;
        }
        await wait(() => shell.tabs.popupLog.length > log);
        assert.equal(shell.tabs.popupLog.at(-1)!.allowed, allowed, `${frame.origin} -> ${target.url}`);
        if (allowed) {
          const popup = shell.tabs.all.find((tab) => tab.openerId === source.id)!;
          await wait(() => !popup.contents.isLoading() && popup.contents.getTitle() === target.id && seen.has(target.id));
          assert.equal(popup.profile, source.profile);
          assert.equal(popup.contents.session, source.profile.session);
          assert.deepEqual(await popup.contents.executeJavaScript('[typeof require,typeof process,typeof window.horizon]'), ['undefined', 'undefined', 'undefined']);
          assert.equal(await popup.contents.executeJavaScript('window.blobMarker'), target.id);
          await shell.tabs.closeTab(popup.id);
        } else {
          await wait(() => created.every((contents) => contents.isDestroyed()));
          assert.equal(shell.tabs.all.length, before, 'rejected candidates never become visible tabs');
          assert.equal(seen.has(target.id), false, 'rejected blob script never executes');
        }
      } finally { app.off('web-contents-created', capture); }
    };

    await open(browser, parent, top, await blob(top), true);
    pass('top-origin blob opens from its actual frame with isolation and first-request Shield');
    await open(browser, parent, child, await blob(child), true);
    pass('cross-origin child opens its own blob before showing the protected tab');
    await open(browser, parent, child, await blob(child), true, 'noopener,noreferrer');
    pass('embedded own-origin blob works with noopener/noreferrer using native navigation attribution');
    await open(browser, parent, top, await blob(child), false);
    await open(browser, parent, child, await blob(top), false);
    // Chromium refuses these foreign URLs before the app handler. Separately
    // exercise the real guard with a native initiator belonging to another view.
    const other = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: profile.session } });
    browser.window.contentView.addChildView(other); other.setVisible(false);
    try {
      await other.webContents.loadURL(`${origin()}/child`);
      const target = await blob(other.webContents.mainFrame);
      let decision: boolean | undefined; let guest: WebContents | undefined;
      other.webContents.setWindowOpenHandler(() => ({ action: 'allow', outlivesOpener: true,
        overrideBrowserWindowOptions: { webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: profile.session } },
        createWindow: (options) => {
          guest = (options as { webContents: WebContents }).webContents;
          guardBlobPopup(guest, parent.contents, browser.window, target.url,
            () => assert.fail('A same-origin frame from another view must not be adopted'), (allowed) => { decision = allowed; });
          return guest;
        },
      }));
      await other.webContents.executeJavaScript(`window.open(${JSON.stringify(target.url)}) !== null`, true);
      await wait(() => decision === false && guest?.isDestroyed() === true);
      assert.equal(seen.has(target.id), false, 'native cancellation prevented blob script execution');
    } finally { other.webContents.close(); }
    pass('Chromium refuses foreign blobs; native guard separately cancels an actual same-origin initiator owned by another view before scripts');
    await open(browser, parent, opaque, await blob(opaque), false);
    await open(browser, parent, top, await blob(top), false, '', false);
    assert.equal(browser.tabs.popupLog.at(-1)!.reason, 'no-user-activation');
    pass('opaque-origin and missing app-gesture blob popups remain denied');
    const listeners = parent.contents.eventNames().map((event) => [event, parent.contents.listenerCount(event)]);
    for (let index = 0; index < 8; index++) await open(browser, parent, child, await blob(child), true);
    assert.deepEqual(parent.contents.eventNames().map((event) => [event, parent.contents.listenerCount(event)]), listeners);
    assert.equal(browser.tabs.all.length, 2);
    assert.deepEqual(blocked, [], 'not one blocked script reached the server');
    pass('repeated child-blob open/close does not accumulate opener handlers or tabs and never transmits blocked requests');

    privateProfile = createPrivateProfile(shield);
    privateBrowser = new BrowserShell(root, privateProfile, status);
    await privateBrowser.open(`${origin()}/parent`);
    const privateParent = privateBrowser.tabs.active!;
    await wait(() => !privateParent.contents.isLoading() && privateParent.contents.mainFrame.frames.some((frame) => frame.url.endsWith('/child')));
    const privateChild = privateParent.contents.mainFrame.frames.find((frame) => frame.url.endsWith('/child'))!;
    await open(privateBrowser, privateParent, privateChild, await blob(privateChild), true, 'noopener');
    assert.equal(privateProfile.session.isPersistent(), false);
    const privateContents = [privateBrowser.ui.webContents, ...privateBrowser.tabs.all.map((tab) => tab.contents)];
    privateBrowser.window.destroy();
    await wait(() => privateContents.every((contents) => contents.isDestroyed()));
    await disposePrivateProfile(privateProfile); privateProfile = undefined;
    pass('private embedded blobs inherit their ephemeral profile and destroy contents before private disposal');
    const ticks = await music.contents.executeJavaScript('window.blobTicks') as number;
    await delay(350);
    assert.ok(await music.contents.executeJavaScript('window.blobTicks') as number > ticks);
    assert.equal(music.contents.getURL(), musicUrl);
    assert.equal(music.contents.isCurrentlyAudible(), true);
    assert.equal(await music.contents.executeJavaScript("document.querySelector('audio').paused"), false);
    pass('started background audio advances on the same document through all allowed/refused/private blob operations');
  } finally {
    if (privateBrowser && !privateBrowser.window.isDestroyed()) privateBrowser.window.destroy();
    if (!browser.window.isDestroyed()) browser.window.destroy();
    if (privateProfile) {
      await wait(() => privateBrowser!.tabs.all.every((tab) => tab.contents.isDestroyed()));
      await disposePrivateProfile(privateProfile);
    }
    server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve()));
    await media.stop();
  }
}
