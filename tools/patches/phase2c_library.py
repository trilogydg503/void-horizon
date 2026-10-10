"""Phase 2c: normal-profile bookmarks and history; shared crash-safe JSON helpers.

New files (written directly): src/main/json-file.ts, bookmarks.ts, history.ts and tests.
This script ports preferences.ts onto json-file.ts (same behavior and messages), wires
navigation events, panels, commands and startup. Base: 80e02c9.
"""
from patchlib import apply

UI_LIBRARY = r"""
type LibraryEntryView = BrowserState['library']['bookmarks'][number];
let confirmingClear = false;
let searchTimer: number | undefined;

/** Bookmark and history rows: titles and URLs are hostile text, rendered with textContent only. */
function renderEntries(listId: string, entries: readonly LibraryEntryView[], kind: 'bookmark' | 'history'): void {
  const list = element(listId);
  const wanted = new Set(entries.map((entry) => String(entry.id)));
  for (const child of [...list.children]) if (!wanted.has((child as HTMLElement).dataset['id'] ?? '')) child.remove();
  let previous: Element | null = null;
  for (const entry of entries) {
    let row = list.querySelector<HTMLElement>(`[data-id="${entry.id}"]`);
    if (!row) {
      row = document.createElement('article'); row.dataset['id'] = String(entry.id);
      for (const name of ['name', 'url', 'time']) { const field = document.createElement('p'); field.dataset['field'] = name; row.append(field); }
      const actions = document.createElement('div'); actions.className = 'panel-row';
      for (const [suffix, label] of [['open', 'Open'], ['remove', 'Remove']] as const) {
        const button = document.createElement('button'); button.type = 'button'; button.textContent = label;
        button.dataset['action'] = `${kind}-${suffix}`;
        button.onclick = () => { void command({ action: `${kind}-${suffix}`, id: entry.id }); };
        actions.append(button);
      }
      row.append(actions);
    }
    // Keep server order (newest first) without rebuilding rows.
    if (row.previousElementSibling !== previous || row.parentElement !== list) {
      if (previous) previous.after(row); else list.prepend(row);
    }
    previous = row;
    row.querySelector<HTMLElement>('[data-field="name"]')!.textContent = entry.title;
    row.querySelector<HTMLElement>('[data-field="url"]')!.textContent = entry.url;
    row.querySelector<HTMLElement>('[data-field="time"]')!.textContent = `${kind === 'bookmark' ? 'Added' : 'Visited'} ${new Date(entry.time).toLocaleString()}`;
  }
}

function renderLibrary(state: BrowserState): void {
  const library = state.library;
  const active = state.tabs.find((tab) => tab.id === state.activeId);
  const star = element<HTMLButtonElement>('bookmark');
  star.hidden = !library.available;
  star.disabled = !active || !/^https?:/.test(active.url);
  star.textContent = library.bookmarked ? '★' : '☆';
  star.setAttribute('aria-pressed', String(library.bookmarked));
  star.title = library.bookmarked ? 'Remove bookmark (Ctrl+D)' : 'Bookmark this page (Ctrl+D)';
  star.setAttribute('aria-label', star.title);
  for (const id of ['bookmarks', 'history']) element(id).hidden = !library.available;
  element('bookmarks').setAttribute('aria-expanded', String(state.bookmarksPanelOpen));
  element('history').setAttribute('aria-expanded', String(state.historyPanelOpen));
  element('library-notice').textContent = library.notice;
  element('library-notice').hidden = library.notice === '';
  const saving = library.saved ? 'Saved for this profile.' : 'Not saved: changes last for this run only.';

  const bookmarks = element('bookmarks-panel');
  const openingBookmarks = bookmarks.hidden && state.bookmarksPanelOpen;
  bookmarks.hidden = !state.bookmarksPanelOpen;
  renderEntries('bookmark-list', library.bookmarks, 'bookmark');
  element('bookmarks-empty').hidden = library.bookmarkCount !== 0;
  element('bookmarks-note').textContent = [saving, library.notice].filter(Boolean).join(' ');
  if (openingBookmarks) element('bookmarks-close').focus();

  const history = element('history-panel');
  const openingHistory = history.hidden && state.historyPanelOpen;
  history.hidden = !state.historyPanelOpen;
  if (!state.historyPanelOpen) confirmingClear = false;
  const search = element<HTMLInputElement>('history-search');
  if (document.activeElement !== search) search.value = library.historyQuery;
  renderEntries('history-list', library.history, 'history');
  element('history-summary').textContent = library.historyTotal === 0 ? 'No history saved.'
    : `Showing ${library.history.length} of ${library.historyTotal} visits (newest first). History keeps up to 5000 visits for 90 days.`;
  element<HTMLButtonElement>('history-clear').hidden = confirmingClear || library.historyTotal === 0;
  element('history-confirm').hidden = !confirmingClear;
  element('history-note').textContent = [saving, library.notice].filter(Boolean).join(' ');
  if (openingHistory) search.focus();
}

element('bookmark').addEventListener('click', () => { const tab = activeTab(); if (tab) void command({ action: 'bookmark-toggle', id: tab.id }); });
element('bookmarks').addEventListener('click', () => { void command({ action: 'bookmarks-panel', open: !current?.bookmarksPanelOpen }); });
element('history').addEventListener('click', () => { void command({ action: 'history-panel', open: !current?.historyPanelOpen }); });
element('bookmarks-close').addEventListener('click', () => { void command({ action: 'bookmarks-panel', open: false }); });
element('history-close').addEventListener('click', () => { void command({ action: 'history-panel', open: false }); });
element('history-search').addEventListener('input', (event) => {
  const query = (event.target as HTMLInputElement).value.slice(0, 200);
  clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => { void command({ action: 'history-search', query }); }, 150);
});
element('history-clear').addEventListener('click', () => { confirmingClear = true; if (current) render(current); element('history-clear-confirm').focus(); });
element('history-clear-cancel').addEventListener('click', () => { confirmingClear = false; if (current) render(current); });
element('history-clear-confirm').addEventListener('click', () => { confirmingClear = false; void command({ action: 'history-clear' }); });

horizon.subscribe(render);
"""

