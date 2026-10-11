/**
 * Benchmark fixture: a fixed mix of allowed loopback subresources plus requests that the
 * real bundled lists block (not the fixture-only `||ads.localhost^` rules). The blocked
 * paths were probed against bundled EasyList/EasyPrivacy/Fanboy; the benchmarks re-check
 * every sample at the server, so a list change that stops blocking them fails loudly.
 */
export const PERF_IMAGES = 48;
export const PERF_SCRIPTS = 8;
export const PERF_FRAME_IMAGES = 4;
/** Blocked by bundled EasyList/EasyPrivacy (Balanced and Strict) on the top-level page. */
export const PERF_BLOCKED_PAGE = ['/ad_header.js', '/banner_ads/b-1.png', '/banner_ads/b-2.png', '/banner_ads/b-3.png', '/piwik.js', '/matomo.js', '/beacon.js'] as const;
/** Blocked inside the third-party frame. */
export const PERF_BLOCKED_FRAME = ['/banner_ads/f-1.png'] as const;
export const PERF_BLOCKED: readonly string[] = [...PERF_BLOCKED_PAGE, ...PERF_BLOCKED_FRAME];
/** Allowed by Balanced; blocked by Strict's bundled Fanboy annoyance list. */
export const PERF_STRICT_ONLY = '/newsletterpopup.js';
/** cdn requests every mode allows: images, scripts, the frame document and its images. */
export const PERF_ALLOWED_CDN = PERF_IMAGES + PERF_SCRIPTS + 1 + PERF_FRAME_IMAGES;
/** Same-origin request the page sends from its `load` event. */
export const PERF_LOADED_PATH = '/perf-loaded';

function tag(origin: string, file: string, t: string): string {
  return file.endsWith('.js') ? `<script src="${origin}${file}?t=${t}"></script>` : `<img src="${origin}${file}?t=${t}" width="40" height="40" alt="">`;
}

export function perfPage(cdn: string, site: string, t: string): string {
  const images = Array.from({ length: PERF_IMAGES }, (_, i) => tag(cdn, `/img/photo-${i}.png`, t)).join('');
  const scripts = Array.from({ length: PERF_SCRIPTS }, (_, i) => tag(cdn, `/lib/module-${i}.js`, t)).join('');
  return `<!doctype html><meta charset="utf-8"><title>Performance fixture</title>
<style>body{background:#0b1418;color:#dfe;font:14px sans-serif;margin:12px}img{background:#14323a;margin:2px}iframe{width:320px;height:80px;border:0}</style>
<h1>horizon performance fixture</h1><div id="content">${images}</div>
<iframe src="${cdn}/perf-frame.html?t=${t}"></iframe>
${scripts}${PERF_BLOCKED_PAGE.map((file) => tag(cdn, file, t)).join('')}${tag(cdn, PERF_STRICT_ONLY, t)}
<script>addEventListener('load', () => { fetch('${site}${PERF_LOADED_PATH}?t=${t}', { mode: 'no-cors', cache: 'no-store' }).catch(() => {}); });</script>`;
}

export function perfFrame(cdn: string, t: string): string {
  const images = Array.from({ length: PERF_FRAME_IMAGES }, (_, i) => tag(cdn, `/img/frame-${i}.png`, t)).join('');
  return `<!doctype html><meta charset="utf-8"><title>frame</title>${images}${PERF_BLOCKED_FRAME.map((file) => tag(cdn, file, t)).join('')}`;
}
