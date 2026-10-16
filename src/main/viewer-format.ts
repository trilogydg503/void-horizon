/**
 * Document viewer routing and inert rendering. Pure functions (no Electron) so they run
 * under `node --test`. A rendered document is untrusted content: the generated page has a
 * strict CSP with no scripts, and every byte of the file is shown as escaped text.
 */
import { createHash } from 'node:crypto';
import path from 'node:path';

export type ViewerKind = 'text' | 'pdf' | 'markdown' | 'docx' | 'unsupported';
export interface ViewerChoice { readonly kind: ViewerKind; readonly format: string }

/** Known larger transfers keep the normal download path; the viewer never re-requests. */
export const VIEWER_MAX_BYTES = 100 * 1024 * 1024;
/** Text beyond this is not rendered; Download still saves the whole received file. */
export const TEXT_DISPLAY_BYTES = 2 * 1024 * 1024;
export const JSON_PRETTY_BYTES = 1024 * 1024;

const TEXT_EXTENSIONS = new Map([['.txt', 'Text'], ['.log', 'Log'], ['.json', 'JSON'], ['.csv', 'CSV'], ['.xml', 'XML']]);
const TEXT_TYPES = new Map([
  ['text/plain', 'Text'], ['text/csv', 'CSV'], ['application/json', 'JSON'], ['text/json', 'JSON'],
  ['application/xml', 'XML'], ['text/xml', 'XML'],
]);
// Office formats with no renderer yet: a "Can't preview this file" page with Download.
const UNSUPPORTED_EXTENSIONS = new Map([
  ['.xlsx', 'Excel workbook'], ['.xls', 'Excel workbook'], ['.pptx', 'PowerPoint presentation'],
  ['.ppt', 'PowerPoint presentation'], ['.doc', 'Word 97–2003 document'], ['.odt', 'OpenDocument text'],
  ['.ods', 'OpenDocument spreadsheet'], ['.odp', 'OpenDocument presentation'], ['.rtf', 'Rich Text document'],
]);
const UNSUPPORTED_TYPES = new Map([
  ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Excel workbook'],
  ['application/vnd.ms-excel', 'Excel workbook'],
  ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'PowerPoint presentation'],
  ['application/vnd.ms-powerpoint', 'PowerPoint presentation'],
  ['application/msword', 'Word 97–2003 document'],
  ['application/vnd.oasis.opendocument.text', 'OpenDocument text'],
  ['application/vnd.oasis.opendocument.spreadsheet', 'OpenDocument spreadsheet'],
  ['application/vnd.oasis.opendocument.presentation', 'OpenDocument presentation'],
  ['application/rtf', 'Rich Text document'], ['text/rtf', 'Rich Text document'],
]);

/**
 * Whether a download opens in the viewer. The file extension decides first; the server's MIME
 * type is used only for names without an extension, so a mislabelled installer is never
 * diverted into a document view. `total` is -1 or 0 when the server did not send a size.
 */
