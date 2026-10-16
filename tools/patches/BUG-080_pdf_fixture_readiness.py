"""Wait for the target document and focus before sending a real popup click."""
from patchlib import apply

apply('BUG-080 PDF fixture readiness', [
    ('test/pdf-popups/run.ts',
     "import { disableNativeOcclusionForTests } from '../harness';",
     "import { disableNativeOcclusionForTests, emulateFocusedPageForTests } from '../harness';"),
    ('test/pdf-popups/run.ts',
     "      const parent = browser.tabs.active!;\n      await wait(() => !parent.contents.isLoading());",
     """      const parent = browser.tabs.active!;
      await wait(async () => parent.contents.getURL() === `${origin}/fixture?mode=${mode}`
        && !parent.contents.isLoading() && await js<boolean>(parent.contents, "typeof document.getElementById('open')?.onclick === 'function'"));
      await emulateFocusedPageForTests(parent.contents);
      browser.window.focus(); parent.contents.focus();"""),
])