PREFS_READ_OLD = """function errorCode(error: unknown): string {
  const code = (error as NodeJS.ErrnoException).code;
  return code ?? (error instanceof Error ? error.message : String(error));
}

function readPreferences(file: string): ReadResult {
  let raw: Buffer;
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile()) return { kind: 'unreadable', reason: 'not a regular file', regular: false };
    if (stat.size > MAX_PREFERENCES_BYTES) return { kind: 'unreadable', reason: `larger than ${MAX_PREFERENCES_BYTES / 1024} KiB`, regular: true };
    raw = fs.readFileSync(file);
  } catch (error: unknown) {
    if (errorCode(error) === 'ENOENT') return { kind: 'missing' };
    return { kind: 'unreadable', reason: `read failed: ${errorCode(error)}`, regular: true };
  }
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
  } catch {
    return { kind: 'unreadable', reason: 'not valid UTF-8 JSON', regular: true };
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return { kind: 'unreadable', reason: 'not a settings object', regular: true };
  const record = data as Record<string, unknown>;
  const schema = record['schema'];
  if (typeof schema !== 'number' || !Number.isSafeInteger(schema) || schema < 1) return { kind: 'unreadable', reason: 'missing or invalid schema version', regular: true };
  if (schema > PREFERENCES_SCHEMA) return { kind: 'newer', schema };
  return { kind: 'ok', parsed: parseVersion1(record) };
}
"""
PREFS_READ_NEW = """function readPreferences(file: string): ReadResult {
  const read = readVersionedJson(file, MAX_PREFERENCES_BYTES, PREFERENCES_SCHEMA);
  return read.kind === 'ok' ? { kind: 'ok', parsed: parseVersion1(read.record) } : read;
}
"""
PREFS_PERSIST_OLD = """    const file = path.join(this.directory, PREFERENCES_FILE);
    const temporary = path.join(this.directory, `${PREFERENCES_FILE}.${process.pid}.tmp`);
    const body = `${JSON.stringify({ schema: PREFERENCES_SCHEMA, searchProvider: this.current.searchProvider,
      shieldMode: this.current.shieldMode, siteExceptions: this.current.siteExceptions }, null, 2)}\\n`;
    try {
      fs.mkdirSync(this.directory, { recursive: true });
      const handle = fs.openSync(temporary, 'w');
      try { fs.writeFileSync(handle, body, 'utf8'); fs.fsyncSync(handle); } finally { fs.closeSync(handle); }
      if (this.onDiskValid) {
        // The file being replaced was valid: keep it as the last known-good copy.
        try { fs.copyFileSync(file, path.join(this.directory, PREFERENCES_BACKUP)); }
        catch (error: unknown) { if (errorCode(error) !== 'ENOENT') throw error; }
      }
      fs.renameSync(temporary, file);
      this.onDiskValid = true;
      this.writeError = '';
      return true;
    } catch (error: unknown) {
      try { fs.rmSync(temporary, { force: true }); } catch { /* Reported below. */ }
      this.writeError"""
