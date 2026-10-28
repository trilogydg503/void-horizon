/**
 * Document viewer: fetch-once viewing of downloaded documents (docs/PLAN-DOCUMENT-VIEWER.md).
 *
 * A claimed download lands in this profile's viewer cache (`<userData>/Viewer Cache/<folder>`)
 * and every view renders from that file; the URL is never requested again. Pages are served
 * on `horizon-viewer:` inside the profile's own session, so Shield, permissions and private
 * isolation are unchanged, with a strict no-script CSP. Files are removed when their tab
 * closes, when a private profile is disposed and at exit; leftovers are removed at startup.
 * No webRequest hooks: the profile's PolicyPipeline remains the single owner.
 */
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { app, type DownloadItem, type Session } from 'electron';
import { sanitizeHtml } from './document-sanitizer';
import {
  MARKDOWN_MAX_BYTES, renderRich, renderStatus, renderText, renderUnsupported, TEXT_DISPLAY_BYTES, VIEWER_CSP, VIEWER_MAX_BYTES, formatBytes, type ViewerChoice,
} from './viewer-format';

export const VIEWER_SCHEME = 'horizon-viewer';
const URL_PREFIX = `${VIEWER_SCHEME}://document/`;
/** Live documents per profile; further downloads use the normal download path. */
export const MAX_VIEWER_DOCUMENTS = 16;
const CONVERT_DEADLINE_MS = 20000;

export interface ViewerDocument {
  readonly token: string;
  readonly file: string;
  readonly name: string;
  readonly choice: ViewerChoice;
  /** Redacted label for the UI (no credentials, query or fragment). */
  readonly source: string;
  /** Full web URL kept in main for session restore; '' for files a page generated. */
  readonly sourceUrl: string;
  /** Redacted origin that initiated the original document transfer. */
  readonly initiator: string;
  status: 'receiving' | 'ready' | 'failed';
  /** Safe local explanation when a claimed preview fails. */
  failure?: string;
  received: number;
  total: number;
  item?: DownloadItem;
  /** Resolves when the transfer completes, fails or the document is removed. */
  readonly settled: Promise<void>;
  /** Markdown: show the source text instead of the rendered page. */
  sourceView: boolean;
  /** The owner chose Load images for this document. */
  imagesAllowed: boolean;
  /** Remote images the sanitized page references (known after the first render). */
  remoteImages: number;
  /** Converted and sanitized once; reloads and toggles reuse it. */
  prepared?: Promise<{ html: string; remoteImages: number }>;
}

export const viewerUrl = (token: string): string => `${URL_PREFIX}${token}`;

export function viewerToken(url: string): string | undefined {
  if (!url.startsWith(URL_PREFIX)) return undefined;
  const token = url.slice(URL_PREFIX.length);
  return /^[a-f0-9]{48}$/.test(token) ? token : undefined;
}

export function viewerCacheRoot(): string {
  return path.join(app.getPath('userData'), 'Viewer Cache');
}

/** Remove a previous run's leftovers. A link in place of the folder is removed, never followed. */
export function clearViewerCache(): void {
  fs.rmSync(viewerCacheRoot(), { recursive: true, force: true });
}

const viewers = new WeakMap<Session, DocumentViewer>();

export class DocumentViewer {
  private readonly documents = new Map<string, ViewerDocument>();
  private readonly settlers = new Map<string, () => void>();
  private readonly directory: string;

  static install(session: Session, folder: string): DocumentViewer {
    let viewer = viewers.get(session);
    if (!viewer) { viewer = new DocumentViewer(session, folder); viewers.set(session, viewer); }
    return viewer;
  }

  private constructor(private readonly session: Session, folder: string) {
    if (!/^[a-z0-9-]{1,80}$/.test(folder)) throw new Error('Invalid viewer cache folder');
    this.directory = path.join(viewerCacheRoot(), folder);
    session.protocol.handle(VIEWER_SCHEME, (request) => this.respond(request.url));
  }

  get size(): number { return this.documents.size; }

  find(token: string | undefined): ViewerDocument | undefined {
    return token === undefined ? undefined : this.documents.get(token);
  }

