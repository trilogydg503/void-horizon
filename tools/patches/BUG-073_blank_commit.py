"""Preserve only the existing gesture-opened popup grant across its initial blank commit."""
from patchlib import apply

apply('blank popup commit grant', [
    ('src/main/tabs.ts',
     "    contents.on('did-navigate', () => { tab.restore = undefined; tab.restorePending = false; tab.viewerGrant = 0; changed(); });",
     """    contents.on('did-navigate', (_event, url) => {
      tab.restore = undefined; tab.restorePending = false;
      if (!(url === 'about:blank' && tab.openerId !== undefined && tab.viewerGrantUrl === 'about:blank')) tab.viewerGrant = 0;
      changed();
    });"""),
    ('src/ui/browser.ts',
     "  element('viewer-open').hidden = !active?.viewer;",
     """  element('viewer-open').hidden = !active?.viewer;
  element('viewer-download').textContent = active?.viewer ? 'Download' : 'Download PDF';
  element('viewer-print').textContent = active?.viewer ? 'Print' : 'Print PDF';
  element('viewer-download').title = active?.viewer ? 'Save a copy (follows Ask where to save each file)' : 'Save the first PDF in this tab using its built-in controls';
  element('viewer-print').title = 'Print the first PDF in this tab';"""),
])
