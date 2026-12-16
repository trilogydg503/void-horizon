/**
 * Normal-profile preferences (Phase 2): search provider, Horizon Shield mode and the
 * user's explicit "Off for this site" exceptions, stored as versioned JSON in the
 * app-data folder.
 *
 * - Loaded before any window or navigation. Private profiles never read or write it.
 * - Every field is validated; hostile or stale entries are dropped, never trusted.
 * - Writes are atomic (temp file, fsync, rename) and keep the replaced valid file as
 *   `preferences.backup.json`. A damaged file is copied aside before it is replaced.
 * - Recovery never turns protection off: the defaults are Balanced with no exceptions.
 * - A file from a newer schema is left untouched, and nothing is saved in that run.
 * - Schema 8 adds the browser theme (`theme`: dark, light or system; default dark) and "Force dark
 *   mode on light websites" (`forceDarkPages`, off). Older files read as Dark and off.
 * - Schema 7 adds "Remove YouTube video ads" (`removeYouTubeVideoAds`, BUG-128). It was off by default while
 *   YouTube's refusal for a signed-in account was investigated, and is on by default since 2026-12-16 (owner
 *   decision). Older files never offered the choice and read it as on; a saved choice, on or off, is kept.
 * - Schema 6 adds the default download folder; older files keep the Windows default.
 * - Schema 5 adds opt-in third-party cookie blocking (`blockThirdPartyCookies`), off for
 *   older files. It is applied at launch (see cookie-policy.ts).
 * - Schema 4 adds the owner's filter list choices (`disabledLists`); older files keep
 *   every list on and are not rewritten on load.
 * - Schema 3 adds opt-in automatic list checks, off for older files. Loading never
 *   rewrites an older valid file; its first save backs it up before migration.
 * - Schema 2 (Phase 3d) adds "Ask where to save each file". A schema-1 file loads with it off
 *   and is not rewritten on load. Schema 3 preserves the earlier choices; first save
 *   writes schema 3 and backs up the original. Older builds leave schema 3 untouched.
 */
import path from 'node:path';
import { isAppTheme, isListName, type AppTheme, type SearchProvider, type ShieldMode, type ShieldStatus } from '../shared/browser';
import { errorCode, readVersionedJson, setAside, writeJsonAtomic } from './json-file';
import type { SiteExceptions } from './shield/exceptions';
import type { EngineSet } from './shield/filter-updates';
import { siteOf } from './shield/site';
import { isDownloadFolderPath } from './download-folder';

export const PREFERENCES_SCHEMA = 8;
export const PREFERENCES_FILE = 'preferences.json';
export const PREFERENCES_BACKUP = 'preferences.backup.json';
// Enough for 1000 maximum-length site keys plus a Unicode folder and JSON overhead.
export const MAX_PREFERENCES_BYTES = 512 * 1024;
/** Matches SiteExceptions' own bound. */
export const MAX_SAVED_EXCEPTIONS = 1000;
const KEYS_V1 = ['schema', 'searchProvider', 'shieldMode', 'siteExceptions'];
const KEYS_V2 = [...KEYS_V1, 'askDownloadDestination'];
const KEYS_V3 = [...KEYS_V2, 'autoUpdateLists'];
const KEYS_V4 = [...KEYS_V3, 'disabledLists'];
const KEYS_V5 = [...KEYS_V4, 'blockThirdPartyCookies'];
const KEYS_V6 = [...KEYS_V5, 'downloadFolder'];
const KEYS_V7 = [...KEYS_V6, 'removeYouTubeVideoAds'];
const KEYS = [...KEYS_V7, 'theme', 'forceDarkPages'];
/** Matches the bundled catalog bound (baseline MAX_LISTS). */
export const MAX_DISABLED_LISTS = 8;

