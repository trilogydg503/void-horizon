/** Fixed locally authored policy; no script text or parameters are accepted from lists/pages. */
export const YOUTUBE_PLAYER_ORIGINS = ['https://www.youtube.com', 'https://m.youtube.com'] as const;

export function isPlayerOrigin(url: string, fixtureOrigins: readonly string[] = []): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.username || parsed.password) return false;
    return (YOUTUBE_PLAYER_ORIGINS as readonly string[]).includes(parsed.origin) || fixtureOrigins.some((origin) => {
      const fixture = new URL(origin);
      return fixture.protocol === 'http:' && fixture.hostname.endsWith('.localhost') &&
        !fixture.username && !fixture.password && fixture.origin === origin && parsed.origin === origin;
    });
  } catch { return false; }
}
