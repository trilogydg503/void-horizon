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

/**
 * BUG-128 YT-2a developer-only isolation arms. Each narrows what the setting removes to one field
 * or one surface; every arm installs the same page hooks. The setting and all gates still decide
 * whether anything is removed, so unchecked remains the full Off control.
 */
export const PRUNING_VARIANTS = ['full', 'field-placements', 'field-player-ads', 'field-ad-slots',
  'surface-initial', 'surface-parse', 'surface-response'] as const;
export type PruningVariant = (typeof PRUNING_VARIANTS)[number];

/** One exact `--bug128-variant=<arm>` on an unpackaged source run; anything else selects nothing. */
export function diagnosticPruningVariant(argv: readonly string[], packaged: boolean): PruningVariant | undefined {
  if (packaged) return undefined;
  const flags = argv.filter((item) => item.startsWith('--bug128-variant'));
  if (flags.length !== 1) return undefined;
  return PRUNING_VARIANTS.find((variant) => flags[0] === `--bug128-variant=${variant}`);
}

const COUNT_SURFACES = ['initial', 'parse', 'response'];
const COUNT_FIELDS = ['adPlacements', 'playerAds', 'adSlots'];

/** Fixed labels and validated integers only: no URL, identifier, payload or page-supplied text. */
export function formatPruningCounts(variant: PruningVariant, removal: boolean, counts: unknown): string | undefined {
  if (!Array.isArray(counts) || counts.length !== COUNT_SURFACES.length * COUNT_FIELDS.length) return undefined;
  const values: unknown[] = counts;
  if (!values.every((value) => Number.isSafeInteger(value) && (value as number) >= 0)) return undefined;
  const groups = COUNT_SURFACES.map((surface, s) =>
    `${surface}(${COUNT_FIELDS.map((field, f) => `${field}=${String(values[s * COUNT_FIELDS.length + f])}`).join(' ')})`);
  return `[BUG-128 diagnostic] variant=${variant} removal=${removal ? 'on' : 'off'} removed: ${groups.join(' ')}`;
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
