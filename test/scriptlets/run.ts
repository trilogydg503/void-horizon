/**
 * BUG-143 native scriptlet suite: uBlock-style `##+js(...)` rules select VOID HORIZON's fixed
 * scriptlets on real pages, installed before the page's first script.
 *
 * Loopback fixture only (site/cdn/ads/player.localhost), TEMP profiles, synthetic click, visible
 * test window. Pop-up checks use the requests the fixture server actually received.
 *
 * Run: npm run build; npm run test:scriptlets
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { app, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile, type BrowsingProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { HorizonShield } from '../../src/main/shield/shield';
import { siteOf } from '../../src/main/shield/site';
import { isWebsiteTab, type Tab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { ShieldStatus } from '../../src/shared/browser';
import { listenLoopback } from '../fixtures/loopback';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-scriptlets-')));
app.on('window-all-closed', () => undefined);

/** uBlock-filters-shaped fixture rules. `player.localhost` stands in for a YouTube player origin. */
const RULES = [
  '! VOID HORIZON scriptlet fixture list (test-only)',
  'aopr, adsbygoogle_popunder',
  'set, adConfig.preroll, false',
  'nowoif, /tracker|popads/',
  'nostif, detectAdblock',
  'aeld, click, popMagic',
  'acs, adLoaderReady, AD_INLINE',
  'rmnt, #text, SPONSORED-TEXT',
  'json-prune, ads',
];
const FILTERS = [RULES[0], ...RULES.slice(1).flatMap((rule) => [`site.localhost##+js(${rule})`, `player.localhost##+js(${rule})`])].join('\n');

let stage = 'startup';
const results: string[] = [];
const timer = setTimeout(() => { console.error(`Scriptlet suite timeout at: ${stage}`); app.exit(1); }, 150000);
process.on('uncaughtException', (error) => { console.error(stage, error); app.exit(1); });
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>, what: string, timeoutMs = 8000): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) { if (await predicate()) return; await delay(50); }
  throw new Error(`Timed out: ${stage}: ${what}`);
}
function pass(name: string): void { results.push(name); console.log(`PASS [scriptlets] ${name}`); }

let port = 0;
const seen: { host: string; path: string; token: string }[] = [];
const origin = (host: string): string => `http://${host}.localhost:${port}`;

