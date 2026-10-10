import type { Session } from 'electron';
import { canPageFullscreen } from './fullscreen';

/**
 * Clipboard write and active top-frame fullscreen are gated by a user
 * gesture inside Chromium. Everything else is denied until Phase 2 adds
 * origin-specific user controls.
 */
const GRANTED = new Set<string>(['clipboard-sanitized-write']);

export function applyDefaultDenyPermissions(session: Session): void {
  session.setPermissionRequestHandler((contents, permission, callback, details) => {
    callback(permission === 'fullscreen' ? canPageFullscreen(contents, details.isMainFrame) : GRANTED.has(permission));
  });
  session.setPermissionCheckHandler((contents, permission, _origin, details) =>
    permission === 'fullscreen' ? canPageFullscreen(contents, details.isMainFrame) : GRANTED.has(permission));
  session.setDevicePermissionHandler(() => false);
  session.setDisplayMediaRequestHandler((_request, callback) => {
    callback({});
  });
}
