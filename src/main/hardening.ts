import { app, Menu } from 'electron';

/**
 * Process-wide defaults. Call before `app.whenReady()`.
 *
 * - Every renderer is sandboxed, whatever its webPreferences say.
 * - Any webContents starts with window.open denied and <webview> blocked;
 *   TabManager installs the real popup policy on the tabs it owns.
 * - No default application menu: its DevTools/reload accelerators would act on
 *   whichever contents has focus, including the trusted UI. The shell owns shortcuts.
 */
export function applyAppHardening(): void {
  app.enableSandbox();
  Menu.setApplicationMenu(null);
  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-attach-webview', (event) => event.preventDefault());
  });
}
