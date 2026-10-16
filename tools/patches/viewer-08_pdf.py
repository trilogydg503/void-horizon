"""Document viewer part 2 (PDF), fixes BUG-072.

Measured on Electron 44.7.2 (docs/ARCHITECTURE.md): Chromium's out-of-process PDF viewer
runs with `plugins` off, renders a PDF served by a session protocol handler, and its own
Save re-requests the document URL. So:

- top-level PDF responses are marked `attachment` in the pipeline's existing (single)
  onHeadersReceived listener, take the download path and open in the fetch-once viewer;
- `horizon-viewer:` serves the cached PDF to the built-in viewer;
- its internal `chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai` frames are allowed only
  inside a viewer tab whose document is a PDF;
- the viewer's own Save of a viewer document becomes the trusted cached-copy save.
"""
import sys
from patchlib import ROOT, apply

if 'export function pdfAsDownload(' in (ROOT / 'src/main/viewer-format.ts').read_text(encoding='utf-8') \
        and 'callback(pdfAsDownload(details, response))' in (ROOT / 'src/main/shield/pipeline.ts').read_text(encoding='utf-8') \
        and 'allowPdfViewer?.(tab) === true' in (ROOT / 'src/main/tabs.ts').read_text(encoding='utf-8'):
    print('viewer PDF part (BUG-072): 0 changes, present (ViewerKind extended by viewer-09_markdown_docx.py)')
    sys.exit(0)

PDF_HEADERS =r'''
interface HeaderDetails { readonly url: string; readonly resourceType: string; readonly statusCode: number; readonly responseHeaders?: Record<string, string[]> }
interface HeaderResponse { cancel?: boolean; responseHeaders?: Record<string, string | string[]> }

/**
 * Top-level web PDF responses take the download path, so they open in the fetch-once viewer
 * and the linking page keeps its tab. Frames, errors, attachments and other types are unchanged.
 */
export function pdfAsDownload(details: HeaderDetails, response: HeaderResponse): HeaderResponse {
  if (response.cancel || details.resourceType !== 'mainFrame' || details.statusCode < 200 || details.statusCode > 299 || !/^https?:/i.test(details.url)) return response;
  const headers: Record<string, string | string[]> = response.responseHeaders ?? details.responseHeaders ?? {};
  const values = (name: string): string[] => Object.entries(headers)
    .filter(([key]) => key.toLowerCase() === name).flatMap(([, value]) => Array.isArray(value) ? value : [value]);
  const type = values('content-type')[0]?.split(';')[0]?.trim().toLowerCase();
  if (type !== 'application/pdf' && type !== 'application/x-pdf') return response;
  const disposition = values('content-disposition')[0]?.trim() ?? '';
  if (/^attachment\b/i.test(disposition)) return response;
  const parameters = disposition.replace(/^inline\b/i, '').trim();
  const next: Record<string, string | string[]> = Object.fromEntries(Object.entries(headers).filter(([key]) => key.toLowerCase() !== 'content-disposition'));
  next['Content-Disposition'] = [parameters.startsWith(';') ? `attachment${parameters}` : 'attachment'];
  return { ...response, responseHeaders: next };
}
'''

PDF_RESPONSE = '''
  /** Chromium's built-in viewer renders this response; the bytes are the cached file, never the network. */
  private async pdf(document: ViewerDocument): Promise<Response> {
    try {
      const bytes = await fs.promises.readFile(document.file);
      return new Response(bytes, { headers: {
        'Content-Type': 'application/pdf', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
      } });
    } catch {
      return new Response(renderStatus(document.name, 'Document could not be read', 'The local copy is unavailable.'), { headers: {
        'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': VIEWER_CSP, 'Cache-Control': 'no-store',
      } });
    }
  }

  private async render(document: ViewerDocument): Promise<string> {
'''

SHELL_SAVE = '''  /** A download of a viewer document (the built-in PDF viewer's own Save): save the cached copy instead. */
  private viewerSave(item: DownloadItem, contents: WebContents): boolean {
    const token = viewerToken(item.getURL());
    if (token === undefined) return false;
    const tab = this.tabs.all.find((candidate) => candidate.contents === contents);
    const document = tab ? this.viewerDocument(tab) : undefined;
    if (tab && document?.token === token && document.status === 'ready')
      void this.saveViewerCopy(tab, document, false).then(() => this.publish(), () => this.publish());
    return true;
  }

  /** The document shown in `tab`: its own viewer URL, or the blank page before that first commit. */
'''

