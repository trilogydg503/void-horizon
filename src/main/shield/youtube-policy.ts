/** Fixed locally authored policy; no script text or parameters are accepted from lists/pages. */
export const YOUTUBE_PLAYER_ORIGINS = ['https://www.youtube.com', 'https://m.youtube.com'] as const;

/**
 * Player pruning runs only for a player origin, when "Remove YouTube video ads" is on (the default since 2026-12-16),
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
 * BUG-128 YT-2a developer-only isolation arms. Each selects what the setting removes, by field
 * or by surface; every arm installs the same page hooks. The setting and all gates still decide
 * whether anything is removed, so unchecked remains the full Off control. With no arm the setting
 * behaves as `field-ad-slots` (owner decision 2026-11-04); `full`, the earlier behavior, is kept
 * here for comparison only.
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

/** Order matches the page hook's list in youtube-preload.ts; anything else is reported as OTHER. */
export const PLAYABILITY_STATUSES = ['OK', 'UNPLAYABLE', 'ERROR', 'LOGIN_REQUIRED', 'CONTENT_CHECK_REQUIRED', 'AGE_CHECK_REQUIRED', 'LIVE_STREAM_OFFLINE'] as const;
const STATUS_LABELS: readonly string[] = [...PLAYABILITY_STATUSES, 'OTHER'];

/**
 * BUG-128 source-only: what player data said, as fixed labels and validated integers. Report layout:
 * status counts per surface, enforcement-key counts per surface, seconds into the page when the
 * warning appeared (-1 none), the player's own status index (-1 not read) and its enforcement flag.
 */
export function formatPlayability(report: unknown, at: Date): string | undefined {
  const per = STATUS_LABELS.length, tail = COUNT_SURFACES.length * per + COUNT_SURFACES.length;
  if (!Array.isArray(report) || report.length !== tail + 3) return undefined;
  const values = report as unknown[];
  if (!values.every((value) => Number.isSafeInteger(value))) return undefined;
  const numbers = values as number[];
  const warning = numbers[tail]!, status = numbers[tail + 1]!, flag = numbers[tail + 2]!;
  if (numbers.slice(0, tail).some((value) => value < 0) || warning < -1 || status < -1 || status >= per || (flag !== 0 && flag !== 1)) return undefined;
  const data = COUNT_SURFACES.map((surface, s) => {
    const seen = STATUS_LABELS.flatMap((label, i) => { const count = numbers[s * per + i]!; return count > 0 ? [`${label}=${String(count)}`] : []; });
    return `${surface}(${seen.length ? seen.join(' ') : 'none'})`;
  });
  const marks = COUNT_SURFACES.map((surface, s) => `${surface}=${String(numbers[COUNT_SURFACES.length * per + s])}`);
  const own = warning === -1 ? 'player=not-read' : status === -1 ? 'player=unreadable' : `player=${STATUS_LABELS[status]!} player-enforcement=${flag === 1 ? 'yes' : 'no'}`;
  const clock = [at.getHours(), at.getMinutes(), at.getSeconds()].map((part) => String(part).padStart(2, '0')).join(':');
  return `[BUG-128 diagnostic] at=${clock} data: ${data.join(' ')} enforcement: ${marks.join(' ')} warning=${warning === -1 ? 'none' : `${String(warning)}s`} ${own}`;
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
