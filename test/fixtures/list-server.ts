/**
 * Test-only filter-list server. Production code accepts only https://easylist.to; tests
 * keep that policy intact and swap only the transport, which maps the approved URL to
 * this loopback server and maps redirect locations back. No production TLS changes.
 */
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import type { Hop, Transport } from '../../src/main/shield/filter-updates';

export type Route = (req: http.IncomingMessage, res: http.ServerResponse) => void;
const APPROVED = 'https://easylist.to';

export class ListServer {
  readonly routes = new Map<string, Route>();
  readonly requests: string[] = [];
  private readonly server = http.createServer((req, res) => {
    const pathname = new URL(req.url ?? '/', 'http://list.test').pathname;
    this.requests.push(pathname);
    const route = this.routes.get(pathname);
    if (route) route(req, res); else { res.writeHead(404); res.end('missing'); }
  });

  async start(): Promise<void> {
    await new Promise<void>((resolve) => this.server.listen(0, '127.0.0.1', resolve));
  }

  async stop(): Promise<void> {
    this.server.closeAllConnections();
    await new Promise<void>((resolve) => this.server.close(() => resolve()));
  }

  get origin(): string { return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`; }

  /** Approved URL to loopback; anything else is left alone (and refused by policy first). */
  toLocal(url: string): string { return url.startsWith(`${APPROVED}/`) ? this.origin + url.slice(APPROVED.length) : url; }
  /** Loopback redirect targets back to the approved host, so the policy judges real URLs. */
  toApproved(location: string | undefined): string | undefined {
    return location?.startsWith(this.origin) ? APPROVED + location.slice(this.origin.length) : location;
  }

  serve(pathname: string, body: string | Buffer, status = 200): void {
    this.routes.set(pathname, (_req, res) => { res.writeHead(status, { 'content-type': 'text/plain; charset=utf-8' }); res.end(body); });
  }

  redirect(pathname: string, location: string, status = 302): void {
    this.routes.set(pathname, (_req, res) => { res.writeHead(status, { location: location.startsWith('/') ? this.origin + location : location }); res.end(); });
  }

  /** Serve the bundled lists unchanged at their approved paths. */
  serveBundled(root: string): void {
    for (const name of ['easylist', 'easyprivacy', 'fanboy-annoyance'])
      this.serve(`/easylist/${name}.txt`, fs.readFileSync(path.join(root, 'assets/filters', `${name}.txt`)));
  }
}

export function bundledText(root: string, name: string): string {
  return fs.readFileSync(path.join(root, 'assets/filters', `${name}.txt`), 'utf8');
}

/** A newer version of a real list, optionally with extra rules appended. */
export function newerList(text: string, version: string, extra: readonly string[] = []): string {
  return `${text.replace(/^! Version: \d{12}$/m, `! Version: ${version}`)}\n${extra.join('\n')}\n`;
}

/** Node fetch transport against the list server (single hop, abortable stream). */
export function nodeTransport(server: ListServer): Transport {
  return async (url, signal): Promise<Hop> => {
    const response = await fetch(server.toLocal(url), { redirect: 'manual', signal });
    const body = response.body;
    return {
      status: response.status,
      location: server.toApproved(response.headers.get('location') ?? undefined),
      chunks: body ?? (async function* () { /* empty */ })(),
      cancel: () => { void body?.cancel().catch(() => undefined); },
    };
  };
}

/** Wrap a real transport (e.g. Electron's) so it talks to the list server. */
export function loopbackTransport(inner: Transport, server: ListServer): Transport {
  return async (url, signal) => {
    const hop = await inner(server.toLocal(url), signal);
    return { ...hop, location: server.toApproved(hop.location), cancel: () => hop.cancel() };
  };
}
