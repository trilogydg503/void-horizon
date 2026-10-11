"""BUG-052 green stage: make accessibility focus-ring checks independent of OS activation.

Adds a test-only harness helper that enables CDP focus emulation on the trusted
UI page and keeps that session attached for the whole accessibility run. The
forced-colors check reuses the session instead of attaching/detaching its own
(detaching would silently end the emulation). Production code is untouched.
"""
from patchlib import apply

HARNESS = 'test/harness.ts'
RUN = 'test/accessibility/run.ts'

apply('BUG-052 focus emulation', [
    (HARNESS, "import { app } from 'electron';",
     "import { app, type WebContents } from 'electron';"),
    (HARNESS, '''  app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
}
''',
     '''  app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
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
'''),
    (RUN, "import { disableNativeOcclusionForTests } from '../harness';",
     "import { disableNativeOcclusionForTests, emulateFocusedPageForTests } from '../harness';"),
    (RUN, '''    await shell.open(); shell.window.show(); shell.window.focus();
    const tab = shell.tabs.active!;''',
     '''    await shell.open(); shell.window.show(); shell.window.focus();
    await emulateFocusedPageForTests(ui);
    const tab = shell.tabs.active!;'''),
    (RUN, '''      ui.debugger.attach('1.3');
      try {
        await ui.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }''',
     '''      // Reuses the focus-emulation session (BUG-052); detaching would end that emulation.
      try {
        await ui.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }'''),
    (RUN, "      } finally { await ui.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [] }); ui.debugger.detach(); }",
     "      } finally { await ui.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [] }); }"),
])