export interface Preferences {
  readonly searchProvider: SearchProvider;
  readonly shieldMode: ShieldMode;
  /** Registrable sites the user explicitly turned Horizon Shield off for. */
  readonly siteExceptions: readonly string[];
  /** Ask where to save each download (schema 2). */
  readonly askDownloadDestination: boolean;
  /** Explicit opt-in to application-wide daily approved-list checks (schema 3). */
  readonly autoUpdateLists: boolean;
  /** Approved filter lists the owner turned off (schema 4). Never every ads/tracker list. */
  readonly disabledLists: readonly string[];
  /** Opt-in third-party cookie blocking (schema 5), applied at the next launch. */
  readonly blockThirdPartyCookies: boolean;
  /** Native-selected default folder; null uses Windows Downloads/VOID HORIZON (schema 6). */
  readonly downloadFolder: string | null;
  /** YouTube player-data ad removal (schema 7, BUG-128); on by default since 2026-12-16. */
  readonly removeYouTubeVideoAds: boolean;
  /** Browser theme (schema 8): the UI and websites' prefers-color-scheme follow it. */
  readonly theme: AppTheme;
  /** Chromium's automatic dark mode for websites without a dark design (schema 8); off by default. */
  readonly forceDarkPages: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = freeze('duckduckgo', 'balanced', [], false, false, [], false, null, true, 'dark', false);

export type PreferencesOutcome = 'defaults' | 'loaded' | 'repaired' | 'restored-backup' | 'reset' | 'newer';

function freeze(searchProvider: SearchProvider, shieldMode: ShieldMode, siteExceptions: readonly string[], askDownloadDestination: boolean, autoUpdateLists: boolean, disabledLists: readonly string[], blockThirdPartyCookies: boolean, downloadFolder: string | null, removeYouTubeVideoAds: boolean, theme: AppTheme, forceDarkPages: boolean): Preferences {
  return Object.freeze({ searchProvider, shieldMode, siteExceptions: Object.freeze([...siteExceptions]), askDownloadDestination, autoUpdateLists, disabledLists: Object.freeze([...disabledLists]), blockThirdPartyCookies, downloadFolder, removeYouTubeVideoAds, theme, forceDarkPages });
}

/** A saved site must be exactly the key `siteOf` derives for it; anything else is dropped. */
export function isSiteKey(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 253) return false;
  // IPv6 sites are stored without brackets, as siteOf reports them.
  return siteOf(`https://${value.includes(':') ? `[${value}]` : value}/`) === value;
}

interface Parsed { readonly values: Preferences; readonly problems: string[] }
type ReadResult =
  | { readonly kind: 'missing' }
  | { readonly kind: 'unreadable'; readonly reason: string; readonly regular: boolean }
  | { readonly kind: 'newer'; readonly schema: number }
  | { readonly kind: 'ok'; readonly parsed: Parsed };

function readPreferences(file: string): ReadResult {
  const read = readVersionedJson(file, MAX_PREFERENCES_BYTES, PREFERENCES_SCHEMA);
  return read.kind === 'ok' ? { kind: 'ok', parsed: parseRecord(read.record) } : read;
}

/** Schema 1 has no download choice: it is read as Ask off, which is not a problem to repair. */
function parseRecord(record: Record<string, unknown>): Parsed {
  const problems: string[] = [];
  const legacy = record['schema'] === 1;
  const unknown = Object.keys(record).filter((key) => !(legacy ? KEYS_V1 : record['schema'] === 2 ? KEYS_V2 : record['schema'] === 3 ? KEYS_V3 : record['schema'] === 4 ? KEYS_V4 : record['schema'] === 5 ? KEYS_V5 : record['schema'] === 6 ? KEYS_V6 : record['schema'] === 7 ? KEYS_V7 : KEYS).includes(key)).length;
  if (unknown > 0) problems.push(`${unknown} unknown setting(s) ignored`);
  const provider = record['searchProvider'];
  const searchProvider: SearchProvider = provider === 'duckduckgo' || provider === 'bing' ? provider : 'duckduckgo';
  if (searchProvider !== provider) problems.push('search provider reset to DuckDuckGo');
  const mode = record['shieldMode'];
  const shieldMode: ShieldMode = mode === 'balanced' || mode === 'strict' ? mode : 'balanced';
  if (shieldMode !== mode) problems.push('Shield mode reset to Balanced');
  const entries = record['siteExceptions'];
  const sites = new Set<string>();
  if (!Array.isArray(entries)) problems.push('site exceptions list was invalid');
  else {
    let dropped = 0;
    for (const entry of entries as unknown[]) {
      if (!isSiteKey(entry) || sites.has(entry) || sites.size >= MAX_SAVED_EXCEPTIONS) dropped += 1;
      else sites.add(entry);
    }
    if (dropped > 0) problems.push(`${dropped} invalid, duplicate or excess site exception(s) dropped`);
  }
  const ask = legacy ? false : record['askDownloadDestination'];
  if (typeof ask !== 'boolean') problems.push('download location choice reset to the download folder');
  const auto = (record['schema'] as number) < 3 ? false : record['autoUpdateLists'];
  if (typeof auto !== 'boolean') problems.push('automatic list checks reset to off');
  const chosen = (record['schema'] as number) < 4 ? [] : record['disabledLists'];
  const lists = new Set<string>();
  if (!Array.isArray(chosen)) problems.push('filter list choices reset to all on');
  else {
    let dropped = 0;
    for (const entry of chosen as unknown[]) {
      if (!isListName(entry) || lists.has(entry) || lists.size >= MAX_DISABLED_LISTS) dropped += 1;
      else lists.add(entry);
    }
    if (dropped > 0) problems.push(`${dropped} invalid or duplicate filter list choice(s) dropped`);
  }
  const cookies = (record['schema'] as number) < 5 ? false : record['blockThirdPartyCookies'];
  if (typeof cookies !== 'boolean') problems.push('third-party cookie choice reset to off');
  const folder = (record['schema'] as number) < 6 ? null : record['downloadFolder'];
  if (folder !== null && !isDownloadFolderPath(folder)) problems.push('default download folder reset to Windows Downloads/VOID HORIZON');
  const youtube = (record['schema'] as number) < 7 ? DEFAULT_PREFERENCES.removeYouTubeVideoAds : record['removeYouTubeVideoAds'];
  if (typeof youtube !== 'boolean') problems.push('YouTube video ad removal reset to on');
  const theme = (record['schema'] as number) < 8 ? 'dark' : record['theme'];
  if (!isAppTheme(theme)) problems.push('theme reset to Dark');
  const forceDark = (record['schema'] as number) < 8 ? false : record['forceDarkPages'];
  if (typeof forceDark !== 'boolean') problems.push('force dark mode on light websites reset to off');
  return { values: freeze(searchProvider, shieldMode, [...sites].sort(), ask === true, auto === true, [...lists].sort(), cookies === true, isDownloadFolderPath(folder) ? folder : null, typeof youtube === 'boolean' ? youtube : DEFAULT_PREFERENCES.removeYouTubeVideoAds, isAppTheme(theme) ? theme : 'dark', forceDark === true), problems };
}