  /** Take over a download before Chromium starts writing: the bytes land only in the cache. */
  claim(item: DownloadItem, details: { choice: ViewerChoice; name: string; source: string; sourceUrl: string; initiator?: string }, changed: () => void): ViewerDocument | undefined {
    if (this.documents.size >= MAX_VIEWER_DOCUMENTS) return undefined;
    fs.mkdirSync(this.directory, { recursive: true });
    const stat = fs.lstatSync(this.directory);
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Viewer cache must be a regular directory');
    const token = randomBytes(24).toString('hex');
    const file = path.join(this.directory, `${token}${path.extname(details.name).slice(0, 20)}`);
    if (path.dirname(file) !== this.directory) throw new Error('Invalid viewer cache path');
    fs.closeSync(fs.openSync(file, 'wx'));
    let settle!: () => void;
    const settled = new Promise<void>((resolve) => { settle = resolve; });
    const document: ViewerDocument = { ...details, initiator: details.initiator ?? 'Unknown source', token, file, status: 'receiving', received: 0, total: item.getTotalBytes(), item, settled,
      sourceView: false, imagesAllowed: false, remoteImages: 0 };
    this.settlers.set(token, settle);
    this.documents.set(token, document);
    item.setSavePath(file);
    let cancelling = false;
    const oversized = (): boolean => document.received > VIEWER_MAX_BYTES || document.total > VIEWER_MAX_BYTES;
    const updated = (): void => {
      document.received = item.getReceivedBytes(); document.total = item.getTotalBytes();
      if (oversized() && !cancelling) {
        cancelling = true;
        document.failure = 'This document exceeds the 100 MiB preview limit. The preview transfer was cancelled; use the original website to download it.';
        document.status = 'failed';
        // Chromium forbids re-entering its download observers from `updated`.
        // The item may complete or be disposed before this turn; never cancel it then.
        setImmediate(() => { if (document.item === item) item.cancel(); });
      }
      changed();
    };
    const done = (_event: Electron.Event, state: string): void => {
      item.off('updated', updated); document.item = undefined;
      document.received = item.getReceivedBytes(); document.total = item.getTotalBytes();
      if (oversized()) document.failure = 'This document exceeds the 100 MiB preview limit. Use the original website to download it.';
      document.status = state === 'completed' && !document.failure && !oversized() && this.documents.get(token) === document ? 'ready' : 'failed';
      if (document.status === 'failed') removeQuietly(file);
      this.settlers.delete(token); settle();
      changed();
    };
    item.on('updated', updated); item.once('done', done);
    return document;
  }

  /** Forget a document: cancel its transfer and delete its cached file. */
  remove(token: string): void {
    const document = this.documents.get(token);
    if (!document) return;
    this.documents.delete(token);
    if (document.item && document.item.getState() === 'progressing') document.item.cancel();
    removeQuietly(document.file);
    this.settlers.get(token)?.(); this.settlers.delete(token);
  }

  /** Private profiles: delete every cached file with the window that owned them. */
  dispose(): void {
    for (const token of [...this.documents.keys()]) this.remove(token);
    this.session.protocol.unhandle(VIEWER_SCHEME);
    viewers.delete(this.session);
    fs.rmSync(this.directory, { recursive: true, force: true });
  }

  /** The tab shows as loading (toolbar shows progress) until the cached file is complete. */
  private async respond(url: string): Promise<Response> {
    const document = this.find(viewerToken(url));
    if (document?.status === 'receiving') await document.settled;
    let html: string;
    let csp = VIEWER_CSP;
    if (!document || this.documents.get(document.token) !== document) html = renderStatus('Document', 'Document closed', 'This local copy is no longer available. Open the link again from its page.');
    else if (document.status === 'failed') html = renderStatus(document.name, 'Document could not be received', document.failure ?? 'The transfer did not complete. Nothing was saved.');
    else if (document.choice.kind === 'pdf') return this.pdf(document);
    else if (document.choice.kind === 'markdown' || document.choice.kind === 'docx') ({ html, csp } = await this.rich(document));
    else html = await this.render(document);
    return new Response(html, { headers: {
      'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': csp,
      'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    } });
  }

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

  /** Markdown/DOCX: converted once in a worker, cleaned by DOMPurify, kept in memory for reloads. */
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
    let handle: fs.promises.FileHandle;
    try { handle = await fs.promises.open(document.file, 'r'); }
    catch { return renderStatus(document.name, 'Document could not be read', 'The local copy is unavailable.'); }
    try {
      const { size } = await handle.stat();
      if (document.choice.kind === 'unsupported') return renderUnsupported(document.name, document.choice.format, size);
      const buffer = Buffer.alloc(Math.min(size, TEXT_DISPLAY_BYTES));
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
      return renderText(buffer.subarray(0, bytesRead), size, document.name, document.choice.format);
    } catch {
      return renderStatus(document.name, 'Document could not be read', `The local copy (${formatBytes(document.received)}) is unavailable.`);
    } finally { await handle.close(); }
  }
}

/**
 * A saved copy keeps Windows' downloaded-from-the-Internet marking. Chromium marks completed
 * downloads; if a cached file had none, the copy still gets Internet zone 3. False when the
 * destination cannot hold the stream (for example a FAT32 drive).
 */
export function ensureInternetZone(file: string): boolean {
  try { if (/ZoneId=3/.test(fs.readFileSync(`${file}:Zone.Identifier`, 'utf8'))) return true; } catch { /* Missing: add below. */ }
  try { fs.writeFileSync(`${file}:Zone.Identifier`, '[ZoneTransfer]\r\nZoneId=3\r\n'); return true; } catch { return false; }
}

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

function removeQuietly(file: string): void {
  try { fs.rmSync(file, { force: true }); } catch { /* Removed with the cache folder at exit or next start. */ }
}
