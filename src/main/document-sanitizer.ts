/**
 * DOMPurify in a real browser DOM (as DOMPurify recommends), isolated in a hidden renderer:
 * its own in-memory session, a `data:` page whose only content is `default-src 'none'`
 * (no connections, frames or images; image loading is also disabled), no preload or bridge.
 * Main injects DOMPurify and passes HTML in and out with executeJavaScript; the input is
 * parsed into an inert template, so nothing in it loads or runs.
 */
import fs from 'node:fs';
import { session, WebContentsView, type WebContents } from 'electron';

export const SANITIZE_MAX_CHARS = 32 * 1024 * 1024;
const PAGE = `data:text/html;charset=utf-8,${encodeURIComponent('<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'"><title>sanitizer</title>')}`;
const DEADLINE_MS = 15000;
// Reading only: no forms, media, frames, SVG/MathML, inline styles, ids/names (no clobbering)
// or targets. Links and images must be web URLs; embedded data: images stay (DOMPurify's img rule).
const CONFIG = `{
  USE_PROFILES: { html: true },
  FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'option', 'iframe', 'frame', 'object', 'embed',
    'link', 'meta', 'base', 'svg', 'math', 'template', 'video', 'audio', 'source', 'track', 'picture', 'dialog'],
  FORBID_ATTR: ['style', 'srcset', 'ping', 'formaction', 'target', 'id', 'name', 'background'],
  ALLOWED_URI_REGEXP: /^https?:/i,
}`;

let view: WebContentsView | undefined;
let ready: Promise<WebContents> | undefined;

function sanitizerContents(): Promise<WebContents> {
  ready ??= (async () => {
    const isolated = session.fromPartition('horizon-sanitizer');
    isolated.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    isolated.setPermissionCheckHandler(() => false);
    view = new WebContentsView({ webPreferences: {
      session: isolated, sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true,
      images: false, webgl: false, spellcheck: false, navigateOnDragDrop: false,
    } });
    const contents = view.webContents;
    contents.on('will-navigate', (event) => event.preventDefault());
    contents.on('will-frame-navigate', (event) => event.preventDefault());
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    await contents.loadURL(PAGE);
    await contents.executeJavaScript(`${fs.readFileSync(require.resolve('dompurify/dist/purify.min.js'), 'utf8')};typeof DOMPurify === 'function'`);
    return contents;
  })().catch((error: unknown) => { disposeSanitizer(); throw error; });
  return ready;
}

/** Sanitized HTML plus the number of remote (http/https) images it still references. */
export async function sanitizeHtml(html: string): Promise<{ html: string; remoteImages: number }> {
  if (html.length > SANITIZE_MAX_CHARS) throw new Error('This document is too large to preview.');
  const contents = await sanitizerContents();
  const job = contents.executeJavaScript(`(() => {
    const clean = DOMPurify.sanitize(${JSON.stringify(html)}, ${CONFIG});
    const inert = document.createElement('template'); inert.innerHTML = clean;
    return { html: clean, remoteImages: inert.content.querySelectorAll('img[src^="http:" i], img[src^="https:" i]').length };
  })()`) as Promise<{ html: string; remoteImages: number }>;
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_resolve, reject) => { timer = setTimeout(() => reject(new Error('The document took too long to prepare.')), DEADLINE_MS); });
  try {
    const result = await Promise.race([job, deadline]);
    if (typeof result?.html !== 'string' || !Number.isSafeInteger(result.remoteImages)) throw new Error('The document could not be prepared.');
    return result;
  } catch (error: unknown) { disposeSanitizer(); throw error; }
  finally { clearTimeout(timer); }
}

/** Close the sanitizer renderer (exit, tests, or after a failure; the next call recreates it). */
export function disposeSanitizer(): void {
  if (view && !view.webContents.isDestroyed()) view.webContents.close();
  view = undefined; ready = undefined;
}
