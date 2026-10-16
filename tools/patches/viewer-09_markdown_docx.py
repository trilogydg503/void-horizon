"""Document viewer parts 3-4: Markdown and DOCX.

- Routing: .md/.markdown (text/markdown) and .docx (WordprocessingML) open in the viewer.
- Conversion (markdown-it with raw HTML off and web-only links; mammoth with external file
  access off) runs in a worker thread with heap and time limits after a ZIP directory check.
- DOMPurify cleans the output in the isolated sanitizer renderer (document-sanitizer.ts).
- The page gets a per-document CSP: embedded data: images only; remote https images only
  after the trusted toolbar's Load images (requests still pass Shield in the tab's session).
- Markdown has View source / View rendered. Larger Markdown falls back to the text view.
"""
from patchlib import apply

RICH_FORMAT = r'''
/** Markdown above this size is shown as text; DOCX above its cap gets "Can't preview". */
export const MARKDOWN_MAX_BYTES = 2 * 1024 * 1024;
export const DOCX_MAX_BYTES = 25 * 1024 * 1024;

const RICH_STYLE = [
  STYLE,
  'article { max-width: 860px; margin: 0 auto; padding: 24px 28px 64px; line-height: 1.6; overflow-wrap: anywhere; }',
  'article img { max-width: 100%; height: auto; } a { color: LinkText; }',
  'article pre, article code { font-family: Consolas, "Cascadia Mono", monospace; font-size: 13px; }',
  'article pre { padding: 12px; border: 1px solid GrayText; overflow-x: auto; white-space: pre; }',
  'article table { border-collapse: collapse; } article th, article td { border: 1px solid GrayText; padding: 4px 8px; }',
  'article blockquote { margin-left: 0; padding-left: 16px; border-left: 3px solid GrayText; }',
].join('\n');

/** `embedded`: data: images inside the document only. `web`: also web images, after Load images. */
export type ViewerImages = 'embedded' | 'web';

export function richCsp(images: ViewerImages): string {
  return [
    "default-src 'none'", `style-src 'sha256-${createHash('sha256').update(RICH_STYLE).digest('base64')}'`,
    `img-src ${images === 'web' ? 'data: https: http:' : 'data:'}`, "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
  ].join('; ');
}

/** Wrap DOMPurify output (the caller sanitizes) in a reading layout with its CSP. */
export function renderRich(sanitized: string, name: string, images: ViewerImages): { html: string; csp: string } {
  const csp = richCsp(images);
  return { csp, html: `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${escapeHtml(csp)}">`
    + `<meta name="referrer" content="no-referrer"><title>${escapeHtml(name)}</title><style>${RICH_STYLE}</style></head><body><article>${sanitized}</article></body></html>` };
}
'''

CONVERT = r'''
/** Markdown/DOCX conversion in a worker: bounded heap and time; the worker never sees the network. */
function convertDocument(kind: 'markdown' | 'docx', file: string, base: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(path.join(__dirname, 'document-convert-worker.js'), {
      workerData: { kind, file, base }, resourceLimits: { maxOldGenerationSizeMb: 256, maxYoungGenerationSizeMb: 32 },
    });
    let settled = false;
    const finish = (error?: Error, html?: string): void => {
      if (settled) return;
      settled = true; clearTimeout(timer); void worker.terminate();
      if (error || html === undefined) reject(error ?? new Error('The document could not be converted.')); else resolve(html);
    };
    const timer = setTimeout(() => finish(new Error('The document took too long to convert.')), CONVERT_DEADLINE_MS);
    worker.once('message', (message: { ok: boolean; html?: unknown; detail?: unknown }) => {
      if (message.ok && typeof message.html === 'string') finish(undefined, message.html);
      else finish(new Error(typeof message.detail === 'string' ? message.detail : 'The document could not be converted.'));
    });
    worker.once('error', () => finish(new Error('The document could not be converted safely (memory or format limit).')));
    worker.once('exit', () => finish(new Error('The converter stopped before finishing.')));
  });
}

function removeQuietly(file: string): void {'''

RICH_METHOD = '''  /** Markdown/DOCX: converted once in a worker, cleaned by DOMPurify, kept in memory for reloads. */
  private async rich(document: ViewerDocument): Promise<{ html: string; csp: string }> {
    if (document.sourceView || document.choice.kind === 'markdown' && document.received > MARKDOWN_MAX_BYTES)
      return { html: await this.render(document), csp: VIEWER_CSP };
    document.prepared ??= convertDocument(document.choice.kind === 'docx' ? 'docx' : 'markdown', document.file, document.sourceUrl).then(sanitizeHtml);
    try {
      const prepared = await document.prepared;
      document.remoteImages = prepared.remoteImages;
      return renderRich(prepared.html, document.name, document.imagesAllowed ? 'web' : 'embedded');
    } catch (error: unknown) {
      return { csp: VIEWER_CSP, html: renderStatus(document.name, "Can't preview this document",
        `${error instanceof Error ? error.message : 'It could not be converted.'} Use Download in the toolbar to save a copy.`) };
    }
  }

  private async render(document: ViewerDocument): Promise<string> {
'''

