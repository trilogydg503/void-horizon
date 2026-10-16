/** Fixed browser-component behavior: export ORIGINAL bytes, never request its URL again. */
import type { WebContents, WebFrameMain } from 'electron';
import { downloadSource, pageSource, downloadKind } from './download-path';
import { PDF_VIEWER_HOST } from './navigation-policy';
import { pdfFrame, pdfOriginalUrl } from './pdf-controls';

const installed = new WeakMap<WebFrameMain, Promise<void>>();
const sources = new WeakMap<WebFrameMain, string>();

/** A capability URL Chromium creates inside its isolated PDF component, never a website blob. */
export function isPdfExportUrl(raw: string): boolean {
  return new RegExp(`^blob:chrome-extension://${PDF_VIEWER_HOST}/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$`, 'i').test(raw);
}

/** Only an installed live component in these exact owned contents can supply an export. */
export function pdfExportSource(contents: WebContents, raw: string): string | undefined {
  if (!isPdfExportUrl(raw)) return undefined;
  const frame = pdfFrame(contents);
  return frame ? sources.get(frame) : undefined;
}

/** No Node, app IPC, file path, downloaded script or website string is evaluated here. */
export const PDF_EXPORT_SOURCE = String.raw`(() => {
  const viewer = document.querySelector('pdf-viewer');
  const controller = viewer?.currentController;
  if (!viewer || typeof viewer.save_ !== 'function' || typeof controller?.getSaveDataBlock !== 'function'
    || typeof controller.releaseSaveInBlockBuffers !== 'function') return false;
  if (typeof window.__horizonPdfSaveOriginal === 'function') return true;
  const originalSave = viewer.save_.bind(viewer);
  const maximum = 100 * 1024 * 1024, blockLimit = 16 * 1000 * 1000;
  let busy = false, active = true, timedOut = false, currentUrl, revokeTimer;
  const notice = document.createElement('div');
  notice.setAttribute('role', 'status');
  notice.style.cssText = 'position:fixed;bottom:16px;left:16px;right:16px;padding:12px;background:#102126;color:#e4f3f5;z-index:2147483647;display:none';
  document.body.append(notice);
  const show = text => { notice.textContent = text; notice.style.display = 'block'; };
  const revoke = () => { clearTimeout(revokeTimer); if (currentUrl) URL.revokeObjectURL(currentUrl); currentUrl = undefined; };
  window.addEventListener('pagehide', () => { active = false; revoke(); }, { once: true });
  const save = async () => {
    if (!active || timedOut) throw new Error('Reopen the PDF before trying to save it again.');
    if (busy) throw new Error('A PDF save is already being prepared.');
    if (viewer.loadProgress_ !== 100) throw new Error('Wait for the PDF to finish loading.');
    busy = true; show('Preparing the original PDF for Downloads…');
    const deadline = Date.now() + 30000;
    const bounded = async work => {
      let timer;
      try { return await Promise.race([work, new Promise((_, reject) => {
        timer = setTimeout(() => { timedOut = true; reject(new Error('PDF export timed out. Reload the document before trying again.')); }, Math.max(1, Math.min(5000, deadline - Date.now())));
      })]); } finally { clearTimeout(timer); }
    };
    try {
      const parts = []; let offset = 0, total = 0;
      do {
        if (Date.now() >= deadline) throw new Error('PDF export timed out.');
        // The first call MUST use zero: Chromium CHECKs requested size against the unknown total.
        const size = offset === 0 ? 0 : Math.min(4 * 1024 * 1024, total - offset);
        const result = await bounded(controller.getSaveDataBlock('ORIGINAL', offset, size));
        if (!active || !viewer.isConnected) throw new Error('The PDF was closed or changed before saving.');
        const bytes = result?.dataToSave;
        if (!(bytes instanceof ArrayBuffer) || !Number.isSafeInteger(result.totalFileSize)
          || result.totalFileSize <= 0 || result.totalFileSize > maximum)
          throw new Error('This PDF cannot be exported within the 100 MiB save limit.');
        if (offset === 0) {
          total = result.totalFileSize;
          const header = new Uint8Array(bytes, 0, Math.min(5, bytes.byteLength));
          if (String.fromCharCode(...header) !== '%PDF-') throw new Error('The component did not return a PDF.');
        }
        if (result.totalFileSize !== total || bytes.byteLength <= 0 || bytes.byteLength > (size || blockLimit)
          || bytes.byteLength > total - offset) throw new Error('The PDF export was incomplete or changed size.');
        parts.push(bytes); offset += bytes.byteLength;
      } while (offset < total);
      // A single retained capability per component; Chromium holds its own transfer reference.
      revoke();
      currentUrl = URL.createObjectURL(new Blob(parts, { type: 'application/pdf' }));
      const link = document.createElement('a'); link.href = currentUrl;
      const name = typeof viewer.fileName_ === 'string' && viewer.fileName_.length <= 512 ? viewer.fileName_ : 'document.pdf';
      link.download = name.toLowerCase().endsWith('.pdf') ? name : name + '.pdf';
      document.body.append(link); link.click(); link.remove();
      revokeTimer = setTimeout(revoke, 30000);
      show('PDF sent to Downloads. Check the download status or Save As dialog.');
      return true;
    } catch (error) {
      show(error instanceof Error ? error.message : 'The original PDF could not be saved.');
      throw error;
    } finally { controller.releaseSaveInBlockBuffers(); busy = false; }
  };
  window.__horizonPdfSaveOriginal = save;
  // The component toolbar and browser Save events both dispatch through this method.
  viewer.save_ = request => request === 'ORIGINAL' ? save().catch(() => undefined) : originalSave(request);
  return true;
})()`;

export async function ensurePdfExport(contents: WebContents): Promise<void> {
  const frame = pdfFrame(contents);
  if (!frame) throw new Error('The PDF is still loading.');
  const pending = installed.get(frame);
  if (pending) return pending;
  let expired = false;
  let timer: NodeJS.Timeout | undefined;
  const initialize = (async () => {
    const original = await pdfOriginalUrl(contents);
    const source = downloadKind(original) === 'page' ? pageSource(original) : downloadSource(original);
    if (frame.detached || pdfFrame(contents) !== frame) throw new Error('The PDF changed before saving.');
    if (await frame.executeJavaScript(PDF_EXPORT_SOURCE) !== true) throw new Error('Original PDF export is unavailable in this runtime.');
    if (!expired && !frame.detached && pdfFrame(contents) === frame) sources.set(frame, source);
  })();
  const work = Promise.race([initialize, new Promise<void>((_resolve, reject) => {
    timer = setTimeout(() => { expired = true; reject(new Error('PDF initialization timed out. Reopen the document before saving.')); }, 5000);
  })]).finally(() => { clearTimeout(timer); });
  installed.set(frame, work);
  try { await work; } catch (error: unknown) {
    // An unready component can retry after its load event. A stalled renderer gets
    // one request per document, rather than accumulating unresolved evaluations.
    if (!expired) installed.delete(frame);
    throw error;
  }
}
