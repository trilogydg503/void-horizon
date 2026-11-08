/**
 * BUG-136: logging in to an HTTP-only router (owner's home router at 192.168.88.1).
 *
 * A typed bare address opens as HTTPS first. An HTTP-only device then fails, and the
 * tab used to stay blank. The fixture "router" is a loopback HTTP-only server with a
 * login form, same-origin scripts like the real page, and a blocked third-party image.
 * The real router is never contacted by this suite.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { app, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { ShieldStatus } from '../../src/shared/browser';
import { FIXTURE_FILTERS } from '../fixtures/server';
import { listenLoopback } from '../fixtures/loopback';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-router-'));
app.setPath('userData', path.join(temporary, 'profile'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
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
function pass(name: string): void { checks.push(name); console.log(`PASS [router-login] ${name}`); stage = `after: ${name}`; }
process.on('uncaughtException', (error) => { console.error(stage, error); app.exit(1); });
const timeout = setTimeout(() => { console.error(`router-login timeout: ${stage}`); app.exit(1); }, 120_000);

interface Seen { method: string; path: string; host: string; body: string }

/** HTTP-only "router": what a TLS client hello gets back is not TLS, as on a real device. */
class RouterFixture {
  readonly seen: Seen[] = [];
  tlsAttempts = 0;
  port = 0;
  private readonly server = http.createServer((req, res) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk: string) => { if (body.length < 4096) body += chunk; });
    req.on('end', () => {
      const url = new URL(req.url ?? '/', 'http://router.invalid');
      this.seen.push({ method: req.method ?? '', path: url.pathname, host: req.headers.host ?? '', body });
      const send = (type: string, text: string): void => { res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }); res.end(text); };
      if (req.method === 'GET' && url.pathname === '/') send('text/html; charset=utf-8', this.loginPage());
      else if (req.method === 'GET' && url.pathname === '/js/encrypt.js') send('text/javascript', 'window.routerScript = "loaded";');
      else if (req.method === 'POST' && url.pathname === '/login') send('text/html; charset=utf-8', '<!doctype html><title>Router status</title><h1 id="status">Signed in</h1>');
      else { res.writeHead(404); res.end(); }
    });
  });

  constructor() { this.server.on('clientError', (_error, socket) => { this.tlsAttempts += 1; socket.destroy(); }); }

  async start(): Promise<void> { this.port = await listenLoopback(this.server); }
  async stop(): Promise<void> { await new Promise<void>((resolve) => this.server.close(() => resolve())); }
  requests(method: string, pathname: string): Seen[] { return this.seen.filter((item) => item.method === method && item.path === pathname); }

  private loginPage(): string {
    return `<!doctype html><title>Router login</title>
<script src="/js/encrypt.js"></script>
<img id="ad" src="http://ads.localhost:${this.port}/ad.png">
<form id="login" method="post" action="/login">
<input id="username" name="username" value="admin"><input id="password" name="password" type="password">
<button id="log-in">Log in</button></form>`;
  }
}

