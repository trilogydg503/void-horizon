/**
 * Appearance: the browser theme and "Force dark mode on light websites" (preferences schema 8).
 *
 * Theme → `nativeTheme.themeSource`. The trusted UI (light block at the end of browser.css) and
 * websites' `prefers-color-scheme` follow it live in every window; nothing reloads (Audio is King).
 * Saved choices come from the normal window only; private windows follow them and save nothing.
 *
 * Force dark: Electron 45 has no API for it, and Chromium's `WebContentsForceDark` feature switch
 * has no effect in Electron (probe 2026-11-14, Electron 45.3.2 / Chromium 156: a white page stayed
 * white). The verified mechanism is Chromium's own auto dark mode, turned on per website tab with the
 * DevTools protocol command `Emulation.setAutoDarkModeOverride` through `webContents.debugger`:
 *
 * - main process only: pages never see the session, and only that one command is ever sent;
 * - pages that already render dark for the chosen theme are left alone by Chromium;
 * - it survives cross-origin navigations (renderer swaps) and turns off live;
 * - the trusted UI and other app views are never attached.
 *
 * The session is attached only while the setting is on and detached again when it is turned off,
 * unless something else attached it first (tests' focus emulation), which is then left in place.
 * A runtime upgrade must rerun `npm run test:appearance`, which fails when a light page stops
 * turning dark.
 */
import { nativeTheme, type WebContents } from 'electron';
import { isAppTheme, type AppTheme } from '../shared/browser';

const PROTOCOL_VERSION = '1.3';
/** Website tabs (including popups) in every window, normal and private. */
const tracked = new Set<WebContents>();
/** Tabs whose debugger session this module attached, and so may detach. */
const owned = new WeakSet<WebContents>();
let forceDark = false;
let lastError = '';

export function setTheme(theme: AppTheme): void {
  if (!isAppTheme(theme)) throw new Error('Invalid theme');
  nativeTheme.themeSource = theme;
}

export function currentTheme(): AppTheme { return nativeTheme.themeSource; }

/** The native window backdrop, shown while the UI repaints; matches browser.css for the theme in use. */
export function windowBackground(): string { return nativeTheme.shouldUseDarkColors ? '#080d12' : '#f3f6f7'; }

/** Theme changes (a choice, or Windows' app mode under Match Windows). Returns the unsubscribe. */
export function onColorsChange(listener: () => void): () => void {
  nativeTheme.on('updated', listener);
  return () => { nativeTheme.off('updated', listener); };
}

export function forceDarkPagesEnabled(): boolean { return forceDark; }

/** The latest failure to apply the setting to a tab, or '' while every tab took it. */
export function forceDarkError(): string { return lastError; }

/** Apply to every open website tab now and to tabs opened later. */
export function setForceDarkPages(enabled: boolean): void {
  if (typeof enabled !== 'boolean') throw new Error('Invalid force-dark choice');
  forceDark = enabled;
  lastError = '';
  for (const contents of tracked) void apply(contents);
}

/** Website tabs only: called once per adopted tab, before its first navigation. */
export function attachForceDark(contents: WebContents): void {
  if (tracked.has(contents)) return;
  tracked.add(contents);
  contents.once('destroyed', () => tracked.delete(contents));
  contents.debugger.on('detach', () => { owned.delete(contents); });
  // Something else ended the session (or a crash did): take the setting up again at the next page.
  contents.on('did-start-navigation', (details: { isMainFrame: boolean; isSameDocument: boolean }) => {
    if (forceDark && details.isMainFrame && !details.isSameDocument && !contents.debugger.isAttached()) void apply(contents);
  });
  if (forceDark) void apply(contents);
}

async function apply(contents: WebContents): Promise<void> {
  if (contents.isDestroyed()) return;
  const enabled = forceDark;
  try {
    if (enabled) {
      if (!contents.debugger.isAttached()) { contents.debugger.attach(PROTOCOL_VERSION); owned.add(contents); }
      await contents.debugger.sendCommand('Emulation.setAutoDarkModeOverride', { enabled: true });
    } else if (contents.debugger.isAttached()) {
      // An empty override returns the page to Chromium's default (no forced dark).
      await contents.debugger.sendCommand('Emulation.setAutoDarkModeOverride', {});
      if (owned.has(contents) && !forceDark) { owned.delete(contents); contents.debugger.detach(); }
    }
  } catch (error: unknown) {
    if (contents.isDestroyed()) return;
    lastError = error instanceof Error ? error.message : String(error);
  }
}

/** Test seam: website tabs this module currently tracks. */
export function trackedForceDarkTabs(): number { return tracked.size; }
