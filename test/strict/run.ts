/** Windows Electron evidence for the actual bundled Balanced/Strict list engines. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { disableNativeOcclusionForTests } from '../harness';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { initializeShield } from '../../src/main/shield/startup';
import { isWebsiteTab, type Tab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserCommand, BrowserState } from '../../src/shared/browser';
import { FixtureServer } from '../fixtures/server';
import { captureArtifact } from '../capture';

const ROOT = path.join(__dirname, '../../..');
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-strict-')));
app.on('window-all-closed', () => undefined);
const results: string[] = [];
let stage = 'startup';
let uncaught = false;
process.on('uncaughtException', (error) => { uncaught = true; console.error(error); app.exit(1); });
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 8000;
  while (Date.now() < end) { if (await predicate()) return; await delay(50); }
  throw new Error(`Timed out: ${stage}`);
}
async function evaluate<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }
function pass(name: string): void { results.push(name); console.log(`PASS [strict] ${name}`); stage = `after ${name}`; }

async function run(): Promise<void> {
  await app.whenReady();
  const start = performance.now();
  const startup = await initializeShield(ROOT, () => assert.fail('Offline baseline must initialize'));
  assert.ok(startup?.strict);
  const parseMs = performance.now() - start;
  const fixture = new FixtureServer(); await fixture.start();
  installCosmeticIpc(isWebsiteTab);
  const profile = createNormalProfile(startup.shield, 'persist:strict-fixture');
  profile.pipeline.configureModes(startup.status, startup.strict);
  const shell = new BrowserShell(ROOT, profile, startup.status);
  const peer = new BrowserShell(ROOT, profile, startup.status);
  const privateProfile = createPrivateProfile(startup.shield);
  privateProfile.pipeline.configureModes(startup.status, startup.strict);
  const privateShell = new BrowserShell(ROOT, privateProfile, startup.status);
  const command = (payload: BrowserCommand): Promise<BrowserState> => evaluate(shell.ui.webContents, `window.horizon.command(${JSON.stringify(payload)})`);
  const display = (tab: Tab, selector: string): Promise<string> => evaluate(tab.contents, `getComputedStyle(document.querySelector(${JSON.stringify(selector)})).display`);
  const load = async (owner: BrowserShell, token: string, host: 'site' | 'cdn' = 'site'): Promise<Tab> => {
    stage = `load ${token}`;
    const tab = owner.tabs.active!;
    // Multi-origin fixture; requests are asserted at the server.
    await owner.tabs.navigate(tab, `${fixture.origin(host)}/annoyance.html?t=${token}`);
    await wait(() => !tab.contents.isLoading()); await delay(600);
    return tab;
  };
  const sent = (token: string, file: string): boolean => fixture.seen(token).some((request) => request.path === `/${file}`);
  try {
    await shell.open(); await peer.open(); await privateShell.open();
    pass('real offline Balanced and Strict engines initialize before navigation');
    const tab = await load(shell, 'balanced');
    assert.ok(sent('balanced', 'newsletterpopup.js')); assert.ok(sent('balanced', 'ordinary.js'));
    assert.equal(sent('balanced', 'ad_header.js'), false);
    assert.notEqual(await display(tab, '.js-cookie-light'), 'none');
    assert.notEqual(await display(tab, '#oneSignalBell'), 'none');
    pass('Balanced sends annoyance content but still blocks the baseline ad request');

    await tab.contents.executeJavaScript("document.querySelector('audio').play()", true);
    await wait(() => tab.contents.isCurrentlyAudible());
    const marker = await evaluate<number>(tab.contents, 'window.pageMarker');
    const elapsed = await evaluate<number>(tab.contents, "document.querySelector('audio').currentTime");
    await command({ action: 'shield-panel', open: true });
    stage = 'select Strict through UI';
    await evaluate(shell.ui.webContents, "const select = document.getElementById('shield-mode'); select.value = 'strict'; select.dispatchEvent(new Event('change'));");
    await wait(() => shell.state().shield.mode === 'strict');
    await delay(250);
    assert.equal(await evaluate(tab.contents, 'window.pageMarker'), marker);
    assert.ok(await evaluate<number>(tab.contents, "document.querySelector('audio').currentTime") > elapsed);
    assert.equal(tab.contents.isCurrentlyAudible(), true);
    assert.equal(peer.state().shield.mode, 'strict');
    await wait(async () => (await evaluate<string>(peer.ui.webContents, "document.getElementById('shield').textContent")).includes('Strict'));
    assert.equal(privateShell.state().shield.mode, 'balanced');
    assert.match(await evaluate<string>(shell.ui.webContents, "document.getElementById('mode-note').textContent"), /not consent rejection/);
    pass('UI mode selection updates same-profile windows, isolates private mode and preserves live audio/page state');

    await tab.contents.executeJavaScript(`fetch('${fixture.origin('cdn')}/newsletterpopup.js?t=live-strict', {cache:'no-store'}).catch(() => {})`);
    await delay(300); assert.equal(sent('live-strict', 'newsletterpopup.js'), false);
    pass('new requests use Strict immediately without reinstalling webRequest hooks');
    await command({ action: 'shield-panel', open: false });
    await load(shell, 'strict');
    assert.equal(sent('strict', 'newsletterpopup.js'), false); assert.equal(sent('strict', 'ad_header.js'), false);
    assert.ok(sent('strict', 'ordinary.js'));
    assert.equal(await display(tab, '.js-cookie-light'), 'none'); assert.equal(await display(tab, '#oneSignalBell'), 'none');
    assert.notEqual(await display(tab, '#content'), 'none');
    assert.equal(await evaluate(tab.contents, 'window.consentClicks'), 0);
    assert.equal(await evaluate(tab.contents, 'typeof window.horizon'), 'undefined');
    pass('Strict prevents the real annoyance request at the server and hides matching prompts without clicking consent');

    await command({ action: 'shield-site', id: tab.id, enabled: false });
    await command({ action: 'shield-mode', mode: 'balanced' });
    await command({ action: 'shield-mode', mode: 'strict' });
    assert.equal(shell.state().tabs.find((item) => item.id === tab.id)?.shieldOff, true);
    await load(shell, 'excepted');
    assert.ok(sent('excepted', 'newsletterpopup.js')); assert.ok(sent('excepted', 'ad_header.js'));
    assert.notEqual(await display(tab, '.js-cookie-light'), 'none');
    assert.equal(shell.state().shield.mode, 'strict');
    pass('explicit site Off survives mode selection without turning global Strict off');
    const otherSite = await load(peer, 'scoped-other', 'cdn');
    assert.equal(sent('scoped-other', 'newsletterpopup.js'), false);
    assert.equal(sent('scoped-other', 'ad_header.js'), false);
    assert.equal(await display(otherSite, '.js-cookie-light'), 'none');
    pass('site Off remains scoped while another site still gets Strict network and cosmetic filtering');

    // Restore the user exception and verify independent private mode selection.
    await command({ action: 'shield-site', id: tab.id, enabled: true });
    await load(peer, 'peer-strict'); assert.equal(sent('peer-strict', 'newsletterpopup.js'), false);
    await load(privateShell, 'private-balanced'); assert.ok(sent('private-balanced', 'newsletterpopup.js'));
    await privateShell.command({ action: 'shield-mode', mode: 'strict' });
    await load(privateShell, 'private-strict'); assert.equal(sent('private-strict', 'newsletterpopup.js'), false);
    pass('restored protection and independent private Strict mode apply before first requests');

    await command({ action: 'new-tab' });
    const fresh = await load(shell, 'new-strict'); assert.equal(sent('new-strict', 'newsletterpopup.js'), false);
    const beforePopup = shell.tabs.all.length;
    stage = 'new-strict popup button ready';
    // Synthetic input is dropped if sent before the view is shown and hit-testable (BUG-016).
    await wait(async () => fresh.view.getVisible() && await evaluate<boolean>(fresh.contents, "document.elementFromPoint(60, 185)?.id === 'pop'"));
    await evaluate(fresh.contents, "window.popClicks = 0; document.getElementById('pop').addEventListener('click', () => { window.popClicks++; }); true");
    stage = 'new-strict popup click delivery';
    for (let attempt = 1; ; attempt++) {
      fresh.contents.sendInputEvent({ type: 'mouseDown', x: 60, y: 185, button: 'left', clickCount: 1 });
      fresh.contents.sendInputEvent({ type: 'mouseUp', x: 60, y: 185, button: 'left', clickCount: 1 });
      const end = Date.now() + 2000;
      while (Date.now() < end && await evaluate<number>(fresh.contents, 'window.popClicks') === 0) await delay(50);
      // Resend only when the page never saw a click, so a second popup cannot open.
      if (await evaluate<number>(fresh.contents, 'window.popClicks') > 0) break;
      if (attempt === 3) {
        const page = await evaluate<string>(fresh.contents, 'JSON.stringify({ visibility: document.visibilityState, focus: document.hasFocus(), hit: document.elementFromPoint(60, 185)?.id })');
        const top = shell.window.contentView.children.at(-1);
        const ui = await evaluate<string>(shell.ui.webContents, 'document.visibilityState');
        const others = await Promise.all(shell.tabs.all.filter((item) => item !== fresh).map((item) => evaluate<string>(item.contents, 'document.visibilityState')));
        await delay(2000);
        const later = await evaluate<string>(fresh.contents, 'document.visibilityState');
        fresh.view.setVisible(false); await delay(100); fresh.view.setVisible(true); await delay(500);
        const retoggled = await evaluate<string>(fresh.contents, 'document.visibilityState');
        console.log(`[strict] diagnostics: ui=${ui} otherTabs=${others.join(',')} after2s=${later} afterViewToggle=${retoggled}`);
        throw new Error(`Popup click was never delivered to the page: ${page}; window visible=${shell.window.isVisible()} focused=${shell.window.isFocused()} minimized=${shell.window.isMinimized()}; view visible=${fresh.view.getVisible()} bounds=${JSON.stringify(fresh.view.getBounds())} top=${top === fresh.view ? 'tab' : top === shell.ui ? 'ui' : 'other'}`);
      }
      console.log(`[strict] popup click not delivered; resending (attempt ${attempt + 1})`);
    }
    assert.equal(await evaluate<number>(fresh.contents, 'window.popClicks'), 1);
    stage = 'new-strict popup opened';
    await wait(() => shell.tabs.all.length > beforePopup);
    await wait(() => !shell.tabs.active!.contents.isLoading() && shell.tabs.active!.contents.getURL().includes('-popup'));
    await delay(400); assert.equal(sent('new-strict-popup', 'newsletterpopup.js'), false);
    pass('new tabs and user-initiated popups inherit current Strict protection before navigation');

    await command({ action: 'shield-mode', mode: 'balanced' });
    await load(shell, 'balanced-again'); assert.ok(sent('balanced-again', 'newsletterpopup.js'));
    assert.equal(sent('balanced-again', 'ad_header.js'), false);
    assert.notEqual(await display(shell.tabs.active!, '.js-cookie-light'), 'none');
    pass('returning to Balanced restores annoyance content while retaining baseline protection');

    stage = 'unavailable Strict stays protected';
    const limitedProfile = createPrivateProfile(startup.shield);
    limitedProfile.pipeline.configureModes({ ...startup.status, strictAvailable: false, strictError: 'Fixture: optional list is corrupt' });
    const limited = new BrowserShell(ROOT, limitedProfile, startup.status);
    try {
      await limited.open(); await limited.command({ action: 'shield-panel', open: true });
      await wait(async () => evaluate<boolean>(limited.ui.webContents, "document.querySelector('#shield-mode option[value=strict]').disabled"));
      assert.match(await evaluate<string>(limited.ui.webContents, "document.getElementById('mode-note').textContent"), /optional list is corrupt/);
      await assert.rejects(limited.command({ action: 'shield-mode', mode: 'strict' }), /optional list is corrupt/);
      assert.equal(limited.state().shield.state, 'active'); assert.equal(limited.state().shield.mode, 'balanced');
      await load(limited, 'unavailable'); assert.equal(sent('unavailable', 'ad_header.js'), false);
    } finally {
      const owned = limited.tabs.all.map((item) => item.contents); const limitedUi = limited.ui.webContents; limited.window.destroy();
      await wait(() => limitedUi.isDestroyed() && owned.every((contents) => contents.isDestroyed()));
      await disposePrivateProfile(limitedProfile);
    }
    pass('unavailable Strict is disabled with an explanation; rejected selection retains working Balanced protection');

    stage = 'minimum-size panel geometry';
    shell.window.setContentSize(640, 400);
    await command({ action: 'shield-panel', open: true }); await delay(200);
    const geometry = await evaluate<{ bottom: number; height: number; scroll: number; client: number; overflow: string }>(shell.ui.webContents,
      "(() => { const p = document.getElementById('shield-panel'); return {bottom:p.getBoundingClientRect().bottom,height:innerHeight,scroll:p.scrollHeight,client:p.clientHeight,overflow:getComputedStyle(p).overflowY}; })()");
    assert.ok(geometry.bottom <= geometry.height, JSON.stringify(geometry));
    assert.ok(geometry.scroll > geometry.client); assert.equal(geometry.overflow, 'auto');
    await evaluate(shell.ui.webContents, "document.getElementById('shield-panel').scrollTop = 10000");
    assert.ok(await evaluate<number>(shell.ui.webContents, "document.getElementById('shield-panel').scrollTop") > 0);
    pass('BUG-013 Shield panel remains within the minimum window viewport and scrolls to lower content');
    shell.window.setContentSize(1280, 800); await delay(100);
    await captureArtifact(shell.ui.webContents, path.join(ROOT, 'test-results/strict-panel.png'));
    console.log(`Both engines initialization: ${parseMs.toFixed(1)} ms; heap ${(process.memoryUsage().heapUsed / 1048576).toFixed(1)} MiB (single fixture run)`);
  } finally {
    for (const owner of [shell, peer, privateShell]) {
      const owned = owner.tabs.all.map((tab) => tab.contents);
      const ui = owner.ui.webContents;
      owner.window.destroy(); await wait(() => ui.isDestroyed() && owned.every((contents) => contents.isDestroyed()));
    }
    await disposePrivateProfile(privateProfile); await fixture.stop();
  }
}
const timer = setTimeout(() => { console.error(`Strict suite timeout: ${stage}`); app.exit(1); }, 60000);
void run().then(() => {
  clearTimeout(timer); if (uncaught) { app.exit(1); return; }
  fs.writeFileSync(path.join(ROOT, 'test-results/strict-results.json'), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Strict summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(error); app.exit(1); });
