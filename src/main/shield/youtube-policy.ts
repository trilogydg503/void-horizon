/** Fixed locally authored policy; no script text or parameters are accepted from lists/pages. */
export const YOUTUBE_PLAYER_ORIGINS = ['https://www.youtube.com', 'https://m.youtube.com'] as const;

/**
 * Player pruning runs only for a player origin, while EasyList is active and the site has no
 * "Off for this site" exception. `override` is test-only (BUG-128 diagnostics); production passes none.
 */
export function playerPruningEnabled(input: { readonly playerOrigin: boolean; readonly lists: readonly string[]; readonly excepted: boolean; readonly override?: boolean }): boolean {
  return input.playerOrigin && !input.excepted && (input.override ?? input.lists.includes('EasyList'));
}

/**
 * BUG-128 developer-only diagnostic: `--bug128-pruning=off|on` on an unpackaged source run
 * (`npm start -- --bug128-pruning=off`). Packaged and installed builds ignore it entirely.
 */
export function diagnosticPruningOverride(argv: readonly string[], packaged: boolean): boolean | undefined {
  if (packaged) return undefined;
  if (argv.includes('--bug128-pruning=off')) return false;
  return argv.includes('--bug128-pruning=on') ? true : undefined;
}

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
