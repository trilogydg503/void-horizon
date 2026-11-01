/** Test-only aggregate request evidence. Never retains URLs, queries, IDs or payloads. */
const ORIGINS = new Map([
  ['https://www.youtube.com', 'desktop'], ['https://m.youtube.com', 'mobile'],
  ['https://www.youtube-nocookie.com', 'embed'], ['https://music.youtube.com', 'music'],
  ['https://tv.youtube.com', 'tv'],
]);
const ROUTES = new Map([
  ['/youtubei/v1/player', 'player'], ['/youtubei/v1/next', 'next'],
  ['/youtubei/v1/get_watch', 'get-watch'], ['/youtubei/v1/navigation/resolve_url', 'resolve-url'],
  ['/player', 'legacy-player'], ['/watch', 'watch'], ['/playlist', 'playlist'],
]);
const TYPES = new Set(['mainFrame', 'subFrame', 'xhr', 'fetch', 'script', 'media']);
const ACTIONS = new Set(['allow', 'block', 'exception', 'error-blocked', 'error-allowed']);
export interface PlayerPathCount { surface: string; route: string; resourceType: string; action: string; count: number }

export function playerPath(raw: string): { surface: string; route: string } | undefined {
  if (raw.length > 8192) return undefined;
  try {
    const url = new URL(raw);
    const surface = ORIGINS.get(url.origin);
    if (!surface || url.username || url.password) return undefined;
    const route = ROUTES.get(url.pathname) ?? (/^\/embed\/[A-Za-z0-9_-]{11}$/.test(url.pathname) ? 'embed-watch' : undefined);
    return route ? { surface, route } : undefined;
  } catch { return undefined; }
}

export class PlayerPathTally {
  private readonly counts = new Map<string, PlayerPathCount>();
  observe(url: string, resourceType: string, action: string): void {
    const selected = playerPath(url);
    if (!selected || !ACTIONS.has(action)) return;
    const type = TYPES.has(resourceType) ? resourceType : 'other';
    const key = `${selected.surface}/${selected.route}/${type}/${action}`;
    const row = this.counts.get(key) ?? { ...selected, resourceType: type, action, count: 0 };
    row.count = Math.min(row.count + 1, 100_000);
    this.counts.set(key, row);
  }
  snapshot(): PlayerPathCount[] {
    return [...this.counts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, row]) => ({ ...row }));
  }
}
