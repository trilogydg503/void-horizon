/**
 * Print selection (owner request 2026-12-05): the highlighted website text, as plain text, through the
 * Windows print dialog. The text goes into a throwaway page in its own in-memory session: JavaScript and
 * images off, `default-src 'none'` (nothing loads), no preload or bridge, nothing written to disk. The
 * page is a zero-size view inside the browser window, so Windows owns the dialog to that window.
 */
import { session, WebContentsView, type BaseWindow, type WebContents } from 'electron';
import { SELECTION_PRINT_LIMIT } from './text-edit-policy';

/** Chromium's URL length limit. */
const URL_LIMIT = 2 * 1024 * 1024;

const escapes: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };

/** The whole print document. The text is element content, escaped, so it only ever shows as text. */
export function selectionPrintHtml(text: string): string {
  const body = text.replace(/[&<>]/g, (character) => escapes[character]!);
  return '<!doctype html><html><head><meta charset="utf-8">'
    + '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'">'
    + '<title>Selection</title><style>'
    + '@page{margin:18mm}html{background:#fff;color:#000}'
    + 'body{margin:0;font:11pt/1.45 "Segoe UI",Arial,sans-serif;white-space:pre-wrap;overflow-wrap:anywhere}'
    + `</style></head><body>${body}</body></html>`;
}

export function selectionPrintUrl(text: string): string {
  return `data:text/html;charset=utf-8;base64,${Buffer.from(selectionPrintHtml(text), 'utf8').toString('base64')}`;
}

export type SelectionPrintResult = 'sent' | 'cancelled' | 'failed';
/** Windows that have a selection print open; a second one waits for the first to finish. */
const busy = new WeakSet<BaseWindow>();

export async function printSelection(owner: BaseWindow, text: string,
  print: (contents: WebContents) => Promise<SelectionPrintResult> = nativePrint): Promise<SelectionPrintResult> {
  if (!text.trim() || text.length > SELECTION_PRINT_LIMIT || owner.isDestroyed() || busy.has(owner)) return 'failed';
  const url = selectionPrintUrl(text);
  if (url.length > URL_LIMIT) return 'failed';
  busy.add(owner);
  const isolated = session.fromPartition('horizon-selection-print');
  isolated.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  isolated.setPermissionCheckHandler(() => false);
  const view = new WebContentsView({ webPreferences: {
    session: isolated, sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true,
    javascript: false, images: false, webgl: false, spellcheck: false, navigateOnDragDrop: false,
  } });
  const contents = view.webContents;
  contents.on('will-navigate', (event) => event.preventDefault());
  contents.on('will-frame-navigate', (event) => event.preventDefault());
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  view.setBounds({ x: 0, y: 0, width: 0, height: 0 });
  owner.contentView.addChildView(view);
  try {
    await contents.loadURL(url);
    if (owner.isDestroyed() || contents.isDestroyed()) return 'failed';
    return await print(contents);
  } catch { return 'failed'; }
  finally {
    busy.delete(owner);
    if (!owner.isDestroyed()) owner.contentView.removeChildView(view);
    if (!contents.isDestroyed()) contents.close();
  }
}

function nativePrint(contents: WebContents): Promise<SelectionPrintResult> {
  return new Promise((resolve) => {
    contents.print({ silent: false, printBackground: false }, (success, reason) => {
      resolve(success ? 'sent' : /cancel/i.test(reason) ? 'cancelled' : 'failed');
    });
  });
}
