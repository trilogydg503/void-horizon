/** Real HTTPS/WSS fixtures. Only disposable sessions trust the generated certificate. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, session, WebContentsView, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { SessionStore } from '../../src/main/session-restore';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { HorizonShield } from '../../src/main/shield/shield';
import { initializeShield } from '../../src/main/shield/startup';
import { isWebsiteTab, WEBSITE_WEB_PREFERENCES, type Tab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { ShieldStatus } from '../../src/shared/browser';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { generateFixtureTls, trustFixtureCertificate } from '../fixtures/tls';
import { NetworkChangeLog } from '../fixtures/network-change';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-https-'));
app.setPath('userData', path.join(temporary, 'profile'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
let stage = 'startup';
/** BUG-066: rolling network log; exit 75 only with proof of a Windows network change. */
let networkLog: NetworkChangeLog | undefined;
let lastPass = Date.now();
const NETWORK_CHANGE_EXIT = 75;
const checks: string[] = [];
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 15_000;
  while (Date.now() < end) { if (await predicate()) return; await delay(40); }
  throw new Error(`Timed out: ${stage}`);
}
async function evaluate<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }
function pass(name: string): void { checks.push(name); console.log(`PASS [https] ${name}`); stage = name; lastPass = Date.now(); }
process.on('uncaughtException', (error) => { console.error(stage, error); app.exit(1); });
const timeout = setTimeout(() => { console.error(`HTTPS timeout: ${stage}`); app.exit(1); }, 120_000);

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  networkLog = new NetworkChangeLog(path.join(ROOT, 'test-results', `https-netlog-${process.pid}`));
  await networkLog.start();
  const tls = generateFixtureTls(temporary, 'good'), rogueTls = generateFixtureTls(temporary, 'rogue');
  const server = new FixtureServer(tls), rogue = new FixtureServer(rogueTls), http = new FixtureServer();
  await server.start(); await rogue.start(); await http.start();
  const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'Fixture', version: 'test' }], detail: '' };
  const profile = createNormalProfile(shield, 'persist:https');
  // BUG-066: every Shield decision (loopback fixture URLs only), printed only when a check fails.
  const decisions: string[] = [];
  profile.pipeline.addObserver((event) => { if (decisions.length < 2000) decisions.push(`${event.decision.action} ${event.resourceType} ${event.url}`); });
  const removeTrust = trustFixtureCertificate(profile.session, tls);
  const shell = new BrowserShell(ROOT, profile, status);
  const owned: BrowserShell[] = [shell];
  const paths = (token: string, host: string): string[] => server.seen(token, host).map((r) => `${r.kind}:${r.path}`);
  const url = (page: string, token: string, host: 'site' | 'cdn' = 'site'): string => `${server.origin(host)}/${page}?t=${token}`;
  async function basic(owner: BrowserShell, tab: Tab, token: string): Promise<void> {
    await owner.tabs.navigate(tab, url('basic.html', token));
    const expected = ['upgrade:/ws', 'http:/allowed-fetch', 'http:/ok.png', 'http:/frame.html', 'http:/frame-ok.png', 'http:/redirect'];
    // Arrival order across connections/frames is not guaranteed; a timeout falls through to the named asserts.
    await wait(() => expected.every((resource) => paths(token, 'cdn').includes(resource))).catch(() => undefined);
    const missing = expected.filter((resource) => !paths(token, 'cdn').includes(resource));
    if (missing.length) {
      console.error('HTTPS request evidence', JSON.stringify({
        token, missing,
        server: (['site', 'cdn', 'ads', 'tracker'] as const).map((host) => `${host}: ${server.seen(token, host).map((r) => `${r.kind}:${r.path}`).join(' ')}`),
        decisions: decisions.filter((entry) => entry.includes(`t=${token}`)),
        image: await evaluate(tab.contents, "(() => { const i = document.getElementById('ok'); return i ? { complete: i.complete, width: i.naturalWidth, src: i.currentSrc } : null; })()").catch(() => '[unavailable]'),
        resources: await evaluate(tab.contents, "performance.getEntriesByType('resource').map((e) => e.name.split('/').pop() + ' ' + Math.round(e.startTime) + '-' + Math.round(e.responseEnd))").catch(() => '[unavailable]'),
      }, null, 1));
    }
    for (const resource of expected)
      assert.ok(paths(token, 'cdn').includes(resource), `${token}: ${resource}`);
    assert.equal(server.seen(token, 'ads').length, 0); assert.equal(server.seen(token, 'tracker').length, 0);
    await wait(() => evaluate<boolean>(tab.contents, "getComputedStyle(document.querySelector('#ad-banner')).display === 'none' && !!document.querySelector('.late-ad') && getComputedStyle(document.querySelector('.late-ad')).display === 'none'"));
  }
  try {
    stage = 'default TLS refusal';
    const defaultView = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: session.fromPartition('https-untrusted') } });
    try { await assert.rejects(defaultView.webContents.loadURL(url('basic.html', 'default-refused')), /ERR_CERT/); }
    finally { defaultView.webContents.close(); }
    assert.equal(server.seen('default-refused').length, 0);
    pass('an ordinary session rejects the disposable CA before any HTTP request reaches the server');

    await shell.open(); shell.window.show();
    const first = shell.tabs.active!;
    const events: string[] = [];
    const unobserve = profile.pipeline.addObserver((event) => { if (event.decision.action === 'block') events.push(event.url); });
    const unthrow = profile.pipeline.addObserver(() => { throw new Error('Deliberate HTTPS diagnostics error'); });
    stage = 'cold HTTPS load'; await basic(shell, first, 'cold'); unthrow();
    assert.ok(events.some((entry) => entry.startsWith('wss://ads.localhost:')));
    assert.ok(events.some((entry) => entry.includes('/redirected.js'))); unobserve();
    assert.equal(await evaluate(first.contents, 'isSecureContext'), true);
    pass('cold HTTPS blocks scripts, images, frames, redirect targets and WSS before transmission; cosmetics and allowed traffic work with a throwing observer');

    assert.equal(await evaluate(first.contents, 'typeof require + "|" + typeof process + "|" + typeof window.horizon'), 'undefined|undefined|undefined');
    const frame = first.contents.mainFrame.frames.find((item) => item.url.includes('/frame.html'))!;
    assert.equal(await frame.executeJavaScript('typeof require + "|" + typeof window.horizon'), 'undefined|undefined');
    assert.ok(app.getAppMetrics().some((metric) => metric.pid === first.contents.getOSProcessId() && metric.sandboxed));
    pass('HTTPS page and cross-origin frame stay sandboxed without Node or trusted UI privileges');

    const fresh = shell.tabs.createTab(profile); await basic(shell, fresh, 'new');
    const saved = shell.tabs.createTab(profile, { activate: false, restore: { url: url('basic.html', 'restored'), title: 'Saved HTTPS' } });
    assert.equal(server.seen('restored').length, 0); shell.tabs.activate(saved.id);
    await wait(() => paths('restored', 'cdn').includes('upgrade:/ws'));
    assert.equal(server.seen('restored', 'ads').length, 0);
    pass('new and explicitly opened dormant HTTPS tabs inherit first-request protection');

    stage = 'HTTPS source context'; await shell.tabs.navigate(fresh, url('noref.html', 'noref'));
    await wait(() => paths('noreffp', 'cdn').includes('upgrade:/tp-ws'));
    for (const resource of ['/tp-script.js', '/scoped-img.png', '/scoped-frame.html', '/tp-ws'])
      assert.equal(server.seen('noref', 'cdn').filter((r) => r.path === resource).length, 0);
    assert.ok(paths('noreffp', 'cdn').includes('http:/tp-script.js'));
    pass('HTTPS no-referrer domain and third-party rules block while first-party HTTPS/WSS controls arrive');

    stage = 'HTTPS service worker'; await shell.tabs.navigate(fresh, url('sw-page.html', 'worker'));
    await wait(() => evaluate<boolean>(fresh.contents, "window.__sw === 'ready'"));
    assert.ok(paths('worker', 'cdn').includes('http:/sw-ok.js')); assert.equal(server.seen('worker', 'ads').length, 0);
    pass('HTTPS service worker installs and its allowed fetch arrives while its blocked fetch never reaches the server');

    stage = 'HTTPS popup'; shell.tabs.activate(fresh.id); await shell.tabs.navigate(fresh, url('popup-opener.html', 'popup'));
    await wait(() => evaluate<boolean>(fresh.contents, "window.__unsolicited === 'null' && document.visibilityState === 'visible'"));
    await evaluate(fresh.contents, "window.fixtureClicks = 0; document.getElementById('pop').addEventListener('click', () => window.fixtureClicks++)");
    shell.window.focus(); fresh.contents.focus(); await delay(200);
    for (let attempt = 0; attempt < 3; attempt++) {
      fresh.contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, x: 50, y: 50 });
      fresh.contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, x: 50, y: 50 });
      await delay(250);
      if (await evaluate<number>(fresh.contents, 'window.fixtureClicks') > 0) break;
    }
    assert.equal(await evaluate(fresh.contents, 'window.fixtureClicks'), 1, 'one native popup click delivered');
    await wait(() => paths('popup', 'cdn').includes('http:/popup-ok.png'));
    assert.equal(server.seen('popup', 'ads').length, 0); assert.equal(server.seen('popup', 'site').filter((r) => r.path === '/unsolicited.html').length, 0);
    const popup = shell.tabs.all.find((tab) => tab.openerId === fresh.id)!;
    assert.equal(popup.contents.session, profile.session); assert.ok(popup.contents.getTitle().includes('opener:yes'));
    pass('unsolicited HTTPS popup is denied; clicked popup inherits session trust, isolation and blocking with opener intact');

    stage = 'HTTPS site exception'; shell.tabs.activate(first.id);
    await shell.command({ action: 'shield-site', id: first.id, enabled: false });
    const exceptionDecisions: Array<{ url: string; action: string }> = [];
    const stopExceptionObserving = profile.pipeline.addObserver((event) => {
      if (event.url.includes('t=exception')) exceptionDecisions.push({ url: event.url, action: event.decision.action });
    });
    await shell.tabs.navigate(first, url('basic.html', 'exception'));
    try { await wait(() => paths('exception', 'ads').includes('upgrade:/ws') && paths('exception', 'tracker').includes('http:/beacon')); }
    catch (error) { console.error({ exceptionDecisions, observed: server.seen('exception') }); throw error; }
    finally { stopExceptionObserving(); }
    assert.ok(paths('exception', 'ads').includes('http:/frame-ad.js')); assert.ok(paths('exception', 'ads').includes('http:/redirected.js'));
    assert.notEqual(await evaluate(first.contents, "getComputedStyle(document.querySelector('#ad-banner')).display"), 'none');
    await shell.tabs.navigate(fresh, url('frame.html', 'scoped', 'cdn'));
    await wait(() => paths('scoped', 'cdn').includes('http:/frame-ok.png')); assert.equal(server.seen('scoped', 'ads').length, 0);
    await shell.command({ action: 'shield-site', id: first.id, enabled: true }); await basic(shell, first, 'reenabled');
    pass('explicit HTTPS site exception restores network/WSS and cosmetics only for that site; re-enabling restores protection');

    const privateProfile = createPrivateProfile(shield), removePrivateTrust = trustFixtureCertificate(privateProfile.session, tls);
    const privateShell = new BrowserShell(ROOT, privateProfile, status); owned.push(privateShell); await privateShell.open();
    stage = 'private HTTPS'; await basic(privateShell, privateShell.tabs.active!, 'private');
    assert.equal((await privateProfile.session.cookies.get({ url: server.origin('site'), name: 'vh_fixture' }))[0]?.value, 'private');
    assert.equal((await profile.session.cookies.get({ url: server.origin('site'), name: 'vh_fixture' }))[0]?.value, 'reenabled');
    const privateContents = privateShell.tabs.all.map((tab) => tab.contents);
    privateShell.window.destroy(); await wait(() => privateContents.every((contents) => contents.isDestroyed()));
    removePrivateTrust(); await disposePrivateProfile(privateProfile);
    assert.deepEqual(await privateProfile.session.cookies.get({ url: server.origin('site') }), []);
    pass('private HTTPS has independent protection/cookies and clears storage after website destruction');

    stage = 'bare-domain HTTPS'; await shell.command({ action: 'navigate', input: `site.localhost:${server.port}/basic.html?t=preferred` });
    await wait(() => paths('preferred', 'cdn').includes('upgrade:/ws'));
    assert.equal(shell.tabs.active!.contents.getURL(), url('basic.html', 'preferred'));
    assert.ok(server.seen('preferred', 'site').length); assert.equal(server.seen('preferred', 'ads').length, 0);
    pass('bare-domain address submission uses HTTPS with no insecure fallback');

    // BUG-110 negative control: a failed child must not label its healthy top page failed.
    stage = 'subframe certificate refusal';
    const childUrl = `${rogue.origin('site')}/basic.html?t=rogue-child`;
    const top = shell.tabs.active!.contents; let childFailed = false;
    const failedChild = (_event: Electron.Event, code: number, _description: string, failedUrl: string, main: boolean): void => {
      if (!main && code === -202 && failedUrl === childUrl) childFailed = true;
    };
    top.on('did-fail-load', failedChild);
    try {
      await top.executeJavaScript(`{ const child = document.createElement('iframe'); child.id = 'bad-certificate'; child.src = ${JSON.stringify(childUrl)}; document.body.append(child); }`);
      await wait(() => childFailed);
      assert.equal(rogue.seen('rogue-child').length, 0);
      assert.doesNotMatch(shell.state().message, /Page could not load/);
      await top.executeJavaScript("document.getElementById('bad-certificate').remove()");
    } finally { top.off('did-fail-load', failedChild); }
    pass('a native subframe certificate failure stays blocked without marking the healthy top-level page failed');

    stage = 'certificate refusal UX';
    await shell.command({ action: 'navigate', input: `${rogue.origin('site')}/basic.html?t=rogue` });
    await wait(() => shell.state().message.includes('Page could not load'));
    assert.equal(rogue.seen('rogue').length, 0); assert.match(shell.state().message, /Page could not load/);
    assert.equal(shell.state().httpFallback, null, 'BUG-136: a certificate error never offers HTTP');
    await wait(() => evaluate<boolean>(shell.ui.webContents, "document.getElementById('message').textContent.includes('Page could not load')"));
    await shell.command({ action: 'navigate', input: `https://other.localhost:${server.port}/basic.html?t=wrong-host` });
    await wait(() => shell.state().message.includes('Page could not load'));
    assert.equal(server.seen('wrong-host').length, 0); assert.match(shell.state().message, /Page could not load/);
    assert.equal(http.observed.length, 0);
    pass('wrong leaf and wrong hostname fail closed with a visible load-error message; no HTTP fallback or bypass');

    stage = 'production lists over HTTPS';
    const startup = await initializeShield(ROOT, () => false); assert.ok(startup); assert.equal(startup.status.state, 'active');
    const actualProfile = createNormalProfile(startup.shield, 'persist:https-real-lists');
    actualProfile.pipeline.configureModes(startup.status, startup.strict);
    const removeActualTrust = trustFixtureCertificate(actualProfile.session, tls);
    const actual = new BrowserShell(ROOT, actualProfile, startup.status); owned.push(actual);
    await actual.open(url('annoyance.html', 'real-balanced'));
    await wait(() => paths('real-balanced', 'cdn').includes('http:/newsletterpopup.js'));
    assert.equal(server.seen('real-balanced', 'cdn').filter((r) => r.path === '/ad_header.js').length, 0);
    await actual.tabs.active!.contents.executeJavaScript("document.querySelector('audio').play()", true);
    const media = actual.tabs.active!, marker = await evaluate(media.contents, 'window.pageMarker');
    await wait(() => media.contents.isCurrentlyAudible());
    await actual.command({ action: 'shield-mode', mode: 'strict' });
    const strict = actual.tabs.createTab(actualProfile); await actual.tabs.navigate(strict, url('annoyance.html', 'real-strict'));
    await wait(() => paths('real-strict', 'cdn').includes('http:/ordinary.js'));
    await wait(() => evaluate<boolean>(strict.contents, "getComputedStyle(document.querySelector('.js-cookie-light')).display === 'none'"));
    assert.equal(server.seen('real-strict', 'cdn').filter((r) => ['/ad_header.js', '/newsletterpopup.js'].includes(r.path)).length, 0);
    assert.equal(await evaluate(strict.contents, 'window.consentClicks'), 0);
    assert.equal(await evaluate(media.contents, 'window.pageMarker'), marker); assert.ok(media.contents.isCurrentlyAudible());
    assert.equal(server.seen('real-balanced', 'site').filter((r) => r.path === '/annoyance.html').length, 1);
    pass('bundled Balanced/Strict work over HTTPS; Strict hides annoyance prompts without consent clicks and mode/tab changes preserve started audio');

    stage = 'HTTPS persisted restore';
    const store = SessionStore.open(path.join(temporary, 'restore')); store.update([{ url: url('basic.html', 'persisted'), title: 'HTTPS saved' }], 0); store.flush();
    const restoredShell = new BrowserShell(ROOT, profile, status, undefined, undefined, undefined, SessionStore.open(path.join(temporary, 'restore')));
    owned.push(restoredShell); await restoredShell.open(); assert.equal(server.seen('persisted').length, 0);
    await restoredShell.command({ action: 'reload' });
    await wait(() => paths('persisted', 'cdn').includes('upgrade:/ws')); assert.equal(server.seen('persisted', 'ads').length, 0);
    pass('persisted HTTPS session returns dormant and its explicit opening remains protected from the first request');

    removeActualTrust();
    stage = 'explicit HTTP indicator';
    await shell.command({ action: 'navigate', input: `${http.origin('site')}/basic.html?t=explicit-http` });
    await wait(() => http.seen('explicit-http', 'site').length > 0);
    assert.ok(http.seen('explicit-http', 'site').length);
    try {
      await wait(() => evaluate<boolean>(shell.ui.webContents, "document.getElementById('security').textContent === 'HTTP · Not encrypted'"));
    } catch (error: unknown) {
      console.error('HTTP fixture indicator evidence', JSON.stringify({
        tabs: shell.state().tabs.map(({ id, url, loading }) => ({ id, url, loading })),
        activeId: shell.state().activeId,
        indicator: await evaluate<string>(shell.ui.webContents, "document.getElementById('security').textContent").catch(() => '[unavailable]'),
      }));
      throw error;
    }
    pass('explicit HTTP remains an owner choice and is visibly marked Not encrypted');
  } finally {
    removeTrust(); for (const owner of owned) if (!owner.window.isDestroyed()) owner.window.destroy();
    await server.stop(); await rogue.stop(); await http.stop();
  }
}

void run().then(async () => {
  await networkLog?.discard();
  clearTimeout(timeout); fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/https-results.json'), JSON.stringify({ checks, count: checks.length, runtime: process.versions.electron }, null, 2));
  console.log(`HTTPS summary: ${checks.length} PASS`); app.exit(0);
}).catch(async (error: unknown) => {
  console.error(`FAIL [https] ${stage}`, error);
  const changes = await networkLog?.changesSince(lastPass).catch(() => []) ?? [];
  const kept = await networkLog?.keep().catch(() => []) ?? [];
  if (kept.length) console.error(`Network logs kept: ${kept.join(', ')}`);
  clearTimeout(timeout);
  if (changes.length) {
    console.error(`ENVIRONMENT [https] Windows reported ${changes.join(', ')} during "${stage}"; Chromium aborts in-flight requests on network changes (ERR_NETWORK_CHANGED).`);
    app.exit(NETWORK_CHANGE_EXIT); return;
  }
  app.exit(1);
});
