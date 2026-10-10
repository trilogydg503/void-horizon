import fs from 'node:fs';
import path from 'node:path';
import { app, shell, type DownloadItem, type Session, type WebContents } from 'electron';
import type { DownloadState } from '../shared/browser';
import { downloadSource, reserveDownload, safeDownloadName } from './download-path';
import { isWebUrl } from './navigation-policy';

interface Owner { owns: (id: number) => boolean; changed: () => void }
interface Entry {
  owner: number; state: DownloadState; url: string; item?: DownloadItem;
  cleanup?: () => void; retryTimer?: NodeJS.Timeout;
}
const managers = new WeakMap<Session, DownloadManager>();

/** One handler per website session. No webRequest hooks; Chromium performs the transfer. */
export class DownloadManager {
  readonly folder = path.join(app.getPath('downloads'), 'VOID HORIZON');
  private readonly owners = new Map<number, Owner>();
  private readonly entries = new Map<number, Entry>();
  private nextId = 1;

  static install(session: Session): DownloadManager {
    let manager = managers.get(session);
    if (!manager) { manager = new DownloadManager(session); managers.set(session, manager); }
    return manager;
  }

  private constructor(session: Session) {
    session.on('will-download', (event, item, contents) => {
      const owner = contents && !contents.isDestroyed()
        ? [...this.owners].find(([, candidate]) => candidate.owns(contents.id)) : undefined;
      // Unregistered contents (including trusted UI) never get a filesystem destination.
      if (!owner) { event.preventDefault(); return; }
      const [ownerId, handlers] = owner;
      const url = item.getURL();
      const entry: Entry = { owner: ownerId, url, state: {
        id: this.nextId++, name: safeDownloadName(item.getFilename()), source: downloadSource(url),
        initiator: downloadSource(item.getInitiatorOrigin()), received: 0, total: item.getTotalBytes(),
        status: 'progressing', path: '', detail: '', retryPending: false,
      } };
      for (const previous of this.entries.values()) {
        if (previous.owner === ownerId && previous.url === url && previous.state.retryPending) {
          clearTimeout(previous.retryTimer); previous.retryTimer = undefined; previous.state.retryPending = false;
        }
      }
      const active = [...this.entries.values()].filter((record) => record.owner === ownerId && record.item).length;
      this.prune(ownerId);
      this.entries.set(entry.state.id, entry);
      try {
        if (!isWebUrl(url) || url.length > 8192 || item.getURLChain().some((target) => !isWebUrl(target))) throw new Error('Only HTTP and HTTPS downloads are supported');
        if (active >= 8) throw new Error('Eight downloads are already active; wait or cancel one');
        entry.state.path = reserveDownload(this.folder, entry.state.name);
        entry.state.name = path.basename(entry.state.path);
        item.setSavePath(entry.state.path);
      } catch (error: unknown) {
        event.preventDefault(); entry.state.status = 'interrupted';
        entry.state.detail = (error as NodeJS.ErrnoException).code ? 'Could not create a file in the download folder.' : error instanceof Error ? error.message : 'Download could not start.';
        handlers.changed(); return;
      }
      entry.item = item;
      const updated = (_event: Electron.Event, status: string): void => {
        entry.state.received = item.getReceivedBytes(); entry.state.total = item.getTotalBytes();
        entry.state.status = status === 'interrupted' ? 'interrupted' : 'progressing';
        entry.state.detail = status === 'interrupted' ? 'Transfer interrupted. Cancel, then Retry to start again.' : '';
        handlers.changed();
      };
      const done = (_event: Electron.Event, status: string): void => {
        entry.state.received = item.getReceivedBytes(); entry.state.total = item.getTotalBytes();
        entry.state.status = status === 'completed' ? 'completed' : status === 'cancelled' ? 'cancelled' : 'interrupted';
        entry.state.detail = status === 'interrupted' ? 'Transfer failed. Retry starts a new download.' : '';
        cleanup(); handlers.changed();
      };
      const cleanup = (): void => {
        item.off('updated', updated); item.off('done', done); entry.item = undefined; entry.cleanup = undefined;
      };
      entry.cleanup = cleanup;
      item.on('updated', updated); item.once('done', done); handlers.changed();
    });
  }

  register(owner: number, handlers: Owner): () => void {
    if (this.owners.has(owner)) throw new Error('Download owner already registered');
    this.owners.set(owner, handlers);
    return () => {
      this.owners.delete(owner);
      for (const [id, entry] of this.entries) if (entry.owner === owner) {
        clearTimeout(entry.retryTimer);
        if (entry.item) { const item = entry.item; entry.cleanup?.(); item.cancel(); }
        this.entries.delete(id);
      }
    };
  }

  list(owner: number): DownloadState[] {
    return [...this.entries.values()].filter((entry) => entry.owner === owner).map((entry) => ({ ...entry.state, active: entry.item !== undefined }));
  }

  cancel(owner: number, id: number): void { this.owned(owner, id).item?.cancel(); }

  retry(owner: number, id: number, contents: WebContents): void {
    const entry = this.owned(owner, id);
    if (entry.item || entry.state.status === 'completed' || entry.state.retryPending || !isWebUrl(entry.url)) throw new Error('This download cannot be retried');
    if (contents.isDestroyed() || !this.owners.get(owner)?.owns(contents.id)) throw new Error('Retry needs a tab in this window');
    entry.state.retryPending = true;
    entry.retryTimer = setTimeout(() => {
      entry.state.retryPending = false; entry.retryTimer = undefined;
      entry.state.detail = 'Retry did not start. The server or Shield may have refused it.';
      this.owners.get(owner)?.changed();
    }, 15000);
    contents.downloadURL(entry.url);
    this.owners.get(owner)?.changed();
  }

  reveal(owner: number, id: number): void {
    const entry = this.owned(owner, id);
    if (entry.state.status !== 'completed' || !entry.state.path || !fs.lstatSync(entry.state.path).isFile()) throw new Error('The completed file is no longer available');
    shell.showItemInFolder(entry.state.path);
  }

  private owned(owner: number, id: number): Entry {
    const entry = this.entries.get(id);
    if (!entry || entry.owner !== owner) throw new Error('Download does not belong to this window');
    return entry;
  }

  private prune(owner: number): void {
    const records = [...this.entries.values()].filter((entry) => entry.owner === owner);
    while (records.length >= 100) {
      const index = records.findIndex((entry) => !entry.item);
      if (index < 0) break;
      const [entry] = records.splice(index, 1); clearTimeout(entry!.retryTimer); this.entries.delete(entry!.state.id);
    }
  }
}
