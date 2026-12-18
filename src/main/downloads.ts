import fs from 'node:fs';
import path from 'node:path';
import { app, dialog, shell, type BaseWindow, type DownloadItem, type SaveDialogReturnValue, type Session, type WebContents } from 'electron';
import type { DownloadState } from '../shared/browser';
import { chosenDestination, destinationKind, downloadKind, downloadSource, pageSource, placeDownload, reserveDownload, safeDownloadName } from './download-path';
import { errorCode } from './json-file';
import { openPromptName, opensAsProgram } from './download-open';
import { chosenDownloadFolder, isDownloadFolderPath } from './download-folder';
import { isWebUrl } from './navigation-policy';
import type { DownloadHistoryStore } from './download-history';

interface Owner {
  owns: (id: number) => boolean; changed: () => void; window: BaseWindow;
  /** Claims a validated viewable document (fetch once, shown in a tab) before the download path. */
  viewer?: (item: DownloadItem, contents: WebContents) => boolean;
  /** A download of a viewer document (the built-in PDF viewer's own Save); never a transfer. */
  viewerSave?: (item: DownloadItem, contents: WebContents) => boolean;
  /** Redacted source for a local original-byte export by the owned browser PDF component. */
  pdfExport?: (url: string, contents: WebContents) => string | undefined;
}
/** "Ask where to save": the owner's answer for one transfer. Paths come only from the native dialog. */
type Choice =
  | { phase: 'waiting' | 'choosing' | 'declined' | 'ended' }
  | { phase: 'chosen'; folder: string; name: string; replace: boolean; note: string }
  | { phase: 'refused'; note: string };
interface Entry {
  owner: number; state: DownloadState; url: string; folder: string; item?: DownloadItem;
  cleanup?: () => void; retryTimer?: NodeJS.Timeout;
  /** Ask mode: reserved file in the default folder that receives the transfer until it is placed. */
  staging?: string; stagingId?: bigint; transferred?: boolean; choice?: Choice;
  /** Completed bytes retained after a destination refusal; never discarded on close. */
  retainedId?: bigint;
  /** BUG-153: raised before any server response; Save As waits until the transfer progresses or finishes. */
  unanswered?: true;
  /** Started by Save link as: this transfer always asks where to save, and Retry asks again. */
  saveLink?: true;
}
/** A Save link as request waiting for its transfer to start. */
interface SaveRequest { contents: number; url: string; timer: NodeJS.Timeout }
/** Unclaimed Save link as requests (refused before a transfer started) lapse after this long. */
const SAVE_LINK_WAIT = 60000;
const managers = new WeakMap<Session, DownloadManager>();
const ASKING = 'Choose where to save this file. The transfer continues meanwhile.';
const DECLINED = 'Save cancelled. No file was kept.';

/** Identity of a regular file, so only the file this manager reserved or received is ever removed. */
function fileId(file: string): bigint | undefined {
  try { const stat = fs.lstatSync(file, { bigint: true }); return stat.isFile() ? stat.ino : undefined; } catch { return undefined; }
}

const MOVED = 'The file is no longer at its saved location; it was moved, renamed or deleted.';
const UNREACHABLE = 'The drive or network share holding this file is not available right now. Try again once it is connected.';
/** A recorded file is there, gone (its drive or share answers without it), or unreachable right now. */
async function recordedFile(file: string): Promise<'file' | 'missing' | 'unavailable'> {
  try { return (await fs.promises.lstat(file)).isFile() ? 'file' : 'missing'; } catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code !== 'ENOENT' && code !== 'ENOTDIR') return 'unavailable';
  }
  try { await fs.promises.stat(path.win32.parse(file).root); return 'missing'; } catch { return 'unavailable'; }
}

/** One handler per website session. No webRequest hooks; Chromium performs the transfer. */
export class DownloadManager {
  readonly defaultFolder = path.join(app.getPath('downloads'), 'VOID HORIZON');
  private customFolder: string | null = null;
  private folderChoice: { owner: number } | undefined;
  private folderNotice = '';
  get folder(): string { return this.customFolder ?? this.defaultFolder; }
  private readonly owners = new Map<number, Owner>();
  private readonly entries = new Map<number, Entry>();
  /** Owners with an open Save As dialog: one at a time per window. */
  private readonly dialogs = new Set<number>();
  private readonly onWillDownload: (event: Electron.Event, item: DownloadItem, contents: WebContents) => void;
  private nextId = 1;
  private history: DownloadHistoryStore | undefined;
  private ask = false;
  /** Last folder chosen in Save As; this run and profile session only. */
  private lastFolder: string | undefined;
  /** Save link as requests by tab and address, oldest first; each is claimed by one transfer. */
  private readonly saveRequests: SaveRequest[] = [];

