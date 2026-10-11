/**
 * Normal-profile bookmarks (Phase 2c): `<userData>/bookmarks.json`, schema 1.
 *
 * - Only explicit user choices are stored: the URL and title of a page the user
 *   bookmarked. Private windows never receive a store.
 * - Every entry is validated on load (HTTP/HTTPS, no credentials, bounded lengths,
 *   control characters removed from titles); invalid entries are dropped and explained.
 * - Writes are atomic and keep the replaced valid file as `bookmarks.backup.json`.
 *   A damaged file is copied aside before recovery to the backup or an empty list.
 * - A newer schema is left untouched and nothing is saved in that run.
 */
import path from 'node:path';
import { requiresSeparateNetwork } from './address';
import { readVersionedJson, setAside, writeJsonAtomic, errorCode } from './json-file';

export const BOOKMARKS_FILE = 'bookmarks.json';
export const BOOKMARKS_BACKUP = 'bookmarks.backup.json';
const SCHEMA = 1;
// 5000 entries fit even with 2048-character canonical URLs (ASCII, <=2 JSON bytes
// per character), 300-code-point titles (<=6 JSON/UTF-8 bytes per code point),
// timestamps and formatting. Keep reads bounded and enforce this cap before writes.
export const LIBRARY_MAX_BYTES = 32 * 1024 * 1024;
const MAX_BYTES = LIBRARY_MAX_BYTES;
export const MAX_BOOKMARKS = 5000;
export const MAX_URL = 2048;
export const MAX_TITLE = 300;

export interface Bookmark { readonly id: number; readonly url: string; readonly title: string; readonly addedAt: number }

/** A URL a library entry may hold: HTTP(S), no credentials, bounded. Undefined otherwise. */
export function libraryUrl(raw: string): string | undefined {
  let url: URL;
  try { url = new URL(raw); } catch { return undefined; }
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') || url.username || url.password) return undefined;
  return url.href.length <= MAX_URL ? url.href : undefined;
}

/** Page titles are hostile: strip control/format characters and bound the length. */
export function libraryTitle(raw: unknown, url: string): string {
  const title = typeof raw === 'string' ? raw.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim() : '';
  return [...(title || url)].slice(0, MAX_TITLE).join('');
}

export class BookmarkStore {
  private readonly items: Bookmark[] = [];
  private readonly notes: string[] = [];
  private writeError = '';
  private nextId = 1;

  private constructor(readonly directory: string, private readonly readOnly: boolean, private onDiskValid: boolean) {}

  /** Never throws for file problems; recovers and explains. */
  static open(directory: string): BookmarkStore {
    const file = path.join(directory, BOOKMARKS_FILE);
    const main = readVersionedJson(file, MAX_BYTES, SCHEMA);
    if (main.kind === 'missing') return new BookmarkStore(directory, false, false);
    if (main.kind === 'newer') {
      const store = new BookmarkStore(directory, true, false);
      store.notes.push(`Bookmarks were saved by a newer VOID HORIZON (schema ${main.schema}). They were left unchanged and are not shown; changes in this session are not saved.`);
      return store;
    }
    if (main.kind === 'ok') {
      const store = new BookmarkStore(directory, false, true);
      const dropped = store.load(main.record);
      if (dropped === undefined) return store;
      const aside = setAside(directory, file, 'bookmarks', 'repaired', 'original');
      const repaired = new BookmarkStore(directory, !aside.ok, false);
      repaired.load(main.record);
      repaired.notes.push(`${dropped} invalid or excess bookmark(s) were ignored.${aside.note}`);
      repaired.persist();
      return repaired;
    }
    const aside = main.regular ? setAside(directory, file, 'bookmarks', 'unreadable', 'unreadable') : { ok: true, note: '' };
    const backup = readVersionedJson(path.join(directory, BOOKMARKS_BACKUP), MAX_BYTES, SCHEMA);
    const store = new BookmarkStore(directory, !aside.ok, false);
    if (backup.kind === 'ok') {
      store.load(backup.record);
      store.notes.push(`Bookmarks could not be read (${main.reason}). The previous saved copy was restored.${aside.note}`);
    } else {
      store.notes.push(`Bookmarks could not be read (${main.reason}) and no usable backup exists. The bookmark list is empty.${aside.note}`);
    }
    store.persist();
    return store;
  }

