/**
 * Normal-profile browsing history (Phase 2c): `<userData>/history.json`, schema 1.
 *
 * - Records committed top-level HTTP(S) navigations of normal-profile tabs only, with the
 *   page title. Private windows never receive a store. Credentials are never stored.
 * - Bounded: at most 5000 entries and 90 days. Repeat visits from the same tab to the
 *   same URL update one entry instead of adding duplicates.
 * - Writes are atomic and coalesced (at most one per second, flushed on close). There is
 *   deliberately no backup copy: removed or cleared entries must not linger on disk.
 *   Clear history also deletes any damaged copies set aside earlier.
 * - A damaged file is copied aside and history starts empty, with a notice. A newer
 *   schema is left untouched and nothing is saved in that run.
 */
import fs from 'node:fs';
import path from 'node:path';
import { LIBRARY_MAX_BYTES, libraryTitle, libraryUrl } from './bookmarks';
import { completeBookmark } from './bookmark-completion';
import type { AddressCompletion } from '../shared/browser';
import { asideCopies, errorCode, readVersionedJson, setAside, writeJsonAtomic } from './json-file';

export const HISTORY_FILE = 'history.json';
const SCHEMA = 1;
const MAX_BYTES = LIBRARY_MAX_BYTES;
export const MAX_HISTORY = 5000;
export const HISTORY_DAYS = 90;
const DAY = 24 * 60 * 60 * 1000;
export const SAVE_DELAY_MS = 1000;

export interface HistoryEntry { readonly id: number; readonly url: string; title: string; visitedAt: number }

export class HistoryStore {
  private entries: HistoryEntry[] = [];
  private readonly lastByTab = new Map<number, HistoryEntry>();
  private readonly notes: string[] = [];
  private writeError = '';
  private nextId = 1;
  private timer: NodeJS.Timeout | undefined;
  /** Unsaved changes exist; flush() writes only then. */
  private dirty = false;
  /** A confirmed Clear must retry every saved copy before later visits are written. */
  private clearPending = false;

  private constructor(readonly directory: string, private readonly readOnly: boolean, private readonly now: () => number) {}

  /** Never throws for file problems; recovers to an empty history and explains. */
  static open(directory: string, now: () => number = Date.now): HistoryStore {
    const file = path.join(directory, HISTORY_FILE);
    const main = readVersionedJson(file, MAX_BYTES, SCHEMA);
    if (main.kind === 'missing') return new HistoryStore(directory, false, now);
    if (main.kind === 'newer') {
      const store = new HistoryStore(directory, true, now);
      store.notes.push(`History was saved by a newer VOID HORIZON (schema ${main.schema}). It was left unchanged and is not shown; visits in this session are not saved.`);
      return store;
    }
    if (main.kind === 'ok') {
      const store = new HistoryStore(directory, false, now);
      const dropped = store.load(main.record);
      if (dropped > 0) store.notes.push(`${dropped} invalid history entr${dropped === 1 ? 'y was' : 'ies were'} ignored.`);
      if (dropped > 0 || store.dirty) store.save();
      return store;
    }
    const aside = main.regular ? setAside(directory, file, 'history', 'unreadable', 'unreadable') : { ok: true, note: '' };
    const store = new HistoryStore(directory, !aside.ok, now);
    store.notes.push(`History could not be read (${main.reason}), so it starts empty.${aside.note}${aside.ok && main.regular ? ' Clear history also deletes that copy.' : ''}`);
    store.save();
    return store;
  }

  /** Returns how many stored entries were invalid. Expired or excess entries are pruned silently. */
  private load(record: Record<string, unknown>): number {
    const list = record['entries'];
    if (!Array.isArray(list)) return 1;
    let dropped = 0;
    for (const value of list as unknown[]) {
      const item = typeof value === 'object' && value !== null ? value as Record<string, unknown> : {};
      const url = typeof item['url'] === 'string' ? libraryUrl(item['url']) : undefined;
      const visitedAt = item['visitedAt'];
      if (url === undefined || url !== item['url'] || typeof visitedAt !== 'number' || !Number.isSafeInteger(visitedAt) || visitedAt < 0
        || typeof item['title'] !== 'string' || libraryTitle(item['title'], url) !== item['title']) { dropped += 1; continue; }
      this.entries.push({ id: this.nextId++, url, title: item['title'], visitedAt });
    }
    this.entries.sort((a, b) => a.visitedAt - b.visitedAt);
    this.prune();
    return dropped;
  }

  get persistent(): boolean { return !this.readOnly && this.writeError === ''; }
  get notice(): string { return [...this.notes, this.writeError].filter(Boolean).join(' '); }
  get size(): number { return this.entries.length; }

  /** A committed top-level navigation of a normal-profile tab. Non-web URLs are ignored. */
  record(tabId: number, rawUrl: string, rawTitle = ''): void {
    const url = libraryUrl(rawUrl);
    if (url === undefined) { this.lastByTab.delete(tabId); return; }
    const last = this.lastByTab.get(tabId);
    if (last !== undefined && last.url === url && this.entries.includes(last)) {
      last.visitedAt = this.now();
      this.entries.splice(this.entries.indexOf(last), 1);
      this.entries.push(last);
    } else {
      const entry: HistoryEntry = { id: this.nextId++, url, title: libraryTitle(rawTitle, url), visitedAt: this.now() };
      this.entries.push(entry);
      this.lastByTab.set(tabId, entry);
    }
    this.prune();
    this.schedule();
  }