  static install(session: Session, kind: 'normal' | 'private' = 'normal'): DownloadManager {
    let manager = managers.get(session);
    if (!manager) { manager = new DownloadManager(session, kind); managers.set(session, manager); }
    return manager;
  }

  private constructor(private readonly session: Session, private readonly kind: 'normal' | 'private') {
    this.onWillDownload = (event, item, contents) => {
      const owner = contents && !contents.isDestroyed()
        ? [...this.owners].find(([, candidate]) => candidate.owns(contents.id)) : undefined;
      // Unregistered contents (including trusted UI) never get a filesystem destination.
      if (!owner) { event.preventDefault(); return; }
      const [ownerId, handlers] = owner;
      // Save link as: this one transfer asks where to save even with Ask off, and is saved rather than viewed.
      const saving = this.claimSave(contents.id, item);
      const ask = this.ask || saving;
      if (handlers.viewerSave?.(item, contents)) { event.preventDefault(); return; }
      const url = item.getURL();
      // Page-generated files keep no URL: a data: URL can be large, and Retry cannot use it.
      const pdfSource = handlers.pdfExport?.(url, contents);
      const kind = pdfSource === undefined ? downloadKind(url) : 'page';
      // Viewable documents open in the owner's viewer: the bytes land in its cache, never here.
      if (!saving && pdfSource === undefined && handlers.viewer && kind !== undefined && !(kind === 'web' && (url.length > 8192 || item.getURLChain().some((target) => !isWebUrl(target))))
        && handlers.viewer(item, contents)) return;
      const entry: Entry = { owner: ownerId, folder: this.folder, url: kind === 'web' ? url : '', state: {
        id: this.nextId++, name: safeDownloadName(item.getFilename()), source: pdfSource ?? (kind === 'page' ? pageSource(url) : downloadSource(url)),
        initiator: downloadSource(item.getInitiatorOrigin()), received: 0, total: item.getTotalBytes(),
        status: 'progressing', path: '', detail: '', retryPending: false, retryable: kind === 'web', choosing: false, startedAt: Date.now(), canResume: false,
      } };
      if (saving) entry.saveLink = true;
      for (const previous of this.entries.values()) {
        if (previous.owner === ownerId && previous.url === url && previous.state.retryPending) {
          clearTimeout(previous.retryTimer); previous.retryTimer = undefined; previous.state.retryPending = false;
        }
      }
      const active = [...this.entries.values()].filter((record) => record.owner === ownerId && record.item).length;
      this.prune(ownerId);
      this.entries.set(entry.state.id, entry);
      try {
        if (kind === undefined || kind === 'web' && (url.length > 8192 || item.getURLChain().some((target) => !isWebUrl(target))))
          throw new Error('Only web downloads and files made by the page are supported');
        if (active >= 8) throw new Error('Eight downloads are already active; wait or cancel one');
        // Completed transfers can still await Save As. Bound these separately from live items.
        const waiting = [...this.entries.values()].filter((record) => record.owner === ownerId
          && (record.choice?.phase === 'waiting' || record.choice?.phase === 'choosing')).length;
        if (ask && waiting >= 8) throw new Error('Eight downloads are waiting for a save destination; finish a Save As choice before starting another');
        if (this.customFolder !== null) entry.folder = chosenDownloadFolder(entry.folder);
        if (ask) {
          // As in Chromium, the transfer starts into a reserved staging file while the owner chooses.
          entry.staging = reserveDownload(entry.folder, `Unconfirmed ${entry.state.id}.vhpart`);
          entry.stagingId = fileId(entry.staging); entry.choice = { phase: 'waiting' };
          entry.state.choosing = true; entry.state.detail = ASKING;
          item.setSavePath(entry.staging);
          // BUG-153: Shield or the network refused the request before any response, so it is about to fail.
          if (!item.getMimeType()) entry.unanswered = true;
        } else {
          entry.state.path = reserveDownload(entry.folder, entry.state.name);
          entry.state.name = path.basename(entry.state.path);
          item.setSavePath(entry.state.path);
        }
      } catch (error: unknown) {
        event.preventDefault(); this.discard(entry); entry.choice = undefined; entry.state.choosing = false; entry.state.status = 'interrupted';
        entry.state.detail = (error as NodeJS.ErrnoException).code ? 'Could not create a file in the download folder.' : error instanceof Error ? error.message : 'Download could not start.';
        handlers.changed(); return;
      }
      entry.item = item;
      const updated = (_event: Electron.Event, status: string): void => {
        entry.state.received = item.getReceivedBytes(); entry.state.total = item.getTotalBytes();
        entry.state.canResume = item.canResume();
        entry.state.status = status === 'interrupted' ? 'interrupted' : item.isPaused() ? 'paused' : 'progressing';
        entry.state.detail = status === 'interrupted'
          ? item.canResume() ? 'Transfer interrupted. Resume can continue it; the server may restart it from zero.' : entry.state.retryable ? 'Transfer interrupted. Cancel, then Retry to start again.' : 'Transfer interrupted. Cancel, then download it again from the page.'
          : this.pendingDetail(entry);
        if (entry.unanswered && status !== 'interrupted') { entry.unanswered = undefined; this.pump(ownerId); }
        handlers.changed();
      };
      const done = (_event: Electron.Event, status: string): void => {
        entry.state.received = item.getReceivedBytes(); entry.state.total = item.getTotalBytes();
        cleanup(); entry.state.canResume = false;
        if (entry.choice) this.transferEnded(entry, status);
        else {
          entry.state.status = status === 'completed' ? 'completed' : status === 'cancelled' ? 'cancelled' : 'interrupted';
          entry.state.detail = status === 'interrupted' ? this.failed(entry) : '';
        }
        // A refused transfer has ended without asking; a finished one now asks where to save it.
        if (entry.unanswered) { entry.unanswered = undefined; this.pump(ownerId); }
        handlers.changed();
      };
      const cleanup = (): void => {
        item.off('updated', updated); item.off('done', done); entry.item = undefined; entry.cleanup = undefined;
      };
      entry.cleanup = cleanup;
      item.on('updated', updated); item.once('done', done); handlers.changed();
      this.pump(ownerId);
    };
    session.on('will-download', this.onWillDownload);
  }

