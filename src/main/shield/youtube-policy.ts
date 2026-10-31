/** Fixed locally authored policy; no script text or parameters are accepted from lists/pages. */
export const YOUTUBE_PLAYER_ORIGINS = ['https://www.youtube.com', 'https://m.youtube.com'] as const;

/**
 * Player pruning runs only for a player origin, when the owner turned on "Remove YouTube video ads",
 * the site has no "Off for this site" exception and Shield is not explicitly unprotected. It is no
 * longer tied to EasyList (BUG-128: YouTube refused playback for a signed-in account while pruning).
 * `override` is test-only (BUG-128 diagnostics); production passes none.
 */
export function playerPruningEnabled(input: { readonly playerOrigin: boolean; readonly enabled: boolean; readonly excepted: boolean;
  readonly unprotected: boolean; readonly override?: boolean }): boolean {
  return input.playerOrigin && !input.excepted && !input.unprotected && (input.override ?? input.enabled);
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