UNIT_PDF = r'''
test('top-level PDF responses become downloads; frames, errors and attachments are unchanged', () => {
  const pdf = { url: 'https://example.com/a.pdf', resourceType: 'mainFrame', statusCode: 200, responseHeaders: { 'Content-Type': ['application/pdf'] } };
  assert.deepEqual(pdfAsDownload(pdf, {}).responseHeaders, { 'Content-Type': ['application/pdf'], 'Content-Disposition': ['attachment'] });
  const named = { ...pdf, responseHeaders: { 'content-type': ['application/pdf; qs=1'], 'content-disposition': ['inline; filename="x.pdf"'] } };
  assert.deepEqual(pdfAsDownload(named, {}).responseHeaders, { 'content-type': ['application/pdf; qs=1'], 'Content-Disposition': ['attachment; filename="x.pdf"'] });
  // Headers already rewritten by the engine (e.g. $csp) are the ones extended.
  const engine = { responseHeaders: { 'Content-Type': 'application/pdf', 'Content-Security-Policy': ['script-src none'] } };
  assert.deepEqual(pdfAsDownload(pdf, engine).responseHeaders, { 'Content-Type': 'application/pdf', 'Content-Security-Policy': ['script-src none'], 'Content-Disposition': ['attachment'] });
  for (const unchanged of [
    { ...pdf, resourceType: 'subFrame' }, { ...pdf, statusCode: 404 }, { ...pdf, statusCode: 302 },
    { ...pdf, url: 'horizon-viewer://document/x' }, { ...pdf, responseHeaders: { 'Content-Type': ['text/html'] } },
    { ...pdf, responseHeaders: { 'Content-Type': ['application/pdf'], 'Content-Disposition': ['Attachment; filename=a.pdf'] } },
  ]) assert.deepEqual(pdfAsDownload(unchanged, {}), {}, JSON.stringify(unchanged));
  assert.deepEqual(pdfAsDownload(pdf, { cancel: true }), { cancel: true });
});
'''