  /** Retire a private session only after all window owners have unregistered. */
  dispose(): void {
    if (this.kind !== 'private' || this.owners.size) throw new Error('Close private download owners before disposal');
    this.session.off('will-download', this.onWillDownload);
    for (const request of this.saveRequests.splice(0)) clearTimeout(request.timer);
    managers.delete(this.session); this.entries.clear(); this.dialogs.clear();
    this.lastFolder = undefined; this.ask = false; this.customFolder = null; this.folderChoice = undefined; this.folderNotice = '';
  }

  /** "Ask where to save each file" for this profile session; downloads already started keep their mode. */
  get askWhereToSave(): boolean { return this.ask; }

  setAskWhereToSave(value: boolean): void {
    if (this.ask === value) return;
    this.ask = value;
    for (const owner of this.owners.values()) owner.changed();
  }

  /**
   * Save link as (owner request 2026-12-17): the link's own tab requests it, and that transfer asks where to
   * save through the owner-bound Save As dialog, whatever Ask says. Shield still sees the request first.
   */
  saveLinkAs(ownerId: number, contents: WebContents, url: string): void {
    const owner = this.owners.get(ownerId);
    if (!owner || owner.window.isDestroyed() || contents.isDestroyed() || !owner.owns(contents.id)) throw new Error('Save link as needs a tab in this window');
    this.expectSave(contents.id, url);
    contents.downloadURL(url);
  }

  /** Bounded: at most 16 waiting requests, each for a minute at most. */
  private expectSave(contents: number, url: string): void {
    if (this.saveRequests.length >= 16) clearTimeout(this.saveRequests.shift()!.timer);
    const request: SaveRequest = { contents, url, timer: setTimeout(() => {
      const index = this.saveRequests.indexOf(request);
      if (index >= 0) this.saveRequests.splice(index, 1);
    }, SAVE_LINK_WAIT) };
    request.timer.unref();
    this.saveRequests.push(request);
  }

  /** The oldest request from this tab for the transfer's first address, used up by this transfer. */
  private claimSave(contents: number, item: DownloadItem): boolean {
    if (!this.saveRequests.length) return false;
    const first = item.getURLChain()[0] ?? item.getURL();
    const index = this.saveRequests.findIndex((request) => request.contents === contents && request.url === first);
    if (index < 0) return false;
    const [request] = this.saveRequests.splice(index, 1);
    clearTimeout(request!.timer);
    return true;
  }

