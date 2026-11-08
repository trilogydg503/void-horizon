/**
 * BUG-129: Google refuses a fresh sign-in ("This browser or app may not be secure").
 *
 * Other Electron browsers measured that Google rejects a Chrome-shaped user agent on an Electron engine and
 * accepts Electron's own identity (stablyai/orca#11518, aurigax-ai/ostia#626). VOID HORIZON therefore shows
 * Electron's unmodified user agent while a tab's page is on a Google sign-in host, in the request header and
 * in `navigator.userAgent` alike; every other site keeps BUG-120's plain Chromium form.
 *
 * Google is never contacted. The suite stands in `cdn.localhost` for the sign-in hosts through the test-only
 * host seam; the production list is covered by `test/unit/sign-in-identity.test.ts`.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { isStandardUserAgent, runtimeUserAgent, SIGN_IN_RESTART_LIMIT, useSignInHostsForTests } from '../../src/main/user-agent';
import type { ShieldStatus } from '../../src/shared/browser';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-sign-in-')));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
useSignInHostsForTests(['cdn.localhost']);
app.on('window-all-closed', () => undefined);
let stage = 'startup';
const checks: string[] = [];
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 15_000;
  while (Date.now() < end) { if (await predicate()) return; await delay(50); }
  throw new Error(`Timed out: ${stage}`);
}
async function evaluate<T>(contents: WebContents, code: string): Promise<T> { return await contents.executeJavaScript(code) as T; }
/** A page link as a person follows it. Without a gesture, Chromium's history intervention makes Back skip the entry. */
async function follow(contents: WebContents, url: string): Promise<void> { await contents.executeJavaScript(`location.href = ${JSON.stringify(url)}; true`, true); }
function pass(name: string): void { checks.push(name); console.log(`PASS [sign-in] ${name}`); stage = `after: ${name}`; }
process.on('uncaughtException', (error) => { console.error(stage, error); app.exit(1); });
const timeout = setTimeout(() => { console.error(`sign-in timeout: ${stage}`); app.exit(1); }, 120_000);

