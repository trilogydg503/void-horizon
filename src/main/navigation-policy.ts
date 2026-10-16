/**
 * Navigation scheme policy for website tabs. Pure functions (no Electron) so
 * they can be unit tested with `node --test`.
 */

import { requiresSeparateNetwork } from './address';

const WEB_SCHEMES = new Set(['http:', 'https:']);

/** Schemes a subframe may load besides http(s): browser-generated local documents. */
const SUBFRAME_LOCAL_SCHEMES = new Set(['about:', 'data:', 'blob:']);

function protocolOf(raw: string): string | undefined {
  try {
    return new URL(raw).protocol;
  } catch {
    return undefined;
  }
}

export function isWebUrl(raw: string): boolean {
  const protocol = protocolOf(raw);
  return protocol !== undefined && WEB_SCHEMES.has(protocol) && !requiresSeparateNetwork(new URL(raw).hostname);
}

/** Top-level tab navigations: http(s) and `about:blank` only. */
export function isAllowedTopLevelNavigation(raw: string): boolean {
  return isWebUrl(raw) || raw === 'about:blank';
}

/** Subframes may also use about:, data: and blob:. Never file:, app, or internal schemes. */
export function isAllowedSubframeNavigation(raw: string): boolean {
  const protocol = protocolOf(raw);
  return isWebUrl(raw) || (protocol !== undefined && SUBFRAME_LOCAL_SCHEMES.has(protocol));
}

/** Chromium's built-in PDF viewer (component extension; ID measured on Electron 44.7.2). */
export const PDF_VIEWER_HOST = 'mhjfbmdgcfjbbpaeojofohoefgiehjai';

/** Frames of the built-in PDF viewer. TabManager allows them only inside a document-viewer PDF tab. */
export function isPdfViewerFrame(raw: string): boolean {
  try { const url = new URL(raw); return url.protocol === 'chrome-extension:' && url.host === PDF_VIEWER_HOST; } catch { return false; }
}

/** Window-open targets that may become a new tab. */
export function isAllowedPopupTarget(raw: string): boolean {
  return isWebUrl(raw) || raw === 'about:blank';
}
