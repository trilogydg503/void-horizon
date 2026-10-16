"""BUG-073/074/075: contextual blob navigation, PDF stream frames and trusted controls.

Exact anchors, UTF-8/newline preservation and atomic/idempotent writes via patchlib.
No change to the single Shield pipeline or remote-content security preferences.
"""
import sys
from patchlib import ROOT, apply

# Follow-up review scripts extend some of these hunks. Check the complete feature
# across every target rather than depending on their original contiguous spelling.
if all(marker in (ROOT / file).read_text(encoding='utf-8') for file, marker in [
    ('src/main/navigation-policy.ts', 'export function isPdfStreamNavigation('),
    ('src/main/tabs.ts', 'isSameOriginBlob(details.url, opener.contents.mainFrame.origin)'),
    ('src/main/tabs.ts', "tab.viewerGrantUrl = details.url || 'about:blank'"),
    ('src/shared/browser.ts', "case 'page-print':"),
    ('src/main/browser-shell.ts', 'private async printPage('),
    ('src/main/browser-shell.ts', "key === 'p' && this.tabs.active"),
    ('src/ui/index.html', 'id="page-print"'),
    ('src/ui/browser.ts', "element('page-print').hidden ="),
]):
    print('PDF popup navigation and controls: 0 changes, already present (including follow-up review)')
    sys.exit(0)