function page(token: string): string {
  const pop = `${origin('ads')}/popads.html?t=${token}`, fine = `${origin('cdn')}/fine.html?t=${token}`;
  return `<!doctype html><title>scriptlets</title>
<script>
window.__r = {};
try { void window.adsbygoogle_popunder; window.__r.aopr = 'read'; } catch (e) { window.__r.aopr = e.name; }
window.adConfig = { preroll: true }; window.__r.set = String(window.adConfig.preroll);
window.adLoaderReady = 1;
window.__r.openNative = Function.prototype.toString.call(window.open).includes('[native code]');
window.__r.leak = [typeof runScriptlets, typeof require, typeof process].join(',');
</script>
<script>/* AD_INLINE */ try { void window.adLoaderReady; window.__r.acsAd = 'ran'; } catch (e) { window.__r.acsAd = e.name; }</script>
<script>try { void window.adLoaderReady; window.__r.acsOther = 'ran'; } catch (e) { window.__r.acsOther = e.name; }</script>
<p id="sp">SPONSORED-TEXT here</p><p id="keep">normal text</p>
<div id="cover" style="position:fixed;inset:0;background:#eee"></div>
<script>
window.__r.timer = 'pending';
setTimeout(function detectAdblock() { window.__r.timer = 'detector ran'; }, 50);
setTimeout(function () { window.__r.other = 'ran'; }, 50);
document.addEventListener('click', function popMagic() { window.__r.popMagic = 'ran'; });
document.addEventListener('click', function real() {
  window.__r.real = 'ran';
  const a = window.open(${JSON.stringify(pop)}), b = window.open(${JSON.stringify(fine)});
  window.__r.open = (a === null ? 'null' : 'win') + ',' + (b === null ? 'null' : 'win');
}, { once: true });
</script>`;
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'unknown'}`);
  const token = url.searchParams.get('t') ?? '';
  seen.push({ host: url.hostname.replace(/\.localhost$/, ''), path: url.pathname, token });
  response.setHeader('cache-control', 'no-store');
  response.setHeader('content-type', 'text/html; charset=utf-8');
  response.end(url.pathname === '/page.html' ? page(token) : '<!doctype html><title>other</title>');
});
const reached = (host: string, token: string, file: string): number => seen.filter((e) => e.host === host && e.token === token && e.path === file).length;

interface Report { aopr?: string; set?: string; acsAd?: string; acsOther?: string; timer?: string; other?: string; popMagic?: string;
  real?: string; open?: string; openNative?: boolean; leak?: string; sp?: string; keep?: string }
const report = async (contents: WebContents): Promise<Report> => await contents.executeJavaScript(
  `({ ...window.__r, sp: document.getElementById('sp').textContent, keep: document.getElementById('keep').textContent })`) as Report;

async function click(contents: WebContents): Promise<void> {
  contents.focus();
  await delay(150);
  contents.sendInputEvent({ type: 'mouseDown', x: 80, y: 80, button: 'left', clickCount: 1 });
  contents.sendInputEvent({ type: 'mouseUp', x: 80, y: 80, button: 'left', clickCount: 1 });
}

async function run(): Promise<void> {
  await app.whenReady();
  port = await listenLoopback(server);
  installCosmeticIpc(isWebsiteTab, [origin('player')]);
  const shield = HorizonShield.fromLists([{ name: 'Scriptlet fixture', text: FILTERS }]);
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'Scriptlet fixture', version: 'test' }], detail: '' };
  const profile = createNormalProfile(shield, `persist:scriptlets-${process.pid}`);
  const shell = new BrowserShell(ROOT, profile, status);
  let privateProfile: BrowsingProfile | undefined;
  let privateShell: BrowserShell | undefined;
  let sequence = 0;

  /** Load the page on `host`, let its timers run, click it, and return what the page saw. */
  const visit = async (owner: BrowserShell, owned: BrowsingProfile, host: string): Promise<{ tab: Tab; token: string; r: Report; before: number }> => {
    const token = `${host}-${++sequence}`;
    const tab = owner.tabs.createTab(owned);
    await owner.tabs.navigate(tab, `${origin(host)}/page.html?t=${token}`);
    await wait(() => !tab.contents.isLoading(), 'page loaded');
    await delay(300);
    const before = owner.tabs.all.length;
    await click(tab.contents);
    await wait(async () => (await report(tab.contents)).open !== undefined, 'click handler ran');
    await delay(700);
    return { tab, token, r: await report(tab.contents), before };
  };
  /** Negative control: nothing applied. Chromium allows one pop-up per click, so the ad pop-up opens and uses it up. */
  const untouched = async (visited: Promise<{ r: Report; token: string }>): Promise<void> => {
    const { r, token } = await visited;
    assert.equal(r.aopr, 'read'); assert.equal(r.set, 'true'); assert.equal(r.acsAd, 'ran'); assert.equal(r.timer, 'detector ran');
    assert.equal(r.popMagic, 'ran'); assert.equal(r.open, 'win,null'); assert.equal(r.sp, 'SPONSORED-TEXT here');
    await wait(() => reached('ads', token, '/popads.html') === 1, 'the unlisted ad pop-up reached the fixture');
  };

  try {
    await shell.open('about:blank'); shell.window.show();

    stage = 'listed site';
    const listed = await visit(shell, profile, 'site');
    const r = listed.r;
    assert.equal(r.aopr, 'ReferenceError', 'aopr: the first page script reading the property is aborted');
    assert.equal(r.set, 'false', 'set: the constant is in place before the first page script');
    pass('aopr and set act before the page\'s first script runs');

    assert.equal(r.acsAd, 'ReferenceError', 'acs aborts the inline script containing the needle');
    assert.equal(r.acsOther, 'ran', 'acs leaves other scripts reading the same property alone');
    pass('acs aborts only the inline script whose text matches');

    assert.equal(r.timer, 'pending', 'nostif: the matching timer never ran');
    assert.equal(r.other, 'ran', 'other timers run');
    assert.equal(r.popMagic, undefined, 'aeld: the matching click listener was never added');
    assert.equal(r.real, 'ran', 'other click listeners still run');
    pass('nostif and aeld defuse only the matching timer and listener');

    assert.equal(r.open, 'null,win', 'nowoif refuses the matching window.open only');
    await wait(() => reached('cdn', listed.token, '/fine.html') === 1, 'non-matching pop-up loaded');
    assert.equal(reached('ads', listed.token, '/popads.html'), 0, 'the refused pop-up was never requested');
    assert.equal(shell.tabs.all.length, listed.before + 1, 'only the non-matching pop-up opened a tab');
    pass('nowoif refuses an unlisted ad pop-up in the page; the request is never sent');

    assert.equal(r.sp, '', 'rmnt removed the matching text node');
    assert.equal(r.keep, 'normal text');
    pass('rmnt removes matching text nodes and keeps the rest');

    assert.equal(r.openNative, true, 'the wrapped window.open still reads as native code');
    assert.equal(r.leak, 'undefined,undefined,undefined', 'no runtime, require or process in the page world');
    pass('the page world sees native-looking wrappers and no VOID HORIZON globals');
    await shell.tabs.closeAll();

    stage = 'other host';
    await untouched(visit(shell, profile, 'cdn'));
    pass('the same page on an unlisted host runs untouched');
    await shell.tabs.closeAll();

    stage = 'youtube player origin';
    await untouched(visit(shell, profile, 'player'));
    pass('YouTube player origins get no list scriptlets (the separate YouTube choice governs them)');
    await shell.tabs.closeAll();

    stage = 'off for this site';
    const site = siteOf(`${origin('site')}/`)!;
    profile.pipeline.exceptions.set(site, true);
    try { await untouched(visit(shell, profile, 'site')); } finally { profile.pipeline.exceptions.set(site, false); }
    pass('"Off for this site" runs the page untouched');
    await shell.tabs.closeAll();

    stage = 'private window';
    privateProfile = createPrivateProfile(shield);
    privateShell = new BrowserShell(ROOT, privateProfile, status);
    await privateShell.open('about:blank'); privateShell.window.show();
    const priv = await visit(privateShell, privateProfile, 'site');
    assert.equal(priv.r.aopr, 'ReferenceError'); assert.equal(priv.r.open, 'null,win'); assert.equal(priv.r.timer, 'pending');
    assert.equal(reached('ads', priv.token, '/popads.html'), 0);
    pass('private windows run the same scriptlets');

    fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'test-results/scriptlets-results.json'), JSON.stringify({ passed: results.length, results, runtime: process.versions }, null, 2));
    console.log(`Scriptlet summary: ${results.length} PASS`);
  } finally {
    if (privateShell) await privateShell.tabs.closeAll().catch(() => undefined);
    if (privateProfile) await disposePrivateProfile(privateProfile).catch(() => undefined);
    await shell.tabs.closeAll().catch(() => undefined);
    server.closeAllConnections(); server.close();
  }
}

void run().then(() => { clearTimeout(timer); app.exit(0); })
  .catch((error: unknown) => { console.error(`FAIL [scriptlets] ${stage}`, error); clearTimeout(timer); app.exit(1); });
