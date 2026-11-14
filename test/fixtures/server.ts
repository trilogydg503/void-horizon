/**
 * Deterministic multi-origin fixture server for the Shield spike.
 *
 * One HTTP server, routed by Host header. Chromium resolves every
 * `*.localhost` name to loopback without DNS, so `site.localhost`,
 * `cdn.localhost`, `ads.localhost` and `tracker.localhost` are distinct
 * origins and hostnames without any test-only browser flags.
 *
 * Every request and WebSocket upgrade the server *receives* is recorded, so
 * tests assert on real server-observed traffic, not on blocker counters.
 */
import http from 'node:http';
import https from 'node:https';
import { mediaLifecyclePage } from './media-page';
import { perfFrame, perfPage } from './perf-page';
import type { AddressInfo } from 'node:net';
import { listenLoopback } from './loopback';

export interface ObservedRequest {
  readonly host: string;
  readonly path: string;
  readonly token: string | null;
  readonly kind: 'http' | 'upgrade';
  /** `performance.now()` in the server's process when the request arrived (benchmarks). */
  readonly time: number;
  /** The User-Agent header the server received (BUG-120). */
  readonly userAgent: string | undefined;
}

export const FIXTURE_HOSTS = ['site', 'cdn', 'ads', 'tracker'] as const;

/** Filter rules the spike Shield runs with. */
export const FIXTURE_FILTERS = [
  '! VOID HORIZON spike fixture list (test-only)',
  '||ads.localhost^',
  '||tracker.localhost^',
  'site.localhost###ad-banner',
  '##.sponsored',
  '##.late-ad',
  // Source-context rules (BUG-008): judged against the requesting document, not the referrer.
  // `^*` tolerates the fixture port between host and path.
  '||cdn.localhost^*/tp-script.js$third-party',
  '||cdn.localhost^*/tp-ws$third-party',
  '||cdn.localhost^*/scoped-img.png$domain=site.localhost',
  '||cdn.localhost^*/scoped-frame.html$subdocument,domain=site.localhost',
  '||cdn.localhost^*/surrogate.js$script,redirect=noopjs',
].join('\n');

export class FixtureServer {
  readonly observed: ObservedRequest[] = [];
  private readonly server: http.Server | https.Server;
  private portNumber = 0;

  constructor(private readonly tls?: { readonly key: string; readonly cert: string }) {
    this.server = tls ? https.createServer(tls, (req, res) => this.handle(req, res)) :
      http.createServer((req, res) => this.handle(req, res));
    this.server.on('upgrade', (req, socket) => {
      this.record(req, 'upgrade');
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    });
  }

  get port(): number {
    return this.portNumber;
  }

  origin(host: (typeof FIXTURE_HOSTS)[number]): string {
    return `${this.tls ? 'https' : 'http'}://${host}.localhost:${this.portNumber}`;
  }

  websocketOrigin(host: (typeof FIXTURE_HOSTS)[number]): string {
    return this.origin(host).replace(/^http/, 'ws');
  }

  /**
   * Loopback only (BUG-058). Plain HTTP serves ::1 and 127.0.0.1 because Chromium
   * tries ::1 first for *.localhost. The TLS fixture keeps its original 127.0.0.1-only
   * bind: with ::1 added the HTTPS suite stalled in 3 of ~20 runs (BUG-059 notes).
   */
  async start(): Promise<void> {
    if (this.tls) await new Promise<void>((resolve, reject) => { this.server.once('error', reject); this.server.listen(0, '127.0.0.1', () => resolve()); });
    else await listenLoopback(this.server);
    this.portNumber = (this.server.address() as AddressInfo).port;
  }

  async stop(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }

  /** Requests observed for one scenario token, optionally on one host. */
  seen(token: string, host?: string): ObservedRequest[] {
    return this.observed.filter((r) => r.token === token && (host === undefined || r.host === host));
  }