PREFS_PERSIST_NEW = """    try {
      // The file being replaced was valid: keep it as the last known-good copy.
      writeJsonAtomic(path.join(this.directory, PREFERENCES_FILE), { schema: PREFERENCES_SCHEMA, searchProvider: this.current.searchProvider,
        shieldMode: this.current.shieldMode, siteExceptions: this.current.siteExceptions },
      this.onDiskValid ? path.join(this.directory, PREFERENCES_BACKUP) : undefined);
      this.onDiskValid = true;
      this.writeError = '';
      return true;
    } catch (error: unknown) {
      this.writeError"""
PREFS_ASIDE_OLD = """
/**
 * Copy a damaged file aside before it is replaced (never overwriting another copy) and
 * keep only the newest few copies. `note` is the sentence to append to the notice.
 */
function setAside(directory: string, file: string, kind: 'unreadable' | 'repaired', label: string): { ok: boolean; note: string } {
  const stamp = new Date().toISOString().replace(/[-:.]/g, '');
  const failed = (reason: string): { ok: boolean; note: string } =>
    ({ ok: false, note: ` The ${label} file could not be copied aside (${reason}), so it was left unchanged and changes in this session are not saved.` });
  try {
    for (let index = 0; index < 100; index++) {
      const name = `preferences.${kind}-${stamp}${index ? `-${index}` : ''}.json`;
      try {
        fs.copyFileSync(file, path.join(directory, name), fs.constants.COPYFILE_EXCL);
      } catch (error: unknown) {
        if (errorCode(error) === 'EEXIST') continue;
        throw error;
      }
      const copies = fs.readdirSync(directory).filter((entry) => ASIDE.test(entry)).sort();
      for (const old of copies.slice(0, Math.max(0, copies.length - KEPT_ASIDE))) fs.rmSync(path.join(directory, old), { force: true });
      return { ok: true, note: ` The ${label} file was kept as ${name}.` };
    }
    return failed('too many copies');
  } catch (error: unknown) {
    return failed(errorCode(error));
  }
}
"""

