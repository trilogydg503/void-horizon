import { parse } from 'tldts';
import type { SearchProvider } from '../shared/browser';

export function requiresSeparateNetwork(host: string): boolean {
  const normalized = host.toLowerCase().replace(/\.+$/, '');
  return /(?:^|\.)(?:onion|i2p)$/.test(normalized);
}

/** `host[:port][/path?#]` typed without a scheme. */
const BARE_ADDRESS = /^(localhost|\[[\da-f:]+\]|[\w\p{L}-]+(?:\.[\w\p{L}-]+)+)(:\d+)?([/?#].*)?$/iu;

/**
 * A bare host opens as a website when it is an IP address, `localhost`, or has a known
 * public suffix. Other names (`node.js`, `index.html`) are searches unless a port or
 * path makes the address explicit, as in `router.lan/`.
 */
function namesWebsite(hostname: string, explicit: boolean): boolean {
  if (hostname.startsWith('[') || hostname === 'localhost' || hostname.endsWith('.localhost')) return true;
  const info = parse(hostname, { allowPrivateDomains: true });
  return info.isIp === true || info.isIcann === true || info.isPrivate === true || explicit;
}

/** No suggestion traffic: this function is used only on submission. */
export function resolveAddress(input: string, provider: SearchProvider): string {
  const text = input.trim();
  if (!text || text === 'about:blank') return 'about:blank';
  if ([...text].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) throw new Error('Address contains control characters.');
  // Catch special-network addresses even when pasted without a scheme or with a port.
  const candidate = text.split(/[\s/?#]/)[0] ?? '';
  if (requiresSeparateNetwork(candidate.split(':')[0] ?? ''))
    throw new Error('.onion and .i2p addresses require a separate network/browser.');
  const explicitWeb = /^https?:\/\//i.test(text);
  const bare = !explicitWeb && !/\s/.test(text) ? BARE_ADDRESS.exec(text) : null;
  // A number such as `3.14` is a search: URL parsing would read it as IPv4 shorthand (3.0.0.14).
  const number = bare !== null && /^[\d.]+$/.test(bare[1]!) && parse(bare[1]!).isIp !== true;
  if (explicitWeb || bare && !number) {
    let url: URL;
    try { url = new URL(explicitWeb ? text : `https://${text}`); }
    catch { throw new Error('Invalid web address.'); }
    if (requiresSeparateNetwork(url.hostname)) throw new Error('.onion and .i2p addresses require a separate network/browser.');
    if (url.username || url.password) throw new Error('Addresses containing credentials are not supported.');
    if (explicitWeb || namesWebsite(url.hostname, bare![2] !== undefined || bare![3] !== undefined)) return url.href;
  }
  if (/^[a-z][a-z\d+.-]*:/i.test(text)) throw new Error('Use HTTPS, explicit HTTP, or a search query. This scheme is unsupported.');
  // Do not send obvious special-network address tokens to a search provider.
  if (/(?:^|[\s/])[^\s/]*\.(?:onion|i2p)\.*(?=[:/\s?#]|$)/i.test(text))
    throw new Error('.onion and .i2p addresses require a separate network/browser.');
  const base = provider === 'bing' ? 'https://www.bing.com/search' : 'https://duckduckgo.com/';
  const url = new URL(base);
  url.searchParams.set('q', text);
  return url.href;
}
