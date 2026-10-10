/**
 * Launch arguments and single-instance forwarding.
 *
 * VOID HORIZON runs one process per profile. A second launch forwards only its
 * address (through Electron's `additionalData`, not the reordered `argv`) and exits
 * before it loads filter lists, preferences or any session. The primary process
 * treats forwarded data as untrusted input: an exact shape, a bounded string, and
 * the same address parsing as the address bar.
 */

export const MAX_LAUNCH_TARGET = 4096;

/** The first non-switch argument after the app path (packaged: after the executable). */
export function launchTarget(argv: readonly string[], packaged: boolean): string | undefined {
  const target = argv.slice(packaged ? 1 : 2).find((arg) => !arg.startsWith('-'));
  return target !== undefined && target.length > 0 && target.length <= MAX_LAUNCH_TARGET ? target : undefined;
}

/** Data a second launch sends to the primary process. */
export function forwardedLaunch(target: string | undefined): Record<string, string> {
  return target === undefined ? {} : { target };
}

/**
 * Validate `additionalData` from `second-instance`. Anything malformed is treated as
 * a plain "bring the window forward" request, never as an address.
 */
export function parseForwardedLaunch(data: unknown): { readonly target?: string } {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return {};
  const record = data as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length !== 1 || keys[0] !== 'target') return {};
  const target = record['target'];
  if (typeof target !== 'string' || target.length === 0 || target.length > MAX_LAUNCH_TARGET || target.startsWith('-')) return {};
  return { target };
}
