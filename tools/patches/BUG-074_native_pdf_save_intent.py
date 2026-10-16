"""Keep an explicit native PDF save from reopening in the document viewer.

The expected URL comes from the browser-created PDF component, expires in five
seconds, belongs to one webContents, and is consumed only by that PDF download.
"""
import sys
from patchlib import ROOT, apply

if 'ensurePdfExport' in (ROOT / 'src/main/browser-shell.ts').read_text(encoding='utf-8'):
    print('native PDF explicit save intent: 0 changes, superseded by BUG-076 original-byte export')
    sys.exit(0)

apply('native PDF explicit save intent', [
    ('src/main/pdf-controls.ts',
     "import { isPdfViewerDocument } from './navigation-policy';",
     "import { isPdfViewerDocument } from './navigation-policy';\nimport { downloadKind } from './download-path';"),
    ('src/main/pdf-controls.ts',
     '/** The same buttons a user can click in PDFium. No page strings are evaluated. */',
     '''/** The browser-owned component's document URL; never accept a path or arbitrary scheme. */
export async function pdfOriginalUrl(contents: WebContents): Promise<string> {
  const frame = pdfFrame(contents);
  const source: unknown = await frame?.executeJavaScript("document.querySelector('pdf-viewer')?.originalUrl");
  if (typeof source !== 'string' || source.length > 8192 || downloadKind(source) === undefined)
    throw new Error('The PDF download source is not available. Use the document viewer controls.');
  return source;
}

/** The same buttons a user can click in PDFium. No page strings are evaluated. */'''),
    ('src/main/browser-shell.ts',
     "import { pdfAction, pdfFrame } from './pdf-controls';",
     "import { pdfAction, pdfFrame, pdfOriginalUrl } from './pdf-controls';"),
    ('src/main/browser-shell.ts',
     '  private viewerSaving = false;\n',
     '  private viewerSaving = false;\n  private readonly nativePdfSaves = new WeakMap<WebContents, { url: string; until: number }>();\n'),
    ('src/main/browser-shell.ts',
     "          await pdfAction(target.contents, command.action === 'viewer-print' ? 'print' : 'download');\n          break;",
     """          if (command.action === 'viewer-download') {
            const url = await pdfOriginalUrl(target.contents);
            this.nativePdfSaves.set(target.contents, { url, until: Date.now() + 5000 });
          }
          try { await pdfAction(target.contents, command.action === 'viewer-print' ? 'print' : 'download'); }
          catch (error: unknown) { this.nativePdfSaves.delete(target.contents); throw error; }
          break;"""),
    ('src/main/browser-shell.ts',
     '    const url = item.getURL();\n    if (!choice',
     """    const url = item.getURL();
    const save = this.nativePdfSaves.get(contents);
    if (save && save.until < Date.now()) this.nativePdfSaves.delete(contents);
    else if (save && save.url === url && choice?.kind === 'pdf') {
      this.nativePdfSaves.delete(contents); return false; // Explicit Save follows the normal download/Ask path.
    }
    if (!choice"""),
    ('test/unit/pdf-controls.test.ts',
     "import { pdfAction, pdfActionSource, pdfFrame } from '../../src/main/pdf-controls';",
     "import { pdfAction, pdfActionSource, pdfFrame, pdfOriginalUrl } from '../../src/main/pdf-controls';"),
    ('test/unit/pdf-controls.test.ts',
     "test('a page cannot impersonate the component from a PDF-looking main-frame URL', () => {",
     """test('native PDF save source is read only from the component and refuses local files, arbitrary schemes and oversized strings', async () => {
  let source: unknown = 'blob:https://billing.example/id';
  const frame = { url: viewer, detached: false, executeJavaScript: () => Promise.resolve(source) };
  const contents = { isDestroyed: () => false, mainFrame: { framesInSubtree: [frame] } } as unknown as WebContents;
  assert.equal(await pdfOriginalUrl(contents), source);
  source = 'https://billing.example/statement.pdf';
  assert.equal(await pdfOriginalUrl(contents), source);
  for (source of ['file:///C:/private.pdf', 'horizon-viewer://document/x', 'javascript:alert(1)', 'x'.repeat(8193), undefined])
    await assert.rejects(pdfOriginalUrl(contents), /source is not available/);
});

test('a page cannot impersonate the component from a PDF-looking main-frame URL', () => {"""),
    ('test/pdf-popups/run.ts',
     '      await command({ action: \'viewer-download\', id: popup.id });',
     "      popup.lastUserActivation = Date.now(); // Recent PDF interaction must not turn an explicit save into another view.\n      await command({ action: 'viewer-download', id: popup.id });"),
])