export class PreferenceStore {
  private readonly notes: string[] = [];
  private writeError = '';

  private constructor(
    readonly directory: string,
    private current: Preferences,
    readonly outcome: PreferencesOutcome,
    private readonly readOnly: boolean,
    /** True when the file on disk is valid, so it may become the backup on the next write. */
    private onDiskValid: boolean,
  ) {}

  /** Never throws for file problems: it recovers to a protected state and explains why. */
  static open(directory: string): PreferenceStore {
    const file = path.join(directory, PREFERENCES_FILE);
    const main = readPreferences(file);
    if (main.kind === 'missing') return new PreferenceStore(directory, DEFAULT_PREFERENCES, 'defaults', false, false);
    if (main.kind === 'newer') {
      const store = new PreferenceStore(directory, DEFAULT_PREFERENCES, 'newer', true, false);
      store.notes.push(`Preferences were saved by a newer VOID HORIZON (schema ${main.schema}). They were left unchanged; defaults are in use and changes in this session are not saved.`);
      return store;
    }
    // A damaged file is replaced only after a copy of it exists; otherwise nothing is
    // written this run, so the owner's only copy is never destroyed.
    if (main.kind === 'ok') {
      if (main.parsed.problems.length === 0) return new PreferenceStore(directory, main.parsed.values, 'loaded', false, true);
      const aside = setAside(directory, file, 'preferences', 'repaired', 'original');
      const store = new PreferenceStore(directory, main.parsed.values, 'repaired', !aside.ok, false);
      store.notes.push(`Some saved preferences were invalid and were ignored: ${main.parsed.problems.join('; ')}.${aside.note}`);
      store.persist();
      return store;
    }
    const aside = main.regular ? setAside(directory, file, 'preferences', 'unreadable', 'unreadable') : { ok: true, note: '' };
    const backup = readPreferences(path.join(directory, PREFERENCES_BACKUP));
    const restored = backup.kind === 'ok';
    const store = new PreferenceStore(directory, restored ? backup.parsed.values : DEFAULT_PREFERENCES, restored ? 'restored-backup' : 'reset', !aside.ok, false);
    store.notes.push(restored
      ? `Preferences could not be read (${main.reason}). The previous saved copy was restored.${aside.note}`
      : `Preferences could not be read (${main.reason}) and no usable backup exists. Defaults are in use: Balanced protection, no site exceptions, DuckDuckGo search, downloads saved without asking.${aside.note}`);
    store.persist();
    return store;
  }

  get values(): Preferences { return this.current; }

  /** True while changes are actually being written to disk. */
  get persistent(): boolean { return !this.readOnly && this.writeError === ''; }

  /** Startup/recovery explanations plus the latest write failure, for the trusted UI. */
  get notice(): string { return [...this.notes, this.writeError].filter(Boolean).join(' '); }

  addNote(note: string): void { this.notes.push(note); }