async function closedPort(): Promise<number> {
  const probe = net.createServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', () => resolve()));
  const { port } = probe.address() as net.AddressInfo;
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  return port;
}

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const router = new RouterFixture(); await router.start();
  const profile = createNormalProfile(HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]), 'persist:router-login');
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'Fixture', version: 'test' }], detail: '' };
  const shell = new BrowserShell(ROOT, profile, status);
  const ui = shell.ui.webContents;
  const uiText = (id: string): Promise<string> => evaluate<string>(ui, `document.getElementById(${JSON.stringify(id)}).textContent`);
  const offerShown = (): Promise<boolean> => evaluate<boolean>(ui, "!document.getElementById('http-fallback').hidden");
  try {
    await shell.open();
    await wait(() => shell.tabs.active !== undefined);
    const tab = shell.tabs.active!;
    const typed = `127.0.0.1:${router.port}/`, plain = `http://127.0.0.1:${router.port}/`;

    stage = 'typed router address tries HTTPS first';
    await shell.command({ action: 'navigate', input: typed });
    await wait(() => shell.state().httpFallback === plain);
    await wait(offerShown);
    assert.ok(router.tlsAttempts > 0, 'the HTTPS attempt reached the HTTP-only device');
    assert.equal(router.seen.length, 0, 'nothing was sent in plaintext before the owner chose HTTP');
    assert.match(await uiText('message'), /did not answer over HTTPS/);
    assert.match(await evaluate<string>(ui, "document.getElementById('http-fallback').title"), new RegExp(`${plain.replace(/[.]/g, '\\.')}.*not encrypted`, 'i'));
    pass('HTTP-only device: HTTPS fails, an explicit Open over HTTP offer appears, nothing sent in plaintext');

    stage = 'offer is bound to its tab';
    await assert.rejects(shell.command({ action: 'http-fallback', id: tab.id + 100_000 }));
    await shell.command({ action: 'new-tab' });
    await wait(async () => shell.state().httpFallback === null && !await offerShown());
    await assert.rejects(shell.command({ action: 'http-fallback', id: shell.tabs.active!.id }), /no HTTP offer/i);
    await shell.command({ action: 'close', id: shell.tabs.active!.id });
    await shell.command({ action: 'activate', id: tab.id });
    await wait(async () => shell.state().httpFallback === plain && await offerShown());
    assert.equal(router.seen.length, 0);
    pass('offer belongs to the failed tab only; other tabs and foreign ids cannot use it');

    stage = 'owner clicks Open over HTTP';
    await evaluate(ui, "document.getElementById('http-fallback').click()");
    await wait(() => router.requests('GET', '/').length === 1);
    await wait(() => evaluate<boolean>(tab.contents, "document.title === 'Router login' && window.routerScript === 'loaded' && !!document.getElementById('password')").catch(() => false));
    await wait(async () => await uiText('security') === 'HTTP · Not encrypted');
    await wait(async () => shell.state().httpFallback === null && !await offerShown());
    assert.equal(tab.contents.getURL(), plain);
    assert.equal(router.requests('GET', '/js/encrypt.js').length, 1, 'same-origin router script loads');
    await delay(300);
    assert.equal(router.seen.filter((item) => item.path === '/ad.png').length, 0, 'Horizon Shield still blocks on the HTTP page');
    pass('one click opens the router over HTTP, marked Not encrypted, with Horizon Shield still attached');

    stage = 'router login form submits';
    // Click the button as a person would; the click runs after this script returns so navigation cannot cut it off.
    await evaluate(tab.contents, "document.getElementById('password').value = 'fixture-only'; setTimeout(() => document.getElementById('log-in').click(), 0); true");
    await wait(() => router.requests('POST', '/login').length === 1);
    await wait(() => evaluate<boolean>(tab.contents, "document.getElementById('status')?.textContent === 'Signed in'").catch(() => false));
    const body = new URLSearchParams(router.requests('POST', '/login')[0]!.body);
    assert.equal(body.get('username'), 'admin'); assert.equal(body.get('password'), 'fixture-only');
    pass('router login form posts and the signed-in page loads');

    stage = 'refused HTTPS port';
    const closed = await closedPort();
    await shell.command({ action: 'navigate', input: `127.0.0.1:${closed}/` });
    await wait(() => shell.state().httpFallback === `http://127.0.0.1:${closed}/`);
    assert.match(shell.state().message, /ERR_CONNECTION_REFUSED/);
    await shell.command({ action: 'http-fallback', id: tab.id });
    await wait(() => /Page could not load/.test(shell.state().message));
    assert.equal(shell.state().httpFallback, null, 'a failed HTTP attempt does not offer anything further');
    pass('refused HTTPS (the owner\'s case) offers HTTP; a failed HTTP attempt ends with the plain error');

    stage = 'explicit https on a public name gets no offer';
    await shell.command({ action: 'navigate', input: 'https://void-horizon-no-such-host.invalid/' });
    await wait(() => /Page could not load/.test(shell.state().message));
    assert.equal(shell.state().httpFallback, null);
    pass('a non-local address that fails gets no HTTP offer');
  } finally {
    if (!shell.window.isDestroyed()) shell.window.destroy();
    await router.stop();
  }
}

void run().then(() => {
  clearTimeout(timeout); fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/router-login-results.json'), JSON.stringify({ checks, count: checks.length, runtime: process.versions.electron }, null, 2));
  console.log(`router-login summary: ${checks.length} PASS`); app.exit(0);
}).catch((error: unknown) => {
  console.error(`FAIL [router-login] ${stage}`, error);
  clearTimeout(timeout); app.exit(1);
});
