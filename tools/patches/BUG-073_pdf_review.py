"""Audit review: exact component authority, truthful blob label and print readiness."""
from patchlib import apply

apply('PDF navigation review', [
    ('src/main/navigation-policy.ts',
     "return url.protocol === 'chrome-extension:' && url.host === PDF_VIEWER_HOST;",
     "return url.protocol === 'chrome-extension:' && url.host === PDF_VIEWER_HOST && !url.username && !url.password;"),
    ('src/ui/browser.ts',
     ": active?.fresh || !active?.url ? 'New tab' : 'Blank page · no web address';",
     ": active?.url.startsWith('blob:') ? 'Page-created document' : active?.fresh || !active?.url ? 'New tab' : 'Blank page · no web address';"),
    ('src/main/browser-shell.ts',
     "        if (!target || target.restorePending || isFreshTab(target)) throw new Error('No page is open in this tab');\n        await this.printPage(target); break;",
     """        if (!target || target.restorePending || isFreshTab(target)) throw new Error('No page is open in this tab');
        const document = this.viewerDocument(target);
        if (document && document.status !== 'ready') throw new Error('The document has not been received yet');
        await this.printPage(target); break;"""),
    ('test/unit/pdf-controls.test.ts',
     "  assert.equal(isPdfViewerDocument(stream), false);",
     "  assert.equal(isPdfViewerDocument(stream), false);\n  assert.equal(isPdfViewerDocument(viewer.replace('://', '://user:password@')), false);"),
])
