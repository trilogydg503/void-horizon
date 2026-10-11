import { app, type WebContents } from 'electron';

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

/**
 * Test-only: keep a page reporting focus while Windows activates another window.
 *
 * Unattended runs can lose OS activation at any moment. Chromium then correctly stops
 * matching `:focus`/`:focus-visible` in the inactive window, while `activeElement` is
 * unchanged, so focus-ring assertions failed intermittently (BUG-052; same shape as BUG-041). CDP focus
 * emulation removes that desktop dependency; Blink's own focus and focus-visible handling
 * still decide which control is focused and whether it shows a ring. The session stays
 * attached for the caller's lifetime: reuse it, because detaching ends the emulation.
 */
export async function emulateFocusedPageForTests(contents: WebContents): Promise<void> {
  if (!contents.debugger.isAttached()) contents.debugger.attach('1.3');
  await contents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
}