apply('phase2c_library', [
    # Preferences on the shared helpers: identical behavior and messages.
    ('src/main/preferences.ts', "import fs from 'node:fs';\nimport path from 'node:path';\n", "import path from 'node:path';\n"),
    ('src/main/preferences.ts', "import type { SearchProvider, ShieldMode, ShieldStatus } from '../shared/browser';\n",
     "import type { SearchProvider, ShieldMode, ShieldStatus } from '../shared/browser';\n"
     "import { errorCode, readVersionedJson, setAside, writeJsonAtomic } from './json-file';\n"),
    ('src/main/preferences.ts', "const KEPT_ASIDE = 5;\nconst ASIDE = /^preferences\\.(?:unreadable|repaired)-\\d{8}T\\d{9}Z(?:-\\d+)?\\.json$/;\n", ""),
    ('src/main/preferences.ts', PREFS_READ_OLD, PREFS_READ_NEW),
    ('src/main/preferences.ts', "      const aside = setAside(directory, file, 'repaired', 'original');\n",
     "      const aside = setAside(directory, file, 'preferences', 'repaired', 'original');\n"),
    ('src/main/preferences.ts', "    const aside = main.regular ? setAside(directory, file, 'unreadable', 'unreadable') : { ok: true, note: '' };\n",
     "    const aside = main.regular ? setAside(directory, file, 'preferences', 'unreadable', 'unreadable') : { ok: true, note: '' };\n"),
    ('src/main/preferences.ts', PREFS_PERSIST_OLD, PREFS_PERSIST_NEW),
    ('src/main/preferences.ts', PREFS_ASIDE_OLD, ""),

    # Tabs: report committed top-level navigations and title changes (history).
    ('src/main/tabs.ts', "    topInset?: number; onChange?: () => void; onInput?: (input: Input) => boolean;\n",
     "    topInset?: number; onChange?: () => void; onInput?: (input: Input) => boolean;\n"
     "    onVisit?: (tab: Tab, url: string) => void; onTitle?: (tab: Tab, title: string) => void;\n"),
    ('src/main/tabs.ts', "    contents.on('audio-state-changed', changed);\n",
     "    contents.on('audio-state-changed', changed);\n"
     "    // Committed top-level navigations only; subframes and failed loads are not visits.\n"
     "    contents.on('did-navigate', (_event, url, code) => { if (code > 0) this.options.onVisit?.(tab, url); });\n"
     "    contents.on('did-navigate-in-page', (_event, url, isMainFrame) => { if (isMainFrame) this.options.onVisit?.(tab, url); });\n"
     "    contents.on('page-title-updated', (_event, title) => this.options.onTitle?.(tab, title));\n"),

    # Shared types and strict command parsing.
    ('src/shared/browser.ts', "  | { action: 'state' | 'new-tab' | 'back' | 'forward' | 'reload' | 'stop' | 'shield-lists-check' | 'shield-lists-revert' }\n",
     "  | { action: 'state' | 'new-tab' | 'back' | 'forward' | 'reload' | 'stop' | 'shield-lists-check' | 'shield-lists-revert' | 'history-clear' }\n"),
    ('src/shared/browser.ts', "  | { action: 'shield-panel' | 'downloads-panel'; open: boolean }\n"
     "  | { action: 'download-cancel' | 'download-retry' | 'download-reveal'; id: number };\n",
     "  | { action: 'shield-panel' | 'downloads-panel' | 'bookmarks-panel' | 'history-panel'; open: boolean }\n"
     "  | { action: 'download-cancel' | 'download-retry' | 'download-reveal' | 'bookmark-toggle' | 'bookmark-open' | 'bookmark-remove' | 'history-open' | 'history-remove'; id: number }\n"
     "  | { action: 'history-search'; query: string };\n"),
    ('src/shared/browser.ts', "export interface BrowserState {\n",
     "/** One bookmark or history row; `time` is when it was added or visited (ms since epoch). */\n"
     "export interface LibraryEntry { id: number; url: string; title: string; time: number }\n"
     "export interface LibraryState {\n"
     "  /** False in windows without saved bookmarks/history (private windows). */\n"
     "  available: boolean;\n"
     "  /** The active tab's page is bookmarked. */\n"
     "  bookmarked: boolean;\n"
     "  /** Filled only while the bookmarks panel is open (newest first). */\n"
     "  bookmarks: LibraryEntry[];\n"
     "  bookmarkCount: number;\n"
     "  /** Filled only while the history panel is open: newest 200 matching `historyQuery`. */\n"
     "  history: LibraryEntry[];\n"
     "  historyQuery: string;\n"
     "  historyTotal: number;\n"
     "  /** True only while both stores are written to disk. */\n"
     "  saved: boolean;\n"
     "  notice: string;\n"
     "}\n"
     "export interface BrowserState {\n"),
    ('src/shared/browser.ts', "  downloads: DownloadState[]; downloadFolder: string; downloadsPanelOpen: boolean;\n",
     "  downloads: DownloadState[]; downloadFolder: string; downloadsPanelOpen: boolean;\n"
     "  bookmarksPanelOpen: boolean; historyPanelOpen: boolean; library: LibraryState;\n"),
    ('src/shared/browser.ts', "    case 'state': case 'new-tab': case 'back': case 'forward': case 'reload': case 'stop': case 'shield-lists-check': case 'shield-lists-revert':\n",
     "    case 'state': case 'new-tab': case 'back': case 'forward': case 'reload': case 'stop': case 'shield-lists-check': case 'shield-lists-revert': case 'history-clear':\n"),
    ('src/shared/browser.ts', "    case 'activate': case 'close': case 'download-cancel': case 'download-retry': case 'download-reveal':\n",
     "    case 'activate': case 'close': case 'download-cancel': case 'download-retry': case 'download-reveal':\n"
     "    case 'bookmark-toggle': case 'bookmark-open': case 'bookmark-remove': case 'history-open': case 'history-remove':\n"),
    ('src/shared/browser.ts', "    case 'shield-panel': case 'downloads-panel':\n",
     "    case 'history-search':\n"
     "      if (keys === 'action,query' && typeof record['query'] === 'string' && record['query'].length <= 200)\n"
     "        return { action: 'history-search', query: record['query'] };\n"
     "      break;\n"
     "    case 'shield-panel': case 'downloads-panel': case 'bookmarks-panel': case 'history-panel':\n"),

    # Shell: one panel at a time; library commands; history recording.
    ('src/main/browser-shell.ts', "import { STATE_CHANNEL, UI_URL, type BrowserCommand, type BrowserState, type SearchProvider, type ShieldStatus } from '../shared/browser';\n",
     "import { STATE_CHANNEL, UI_URL, type BrowserCommand, type BrowserState, type LibraryState, type SearchProvider, type ShieldStatus } from '../shared/browser';\n"),
    ('src/main/browser-shell.ts', "import { resolveAddress } from './address';\n",
     "import { resolveAddress } from './address';\nimport { type BookmarkStore, libraryUrl } from './bookmarks';\nimport type { HistoryStore } from './history';\n"),
    ('src/main/browser-shell.ts', "const DEFAULT_MESSAGE = 'Development preview';\n",
     "const DEFAULT_MESSAGE = 'Development preview';\n"
     "type PanelKind = 'shield' | 'downloads' | 'bookmarks' | 'history';\n"
     "/** Normal-profile bookmarks and history; private windows never receive them. */\n"
     "export interface Library { readonly bookmarks: BookmarkStore; readonly history: HistoryStore }\n"),
    ('src/main/browser-shell.ts', "  private panelOpen = false;\n  private downloadsPanelOpen = false;\n",
     "  private panel: PanelKind | undefined;\n  private historyQuery = '';\n"),
    ('src/main/browser-shell.ts', "    private readonly preferences?: PreferenceStore, private readonly updater?: FilterUpdater) {\n"
     "    // Saved preferences belong to the normal profile only; private windows never read or write them.\n"
     "    if (preferences !== undefined && profile.kind !== 'normal') throw new Error('Private profiles never use saved preferences');\n",
     "    private readonly preferences?: PreferenceStore, private readonly updater?: FilterUpdater, private readonly library?: Library) {\n"
     "    // Saved preferences belong to the normal profile only; private windows never read or write them.\n"
     "    if (preferences !== undefined && profile.kind !== 'normal') throw new Error('Private profiles never use saved preferences');\n"
     "    if (library !== undefined && profile.kind !== 'normal') throw new Error('Private profiles never use saved bookmarks or history');\n"),
    ('src/main/browser-shell.ts',
     "    this.tabs = new TabManager(this.window, { topInset: 132, onChange: () => this.publish(), onInput: (input) => this.shortcut(input) });\n",
     "    this.tabs = new TabManager(this.window, { topInset: 132, onChange: () => this.publish(), onInput: (input) => this.shortcut(input),\n"
     "      onVisit: (tab, url) => this.library?.history.record(tab.id, url), onTitle: (tab, title) => this.library?.history.title(tab.id, title) });\n"),
    ('src/main/browser-shell.ts', "      this.unregister(); this.unregisterDownloads(); this.stopObserving(); this.stopModeObserving(); clearTimeout(this.publishTimer); this.tabs.dispose();\n",
     "      this.unregister(); this.unregisterDownloads(); this.stopObserving(); this.stopModeObserving(); clearTimeout(this.publishTimer); this.tabs.dispose();\n"
     "      this.library?.history.flush();\n"),
    ('src/main/browser-shell.ts', "  state(): BrowserState {\n    return {\n",
     "  state(): BrowserState {\n    const panel = this.openPanel();\n    return {\n"),
    ('src/main/browser-shell.ts', "      blockedTotal: this.blockedTotal, panelOpen: this.panelIsOpen(),\n"
     "      downloads: this.profile.downloads.list(this.downloadOwner), downloadFolder: this.profile.downloads.folder, downloadsPanelOpen: this.downloadsPanelOpen,\n",
     "      blockedTotal: this.blockedTotal, panelOpen: panel === 'shield',\n"
     "      downloads: this.profile.downloads.list(this.downloadOwner), downloadFolder: this.profile.downloads.folder, downloadsPanelOpen: panel === 'downloads',\n"
     "      bookmarksPanelOpen: panel === 'bookmarks', historyPanelOpen: panel === 'history', library: this.libraryState(panel),\n"),
    ('src/main/browser-shell.ts', "      case 'shield-panel': this.setPanel(command.open); break;\n      case 'downloads-panel': this.setPanel(command.open, true); break;\n",
     "      case 'shield-panel': this.setPanel(command.open); break;\n"
     "      case 'downloads-panel': this.setPanel(command.open, 'downloads'); break;\n"
     "      case 'bookmarks-panel': this.setPanel(command.open, 'bookmarks'); break;\n"
     "      case 'history-panel': this.setPanel(command.open, 'history'); break;\n"
     "      case 'bookmark-toggle': {\n"
     "        const target = this.tabs.all.find((item) => item.id === command.id);\n"
     "        if (!target) throw new Error('Tab does not belong to this window');\n"
     "        // The URL and title come from the tab itself, never from the UI.\n"
     "        this.requireLibrary().bookmarks.toggle(target.contents.getURL(), target.contents.getTitle());\n"
     "        break;\n"
     "      }\n"
     "      case 'bookmark-remove': this.requireLibrary().bookmarks.remove(command.id); break;\n"
     "      case 'history-remove': this.requireLibrary().history.remove(command.id); break;\n"
     "      case 'history-clear': this.requireLibrary().history.clear(); break;\n"
     "      case 'history-search': this.historyQuery = command.query; break;\n"
     "      case 'bookmark-open': case 'history-open': {\n"
     "        const library = this.requireLibrary();\n"
     "        const entry = command.action === 'bookmark-open' ? library.bookmarks.find(command.id) : library.history.find(command.id);\n"
     "        if (!entry) throw new Error('Unknown entry');\n"
     "        // Same path as the address bar: HTTPS preference, policy and Shield apply unchanged.\n"
     "        return this.command({ action: 'navigate', input: entry.url });\n"
     "      }\n"),
    ('src/main/browser-shell.ts', "    for (const id of this.blocked.keys()) if (!this.tabs.has(id)) this.blocked.delete(id);\n",
     "    for (const id of this.blocked.keys()) if (!this.tabs.has(id)) this.blocked.delete(id);\n"
     "    this.library?.history.retainTabs(new Set(this.tabs.all.map((tab) => tab.id)));\n"),
    ('src/main/browser-shell.ts',
     "  private panelIsOpen(): boolean {\n"
     "    if (this.window.isDestroyed()) { this.panelOpen = false; this.downloadsPanelOpen = false; return false; }\n"
     "    // A popup or new tab view added on top hides the panel; report what is actually visible.\n"
     "    if ((this.panelOpen || this.downloadsPanelOpen) && this.window.contentView.children.at(-1) !== this.ui) { this.panelOpen = false; this.downloadsPanelOpen = false; }\n"
     "    return this.panelOpen;\n  }\n\n"
     "  /** The panel is drawn by the trusted UI, so the UI view is raised above website views while open. */\n"
     "  private setPanel(open: boolean, downloads = false): void {\n"
     "    if (this.window.isDestroyed()) return;\n"
     "    this.panelIsOpen();\n"
     "    if (this.panelOpen === (open && !downloads) && this.downloadsPanelOpen === (open && downloads)) return;\n"
     "    this.panelOpen = open && !downloads;\n"
     "    this.downloadsPanelOpen = open && downloads;\n"
     "    if (open) {\n",
     "  private requireLibrary(): Library {\n"
     "    if (!this.library) throw new Error('Bookmarks and history are not available in this window');\n"
     "    return this.library;\n  }\n\n"
     "  /** Panel lists are sent only while their panel is open; the star state always. */\n"
     "  private libraryState(panel: PanelKind | undefined): LibraryState {\n"
     "    const library = this.library;\n"
     "    if (!library) return { available: false, bookmarked: false, bookmarks: [], bookmarkCount: 0, history: [], historyQuery: '', historyTotal: 0, saved: false, notice: '' };\n"
     "    const url = this.tabs.active ? libraryUrl(this.tabs.active.contents.getURL()) : undefined;\n"
     "    return {\n"
     "      available: true, bookmarked: url !== undefined && library.bookmarks.has(url),\n"
     "      bookmarks: panel === 'bookmarks' ? library.bookmarks.list().map((item) => ({ id: item.id, url: item.url, title: item.title, time: item.addedAt })) : [],\n"
     "      bookmarkCount: library.bookmarks.size,\n"
     "      history: panel === 'history' ? library.history.search(this.historyQuery, 200).map((item) => ({ id: item.id, url: item.url, title: item.title, time: item.visitedAt })) : [],\n"
     "      historyQuery: this.historyQuery, historyTotal: library.history.size,\n"
     "      saved: library.bookmarks.persistent && library.history.persistent,\n"
     "      notice: [library.bookmarks.notice, library.history.notice].filter(Boolean).join(' '),\n"
     "    };\n  }\n\n"
     "  private openPanel(): PanelKind | undefined {\n"
     "    if (this.window.isDestroyed()) { this.panel = undefined; return undefined; }\n"
     "    // A popup or new tab view added on top hides the panel; report what is actually visible.\n"
     "    if (this.panel !== undefined && this.window.contentView.children.at(-1) !== this.ui) this.panel = undefined;\n"
     "    return this.panel;\n  }\n\n"
     "  /** Panels are drawn by the trusted UI, so the UI view is raised above website views while one is open. */\n"
     "  private setPanel(open: boolean, kind: PanelKind = 'shield'): void {\n"
     "    if (this.window.isDestroyed()) return;\n"
     "    const next = open ? kind : undefined;\n"
     "    if (this.openPanel() === next) return;\n"
     "    this.panel = next;\n"
     "    if (open) {\n"),
    ('src/main/browser-shell.ts', "    if (ctrl && key === 'j') command = { action: 'downloads-panel', open: !this.downloadsPanelOpen };\n",
     "    if (ctrl && key === 'j') command = { action: 'downloads-panel', open: this.openPanel() !== 'downloads' };\n"
     "    else if (ctrl && key === 'h') command = { action: 'history-panel', open: this.openPanel() !== 'history' };\n"
     "    else if (ctrl && input.shift && key === 'o') command = { action: 'bookmarks-panel', open: this.openPanel() !== 'bookmarks' };\n"
     "    else if (ctrl && key === 'd' && this.library && this.tabs.active) command = { action: 'bookmark-toggle', id: this.tabs.active.id };\n"),

    # Startup: normal-profile library before the first navigation; flush history on quit.
    ('src/main/main.ts', "import { BrowserShell } from './browser-shell';\n",
     "import { BookmarkStore } from './bookmarks';\nimport { BrowserShell } from './browser-shell';\nimport { HistoryStore } from './history';\n"),
    ('src/main/main.ts', "  const preferences = PreferenceStore.open(app.getPath('userData'));\n",
     "  const preferences = PreferenceStore.open(app.getPath('userData'));\n"
     "  // Bookmarks and history belong to the normal profile only.\n"
     "  const library = { bookmarks: BookmarkStore.open(app.getPath('userData')), history: HistoryStore.open(app.getPath('userData')) };\n"
     "  app.on('before-quit', () => library.history.flush());\n"),
    ('src/main/main.ts', "  const opened = new BrowserShell(root, profile, startup.status, preferences, updater);\n",
     "  const opened = new BrowserShell(root, profile, startup.status, preferences, updater, library);\n"),

    # Trusted UI.
    ('src/ui/index.html', '<button type="submit">Go</button>',
     '<button type="submit">Go</button><button id="bookmark" type="button" aria-pressed="false" title="Bookmark this page (Ctrl+D)" aria-label="Bookmark this page (Ctrl+D)">☆</button>'),
    ('src/ui/index.html', 'title="Downloads (Ctrl+J)">Downloads</button>',
     'title="Downloads (Ctrl+J)">Downloads</button>'
     '<button id="bookmarks" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="bookmarks-panel" title="Bookmarks (Ctrl+Shift+O)">Bookmarks</button>'
     '<button id="history" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="history-panel" title="History (Ctrl+H)">History</button>'),
    ('src/ui/index.html', '    <div id="download-list" aria-label="Downloads in this window"></div>\n  </section>\n',
     '    <div id="download-list" aria-label="Downloads in this window"></div>\n  </section>\n'
     '  <section id="bookmarks-panel" role="dialog" aria-labelledby="bookmarks-title" tabindex="-1" hidden>\n'
     '    <div class="panel-row"><h2 id="bookmarks-title">Bookmarks</h2><button id="bookmarks-close" type="button" aria-label="Close bookmarks">×</button></div>\n'
     '    <p id="bookmarks-empty" class="muted">No bookmarks yet. Use ☆ or Ctrl+D to bookmark the current page.</p>\n'
     '    <div id="bookmark-list" aria-label="Bookmarks"></div>\n'
     '    <p id="bookmarks-note" class="muted" role="status"></p>\n'
     '  </section>\n'
     '  <section id="history-panel" role="dialog" aria-labelledby="history-title" tabindex="-1" hidden>\n'
     '    <div class="panel-row"><h2 id="history-title">History</h2><button id="history-close" type="button" aria-label="Close history">×</button></div>\n'
     '    <input id="history-search" type="search" maxlength="200" autocomplete="off" spellcheck="false" placeholder="Search history" aria-label="Search history">\n'
     '    <p id="history-summary" class="muted"></p>\n'
     '    <div id="history-list" aria-label="History"></div>\n'
     '    <div class="panel-row"><button id="history-clear" type="button">Clear history…</button></div>\n'
     '    <div id="history-confirm" class="panel-row" hidden><span>Delete all saved history from this computer?</span><button id="history-clear-confirm" type="button">Clear all history</button><button id="history-clear-cancel" type="button">Cancel</button></div>\n'
     '    <p id="history-note" class="muted" role="status"></p>\n'
     '  </section>\n'),
    ('src/ui/index.html', '<p id="prefs-notice" class="notice" role="status" hidden></p>',
     '<p id="prefs-notice" class="notice" role="status" hidden></p><p id="library-notice" class="notice" role="status" hidden></p>'),
    ('src/ui/browser.css', '#prefs-notice{margin-top:16px}', '#prefs-notice,#library-notice{margin-top:16px}'),
    ('src/ui/browser.css', '#downloads-panel{position:fixed;', '#downloads-panel,#bookmarks-panel,#history-panel{position:fixed;'),
    ('src/ui/browser.css', '#downloads-panel h2{', '#downloads-panel h2,#bookmarks-panel h2,#history-panel h2{'),
    ('src/ui/browser.css', '#downloads-panel p{', '#downloads-panel p,#bookmarks-panel p,#history-panel p{'),
    ('src/ui/browser.css', '#download-list article{', '#download-list article,#bookmark-list article,#history-list article{'),
    ('src/ui/browser.css', '#download-list p{', '#download-list p,#bookmark-list p,#history-list p{'),
    ('src/ui/browser.css', '#download-list [data-field=name]{', '#download-list [data-field=name],#bookmark-list [data-field=name],#history-list [data-field=name]{'),
    ('src/ui/browser.css', '.status #downloads{font-size:11px;padding:3px 8px}',
     '.status #downloads,.status #bookmarks,.status #history{font-size:11px;padding:3px 8px}#history-search{width:100%;margin:10px 0 4px}#bookmark[aria-pressed=true]{color:#65e5c6}'),
    ('src/ui/browser.ts', "  renderDownloads(state);\n", "  renderDownloads(state);\n  renderLibrary(state);\n"),
    ('src/ui/browser.ts', "  document.documentElement.classList.toggle('overlay', state.panelOpen || state.downloadsPanelOpen);\n"
     "  element('backdrop').hidden = !state.panelOpen && !state.downloadsPanelOpen;\n",
     "  const anyPanel = state.panelOpen || state.downloadsPanelOpen || state.bookmarksPanelOpen || state.historyPanelOpen;\n"
     "  document.documentElement.classList.toggle('overlay', anyPanel);\n"
     "  element('backdrop').hidden = !anyPanel;\n"),
    ('src/ui/browser.ts', "  if (current?.panelOpen || current?.downloadsPanelOpen) { void command({ action: 'shield-panel', open: false }); return; }\n",
     "  if (current?.panelOpen || current?.downloadsPanelOpen || current?.bookmarksPanelOpen || current?.historyPanelOpen) { void command({ action: 'shield-panel', open: false }); return; }\n"),
    ('src/ui/browser.ts', "\nhorizon.subscribe(render);\n", UI_LIBRARY),

    ('package.json', '    "test:updates": "electron out/test/updates/run.js",\n',
     '    "test:updates": "electron out/test/updates/run.js",\n    "test:library": "electron out/test/library/run.js",\n'),
    ('package.json', '&& npm run test:updates && npm run test:instance",', '&& npm run test:updates && npm run test:library && npm run test:instance",'),
])
