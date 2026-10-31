/**
 * Pure parts of the Layer 2 live YouTube canary: video list gate, sampling summary,
 * honest verdicts, URL redaction and the committed summary row. Test-only; never packaged.
 */

export type Verdict = 'PASS' | 'FAIL' | 'INCONCLUSIVE';

export const MAX_VIDEOS = 5;
export const MIN_VIDEOS = 3;
/** Content must advance at least this far (ads excluded) before "no ad" can be a PASS. */
export const MIN_PLAYED_SECONDS = 20;

/** Player ad UI (class names only; nothing is read from the page beyond visibility). */
export const PLAYER_AD_SELECTORS = [
  '.ytp-ad-player-overlay', '.ytp-ad-player-overlay-layout', '.ytp-ad-preview-container', '.ytp-ad-skip-button-container',
  '.ytp-skip-ad-button', '.ytp-ad-skip-button-modern', '.ytp-ad-badge', '.ytp-ad-simple-ad-badge',
  '.ytp-ad-duration-remaining', '.ytp-ad-image-overlay', '.ytp-ad-overlay-image', '.ytp-ad-text',
] as const;
/** Watch-page sponsored slots; counted only when actually rendered with a size. */
export const PAGE_AD_SELECTORS = [
  'ytd-ad-slot-renderer', 'ytd-player-legacy-desktop-watch-ads-renderer', 'ytd-companion-slot-renderer',
  'ytd-action-companion-ad-renderer', 'ytd-in-feed-ad-layout-renderer', 'ytd-promoted-sparkles-web-renderer',
  'ytd-promoted-video-renderer', 'ytd-display-ad-renderer', 'ytd-banner-promo-renderer',
  'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"]',
] as const;

export interface VideoList { readonly approvedOn: string; readonly ids: readonly string[] }

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** One ID or youtube.com watch URL per line; '#' comments; owner approval line required. */
export function parseVideoList(text: string): VideoList {
  const approval = /^#\s*approved-by-owner:\s*(\d{4}-\d{2}-\d{2})\s*$/m.exec(text);
  if (!approval) throw new Error('The video list is not approved: the owner must set "# approved-by-owner: YYYY-MM-DD".');
  const ids: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    let id = line;
    if (!VIDEO_ID.test(line)) {
      let url: URL;
      try { url = new URL(line); } catch { throw new Error(`Not a video ID or URL: ${line.slice(0, 80)}`); }
      if (url.protocol !== 'https:' || !['www.youtube.com', 'youtube.com', 'm.youtube.com'].includes(url.hostname) || url.pathname !== '/watch')
        throw new Error(`Only https://www.youtube.com/watch?v= addresses are accepted: ${line.slice(0, 80)}`);
      id = url.searchParams.get('v') ?? '';
    }
    if (!VIDEO_ID.test(id)) throw new Error(`Invalid video ID: ${id.slice(0, 80)}`);
    if (ids.includes(id)) throw new Error(`Duplicate video ID ${id}: each video plays once per run.`);
    ids.push(id);
  }
  if (ids.length < MIN_VIDEOS || ids.length > MAX_VIDEOS) throw new Error(`Expected ${MIN_VIDEOS}–${MAX_VIDEOS} videos, found ${ids.length}.`);
  return { approvedOn: approval[1]!, ids };
}

/** One page sample. Only booleans, numbers, our own selector names and the playability status word. */
export interface Sample {
  readonly at: number;
  readonly host: string;
  readonly playerPresent: boolean;
  readonly adShowing: boolean;
  readonly playerAdSelectors: readonly string[];
  readonly pageAdSelectors: readonly string[];
  readonly playability: string | null;
  readonly playerState: number | null;
  readonly contentTime: number | null;
  readonly paused: boolean | null;
  /** BUG-128: names of refusal signals seen in this sample (see REFUSAL_SIGNALS); never page text. */
  readonly refusal?: readonly string[];
}

