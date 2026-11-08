/**
 * BUG-136: routers and other devices on the owner's own network often serve HTTP only.
 * A typed bare address opens as HTTPS first; when that fails for a local-network host, the
 * owner gets an explicit "Open over HTTP" choice. Nothing falls back on its own, and public
 * sites never get the offer (a forced certificate error must not lead one click to plaintext).
 */

/** Names that only resolve inside a home or office network. */
const LOCAL_SUFFIX = /(?:^|\.)(?:localhost|local|lan|home|home\.arpa|internal|localdomain)$/;

function privateIpv4(host: string): boolean {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!match) return false;
  const [a, b] = [Number(match[1]), Number(match[2])];
  if ([a, b, Number(match[3]), Number(match[4])].some((part) => part > 255)) return false;
  return a === 10 || a === 127 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
}

function localIpv6(host: string): boolean {
  if (!host.startsWith('[') || !host.endsWith(']')) return false;
  const address = host.slice(1, -1).toLowerCase();
  // Loopback, unique local (fc00::/7) and link-local (fe80::/10).
  return address === '::1' || /^f[cd][\da-f]{0,2}:/.test(address) || /^fe[89ab][\da-f]?:/.test(address);
}

/** `hostname` as `URL.hostname` gives it (IPv6 in brackets). */
export function isLocalNetworkHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.+$/, '');
  if (!host) return false;
  if (host.startsWith('[')) return localIpv6(host);
  if (/^[\d.]+$/.test(host)) return privateIpv4(host);
  return !host.includes('.') || LOCAL_SUFFIX.test(host);
}

/**
 * Failures that mean the device does not speak HTTPS: nothing listening, or no usable TLS handshake.
 * Certificate errors are excluded: the device does speak HTTPS, and a forged certificate must keep
 * failing closed rather than lead one click to plaintext.
 */
const FIXABLE = /^ERR_(?:CONNECTION_(?:REFUSED|RESET|CLOSED|TIMED_OUT)|TIMED_OUT|EMPTY_RESPONSE|SSL_[A-Z_]+)$/;

/** The `http:` address to offer after `failedUrl` failed with Chromium error `code`, if any. */
export function httpFallbackFor(failedUrl: string, code: string): string | undefined {
  if (!FIXABLE.test(code)) return undefined;
  let url: URL;
  try { url = new URL(failedUrl); } catch { return undefined; }
  if (url.protocol !== 'https:' || url.username || url.password || !isLocalNetworkHost(url.hostname)) return undefined;
  url.protocol = 'http:';
  return url.href;
}
