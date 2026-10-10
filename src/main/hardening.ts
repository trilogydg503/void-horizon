import { app } from 'electron';

/**
 * Process-wide defaults. Call before `app.whenReady()`.
 *
 * - Every renderer is sandboxed, whatever its webPreferences say.
 * - Any webContents starts with window.open denied and <webview> blocked;
 *   TabManager installs the real popup policy on the tabs it owns.
 */
export function applyAppHardening(): void {
  app.enableSandbox();
  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-attach-webview', (event) => event.preventDefault());
  });
}
