"""Phase 3d: "Ask where to save each file" with owner-bound native Save As.

Anchored hunks against 09b0241 (see patchlib.py): validated before any write,
atomic per file, newline preserving, and a no-op when already applied.
New files (test/save-as/run.ts) are checked in directly.
"""
from patchlib import apply

HUNKS = [
    # ---- src/main/download-path.ts: validate Save As answers and place finished files.
    ('src/main/download-path.ts', r'''  } catch { return 'Unknown source'; }
}
''', r'''  } catch { return 'Unknown source'; }
}

const DRIVE_PATH = /^[A-Za-z]:\\/;
const code = (error: unknown): string | undefined => (error as NodeJS.ErrnoException).code;

/**
 * A native Save As answer is still checked: an absolute drive-letter path in an existing
 * folder. Network shares and device namespaces are refused. The name is made safe like a
 * server name, so `a.txt:stream` cannot select an alternate data stream.
 */
export function chosenDestination(raw: string): { folder: string; name: string; renamed: boolean } {
  if (raw.length === 0 || raw.length > 4096 || /\p{Cc}/u.test(raw)) throw new Error('The chosen location is not a valid file path.');
  const normalized = path.win32.normalize(raw);
  if (!DRIVE_PATH.test(normalized)) throw new Error('Network and device paths are not supported; choose a folder on a drive letter.');
  const original = path.win32.basename(normalized);
  const name = safeDownloadName(original);
  let folder: string;
  try { folder = fs.realpathSync(path.win32.dirname(normalized)); } catch { throw new Error('The chosen folder is not available.'); }
  if (!DRIVE_PATH.test(folder) || !fs.statSync(folder).isDirectory()) throw new Error('The chosen folder is not available.');
  return { folder, name, renamed: name !== original };
}

/** What a chosen name is now: absent, a regular file (replaceable after Windows' prompt) or anything else. */
export function destinationKind(folder: string, name: string): 'absent' | 'file' | 'other' {
  try { return fs.lstatSync(path.join(folder, name)).isFile() ? 'file' : 'other'; }
  catch (error: unknown) { if (code(error) === 'ENOENT') return 'absent'; throw error; }
}

/**
 * Move a finished staging file to `folder/name`. Without `replace`, an existing name is never
 * overwritten: ` (1)`, ` (2)`... are tried with exclusive creation. With `replace` (the owner
 * confirmed Windows' overwrite prompt) only a regular file is replaced. On one NTFS volume the
 * file itself moves (hard link or rename), so its Zone.Identifier stream moves with it; across
 * volumes it is copied and that marking is checked explicitly. `copy` forces that path (tests).
 */
export function placeDownload(source: string, folder: string, name: string, replace: boolean, copy = false): { path: string; replaced: boolean; zoneKept: boolean } {
  const root = fs.realpathSync(folder);
  if (!fs.statSync(root).isDirectory()) throw new Error('The destination must be a folder');
  const safe = safeDownloadName(name);
  const target = path.join(root, safe);
  if (path.dirname(target) !== root) throw new Error('Invalid download path');
  if (path.resolve(source).toLowerCase() === target.toLowerCase()) return { path: source, replaced: false, zoneKept: true };
  const existing = replace ? destinationKind(root, safe) : 'absent';
  if (existing === 'other') throw new Error('The chosen name is no longer a regular file');
  if (existing === 'file') {
    if (!copy) {
      try { fs.renameSync(source, target); return { path: target, replaced: true, zoneKept: true }; }
      catch (error: unknown) { if (code(error) !== 'EXDEV') throw error; }
    }
    fs.copyFileSync(source, target);
    return { path: target, replaced: true, zoneKept: finishCopy(source, target) };
  }
  const extension = path.extname(safe);
  const stem = safe.slice(0, safe.length - extension.length);
  for (let index = 0; index < 1000; index++) {
    const candidate = path.join(root, index === 0 ? safe : `${stem} (${index})${extension}`);
    if (!copy) {
      try { fs.linkSync(source, candidate); removeQuietly(source); return { path: candidate, replaced: false, zoneKept: true }; }
      catch (error: unknown) { if (code(error) === 'EEXIST') continue; }
    }
    // No hard link (another volume or file system): an exclusive copy never overwrites either.
    try { fs.copyFileSync(source, candidate, fs.constants.COPYFILE_EXCL); }
    catch (error: unknown) { if (code(error) === 'EEXIST') continue; throw error; }
    return { path: candidate, replaced: false, zoneKept: finishCopy(source, candidate) };
  }
  throw new Error('Too many files with this name');
}

/** After a copy: restore Windows' Internet-zone stream if missing, then drop the source. False if it could not be kept. */
function finishCopy(source: string, target: string): boolean {
  let zone: Buffer | undefined;
  try { zone = fs.readFileSync(`${source}:Zone.Identifier`); } catch { zone = undefined; }
  let kept = zone === undefined;
  if (zone !== undefined) {
    try { kept = fs.readFileSync(`${target}:Zone.Identifier`).equals(zone); } catch { kept = false; }
    if (!kept) try { fs.writeFileSync(`${target}:Zone.Identifier`, zone); kept = true; } catch { kept = false; }
  }
  removeQuietly(source);
  return kept;
}

function removeQuietly(file: string): void {
  try { fs.rmSync(file); } catch { /* A leftover staging file stays visible as Unconfirmed. */ }
}
'''),

    # ---- src/main/downloads.ts: ask mode, staging, dialog queue, placement and cleanup.
    ('src/main/downloads.ts', r'''import { app, shell, type DownloadItem, type Session, type WebContents } from 'electron';
import type { DownloadState } from '../shared/browser';
import { downloadSource, reserveDownload, safeDownloadName } from './download-path';
import { isWebUrl } from './navigation-policy';

interface Owner { owns: (id: number) => boolean; changed: () => void }
interface Entry {
  owner: number; state: DownloadState; url: string; item?: DownloadItem;
  cleanup?: () => void; retryTimer?: NodeJS.Timeout;
}
const managers = new WeakMap<Session, DownloadManager>();
''', r'''import { app, dialog, shell, type BaseWindow, type DownloadItem, type SaveDialogReturnValue, type Session, type WebContents } from 'electron';
import type { DownloadState } from '../shared/browser';
import { chosenDestination, destinationKind, downloadSource, placeDownload, reserveDownload, safeDownloadName } from './download-path';
import { errorCode } from './json-file';
import { isWebUrl } from './navigation-policy';

interface Owner { owns: (id: number) => boolean; changed: () => void; window: BaseWindow }
/** "Ask where to save": the owner's answer for one transfer. Paths come only from the native dialog. */
type Choice =
  | { phase: 'waiting' | 'choosing' | 'declined' | 'ended' }
  | { phase: 'chosen'; folder: string; name: string; replace: boolean; note: string };
interface Entry {
  owner: number; state: DownloadState; url: string; item?: DownloadItem;
  cleanup?: () => void; retryTimer?: NodeJS.Timeout;
  /** Ask mode: reserved file in the default folder that receives the transfer until it is placed. */
  staging?: string; stagingId?: bigint; transferred?: boolean; choice?: Choice;
}
const managers = new WeakMap<Session, DownloadManager>();
const ASKING = 'Choose where to save this file. The transfer continues meanwhile.';
const DECLINED = 'Save cancelled. No file was kept.';

/** Identity of a regular file, so only the file this manager reserved or received is ever removed. */
function fileId(file: string): bigint | undefined {
  try { const stat = fs.lstatSync(file, { bigint: true }); return stat.isFile() ? stat.ino : undefined; } catch { return undefined; }
}
'''),
    ('src/main/downloads.ts', r'''  private readonly entries = new Map<number, Entry>();
  private nextId = 1;

  static install(session: Session): DownloadManager {
    let manager = managers.get(session);
    if (!manager) { manager = new DownloadManager(session); managers.set(session, manager); }
    return manager;
  }

  private constructor(session: Session) {
''', r'''  private readonly entries = new Map<number, Entry>();
  /** Owners with an open Save As dialog: one at a time per window. */
  private readonly dialogs = new Set<number>();
  private nextId = 1;
  private ask = false;
  /** Last folder chosen in Save As; this run and profile session only. */
  private lastFolder: string | undefined;

  static install(session: Session, kind: 'normal' | 'private' = 'normal'): DownloadManager {
    let manager = managers.get(session);
    if (!manager) { manager = new DownloadManager(session, kind); managers.set(session, manager); }
    return manager;
  }

  private constructor(session: Session, private readonly kind: 'normal' | 'private') {
'''),
    ('src/main/downloads.ts', r'''        status: 'progressing', path: '', detail: '', retryPending: false,
''', r'''        status: 'progressing', path: '', detail: '', retryPending: false, choosing: false,
'''),
    ('src/main/downloads.ts', r'''        entry.state.path = reserveDownload(this.folder, entry.state.name);
        entry.state.name = path.basename(entry.state.path);
        item.setSavePath(entry.state.path);
      } catch (error: unknown) {
        event.preventDefault(); entry.state.status = 'interrupted';
''', r'''        if (this.ask) {
          // As in Chromium, the transfer starts into a reserved staging file while the owner chooses.
          entry.staging = reserveDownload(this.folder, `Unconfirmed ${entry.state.id}.vhpart`);
          entry.stagingId = fileId(entry.staging); entry.choice = { phase: 'waiting' };
          entry.state.choosing = true; entry.state.detail = ASKING;
          item.setSavePath(entry.staging);
        } else {
          entry.state.path = reserveDownload(this.folder, entry.state.name);
          entry.state.name = path.basename(entry.state.path);
          item.setSavePath(entry.state.path);
        }
      } catch (error: unknown) {
        event.preventDefault(); this.discard(entry); entry.choice = undefined; entry.state.choosing = false; entry.state.status = 'interrupted';
'''),
    ('src/main/downloads.ts', r'''        entry.state.detail = status === 'interrupted' ? 'Transfer interrupted. Cancel, then Retry to start again.' : '';
        handlers.changed();
      };
      const done = (_event: Electron.Event, status: string): void => {
        entry.state.received = item.getReceivedBytes(); entry.state.total = item.getTotalBytes();
        entry.state.status = status === 'completed' ? 'completed' : status === 'cancelled' ? 'cancelled' : 'interrupted';
        entry.state.detail = status === 'interrupted' ? 'Transfer failed. Retry starts a new download.' : '';
        cleanup(); handlers.changed();
      };
''', r'''        entry.state.detail = status === 'interrupted' ? 'Transfer interrupted. Cancel, then Retry to start again.' : this.pendingDetail(entry);
        handlers.changed();
      };
      const done = (_event: Electron.Event, status: string): void => {
        entry.state.received = item.getReceivedBytes(); entry.state.total = item.getTotalBytes();
        cleanup();
        if (entry.choice) this.transferEnded(entry, status);
        else {
          entry.state.status = status === 'completed' ? 'completed' : status === 'cancelled' ? 'cancelled' : 'interrupted';
          entry.state.detail = status === 'interrupted' ? 'Transfer failed. Retry starts a new download.' : '';
        }
        handlers.changed();
      };
'''),
    ('src/main/downloads.ts', r'''      item.on('updated', updated); item.once('done', done); handlers.changed();
    });
  }
''', r'''      item.on('updated', updated); item.once('done', done); handlers.changed();
      this.pump(ownerId);
    });
  }

  /** "Ask where to save each file" for this profile session; downloads already started keep their mode. */
  get askWhereToSave(): boolean { return this.ask; }

  setAskWhereToSave(value: boolean): void {
    if (this.ask === value) return;
    this.ask = value;
    for (const owner of this.owners.values()) owner.changed();
  }
'''),
    ('src/main/downloads.ts', r'''      this.owners.delete(owner);
      for (const [id, entry] of this.entries) if (entry.owner === owner) {
        clearTimeout(entry.retryTimer);
        if (entry.item) { const item = entry.item; entry.cleanup?.(); item.cancel(); }
        this.entries.delete(id);
''', r'''      this.owners.delete(owner); this.dialogs.delete(owner);
      for (const [id, entry] of this.entries) if (entry.owner === owner) {
        clearTimeout(entry.retryTimer);
        if (entry.item) { const item = entry.item; entry.cleanup?.(); item.cancel(); }
        // An unanswered or unplaced Save As keeps nothing: the owner never confirmed a destination.
        this.discard(entry);
        this.entries.delete(id);
'''),
    ('src/main/downloads.ts', r'''  private owned(owner: number, id: number): Entry {
''', r'''  /** Opens the next Save As dialog for a window; dialogs never stack. */
  private pump(ownerId: number): void {
    const owner = this.owners.get(ownerId);
    if (!owner || this.dialogs.has(ownerId) || owner.window.isDestroyed()) return;
    const next = [...this.entries.values()].find((entry) => entry.owner === ownerId && entry.choice?.phase === 'waiting');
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
        title: 'Save download as', buttonLabel: 'Save', defaultPath: path.join(this.lastFolder ?? this.folder, name),
        filters: [...(/^[\p{L}\p{N}]{1,16}$/u.test(extension) ? [{ name: `.${extension} file`, extensions: [extension] }] : []), { name: 'All files', extensions: ['*'] }],
        properties: this.kind === 'private' ? ['showOverwriteConfirmation', 'dontAddToRecent'] : ['showOverwriteConfirmation'],
      });
    } catch { result = undefined; }
    // The window may have closed, or the transfer ended, while the dialog was open.
    if (this.entries.get(entry.state.id) !== entry || entry.choice?.phase !== 'choosing') return;
    if (result !== undefined && (result.canceled || !result.filePath)) {
      entry.choice = { phase: 'declined' };
      if (entry.item) entry.item.cancel();
      else { this.discard(entry); entry.state.status = 'cancelled'; entry.state.choosing = false; entry.state.detail = DECLINED; }
      owner.changed(); return;
    }
    entry.choice = this.decide(entry, result?.filePath);
    if (entry.transferred) this.place(entry); else entry.state.detail = this.pendingDetail(entry);
    owner.changed();
  }

  /** Check the dialog's answer; anything unusable falls back to the default folder and says why. */
  private decide(entry: Entry, filePath: string | undefined): Choice {
    const fallback = (reason: string): Choice => ({ phase: 'chosen', folder: this.folder, name: entry.state.name, replace: false, note: `${reason} It is saved in the download folder instead.` });
    if (filePath === undefined) return fallback('The save dialog could not open.');
    try {
      const chosen = chosenDestination(filePath);
      const target = path.join(chosen.folder, chosen.name).toLowerCase();
      // Another transfer's reserved file is never a replace target.
      const reserved = [...this.entries.values()].some((other) => [other.staging, other.item ? other.state.path : undefined].some((file) => file?.toLowerCase() === target));
      const kind = destinationKind(chosen.folder, chosen.name);
      if (kind === 'other' || reserved) return fallback('The chosen name belongs to a folder, a link or another download.');
      this.lastFolder = chosen.folder;
      return { phase: 'chosen', folder: chosen.folder, name: chosen.name, replace: kind === 'file', note: chosen.renamed ? `The name was made safe for Windows: ${chosen.name}.` : '' };
    } catch (error: unknown) {
      return fallback(error instanceof Error && !(error as NodeJS.ErrnoException).code ? error.message : 'The chosen folder is not available.');
    }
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
    entry.state.detail = choice.phase === 'declined' ? DECLINED : status === 'interrupted' ? 'Transfer failed. Retry starts a new download.' : '';
    entry.choice = { phase: choice.phase === 'declined' ? 'declined' : 'ended' };
  }

  private place(entry: Entry): void {
    const choice = entry.choice as Extract<Choice, { phase: 'chosen' }>;
    const notes = [choice.note];
    let placed: ReturnType<typeof placeDownload> | undefined;
    try {
      placed = placeDownload(entry.staging!, choice.folder, choice.name, choice.replace);
      if (placed.replaced) notes.push('It replaced the existing file, as you confirmed.');
      else if (path.basename(placed.path) !== choice.name) notes.push(`A file with that name already exists, so it was saved as ${path.basename(placed.path)}.`);
    } catch (error: unknown) {
      notes.push(`It could not be saved in ${choice.folder} (${errorCode(error)}), so it was kept in the download folder.`);
      try { placed = placeDownload(entry.staging!, this.folder, entry.state.name, false); } catch { placed = undefined; }
    }
    if (placed && !placed.zoneKept) notes.push('Windows could not keep its downloaded-from-the-Internet marking on that drive.');
    entry.state.path = placed?.path ?? entry.staging!; entry.state.name = path.basename(entry.state.path);
    entry.staging = undefined; entry.stagingId = undefined;
    entry.state.status = 'completed'; entry.state.choosing = false; entry.state.detail = notes.filter(Boolean).join(' ');
  }

  /** Remove only the staging file this manager reserved or received; anything that replaced it stays. */
  private discard(entry: Entry): void {
    if (entry.staging && entry.stagingId !== undefined && fileId(entry.staging) === entry.stagingId) {
      try { fs.rmSync(entry.staging); } catch { /* Left visible as an Unconfirmed file. */ }
    }
    entry.staging = undefined; entry.stagingId = undefined;
  }

  private owned(owner: number, id: number): Entry {
'''),
    ('src/main/downloads.ts', r'''      const index = records.findIndex((entry) => !entry.item);
''', r'''      const index = records.findIndex((entry) => !entry.item && !entry.staging);
'''),

    # ---- src/main/profiles.ts: private sessions keep Save As out of Windows' recent list.
    ('src/main/profiles.ts', r'''downloads: DownloadManager.install(session) };''', r'''downloads: DownloadManager.install(session, kind) };'''),

    # ---- src/shared/browser.ts: exact boolean command and state fields.
    ('src/shared/browser.ts', r'''  | { action: 'bookmark-import-confirm'; token: string }
''', r'''  | { action: 'bookmark-import-confirm'; token: string }
  | { action: 'download-ask'; enabled: boolean }
'''),
    ('src/shared/browser.ts', r'''  path: string; detail: string; retryPending: boolean; active?: boolean;
}
''', r'''  path: string; detail: string; retryPending: boolean; active?: boolean;
  /** Ask mode: waiting for the owner's Save As answer; `path` stays empty until the file is placed. */
  choosing: boolean;
}
'''),
    ('src/shared/browser.ts', r'''  downloads: DownloadState[]; downloadFolder: string; downloadsPanelOpen: boolean;
''', r'''  downloads: DownloadState[]; downloadFolder: string; downloadsPanelOpen: boolean;
  /** "Ask where to save each file" for this window's profile. */
  downloadAsk: boolean;
'''),
    ('src/shared/browser.ts', r'''    case 'activate': case 'close': case 'download-cancel': case 'download-retry': case 'download-reveal':
''', r'''    case 'download-ask':
      if (keys === 'action,enabled' && typeof record['enabled'] === 'boolean') return { action: 'download-ask', enabled: record['enabled'] };
      break;
    case 'activate': case 'close': case 'download-cancel': case 'download-retry': case 'download-reveal':
'''),

    # ---- src/main/browser-shell.ts: owner window, state and the toggle command.
    ('src/main/browser-shell.ts', r'''{ owns: (id) => this.tabs.has(id), changed: () => this.schedulePublish() });''',
     r'''{ owns: (id) => this.tabs.has(id), changed: () => this.schedulePublish(), window: this.window });'''),
    ('src/main/browser-shell.ts', r'''downloadFolder: this.profile.downloads.folder, downloadsPanelOpen: panel === 'downloads',
''', r'''downloadFolder: this.profile.downloads.folder, downloadsPanelOpen: panel === 'downloads',
      downloadAsk: this.profile.downloads.askWhereToSave,
'''),
    ('src/main/browser-shell.ts', r'''      case 'download-reveal': this.profile.downloads.reveal(this.downloadOwner, command.id); break;
''', r'''      case 'download-reveal': this.profile.downloads.reveal(this.downloadOwner, command.id); break;
      case 'download-ask':
        // Applies to downloads that start from now on; only the normal profile saves the choice.
        this.profile.downloads.setAskWhereToSave(command.enabled); this.preferences?.update({ askDownloadDestination: command.enabled }); break;
'''),

    # ---- src/main/main.ts: apply the saved choice before the first window.
    ('src/main/main.ts', r'''  applyShieldPreferences(profile, preferences);
''', r'''  applyShieldPreferences(profile, preferences);
  profile.downloads.setAskWhereToSave(preferences.values.askDownloadDestination);
'''),

    # ---- src/main/preferences.ts: schema 2 with a backup-preserving schema-1 migration.
    ('src/main/preferences.ts', r''' * - A file from a newer schema is left untouched, and nothing is saved in that run.
 */''', r''' * - A file from a newer schema is left untouched, and nothing is saved in that run.
 * - Schema 2 (Phase 3d) adds "Ask where to save each file". A schema-1 file loads with it off
 *   and is not rewritten on load; the first save writes schema 2 and keeps the schema-1 file
 *   as `preferences.backup.json`. Older builds treat schema 2 as newer and leave it untouched.
 */'''),
    ('src/main/preferences.ts', r'''export const PREFERENCES_SCHEMA = 1;
''', r'''export const PREFERENCES_SCHEMA = 2;
'''),
    ('src/main/preferences.ts', r'''const KEYS = ['schema', 'searchProvider', 'shieldMode', 'siteExceptions'];
''', r'''const KEYS_V1 = ['schema', 'searchProvider', 'shieldMode', 'siteExceptions'];
const KEYS = [...KEYS_V1, 'askDownloadDestination'];
'''),
    ('src/main/preferences.ts', r'''  readonly siteExceptions: readonly string[];
}

export const DEFAULT_PREFERENCES: Preferences = freeze('duckduckgo', 'balanced', []);
''', r'''  readonly siteExceptions: readonly string[];
  /** Ask where to save each download (schema 2). */
  readonly askDownloadDestination: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = freeze('duckduckgo', 'balanced', [], false);
'''),
    ('src/main/preferences.ts', r'''function freeze(searchProvider: SearchProvider, shieldMode: ShieldMode, siteExceptions: readonly string[]): Preferences {
  return Object.freeze({ searchProvider, shieldMode, siteExceptions: Object.freeze([...siteExceptions]) });
}''', r'''function freeze(searchProvider: SearchProvider, shieldMode: ShieldMode, siteExceptions: readonly string[], askDownloadDestination: boolean): Preferences {
  return Object.freeze({ searchProvider, shieldMode, siteExceptions: Object.freeze([...siteExceptions]), askDownloadDestination });
}'''),
    ('src/main/preferences.ts', r'''  return read.kind === 'ok' ? { kind: 'ok', parsed: parseVersion1(read.record) } : read;
}

function parseVersion1(record: Record<string, unknown>): Parsed {
  const problems: string[] = [];
  const unknown = Object.keys(record).filter((key) => !KEYS.includes(key)).length;
''', r'''  return read.kind === 'ok' ? { kind: 'ok', parsed: parseRecord(read.record) } : read;
}

/** Schema 1 has no download choice: it is read as Ask off, which is not a problem to repair. */
function parseRecord(record: Record<string, unknown>): Parsed {
  const problems: string[] = [];
  const legacy = record['schema'] === 1;
  const unknown = Object.keys(record).filter((key) => !(legacy ? KEYS_V1 : KEYS).includes(key)).length;
'''),
    ('src/main/preferences.ts', r'''    if (dropped > 0) problems.push(`${dropped} invalid, duplicate or excess site exception(s) dropped`);
  }
  return { values: freeze(searchProvider, shieldMode, [...sites].sort()), problems };
''', r'''    if (dropped > 0) problems.push(`${dropped} invalid, duplicate or excess site exception(s) dropped`);
  }
  const ask = legacy ? false : record['askDownloadDestination'];
  if (typeof ask !== 'boolean') problems.push('download location choice reset to the download folder');
  return { values: freeze(searchProvider, shieldMode, [...sites].sort(), ask === true), problems };
'''),
    ('src/main/preferences.ts', r'''Defaults are in use: Balanced protection, no site exceptions, DuckDuckGo search.''',
     r'''Defaults are in use: Balanced protection, no site exceptions, DuckDuckGo search, downloads saved without asking.'''),
    ('src/main/preferences.ts', r'''    if (next.shieldMode !== 'balanced' && next.shieldMode !== 'strict') throw new Error('Invalid Shield mode');
    const sites = [...new Set(next.siteExceptions)].filter(isSiteKey).sort().slice(0, MAX_SAVED_EXCEPTIONS);
    this.current = freeze(next.searchProvider, next.shieldMode, sites);
''', r'''    if (next.shieldMode !== 'balanced' && next.shieldMode !== 'strict') throw new Error('Invalid Shield mode');
    if (typeof next.askDownloadDestination !== 'boolean') throw new Error('Invalid download choice');
    const sites = [...new Set(next.siteExceptions)].filter(isSiteKey).sort().slice(0, MAX_SAVED_EXCEPTIONS);
    this.current = freeze(next.searchProvider, next.shieldMode, sites, next.askDownloadDestination);
'''),
    ('src/main/preferences.ts', r'''        shieldMode: this.current.shieldMode, siteExceptions: this.current.siteExceptions },
''', r'''        shieldMode: this.current.shieldMode, siteExceptions: this.current.siteExceptions, askDownloadDestination: this.current.askDownloadDestination },
'''),

    # ---- Trusted UI: toggle, honest note, row state.
    ('src/ui/index.html', r'''    <p id="download-folder" class="muted"></p>
''', r'''    <p id="download-folder" class="muted"></p>
    <label class="case-option"><input id="download-ask" type="checkbox"> Ask where to save each file</label>
    <p id="download-ask-note" class="muted" role="status"></p>
'''),
    ('src/ui/browser.ts', r'''element('downloads-close').addEventListener('click', () => { void command({ action: 'downloads-panel', open: false }); });
''', r'''element('downloads-close').addEventListener('click', () => { void command({ action: 'downloads-panel', open: false }); });
element<HTMLInputElement>('download-ask').addEventListener('change', (event) => {
  void command({ action: 'download-ask', enabled: (event.target as HTMLInputElement).checked });
});
'''),
    ('src/ui/browser.ts', r'''  element('download-folder').textContent = `Saved to: ${state.downloadFolder}`;
''', r'''  element('download-folder').textContent = `${state.downloadAsk ? 'Default folder' : 'Saved to'}: ${state.downloadFolder}`;
  element<HTMLInputElement>('download-ask').checked = state.downloadAsk;
  element('download-ask-note').textContent = state.downloadAsk
    ? `Windows asks where to save each new download and before replacing a file. The transfer continues meanwhile; cancelling keeps nothing. ${state.preferences.saved ? 'Saved for this profile.' : 'Applies for this run; not saved.'}`
    : 'New downloads go to this folder. An existing name gets a number; nothing is replaced.';
'''),
    ('src/ui/browser.ts', r'''    label('progress', `${download.status} · ''', r'''    label('progress', `${download.choosing ? `${download.active ? 'progressing' : 'transfer finished'} · destination not chosen` : download.status} · '''),
    ('src/ui/browser.ts', r'''    row.querySelector<HTMLButtonElement>('[data-action="download-reveal"]')!.hidden = download.status !== 'completed';
''', r'''    row.querySelector<HTMLButtonElement>('[data-action="download-reveal"]')!.hidden = download.status !== 'completed' || download.choosing || !download.path;
'''),

    # ---- package.json: the new native Save As suite runs in the full chain.
    ('package.json', r'''    "test:import": "electron out/test/import/run.js",
''', r'''    "test:import": "electron out/test/import/run.js",
    "test:save-as": "electron out/test/save-as/run.js",
'''),
    ('package.json', r'''npm run test:import && npm run test:instance",''', r'''npm run test:import && npm run test:save-as && npm run test:instance",'''),

    # ---- Unit tests: schema 2 expectations, migration, Save As validation and placement.
    ('test/unit/preferences.test.ts', r'''  assert.equal(store.update({ searchProvider: 'bing' }), true);
  assert.deepEqual(read(mainFile(directory)), { schema: 1, searchProvider: 'bing', shieldMode: 'balanced', siteExceptions: [] });
  assert.equal(fs.existsSync(backupFile(directory)), false);
  assert.equal(store.update({ shieldMode: 'strict', siteExceptions: ['example.com', 'bbc.co.uk', 'example.com'] }), true);
  assert.deepEqual(read(mainFile(directory)), { schema: 1, searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['bbc.co.uk', 'example.com'] });
  assert.deepEqual(read(backupFile(directory)), { schema: 1, searchProvider: 'bing', shieldMode: 'balanced', siteExceptions: [] });
''', r'''  assert.equal(store.update({ searchProvider: 'bing' }), true);
  assert.deepEqual(read(mainFile(directory)), { schema: 2, searchProvider: 'bing', shieldMode: 'balanced', siteExceptions: [], askDownloadDestination: false });
  assert.equal(fs.existsSync(backupFile(directory)), false);
  assert.equal(store.update({ shieldMode: 'strict', siteExceptions: ['example.com', 'bbc.co.uk', 'example.com'] }), true);
  assert.deepEqual(read(mainFile(directory)), { schema: 2, searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['bbc.co.uk', 'example.com'], askDownloadDestination: false });
  assert.deepEqual(read(backupFile(directory)), { schema: 2, searchProvider: 'bing', shieldMode: 'balanced', siteExceptions: [], askDownloadDestination: false });
'''),
    ('test/unit/preferences.test.ts', r'''  assert.deepEqual(reopened.values, { searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['bbc.co.uk', 'example.com'] });
  assert.equal(reopened.notice, '');
});
''', r'''  assert.deepEqual(reopened.values, { searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['bbc.co.uk', 'example.com'], askDownloadDestination: false });
  assert.equal(reopened.notice, '');
});

test('a schema-1 file loads with Ask off; the first save writes schema 2 and keeps schema 1 as the backup', () => {
  const directory = folder();
  write(directory, VALID);
  const original = fs.readFileSync(mainFile(directory));
  const store = PreferenceStore.open(directory);
  assert.equal(store.outcome, 'loaded');
  assert.equal(store.notice, '');
  assert.deepEqual(store.values, { searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['bbc.co.uk', 'example.com'], askDownloadDestination: false });
  assert.deepEqual(fs.readFileSync(mainFile(directory)), original); // loading never rewrites
  assert.equal(store.update({ askDownloadDestination: true }), true);
  assert.deepEqual(read(mainFile(directory)), { schema: 2, searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['bbc.co.uk', 'example.com'], askDownloadDestination: true });
  assert.deepEqual(fs.readFileSync(backupFile(directory)), original);
  assert.equal(PreferenceStore.open(directory).values.askDownloadDestination, true);
  // A damaged schema-2 file recovers from the schema-1 backup with Ask off.
  write(directory, '{"schema":2,');
  const restored = PreferenceStore.open(directory);
  assert.equal(restored.outcome, 'restored-backup');
  assert.equal(restored.values.shieldMode, 'strict');
  assert.equal(restored.values.askDownloadDestination, false);
  // An invalid choice is repaired to the default folder; Ask is never a schema-1 key.
  for (const [record, problem] of [[{ ...VALID, schema: 2, askDownloadDestination: 'C:\\Windows' }, /download location choice reset/], [{ ...VALID, askDownloadDestination: true }, /unknown setting/]] as const) {
    const other = folder(); write(other, record);
    const repaired = PreferenceStore.open(other);
    assert.equal(repaired.outcome, 'repaired');
    assert.equal(repaired.values.askDownloadDestination, false);
    assert.match(repaired.notice, problem);
  }
  assert.throws(() => store.update({ askDownloadDestination: 'yes' as unknown as boolean }), /Invalid download choice/);
});
'''),
    ('test/unit/preferences.test.ts', r'''  assert.deepEqual(store.values, { searchProvider: 'duckduckgo', shieldMode: 'balanced', siteExceptions: ['example.com'] });
''', r'''  assert.deepEqual(store.values, { searchProvider: 'duckduckgo', shieldMode: 'balanced', siteExceptions: ['example.com'], askDownloadDestination: false });
'''),
    ('test/unit/preferences.test.ts', r'''  assert.deepEqual(read(mainFile(directory)), { schema: 1, searchProvider: 'duckduckgo', shieldMode: 'balanced', siteExceptions: ['example.com'] });
''', r'''  assert.deepEqual(read(mainFile(directory)), { schema: 2, searchProvider: 'duckduckgo', shieldMode: 'balanced', siteExceptions: ['example.com'], askDownloadDestination: false });
'''),
    ('test/unit/preferences.test.ts', r'''  assert.deepEqual(reopened.values, { searchProvider: 'bing', shieldMode: 'balanced', siteExceptions: ['example.com'] });
''', r'''  assert.deepEqual(reopened.values, { searchProvider: 'bing', shieldMode: 'balanced', siteExceptions: ['example.com'], askDownloadDestination: false });
'''),
    ('test/unit/preferences.test.ts', r'''  assert.deepEqual(read(mainFile(directory)), { schema: 1, searchProvider: 'bing', shieldMode: 'balanced', siteExceptions: ['example.com'] });
''', r'''  assert.deepEqual(read(mainFile(directory)), { schema: 2, searchProvider: 'bing', shieldMode: 'balanced', siteExceptions: ['example.com'], askDownloadDestination: false });
'''),
    ('test/unit/preferences.test.ts', r'''    assert.deepEqual(read(mainFile(directory)), { schema: 1, searchProvider: 'duckduckgo', shieldMode: 'balanced', siteExceptions: [] });
''', r'''    assert.deepEqual(read(mainFile(directory)), { schema: 2, searchProvider: 'duckduckgo', shieldMode: 'balanced', siteExceptions: [], askDownloadDestination: false });
'''),
    ('test/unit/preferences.test.ts', r'''  const future = JSON.stringify({ schema: 2, searchProvider: 'bing', newThing: true });
''', r'''  const future = JSON.stringify({ schema: 3, searchProvider: 'bing', newThing: true });
'''),
    ('test/unit/preferences.test.ts', r'''  assert.match(store.notice, /newer VOID HORIZON \(schema 2\)/);
''', r'''  assert.match(store.notice, /newer VOID HORIZON \(schema 3\)/);
'''),
    ('test/preferences/run.ts', r'''    assert.deepEqual(saved(), { schema: 1, searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['site.localhost'] });
''', r'''    assert.deepEqual(saved(), { schema: 2, searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['site.localhost'], askDownloadDestination: false });
'''),
    ('test/unit/download-path.test.ts', r'''import { downloadSource, reserveDownload, safeDownloadName } from '../../src/main/download-path';
''', r'''import { chosenDestination, destinationKind, downloadSource, placeDownload, reserveDownload, safeDownloadName } from '../../src/main/download-path';
'''),
    ('test/unit/download-path.test.ts', r'''  assert.throws(() => parseCommand({ action: 'downloads-panel', open: 'true' }));
});
''', r'''  assert.throws(() => parseCommand({ action: 'downloads-panel', open: 'true' }));
  assert.deepEqual(parseCommand({ action: 'download-ask', enabled: true }), { action: 'download-ask', enabled: true });
  for (const payload of [{ action: 'download-ask' }, { action: 'download-ask', enabled: 'true' }, { action: 'download-ask', enabled: true, path: 'C:\\Windows' }, { action: 'download-ask', enabled: false, folder: 'C:\\' }])
    assert.throws(() => parseCommand(payload));
});

test('Save As answers must be drive-letter paths in existing folders; names are made safe', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-save-as-'));
  const real = fs.realpathSync(root);
  assert.deepEqual(chosenDestination(path.join(root, 'report.txt')), { folder: real, name: 'report.txt', renamed: false });
  assert.deepEqual(chosenDestination(path.join(root, 'evil.txt:Zone.Identifier')), { folder: real, name: 'evil.txt_Zone.Identifier', renamed: true });
  assert.equal(chosenDestination(path.join(root, 'sub', '..', 'CON.txt')).name, '_CON.txt');
  for (const bad of ['', 'report.txt', '..\\report.txt', '\\\\server\\share\\report.txt', '\\\\?\\C:\\report.txt', '\\\\.\\PhysicalDrive0',
    path.join(root, 'missing', 'report.txt'), path.join(root, 'bell\u0007.txt'), `C:\\${'x'.repeat(5000)}`])
    assert.throws(() => chosenDestination(bad), Error, bad);
});

test('placing a finished download never overwrites without consent and keeps the Windows zone marking', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-place-'));
  const staging = path.join(root, 'staging'); const target = path.join(root, 'target');
  fs.mkdirSync(staging); fs.mkdirSync(target);
  const zone = '[ZoneTransfer]\r\nZoneId=3\r\n';
  const stage = (name: string, body: string): string => {
    const file = path.join(staging, name); fs.writeFileSync(file, body); fs.writeFileSync(`${file}:Zone.Identifier`, zone); return file;
  };
  const zoneOf = (file: string): string => fs.readFileSync(`${file}:Zone.Identifier`, 'utf8');
  fs.writeFileSync(path.join(target, 'report.txt'), 'owner file');
  // Same volume without consent: the file moves under a numbered name; the owner's file stays.
  const linked = placeDownload(stage('Unconfirmed 1.vhpart', 'one'), target, 'report.txt', false);
  assert.deepEqual([path.basename(linked.path), linked.replaced, linked.zoneKept], ['report (1).txt', false, true]);
  assert.equal(fs.readFileSync(path.join(target, 'report.txt'), 'utf8'), 'owner file');
  assert.equal(zoneOf(linked.path), zone);
  // Cross-volume path: exclusive copy, zone marking checked, source removed.
  const copied = placeDownload(stage('Unconfirmed 2.vhpart', 'two'), target, 'report.txt', false, true);
  assert.deepEqual([path.basename(copied.path), copied.replaced, copied.zoneKept], ['report (2).txt', false, true]);
  assert.equal(zoneOf(copied.path), zone);
  assert.deepEqual(fs.readdirSync(staging), []);
  // Windows' overwrite prompt confirmed: only then is a regular file replaced.
  for (const copy of [false, true]) {
    const replaced = placeDownload(stage('Unconfirmed 3.vhpart', `three ${copy}`), target, 'report.txt', true, copy);
    assert.deepEqual([path.basename(replaced.path), replaced.replaced, replaced.zoneKept], ['report.txt', true, true]);
    assert.equal(fs.readFileSync(replaced.path, 'utf8'), `three ${copy}`);
    assert.equal(zoneOf(replaced.path), zone);
  }
  assert.deepEqual(fs.readdirSync(staging), []);
  fs.mkdirSync(path.join(target, 'folder.txt'));
  const source = stage('Unconfirmed 4.vhpart', 'four');
  assert.throws(() => placeDownload(source, target, 'folder.txt', true), /no longer a regular file/);
  assert.equal(fs.readFileSync(source, 'utf8'), 'four'); // nothing lost on refusal
  const fresh = placeDownload(source, target, 'new.txt', true); // the confirmed file vanished meanwhile
  assert.deepEqual([path.basename(fresh.path), fresh.replaced], ['new.txt', false]);
  assert.deepEqual([destinationKind(target, 'new.txt'), destinationKind(target, 'folder.txt'), destinationKind(target, 'absent.txt')], ['file', 'other', 'absent']);
});
'''),
]

apply('phase3d_save_as', HUNKS)
