/**
 * BUG-141 native pop-up suite: EasyList-shaped `$popup` rules against real clicks.
 *
 * Loopback fixture only (site/cdn/ads.localhost), TEMP profiles, synthetic input, visible test window.
 * Every "never reached" check uses the requests the fixture server actually received.
 *
 * Run: npm run build; npm run test:popups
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
import type { RequestDecisionEvent } from '../../src/main/shield/pipeline';
import { HorizonShield } from '../../src/main/shield/shield';
import { siteOf } from '../../src/main/shield/site';
import { isWebsiteTab, type Tab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { ShieldStatus } from '../../src/shared/browser';
import { listenLoopback } from '../fixtures/loopback';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-popups-')));
app.on('window-all-closed', () => undefined);

/** EasyList-shaped fixture rules. Only the `$popup` rules name pop-up targets. */
const FILTERS = [
  '! VOID HORIZON pop-up fixture list (test-only)',
  '||ads.localhost^',
  '||ads.localhost^$popup',
  '@@||ads.localhost^*/allowed-pop.html$popup',
  '||cdn.localhost^*/tp-pop.html$popup,third-party',
  // EasyList's pattern-less form: every third-party pop-up opened from this site.
  '$popup,third-party,domain=cdn.localhost',
].join('\n');

type Host = 'site' | 'cdn' | 'ads';
interface Seen { readonly host: string; readonly path: string; readonly token: string }

let stage = 'startup';
const results: string[] = [];
const timer = setTimeout(() => { console.error(`Pop-up suite timeout at: ${stage}`); app.exit(1); }, 150000);
process.on('uncaughtException', (error) => { console.error(stage, error); app.exit(1); });
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>, what: string, timeoutMs = 10000): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) { if (await predicate()) return; await delay(40); }
  throw new Error(`Timed out: ${stage}: ${what}`);
}
function pass(name: string): void { results.push(name); console.log(`PASS [popups] ${name}`); }

const seen: Seen[] = [];
let port = 0;
const origin = (host: Host): string => `http://${host}.localhost:${port}`;

/** The opener page. `mode` picks the pop-up pattern; the whole viewport is the click target. */
function openerPage(mode: string, token: string): string {
  const q = `?t=${token}`;
  const target: Record<string, string> = {
    direct: `${origin('ads')}/landing.html${q}`,
    tp: `${origin('cdn')}/tp-pop.html${q}`,
    exception: `${origin('ads')}/allowed-pop.html${q}`,
    fine: `${origin('cdn')}/fine.html${q}`,
    hop: `${origin('cdn')}/hop${q}`,
    elsewhere: `${origin('site')}/elsewhere.html${q}`,
  };
  const cover = 'position:fixed;inset:0;display:block;background:#eee';
  if (mode === 'link') {
    // A fake "play" button that is really an ad link opening a new tab.
    return `<!doctype html><title>opener link</title><a id="cover" style="${cover}" target="_blank" href="${origin('ads')}/landing.html${q}">Play</a>`;
  }
  if (mode === 'frame') {
    return `<!doctype html><title>opener frame</title><iframe src="${origin('cdn')}/tp-pop.html${q}"></iframe>`;
  }
  const script = mode === 'blank'
    ? `const w = window.open('about:blank'); window.__result = w === null ? 'null' : 'window'; if (w) w.location.href = ${JSON.stringify(target['direct'])};`
    : mode === 'then-fine'
      ? `const ad = window.open(${JSON.stringify(target['direct'])}); const real = window.open(${JSON.stringify(target['fine'])});
         window.__result = (ad === null ? 'null' : 'window') + ',' + (real === null ? 'null' : 'window');`
      : `const w = window.open(${JSON.stringify(target[mode])}); window.__result = w === null ? 'null' : 'window';`;
  // A click-anywhere pop-under: one listener on the whole document, like ad scripts install.
  return `<!doctype html><title>opener ${mode}</title><div id="cover" style="${cover}">Video</div>
<script>window.__result = 'none'; document.addEventListener('click', () => { ${script} }, { once: true });</script>`;
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'unknown'}`);
  const host = url.hostname.replace(/\.localhost$/, '');
  const token = url.searchParams.get('t') ?? '';
  seen.push({ host, path: url.pathname, token });
  response.setHeader('cache-control', 'no-store');
  if (url.pathname === '/hop') {
    // An ad redirector: the first hop is unlisted, the landing page is a pop-up ad server.
    response.writeHead(302, { location: `${origin('ads')}/landing.html?t=${token}` });
    response.end();
    return;
  }
  response.setHeader('content-type', 'text/html; charset=utf-8');
  if (url.pathname === '/opener.html') { response.end(openerPage(url.searchParams.get('mode') ?? '', token)); return; }
  response.end(`<!doctype html><title>page</title>