apply('PDF popup navigation and controls', [
    ('src/main/navigation-policy.ts',
     '/** Window-open targets that may become a new tab. */',
     '''/** Only the browser-created PDF viewer document, never an arbitrary extension page. */
export function isPdfViewerDocument(raw: string): boolean {
  try { return isPdfViewerFrame(raw) && new URL(raw).pathname === '/index.html'; } catch { return false; }
}

/** A PDFium stream child may navigate only beneath the browser's own viewer document. */
export function isPdfStreamNavigation(raw: string, parent: string | undefined): boolean {
  if (!parent || !isPdfViewerDocument(parent) || !isPdfViewerFrame(raw)) return false;
  const url = new URL(raw);
  return /^\\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(url.pathname) && !url.search && !url.hash;
}

/** Site-created blob documents retain their creating web origin. Never accept opaque/local blobs. */
export function isSameOriginBlob(raw: string, origin: string | undefined): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === 'blob:' && isWebUrl(url.origin) && origin !== undefined && isWebUrl(origin)
      && url.origin === new URL(origin).origin;
  } catch { return false; }
}

/** Window-open targets that may become a new tab. */'''),
    ('src/main/tabs.ts',
     '  isPdfViewerFrame,\n',
     '  isPdfViewerFrame,\n  isPdfStreamNavigation,\n  isSameOriginBlob,\n'),
    ('src/main/tabs.ts',
     "    contents.on('did-stop-loading', changed);\n",
     "    contents.on('did-stop-loading', changed);\n    contents.on('did-frame-finish-load', changed);\n"),
    ('src/main/tabs.ts',
     '''      const allowed = event.isMainFrame
        ? isAllowedTopLevelNavigation(event.url)
        : isAllowedSubframeNavigation(event.url) || (isPdfViewerFrame(event.url) && this.options.allowPdfViewer?.(tab) === true);
      if (!allowed) {
        event.preventDefault();
      }''',
     '''      const origin = event.initiator?.origin ?? contents.mainFrame.origin;
      const allowed = event.isMainFrame
        ? isAllowedTopLevelNavigation(event.url) || isSameOriginBlob(event.url, origin)
        : isAllowedSubframeNavigation(event.url)
          || isPdfStreamNavigation(event.url, event.frame?.parent?.url)
          || (isPdfViewerFrame(event.url) && this.options.allowPdfViewer?.(tab) === true);
      if (!allowed) event.preventDefault();
      // A gesture-opened loading popup can later navigate to its document. Bind its
      // one existing grant to that navigation; do not create a grant for other tabs.
      else if (event.isMainFrame && tab.openerId !== undefined && isBlankTab(tab)
        && Date.now() - tab.viewerGrant <= VIEWER_GRANT_MS && tab.viewerGrantUrl === 'about:blank') {
        tab.viewerGrantUrl = event.url;
      }'''),
    ('src/main/tabs.ts',
     "      if (event.isMainFrame && !isAllowedTopLevelNavigation(event.url)) {",
     "      if (event.isMainFrame && !isAllowedTopLevelNavigation(event.url) && !isSameOriginBlob(event.url, event.initiator?.origin ?? contents.mainFrame.origin)) {"),
    ('src/main/tabs.ts',
     "    } else if (!isAllowedPopupTarget(details.url)) {",
     "    } else if (!isAllowedPopupTarget(details.url) && !isSameOriginBlob(details.url, opener.contents.mainFrame.origin)) {"),
    ('src/main/tabs.ts',
     "        tab.viewerGrant = Date.now(); tab.viewerGrantUrl = details.url;",
     "        tab.viewerGrant = Date.now(); tab.viewerGrantUrl = details.url || 'about:blank';"),
    ('src/shared/browser.ts',
     "'viewer-download' | 'viewer-open' | 'viewer-print' | 'viewer-source' | 'viewer-images'; id: number }",
     "'viewer-download' | 'viewer-open' | 'viewer-print' | 'viewer-source' | 'viewer-images' | 'page-print'; id: number }"),
    ('src/shared/browser.ts',
     '  viewer: ViewerTabState | null;\n',
     '  viewer: ViewerTabState | null;\n  /** A browser-created PDF component exists in this website tab (including embedded PDFs). */\n  hasPdf?: boolean;\n'),
    ('src/shared/browser.ts',
     "    case 'viewer-download': case 'viewer-open': case 'viewer-print': case 'viewer-source': case 'viewer-images':",
     "    case 'viewer-download': case 'viewer-open': case 'viewer-print': case 'viewer-source': case 'viewer-images': case 'page-print':"),
    ('src/main/browser-shell.ts',
     "import { viewerChoice } from './viewer-format';\n",
     "import { viewerChoice } from './viewer-format';\nimport { pdfAction, pdfFrame } from './pdf-controls';\n"),
    ('src/main/browser-shell.ts',
     'fresh: isFreshTab(tab), viewer: this.viewerState(tab),',
     'fresh: isFreshTab(tab), viewer: this.viewerState(tab), hasPdf: pdfFrame(tab.contents) !== undefined,'),
    ('src/main/browser-shell.ts',
     "      case 'viewer-download': case 'viewer-open': case 'viewer-print': case 'viewer-source': case 'viewer-images': {",
     '''      case 'page-print': {
        const target = this.tabs.all.find((item) => item.id === command.id);
        if (!target || target.restorePending || isFreshTab(target)) throw new Error('No page is open in this tab');
        await this.printPage(target); break;
      }
      case 'viewer-download': case 'viewer-open': case 'viewer-print': case 'viewer-source': case 'viewer-images': {'''),
    ('src/main/browser-shell.ts',
     "        if (!target || !document) throw new Error('No document is open in this tab');",
     '''        if (!target) throw new Error('No document is open in this tab');
        if (!document) {
          if (!pdfFrame(target.contents) || command.action !== 'viewer-download' && command.action !== 'viewer-print')
            throw new Error('No document is open in this tab');
          await pdfAction(target.contents, command.action === 'viewer-print' ? 'print' : 'download');
          break;
        }'''),
    ('src/main/browser-shell.ts',
     "        if (command.action === 'viewer-print') target.contents.print({ silent: false, printBackground: true });",
     "        if (command.action === 'viewer-print') await this.printPage(target);"),
    ('src/main/browser-shell.ts',
     '  /** What the tab shares: its web address (or a document\'s web source, or a saved tab\'s URL). */',
     '''  /** PDFs print through PDFium's own control, so an embedding HTML page is never printed instead. */
  private async printPage(tab: Tab): Promise<void> {
    if (pdfFrame(tab.contents)) { await pdfAction(tab.contents, 'print'); return; }
    if (this.viewerDocument(tab)?.choice.kind === 'pdf') throw new Error('The PDF is still loading.');
    tab.contents.print({ silent: false, printBackground: true }, (success) => {
      if (!this.tabs.has(tab.id) || this.window.isDestroyed()) return;
      this.messages.set(tab.id, success ? 'Print job sent.' : 'Printing was cancelled or could not complete.');
      this.publish();
    });
  }

  /** What the tab shares: its web address (or a document's web source, or a saved tab's URL). */'''),
    ('src/main/browser-shell.ts',
     "    if (ctrl && input.shift && key === 'n') command = { action: 'new-private-window' };",
     "    if (ctrl && key === 'p' && this.tabs.active) command = { action: 'page-print', id: this.tabs.active.id };\n    else if (ctrl && input.shift && key === 'n') command = { action: 'new-private-window' };"),
    ('src/ui/index.html',
     '<span id="viewer-tools" hidden>',
     '<button id="page-print" type="button" title="Print this page (Ctrl+P)">Print</button><span id="viewer-tools" hidden>'),
    ('src/ui/browser.ts',
     "  element('viewer-tools').hidden = !active?.viewer;\n  for (const id of ['viewer-download', 'viewer-open', 'viewer-print', 'viewer-source', 'viewer-images']) element<HTMLButtonElement>(id).disabled = active?.viewer?.status !== 'ready';",
     """  element('viewer-tools').hidden = !active?.viewer && !active?.hasPdf;
  element('page-print').hidden = !!active?.viewer || !!active?.hasPdf;
  element<HTMLButtonElement>('page-print').disabled = !active || active.fresh || active.deferred;
  element('viewer-open').hidden = !active?.viewer;
  for (const id of ['viewer-download', 'viewer-open', 'viewer-print', 'viewer-source', 'viewer-images'])
    element<HTMLButtonElement>(id).disabled = active?.viewer ? active.viewer.status !== 'ready' : !active?.hasPdf;"""),
    ('src/ui/browser.ts',
     "for (const action of ['viewer-download', 'viewer-open', 'viewer-print', 'viewer-source', 'viewer-images'] as const)",
     "for (const action of ['viewer-download', 'viewer-open', 'viewer-print', 'viewer-source', 'viewer-images', 'page-print'] as const)"),
])
