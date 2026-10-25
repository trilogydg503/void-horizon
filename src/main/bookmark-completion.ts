import { requiresSeparateNetwork } from './address';
import type { AddressCompletion } from '../shared/browser';

/** Local URL prefixes only. Never infer a destination from a bookmark's title. */
export function completeBookmark(input: string, urls: Iterable<string>): AddressCompletion | null {
  if (!input || input.length > 2048 || /[\s\p{Cc}\p{Cf}]/u.test(input)) return null;
  let best: AddressCompletion | null = null;
  let bestRank = '';
  for (const raw of urls) {
    if (raw.length > 2048) continue;
    let url: URL;
    try { url = new URL(raw); } catch { continue; }
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || requiresSeparateNetwork(url.hostname)) continue;
    const canonical = url.href;
    // Keep paths, ports, query strings and fragments exactly as saved. Bare roots need no slash.
    const display = url.pathname === '/' && !url.search && !url.hash ? canonical.slice(0, -1) : canonical;
    const bare = display.slice(url.protocol.length + 2);
    const candidates = [display, bare];
    if (url.hostname.startsWith('www.')) candidates.push(bare.slice(4));
    for (const candidate of candidates) {
      const authorityEnd = candidate.indexOf('/', candidate.includes('://') ? candidate.indexOf('://') + 3 : 0);
      const boundary = authorityEnd < 0 ? candidate.length : authorityEnd;
      const hostLength = Math.min(input.length, boundary);
      if (candidate.slice(0, hostLength).toLowerCase() !== input.slice(0, hostLength).toLowerCase()
        || candidate.slice(hostLength, input.length) !== input.slice(hostLength) || candidate.length <= input.length) continue;
      // Do not complete a scheme alone: the owner must start a hostname.
      if (candidate.includes('://') && input.length <= candidate.indexOf('://') + 3) continue;
      // Prefer HTTPS, then a short saved address; stable ties never depend on browsing history.
      const rank = `${url.protocol === 'https:' ? '0' : '1'}${String(candidate.length).padStart(4, '0')}${canonical}`;
      if (best === null || rank < bestRank) {
        best = { text: input + candidate.slice(input.length), url: canonical }; bestRank = rank;
      }
    }
  }
  return best;
}
