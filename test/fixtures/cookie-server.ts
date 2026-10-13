/**
 * Cross-site cookie fixture. `site.localhost` and `embed.localhost` are different sites
 * for Chromium (no registrable suffix), so the embed is third-party on site pages. Every
 * request's Cookie header is recorded: tests assert what the server actually received.
 */
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { listenLoopback } from './loopback';

export interface CookieRequest { readonly host: string; readonly path: string; readonly token: string; readonly cookie: string }

export class CookieServer {
  readonly seen: CookieRequest[] = [];
  private port = 0;
  private readonly server = http.createServer((req, res) => {
    const u = new URL(req.url ?? '/', `http://${req.headers.host}`);
    const token = u.searchParams.get('t') ?? '';
    this.seen.push({ host: u.hostname, path: u.pathname, token, cookie: req.headers.cookie ?? '' });
    const headers: http.OutgoingHttpHeaders = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' };
    let body = '<!doctype html><title>Cookie fixture</title>ok';
    if (u.hostname === 'embed.localhost' && u.pathname === '/set') {
      headers['set-cookie'] = ['none=1; SameSite=None; Secure; Path=/', 'lax=1; SameSite=Lax; Path=/'];
      body = '<!doctype html><title>Embed sign-in</title>signed in';
    } else if (u.hostname === 'site.localhost' && u.pathname === '/page') {
      body = `<!doctype html><title>Cookie page</title><script>window.pageMarker = Math.random()</script>
<iframe id="embed" src="${this.origin('embed')}/frame?t=${token}"></iframe><img src="${this.origin('embed')}/pixel?t=${token}">`;
    } else if (u.hostname === 'embed.localhost' && u.pathname === '/frame') {
      headers['set-cookie'] = 'framed=1; SameSite=None; Secure; Path=/';
      body = '<!doctype html><title>Embedded</title><script>window.report = () => ({ cookie: document.cookie, storage: localStorage.getItem("first") })</script>embedded';
    }
    res.writeHead(200, headers); res.end(body);
  });

  origin(host: 'site' | 'embed'): string { return `http://${host}.localhost:${this.port}`; }
  /** Cookie headers the embed host received for one token and path. */
  cookies(token: string, path: string): string[] {
    return this.seen.filter((r) => r.host === 'embed.localhost' && r.token === token && r.path === path).map((r) => r.cookie);
  }
  async start(): Promise<void> { await listenLoopback(this.server); this.port = (this.server.address() as AddressInfo).port; }
  async stop(): Promise<void> { this.server.closeAllConnections(); await new Promise<void>((resolve) => this.server.close(() => resolve())); }
}
