import type { SearchProvider } from '../shared/browser';

export function requiresSeparateNetwork(host: string): boolean {
  const normalized = host.toLowerCase().replace(/\.+$/, '');
  return /(?:^|\.)(?:onion|i2p)$/.test(normalized);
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
  const hostLike = !/\s/.test(text) && /^(?:localhost|\[[\da-f:]+\]|[\w\p{L}-]+(?:\.[\w\p{L}-]+)+)(?::\d+)?(?:[/?#]|$)/iu.test(text);
  if (explicitWeb || hostLike) {
    let url: URL;
    try { url = new URL(explicitWeb ? text : `https://${text}`); }
    catch { throw new Error('Invalid web address.'); }
    if (requiresSeparateNetwork(url.hostname)) throw new Error('.onion and .i2p addresses require a separate network/browser.');
    if (url.username || url.password) throw new Error('Addresses containing credentials are not supported.');
    return url.href;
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