  private record(req: http.IncomingMessage, kind: ObservedRequest['kind']): URL {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'unknown'}`);
    this.observed.push({
      host: url.hostname.replace(/\.localhost$/, ''),
      path: url.pathname,
      token: url.searchParams.get('t'),
      kind,
      time: performance.now(),
      userAgent: req.headers['user-agent'],
    });
    return url;
  }

  private handle(req: http.IncomingMessage, res: http.ServerResponse): void {
    const url = this.record(req, 'http');
    const host = url.hostname.replace(/\.localhost$/, '');
    const token = url.searchParams.get('t') ?? '';
    const route = `${host}${url.pathname}`;
    const page = PAGES[route];
    if (page !== undefined) {
      const headers: http.OutgoingHttpHeaders = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' };
      if (route === 'site/basic.html') {
        headers['set-cookie'] = `vh_fixture=${encodeURIComponent(token)}; Path=/; SameSite=Lax`;
      }
      res.writeHead(200, headers);
      res.end(page(this, token));
      return;
    }
    switch (route) {
      case 'site/slow.html':
        // Held open so shell tests can act while a main-frame load is pending.
        setTimeout(() => {
          if (res.destroyed) return;
          res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
          res.end('<!doctype html><title>slow</title>');
        }, 4000);
        return;
      case 'site/sw.js':
        res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' });
        res.end(serviceWorker(this, token));
        return;
      case 'site/to-signin':
        // BUG-129: an ordinary page redirecting into the sign-in host (Gmail sends signed-out visitors there).
        res.writeHead(302, { location: `${this.origin('cdn')}/signin.html?t=${token}`, 'cache-control': 'no-store' });
        res.end();
        return;
      case 'cdn/leave-signin':
        // BUG-129: the sign-in host redirecting back out, as a finished sign-in returns to YouTube.
        res.writeHead(302, { location: `${this.origin('site')}/basic.html?t=${token}`, 'cache-control': 'no-store' });
        res.end();
        return;
      case 'site/loop': case 'cdn/loop':
        // BUG-129: a redirect loop across the sign-in boundary must still end.
        res.writeHead(302, { location: `${this.origin(host === 'site' ? 'cdn' : 'site')}/loop?t=${token}`, 'cache-control': 'no-store' });
        res.end();
        return;
      case 'cdn/redirect':
        res.writeHead(302, { location: `${this.origin('ads')}/redirected.js?t=${token}`, 'cache-control': 'no-store' });
        res.end();
        return;
      case 'cdn/tone.wav':
        res.writeHead(200, { 'content-type': 'audio/wav', 'cache-control': 'no-store' });
        res.end(toneWav());
        return;
      default:
        if (url.pathname.endsWith('.js')) {
          res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' });
          res.end(`/* ${route} */`);
        } else if (url.pathname.endsWith('.png') || url.pathname.endsWith('.gif')) {
          res.writeHead(200, { 'content-type': 'image/gif', 'cache-control': 'no-store' });
          res.end(PIXEL_GIF);
        } else {
          res.writeHead(200, { 'content-type': 'text/plain', 'cache-control': 'no-store' });
          res.end('ok');
        }
    }
  }
}

type PageBuilder = (server: FixtureServer, token: string) => string;

const PAGES: Record<string, PageBuilder> = {
  'site/media-lifecycle.html': (s, t) => mediaLifecyclePage(s.origin('cdn'), s.origin('ads'), s.origin('site'), t),
  'site/perf.html': (s, t) => perfPage(s.origin('cdn'), s.origin('site'), t),
  'cdn/perf-frame.html': (s, t) => perfFrame(s.origin('cdn'), t),
  'site/media-embed.html': (s, t) => `<!doctype html><iframe allowfullscreen src="${s.origin('cdn')}/media-frame.html?t=${t}"></iframe>`,
  'cdn/media-frame.html': () => '<!doctype html><button id="full" onclick="document.body.requestFullscreen().then(()=>window.result=true).catch(()=>window.result=false)">Fullscreen frame</button>',
  'site/page-tools.html': (s, t) => `<!doctype html><meta charset="utf-8"><title>Page tools fixture</title>
<p>horizon Horizon HORIZON</p><p>&lt;img src=x onerror=alert(1)&gt;</p>
<iframe src="${s.origin('cdn')}/page-tools-frame.html?t=${t}"></iframe>
<div id="ad-banner">ad banner</div><script src="${s.origin('ads')}/ad.js?t=${t}"></script>
<audio id="a" src="${s.origin('cdn')}/tone.wav?t=${t}" loop preload="auto"></audio>
<script>window.pageMarker = Math.random();</script>`,
  'cdn/page-tools-frame.html': () => '<!doctype html><p>horizon</p>',
  // Appearance: plain light pages with no dark design, and one with its own dark design.
  'site/appearance-light.html': (s, t) => `<!doctype html><meta charset="utf-8"><title>Light fixture</title>
<body style="margin:0;background:#ffffff;color:#000000"><div style="height:100vh">light ${t}</div>
<button id="popup" style="position:fixed;top:4px;left:4px" onclick="window.open('${s.origin('cdn')}/appearance-light.html?t=${t}-popup')">Popup</button></body>`,
  'cdn/appearance-light.html': (_s, t) => `<!doctype html><meta charset="utf-8"><title>Light popup fixture</title>
<body style="margin:0;background:#ffffff;color:#000000"><div style="height:100vh">light ${t}</div></body>`,
  'site/appearance-aware.html': (_s, t) => `<!doctype html><meta charset="utf-8"><meta name="color-scheme" content="light dark"><title>Aware fixture</title>
<style>body{margin:0;background:#ffffff}@media (prefers-color-scheme: dark){body{background:#123456}}</style><body><div style="height:100vh">aware ${t}</div></body>`,
  // BUG-129: stand-in for accounts.google.com (the sign-in suite maps cdn.localhost to a sign-in host).
  'cdn/signin.html': (s, t) => `<!doctype html><meta charset="utf-8"><title>Sign-in fixture</title>
<script src="${s.origin('ads')}/ad.js?t=${t}"></script>
<img id="ok" src="${s.origin('site')}/ok.png?t=${t}"><div class="sponsored">sponsored</div>
<form id="identifier"><input name="identifier" autocomplete="off"></form>`,
  'site/annoyance.html': (s, t) => `<!doctype html>
<html><head><meta charset="utf-8"><title>annoyance fixture</title>
<script src="${s.origin('cdn')}/newsletterpopup.js?t=${t}"></script>
<script src="${s.origin('cdn')}/ad_header.js?t=${t}"></script>
<script src="${s.origin('cdn')}/ordinary.js?t=${t}"></script>
</head><body>
<div class="js-cookie-light"><button id="accept" onclick="window.consentClicks++">Accept</button>Cookie banner</div>
<div id="oneSignalBell">Notification prompt</div><div id="content">Real content</div>
<audio src="${s.origin('cdn')}/tone.wav?t=${t}" loop preload="auto"></audio>
<button id="pop" style="position:fixed;left:20px;top:160px;width:180px;height:60px"
 onclick="window.open('${s.origin('site')}/annoyance.html?t=${t}-popup')">Open protected popup</button>
<script>window.consentClicks = 0; window.pageMarker = Math.random();</script>
</body></html>`,

  'site/basic.html': (s, t) => `<!doctype html>
<html><head><meta charset="utf-8"><title>basic</title>
<script src="${s.origin('ads')}/ad.js?t=${t}"></script>
<script src="${s.origin('cdn')}/redirect?t=${t}"></script>
</head><body>
<img src="${s.origin('tracker')}/pixel.gif?t=${t}">
<img id="ok" src="${s.origin('cdn')}/ok.png?t=${t}">
<iframe src="${s.origin('cdn')}/frame.html?t=${t}"></iframe>
<div id="ad-banner">ad banner</div>
<div class="sponsored">sponsored</div>
<div id="content">real content</div>
<script>
  setTimeout(() => {
    const late = document.createElement('div');
    late.className = 'late-ad';
    late.textContent = 'late ad';
    document.body.appendChild(late);
  }, 300);
  try { new WebSocket('${s.websocketOrigin('ads')}/ws?t=${t}'); } catch (e) {}
  try { new WebSocket('${s.websocketOrigin('cdn')}/ws?t=${t}'); } catch (e) {}
  fetch('${s.origin('tracker')}/beacon?t=${t}', { mode: 'no-cors' }).catch(() => {});
  fetch('${s.origin('cdn')}/allowed-fetch?t=${t}', { mode: 'no-cors' }).catch(() => {});
</script>
</body></html>`,

  // No referrer is sent, so only browser-derived frame/initiator context can match the rules.
  'site/noref.html': (s, t) => `<!doctype html>
<html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>noref</title>
<script src="${s.origin('cdn')}/tp-script.js?t=${t}"></script>
</head><body>
<img src="${s.origin('cdn')}/scoped-img.png?t=${t}">
<iframe src="${s.origin('cdn')}/scoped-frame.html?t=${t}"></iframe>
<iframe src="${s.origin('cdn')}/first-party.html?t=${t}"></iframe>
<script>try { new WebSocket('${s.websocketOrigin('cdn')}/tp-ws?t=${t}'); } catch (e) {}</script>
</body></html>`,

  // First-party control: the same resources requested by a cdn.localhost document must load.
  'cdn/first-party.html': (s, t) => `<!doctype html>
<html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><title>first party</title>
<script src="${s.origin('cdn')}/tp-script.js?t=${t}fp"></script>
</head><body>
<img src="${s.origin('cdn')}/scoped-img.png?t=${t}fp">
<script>try { new WebSocket('${s.websocketOrigin('cdn')}/tp-ws?t=${t}fp'); } catch (e) {}</script>
</body></html>`,

  'site/surrogate.html': (s, t) => `<!doctype html>
<html><head><meta charset="utf-8"><title>surrogate</title>
<script>window.__surrogate = 'pending';</script>
<script src="${s.origin('cdn')}/surrogate.js?t=${t}" onload="window.__surrogate = 'loaded'" onerror="window.__surrogate = 'error'"></script>
</head><body>surrogate</body></html>`,

  'cdn/frame.html': (s, t) => `<!doctype html>
<html><head><meta charset="utf-8"><title>frame</title></head><body>
<script src="${s.origin('ads')}/frame-ad.js?t=${t}"></script>
<img src="${s.origin('cdn')}/frame-ok.png?t=${t}">
</body></html>`,

  'site/popup-opener.html': (s, t) => `<!doctype html>
<html><head><meta charset="utf-8"><title>opener</title>
<style>#pop { position: fixed; left: 0; top: 0; width: 300px; height: 200px; }</style>
</head><body>
<button id="pop" onclick="window.open('${s.origin('site')}/popup.html?t=${t}')">open popup</button>
<script>
  window.addEventListener('load', () => {
    const w = window.open('${s.origin('site')}/unsolicited.html?t=${t}');
    window.__unsolicited = w === null ? 'null' : 'window';
  });
</script>
</body></html>`,

  'site/popup.html': (s, t) => `<!doctype html>
<html><head><meta charset="utf-8"><title>popup</title>
<script src="${s.origin('ads')}/popup-ad.js?t=${t}"></script>
</head><body>
<img src="${s.origin('cdn')}/popup-ok.png?t=${t}">
<script>document.title = 'popup opener:' + (window.opener ? 'yes' : 'no');</script>
</body></html>`,

  'site/unsolicited.html': () => `<!doctype html><title>unsolicited</title>`,

  // BUG-071: a gesture opens about:blank and the opener writes a "loading" page into it.
  'site/scripted-popup.html': (s, t) => `<!doctype html>
<html><head><meta charset="utf-8"><title>scripted opener</title>
<style>#pop { position: fixed; left: 0; top: 0; width: 300px; height: 200px; }</style>
</head><body>
<button id="pop">open written popup</button>
<audio id="a" src="${s.origin('cdn')}/tone.wav?t=${t}" loop preload="auto"></audio>
<script>
  window.__updates = 0;
  document.getElementById('a').addEventListener('timeupdate', () => { window.__updates++; });
  document.getElementById('pop').addEventListener('click', () => {
    const w = window.open('');
    w.document.write('<!doctype html><title>Loading...</title><p>Please wait, this may take a moment</p>');
    w.document.close();
  });
</script>
</body></html>`,

  'site/media.html': (s, t) => `<!doctype html>
<html><head><meta charset="utf-8"><title>media</title></head><body>
<audio id="a" src="${s.origin('cdn')}/tone.wav?t=${t}" loop preload="auto"></audio>
</body></html>`,

  'site/sw-page.html': (_s, t) => `<!doctype html>
<html><head><meta charset="utf-8"><title>sw</title></head><body>
<script>
  window.__sw = 'pending';
  navigator.serviceWorker.register('/sw.js?t=${t}')
    .then(() => navigator.serviceWorker.ready)
    .then(() => { window.__sw = 'ready'; })
    .catch((e) => { window.__sw = 'error: ' + e; });
</script>
</body></html>`,

  'site/perm.html': () => `<!doctype html><title>perm</title><body>permissions</body>`,

  'site/nav.html': () => `<!doctype html><title>nav</title><body>navigation policy</body>`,
};

// Same deterministic page on a different top-level site for scoped exceptions.
PAGES['cdn/annoyance.html'] = PAGES['site/annoyance.html']!;

function serviceWorker(s: FixtureServer, t: string): string {
  return `
self.addEventListener('install', (event) => {
  event.waitUntil(Promise.allSettled([
    fetch('${s.origin('ads')}/sw-ad.js?t=${t}', { mode: 'no-cors' }),
    fetch('${s.origin('cdn')}/sw-ok.js?t=${t}', { mode: 'no-cors' }),
  ]));
  self.skipWaiting();
});
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
`;
}

const PIXEL_GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');

/** 2 s, 440 Hz, 16-bit mono PCM WAV at 8 kHz. */
function toneWav(): Buffer {
  const sampleRate = 8000;
  const samples = sampleRate * 2;
  const data = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i += 1) {
    data.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 8000), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}
