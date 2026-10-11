/**
 * Opt-in third-party cookie blocking (experimental, normal-profile preference).
 *
 * Electron 44 has no session API for it. The only verified mechanism (probe on Electron
 * 44.7.0 / Chromium 152, 2026-10-11) is Chromium's process-wide
 * `--test-third-party-cookie-phaseout` switch:
 *
 * - cross-site frames and subresources send no cookies and cannot set them, in every
 *   session, including in-memory private ones;
 * - top-level navigations are first-party and keep their cookies.
 *
 * Limits:
 *
 * - The switch must be set before app ready, so a changed choice applies at the next launch.
 * - There are no per-site exceptions: a Storage Access grant does not restore the frame's
 *   cookies.
 * - It is a Chromium testing switch. Every runtime upgrade must rerun `npm run test:cookies`,
 *   which fails when the switch stops blocking at the server.
 */
import { app } from 'electron';

export const THIRD_PARTY_COOKIE_SWITCH = 'test-third-party-cookie-phaseout';

/** Before app ready only: Chromium reads the switch when its network service starts. */
export function applyThirdPartyCookiePolicy(block: boolean): void {
  if (app.isReady()) throw new Error('The third-party cookie policy must be applied before app ready');
  if (block) app.commandLine.appendSwitch(THIRD_PARTY_COOKIE_SWITCH);
}

/** Whether this process launched with blocking, whichever way the switch was set. */
export function thirdPartyCookiesBlocked(): boolean {
  return app.commandLine.hasSwitch(THIRD_PARTY_COOKIE_SWITCH);
}