  /** Apply a change for this session and save it. Returns false when it could not be saved. */
  update(change: Partial<Preferences>): boolean {
    const next = { ...this.current, ...change };
    if (next.searchProvider !== 'duckduckgo' && next.searchProvider !== 'bing') throw new Error('Invalid search provider');
    if (next.shieldMode !== 'balanced' && next.shieldMode !== 'strict') throw new Error('Invalid Shield mode');
    if (typeof next.askDownloadDestination !== 'boolean') throw new Error('Invalid download choice');
    if (typeof next.autoUpdateLists !== 'boolean') throw new Error('Invalid automatic update choice');
    if (typeof next.blockThirdPartyCookies !== 'boolean') throw new Error('Invalid third-party cookie choice');
    if (typeof next.removeYouTubeVideoAds !== 'boolean') throw new Error('Invalid YouTube video ad choice');
    if (!isAppTheme(next.theme)) throw new Error('Invalid theme');
    if (typeof next.forceDarkPages !== 'boolean') throw new Error('Invalid force-dark choice');
    if (next.downloadFolder !== null && !isDownloadFolderPath(next.downloadFolder)) throw new Error('Invalid download folder');
    if (!Array.isArray(next.disabledLists) || next.disabledLists.length > MAX_DISABLED_LISTS || !next.disabledLists.every(isListName)) throw new Error('Invalid filter list choice');
    const sites = [...new Set(next.siteExceptions)].filter(isSiteKey).sort().slice(0, MAX_SAVED_EXCEPTIONS);
    this.current = freeze(next.searchProvider, next.shieldMode, sites, next.askDownloadDestination, next.autoUpdateLists, [...new Set(next.disabledLists)].sort(), next.blockThirdPartyCookies, next.downloadFolder, next.removeYouTubeVideoAds, next.theme, next.forceDarkPages);
    return this.persist();
  }

  private persist(): boolean {
    if (this.readOnly) return false;
    try {
      // The file being replaced was valid: keep it as the last known-good copy.
      writeJsonAtomic(path.join(this.directory, PREFERENCES_FILE), { schema: PREFERENCES_SCHEMA, searchProvider: this.current.searchProvider,
        shieldMode: this.current.shieldMode, siteExceptions: this.current.siteExceptions, askDownloadDestination: this.current.askDownloadDestination, autoUpdateLists: this.current.autoUpdateLists, disabledLists: this.current.disabledLists, blockThirdPartyCookies: this.current.blockThirdPartyCookies, downloadFolder: this.current.downloadFolder, removeYouTubeVideoAds: this.current.removeYouTubeVideoAds, theme: this.current.theme, forceDarkPages: this.current.forceDarkPages },
      this.onDiskValid ? path.join(this.directory, PREFERENCES_BACKUP) : undefined, MAX_PREFERENCES_BYTES);
      this.onDiskValid = true;
      this.writeError = '';
      return true;
    } catch (error: unknown) {
      this.writeError = `Preferences could not be saved (${errorCode(error)}). Changes apply to this session only.`;
      return false;
    }
  }
}

/** The parts of a browsing profile that saved Shield choices touch. */
export interface PreferenceProfile {
  readonly kind: 'normal' | 'private';
  readonly pipeline: {
    readonly exceptions: SiteExceptions;
    readonly protectionStatus: ShieldStatus | undefined;
    setMode(mode: ShieldMode): void;
    setRemoveYouTubeVideoAds(enabled: boolean): void;
  };
}

/**
 * Apply saved Shield choices to the normal profile before its first navigation.
 * A saved Strict mode that is unavailable keeps working Balanced protection and is
 * explained; the saved choice itself is kept for when Strict is available again.
 */
export function applyShieldPreferences(profile: PreferenceProfile, store: PreferenceStore): void {
  if (profile.kind !== 'normal') throw new Error('Private profiles never use saved preferences');
  const { shieldMode, siteExceptions } = store.values;
  // Saved even while Shield is unprotected; the gate itself refuses pruning then.
  profile.pipeline.setRemoveYouTubeVideoAds(store.values.removeYouTubeVideoAds);
  const status = profile.pipeline.protectionStatus;
  if (status?.state !== 'active') {
    if (shieldMode !== 'balanced' || siteExceptions.length > 0) store.addNote('Saved Horizon Shield choices are kept but not applied while Shield is off.');
    return;
  }
  for (const site of siteExceptions) profile.pipeline.exceptions.set(site, true);
  if (shieldMode !== 'strict') return;
  if (status.strictAvailable === true) profile.pipeline.setMode('strict');
  else store.addNote(`Your saved Strict mode is unavailable (${status.strictError || 'annoyance filters are not loaded'}). Balanced protection is active; the saved choice is kept for when Strict is available again.`);
}

/**
 * Swap in a validated list set (update, rollback or list choice). Only references change.
 * A saved Strict choice returns as soon as Strict is available again.
 */
export function applyEngineSet(pipeline: { readonly protectionStatus: ShieldStatus | undefined; setMode(mode: ShieldMode): void;
  replaceEngines(balanced: EngineSet['balanced'], strict?: EngineSet['strict']): void }, store: PreferenceStore, set: EngineSet): void {
  pipeline.replaceEngines(set.balanced, set.strict);
  if (store.values.shieldMode === 'strict' && set.strict && pipeline.protectionStatus?.mode !== 'strict') pipeline.setMode('strict');
}
