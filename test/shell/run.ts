import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, dialog, Menu, screen, session, WebContentsView, type WebContents } from 'electron';
import { applyAppHardening } from '../../src/main/hardening';
import { disableNativeOcclusionForTests } from '../harness';
import { BrowserShell } from '../../src/main/browser-shell';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { isWebsiteTab, WEBSITE_WEB_PREFERENCES, type Tab } from '../../src/main/tabs';
import { trustedUiSender } from '../../src/main/ui-ipc';
import { registerUiScheme, uiAsset } from '../../src/main/ui-protocol';
import { isStandardUserAgent } from '../../src/main/user-agent';
import { SESSION_FILE, SessionStore } from '../../src/main/session-restore';
import { type BrowserCommand, type BrowserState, type ShieldStatus } from '../../src/shared/browser';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { captureArtifact } from '../capture';

const ROOT = path.join(__dirname, '../../..');
disableNativeOcclusionForTests();
applyAppHardening();
registerUiScheme();
// Keep the harness alive until asynchronous destruction checks and reporting finish.
app.on('window-all-closed', () => undefined);
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-shell-')));
const results: string[] = [];
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 8000;
  while (Date.now() < end) { if (await predicate()) return; await delay(50); }
  throw new Error('Condition timed out');
}
async function evaluate<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }
// BUG-004 diagnostics: name the pending step and its live state if the suite times out.
let stage = 'startup';
let stageDetail = (): string => '';
function enter(name: string, detail: () => string = () => ''): void { stage = name; stageDetail = detail; }
function pass(name: string): void { results.push(name); console.log(`PASS [shell] ${name}`); enter(`after: ${name}`); }

