import { app } from 'electron';

/**
 * Test-only Chromium switches. Call before `app.whenReady()`.
 *
 * On the owner's live desktop, Chromium can calculate a suite's window as occluded
 * (for example, covered by another app while suites run unattended). It then marks
 * every view in that window hidden even though the window is visible and focused:
 * pages report `visibilityState: 'hidden'`, synthetic input is dropped and
 * `capturePage()` gets no compositor frame (BUG-014, BUG-016). Automation must not
 * depend on desktop window stacking, so the suites turn that calculation off.
 *
 * Production keeps Chromium's default. No sandbox, isolation, web-security or TLS
 * setting is changed here.
 */
export function disableNativeOcclusionForTests(): void {
  app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
  app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
}
