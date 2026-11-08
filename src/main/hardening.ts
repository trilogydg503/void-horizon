import { app, Menu } from 'electron';
import { rememberRuntimeUserAgent, standardUserAgent } from './user-agent';

/**
 * Process-wide defaults. Call before `app.whenReady()`.
 *
 * - Every renderer is sandboxed, whatever its webPreferences say.
 * - Any webContents starts with window.open denied and <webview> blocked;
 *   TabManager installs the real popup policy on the tabs it owns.
 * - No default application menu: its DevTools/reload accelerators would act on
 *   whichever contents has focus, including the trusted UI. The shell owns shortcuts.
 * - Websites see the plain Chromium user agent, without the app and Electron tokens
 *   (BUG-120, user-agent.ts). Set before any session exists, so all of them inherit it.
 *   Google's sign-in hosts are the one exception (BUG-129): they see Electron's own user agent.
 */
export function applyAppHardening(): void {
  app.enableSandbox();
  Menu.setApplicationMenu(null);
  // BUG-129: keep Electron's own identity for Google's sign-in hosts before replacing it.
  rememberRuntimeUserAgent(app.userAgentFallback);
  app.userAgentFallback = standardUserAgent(app.userAgentFallback);
  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-attach-webview', (event) => event.preventDefault());
  });
}
