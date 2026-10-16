"""Document viewer slice 1: trusted toolbar controls and truthful labels.

The document itself is untrusted content in the tab; Download / Open in app / Print live in
the trusted shell UI and act only on the active tab's viewer document. The address field
shows the document's web source, the URL strip says it is a local copy.
"""
import sys
from patchlib import ROOT, apply

ui = (ROOT / 'src/ui/browser.ts').read_text(encoding='utf-8')
if 'function viewerLabel(viewer: ViewerTabState)' in ui and "element('viewer-tools').hidden = !active?.viewer;" in ui \
        and 'id="viewer-download"' in (ROOT / 'src/ui/index.html').read_text(encoding='utf-8'):
    print('viewer trusted toolbar: 0 changes, present and extended by viewer-09_markdown_docx.py')
    sys.exit(0)

apply('viewer trusted toolbar', [
    ('src/ui/index.html',
     'title="Find (Ctrl+F) and zoom">Find / Zoom</button>',
     'title="Find (Ctrl+F) and zoom">Find / Zoom</button>'
     '<span id="viewer-tools" hidden>'
     '<button id="viewer-download" type="button" title="Save a copy of this document (follows Ask where to save each file)">Download</button>'
     '<button id="viewer-open" type="button" title="Save a copy to your download folder, then open it with its Windows app">Open in app</button>'
     '<button id="viewer-print" type="button" title="Print this document">Print</button>'
     '</span>'),
    ('src/ui/browser.ts',
     "type ListCatalogEntry = import('../shared/browser').ListCatalogEntry;\n",
     "type ListCatalogEntry = import('../shared/browser').ListCatalogEntry;\n"
     "type ViewerTabState = import('../shared/browser').ViewerTabState;\n"),
    ('src/ui/browser.ts',
     "function render(state: BrowserState): void {\n",
     "/** Trusted label for a document view; byte counts are what Chromium reports as received. */\n"
     "function viewerLabel(viewer: ViewerTabState): string {\n"
     "  if (viewer.status === 'failed') return 'Document · transfer failed';\n"
     "  if (viewer.status === 'receiving') return `Document · receiving ${viewer.received.toLocaleString()} bytes${viewer.total > 0 ? ` of ${viewer.total.toLocaleString()}` : ''}`;\n"
     "  return `Document viewer · ${viewer.format} · local copy`;\n"
     "}\n"
     "\n"
     "function render(state: BrowserState): void {\n"),
    ('src/ui/browser.ts',
     "(active?.fresh ? '' : active?.url ?? '')",
     "(active?.viewer ? (/^https?:/.test(active.viewer.source) ? active.viewer.source : '') : active?.fresh ? '' : active?.url ?? '')"),
    ('src/ui/browser.ts',
     "element('security').textContent = active?.deferred ? 'Saved tab · not loaded' :",
     "element('security').textContent = active?.viewer ? viewerLabel(active.viewer) : active?.deferred ? 'Saved tab · not loaded' :"),
    ('src/ui/browser.ts',
     "  element('real-url').textContent = active?.url ?? '';\n  element('real-url').title = active?.url ?? '';\n",
     "  const shownUrl = active?.viewer ? `Local copy of ${active.viewer.source}` : active?.url ?? '';\n"
     "  element('real-url').textContent = shownUrl;\n"
     "  element('real-url').title = shownUrl;\n"
     "  element('viewer-tools').hidden = !active?.viewer;\n"
     "  for (const id of ['viewer-download', 'viewer-open', 'viewer-print']) element<HTMLButtonElement>(id).disabled = active?.viewer?.status !== 'ready';\n"),
    ('src/ui/browser.ts',
     "element('downloads-close').addEventListener('click', () => { void command({ action: 'downloads-panel', open: false }); });\n",
     "element('downloads-close').addEventListener('click', () => { void command({ action: 'downloads-panel', open: false }); });\n"
     "for (const action of ['viewer-download', 'viewer-open', 'viewer-print'] as const) element(action).addEventListener('click', () => {\n"
     "  const id = current?.activeId;\n"
     "  if (typeof id === 'number') void command({ action, id });\n"
     "});\n"),
])
