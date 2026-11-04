/**
 * YouTube coverage cases for Horizon Shield (test-only; never packaged).
 *
 * Every blocked/cosmetic case cites the exact line in the bundled list it comes from.
 * Request URLs are minimal concrete instances of those rules on real YouTube/Google
 * hosts; query values and IDs are fixture placeholders, never real account data.
 * Allowed cases are the ordinary requests a watch page needs to play a video.
 */

export const WATCH_URL = 'https://www.youtube.com/watch?v=FIXTURE0001';
export const YOUTUBE_ORIGIN = 'https://www.youtube.com';

export type RequestType = 'mainFrame' | 'script' | 'stylesheet' | 'image' | 'xhr' | 'media';

export interface NetworkCase {
  readonly id: string;
  readonly purpose: string;
  readonly url: string;
  readonly type: RequestType;
  readonly expect: 'block' | 'allow';
  /** Bundled list title and exact rule line, for blocked cases. */
  readonly list?: string;
  readonly rule?: string;
}

export interface CosmeticCase {
  readonly id: string;
  readonly purpose: string;
  /** The selector as the engine emits it in the watch-page stylesheet. */
  readonly selector: string;
  readonly list: string;
  readonly rule: string;
}

export const NETWORK_CASES: readonly NetworkCase[] = [
  { id: 'yt-pagead', purpose: 'YouTube first-party ad view/interaction pings', type: 'image',
    url: 'https://www.youtube.com/pagead/adview?ai=fixture', expect: 'block', list: 'EasyList', rule: '||youtube.com/pagead/' },
  { id: 'yt-ad-break', purpose: 'mid-roll ad-break decision request', type: 'xhr',
    url: 'https://www.youtube.com/youtubei/v1/player/ad_break?prettyPrint=false', expect: 'block', list: 'EasyList', rule: '||youtube.com/youtubei/v1/player/ad_break' },
  { id: 'yt-video-info-adunit', purpose: 'legacy video-info request carrying an ad unit', type: 'xhr',
    url: 'https://www.youtube.com/get_video_info?video_id=FIXTURE0001&adunit=fixture', expect: 'block', list: 'EasyList', rule: '||youtube.com/get_video_info?*adunit$~third-party' },
  { id: 'yt-stats-ads', purpose: 'ad statistics ping', type: 'xhr',
    url: 'https://www.youtube.com/api/stats/ads?ver=2&event=fixture', expect: 'block', list: 'EasyPrivacy', rule: '||youtube.com/api/stats/ads?' },
  { id: 'yt-ptracking', purpose: 'playback tracking ping', type: 'xhr',
    url: 'https://www.youtube.com/ptracking?html5=1&video_id=FIXTURE0001&cpn=fixture&ei=fixture&ptk=youtube_fixture&pltype=content',
    expect: 'block', list: 'EasyPrivacy', rule: '||youtube.com/ptracking?html5=1&video_id=*&cpn=*&ei=*&ptk=youtube_*&pltype=content' },
  { id: 'yt-activeview', purpose: 'ad viewability ping', type: 'xhr',
    url: 'https://www.youtube.com/pcs/activeview?xai=fixture', expect: 'block', list: 'EasyPrivacy', rule: '||youtube.com/pcs/activeview?' },
  { id: 'googleads-doubleclick', purpose: 'googleads.g.doubleclick.net ad ID/ad requests', type: 'xhr',
    url: 'https://googleads.g.doubleclick.net/pagead/id', expect: 'block', list: 'EasyList', rule: '||g.doubleclick.net^' },
  { id: 'static-doubleclick', purpose: 'static.doubleclick.net ad-status script', type: 'script',
    url: 'https://static.doubleclick.net/instream/ad_status.js', expect: 'block', list: 'EasyList', rule: '||static.doubleclick.net^' },
  { id: 'googleadservices', purpose: 'third-party ad conversion/click service', type: 'image',
    url: 'https://www.googleadservices.com/pagead/conversion/fixture/', expect: 'block', list: 'EasyPrivacy', rule: '||googleadservices.com^$third-party' },
  { id: 'googlesyndication-pagead2', purpose: 'Google ad syndication scripts', type: 'script',
    url: 'https://pagead2.googlesyndication.com/pagead/fixture.js', expect: 'block', list: 'EasyList', rule: '||pagead2.googlesyndication.com^' },
  { id: 'googlesyndication-tpc', purpose: 'Google ad creative assets', type: 'image',
    url: 'https://tpc.googlesyndication.com/simgad/fixture', expect: 'block', list: 'EasyList', rule: '||tpc.googlesyndication.com^' },

  { id: 'watch-page', purpose: 'the watch page document', type: 'mainFrame', url: WATCH_URL, expect: 'allow' },
  { id: 'player-api', purpose: 'player API (pruned in-page, never blocked)', type: 'xhr',
    url: 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false', expect: 'allow' },
  { id: 'next-api', purpose: 'watch-next API (pruned in-page, never blocked)', type: 'xhr',
    url: 'https://www.youtube.com/youtubei/v1/next?prettyPrint=false', expect: 'allow' },
  { id: 'video-segments-xhr', purpose: 'video segments fetched by the player', type: 'xhr',
    url: 'https://rr1---sn-fixture.googlevideo.com/videoplayback?expire=0&id=fixture', expect: 'allow' },
  { id: 'video-segments-media', purpose: 'video segments as a media request', type: 'media',
    url: 'https://rr1---sn-fixture.googlevideo.com/videoplayback?expire=0&id=fixture', expect: 'allow' },
  { id: 'player-js', purpose: 'player JavaScript', type: 'script',
    url: 'https://www.youtube.com/s/player/fixture/player_ias.vflset/en_US/base.js', expect: 'allow' },
  { id: 'desktop-js', purpose: 'watch-page application JavaScript', type: 'script',
    url: 'https://www.youtube.com/s/desktop/fixture/jsbin/desktop_polymer.vflset/desktop_polymer.js', expect: 'allow' },
  { id: 'player-css', purpose: 'player stylesheet', type: 'stylesheet',
    url: 'https://www.youtube.com/s/player/fixture/www-player.css', expect: 'allow' },
  { id: 'thumbnail', purpose: 'video thumbnail', type: 'image', url: 'https://i.ytimg.com/vi/FIXTURE0001/hqdefault.jpg', expect: 'allow' },
  { id: 'avatar', purpose: 'channel avatar', type: 'image', url: 'https://yt3.ggpht.com/fixture=s88-c-k', expect: 'allow' },
  { id: 'captions', purpose: 'caption track', type: 'xhr', url: 'https://www.youtube.com/api/timedtext?v=FIXTURE0001&lang=en', expect: 'allow' },
];

export const COSMETIC_CASES: readonly CosmeticCase[] = [
  { id: 'watch-sidebar-ad-slot', purpose: 'sponsored slot above watch-next suggestions', list: 'EasyList',
    selector: '.ytd-watch-flexy > .ytd-watch-next-secondary-results-renderer > ytd-ad-slot-renderer.ytd-watch-next-secondary-results-renderer',
    rule: 'youtube.com##.ytd-watch-flexy > .ytd-watch-next-secondary-results-renderer > ytd-ad-slot-renderer.ytd-watch-next-secondary-results-renderer' },
  { id: 'watch-merch-shelf', purpose: 'merchandise shelf under the player', list: 'EasyList',
    selector: '.ytd-watch-flexy > ytd-merch-shelf-renderer > #main.ytd-merch-shelf-renderer',
    rule: 'youtube.com##.ytd-watch-flexy > ytd-merch-shelf-renderer > #main.ytd-merch-shelf-renderer' },
  { id: 'description-merch-shelf', purpose: 'merchandise shelf inside the description', list: 'EasyList',
    selector: '#description-inner > ytd-merch-shelf-renderer > #main.ytd-merch-shelf-renderer',
    rule: 'youtube.com###description-inner > ytd-merch-shelf-renderer > #main.ytd-merch-shelf-renderer' },
  { id: 'player-product-badge', purpose: 'in-player suggested-product badge', list: 'EasyList',
    selector: '.ytp-suggested-action > .ytp-suggested-action-badge', rule: 'youtube.com##.ytp-suggested-action > .ytp-suggested-action-badge' },
  { id: 'player-product-sticker', purpose: 'in-player product sticker overlay', list: 'EasyList',
    selector: 'yt-overlay-product-sticker', rule: 'youtube.com##yt-overlay-product-sticker' },
];

/**
 * Player-response pruning is VOID HORIZON's own fixed behavior (`shield/youtube-preload.ts`),
 * not a list scriptlet: the approved lists carry no YouTube `+js` rules and the engine's
 * scriptlets are never run. Since BUG-128 it is its own opt-in Shield setting ("Remove YouTube
 * video ads", off by default), independent of EasyList (`shield/youtube-policy.ts`).
 * Owner decision, 2026-11-04: the setting removes `adSlots` only, because removing the other two
 * fields brought YouTube's refusal. This is a chosen behavior, not a list gap.
 */
export const PRUNED_PLAYER_FIELDS = ['adSlots'] as const;
export const KEPT_PLAYER_FIELDS = ['adPlacements', 'playerAds'] as const;
export const PRUNED_ENDPOINTS = ['/youtubei/v1/player', '/youtubei/v1/next'] as const;

/** Known ad/ad-measurement endpoints, for classifying Shield's request log (no query value is read). */
export function adEndpointCategory(raw: string): string | undefined {
  let url: URL;
  try { url = new URL(raw); } catch { return undefined; }
  const host = url.hostname, route = url.pathname;
  const youtube = host === 'youtube.com' || host.endsWith('.youtube.com');
  if (youtube && route.startsWith('/pagead/')) return 'youtube-pagead';
  if (youtube && route.startsWith('/youtubei/v1/player/ad_break')) return 'youtube-ad-break';
  if (youtube && route === '/get_midroll_info') return 'youtube-midroll-info';
  // Presence of the parameter name only; its value is never read or logged.
  if (youtube && route === '/get_video_info' && url.searchParams.has('adunit')) return 'youtube-video-info-adunit';
  if (youtube && route === '/api/stats/ads') return 'youtube-ad-stats';
  if (youtube && route === '/ptracking') return 'youtube-ptracking';
  if (youtube && route === '/pcs/activeview') return 'youtube-activeview';
  for (const domain of ['doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'imasdk.googleapis.com']) {
    if (host === domain || host.endsWith(`.${domain}`)) return domain;
  }
  return undefined;
}