apply('viewer PDF part (BUG-072)', [
    ('src/main/viewer-format.ts',
     "export type ViewerKind = 'text' | 'unsupported';\n",
     "export type ViewerKind = 'text' | 'pdf' | 'unsupported';\n"),
    ('src/main/viewer-format.ts',
     "  const text = extension ? TEXT_EXTENSIONS.get(extension) : TEXT_TYPES.get(type);\n",
     "  if (extension ? extension === '.pdf' : type === 'application/pdf' || type === 'application/x-pdf') return { kind: 'pdf', format: 'PDF' };\n"
     "  const text = extension ? TEXT_EXTENSIONS.get(extension) : TEXT_TYPES.get(type);\n"),
    ('src/main/viewer-format.ts',
     "export function escapeHtml(text: string): string {\n",
     PDF_HEADERS.lstrip('\n') + "\nexport function escapeHtml(text: string): string {\n"),
    ('src/main/document-viewer.ts',
     "    else html = await this.render(document);\n",
     "    else if (document.choice.kind === 'pdf') return this.pdf(document);\n"
     "    else html = await this.render(document);\n"),
    ('src/main/document-viewer.ts',
     "\n  private async render(document: ViewerDocument): Promise<string> {\n", PDF_RESPONSE),
    ('src/main/navigation-policy.ts',
     "/** Window-open targets that may become a new tab. */\n",
     "/** Chromium's built-in PDF viewer (component extension; ID measured on Electron 44.7.2). */\n"
     "export const PDF_VIEWER_HOST = 'mhjfbmdgcfjbbpaeojofohoefgiehjai';\n"
     "\n"
     "/** Frames of the built-in PDF viewer. TabManager allows them only inside a document-viewer PDF tab. */\n"
     "export function isPdfViewerFrame(raw: string): boolean {\n"
     "  try { const url = new URL(raw); return url.protocol === 'chrome-extension:' && url.host === PDF_VIEWER_HOST; } catch { return false; }\n"
     "}\n"
     "\n"
     "/** Window-open targets that may become a new tab. */\n"),
    ('src/main/tabs.ts',
     "  isAllowedTopLevelNavigation,\n  isWebUrl,\n} from './navigation-policy';\n",
     "  isAllowedTopLevelNavigation,\n  isPdfViewerFrame,\n  isWebUrl,\n} from './navigation-policy';\n"),
    ('src/main/tabs.ts',
     "    onNavigationError?: (tab: Tab, error: unknown) => void;\n",
     "    onNavigationError?: (tab: Tab, error: unknown) => void;\n"
     "    /** True only while `tab` shows a document-viewer PDF: its built-in viewer frames may load. */\n"
     "    allowPdfViewer?: (tab: Tab) => boolean;\n"),
    ('src/main/tabs.ts',
     "      const allowed = event.isMainFrame\n"
     "        ? isAllowedTopLevelNavigation(event.url)\n"
     "        : isAllowedSubframeNavigation(event.url);\n",
     "      const allowed = event.isMainFrame\n"
     "        ? isAllowedTopLevelNavigation(event.url)\n"
     "        : isAllowedSubframeNavigation(event.url) || (isPdfViewerFrame(event.url) && this.options.allowPdfViewer?.(tab) === true);\n"),
    ('src/main/shield/pipeline.ts',
     "import { requestTopUrl, type TopDetails } from './source-context';\n",
     "import { requestTopUrl, type TopDetails } from './source-context';\n"
     "import { pdfAsDownload } from '../viewer-format';\n"),
    ('src/main/shield/pipeline.ts',
     "      // A site exception also skips `$csp` injection for that site's documents.\n"
     "      if (pipeline.exceptedSite(details) !== undefined) callback({});\n"
     "      else pipeline.shield.onHeadersReceived(details, callback);\n",
     "      // Top-level PDFs take the download path into the fetch-once viewer (same single listener).\n"
     "      const respond = (response: Electron.HeadersReceivedResponse): void => callback(pdfAsDownload(details, response));\n"
     "      // A site exception also skips `$csp` injection for that site's documents.\n"
     "      if (pipeline.exceptedSite(details) !== undefined) respond({});\n"
     "      else pipeline.shield.onHeadersReceived(details, respond);\n"),
    ('src/main/downloads.ts',
     "  viewer?: (item: DownloadItem, contents: WebContents) => boolean;\n",
     "  viewer?: (item: DownloadItem, contents: WebContents) => boolean;\n"
     "  /** A download of a viewer document (the built-in PDF viewer's own Save); never a transfer. */\n"
     "  viewerSave?: (item: DownloadItem, contents: WebContents) => boolean;\n"),
    ('src/main/downloads.ts',
     "      const [ownerId, handlers] = owner;\n",
     "      const [ownerId, handlers] = owner;\n"
     "      if (handlers.viewerSave?.(item, contents)) { event.preventDefault(); return; }\n"),
    ('src/main/browser-shell.ts',
     "      onNavigationError: (tab, error) => this.navigationError(tab.id, error) });\n",
     "      onNavigationError: (tab, error) => this.navigationError(tab.id, error),\n"
     "      allowPdfViewer: (tab) => this.viewerDocument(tab)?.choice.kind === 'pdf' && viewerToken(tab.contents.getURL()) !== undefined });\n"),
    ('src/main/browser-shell.ts',
     "      viewer: (item, contents) => this.openViewer(item, contents) });\n",
     "      viewer: (item, contents) => this.openViewer(item, contents), viewerSave: (item, contents) => this.viewerSave(item, contents) });\n"),
    ('src/main/browser-shell.ts',
     "  /** The document shown in `tab`: its own viewer URL, or the blank page before that first commit. */\n",
     SHELL_SAVE),
    ('test/unit/viewer-format.test.ts',
     "  // Formats with later sub-slices keep the normal download path for now.\n"
     "  for (const name of ['paper.pdf', 'letter.docx', 'notes.md']) assert.equal(viewerChoice(name, '', 10), undefined, name);\n",
     "  assert.deepEqual(viewerChoice('paper.PDF', 'application/octet-stream', 10), { kind: 'pdf', format: 'PDF' });\n"
     "  assert.deepEqual(viewerChoice('download', 'application/pdf', 10), { kind: 'pdf', format: 'PDF' });\n"
     "  assert.equal(viewerChoice('setup.exe', 'application/pdf', 10), undefined);\n"
     "  // Formats with later sub-slices keep the normal download path for now.\n"
     "  for (const name of ['letter.docx', 'notes.md']) assert.equal(viewerChoice(name, '', 10), undefined, name);\n"),
    ('test/unit/viewer-format.test.ts',
     "  decodeText, escapeHtml, JSON_PRETTY_BYTES,",
     "  decodeText, escapeHtml, JSON_PRETTY_BYTES, pdfAsDownload,"),
    ('test/unit/viewer-format.test.ts',
     "\ntest('copyDownload copies without moving,",
     UNIT_PDF + "\ntest('copyDownload copies without moving,"),
    ('test/unit/navigation-policy.test.ts',
     "  isWebUrl,\n} from '../../src/main/navigation-policy';\n",
     "  isPdfViewerFrame,\n  isWebUrl,\n} from '../../src/main/navigation-policy';\n"
     "\n"
     "test('only the built-in PDF viewer extension is recognised as a PDF viewer frame', () => {\n"
     "  assert.equal(isPdfViewerFrame('chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/index.html'), true);\n"
     "  for (const url of ['chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/index.html', 'https://mhjfbmdgcfjbbpaeojofohoefgiehjai/',\n"
     "    'chrome://pdf-viewer/', 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai.evil/', 'not a url'])\n"
     "    assert.equal(isPdfViewerFrame(url), false, url);\n"
     "  // The general subframe policy itself still refuses every extension frame.\n"
     "  assert.equal(isAllowedSubframeNavigation('chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/index.html'), false);\n"
     "});\n"),
])
