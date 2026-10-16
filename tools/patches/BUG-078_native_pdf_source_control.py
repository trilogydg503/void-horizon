"""Hide Markdown-only controls when the PDF toolbar belongs to a website component."""
from patchlib import apply

apply('BUG-078 native PDF source control', [
    ('src/ui/browser.ts',
     "element('viewer-source').hidden = viewer?.sourceView === null || viewer === undefined;",
     "element('viewer-source').hidden = !viewer || viewer.sourceView === null;"),
    ('test/pdf-popups/run.ts',
     '      pass(`${mode}: the delayed popup reaches PDFium 100% from one response, parent stays open, remote isolation intact`);',
     """      assert.equal(await js(browser.ui.webContents, "document.getElementById('viewer-source').hidden"), true);
      assert.equal(await js(browser.ui.webContents, "document.getElementById('viewer-images').hidden"), true);
      pass(`${mode}: the delayed popup reaches PDFium 100% from one response, parent stays open, remote isolation intact`);"""),
])
