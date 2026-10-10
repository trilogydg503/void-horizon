/**
 * Source context for network rules (`$third-party`, `domain=`).
 *
 * Ghostery's `fromElectronDetails` uses the `referrer`, which pages can suppress
 * (`Referrer-Policy: no-referrer`) and which WebSocket requests never carry. Then
 * every request looks first-party and those rules silently stop matching (BUG-008).
 *
 * Instead, use the browser-derived origin of the requesting document:
 * - subresources: the requesting frame's origin;
 * - subframe documents: the *parent* frame's origin (`details.frame` is the frame
 *   being navigated, verified on Electron 44);
 * - otherwise the request's `initiatorOrigin` (e.g. service workers);
 * - the referrer only as a last resort.
 * Opaque (`null`) and non-web origins are skipped. Top-level documents have no source.
 */

/** The fields read from Electron's webRequest details; structural so unit tests need no Electron. */
export interface SourceDetails {
  readonly resourceType: string;
  readonly referrer: string;
  readonly initiatorOrigin?: string | undefined;
  readonly frame?: { readonly origin: string; readonly parent: { readonly origin: string } | null } | null | undefined;
}

const WEB_ORIGIN = /^https?:\/\/[^/?#]+$/i;

export function requestSource(details: SourceDetails): string {
  if (details.resourceType === 'mainFrame') return '';
  let frameOrigin: string | undefined;
  try {
    const frame = details.resourceType === 'subFrame' ? details.frame?.parent : details.frame;
    frameOrigin = frame?.origin;
  } catch {
    // The frame may already be gone; fall back to the initiator.
  }
  for (const candidate of [frameOrigin, details.initiatorOrigin]) {
    if (candidate !== undefined && WEB_ORIGIN.test(candidate)) return candidate;
  }
  return details.referrer;
}

/** The fields read to find a request's top-level document; structural for unit tests. */
export interface TopDetails {
  readonly initiatorOrigin?: string | undefined;
  readonly frame?: { readonly top?: { readonly url: string } | null } | null | undefined;
}

/**
 * URL of the top-level document a request belongs to, for per-site exceptions.
 * Falls back to the initiator (e.g. service workers). Unknown means no exception applies.
 */
export function requestTopUrl(details: TopDetails): string {
  try {
    const url = details.frame?.top?.url;
    if (url) return url;
  } catch {
    // The frame may already be gone.
  }
  return details.initiatorOrigin ?? '';
}