async function run(): Promise<void> {
  await app.whenReady();
  const fixture = new FixtureServer(); await fixture.start();
  installCosmeticIpc(isWebsiteTab);
  const profile = createNormalProfile(HorizonShield.fromLists([{ name: 'Test-only fixture', text: FIXTURE_FILTERS }]), 'persist:shell-fixture');
  const fixtureStatus: ShieldStatus = { state: 'active', lists: [{ title: 'Test-only fixture', version: 'test' }], detail: '' };
  const shell = new BrowserShell(ROOT, profile, fixtureStatus);
  const ui = shell.ui.webContents;
  const command = (payload: BrowserCommand): Promise<BrowserState> => evaluate(ui, `window.horizon.command(${JSON.stringify(payload)})`);
  try {
    await shell.open();
    await wait(async () => evaluate<boolean>(ui, "document.querySelectorAll('.tab').length === 1"));
    assert.equal(await evaluate(ui, "typeof window.horizon.command"), 'function');
    assert.equal(await evaluate(ui, "typeof require"), 'undefined');
    pass('trusted protocol and sandboxed bridge render the shell');
    for (const url of ['void://browser/../../package.json', 'void://attacker/index.html', 'void://browser/%2e%2e/package.json', 'void://browser/index.html?x=1']) assert.equal(uiAsset(url), undefined);
    pass('asset allowlist rejects unknown paths and hosts');
    assert.equal(await evaluate(ui, "document.getElementById('shield').textContent"), 'Horizon Shield · On · Test-only fixture');
    assert.equal(await evaluate(ui, "document.getElementById('shield').classList.contains('off')"), false);
    pass('UI shows the Shield lists reported by the main process');

    // BUG-009: a fresh tab shows the trusted new-tab surface, not a white page.
    const fresh = shell.tabs.active!;
    await wait(() => !fresh.contents.isLoading());
    assert.equal(fresh.view.getVisible(), false);
    assert.equal(await evaluate(ui, "document.querySelector('.tab button').textContent"), 'New tab');
    // BUG-010: no default application menu.
    assert.equal(Menu.getApplicationMenu(), null);
    pass('fresh tabs show the VOID new-tab surface; no default application menu');

    const first = shell.tabs.active!;
    await command({ action: 'navigate', input: `${fixture.origin('site')}/basic.html?t=shell` });
    await wait(() => !first.contents.isLoading() && first.contents.getURL().includes('basic.html'));
    await delay(900);
    assert.equal(fixture.seen('shell', 'ads').length, 0);
    assert.equal(fixture.seen('shell', 'tracker').length, 0);
    assert.ok(fixture.seen('shell', 'cdn').length > 0);
    assert.equal(first.view.getVisible(), true);
    assert.equal(await evaluate(first.contents, 'typeof window.horizon'), 'undefined');
    assert.equal(await evaluate(first.contents, "getComputedStyle(document.getElementById('ad-banner')).display"), 'none');
    pass('UI-created navigation keeps first-request blocking, cosmetics and page isolation');

    // BUG-120: the plain Chromium user agent everywhere a website can read it.
    const userAgent = await evaluate<string>(first.contents, 'navigator.userAgent');
    assert.ok(isStandardUserAgent(userAgent), userAgent);
    assert.equal(app.userAgentFallback, userAgent);
    const received = fixture.seen('shell').map((request) => request.userAgent);
    assert.ok(received.length > 1 && received.every((value) => value === userAgent), JSON.stringify(received));
    assert.equal(await evaluate(first.contents, "new Promise((resolve) => { const w = new Worker(URL.createObjectURL(new Blob(['postMessage(navigator.userAgent)']))); w.onmessage = (e) => { resolve(e.data); w.terminate(); }; })"), userAgent);
    const uaPrivate = createPrivateProfile(profile.pipeline.shieldEngine);
    assert.equal(uaPrivate.session.getUserAgent(), userAgent);
    await disposePrivateProfile(uaPrivate);
    pass('BUG-120: requests, pages, workers and private profiles send the plain Chromium user agent');
    await wait(async () => evaluate(ui, `document.getElementById('real-url').textContent === ${JSON.stringify(first.contents.getURL())}`));
    pass('actual URL is visible independently of address editing');

    await evaluate(ui, "const a = document.getElementById('address'); a.value = 'draft text'; a.dispatchEvent(new Event('input'));");
    await first.contents.executeJavaScript("document.title = '<img src=x onerror=alert(1)>'; history.pushState({}, '', '/basic.html?t=shell#updated');");
    await delay(150);
    assert.equal(await evaluate(ui, "document.getElementById('address').value"), 'draft text');
    assert.equal(await evaluate(ui, "document.querySelectorAll('#tabs img').length"), 0);
    assert.ok((await evaluate<string>(ui, "document.getElementById('real-url').textContent")).endsWith('#updated'));
    pass('navigation events preserve address drafts; hostile titles remain text');

    await evaluate(ui, "document.getElementById('address').dispatchEvent(new KeyboardEvent('keydown', {key:'Escape'}));");
    await command({ action: 'navigate', input: `${fixture.origin('site')}/popup.html?t=history` });
    await wait(() => !first.contents.isLoading() && first.contents.getURL().includes('history'));
    await command({ action: 'back' });
    await wait(() => !first.contents.isLoading() && first.contents.getURL().includes('basic.html'));
    await command({ action: 'forward' });
    await wait(() => !first.contents.isLoading() && first.contents.getURL().includes('history'));
    const requests = fixture.seen('history', 'site').length;
    await command({ action: 'reload' });
    await wait(() => !first.contents.isLoading() && fixture.seen('history', 'site').length > requests);
    await command({ action: 'stop' });
    pass('back, forward, reload and stop route to the active real tab');
    await command({ action: 'back' });
    await wait(() => !first.contents.isLoading() && first.contents.getURL().includes('basic.html'));

    const blockedState = await command({ action: 'navigate', input: 'hidden.onion' });
    assert.match(blockedState.message, /separate network/);
    assert.ok(first.contents.getURL().includes('basic.html'));
    pass('special-network input explains the restriction without navigation or search');
    await command({ action: 'search-provider', provider: 'bing' });
    assert.equal(shell.state().provider, 'bing');
    pass('search provider changes locally without reloading pages');

    // BUG-006: Escape in the address bar discards an edit before it stops a loading page.
    void shell.tabs.navigate(first, `${fixture.origin('site')}/slow.html?t=escape`).catch(() => undefined);
    await wait(() => first.contents.isLoading() && fixture.seen('escape').length > 0);
    ui.focus();
    await evaluate(ui, "{ const a = document.getElementById('address'); a.focus(); a.value = 'escape draft'; a.dispatchEvent(new Event('input')); }");
    ui.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
    ui.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
    await wait(async () => evaluate<boolean>(ui, "document.getElementById('address').value !== 'escape draft'"));
    assert.equal(first.contents.isLoading(), true);
    ui.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
    ui.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
    await wait(() => !first.contents.isLoading());
    pass('Escape discards an address edit first, then stops loading');

    // BUG-007: status messages belong to the tab that produced them.
    assert.doesNotMatch((await command({ action: 'new-tab' })).message, /separate network/);
    const second = shell.tabs.active!;
    assert.notEqual(second.id, first.id);
    await command({ action: 'navigate', input: `${fixture.origin('site')}/basic.html?t=shell2` });
    await wait(() => !second.contents.isLoading() && second.contents.getURL().includes('shell2'));
    assert.equal(fixture.seen('shell2', 'ads').length, 0);
    assert.match((await command({ action: 'activate', id: first.id })).message, /separate network/);
    assert.equal(first.view.getBounds().y, 132);
    assert.equal(second.view.getVisible(), false);
    pass('new tabs inherit protection and their own status; activation reserves browser chrome');

    // Counters: a page's blocked count equals what an unprotected session actually sends.
    const control = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: session.fromPartition('shell-unprotected-control') } });
    shell.window.contentView.addChildView(control);
    await control.webContents.loadURL(`${fixture.origin('site')}/basic.html?t=countctl`);
    await delay(1500);
    const expectedBlocked = fixture.seen('countctl', 'ads').length + fixture.seen('countctl', 'tracker').length;
    shell.window.contentView.removeChildView(control);
    control.webContents.close();
    assert.ok(expectedBlocked >= 5, `negative control saw ${expectedBlocked}`);
    await command({ action: 'activate', id: second.id });
    const totalBefore = shell.state().blockedTotal;
    const blockedOn = (id: number): number => shell.state().tabs.find((tab) => tab.id === id)?.blocked ?? -1;
    await command({ action: 'navigate', input: `${fixture.origin('site')}/basic.html?t=count` });
    await wait(() => blockedOn(second.id) === expectedBlocked).catch(() => undefined);
    await delay(500);
    assert.equal(blockedOn(second.id), expectedBlocked);
    assert.equal(shell.state().blockedTotal - totalBefore, expectedBlocked);
    assert.equal(fixture.seen('count', 'ads').length + fixture.seen('count', 'tracker').length, 0);
    pass('per-page blocked count equals the requests an unprotected session sends; no duplicates');

    // Per-site exception from the Shield panel: explicit, no automatic reload, playback continues.
    await shell.tabs.navigate(first, `${fixture.origin('site')}/media.html?t=excmedia`);
    await first.contents.executeJavaScript("window.__marker = 'kept'; document.querySelector('audio').play()", true);
    await wait(() => first.contents.isCurrentlyAudible());
    await second.contents.executeJavaScript("window.__marker = 'kept'");
    await evaluate(ui, "document.getElementById('shield').click()");
    await wait(() => shell.window.contentView.children.at(-1) === shell.ui);
    await wait(async () => evaluate<boolean>(ui, "!document.getElementById('shield-panel').hidden"));
    assert.equal(await evaluate(ui, "document.getElementById('panel-state').textContent"), 'On for site.localhost.');
    assert.equal(await evaluate(ui, "document.getElementById('count-page').textContent"), String(expectedBlocked));
    const audioBefore = await evaluate<number>(first.contents, "document.querySelector('audio').currentTime");
    await evaluate(ui, "document.getElementById('panel-toggle').click()");
    await wait(async () => evaluate<boolean>(ui, "document.getElementById('shield').textContent === 'Horizon Shield · Off for site.localhost'"));
    assert.equal(profile.pipeline.exceptions.has('site.localhost'), true);
    await delay(400);
    assert.ok(await evaluate<number>(first.contents, "document.querySelector('audio').currentTime") > audioBefore);
    assert.equal(await evaluate(first.contents, 'window.__marker'), 'kept');
    assert.equal(await evaluate(second.contents, 'window.__marker'), 'kept');
    pass('Shield panel turns protection off for one site without reloading or interrupting playback');

    await evaluate(ui, "document.getElementById('panel-reload').click()");
    await wait(() => fixture.seen('count', 'ads').length > 0 && !second.contents.isLoading());
    await delay(800);
    assert.equal(blockedOn(second.id), 0);
    assert.notEqual(await evaluate(second.contents, "getComputedStyle(document.getElementById('ad-banner')).display"), 'none');
    pass('after an explicit reload the excepted site loads its blocked requests and hidden elements');

    await command({ action: 'new-tab' });
    const other = shell.tabs.active!;
    assert.equal(shell.window.contentView.children[0], shell.ui);
    await command({ action: 'navigate', input: `${fixture.origin('cdn')}/frame.html?t=excother` });
    await wait(() => !other.contents.isLoading() && other.contents.getURL().includes('excother'));
    await delay(600);
    assert.equal(fixture.seen('excother', 'ads').length, 0);
    assert.ok(fixture.seen('excother', 'cdn').length > 0);
    const privateProfile = createPrivateProfile(profile.pipeline.shieldEngine);
    assert.equal(privateProfile.pipeline.exceptions.has('site.localhost'), false);
    await disposePrivateProfile(privateProfile);
    await command({ action: 'close', id: other.id });
    pass('the exception is scoped: other sites and private profiles stay protected');

    await command({ action: 'activate', id: second.id });
    await evaluate(ui, "document.getElementById('shield').click()");
    await wait(async () => evaluate<boolean>(ui, "!document.getElementById('shield-panel').hidden"));
    assert.match(await evaluate<string>(ui, "document.getElementById('panel-state').textContent"), /^Off for site\.localhost\./);
    await evaluate(ui, "document.getElementById('panel-toggle').click()");
    await wait(() => !profile.pipeline.exceptions.has('site.localhost'));
    ui.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' });
    ui.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
    await wait(() => shell.window.contentView.children[0] === shell.ui);
    await command({ action: 'navigate', input: `${fixture.origin('site')}/basic.html?t=restored` });
    await wait(() => !second.contents.isLoading() && second.contents.getURL().includes('restored'));
    await delay(800);
    assert.equal(fixture.seen('restored', 'ads').length, 0);
    assert.equal(await evaluate(ui, "document.getElementById('shield').textContent"), 'Horizon Shield · On · Test-only fixture');
    await first.contents.executeJavaScript("document.querySelector('audio').pause()");
    pass('protection is restored from the panel; Escape closes the panel');

    await evaluate(ui, `const frame = document.createElement('iframe'); frame.id = 'csp-probe'; frame.src = ${JSON.stringify(fixture.origin('site') + '/popup.html?t=csp')}; document.body.append(frame);`);
    await wait(() => ui.mainFrame.frames.length > 0);
    const subframe = ui.mainFrame.frames[0]!;
    assert.equal(trustedUiSender({ sender: ui, senderFrame: subframe }), false);
    await delay(150);
    assert.equal(fixture.seen('csp').length, 0);
    assert.equal(await evaluate(ui, `fetch(${JSON.stringify(fixture.origin('site') + '/popup.html?t=connect')}).then(() => true, () => false)`), false);
    assert.equal(fixture.seen('connect').length, 0);
    await evaluate(ui, "document.getElementById('csp-probe').remove()");
    pass('real UI subframe is denied; CSP blocks remote frames and connections');

    const probe = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: profile.session, preload: path.join(ROOT, 'out/src/main/ui-preload.js') } });
    try {
      await probe.webContents.loadURL(`${fixture.origin('site')}/popup.html?t=ipc`);
      assert.equal(await evaluate(probe.webContents, "window.horizon.command({action:'new-tab'}).then(() => false, () => true)"), true);
      assert.equal(trustedUiSender({ sender: ui, senderFrame: probe.webContents.mainFrame }), false);
      assert.equal(trustedUiSender({ sender: ui, senderFrame: null }), false);
      assert.equal(await evaluate(ui, "window.horizon.command({action:'close',id:-1}).then(() => false, () => true)"), true);
      assert.equal(await evaluate(ui, "window.horizon.command({action:'close',id:999999}).then(() => false, () => true)"), true);
      assert.equal(profile.session.protocol.isProtocolHandled('void'), false);
      pass('website IPC, non-owner frames, malformed payloads and foreign tabs are rejected');
    } finally { probe.webContents.close(); }

    // BUG-071: a script-written about:blank popup is not presented as the browser's own new tab.
    enter('BUG-071: scripted popup', () => `tabs=${shell.tabs.all.length}`);
    await command({ action: 'new-tab' });
    const opener = shell.tabs.active!;
    await command({ action: 'navigate', input: `${fixture.origin('site')}/scripted-popup.html?t=bug071` });
    await wait(() => !opener.contents.isLoading() && opener.contents.getURL().includes('bug071'));
    await opener.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => opener.contents.isCurrentlyAudible());
    opener.contents.sendInputEvent({ type: 'mouseDown', x: 30, y: 30, button: 'left', clickCount: 1 });
    opener.contents.sendInputEvent({ type: 'mouseUp', x: 30, y: 30, button: 'left', clickCount: 1 });
    await wait(() => shell.tabs.all.some((tab) => tab.openerId === opener.id && tab.contents.getTitle() === 'Loading...'));
    const written = shell.tabs.all.find((tab) => tab.openerId === opener.id)!;
    assert.equal(written.contents.getURL(), 'about:blank');
    assert.equal(shell.tabs.active, written);
    assert.equal(written.view.getVisible(), true);
    await wait(async () => evaluate<boolean>(ui, "document.getElementById('real-url').textContent === 'about:blank' && document.querySelector('.tab[aria-selected=true] button').textContent === 'Loading...'"));
    const shown = await evaluate<{ address: string; security: string }>(ui, "({address: document.getElementById('address').value, security: document.getElementById('security').textContent})");
    assert.deepEqual(shown, { address: 'about:blank', security: 'Blank page · no web address' });
    const updates = await evaluate<number>(opener.contents, 'window.__updates');
    await delay(500);
    assert.ok(await evaluate<number>(opener.contents, 'window.__updates') > updates);
    assert.equal(await evaluate(opener.contents, "document.querySelector('audio').paused"), false);
    assert.equal(opener.contents.isCurrentlyAudible(), true);
    await command({ action: 'close', id: written.id });
    await command({ action: 'close', id: opener.id });
    await command({ action: 'new-tab' });
    const blank = shell.tabs.active;
    assert.ok(blank && blank !== written);
    await wait(() => !blank.contents.isLoading());
    await wait(async () => evaluate<boolean>(ui, "document.getElementById('security').textContent === 'New tab'"));
    assert.equal(await evaluate(ui, "document.getElementById('address').value"), '');
    assert.equal(blank.view.getVisible(), false);
    await command({ action: 'close', id: blank.id });
    await command({ action: 'activate', id: second.id });
    pass('a script-written about:blank popup shows its real address, not the new-tab label; opener audio continues');

    // Real before-input-event paths from both trusted UI and website contents.
    const count = shell.tabs.all.length;
    first.contents.sendInputEvent({ type: 'keyDown', keyCode: 'T', modifiers: ['control'] });
    first.contents.sendInputEvent({ type: 'keyUp', keyCode: 'T', modifiers: ['control'] });
    await wait(() => shell.tabs.all.length === count + 1);
    ui.sendInputEvent({ type: 'keyDown', keyCode: 'W', modifiers: ['control'] });
    ui.sendInputEvent({ type: 'keyUp', keyCode: 'W', modifiers: ['control'] });
    await wait(() => shell.tabs.all.length === count);
    pass('Ctrl+T from website and Ctrl+W from UI use window-owned commands');

    // BUG-093: with many tabs, every tab (including the far-right one) can be closed.
    enter('tab strip reachability');
    const originalSize = shell.window.getSize();
    shell.window.setSize(1600, 1000); await delay(200);
    const strip = <T>(code: string): Promise<T> => evaluate<T>(ui, `(() => { const strip = document.getElementById('tabs'); ${code} })()`);
    const closeVisible = (selector: string): Promise<boolean> => strip<boolean>(`const box = strip.getBoundingClientRect();
      const close = strip.querySelector(${JSON.stringify(selector)}).lastElementChild; const r = close.getBoundingClientRect();
      return r.left >= box.left - 0.5 && r.right <= box.right + 0.5 && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === close;`);
    const centre = (selector: string): Promise<{ x: number; y: number }> => strip(`const r = strip.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
      return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };`);
    const startTabs = shell.tabs.all.length; const added: Tab[] = [];
    await command({ action: 'new-tab' });
    const music = shell.tabs.active; added.push(music);
    await shell.tabs.navigate(music, `${fixture.origin('site')}/media.html?t=tabstrip`);
    await music.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => music.contents.isCurrentlyAudible());
    for (let index = 0; index < 9; index++) {
      await command({ action: 'new-tab' });
      const tab = shell.tabs.active; added.push(tab);
      await shell.tabs.navigate(tab, `${fixture.origin('site')}/basic.html?t=tabstrip${index}`);
      await tab.contents.executeJavaScript(`document.title = 'A long fixture page title for tab strip check ${index}'`);
    }
    await wait(async () => shell.tabs.all.every((tab) => !tab.contents.isLoading()) && await strip<boolean>("return [...strip.querySelectorAll('.tab button:first-child')].every((b) => !b.textContent.startsWith('…'))"));
    await delay(200);
    assert.ok(await strip<boolean>('return strip.scrollWidth <= strip.clientWidth + 1'), `${shell.tabs.all.length} long-titled tabs shrink to fit at 1600 px`);
    for (let index = 0; index < 14; index++) { await command({ action: 'new-tab' }); added.push(shell.tabs.active); }
    await delay(200);
    assert.ok(await strip<boolean>('return strip.scrollWidth > strip.clientWidth'), 'many tabs overflow the strip');
    assert.ok(await closeVisible('.tab[aria-selected=true]'), 'the new far-right tab shows its close button');
    await command({ action: 'activate', id: music.id }); await delay(150);
    assert.ok(await closeVisible(`[data-id="${music.id}"]`), 'activating a scrolled-away tab reveals it');
    await strip('strip.scrollLeft = 0; return 0'); await delay(100);
    const box = await centre('.tab');
    ui.sendInputEvent({ type: 'mouseWheel', x: box.x, y: box.y, deltaX: 0, deltaY: -240, canScroll: true });
    await wait(async () => await strip<number>('return strip.scrollLeft') > 0);
    // Middle-click a tab anywhere on it; real mouse input on the trusted UI.
    const doomed = added[1]!;
    await strip(`strip.querySelector('[data-id="${doomed.id}"]').scrollIntoView({ inline: 'nearest' }); return 0`);
    const target = await centre(`[data-id="${doomed.id}"] button`);
    ui.sendInputEvent({ type: 'mouseDown', x: target.x, y: target.y, button: 'middle', clickCount: 1 });
    ui.sendInputEvent({ type: 'mouseUp', x: target.x, y: target.y, button: 'middle', clickCount: 1 });
    await wait(() => doomed.contents.isDestroyed());
    // The owner's case: select the far-right tab and click its real close button.
    const last = added.at(-1)!;
    await command({ action: 'activate', id: last.id }); await delay(150);
    assert.ok(await closeVisible(`[data-id="${last.id}"]`));
    const closeAt = await centre(`[data-id="${last.id}"] button:last-child`);
    ui.sendInputEvent({ type: 'mouseDown', x: closeAt.x, y: closeAt.y, button: 'left', clickCount: 1 });
    ui.sendInputEvent({ type: 'mouseUp', x: closeAt.x, y: closeAt.y, button: 'left', clickCount: 1 });
    await wait(() => last.contents.isDestroyed());
    assert.ok(await closeVisible('.tab[aria-selected=true]'), 'the next selected tab is in view after closing');
    assert.equal(music.contents.isCurrentlyAudible(), true, 'started audio continues through tab strip changes');
    for (const tab of added) if (!tab.contents.isDestroyed()) await command({ action: 'close', id: tab.id });
    assert.equal(shell.tabs.all.length, startTabs);
    shell.window.setSize(originalSize[0]!, originalSize[1]!); await delay(200);
    pass('tabs shrink to fit; with many tabs the selected tab stays in view, the wheel scrolls the strip, middle-click and the far-right close button close tabs');

    // Owner request 2026-12-07: rearrange tabs by dragging them in the strip, or with Ctrl+Shift+PageUp/PageDown.
    enter('tab rearrangement', () => `order=${shell.tabs.all.map((tab) => tab.id).join(',')}`);
    // BUG-149: a real pointer resting over this window is reported to it mid-drag with no button down, which ends
    // the injected drag. Put the window beside the pointer (partly off screen is fine); never move the pointer.
    const placed = shell.window.getBounds();
    const pointer = screen.getCursorScreenPoint();
    const beside = pointer.x < placed.x + placed.width / 2 ? pointer.x + 24 : pointer.x - placed.width - 24;
    shell.window.setBounds({ ...placed, x: beside });
    await delay(200);
    const moved = shell.window.getBounds();
    assert.ok(pointer.x < moved.x || pointer.x >= moved.x + moved.width, 'the test window is beside the real pointer');
    const order = (): number[] => shell.tabs.all.map((tab) => tab.id);
    const shownOrder = (): Promise<number[]> => strip<number[]>("return [...strip.querySelectorAll(':scope > .tab')].map((item) => Number(item.dataset.id))");
    const press = async (contents: WebContents, keyCode: string, modifiers: Array<'control' | 'shift'>): Promise<void> => {
      contents.focus(); await delay(200);
      contents.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
      contents.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
    };
    const startOrder = order();
    await command({ action: 'new-tab' });
    const playing = shell.tabs.active;
    await shell.tabs.navigate(playing, `${fixture.origin('site')}/media.html?t=rearrange-audio`);
    await playing.contents.executeJavaScript("window.__marker = 'kept'; document.querySelector('audio').play()", true);
    await wait(() => playing.contents.isCurrentlyAudible());
    const savedUrl = `${fixture.origin('site')}/basic.html?t=rearrange-saved`;
    const dormant = shell.tabs.createTab(profile, { activate: false, restore: { url: savedUrl, title: 'Saved rearrange fixture' } });
    await command({ action: 'new-tab' });
    const freshOne = shell.tabs.active;
    await command({ action: 'new-tab' });
    const freshTwo = shell.tabs.active;
    await wait(async () => (await shownOrder()).join() === order().join());
    const loads = (): number => fixture.seen('rearrange-saved').length;
    // Refused: foreign tab, out of range, malformed. Nothing moves.
    const unmoved = order();
    for (const payload of [{ action: 'move-tab', id: 999999, index: 0 }, { action: 'move-tab', id: playing.id, index: order().length },
      { action: 'move-tab', id: playing.id, index: -1 }, { action: 'move-tab', id: playing.id, index: 0.5 }, { action: 'move-tab', id: playing.id }])
      assert.equal(await evaluate(ui, `window.horizon.command(${JSON.stringify(payload)}).then(() => false, () => true)`), true, JSON.stringify(payload));
    assert.deepEqual(order(), unmoved);
    // The command: the dormant saved tab goes first. It stays dormant and unrequested; the selection is unchanged.
    await command({ action: 'move-tab', id: dormant.id, index: 0 });
    assert.equal(order()[0], dormant.id);
    assert.deepEqual(order().filter((id) => id !== dormant.id), unmoved.filter((id) => id !== dormant.id));
    assert.deepEqual(shell.state().tabs.map((tab) => tab.id), order());
    await wait(async () => (await shownOrder()).join() === order().join());
    assert.equal(shell.tabs.active, freshTwo);
    assert.equal(dormant.restorePending, true); assert.equal(loads(), 0);
    // Real mouse drag: the playing tab, from its place to the far left. The strip previews; the main process
    // keeps its order until the drop; the dragged tab is not selected; the page is not reloaded.
    await strip('strip.scrollLeft = 0; return 0');
    const from = await centre(`[data-id="${playing.id}"] button`);
    const leftmost = await centre(`[data-id="${order()[0]}"]`);
    const held = ['leftbuttondown'] as const;
    const beforeDrag = order();
    ui.sendInputEvent({ type: 'mouseDown', x: from.x, y: from.y, button: 'left', clickCount: 1 });
    for (let step = 1; step <= 12; step++) {
      ui.sendInputEvent({ type: 'mouseMove', x: Math.round(from.x + (leftmost.x - 40 - from.x) * step / 12), y: from.y, modifiers: [...held] });
      await delay(20);
    }
    await wait(async () => (await shownOrder())[0] === playing.id);
    assert.equal(await strip<boolean>(`return strip.querySelector('[data-id="${playing.id}"]').classList.contains('dragging')`), true);
    assert.deepEqual(order(), beforeDrag, 'the main order waits for the drop');
    ui.sendInputEvent({ type: 'mouseUp', x: leftmost.x - 40, y: from.y, button: 'left', clickCount: 1 });
    await wait(() => order()[0] === playing.id);
    await wait(async () => (await shownOrder()).join() === order().join());
    assert.equal(await strip<number>("return strip.querySelectorAll('.dragging').length"), 0);
    assert.equal(shell.tabs.active, freshTwo, 'dragging never selects a tab');
    assert.equal(await playing.contents.executeJavaScript('window.__marker'), 'kept');
    assert.equal(playing.contents.isCurrentlyAudible(), true);
    // Escape during a drag puts the dormant tab back; releasing over it then clicks nothing (it would load it).
    const settled = order();
    const grab = await centre(`[data-id="${dormant.id}"] button`);
    ui.sendInputEvent({ type: 'mouseDown', x: grab.x, y: grab.y, button: 'left', clickCount: 1 });
    for (let step = 1; step <= 6; step++) { ui.sendInputEvent({ type: 'mouseMove', x: grab.x + step * 45, y: grab.y, modifiers: [...held] }); await delay(20); }
    await wait(async () => (await shownOrder()).join() !== settled.join());
    ui.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' }); ui.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
    await wait(async () => (await shownOrder()).join() === settled.join());
    ui.sendInputEvent({ type: 'mouseMove', x: grab.x, y: grab.y, modifiers: [...held] }); await delay(20);
    ui.sendInputEvent({ type: 'mouseUp', x: grab.x, y: grab.y, button: 'left', clickCount: 1 });
    await delay(300);
    assert.deepEqual(order(), settled);
    assert.equal(shell.tabs.active, freshTwo); assert.equal(dormant.restorePending, true); assert.equal(loads(), 0);
    // A press that barely moves is still a click: it selects the tab.
    const jitter = await centre(`[data-id="${freshOne.id}"] button`);
    ui.sendInputEvent({ type: 'mouseDown', x: jitter.x, y: jitter.y, button: 'left', clickCount: 1 });
    ui.sendInputEvent({ type: 'mouseMove', x: jitter.x + 3, y: jitter.y, modifiers: [...held] }); await delay(20);
    ui.sendInputEvent({ type: 'mouseUp', x: jitter.x + 3, y: jitter.y, button: 'left', clickCount: 1 });
    await wait(() => shell.tabs.active === freshOne);
    assert.deepEqual(order(), settled);
    // Keyboard from the browser UI: Ctrl+Shift+PageUp moves the selected tab one place left.
    const keyed = order().indexOf(freshOne.id);
    await press(ui, 'PageUp', ['control', 'shift']);
    await wait(() => order().indexOf(freshOne.id) === keyed - 1);
    // Keyboard from a website: select the playing tab (first), move it right, then PageUp twice: the second stays put.
    await command({ action: 'activate', id: playing.id });
    await press(playing.contents, 'PageDown', ['control', 'shift']);
    await wait(() => order()[1] === playing.id);
    await press(playing.contents, 'PageUp', ['control', 'shift']);
    await wait(() => order()[0] === playing.id);
    const atStart = order();
    await press(playing.contents, 'PageUp', ['control', 'shift']);
    await delay(300);
    assert.deepEqual(order(), atStart);
    await wait(async () => (await shownOrder()).join() === order().join());
    assert.equal(shell.tabs.active, playing);
    assert.equal(await playing.contents.executeJavaScript('window.__marker'), 'kept');
    assert.equal(playing.contents.isCurrentlyAudible(), true, 'started audio continues through rearranging');
    assert.equal(dormant.restorePending, true); assert.equal(loads(), 0);
    await playing.contents.executeJavaScript("document.querySelector('audio').pause()");
    for (const tab of [playing, dormant, freshOne, freshTwo]) await command({ action: 'close', id: tab.id });
    assert.deepEqual(order(), startOrder);
    shell.window.setBounds(placed);
    await delay(200);
    pass('tabs rearrange by mouse drag and Ctrl+Shift+PageUp/PageDown; the drag never selects or loads a tab, Escape puts it back, foreign or out-of-range moves are refused and audio continues');

    // BUG-094: a crashed page is explained and Reload recovers it.
    enter('crashed tab explanation');
    const uiText = (selector: string): Promise<string> => evaluate<string>(ui, `document.querySelector(${JSON.stringify(selector)}).textContent`);
    await command({ action: 'new-tab' });
    const crashing = shell.tabs.active;
    await shell.tabs.navigate(crashing, `${fixture.origin('site')}/basic.html?t=crash094`);
    await wait(() => !crashing.contents.isLoading());
    assert.doesNotMatch(await uiText('#message'), /stopped working/);
    crashing.contents.forcefullyCrashRenderer();
    await wait(async () => (await uiText('#message')).includes('stopped working'));
    assert.match(await uiText('#message'), /Press Reload \(F5\)/);
    assert.match(await uiText('.tab[aria-selected=true] button'), /^Crashed · /);
    assert.equal(await uiText('#security'), 'Page stopped working');
    const crashLoads = fixture.seen('crash094', 'site').length;
    await command({ action: 'reload' });
    await wait(async () => fixture.seen('crash094', 'site').length > crashLoads && !crashing.contents.isLoading() && !crashing.contents.isCrashed()
      && !(await uiText('#message')).includes('stopped working'));
    assert.doesNotMatch(await uiText('.tab[aria-selected=true] button'), /Crashed/);
    assert.notEqual(await uiText('#security'), 'Page stopped working');
    await command({ action: 'close', id: crashing.id });
    pass('a crashed page shows Crashed and Reload guidance instead of a silent blank tab; Reload recovers it');

    await command({ action: 'activate', id: first.id });
    await shell.tabs.navigate(first, `${fixture.origin('site')}/media.html?t=shellmedia`);
    await first.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => first.contents.isCurrentlyAudible());
    const before = await evaluate<number>(first.contents, "document.querySelector('audio').currentTime");
    await command({ action: 'activate', id: second.id });
    await delay(500);
    assert.ok(await evaluate<number>(first.contents, "document.querySelector('audio').currentTime") > before);
    await command({ action: 'close', id: first.id });
    assert.equal(first.contents.isDestroyed(), true);
    pass('background playback continues through switching and ends on close');

    // Simulate the native prompt choice; the beforeunload is in a real renderer.
    enter('beforeunload: arm handler', () => `destroyed=${second.contents.isDestroyed()} tabs=${shell.tabs.all.length}`);
    await command({ action: 'activate', id: second.id });
    second.contents.sendInputEvent({ type: 'mouseDown', x: 30, y: 30, button: 'left', clickCount: 1 });
    second.contents.sendInputEvent({ type: 'mouseUp', x: 30, y: 30, button: 'left', clickCount: 1 });
    await second.contents.executeJavaScript("window.addEventListener('beforeunload', e => { e.preventDefault(); e.returnValue = ''; });", true);
    const originalDialog = dialog.showMessageBoxSync.bind(dialog);
    let prompts = 0;
    dialog.showMessageBoxSync = () => { prompts++; return 0; };
    try {
      const closeDetail = (): string => `prompts=${prompts} destroyed=${second.contents.isDestroyed()} tabs=${shell.tabs.all.length}`;
      enter('beforeunload: close, Stay', closeDetail);
      await command({ action: 'close', id: second.id });
      assert.equal(prompts, 1);
      assert.equal(second.contents.isDestroyed(), false);
      assert.ok(shell.tabs.all.includes(second));
      dialog.showMessageBoxSync = () => { prompts++; return 1; };
      enter('beforeunload: close, Leave', closeDetail);
      await command({ action: 'close', id: second.id });
      assert.equal(prompts, 2);
      assert.equal(second.contents.isDestroyed(), true);
      pass('beforeunload Stay retains the live tab; Leave destroys it');
    } finally { dialog.showMessageBoxSync = originalDialog; }

    // BUG-005: a window close that starts while the last tab unloads must still close the window.
    // This shell also renders an unprotected status (UI rendering only; its profile is the fixture one).
    const raceShell = new BrowserShell(ROOT, profile, { state: 'unprotected', lists: [], detail: 'Test failure.' });
    await raceShell.open();
    const raceUi = raceShell.ui.webContents;
    await wait(async () => evaluate<boolean>(raceUi, "document.getElementById('shield').classList.contains('off')"));
    assert.equal(await evaluate(raceUi, "document.getElementById('shield').textContent"), 'Horizon Shield · OFF · filter lists failed to load');
    assert.match(await evaluate<string>(raceUi, "document.getElementById('shield-notice').textContent"), /OFF for this session: Test failure\. Ads and trackers are not blocked/);
    pass('an unprotected session is shown as Shield OFF, never as protection');
    const raceTab = raceShell.tabs.active!;
    const closingTab = raceShell.command({ action: 'close', id: raceTab.id });
    raceShell.window.close();
    await closingTab;
    await wait(() => raceShell.window.isDestroyed());
    assert.equal(raceTab.contents.isDestroyed(), true);
    pass('closing the window while its last tab closes does not reopen a tab');

    // BUG-112: a window closed while open() is still loading the trusted UI is a normal close.
    const savedDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-bug112-'));
    const seeded = SessionStore.open(savedDirectory);
    seeded.update([{ url: 'https://saved.example/', title: 'Saved fixture' }], 0); seeded.flush();
    const savedBytes = fs.readFileSync(path.join(savedDirectory, SESSION_FILE));
    const earlyShell = new BrowserShell(ROOT, profile, fixtureStatus, undefined, undefined, undefined, SessionStore.open(savedDirectory));
    const earlyUi = earlyShell.ui.webContents;
    const earlyOpen = earlyShell.open();
    earlyShell.window.close();
    await earlyOpen; // Rejecting here is the old startup-failure path (main.ts exits 1).
    await wait(() => earlyShell.window.isDestroyed() && earlyUi.isDestroyed());
    assert.deepEqual(fs.readFileSync(path.join(savedDirectory, SESSION_FILE)), savedBytes);
    pass('BUG-112: closing the window while it starts resolves normally and leaves saved tabs unchanged');

    // BUG-132: a minimized window reports 0x0 content bounds. Page events and state updates while
    // minimized must not shrink the views, and a restored window must not need a manual resize.
    const assertFilled = async (label: string): Promise<void> => {
      await delay(200);
      const { width, height } = shell.window.getContentBounds();
      assert.ok(width > 0 && height > 0, `${label}: content size`);
      assert.deepEqual(shell.ui.getBounds(), { x: 0, y: 0, width, height }, `${label}: toolbar view`);
      const tab = shell.tabs.active!;
      assert.deepEqual(tab.view.getBounds(), { x: 0, y: 132, width, height: height - 132 }, `${label}: page view`);
      assert.equal(tab.view.getVisible(), true, `${label}: page view shown`);
      await wait(async () => await evaluate<string>(ui, 'document.visibilityState') === 'visible'
        && await evaluate<string>(tab.contents, 'document.visibilityState') === 'visible');
    };
    const minimizeWithEvents = async (): Promise<void> => {
      shell.window.minimize();
      await wait(() => shell.window.isMinimized());
      const tab = shell.tabs.active!;
      const stopped = new Promise<void>((resolve) => { tab.contents.once('did-stop-loading', () => resolve()); });
      tab.contents.reload();
      await stopped;
      shell.refresh();
    };
    const restore = async (): Promise<void> => {
      shell.window.restore();
      await wait(() => !shell.window.isMinimized());
      shell.window.focus();
    };
    await command({ action: 'navigate', input: `${fixture.origin('site')}/basic.html?t=minimized` });
    await wait(() => !shell.tabs.active!.contents.isLoading() && shell.tabs.active!.contents.getURL().includes('t=minimized'));
    await assertFilled('before minimize');
    await minimizeWithEvents(); await restore();
    await assertFilled('restored');
    shell.window.maximize();
    await wait(() => shell.window.isMaximized());
    await minimizeWithEvents(); await restore();
    assert.equal(shell.window.isMaximized(), true);
    await assertFilled('restored to maximized');
    shell.window.unmaximize();
    await wait(() => !shell.window.isMaximized());
    await assertFilled('unmaximized');
    // A tab that becomes active while minimized has never been given this window's size.
    const minimizedFirst = shell.tabs.active;
    const minimizedOther = shell.tabs.createTab(profile, { activate: false });
    await shell.tabs.navigate(minimizedOther, `${fixture.origin('site')}/basic.html?t=minimized-other`);
    await wait(() => !minimizedOther.contents.isLoading());
    shell.window.minimize();
    await wait(() => shell.window.isMinimized());
    shell.tabs.activate(minimizedOther.id);
    await restore();
    await assertFilled('tab switched while minimized');
    shell.tabs.activate(minimizedFirst.id);
    await shell.tabs.closeTab(minimizedOther.id);
    await assertFilled('back on the first tab');
    pass('BUG-132: minimize keeps toolbar and page views filled after page events, maximize and a tab switch');

    await delay(200);
    if (await captureArtifact(ui, path.join(ROOT, 'test-results/shell-preview.png'))) pass('shell screenshot captured for visual inspection');
  } finally {
    const owned = shell.tabs.all.map((tab) => tab.contents);
    shell.window.destroy();
    await wait(() => ui.isDestroyed() && owned.every((contents) => contents.isDestroyed()));
    pass('window destruction disposes every owned UI and website contents');
    await fixture.stop();
  }
}

const timeout = setTimeout(() => {
  let detail: string;
  try { detail = stageDetail(); } catch (error: unknown) { detail = `detail unavailable: ${String(error)}`; }
  console.error(`Shell tests timed out during: ${stage}${detail ? ` (${detail})` : ''}`);
  app.exit(1);
}, 60000);
void run().then(() => {
  clearTimeout(timeout);
  fs.writeFileSync(path.join(ROOT, 'test-results/shell-results.json'), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Shell summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(error); app.exit(1); });
