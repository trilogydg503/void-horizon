/** Standard inert Netscape HTML export, chosen only through an owner-bound dialog. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dialog, type BaseWindow } from 'electron';
import type { BookmarkStore } from './bookmarks';
import { bookmarkHtml } from './bookmark-export-html';
import { chosenDestination, destinationKind, placeDownload } from './download-path';
import { ensureInternetZone } from './document-viewer';

export class BookmarkExporter {
  private busy = false;
  private detail = '';
  constructor(private readonly window: BaseWindow, private readonly store: BookmarkStore, private readonly changed: () => void) {}
  state(): { busy: boolean; detail: string } { return { busy: this.busy, detail: this.detail }; }
  choose(): void {
    if (this.busy || this.window.isDestroyed()) throw new Error('Bookmark export is unavailable now');
    this.busy = true; this.detail = 'Choose where to export your bookmarks.'; this.changed();
    void this.export().finally(() => { this.busy = false; if (!this.window.isDestroyed()) this.changed(); });
  }
  private async export(): Promise<void> {
    let temporary: string | undefined;
    try {
      const answer = await dialog.showSaveDialog(this.window, { title: 'Export bookmark HTML', buttonLabel: 'Export',
        defaultPath: 'VOID HORIZON Bookmarks.html', filters: [{ name: 'Bookmark HTML', extensions: ['html'] }], properties: ['showOverwriteConfirmation'] });
      if (this.window.isDestroyed()) return;
      if (answer.canceled || !answer.filePath) { this.detail = 'Export cancelled. Nothing was written.'; return; }
      const target = chosenDestination(answer.filePath);
      if (!/\.html?$/i.test(target.name)) throw new Error('Choose an .html or .htm filename');
      const kind = destinationKind(target.folder, target.name);
      if (kind === 'other') throw new Error('The chosen filename is not a regular file');
      const html = bookmarkHtml(this.store);
      temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-bookmark-export-'));
      const file = path.join(temporary, 'bookmarks.html'); fs.writeFileSync(file, html, { encoding: 'utf8', flag: 'wx' });
      ensureInternetZone(file);
      const saved = placeDownload(file, target.folder, target.name, kind === 'file' && !target.renamed);
      this.detail = `Bookmarks exported to ${saved.path}.`;
    } catch (error: unknown) { this.detail = `Export failed: ${error instanceof Error ? error.message : 'the file could not be written'}.`; }
    finally { if (temporary) try { fs.rmSync(temporary, { recursive: true, force: true }); } catch { /* Temporary export copy only. */ } }
  }
}