  /** Load entries; returns the number dropped, or undefined when the file was fully valid. */
  private load(record: Record<string, unknown>): number | undefined {
    const entries = record['bookmarks'];
    let dropped = Object.keys(record).some((key) => key !== 'schema' && key !== 'bookmarks') ? 1 : 0;
    if (!Array.isArray(entries)) return dropped + 1;
    const seen = new Set<string>();
    for (const entry of entries as unknown[]) {
      const item = typeof entry === 'object' && entry !== null ? entry as Record<string, unknown> : {};
      const url = typeof item['url'] === 'string' ? libraryUrl(item['url']) : undefined;
      const addedAt = item['addedAt'];
      if (url === undefined || url !== item['url'] || seen.has(url) || this.items.length >= MAX_BOOKMARKS
        || typeof addedAt !== 'number' || !Number.isSafeInteger(addedAt) || addedAt < 0
        || typeof item['title'] !== 'string' || libraryTitle(item['title'], url) !== item['title']) { dropped += 1; continue; }
      seen.add(url);
      this.items.push({ id: this.nextId++, url, title: item['title'], addedAt });
    }
    return dropped === 0 ? undefined : dropped;
  }

  get persistent(): boolean { return !this.readOnly && this.writeError === ''; }
  get notice(): string { return [...this.notes, this.writeError].filter(Boolean).join(' '); }
  get size(): number { return this.items.length; }

  /** Newest first. */
  list(): Bookmark[] { return [...this.items].reverse(); }

  has(url: string): boolean { return this.items.some((item) => item.url === url); }

  find(id: number): Bookmark | undefined { return this.items.find((item) => item.id === id); }

  /** Add or remove the bookmark for a page. Returns whether it is bookmarked afterwards. */
  toggle(rawUrl: string, rawTitle: string, now = Date.now()): boolean {
    const url = libraryUrl(rawUrl);
    if (url === undefined) throw new Error('Only HTTP and HTTPS pages without credentials can be bookmarked');
    const index = this.items.findIndex((item) => item.url === url);
    if (index >= 0) { this.items.splice(index, 1); this.persist(); return false; }
    if (this.items.length >= MAX_BOOKMARKS) throw new Error(`At most ${MAX_BOOKMARKS} bookmarks are kept`);
    this.items.push({ id: this.nextId++, url, title: libraryTitle(rawTitle, url), addedAt: now });
    this.persist();
    return true;
  }

  remove(id: number): void {
    const index = this.items.findIndex((item) => item.id === id);
    if (index < 0) throw new Error('Unknown bookmark');
    this.items.splice(index, 1);
    this.persist();
  }

  /** All-or-nothing import: publish memory/IDs only after the atomic disk write succeeds. */
  importEntries(entries: readonly { url: string; title: string }[], now = Date.now()): number {
    if (!this.persistent) throw new Error('Bookmarks cannot currently be saved. Nothing was imported.');
    const next = [...this.items]; const seen = new Set(next.map((item) => item.url));
    let nextId = this.nextId;
    for (const entry of entries) {
      const url = libraryUrl(entry.url);
      if (!url || url !== entry.url || requiresSeparateNetwork(new URL(url).hostname) || libraryTitle(entry.title, url) !== entry.title)
        throw new Error('Invalid bookmark in import. Nothing was imported.');
      if (seen.has(url)) continue;
      seen.add(url); next.push({ id: nextId++, url, title: entry.title, addedAt: now });
      if (next.length > MAX_BOOKMARKS) throw new Error('Import would exceed 5000 bookmarks. Nothing was imported.');
    }
    const added = next.length - this.items.length;
    if (!added) return 0;
    const data = { schema: SCHEMA, bookmarks: next.map(({ url, title, addedAt }) => ({ url, title, addedAt })) };
    if (Buffer.byteLength(JSON.stringify(data, null, 2) + '\n', 'utf8') > MAX_BYTES)
      throw new Error('Import exceeds the saved bookmark file size limit. Nothing was imported.');
    try {
      writeJsonAtomic(path.join(this.directory, BOOKMARKS_FILE), data,
        this.onDiskValid ? path.join(this.directory, BOOKMARKS_BACKUP) : undefined, MAX_BYTES);
    } catch (error: unknown) { throw new Error(`Bookmarks could not be imported (${errorCode(error)}). Nothing was imported.`, { cause: error }); }
    this.items.splice(0, this.items.length, ...next); this.nextId = nextId; this.onDiskValid = true;
    return added;
  }

  private persist(): boolean {
    if (this.readOnly) return false;
    try {
      writeJsonAtomic(path.join(this.directory, BOOKMARKS_FILE),
        { schema: SCHEMA, bookmarks: this.items.map(({ url, title, addedAt }) => ({ url, title, addedAt })) },
        this.onDiskValid ? path.join(this.directory, BOOKMARKS_BACKUP) : undefined, MAX_BYTES);
      this.onDiskValid = true;
      this.writeError = '';
      return true;
    } catch (error: unknown) {
      this.writeError = `Bookmarks could not be saved (${errorCode(error)}). Changes apply to this session only.`;
      return false;
    }
  }
}
