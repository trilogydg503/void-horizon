"""BUG-081: keep document actions (Download / Open in app / Print) on the status row instead
of wrapping under the page view. BUG-082: label a viewer PDF tab with its document name,
not the cache token PDFium derives from the URL."""
from patchlib import apply

DOCUMENT_ROW = '.status:has(#viewer-tools:not([hidden]))'

apply('BUG-081/082 document toolbar', [
    # Primary actions first; Markdown-only view toggles follow them.
    ('src/ui/index.html',
     '<span id="viewer-tools" hidden><button id="viewer-source" type="button" hidden title="Switch between the rendered document and its Markdown source">View source</button>'
     '<button id="viewer-images" type="button" hidden title="Load this document\'s web images (Horizon Shield still applies)">Load images</button>'
     '<button id="viewer-download" type="button" title="Save a copy of this document (follows Ask where to save each file)">Download</button>'
     '<button id="viewer-open" type="button" title="Save a copy to your download folder, then open it with its Windows app">Open in app</button>'
     '<button id="viewer-print" type="button" title="Print this document">Print</button></span>',
     '<span id="viewer-tools" hidden>'
     '<button id="viewer-download" type="button" title="Save a copy of this document (follows Ask where to save each file)">Download</button>'
     '<button id="viewer-open" type="button" title="Save a copy to your download folder, then open it with its Windows app">Open in app</button>'
     '<button id="viewer-print" type="button" title="Print this document">Print</button>'
     '<button id="viewer-source" type="button" hidden title="Switch between the rendered document and its Markdown source">View source</button>'
     '<button id="viewer-images" type="button" hidden title="Load this document\'s web images (Horizon Shield still applies)">Load images</button></span>'),
    # The action group never wraps. It is the row's only shrinking item with content width: the
    # text labels share leftover space, and a group that still cannot fit scrolls sideways.
    ('src/ui/browser.css',
     '.status #security{white-space:nowrap}',
     '.status #security{white-space:nowrap;min-width:0;overflow:hidden;text-overflow:ellipsis}'
     '#viewer-tools{display:flex;gap:8px;align-self:stretch;align-items:center;min-width:0;padding:0 4px;'
     'overflow-x:auto;overflow-y:hidden;scrollbar-width:none}'
     '#viewer-tools button{font-size:11px;padding:3px 8px;white-space:nowrap;flex-shrink:0}'
     '#viewer-tools button:focus-visible{outline-offset:1px}'
     f'{DOCUMENT_ROW} #security,{DOCUMENT_ROW} #message{{flex:1 1 0}}{DOCUMENT_ROW} #real-url{{flex:2 1 0}}'
     # Narrow rows drop the Shield list detail (the state stays, BUG-045) and tighten spacing.
     f'@media(max-width:1100px){{{DOCUMENT_ROW} .shield .shield-detail{{display:none}}}}'
     f'@media(max-width:900px){{{DOCUMENT_ROW},#viewer-tools{{gap:4px}}{DOCUMENT_ROW} button{{padding:3px 6px}}}}'),
    ('src/ui/browser.ts',
     """element('download-folder-change').addEventListener('click', () => { void command({ action: 'download-folder-choose' }); });""",
     """// A document action group too wide for the window scrolls sideways; the mouse wheel scrolls it (BUG-081).
element('viewer-tools').addEventListener('wheel', (event) => {
  const tools = element('viewer-tools');
  if (event.deltaY === 0 || tools.scrollWidth <= tools.clientWidth) return;
  tools.scrollLeft += event.deltaY; event.preventDefault();
}, { passive: false });
element('download-folder-change').addEventListener('click', () => { void command({ action: 'download-folder-choose' }); });"""),
    ('src/main/browser-shell.ts',
     "          id: tab.id, title: tab.restore?.title ?? tab.contents.getTitle().slice(0, 512), url,",
     "          id: tab.id, title: tab.restore?.title ?? this.tabTitle(tab), url,"),
    ('src/main/browser-shell.ts',
     """  private viewerState(tab: Tab): ViewerTabState | null {""",
     """  /** PDFium titles an untitled PDF after the URL's last segment, which for a viewer tab is the cache token. */
  private tabTitle(tab: Tab): string {
    const title = tab.contents.getTitle().slice(0, 512);
    const url = tab.contents.getURL();
    const token = viewerToken(url);
    const document = token === undefined ? undefined : this.viewerDocument(tab);
    return document && (title === '' || title === url || title === token) ? document.name : title;
  }

  private viewerState(tab: Tab): ViewerTabState | null {"""),
])