  /** Restore a validated saved path before the first transfer; unavailable drives stay explicit. */
  setFolder(folder: string | null): void {
    if (folder !== null && !isDownloadFolderPath(folder)) throw new Error('Invalid download folder');
    this.customFolder = folder; this.lastFolder = undefined;
    this.notifyOwners();
  }

  folderState(owner: number): { custom: boolean; busy: boolean; notice: string } {
    return { custom: this.customFolder !== null, busy: this.folderChoice !== undefined || this.dialogs.has(owner), notice: this.folderNotice };
  }

  /** Paths only come from an owner-bound native dialog, never the renderer. */
  chooseFolder(ownerId: number, save: (folder: string | null) => void): void {
    const owner = this.folderOwner(ownerId);
    const choice = { owner: ownerId }; this.folderChoice = choice;
    this.folderNotice = 'Choose the default folder for new downloads.'; this.notifyOwners();
    void (async () => {
      try {
        const result = await dialog.showOpenDialog(owner.window, {
          title: 'Choose default download folder', buttonLabel: 'Use this folder', defaultPath: this.folder,
          properties: this.kind === 'private' ? ['openDirectory', 'dontAddToRecent'] : ['openDirectory'],
        });
        if (this.folderChoice !== choice || owner.window.isDestroyed()) return;
        if (result.canceled) { this.folderNotice = 'Folder selection cancelled. The default folder is unchanged.'; return; }
        if (result.filePaths.length !== 1) throw new Error('Choose one download folder.');
        const folder = chosenDownloadFolder(result.filePaths[0]!);
        this.setFolder(folder); save(folder);
        this.folderNotice = 'Default folder changed for new downloads. Existing files and transfers keep their destinations.';
      } catch (error: unknown) {
        if (this.folderChoice === choice && !owner.window.isDestroyed())
          this.folderNotice = `${error instanceof Error ? error.message : 'The folder picker could not open.'} The default folder is unchanged.`;
      } finally {
        if (this.folderChoice === choice) {
          this.folderChoice = undefined; this.notifyOwners(); this.pump(ownerId);
        }
      }
    })();
  }

  resetFolder(ownerId: number): void {
    this.folderOwner(ownerId); this.setFolder(null);
    this.folderNotice = 'Default folder reset for new downloads. Existing files and transfers keep their destinations.';
    this.notifyOwners();
  }

  private folderOwner(ownerId: number): Owner {
    const owner = this.owners.get(ownerId);
    if (!owner || owner.window.isDestroyed()) throw new Error('Download window is closed');
    if (this.folderChoice !== undefined || this.dialogs.has(ownerId)) throw new Error('Finish the open download dialog first');
    return owner;
  }

  private notifyOwners(): void { for (const owner of this.owners.values()) owner.changed(); }

  register(owner: number, handlers: Owner): () => void {
    if (this.owners.has(owner)) throw new Error('Download owner already registered');
    for (const entry of this.entries.values()) if (entry.owner === 0) entry.owner = owner;
    this.owners.set(owner, { ...handlers, changed: () => { this.saveHistory(); handlers.changed(); } });
    return () => {
      this.owners.delete(owner); this.dialogs.delete(owner);
      if (this.folderChoice?.owner === owner) { this.folderChoice = undefined; this.folderNotice = ''; this.notifyOwners(); }
      for (const [id, entry] of this.entries) if (entry.owner === owner) {
        clearTimeout(entry.retryTimer);
        if (entry.item) { const item = entry.item; entry.cleanup?.(); item.cancel(); entry.state.status = 'interrupted'; }
        // An unanswered or unplaced Save As keeps nothing: the owner never confirmed a destination.
        this.discard(entry);
        if (this.history) {
          entry.owner = 0; entry.url = ''; entry.state.retryable = false; entry.state.retryPending = false;
          entry.state.canResume = false; entry.state.choosing = false; entry.state.fromHistory = true;
          if (entry.state.status !== 'completed' && entry.state.status !== 'cancelled') { entry.state.status = 'interrupted'; entry.state.path = ''; entry.state.detail = 'Previous transfer stopped. Download it again from the page; any retained file stays on disk.'; }
        } else this.entries.delete(id);
      }
      this.saveHistory(); this.history?.flush();
    };
  }