  /** The tab's current entry gets the page's (sanitized) title. */
  title(tabId: number, rawTitle: string): void {
    const last = this.lastByTab.get(tabId);
    if (last === undefined || !this.entries.includes(last)) return;
    const title = libraryTitle(rawTitle, last.url);
    if (title === last.title) return;
    last.title = title;
    this.schedule();
  }

  /** Drop per-tab bookkeeping for tabs that no longer exist. */
  retainTabs(open: ReadonlySet<number>): void {
    for (const id of this.lastByTab.keys()) if (!open.has(id)) this.lastByTab.delete(id);
  }

  find(id: number): HistoryEntry | undefined { return this.entries.find((entry) => entry.id === id); }

  /** Newest first, matching the query in the title or URL (case-insensitive). */
  search(query: string, limit: number): HistoryEntry[] {
    const needle = query.trim().toLowerCase();
    const results: HistoryEntry[] = [];
    for (let index = this.entries.length - 1; index >= 0 && results.length < limit; index--) {
      const entry = this.entries[index]!;
      if (!needle || entry.title.toLowerCase().includes(needle) || entry.url.toLowerCase().includes(needle)) results.push({ ...entry });
    }
    return results;
  }

  /**
   * Site first (BUG-123). Until the input reaches past the host, only the most recent
   * matching site root is offered, never a deeper page or query, and a host typed
   * exactly as visited stays as typed. Then the most recent matching full URL.
   * No writes or refresh of retention while typing.
   */
  complete(input: string): AddressCompletion | null {
    const oldest = this.now() - HISTORY_DAYS * DAY;
    const site = !/\/./.test(input.replace(/^[a-z][a-z\d+.-]*:\/\//i, ''));
    const typed = input.replace(/\/$/, '').toLowerCase();
    const seen = new Set<string>();
    let best: AddressCompletion | null = null;
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const entry = this.entries[i]!;
      if (entry.visitedAt < oldest) continue;
      let candidate = entry.url;
      if (site) {
        const url = new URL(entry.url);
        const bare = url.origin.slice(url.protocol.length + 2);
        if ([url.origin, bare, bare.replace(/^www\./, '')].includes(typed)) return null;
        candidate = `${url.origin}/`;
      }
      if (best || seen.has(candidate)) continue;
      seen.add(candidate);
      best = completeBookmark(input, [candidate]);
      if (best && !site) return best;
    }
    return best;
  }

  remove(id: number): void {
    const index = this.entries.findIndex((entry) => entry.id === id);
    if (index < 0) throw new Error('Unknown history entry');
    this.entries.splice(index, 1);
    this.dirty = true;
    this.flush();
  }

  /** Remove every entry, the file and any damaged copies set aside earlier. */
  clear(): void {
    clearTimeout(this.timer); this.timer = undefined;
    this.entries = [];
    this.lastByTab.clear();
    this.dirty = false;
    if (this.readOnly) return;
    this.clearPending = true;
    this.flush();
  }

  private clearSavedHistory(): boolean {
    try {
      for (const name of [HISTORY_FILE, ...asideCopies(this.directory, 'history')]) fs.rmSync(path.join(this.directory, name), { force: true });
      this.clearPending = false;
      this.writeError = '';
      this.notes.length = 0;
      return true;
    } catch (error: unknown) {
      this.writeError = `History could not be fully deleted from disk (${errorCode(error)}). Deletion will retry when history is saved or this window closes; old visits may return after restart if it still fails.`;
      return false;
    }
  }

  /** Write now if a save is pending (window close, quit, explicit removal). */
  flush(): void {
    clearTimeout(this.timer); this.timer = undefined;
    if (this.readOnly || this.clearPending && !this.clearSavedHistory()) return;
    if (this.dirty) this.save();
  }

  private schedule(): void {
    this.dirty = true;
    if (this.readOnly || this.timer !== undefined) return;
    this.timer = setTimeout(() => { this.timer = undefined; this.save(); }, SAVE_DELAY_MS);
  }

  private prune(): void {
    const oldest = this.now() - HISTORY_DAYS * DAY;
    const keep = this.entries.filter((entry) => entry.visitedAt >= oldest);
    const retained = keep.slice(Math.max(0, keep.length - MAX_HISTORY));
    if (retained.length !== this.entries.length) this.dirty = true;
    this.entries = retained;
  }

  private save(): void {
    if (this.readOnly || this.clearPending && !this.clearSavedHistory()) return;
    try {
      writeJsonAtomic(path.join(this.directory, HISTORY_FILE),
        { schema: SCHEMA, entries: this.entries.map(({ url, title, visitedAt }) => ({ url, title, visitedAt })) }, undefined, MAX_BYTES);
      this.dirty = false;
      this.writeError = '';
    } catch (error: unknown) {
      this.dirty = true;
      this.writeError = `History could not be saved (${errorCode(error)}). Changes are in memory only; pruned or removed visits may remain on disk.`;
    }
  }
}