const WORKER_UA = "new Promise((resolve) => { const w = new Worker(URL.createObjectURL(new Blob(['postMessage(navigator.userAgent)']))); w.onmessage = (e) => { resolve(e.data); w.terminate(); }; })";
const BRANDS = "JSON.stringify((navigator.userAgentData?.brands ?? []).map((b) => b.brand).sort())";

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start();
  const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);
  const profile = createNormalProfile(shield, 'persist:sign-in-identity');
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'Fixture', version: 'test' }], detail: '' };
  const shell = new BrowserShell(ROOT, profile, status);
  const plain = app.userAgentFallback;
  const runtime = runtimeUserAgent();
  const signIn = (token: string): string => `${fixture.origin('cdn')}/signin.html?t=${token}`;
  const ordinary = (token: string): string => `${fixture.origin('site')}/basic.html?t=${token}`;
  const agents = (token: string, host?: string): (string | undefined)[] => fixture.seen(token, host).map((request) => request.userAgent);
  try {
    stage = 'identities';
    assert.ok(isStandardUserAgent(plain), plain);
    assert.ok(runtime !== undefined && runtime !== plain, String(runtime));
    assert.ok(runtime.includes(` Electron/${process.versions.electron} `) && runtime.includes(` Chrome/${process.versions.chrome} `), runtime);
    assert.equal(profile.session.getUserAgent(), plain);
    pass('the runtime identity is Electron\'s own unmodified user agent; the session default stays plain (BUG-120)');

    await shell.open();
    await wait(() => shell.tabs.active !== undefined);
    const tab = shell.tabs.active!;
    const page = (): Promise<string> => evaluate<string>(tab.contents, 'navigator.userAgent');
    const loaded = (fragment: string): Promise<void> => wait(() => !tab.contents.isLoading() && tab.contents.getURL().includes(fragment));

    stage = 'ordinary site';
    await shell.command({ action: 'navigate', input: ordinary('plain') });
    await loaded('t=plain'); await delay(300);
    assert.equal(await page(), plain);
    assert.ok(agents('plain').length > 1 && agents('plain').every((value) => value === plain), JSON.stringify(agents('plain')));
    const plainBrands = await evaluate<string>(tab.contents, BRANDS);
    pass('an ordinary site sees the plain Chromium user agent in requests and the page');

    stage = 'typed sign-in address';
    await shell.command({ action: 'navigate', input: signIn('typed') });
    await loaded('t=typed'); await delay(300);
    assert.equal(await page(), runtime);
    assert.equal(await evaluate(tab.contents, WORKER_UA), runtime);
    assert.deepEqual(agents('typed', 'cdn'), [runtime], 'the document request itself carries the runtime identity');
    assert.ok(agents('typed', 'site').length > 0 && agents('typed', 'site').every((value) => value === runtime), 'subresources follow the page identity');
    assert.equal(fixture.seen('typed', 'ads').length, 0, 'Horizon Shield still blocks on the sign-in page');
    assert.equal(await evaluate<string>(tab.contents, BRANDS), plainBrands, 'client hints are Chromium\'s own and unchanged');
    assert.equal(await evaluate<string>(tab.contents, "getComputedStyle(document.querySelector('.sponsored')).display"), 'none', 'cosmetics still apply');
    pass('a typed sign-in address: header, page, worker and subresources all present the runtime identity; Shield still blocks');

    stage = 'leaving the sign-in page by a link';
    await follow(tab.contents, ordinary('leave'));
    await loaded('t=leave'); await delay(300);
    assert.equal(await page(), plain);
    assert.ok(agents('leave').length > 1 && agents('leave').every((value) => value === plain), JSON.stringify(agents('leave')));
    pass('leaving the sign-in host returns the request and the page to the plain user agent');

    stage = 'link into the sign-in page';
    await follow(tab.contents, signIn('link'));
    await loaded('t=link'); await delay(300);
    assert.equal(await page(), runtime);
    assert.deepEqual(agents('link', 'cdn'), [runtime]);
    pass('a page link into the sign-in host switches header and page together');

    // Chromium reloads the visible page when the identity changes while it is loading. Clicking Sign in on a page
    // whose frames are still loading (YouTube) must still arrive on the sign-in page.
    stage = 'link while the page is still loading';
    await follow(tab.contents, ordinary('busy'));
    await loaded('t=busy');
    await evaluate(tab.contents, `{ const f = document.createElement('iframe'); f.src = ${JSON.stringify(`${fixture.origin('site')}/slow.html?t=busy-frame`)}; document.body.append(f); } true`);
    await wait(() => tab.contents.isLoading() && fixture.seen('busy-frame').length > 0);
    await follow(tab.contents, signIn('busy'));
    await loaded('t=busy'); await wait(() => tab.contents.getURL().includes('signin.html?t=busy')); await delay(300);
    assert.equal(await page(), runtime);
    assert.deepEqual(fixture.seen('busy', 'cdn').filter((request) => request.path === '/signin.html').map((request) => request.userAgent), [runtime], 'requested once, with the runtime identity, not reloaded');
    assert.equal(fixture.seen('busy', 'site').filter((request) => request.path === '/basic.html').length, 1, 'the busy page was not reloaded');
    pass('a sign-in link followed while the page is still loading arrives once, with the runtime identity');
    await follow(tab.contents, ordinary('leave2'));
    await loaded('t=leave2');
    await follow(tab.contents, signIn('link2'));
    await loaded('t=link2');

    stage = 'history';
    tab.contents.navigationHistory.goBack();
    await loaded('t=leave2'); await delay(300);
    assert.equal(await page(), plain);
    tab.contents.navigationHistory.goForward();
    await loaded('t=link2'); await delay(300);
    assert.equal(await page(), runtime);
    pass('back and forward keep each page on its own identity');

    // Chromium reloads the last committed page if the identity changes mid-load (inside did-redirect-navigation
    // that crashed Electron 45.2.2), so a boundary-crossing redirect is restarted as a new navigation.
    stage = 'redirect into the sign-in page';
    await shell.command({ action: 'navigate', input: `${fixture.origin('site')}/to-signin?t=redirect` });
    await loaded('signin.html?t=redirect'); await delay(300);
    assert.deepEqual(fixture.seen('redirect', 'site').filter((request) => request.path === '/to-signin').map((request) => request.userAgent), [plain], 'the ordinary hop that redirects stays plain');
    assert.deepEqual(agents('redirect', 'cdn'), [runtime], 'the sign-in page is requested once, with the runtime identity');
    assert.equal(await page(), runtime);
    assert.equal(tab.contents.getURL(), signIn('redirect'));
    pass('a server redirect into the sign-in host (as Gmail sends signed-out visitors) arrives with one consistent identity');

    stage = 'redirect out of the sign-in page';
    await follow(tab.contents, `${fixture.origin('cdn')}/leave-signin?t=redirect-out`);
    await loaded('basic.html?t=redirect-out'); await delay(300);
    assert.deepEqual(fixture.seen('redirect-out', 'cdn').filter((request) => request.path === '/leave-signin').map((request) => request.userAgent), [runtime], 'the sign-in hop that redirects keeps the runtime identity');
    const after = fixture.seen('redirect-out').filter((request) => request.path !== '/leave-signin').map((request) => request.userAgent);
    assert.ok(after.length > 1 && after.every((value) => value === plain), 'the ordinary page and its subresources are plain');
    assert.equal(fixture.seen('redirect-out', 'site').filter((request) => request.path === '/basic.html').length, 1, 'requested once');
    assert.equal(await page(), plain);
    pass('a redirect back out (as a finished sign-in returns to YouTube) lands on the plain identity');

    stage = 'redirect loop across the boundary';
    void tab.contents.loadURL(`${fixture.origin('site')}/loop?t=loop`).catch(() => undefined);
    await wait(async () => { await delay(400); return !tab.contents.isLoading() && fixture.seen('loop').length > 0; });
    await delay(500);
    const loopRequests = fixture.seen('loop').length;
    assert.ok(loopRequests >= SIGN_IN_RESTART_LIMIT && loopRequests <= SIGN_IN_RESTART_LIMIT + 25, `bounded: ${loopRequests} requests`);
    await delay(800);
    assert.equal(fixture.seen('loop').length, loopRequests, 'nothing keeps restarting after the loop ends');
    pass(`a redirect loop across the boundary ends (${loopRequests} requests) instead of restarting forever`);

    stage = 'private window';
    const privateProfile = createPrivateProfile(shield);
    const privateShell = new BrowserShell(ROOT, privateProfile, status);
    try {
      await privateShell.open();
      await wait(() => privateShell.tabs.active !== undefined);
      const privateTab = privateShell.tabs.active!;
      await privateShell.command({ action: 'navigate', input: signIn('private') });
      await wait(() => !privateTab.contents.isLoading() && privateTab.contents.getURL().includes('t=private'));
      assert.equal(await evaluate(privateTab.contents, 'navigator.userAgent'), runtime);
      assert.deepEqual(agents('private', 'cdn'), [runtime]);
      assert.equal(privateProfile.session.getUserAgent(), plain);
      pass('a private window behaves the same and its session default stays plain');
    } finally {
      const contents = privateShell.tabs.all.map((item) => item.contents);
      if (!privateShell.window.isDestroyed()) privateShell.window.destroy();
      await wait(() => contents.every((item) => item.isDestroyed()));
      await disposePrivateProfile(privateProfile);
    }
  } finally {
    if (!shell.window.isDestroyed()) shell.window.destroy();
    await fixture.stop();
  }
}

void run().then(() => {
  clearTimeout(timeout); fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/sign-in-identity-results.json'), JSON.stringify({ checks, count: checks.length, runtime: process.versions.electron }, null, 2));
  console.log(`sign-in summary: ${checks.length} PASS`); app.exit(0);
}).catch((error: unknown) => {
  console.error(`FAIL [sign-in] ${stage}`, error);
  clearTimeout(timeout); app.exit(1);
});