  /** Installed by normal-profile startup only, before any window/transfer exists. */
  setHistory(store: DownloadHistoryStore): void {
    if (this.kind !== 'normal' || this.history || this.owners.size || this.entries.size) throw new Error('Download history cannot be attached now');
    this.history = store; store.onStatusChanged(() => this.notifyOwners());
    for (const record of store.list()) {
      const state: DownloadState = { ...record, id: this.nextId++, detail: record.status === 'interrupted' ? 'Previous transfer did not finish saving. Download it again from the page; any retained file stays on disk.' : 'Saved download history.',
        active: false, fromHistory: true, choosing: false, canResume: false, retryPending: false, retryable: false };
      this.entries.set(state.id, { owner: 0, folder: this.folder, url: '', state });
    }
  }

  historyState(): { saved: boolean; notice: string } { return { saved: this.history?.persistent ?? false, notice: this.history?.notice ?? '' }; }
  flushHistory(): void { this.saveHistory(); this.history?.flush(); }
  private saveHistory(): void { this.history?.schedule(() => [...this.entries.values()].map(entry => entry.state)); }

  clearFinished(owner: number): void {
    if (!this.owners.has(owner)) throw new Error('Unknown download window');
    for (const [id, entry] of this.entries) if (entry.owner === owner && !entry.item && !entry.state.choosing && !entry.staging && entry.retainedId === undefined) {
      clearTimeout(entry.retryTimer); this.entries.delete(id);
    }
    this.history?.clearDamagedCopies(); this.flushHistory(); this.owners.get(owner)?.changed();
  }

  pause(owner: number, id: number): void {
    const entry = this.owned(owner, id);
    if (!entry.item || entry.state.status !== 'progressing' || entry.item.isPaused()) throw new Error('This download cannot be paused');
    entry.item.pause(); entry.state.status = entry.item.isPaused() ? 'paused' : 'progressing';
    entry.state.canResume = entry.item.canResume();
    entry.state.detail = 'Paused. Resume may restart from zero if the server does not support resuming.';
    this.owners.get(owner)?.changed();
  }

  resume(owner: number, id: number): void {
    const entry = this.owned(owner, id);
    if (!entry.item || !entry.item.canResume() || !entry.item.isPaused() && entry.state.status !== 'interrupted') throw new Error('This download cannot be resumed');
    entry.item.resume(); entry.state.status = entry.item.isPaused() ? 'paused' : 'progressing';
    entry.state.detail = this.pendingDetail(entry);
    entry.state.canResume = entry.item.canResume(); this.owners.get(owner)?.changed();
  }

