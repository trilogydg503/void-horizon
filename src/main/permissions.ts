import type { Session } from 'electron';

/**
 * Permissions granted without a prompt. Both are already gated by a user
 * gesture inside Chromium. Everything else is denied until Phase 2 adds
 * origin-specific user controls.
 */
const GRANTED = new Set<string>(['fullscreen', 'clipboard-sanitized-write']);

export function applyDefaultDenyPermissions(session: Session): void {
  session.setPermissionRequestHandler((_contents, permission, callback) => {
    callback(GRANTED.has(permission));
  });
  session.setPermissionCheckHandler((_contents, permission) => GRANTED.has(permission));
  session.setDevicePermissionHandler(() => false);
  session.setDisplayMediaRequestHandler((_request, callback) => {
    callback({});
  });
}
