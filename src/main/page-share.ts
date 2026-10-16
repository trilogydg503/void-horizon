/**
 * Page sharing (docs/PLAN-SITE-SHARING.md). Pure helpers, no Electron: which address may be
 * shared, the optional "clean" link, the email link and a locally generated QR code. Nothing
 * here contacts a service; nothing is shared without an explicit click in the trusted UI.
 */
import qrcode from 'qrcode-generator';
import { isWebUrl } from './navigation-policy';

export const SHARE_TITLE_MAX = 200;
const SHARE_URL_MAX = 8192;

/** Click-tracking parameters removed by "Copy clean link" on every site (reviewed list). */
const TRACKING_PARAMETERS = new Set([
  'fbclid', 'gclid', 'gclsrc', 'dclid', 'gbraid', 'wbraid', 'msclkid', 'yclid', 'twclid', 'ttclid', 'li_fat_id',
  'mc_cid', 'mc_eid', 'igshid', 'igsh', '_hsenc', '_hsmkt', 'mkt_tok',
]);
/** YouTube watch links keep only these; `si`, `pp`, `feature` etc. are share/ranking identifiers. */
const YOUTUBE_KEEP = new Set(['v', 't', 'list', 'index']);

/** Titles are page-controlled: plain text, no control/format characters, bounded. */
export function shareTitle(raw: string): string {
  return raw.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, SHARE_TITLE_MAX);
}

/** Only http(s) pages without embedded credentials can be shared. */
export function shareableUrl(raw: string): string | undefined {
  if (!raw || raw.length > SHARE_URL_MAX || !isWebUrl(raw)) return undefined;
  const url = new URL(raw);
  return url.username || url.password ? undefined : url.href;
}

const isYouTube = (host: string): boolean => host === 'youtube.com' || host.endsWith('.youtube.com');
const isAmazon = (host: string): boolean => /(?:^|\.)amazon\.(?:com|ca|co\.uk|de|fr|it|es|nl|se|pl|com\.be|com\.tr|ae|sa|eg|in|co\.jp|com\.au|sg|com\.mx|com\.br)$/.test(host);

/**
 * The same page without tracking parts, or undefined when nothing would change. Amazon product
 * pages become their canonical `/dp/<ASIN>` link; YouTube links keep the video, time and playlist.
 */
export function cleanShareUrl(raw: string): string | undefined {
  const href = shareableUrl(raw);
  if (!href) return undefined;
  const url = new URL(href);
  const host = url.hostname.toLowerCase();
  const product = isAmazon(host) ? /\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:[/?]|$)/.exec(url.pathname) : null;
  if (product) url.href = `${url.origin}/dp/${product[1]}`;
  else if (isYouTube(host) || host === 'youtu.be') {
    const keep = host === 'youtu.be' ? new Set(['t']) : YOUTUBE_KEEP;
    for (const key of [...url.searchParams.keys()]) if (!keep.has(key)) url.searchParams.delete(key);
  } else {
    for (const key of [...url.searchParams.keys()]) if (/^utm_/i.test(key) || TRACKING_PARAMETERS.has(key.toLowerCase())) url.searchParams.delete(key);
  }
  if (url.search === '?') url.search = '';
  return url.href === href ? undefined : url.href;
}

/** A `mailto:` with an encoded subject and body; the only value ever handed to Windows. */
export function mailtoLink(title: string, url: string): string {
  const subject = encodeURIComponent(shareTitle(title) || 'Shared page');
  return `mailto:?subject=${subject}&body=${encodeURIComponent(url)}`;
}

/**
 * QR code geometry for the trusted UI: an SVG path of dark modules in a square of `size` units
 * (4-module quiet zone). Error correction M. Undefined when the link is too long for a QR code.
 */
export function qrPath(text: string): { size: number; path: string } | undefined {
  try {
    const code = qrcode(0, 'M');
    code.addData(text, 'Byte');
    code.make();
    const count = code.getModuleCount();
    const parts: string[] = [];
    for (let row = 0; row < count; row++) for (let column = 0; column < count; column++)
      if (code.isDark(row, column)) parts.push(`M${column + 4} ${row + 4}h1v1h-1z`);
    return { size: count + 8, path: parts.join('') };
  } catch { return undefined; }
}