export function viewerChoice(name: string, mime: string, total: number): ViewerChoice | undefined {
  if (total > VIEWER_MAX_BYTES) return undefined;
  const extension = path.extname(name).toLowerCase();
  const type = mime.split(';')[0]!.trim().toLowerCase();
  if (extension ? extension === '.pdf' : type === 'application/pdf' || type === 'application/x-pdf') return { kind: 'pdf', format: 'PDF' };
  if (extension ? extension === '.md' || extension === '.markdown' : type === 'text/markdown' || type === 'text/x-markdown') return { kind: 'markdown', format: 'Markdown' };
  if (extension ? extension === '.docx' : type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return { kind: 'docx', format: 'Word document' };
  const text = extension ? TEXT_EXTENSIONS.get(extension) : TEXT_TYPES.get(type);
  if (text) return { kind: 'text', format: text };
  const other = extension ? UNSUPPORTED_EXTENSIONS.get(extension) : UNSUPPORTED_TYPES.get(type);
  return other ? { kind: 'unsupported', format: other } : undefined;
}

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

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

/** UTF-8 unless a byte-order mark says UTF-16; invalid sequences become U+FFFD, never an error. */
export function decodeText(bytes: Uint8Array): { text: string; encoding: string } {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return { text: new TextDecoder('utf-16le').decode(bytes.subarray(2)), encoding: 'UTF-16 LE' };
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return { text: new TextDecoder('utf-16be').decode(bytes.subarray(2)), encoding: 'UTF-16 BE' };
  return { text: new TextDecoder('utf-8', { ignoreBOM: false }).decode(bytes), encoding: 'UTF-8' };
}

export function formatBytes(size: number): string {
  if (size < 1024) return `${size} bytes`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

const STYLE = [
  ':root { color-scheme: light dark; }',
  'body { margin: 0; font: 15px/1.5 "Segoe UI", system-ui, sans-serif; background: Canvas; color: CanvasText; }',
  'pre { margin: 0; padding: 16px 20px; font: 13px/1.5 Consolas, "Cascadia Mono", monospace; white-space: pre-wrap; overflow-wrap: anywhere; tab-size: 4; }',
  '.note { margin: 0; padding: 8px 20px; border-bottom: 1px solid GrayText; font-size: 13px; }',
  '.card { max-width: 560px; margin: 12vh auto; padding: 0 20px; }',
  'h1 { font-size: 22px; font-weight: 600; } .meta { color: GrayText; overflow-wrap: anywhere; }',
].join('\n');

/** Scripts, frames, forms, plugins, fonts, connections and images are all refused. */
export const VIEWER_CSP = [
  "default-src 'none'",
  `style-src 'sha256-${createHash('sha256').update(STYLE).digest('base64')}'`,
  "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
].join('; ');

function page(title: string, body: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${escapeHtml(VIEWER_CSP)}">`
    + `<meta name="referrer" content="no-referrer"><title>${escapeHtml(title)}</title><style>${STYLE}</style></head><body>${body}</body></html>`;
}

/**
 * Monospace text view of at most TEXT_DISPLAY_BYTES. `size` is the whole file's size, so the
 * caller reads only the displayed prefix. JSON is pretty-printed when it parses within its cap.
 */
export function renderText(bytes: Uint8Array, size: number, name: string, format: string): string {
  const shown = bytes.subarray(0, TEXT_DISPLAY_BYTES);
  let { text } = decodeText(shown);
  const notes: string[] = [];
  if (size > shown.byteLength)
    notes.push(`Showing the first ${formatBytes(shown.byteLength)} of ${formatBytes(size)}. Download saves the whole file.`);
  if (format === 'JSON' && size <= JSON_PRETTY_BYTES && size === shown.byteLength) {
    try { text = JSON.stringify(JSON.parse(text) as unknown, null, 2); }
    catch { notes.push('This JSON could not be parsed, so it is shown as received.'); }
  }
  const note = notes.map((line) => `<p class="note">${escapeHtml(line)}</p>`).join('');
  return page(name, `${note}<pre>${escapeHtml(text)}</pre>`);
}

/** Shown while bytes arrive and when a transfer fails; the trusted toolbar carries details. */
export function renderStatus(name: string, heading: string, detail: string): string {
  return page(name, `<div class="card"><h1>${escapeHtml(heading)}</h1><p class="meta">${escapeHtml(name)}</p><p>${escapeHtml(detail)}</p></div>`);
}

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

export function renderUnsupported(name: string, format: string, size: number): string {
  return page(name, `<div class="card"><h1>Can't preview this file</h1>`
    + `<p class="meta">${escapeHtml(name)} · ${escapeHtml(format)} · ${escapeHtml(formatBytes(size))}</p>`
    + '<p>VOID HORIZON does not render this format yet. Use <b>Download</b> in the toolbar above to save a copy.</p></div>');
}
