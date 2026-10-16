/** Fixed operations in Chromium's own PDF component, never in a website frame. */
import type { WebContents, WebFrameMain } from 'electron';
import { isPdfViewerDocument } from './navigation-policy';
import { downloadKind } from './download-path';

export function pdfFrame(contents: WebContents): WebFrameMain | undefined {
  try {
    if (contents.isDestroyed()) return undefined;
    return contents.mainFrame.framesInSubtree.find((frame) => !frame.detached && frame !== contents.mainFrame && isPdfViewerDocument(frame.url));
  } catch { return undefined; }
}

/** The browser-owned component's document URL; never accept a path or arbitrary scheme. */
export async function pdfOriginalUrl(contents: WebContents): Promise<string> {
  const frame = pdfFrame(contents);
  const source: unknown = await frame?.executeJavaScript("document.querySelector('pdf-viewer')?.originalUrl");
  if (typeof source !== 'string' || source.length > 8192 || downloadKind(source) === undefined)
    throw new Error('The PDF download source is not available. Use the document viewer controls.');
  return source;
}

/** The same buttons a user can click in PDFium. No page strings are evaluated. */
export function pdfActionSource(action: 'download' | 'print'): string {
  // Electron hides the Chrome print-preview button. The PDF controller targets
  // this document's plugin, including embeds, rather than its HTML wrapper.
  if (action === 'print') return `(() => {
    const viewer = document.querySelector('pdf-viewer');
    if (viewer?.loadProgress_ !== 100 || typeof viewer.currentController?.print !== 'function') return false;
    viewer.currentController.print(); return true;
  })()`;
  // Bounded original-byte export, installed only in a browser-created website PDF.
  // The old button remains the cached-viewer path, where Save already copies local bytes.
  const originalExport = `if (typeof window.__horizonPdfSaveOriginal === 'function') return window.__horizonPdfSaveOriginal();`;
  const selector = action === 'download'
    ? "toolbar?.shadowRoot?.querySelector('viewer-download-controls')?.shadowRoot?.querySelector('#save')"
    : "toolbar?.shadowRoot?.querySelector('#print')";
  return `(() => {
    ${originalExport}
    const viewer = document.querySelector('pdf-viewer');
    const toolbar = viewer?.shadowRoot?.querySelector('viewer-toolbar');
    const button = ${selector};
    if (!button || button.disabled || button.hidden) return false;
    button.click(); return true;
  })()`;
}

export async function pdfAction(contents: WebContents, action: 'download' | 'print'): Promise<void> {
  const frame = pdfFrame(contents);
  if (!frame || await frame.executeJavaScript(pdfActionSource(action), true) !== true)
    throw new Error('The PDF controls are not ready. Wait for the document to finish loading and try again.');
}