/**
 * BUG-128: how the page shows YouTube's ad-blocker refusal. The page reports only these names:
 * a visible enforcement element, an enforcement key in the player's error screen, or visible
 * player error/dialog text mentioning ad blockers.
 */
export const REFUSAL_SIGNALS = ['enforcement-element', 'error-screen-enforcement', 'ad-blocker-text'] as const;
export const ENFORCEMENT_SELECTORS = ['ytd-enforcement-message-view-model', 'yt-enforcement-message-view-model'] as const;
export const REFUSAL_TEXT_CONTAINERS = ['.ytp-error', 'yt-playability-error-supported-renderers', '#error-screen',
  'ytd-enforcement-message-view-model', 'tp-yt-paper-dialog', 'ytd-popup-container', '#movie_player'] as const;
/** The refusal's own wording (owner screenshot 2026-10-31, and the older dialog), not any mention of ad blockers. */
export const REFUSAL_TEXT = /ad ?blockers? (?:violate|are not allowed)|allow youtube ads/i;

export interface Observation {
  readonly navigationError?: string;
  readonly samples: number;
  readonly consentPage: boolean;
  readonly playerPresent: boolean;
  readonly playability: string | null;
  readonly adShowingSamples: number;
  readonly playerAdSelectors: readonly string[];
  readonly pageAdSelectors: readonly string[];
  readonly playingSamples: number;
  readonly playedSeconds: number;
  readonly refusalSignals: readonly string[];
}

/** Content seconds actually advanced while no ad showed; seeks/jumps are not counted. */
export function observe(samples: readonly Sample[], navigationError?: string): Observation {
  let played = 0;
  let previous: Sample | undefined;
  const playerAds = new Set<string>(), pageAds = new Set<string>(), refusal = new Set<string>();
  for (const sample of samples) {
    (sample.refusal ?? []).forEach((item) => { if ((REFUSAL_SIGNALS as readonly string[]).includes(item)) refusal.add(item); });
    sample.playerAdSelectors.forEach((item) => playerAds.add(item));
    sample.pageAdSelectors.forEach((item) => pageAds.add(item));
    if (previous && !sample.adShowing && !previous.adShowing && sample.contentTime !== null && previous.contentTime !== null) {
      const step = sample.contentTime - previous.contentTime;
      const wall = (sample.at - previous.at) / 1000;
      if (step > 0 && step <= wall * 2 + 0.5) played += step;
    }
    previous = sample;
  }
  const playability = [...samples].reverse().find((sample) => sample.playability !== null)?.playability ?? null;
  return {
    ...(navigationError === undefined ? {} : { navigationError }),
    samples: samples.length,
    consentPage: samples.some((sample) => sample.host.startsWith('consent.')),
    playerPresent: samples.some((sample) => sample.playerPresent),
    playability,
    adShowingSamples: samples.filter((sample) => sample.adShowing).length,
    playerAdSelectors: [...playerAds].sort(),
    pageAdSelectors: [...pageAds].sort(),
    playingSamples: samples.filter((sample) => sample.playerState === 1 && !sample.adShowing).length,
    playedSeconds: Math.round(played * 10) / 10,
    refusalSignals: [...refusal].sort(),
  };
}

