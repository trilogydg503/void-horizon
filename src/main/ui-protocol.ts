import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { protocol, type Session } from 'electron';
import { applyDefaultDenyPermissions } from './permissions';

export const UI_CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const ASSETS: Record<string, [string, string]> = {
  '/index.html': ['src/ui/index.html', 'text/html'],
  '/browser.css': ['src/ui/browser.css', 'text/css'],
  '/accessibility.css': ['src/ui/accessibility.css', 'text/css'],
  '/browser.js': ['out/ui/src/ui/browser.js', 'text/javascript'],
  '/address-completion.js': ['out/ui/src/ui/address-completion.js', 'text/javascript'],
  '/accessibility.js': ['out/ui/src/ui/accessibility.js', 'text/javascript'],
  '/inspector.js': ['out/ui/src/ui/inspector.js', 'text/javascript'],
  '/inspector.css': ['src/ui/inspector.css', 'text/css'],
  '/permissions.js': ['out/ui/src/ui/permissions.js', 'text/javascript'],
  '/tab-drag.js': ['out/ui/src/ui/tab-drag.js', 'text/javascript'],
  '/permissions.css': ['src/ui/permissions.css', 'text/css'],
};

export function registerUiScheme(): void {
  protocol.registerSchemesAsPrivileged([{ scheme: 'void', privileges: { standard: true, secure: true } }]);
}

export function uiAsset(url: string): [string, string] | undefined {
  const parsed = new URL(url);
  if (parsed.protocol !== 'void:' || parsed.host !== 'browser' || parsed.username || parsed.password || parsed.search || parsed.hash) return;
  return ASSETS[parsed.pathname];
}

/** Registered only in the trusted, ephemeral UI session, never website sessions. */
export function installUiProtocol(session: Session, root: string): void {
  applyDefaultDenyPermissions(session);
  session.on('will-download', (event) => event.preventDefault());
  session.protocol.handle('void', async (request) => {
    const asset = uiAsset(request.url);
    if (request.method !== 'GET' || !asset) return new Response('Not found', { status: 404 });
    const data = await readFile(path.join(root, asset[0]));
    return new Response(new Uint8Array(data), { headers: {
      'Content-Type': `${asset[1]}; charset=utf-8`,
      'Content-Security-Policy': UI_CSP,
      'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store',
    } });
  });
}
