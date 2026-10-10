import { parse } from 'tldts';

const WEB_PROTOCOLS = new Set(['http:', 'https:', 'ws:', 'wss:']);

/**
 * The site a per-site Shield exception applies to: the registrable domain
 * (public-suffix aware, including private suffixes such as `github.io`, so one
 * GitHub Pages site never covers another), or the bare IP address.
 * `example.com.attacker.test` is `attacker.test`, never `example.com`.
 * Undefined for anything that is not a web URL or origin.
 */
export function siteOf(url: string): string | undefined {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }
  if (!WEB_PROTOCOLS.has(parsed.protocol) || parsed.hostname === '') return undefined;
  const info = parse(parsed.hostname, { allowPrivateDomains: true });
  const site = info.isIp ? info.hostname : info.domain ?? info.hostname;
  return site ? site.toLowerCase() : undefined;
}
