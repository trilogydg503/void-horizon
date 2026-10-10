"""BUG-016: the Strict popup check sent one synthetic click without readiness.

Wait until the new tab's view is shown and the button is hit-testable, prove
the click reached the page, and resend only when the page recorded no click
(so no second popup can be created). Distinct stages tell a lost input apart
from a popup-gating failure.
"""
from patchlib import apply

apply('BUG-016_strict_popup_click', [
    # Root cause shared with BUG-014: native occlusion hid every view of a visible window.
    ('test/spike/run.ts', "import { applyAppHardening } from '../../src/main/hardening';\n",
     "import { applyAppHardening } from '../../src/main/hardening';\nimport { disableNativeOcclusionForTests } from '../harness';\n"),
    ('test/spike/run.ts', "\napplyAppHardening();\n", "\ndisableNativeOcclusionForTests();\napplyAppHardening();\n"),
    ('test/shell/run.ts', "import { applyAppHardening } from '../../src/main/hardening';\n",
     "import { applyAppHardening } from '../../src/main/hardening';\nimport { disableNativeOcclusionForTests } from '../harness';\n"),
    ('test/shell/run.ts', "\napplyAppHardening();\nregisterUiScheme();\n", "\ndisableNativeOcclusionForTests();\napplyAppHardening();\nregisterUiScheme();\n"),
    ('test/downloads/run.ts', "import { applyAppHardening } from '../../src/main/hardening';\n",
     "import { applyAppHardening } from '../../src/main/hardening';\nimport { disableNativeOcclusionForTests } from '../harness';\n"),
    ('test/downloads/run.ts', "\napplyAppHardening(); registerUiScheme();\n", "\ndisableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();\n"),
    ('test/strict/run.ts', "import { applyAppHardening } from '../../src/main/hardening';\n",
     "import { applyAppHardening } from '../../src/main/hardening';\nimport { disableNativeOcclusionForTests } from '../harness';\n"),
    ('test/strict/run.ts', "\napplyAppHardening(); registerUiScheme();\n", "\ndisableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();\n"),
    ('test/strict/run.ts',
     "    const beforePopup = shell.tabs.all.length;\n"
     "    fresh.contents.sendInputEvent({ type: 'mouseDown', x: 60, y: 185, button: 'left', clickCount: 1 });\n"
     "    fresh.contents.sendInputEvent({ type: 'mouseUp', x: 60, y: 185, button: 'left', clickCount: 1 });\n"
     "    await wait(() => shell.tabs.all.length > beforePopup);\n",
     "    const beforePopup = shell.tabs.all.length;\n"
     "    stage = 'new-strict popup button ready';\n"
     "    // Synthetic input is dropped if sent before the view is shown and hit-testable (BUG-016).\n"
     "    await wait(async () => fresh.view.getVisible() && await evaluate<boolean>(fresh.contents, \"document.elementFromPoint(60, 185)?.id === 'pop'\"));\n"
     "    await evaluate(fresh.contents, \"window.popClicks = 0; document.getElementById('pop').addEventListener('click', () => { window.popClicks++; }); true\");\n"
     "    stage = 'new-strict popup click delivery';\n"
     "    for (let attempt = 1; ; attempt++) {\n"
     "      fresh.contents.sendInputEvent({ type: 'mouseDown', x: 60, y: 185, button: 'left', clickCount: 1 });\n"
     "      fresh.contents.sendInputEvent({ type: 'mouseUp', x: 60, y: 185, button: 'left', clickCount: 1 });\n"
     "      const end = Date.now() + 2000;\n"
     "      while (Date.now() < end && await evaluate<number>(fresh.contents, 'window.popClicks') === 0) await delay(50);\n"
     "      // Resend only when the page never saw a click, so a second popup cannot open.\n"
     "      if (await evaluate<number>(fresh.contents, 'window.popClicks') > 0) break;\n"
     "      if (attempt === 3) {\n"
     "        const page = await evaluate<string>(fresh.contents, 'JSON.stringify({ visibility: document.visibilityState, focus: document.hasFocus(), hit: document.elementFromPoint(60, 185)?.id })');\n"
     "        const top = shell.window.contentView.children.at(-1);\n"
     "        const ui = await evaluate<string>(shell.ui.webContents, 'document.visibilityState');\n"
     "        const others = await Promise.all(shell.tabs.all.filter((item) => item !== fresh).map((item) => evaluate<string>(item.contents, 'document.visibilityState')));\n"
     "        await delay(2000);\n"
     "        const later = await evaluate<string>(fresh.contents, 'document.visibilityState');\n"
     "        fresh.view.setVisible(false); await delay(100); fresh.view.setVisible(true); await delay(500);\n"
     "        const retoggled = await evaluate<string>(fresh.contents, 'document.visibilityState');\n"
     "        console.log(`[strict] diagnostics: ui=${ui} otherTabs=${others.join(',')} after2s=${later} afterViewToggle=${retoggled}`);\n"
     "        throw new Error(`Popup click was never delivered to the page: ${page}; window visible=${shell.window.isVisible()} focused=${shell.window.isFocused()} minimized=${shell.window.isMinimized()}; view visible=${fresh.view.getVisible()} bounds=${JSON.stringify(fresh.view.getBounds())} top=${top === fresh.view ? 'tab' : top === shell.ui ? 'ui' : 'other'}`);\n"
     "      }\n"
     "      console.log(`[strict] popup click not delivered; resending (attempt ${attempt + 1})`);\n"
     "    }\n"
     "    assert.equal(await evaluate<number>(fresh.contents, 'window.popClicks'), 1);\n"
     "    stage = 'new-strict popup opened';\n"
     "    await wait(() => shell.tabs.all.length > beforePopup);\n"),
])