<script>document.title = ${JSON.stringify(url.pathname)} + ' opener:' + (window.opener ? 'yes' : 'no');</script>`);
});

const reached = (host: Host, token: string, file?: string): string[] =>
  seen.filter((entry) => entry.host === host && entry.token === token && (file === undefined || entry.path === file)).map((entry) => entry.path);

async function click(contents: WebContents): Promise<void> {
  contents.focus();
  await delay(150);
  contents.sendInputEvent({ type: 'mouseDown', x: 80, y: 80, button: 'left', clickCount: 1 });
  contents.sendInputEvent({ type: 'mouseUp', x: 80, y: 80, button: 'left', clickCount: 1 });
}

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  port = await listenLoopback(server);
  const shield = HorizonShield.fromLists([{ name: 'Pop-up fixture', text: FILTERS }]);
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'Pop-up fixture', version: 'test' }], detail: '' };
  const profile = createNormalProfile(shield, `persist:popups-${process.pid}`);
  const shell = new BrowserShell(ROOT, profile, status);
  const events: RequestDecisionEvent[] = [];
  profile.pipeline.addObserver((event) => { if (event.resourceType === 'popup') events.push(event); });
  let privateProfile: BrowsingProfile | undefined;
  let privateShell: BrowserShell | undefined;
  let sequence = 0;

  /** Load the opener for `mode` in a new tab of `owner`, wait until it is ready, click it. */
  const clickOpener = async (owner: BrowserShell, owned: BrowsingProfile, mode: string, host: Host = 'site'): Promise<{ tab: Tab; token: string; before: number }> => {
    const token = `${mode}-${++sequence}`;
    stage = `${mode} (${token})`;
    const tab = owner.tabs.createTab(owned);
    await owner.tabs.navigate(tab, `${origin(host)}/opener.html?t=${token}&mode=${mode}`);
    await wait(() => !tab.contents.isLoading(), 'opener loaded');
    const before = owner.tabs.all.length;
    if (mode !== 'frame') await click(tab.contents);
    return { tab, token, before };
  };
  const result = (tab: Tab): Promise<string> => tab.contents.executeJavaScript('String(window.__result)') as Promise<string>;
  const popupOf = (owner: BrowserShell, tab: Tab): Tab | undefined => owner.tabs.all.find((other) => other.openerId === tab.id);
  const closeAll = async (owner: BrowserShell): Promise<void> => { await owner.tabs.closeAll(); };
  const blockedCount = (owner: BrowserShell, tab: Tab): number => owner.state().tabs.find((entry) => entry.id === tab.id)?.blocked ?? -1;

  try {
    await shell.open('about:blank'); shell.window.show();

    // 1. Click-anywhere pop-under to a listed pop-up ad server: refused before anything is created.
    {
      const totalBefore = shell.state().blockedTotal;
      const { tab, token, before } = await clickOpener(shell, profile, 'direct');
      await wait(async () => (await result(tab)) !== 'none', 'click handler ran');
      await delay(800);
      assert.equal(await result(tab), 'null', 'window.open returns null for a refused pop-up');
      assert.equal(shell.tabs.all.length, before, 'no pop-up tab was created');
      assert.deepEqual(reached('ads', token), [], 'the pop-up ad server never received a request');
      const decision = shell.tabs.popupLog.at(-1)!;
      assert.equal(decision.reason, 'shield'); assert.equal(decision.allowed, false); assert.match(decision.url, /landing\.html/);
      const event = events.at(-1)!;
      assert.equal(event.decision.action, 'block'); assert.equal(event.webContentsId, tab.id);
      assert.ok('rule' in event.decision && event.decision.rule?.includes('popup'), `rule reads as a pop-up rule: ${JSON.stringify(event.decision)}`);
      await wait(() => blockedCount(shell, tab) === 1, 'opener counts one blocked pop-up');
      assert.equal(shell.state().blockedTotal, totalBefore + 1, 'window total counts it once');
      pass('click-anywhere pop-under to a listed ad server is refused, never sent, counted once on the opener');
      await closeAll(shell);
    }

    // 2. Fake "play" link with target=_blank to an ad server (misleading link).
    {
      const { tab, token, before } = await clickOpener(shell, profile, 'link');
      await wait(() => shell.tabs.popupLog.some((entry) => entry.url.includes(token)), 'link decision recorded');
      await delay(500);
      assert.equal(shell.tabs.all.length, before, 'no ad tab was created');
      assert.deepEqual(reached('ads', token), [], 'the ad server never received a request');
      assert.equal(shell.tabs.popupLog.at(-1)!.reason, 'shield');
      assert.equal(tab.contents.getURL().includes('/opener.html'), true, 'the page itself stays put');
      pass('a target=_blank ad link opens nothing and sends nothing');
      await closeAll(shell);
    }

    // 3. Blank pop-up that the opener then sends to the ad server.
    {
      const { tab, token, before } = await clickOpener(shell, profile, 'blank');
      await wait(() => shell.tabs.popupLog.some((entry) => entry.reason === 'shield' && entry.url.includes(token)), 'blank pop-up navigation refused');
      await wait(() => shell.tabs.all.length === before, 'blank pop-up closed');
      assert.equal(shell.tabs.active?.id, tab.id, 'the opener tab is shown again');
      await delay(500);
      assert.deepEqual(reached('ads', token), [], 'the ad server never received a request');
      pass('about:blank pop-up redirected by script to an ad server closes before any request');
      await closeAll(shell);
    }

    // 4. Pop-up through an unlisted redirector that lands on the ad server.
    {
      const { tab, token, before } = await clickOpener(shell, profile, 'hop');
      await wait(() => shell.tabs.popupLog.some((entry) => entry.reason === 'shield' && entry.url.includes(token)), 'redirect refused');
      await wait(() => shell.tabs.all.length === before, 'redirected pop-up closed');
      assert.equal(shell.tabs.active?.id, tab.id, 'the opener tab is shown again');
      await delay(500);
      assert.deepEqual(reached('cdn', token), ['/hop'], 'the unlisted first hop was requested');
      assert.deepEqual(reached('ads', token), [], 'the redirect target was never requested');
      pass('a pop-up redirect hop into an ad server is cancelled before the redirect is followed');
      await closeAll(shell);
    }

    // 5. `$popup,third-party`: refused from another site, allowed from the same site.
    {
      const third = await clickOpener(shell, profile, 'tp');
      await wait(async () => (await result(third.tab)) !== 'none', 'third-party click ran');
      await delay(600);
      assert.equal(await result(third.tab), 'null');
      assert.deepEqual(reached('cdn', third.token, '/tp-pop.html'), []);
      await closeAll(shell);
      const first = await clickOpener(shell, profile, 'tp', 'cdn');
      await wait(() => popupOf(shell, first.tab) !== undefined, 'first-party pop-up opened');
      await wait(() => reached('cdn', first.token, '/tp-pop.html').length === 1, 'first-party pop-up loaded');
      pass('$popup,third-party keeps its list meaning against the opener page');
      await closeAll(shell);
    }

    // 5b. Pattern-less rule: an unlisted third-party address opened from the listed site is refused.
    {
      const { tab, token, before } = await clickOpener(shell, profile, 'elsewhere', 'cdn');
      await wait(async () => (await result(tab)) !== 'none', 'listed-site click ran');
      await delay(600);
      assert.equal(await result(tab), 'null');
      assert.equal(shell.tabs.all.length, before);
      assert.deepEqual(reached('site', token, '/elsewhere.html'), []);
      pass('"$popup,third-party,domain=" refuses third-party pop-ups from that site only');
      await closeAll(shell);
    }

    // 6. A `@@...$popup` exception and an unlisted pop-up both open normally, with window.opener.
    {
      const excepted = await clickOpener(shell, profile, 'exception');
      await wait(() => reached('ads', excepted.token, '/allowed-pop.html').length === 1, 'excepted pop-up loaded');
      await closeAll(shell);
      const fine = await clickOpener(shell, profile, 'fine');
      await wait(() => popupOf(shell, fine.tab) !== undefined, 'ordinary pop-up opened');
      const popup = popupOf(shell, fine.tab)!;
      await wait(() => popup.contents.getTitle().includes('opener:'), 'ordinary pop-up titled');
      assert.equal(popup.contents.getTitle(), '/fine.html opener:yes', 'window.opener is kept (sign-in style pop-ups)');
      assert.equal(popup.popupGuard, undefined, 'the guard ends once the pop-up commits its page');
      assert.equal(events.at(-1)?.decision.action, 'allow');
      pass('@@$popup exceptions and ordinary pop-ups still open, keeping window.opener');
      await closeAll(shell);
    }

    // 7. Refusing an ad pop-up keeps the gesture for the real pop-up the same click opens.
    {
      const { tab, token } = await clickOpener(shell, profile, 'then-fine');
      await wait(async () => (await result(tab)) !== 'none', 'double-open click ran');
      assert.equal(await result(tab), 'null,window');
      await wait(() => reached('cdn', token, '/fine.html').length === 1, 'real pop-up loaded');
      assert.deepEqual(reached('ads', token), []);
      pass('the real pop-up opened by the same click still opens after the ad one is refused');
      await closeAll(shell);
    }

    // 8. Pop-up rules never block an ordinary subframe (the rewrite stays in the pop-up engine).
    {
      const { token } = await clickOpener(shell, profile, 'frame');
      await wait(() => reached('cdn', token, '/tp-pop.html').length === 1, 'third-party frame loaded');
      pass('a $popup-only rule does not block the same address as a subframe');
      await closeAll(shell);
    }

    // 9. "Off for this site" on the opener's site lets its pop-ups through, visibly as an exception.
    {
      const site = siteOf(origin('site'))!;
      profile.pipeline.exceptions.set(site, true);
      try {
        const { tab, token } = await clickOpener(shell, profile, 'direct');
        await wait(() => popupOf(shell, tab) !== undefined, 'excepted site pop-up opened');
        await wait(() => reached('ads', token, '/landing.html').length === 1, 'excepted site pop-up loaded');
        assert.equal(events.at(-1)?.decision.action, 'exception');
      } finally { profile.pipeline.exceptions.set(site, false); }
      pass('"Off for this site" lets that site\'s pop-ups open and reports an exception');
      await closeAll(shell);
    }

    // 10. Private windows apply the same pop-up rules.
    {
      privateProfile = createPrivateProfile(shield);
      privateShell = new BrowserShell(ROOT, privateProfile, status);
      await privateShell.open('about:blank'); privateShell.window.show();
      const { tab, token, before } = await clickOpener(privateShell, privateProfile, 'direct');
      await wait(async () => (await result(tab)) !== 'none', 'private click ran');
      await delay(600);
      assert.equal(await result(tab), 'null');
      assert.equal(privateShell.tabs.all.length, before);
      assert.deepEqual(reached('ads', token), []);
      pass('private windows refuse listed pop-ups too');
    }

    fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'test-results/popups-results.json'), JSON.stringify({ passed: results.length, results, runtime: process.versions }, null, 2));
    console.log(`Pop-up summary: ${results.length} PASS`);
  } finally {
    if (privateShell) await privateShell.tabs.closeAll().catch(() => undefined);
    if (privateProfile) await disposePrivateProfile(privateProfile).catch(() => undefined);
    await shell.tabs.closeAll().catch(() => undefined);
    server.closeAllConnections(); server.close();
  }
}

void run().then(() => { clearTimeout(timer); app.exit(0); })
  .catch((error: unknown) => { console.error(`FAIL [popups] ${stage}`, error); clearTimeout(timer); app.exit(1); });
