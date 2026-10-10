/** Normal-profile tab recovery. No private store, navigation stacks, forms or media state. */
import path from 'node:path';
import { libraryTitle } from './bookmarks';
import { errorCode, readVersionedJson, setAside, writeJsonAtomic } from './json-file';
import { isAllowedTopLevelNavigation } from './navigation-policy';

export const SESSION_FILE = 'session.json';
export const MAX_SESSION_TABS = 100;
export const SESSION_SAVE_DELAY_MS = 250;
const MAX_BYTES = 2 * 1024 * 1024;
export interface SavedTab { readonly url: string; readonly title: string }
export interface SavedSession { readonly tabs: readonly SavedTab[]; readonly activeIndex: number }
const empty = (): SavedSession => ({ tabs: [], activeIndex: 0 });

/** Restoration never searches, launches a protocol, or writes URL credentials. */
export function sessionUrl(raw: string): string | undefined {
  if (raw.length > 4096 || !isAllowedTopLevelNavigation(raw)) return undefined;
  const url = new URL(raw);
  if (url.username || url.password || url.href.length > 4096) return undefined;
  return url.href;
}

function decode(record: Record<string, unknown>): SavedSession | undefined {
  const tabs = record['tabs']; const active = record['activeIndex'];
  if (Object.keys(record).sort().join(',') !== 'activeIndex,schema,tabs' || record['schema'] !== 1
    || !Array.isArray(tabs) || tabs.length === 0 || tabs.length > MAX_SESSION_TABS
    || typeof active !== 'number' || !Number.isSafeInteger(active) || active < 0 || active >= tabs.length) return undefined;
  const entries: SavedTab[] = [];
  for (const value of tabs as unknown[]) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
    const tab = value as Record<string, unknown>;
    if (Object.keys(tab).sort().join(',') !== 'title,url' || typeof tab['url'] !== 'string'
      || sessionUrl(tab['url']) !== tab['url'] || typeof tab['title'] !== 'string'
      || libraryTitle(tab['title'], tab['url']) !== tab['title']) return undefined;
    entries.push({ url: tab['url'], title: tab['title'] });
  }
  return { tabs: entries, activeIndex: active };
}

export class SessionStore {
  private value: SavedSession = empty();
  private readonly notes: string[] = [];
  private writeError = '';
  private dirty = false;
  private timer: NodeJS.Timeout | undefined;
  private readonly observers = new Set<() => void>();

  private constructor(readonly directory: string, private readonly readOnly: boolean) {}

  static open(directory: string): SessionStore {
    const file = path.join(directory, SESSION_FILE);
    const read = readVersionedJson(file, MAX_BYTES, 1);
    if (read.kind === 'missing') return new SessionStore(directory, false);
    if (read.kind === 'newer') {
      const store = new SessionStore(directory, true);
      store.notes.push(`Saved tabs use a newer VOID HORIZON (schema ${read.schema}). The file is unchanged; tabs are not restored or saved in this run.`);
      return store;
    }
    const decoded = read.kind === 'ok' ? decode(read.record) : undefined;
    if (decoded) { const store = new SessionStore(directory, false); store.value = decoded; return store; }
    // A directory or symlink must never be replaced. A damaged regular file is preserved first.
    const regular = read.kind === 'ok' || read.regular;
    const aside = regular ? setAside(directory, file, 'session', 'unreadable', 'saved tabs') : { ok: false, note: ' The path is not a regular file and was left unchanged; tabs are not saved in this run.' };
    const store = new SessionStore(directory, !aside.ok);
    store.notes.push(`Saved tabs could not be restored (${read.kind === 'ok' ? 'invalid tab data' : read.reason}). Starting with one new tab.${aside.note}`);
    return store;
  }

  get snapshot(): SavedSession { return { tabs: this.value.tabs.map((tab) => ({ ...tab })), activeIndex: this.value.activeIndex }; }
  get persistent(): boolean { return !this.readOnly && this.writeError === ''; }
  get notice(): string { return [...this.notes, this.writeError].filter(Boolean).join(' '); }

  addObserver(listener: () => void): () => void {
    this.observers.add(listener);
    return () => { this.observers.delete(listener); };
  }

  /** Snapshot live normal tabs only. Invalid/unpersistable targets become empty tabs. */
  update(tabs: readonly SavedTab[], activeIndex: number): void {
    if (this.readOnly || tabs.length === 0) return;
    const selected = Math.max(0, Math.min(tabs.length - 1, activeIndex));
    // Preserve relative order and the active tab even when the window exceeds the storage cap.
    const start = Math.max(0, selected - MAX_SESSION_TABS + 1);
    const entries = tabs.slice(start, start + MAX_SESSION_TABS).map((tab) => {
      const url = sessionUrl(tab.url) ?? 'about:blank';
      return { url, title: libraryTitle(url === 'about:blank' ? 'New tab' : tab.title, url) };
    });
    const next = { tabs: entries, activeIndex: selected - start };
    if (JSON.stringify(next) === JSON.stringify(this.value)) return;
    this.value = next; this.dirty = true;
    if (this.timer === undefined) this.timer = setTimeout(() => { this.timer = undefined; this.flush(); }, SESSION_SAVE_DELAY_MS);
  }

  /** No backup: closed tabs must not be resurrected from an older copy. */
  flush(): void {
    clearTimeout(this.timer); this.timer = undefined;
    if (this.readOnly || !this.dirty) return;
    const previousError = this.writeError;
    try {
      writeJsonAtomic(path.join(this.directory, SESSION_FILE), { schema: 1, ...this.value });
      this.dirty = false; this.writeError = '';
    } catch (error: unknown) {
      this.writeError = `Tabs could not be saved (${errorCode(error)}). The previous saved tabs remain; this run's changes may not return after restart.`;
    }
    if (previousError !== this.writeError) for (const listener of this.observers) listener();
  }
}