/** FAIL whenever an ad or YouTube's ad-blocker refusal was observed; PASS only with real playback; everything else INCONCLUSIVE. */
export function videoVerdict(observation: Observation): { verdict: Verdict; reasons: string[] } {
  const ads: string[] = [];
  if (observation.adShowingSamples > 0) ads.push(`player "ad-showing" marker in ${observation.adShowingSamples} sample(s)`);
  if (observation.playerAdSelectors.length) ads.push(`visible player ad UI: ${observation.playerAdSelectors.join(', ')}`);
  if (observation.pageAdSelectors.length) ads.push(`visible page ad slot: ${observation.pageAdSelectors.join(', ')}`);
  // BUG-128: (observation.refusalSignals ?? []) accepts reports written before the field existed.
  if ((observation.refusalSignals ?? []).length) ads.push(`REFUSED: YouTube ad-blocker refusal (${observation.refusalSignals.join(', ')})`);
  if (ads.length) return { verdict: 'FAIL', reasons: ads };
  if (observation.navigationError !== undefined) return { verdict: 'INCONCLUSIVE', reasons: [`network/navigation error: ${observation.navigationError}`] };
  if (observation.consentPage) return { verdict: 'INCONCLUSIVE', reasons: ['consent page shown (never clicked)'] };
  if (observation.playability !== null && observation.playability !== 'OK') {
    const kind = observation.playability === 'LOGIN_REQUIRED' ? 'sign-in or bot check required'
      : observation.playability === 'UNPLAYABLE' || observation.playability === 'ERROR' ? 'video unavailable' : 'video not playable';
    return { verdict: 'INCONCLUSIVE', reasons: [`${kind} (playability ${observation.playability})`] };
  }
  if (!observation.playerPresent) return { verdict: 'INCONCLUSIVE', reasons: ['player did not load'] };
  if (observation.playedSeconds < MIN_PLAYED_SECONDS)
    return { verdict: 'INCONCLUSIVE', reasons: [`player did not start or advance (${observation.playedSeconds} s of content < ${MIN_PLAYED_SECONDS} s)`] };
  return { verdict: 'PASS', reasons: [`played ${observation.playedSeconds} s of content; no ad observed during this run`] };
}

export function overallVerdict(verdicts: readonly Verdict[]): Verdict {
  if (verdicts.includes('FAIL')) return 'FAIL';
  return verdicts.length > 0 && verdicts.every((verdict) => verdict === 'PASS') ? 'PASS' : 'INCONCLUSIVE';
}

export function countVerdicts(verdicts: readonly Verdict[]): Record<Verdict, number> {
  return { PASS: verdicts.filter((item) => item === 'PASS').length, FAIL: verdicts.filter((item) => item === 'FAIL').length,
    INCONCLUSIVE: verdicts.filter((item) => item === 'INCONCLUSIVE').length };
}

/** Scheme, host and path only; long or token-like path segments become [id]. No query, fragment or credentials. */
export function redactUrl(raw: string): string {
  let url: URL;
  try { url = new URL(raw); } catch { return '[invalid URL]'; }
  if (!/^(?:https?|wss?):$/.test(url.protocol)) return '[non-web URL]';
  const route = url.pathname.split('/').map((segment) => segment.length > 24 || /[0-9].*[0-9].*[0-9].*[0-9]/.test(segment) && segment.length > 8 ? '[id]' : segment).join('/');
  return `${url.protocol}//${url.hostname}${route}`.slice(0, 160);
}

export interface RowInput {
  readonly date: string;
  readonly label: string;
  readonly commit: string;
  readonly app: string;
  readonly electron: string;
  readonly engine: string;
  readonly mode: string;
  readonly lists: readonly { readonly title: string; readonly version: string; readonly origin: string }[];
  readonly listsUpdatedAt: string;
  readonly counts: Record<Verdict, number>;
  readonly overall: Verdict;
  readonly note: string;
}

const cell = (value: string): string => value.replace(/[|\r\n]+/g, ' ').trim() || '—';

/** One Markdown table row for docs/YOUTUBE-CANARY.md. */
/** BUG-119: Windows PowerShell 5.1 writes JSON with a UTF-8 BOM; accept one leading BOM. */
export function parseEvidenceJson(text: string): unknown {
  return JSON.parse(text.replace(/^\uFEFF/, ''));
}

export function markdownRow(input: RowInput): string {
  const lists = input.lists.map((list) => `${list.title} ${list.version} (${list.origin})`).join('; ');
  return `| ${[input.date, input.label, input.commit, `${input.app} / Electron ${input.electron}`, input.engine, input.mode, lists,
    input.listsUpdatedAt, String(input.counts.PASS), String(input.counts.FAIL), String(input.counts.INCONCLUSIVE), `**${input.overall}**`, input.note]
    .map(cell).join(' | ')} |`;
}
