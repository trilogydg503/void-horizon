/**
 * Test-only filter-list server. Production code accepts only https://easylist.to and (BUG-143)
 * https://ublockorigin.github.io; tests keep that policy intact and swap only the transport, which
 * maps the approved URLs to this loopback server and maps redirect locations back. A URL the
 * transport cannot map is refused, so a test never reaches the internet. No production TLS changes.
 */
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import type { Hop, Transport } from '../../src/main/shield/filter-updates';

export type Route = (req: http.IncomingMessage, res: http.ServerResponse) => void;
const APPROVED = 'https://easylist.to';
/** BUG-143: uBlock filters' host, served under this path prefix. */
const UBLOCK = 'https://ublockorigin.github.io';
const UBLOCK_PREFIX = '/ublockorigin.github.io';
export const UBLOCK_LIST_PATH = `${UBLOCK_PREFIX}/uAssets/filters/filters.min.txt`;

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

  /** Approved URL to loopback; anything else throws (the policy refuses it before any fetch). */
  toLocal(url: string): string {
    if (url.startsWith(`${UBLOCK}/`)) return this.origin + UBLOCK_PREFIX + url.slice(UBLOCK.length);
    if (url.startsWith(`${APPROVED}/`)) return this.origin + url.slice(APPROVED.length);
    throw new Error(`test list transport refuses ${url}: only approved list hosts map to loopback`);
  }
  /** Loopback redirect targets back to the approved host, so the policy judges real URLs. */
  toApproved(location: string | undefined): string | undefined {
    if (location?.startsWith(`${this.origin}${UBLOCK_PREFIX}/`)) return UBLOCK + location.slice(this.origin.length + UBLOCK_PREFIX.length);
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
    this.serve(UBLOCK_LIST_PATH, fs.readFileSync(path.join(root, 'assets/filters', 'ublock-filters.txt')));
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
