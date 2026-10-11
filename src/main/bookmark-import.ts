/** One import transaction per normal window. Paths/candidates never arrive over IPC. */
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { Worker } from 'node:worker_threads';
import { dialog, type BaseWindow } from 'electron';
import { type BookmarkStore, libraryTitle, MAX_BOOKMARKS } from './bookmarks';
import type { BookmarkImportState } from '../shared/browser';
import type { ParsedBookmarks } from './bookmark-html';

export class BookmarkImporter {
  private view: BookmarkImportState = { phase: 'idle', detail: '', filename: '', token: null, total: 0, invalid: 0, duplicates: 0, additions: 0, canConfirm: false, canChoose: false, sample: [] };
  private staged: ParsedBookmarks | undefined;
  private revision = 0;
  private disposed = false;
  private abortWorker: (() => void) | undefined;
  constructor(private readonly window: BaseWindow, private readonly store: BookmarkStore, private readonly changed: () => void) {}

  state(): BookmarkImportState {
    if (this.view.phase !== 'ready' || !this.staged) return { ...this.view, canChoose: this.store.persistent };
    const saved = new Set(this.store.list().map(entry => entry.url));
    const entries = this.staged.entries.filter((entry) => !saved.has(entry.url));
    const duplicates = this.staged.duplicates + this.staged.entries.length - entries.length;
    const fits = entries.length + this.store.size <= MAX_BOOKMARKS;
    return { ...this.view, canChoose: this.store.persistent, additions: entries.length, duplicates, canConfirm: entries.length > 0 && fits && this.store.persistent,
      detail: !this.store.persistent ? 'Bookmarks cannot currently be saved. Nothing will be imported.' : !fits ? 'This import would exceed 5000 bookmarks. Remove bookmarks or choose a smaller export.' : 'Existing URLs keep their titles. Folders are flattened; first occurrence wins within the file. Nothing has been saved.',
      sample: entries.slice(0, 100) };
  }
  choose(): void {
    if (this.disposed || this.window.isDestroyed()) throw new Error('Import window is closed');
    if (this.view.phase === 'choosing' || this.view.phase === 'reading') throw new Error('An import is already being prepared');
    if (!this.store.persistent) throw new Error('Bookmarks cannot currently be saved');
    this.reset(); const revision = this.revision;
    this.view.phase = 'choosing'; this.view.detail = 'Choose a bookmark HTML export.'; this.changed();
    void this.prepare(revision);
  }
  cancel(notify = true): void { this.reset(); if (notify) this.changed(); }
  confirm(token: string): void {
    const current = this.state();
    if (this.disposed || current.phase !== 'ready' || !current.canConfirm || current.token !== token || !this.staged)
      throw new Error('Import preview is stale or cannot be saved');
    let added: number;
    try { added = this.store.importEntries(this.staged.entries); }
    catch (error: unknown) {
      this.staged = undefined;
      this.view = { ...current, phase: 'failed', token: null, canConfirm: false, sample: [], detail: error instanceof Error ? error.message : 'Import could not be saved. Nothing was imported.' };
      this.changed(); return;
    }
    this.staged = undefined;
    this.view = { ...current, phase: 'done', token: null, canConfirm: false, sample: [], detail: `${added} bookmark(s) imported and saved. Existing bookmarks were preserved.` };
    this.changed();
  }
  dispose(): void { this.disposed = true; this.reset(); }
  private reset(): void {
    this.revision++; this.abortWorker?.(); this.abortWorker = undefined; this.staged = undefined;
    this.view = { phase: 'idle', detail: '', filename: '', token: null, total: 0, invalid: 0, duplicates: 0, additions: 0, canConfirm: false, canChoose: false, sample: [] };
  }
  private live(revision: number): boolean { return !this.disposed && !this.window.isDestroyed() && this.revision === revision; }
  private async prepare(revision: number): Promise<void> {
    try {
      const selection = await dialog.showOpenDialog(this.window, { title: 'Import bookmark HTML', buttonLabel: 'Preview bookmarks', filters: [{ name: 'Bookmark HTML export', extensions: ['html', 'htm'] }], properties: ['openFile', 'dontAddToRecent'] });
      if (!this.live(revision)) return;
      if (selection.canceled || selection.filePaths.length !== 1) { this.cancel(); return; }
      const file = selection.filePaths[0]!;
      this.view = { ...this.view, phase: 'reading', filename: libraryTitle(path.basename(file), 'Bookmark export'), detail: 'Reading bookmark export locally…' }; this.changed();
      const parsed = await this.parse(file);
      if (!this.live(revision)) return;
      this.staged = parsed;
      this.view = { ...this.view, phase: 'ready', token: randomUUID(), total: parsed.total, invalid: parsed.invalid, duplicates: parsed.duplicates };
    } catch (error: unknown) {
      if (!this.live(revision)) return;
      this.view = { ...this.view, phase: 'failed', token: null, canConfirm: false, detail: error instanceof Error ? error.message : 'Bookmark import failed. Nothing was saved.' };
    }
    if (this.live(revision)) this.changed();
  }
  private parse(file: string): Promise<ParsedBookmarks> {
    return new Promise((resolve, reject) => {
      const worker = new Worker(path.join(__dirname, 'bookmark-import-worker.js'), { workerData: file, resourceLimits: { maxOldGenerationSizeMb: 64 } });
      let settled = false;
      const finish = (error?: Error, parsed?: ParsedBookmarks): void => {
        if (settled) return; settled = true;
        clearTimeout(timer); worker.removeAllListeners(); void worker.terminate(); this.abortWorker = undefined;
        if (error) reject(error); else resolve(parsed!);
      };
      const timer = setTimeout(() => finish(new Error('Bookmark parsing timed out. Nothing was saved.')), 10000);
      this.abortWorker = () => finish(new Error('Bookmark import cancelled.'));
      worker.once('message', (message: { ok: boolean; parsed?: ParsedBookmarks; detail?: string }) => message.ok && message.parsed ? finish(undefined, message.parsed) : finish(new Error(message.detail ?? 'Bookmark parsing failed.')));
      worker.once('error', () => finish(new Error('Bookmark parser could not finish. Nothing was saved.')));
      worker.once('exit', () => finish(new Error('Bookmark parser exited before completing. Nothing was saved.')));
    });
  }
}