  /** Main-only cached save: record the successfully placed file, never fetch its source. */
  recordSavedCopy(owner: number, file: string, provenance: { source: string; initiator: string; detail?: string }): void {
    const handlers = this.owners.get(owner);
    if (!handlers || handlers.window.isDestroyed()) throw new Error('Download window is closed');
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || !Number.isSafeInteger(stat.size) || stat.size < 0) throw new Error('Saved document is not a regular file');
    this.prune(owner);
    const state: DownloadState = { id: this.nextId++, name: path.basename(file), source: provenance.source, initiator: provenance.initiator,
      received: stat.size, total: stat.size, status: 'completed', path: file, detail: provenance.detail ?? '',
      retryPending: false, retryable: false, choosing: false, canResume: false, startedAt: Date.now() };
    this.entries.set(state.id, { owner, state, url: '', folder: path.dirname(file) });
    handlers.changed();
  }

  list(owner: number): DownloadState[] {
    return [...this.entries.values()].filter((entry) => entry.owner === owner).map((entry) => ({ ...entry.state, active: entry.item !== undefined }));
  }

  cancel(owner: number, id: number): void { this.owned(owner, id).item?.cancel(); }

  retry(owner: number, id: number, contents: WebContents): void {
    const entry = this.owned(owner, id);
    if (entry.state.status === 'save-failed') throw new Error('Use Save again to save the retained download without requesting it again');
    if (!entry.state.retryable) throw new Error('This file cannot be requested again; download it again from the page');
    if (entry.item || entry.state.status === 'completed' || entry.state.retryPending || !isWebUrl(entry.url)) throw new Error('This download cannot be retried');
    if (contents.isDestroyed() || !this.owners.get(owner)?.owns(contents.id)) throw new Error('Retry needs a tab in this window');
    entry.state.retryPending = true;
    entry.retryTimer = setTimeout(() => {
      entry.state.retryPending = false; entry.retryTimer = undefined;
      entry.state.detail = 'Retry did not start. The server or Shield may have refused it.';
      this.owners.get(owner)?.changed();
    }, 15000);
    if (entry.saveLink) this.expectSave(contents.id, entry.url);
    contents.downloadURL(entry.url);
    this.owners.get(owner)?.changed();
  }

  /** Retry only placement, with fresh Windows replacement consent. No network request. */
  saveAgain(owner: number, id: number): void {
    const entry = this.owned(owner, id); const handlers = this.folderOwner(owner);
    if (entry.item || entry.state.choosing || entry.state.status !== 'save-failed') throw new Error('This download does not need a save retry');
    if (entry.retainedId === undefined || !this.retainedAvailable(entry)) { handlers.changed(); throw new Error('The retained download is no longer available'); }
    entry.choice = { phase: 'waiting' }; entry.transferred = true;
    entry.state.choosing = true; entry.state.detail = 'Choose where to save the retained download. Nothing is requested again.';
    this.pump(owner); handlers.changed();
  }

  /** A moved or deleted file is explained and no longer offered; an offline drive keeps its location (BUG-126). */
  async reveal(owner: number, id: number): Promise<void> {
    const entry = this.owned(owner, id); const file = entry.state.path;
    if (entry.state.status !== 'completed' && entry.state.status !== 'save-failed' || entry.state.choosing || !file) throw new Error('The completed file is no longer available');
    const found = await recordedFile(file);
    // The row can change, be cleared, or lose its window while Windows answers.
    if (this.entries.get(id) !== entry || entry.owner !== owner || entry.state.path !== file) throw new Error('The completed file is no longer available');
    if (found === 'file') { shell.showItemInFolder(file); return; }
    if (found === 'unavailable') entry.state.detail = UNREACHABLE;
    else if (entry.state.status === 'save-failed') this.retainedAvailable(entry);
    else { entry.state.path = ''; entry.state.detail = MOVED; }
    this.owners.get(owner)?.changed();
  }

  /**
   * Downloads → Open, only after the owner's click: Windows opens the completed file with its default app.
   * Programs, scripts, shortcuts, installers and disk images ask first (Cancel is the default). A moved or
   * offline file is explained as for Show in folder. Windows' own checks for Internet-marked files are expected to follow.
   */
  async open(owner: number, id: number): Promise<void> {
    const entry = this.owned(owner, id); const file = entry.state.path;
    const current = (): boolean => this.entries.get(id) === entry && entry.owner === owner && entry.state.path === file && entry.state.status === 'completed' && !entry.state.choosing;
    if (!file || !current()) throw new Error('The completed file is no longer available');
    const found = await recordedFile(file);
    // The row can change, be cleared, or lose its window while Windows answers.
    if (!current()) throw new Error('The completed file is no longer available');
    if (found !== 'file') {
      if (found === 'unavailable') entry.state.detail = UNREACHABLE;
      else { entry.state.path = ''; entry.state.detail = MOVED; }
      this.owners.get(owner)?.changed(); return;
    }
    if (opensAsProgram(file)) {
      const handlers = this.folderOwner(owner);
      this.dialogs.add(owner);
      let response: number;
      try {
        ({ response } = await dialog.showMessageBox(handlers.window, {
          type: 'warning', title: 'Open this file?', buttons: ['Cancel', 'Open'], defaultId: 0, cancelId: 0, noLink: true,
          message: `Open ${openPromptName(file)}?`,
          detail: `This kind of file can run a program on this PC: programs, installers, scripts, shortcuts and disk images. Only open it if you trust where it came from.\n\nSource: ${entry.state.source}`,
        }));
      } finally { this.dialogs.delete(owner); this.pump(owner); }
      if (response !== 1 || handlers.window.isDestroyed()) return;
      if (!current()) throw new Error('The completed file is no longer available');
    }
    const failure = await shell.openPath(file);
    if (failure && current()) { entry.state.detail = `Windows could not open it: ${failure}`; this.owners.get(owner)?.changed(); }
  }

  /** Opens the next Save As dialog for a window; dialogs never stack. */
  private pump(ownerId: number): void {
    const owner = this.owners.get(ownerId);
    if (!owner || this.dialogs.has(ownerId) || this.folderChoice?.owner === ownerId || owner.window.isDestroyed()) return;
    const next = [...this.entries.values()].find((entry) => entry.owner === ownerId && entry.choice?.phase === 'waiting' && !entry.unanswered);
    if (!next) return;
    this.dialogs.add(ownerId); next.choice = { phase: 'choosing' };
    void this.chooseDestination(owner, next).catch(() => undefined).finally(() => { this.dialogs.delete(ownerId); this.pump(ownerId); });
  }

  private async chooseDestination(owner: Owner, entry: Entry): Promise<void> {
    const name = entry.state.name;
    const extension = path.extname(name).slice(1);
    let result: SaveDialogReturnValue | undefined;
    try {
      // Modal to the owning window. Windows itself asks before an existing file is replaced.
      result = await dialog.showSaveDialog(owner.window, {
        title: entry.saveLink ? 'Save link as' : 'Save download as', buttonLabel: 'Save', defaultPath: path.join(this.lastFolder ?? entry.folder, name),
        filters: [...(/^[\p{L}\p{N}]{1,16}$/u.test(extension) ? [{ name: `.${extension} file`, extensions: [extension] }] : []), { name: 'All files', extensions: ['*'] }],
        properties: this.kind === 'private' ? ['showOverwriteConfirmation', 'dontAddToRecent'] : ['showOverwriteConfirmation'],
      });
    } catch { result = undefined; }
    // The window may have closed, or the transfer ended, while the dialog was open.
    if (this.entries.get(entry.state.id) !== entry || entry.choice?.phase !== 'choosing') return;
    if (result !== undefined && (result.canceled || !result.filePath)) {
      if (entry.retainedId !== undefined) {
        entry.choice = undefined; entry.state.choosing = false;
        entry.state.detail = 'Save cancelled. The retained download is unchanged; use Save again when ready.';
        owner.changed(); return;
      }
      entry.choice = { phase: 'declined' };
      if (entry.item) entry.item.cancel();
      else { this.discard(entry); entry.state.status = 'cancelled'; entry.state.choosing = false; entry.state.detail = DECLINED; }
      owner.changed(); return;
    }
    const choice = this.decide(entry, result?.filePath);
    if (choice.phase === 'refused') this.retainForSave(entry, choice.note);
    else {
      entry.choice = choice;
      if (entry.transferred) this.place(entry); else entry.state.detail = this.pendingDetail(entry);
    }
    owner.changed();
  }

  /** Check the dialog's answer; anything unusable falls back to the default folder and says why. */
  private decide(entry: Entry, filePath: string | undefined): Choice {
    const fallback = (reason: string): Choice => entry.retainedId !== undefined
      ? { phase: 'refused', note: reason }
      : { phase: 'chosen', folder: entry.folder, name: entry.state.name, replace: false, note: `${reason} It is saved in the download folder instead.` };
    if (filePath === undefined) return fallback('The save dialog could not open.');
    try {
      const chosen = chosenDestination(filePath);
      const target = path.join(chosen.folder, chosen.name).toLowerCase();
      // Another transfer's reserved file is never a replace target.
      const reserved = [...this.entries.values()].some((other) => [other.staging, other.item ? other.state.path : undefined].some((file) => file?.toLowerCase() === target));
      const kind = destinationKind(chosen.folder, chosen.name);
      if (kind === 'other' || reserved) return fallback('The chosen name belongs to a folder, a link or another download.');
      this.lastFolder = chosen.folder;
      return { phase: 'chosen', folder: chosen.folder, name: chosen.name, replace: kind === 'file' && !chosen.renamed, note: chosen.renamed ? `The name was made safe for Windows: ${chosen.name}.` : '' };
    } catch (error: unknown) {
      return fallback(error instanceof Error && !(error as NodeJS.ErrnoException).code ? error.message : 'The chosen folder is not available.');
    }
  }

  /** How to get a failed file again: Retry for web sources, the page otherwise (BUG-047). */
  private failed(entry: Entry): string {
    return entry.state.retryable ? 'Transfer failed. Retry starts a new download.' : 'Transfer failed. Download it again from the page.';
  }

  private pendingDetail(entry: Entry): string {
    const choice = entry.choice;
    if (!choice) return '';
    if (choice.phase === 'chosen') return `Will be saved in ${choice.folder} when the transfer finishes.${choice.note ? ` ${choice.note}` : ''}`;
    return choice.phase === 'waiting' || choice.phase === 'choosing' ? ASKING : entry.state.detail;
  }

  /** Ask mode: a finished transfer is placed once chosen; a cancelled or failed one keeps nothing. */
  private transferEnded(entry: Entry, status: string): void {
    const choice = entry.choice!;
    if (status === 'completed' && choice.phase !== 'declined') {
      entry.transferred = true; entry.stagingId = fileId(entry.staging!); entry.state.status = 'completed';
      if (choice.phase === 'chosen') this.place(entry);
      else entry.state.detail = 'Transfer finished. Choose where to save it.';
      return;
    }
    this.discard(entry);
    entry.state.status = status === 'interrupted' ? 'interrupted' : 'cancelled';
    entry.state.choosing = false;
    entry.state.detail = choice.phase === 'declined' ? DECLINED : status === 'interrupted' ? this.failed(entry) : '';
    entry.choice = { phase: choice.phase === 'declined' ? 'declined' : 'ended' };
  }

  private place(entry: Entry): void {
    const choice = entry.choice as Extract<Choice, { phase: 'chosen' }>;
    const notes = [choice.note];
    const source = entry.staging ?? entry.state.path;
    if (!this.retainedAvailable(entry)) return;
    let placed: ReturnType<typeof placeDownload> | undefined;
    try {
      placed = placeDownload(source, choice.folder, choice.name, choice.replace);
      if (placed.replaced) notes.push('It replaced the existing file, as you confirmed.');
      else if (path.basename(placed.path) !== choice.name) notes.push(`A file with that name already exists, so it was saved as ${path.basename(placed.path)}.`);
    } catch (error: unknown) {
      entry.state.name = choice.name;
      this.retainForSave(entry, `Could not save in ${choice.folder} (${errorCode(error)}). Windows may be refusing replacement because the file is open, read-only or access is denied. Close any app using it, or choose another name or folder.`);
      return;
    }
    if (placed && !placed.zoneKept) notes.push('Windows could not keep its downloaded-from-the-Internet marking on that drive.');
    entry.state.path = placed?.path ?? entry.staging!; entry.state.name = path.basename(entry.state.path);
    entry.staging = undefined; entry.stagingId = undefined; entry.retainedId = undefined;
    entry.state.status = 'completed'; entry.state.choosing = false; entry.state.detail = notes.filter(Boolean).join(' ');
  }

  private retainedAvailable(entry: Entry): boolean {
    if (entry.retainedId === undefined || fileId(entry.state.path) === entry.retainedId) return true;
    entry.state.status = 'interrupted'; entry.state.path = ''; entry.state.choosing = false;
    entry.state.detail = 'The retained download was moved or replaced. Nothing was saved; request the file again from the page.';
    entry.retainedId = undefined; entry.choice = undefined;
    return false;
  }

  private retainForSave(entry: Entry, reason: string): void {
    if (!this.retainedAvailable(entry)) return;
    const source = entry.staging ?? entry.state.path;
    entry.retainedId = source ? fileId(source) : undefined;
    entry.state.path = source; entry.state.choosing = false;
    entry.state.status = entry.retainedId === undefined ? 'interrupted' : 'save-failed';
    entry.state.detail = entry.retainedId === undefined ? `${reason} The downloaded file is no longer available.`
      : `${reason} Downloaded bytes are retained at ${source}. Use Save again; nothing will be downloaded again.`;
    // This is now a retained file, not disposable unanswered Save As staging.
    entry.staging = undefined; entry.stagingId = undefined; entry.choice = undefined;
  }

  /** Remove only the staging file this manager reserved or received; anything that replaced it stays. */
  private discard(entry: Entry): void {
    if (entry.staging && entry.stagingId !== undefined && fileId(entry.staging) === entry.stagingId) {
      try { fs.rmSync(entry.staging); } catch { /* Left visible as an Unconfirmed file. */ }
    }
    entry.staging = undefined; entry.stagingId = undefined;
  }

  private owned(owner: number, id: number): Entry {
    const entry = this.entries.get(id);
    if (!entry || entry.owner !== owner) throw new Error('Download does not belong to this window');
    return entry;
  }

  private prune(owner: number): void {
    const records = [...this.entries.values()].filter((entry) => entry.owner === owner);
    while (records.length >= 100) {
      const index = records.findIndex((entry) => !entry.item && !entry.staging && !entry.state.choosing);
      if (index < 0) break;
      const [entry] = records.splice(index, 1); clearTimeout(entry!.retryTimer); this.entries.delete(entry!.state.id);
    }
  }
}