VIEWER_COMMANDS = '''        if (document.status !== 'ready') throw new Error('The document has not been received yet');
        if (command.action === 'viewer-source') {
          if (document.choice.kind !== 'markdown') throw new Error('Only Markdown has a source view');
          document.sourceView = !document.sourceView; target.contents.reload(); break;
        }
        if (command.action === 'viewer-images') {
          if (document.remoteImages === 0 || document.imagesAllowed) throw new Error('This document has no blocked images');
          // One explicit choice per document; requests still pass Shield in this tab's session.
          document.imagesAllowed = true; target.contents.reload(); break;
        }
'''

apply('viewer Markdown and DOCX parts', [
    ('test/unit/viewer-format.test.ts',
     "  // Formats with later sub-slices keep the normal download path for now.\n"
     "  for (const name of ['letter.docx', 'notes.md']) assert.equal(viewerChoice(name, '', 10), undefined, name);\n",
     "  // DOCX and Markdown routing: test/unit/document-convert.test.ts.\n"),
    ('src/main/viewer-format.ts',
     "export type ViewerKind = 'text' | 'pdf' | 'unsupported';\n",
     "export type ViewerKind = 'text' | 'pdf' | 'markdown' | 'docx' | 'unsupported';\n"),
    ('src/main/viewer-format.ts',
     "  const text = extension ? TEXT_EXTENSIONS.get(extension) : TEXT_TYPES.get(type);\n",
     "  if (extension ? extension === '.md' || extension === '.markdown' : type === 'text/markdown' || type === 'text/x-markdown') return { kind: 'markdown', format: 'Markdown' };\n"
     "  if (extension ? extension === '.docx' : type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return { kind: 'docx', format: 'Word document' };\n"
     "  const text = extension ? TEXT_EXTENSIONS.get(extension) : TEXT_TYPES.get(type);\n"),
    ('src/main/viewer-format.ts',
     "\nexport function renderUnsupported(name: string, format: string, size: number): string {\n",
     RICH_FORMAT + "\nexport function renderUnsupported(name: string, format: string, size: number): string {\n"),
    ('src/main/document-viewer.ts',
     "import { app, type DownloadItem, type Session } from 'electron';\n"
     "import { renderStatus, renderText, renderUnsupported, TEXT_DISPLAY_BYTES, VIEWER_CSP, formatBytes, type ViewerChoice } from './viewer-format';\n",
     "import { Worker } from 'node:worker_threads';\n"
     "import { app, type DownloadItem, type Session } from 'electron';\n"
     "import { sanitizeHtml } from './document-sanitizer';\n"
     "import {\n"
     "  MARKDOWN_MAX_BYTES, renderRich, renderStatus, renderText, renderUnsupported, TEXT_DISPLAY_BYTES, VIEWER_CSP, formatBytes, type ViewerChoice,\n"
     "} from './viewer-format';\n"),
    ('src/main/document-viewer.ts',
     "export const MAX_VIEWER_DOCUMENTS = 16;\n",
     "export const MAX_VIEWER_DOCUMENTS = 16;\n"
     "const CONVERT_DEADLINE_MS = 20000;\n"),
    ('src/main/document-viewer.ts',
     "  /** Resolves when the transfer completes, fails or the document is removed. */\n  readonly settled: Promise<void>;\n}\n",
     "  /** Resolves when the transfer completes, fails or the document is removed. */\n"
     "  readonly settled: Promise<void>;\n"
     "  /** Markdown: show the source text instead of the rendered page. */\n"
     "  sourceView: boolean;\n"
     "  /** The owner chose Load images for this document. */\n"
     "  imagesAllowed: boolean;\n"
     "  /** Remote images the sanitized page references (known after the first render). */\n"
     "  remoteImages: number;\n"
     "  /** Converted and sanitized once; reloads and toggles reuse it. */\n"
     "  prepared?: Promise<{ html: string; remoteImages: number }>;\n"
     "}\n"),
    ('src/main/document-viewer.ts',
     "status: 'receiving', received: 0, total: item.getTotalBytes(), item, settled };",
     "status: 'receiving', received: 0, total: item.getTotalBytes(), item, settled,\n"
     "      sourceView: false, imagesAllowed: false, remoteImages: 0 };"),
    ('src/main/document-viewer.ts',
     "    let html: string;\n    if (!document || this.documents.get(document.token) !== document)",
     "    let html: string;\n    let csp = VIEWER_CSP;\n    if (!document || this.documents.get(document.token) !== document)"),
    ('src/main/document-viewer.ts',
     "    else if (document.choice.kind === 'pdf') return this.pdf(document);\n    else html = await this.render(document);\n",
     "    else if (document.choice.kind === 'pdf') return this.pdf(document);\n"
     "    else if (document.choice.kind === 'markdown' || document.choice.kind === 'docx') ({ html, csp } = await this.rich(document));\n"
     "    else html = await this.render(document);\n"),
    ('src/main/document-viewer.ts',
     "      'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': VIEWER_CSP,\n      'X-Content-Type-Options': 'nosniff',",
     "      'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': csp,\n      'X-Content-Type-Options': 'nosniff',"),
    ('src/main/document-viewer.ts',
     "  private async render(document: ViewerDocument): Promise<string> {\n", RICH_METHOD),
    ('src/main/document-viewer.ts', "\nfunction removeQuietly(file: string): void {", CONVERT),
    ('src/main/main.ts',
     "import { clearViewerCache } from './document-viewer';\n",
     "import { clearViewerCache } from './document-viewer';\n"
     "import { disposeSanitizer } from './document-sanitizer';\n"),
    ('src/main/main.ts',
     "  app.once('will-quit', clearViewer);\n",
     "  app.once('will-quit', () => { clearViewer(); disposeSanitizer(); });\n"),
    ('src/shared/browser.ts',
     "'viewer-download' | 'viewer-open' | 'viewer-print'; id: number }",
     "'viewer-download' | 'viewer-open' | 'viewer-print' | 'viewer-source' | 'viewer-images'; id: number }"),
    ('src/shared/browser.ts',
     "    case 'viewer-download': case 'viewer-open': case 'viewer-print':\n",
     "    case 'viewer-download': case 'viewer-open': case 'viewer-print': case 'viewer-source': case 'viewer-images':\n"),
    ('src/shared/browser.ts',
     "  status: 'receiving' | 'ready' | 'failed'; received: number; total: number;\n}\n",
     "  status: 'receiving' | 'ready' | 'failed'; received: number; total: number;\n"
     "  /** Markdown only: whether the source text is shown; null for other formats. */\n"
     "  sourceView: boolean | null;\n"
     "  /** Remote images held back until Load images, and whether they were loaded. */\n"
     "  remoteImages: number; imagesLoaded: boolean;\n"
     "}\n"),
    ('src/main/browser-shell.ts',
     "      source: document.source, status: document.status, received: document.received, total: document.total,\n",
     "      source: document.source, status: document.status, received: document.received, total: document.total,\n"
     "      sourceView: document.choice.kind === 'markdown' ? document.sourceView : null,\n"
     "      remoteImages: document.remoteImages, imagesLoaded: document.imagesAllowed,\n"),
    ('src/main/browser-shell.ts',
     "      case 'viewer-download': case 'viewer-open': case 'viewer-print': {\n",
     "      case 'viewer-download': case 'viewer-open': case 'viewer-print': case 'viewer-source': case 'viewer-images': {\n"),
    ('src/main/browser-shell.ts',
     "        if (document.status !== 'ready') throw new Error('The document has not been received yet');\n",
     VIEWER_COMMANDS),
    ('src/ui/index.html',
     '<span id="viewer-tools" hidden>',
     '<span id="viewer-tools" hidden>'
     '<button id="viewer-source" type="button" hidden title="Switch between the rendered document and its Markdown source">View source</button>'
     '<button id="viewer-images" type="button" hidden title="Load this document\'s web images (Horizon Shield still applies)">Load images</button>'),
    ('src/ui/browser.ts',
     "  for (const id of ['viewer-download', 'viewer-open', 'viewer-print']) element<HTMLButtonElement>(id).disabled = active?.viewer?.status !== 'ready';\n",
     "  for (const id of ['viewer-download', 'viewer-open', 'viewer-print', 'viewer-source', 'viewer-images']) element<HTMLButtonElement>(id).disabled = active?.viewer?.status !== 'ready';\n"
     "  const viewer = active?.viewer;\n"
     "  element('viewer-source').hidden = viewer?.sourceView === null || viewer === undefined;\n"
     "  element('viewer-source').textContent = viewer?.sourceView ? 'View rendered' : 'View source';\n"
     "  element('viewer-images').hidden = !viewer || viewer.remoteImages === 0 || viewer.imagesLoaded;\n"
     "  element('viewer-images').textContent = `Load images (${viewer?.remoteImages ?? 0})`;\n"),
    ('src/ui/browser.ts',
     "for (const action of ['viewer-download', 'viewer-open', 'viewer-print'] as const) element(action)",
     "for (const action of ['viewer-download', 'viewer-open', 'viewer-print', 'viewer-source', 'viewer-images'] as const) element(action)"),
])
