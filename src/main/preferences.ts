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
 */
import fs from 'node:fs';
import path from 'node:path';
import type { SearchProvider, ShieldMode, ShieldStatus } from '../shared/browser';
import type { SiteExceptions } from './shield/exceptions';
import { siteOf } from './shield/site';

export const PREFERENCES_SCHEMA = 1;
export const PREFERENCES_FILE = 'preferences.json';
export const PREFERENCES_BACKUP = 'preferences.backup.json';
export const MAX_PREFERENCES_BYTES = 256 * 1024;
/** Matches SiteExceptions' own bound. */
export const MAX_SAVED_EXCEPTIONS = 1000;
const KEPT_ASIDE = 5;
const ASIDE = /^preferences\.(?:unreadable|repaired)-\d{8}T\d{9}Z(?:-\d+)?\.json$/;
const KEYS = ['schema', 'searchProvider', 'shieldMode', 'siteExceptions'];

export interface Preferences {
  readonly searchProvider: SearchProvider;
  readonly shieldMode: ShieldMode;
  /** Registrable sites the user explicitly turned Horizon Shield off for. */
  readonly siteExceptions: readonly string[];
}

export const DEFAULT_PREFERENCES: Preferences = freeze('duckduckgo', 'balanced', []);

export type PreferencesOutcome = 'defaults' | 'loaded' | 'repaired' | 'restored-backup' | 'reset' | 'newer';

function freeze(searchProvider: SearchProvider, shieldMode: ShieldMode, siteExceptions: readonly string[]): Preferences {
  return Object.freeze({ searchProvider, shieldMode, siteExceptions: Object.freeze([...siteExceptions]) });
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

function errorCode(error: unknown): string {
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

function parseVersion1(record: Record<string, unknown>): Parsed {
  const problems: string[] = [];
  const unknown = Object.keys(record).filter((key) => !KEYS.includes(key)).length;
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
  return { values: freeze(searchProvider, shieldMode, [...sites].sort()), problems };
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
      const aside = setAside(directory, file, 'repaired', 'original');
      const store = new PreferenceStore(directory, main.parsed.values, 'repaired', !aside.ok, false);
      store.notes.push(`Some saved preferences were invalid and were ignored: ${main.parsed.problems.join('; ')}.${aside.note}`);
      store.persist();
      return store;
    }
    const aside = main.regular ? setAside(directory, file, 'unreadable', 'unreadable') : { ok: true, note: '' };
    const backup = readPreferences(path.join(directory, PREFERENCES_BACKUP));
    const restored = backup.kind === 'ok';
    const store = new PreferenceStore(directory, restored ? backup.parsed.values : DEFAULT_PREFERENCES, restored ? 'restored-backup' : 'reset', !aside.ok, false);
    store.notes.push(restored
      ? `Preferences could not be read (${main.reason}). The previous saved copy was restored.${aside.note}`
      : `Preferences could not be read (${main.reason}) and no usable backup exists. Defaults are in use: Balanced protection, no site exceptions, DuckDuckGo search.${aside.note}`);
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
    const sites = [...new Set(next.siteExceptions)].filter(isSiteKey).sort().slice(0, MAX_SAVED_EXCEPTIONS);
    this.current = freeze(next.searchProvider, next.shieldMode, sites);
    return this.persist();
  }

  private persist(): boolean {
    if (this.readOnly) return false;
    const file = path.join(this.directory, PREFERENCES_FILE);
    const temporary = path.join(this.directory, `${PREFERENCES_FILE}.${process.pid}.tmp`);
    const body = `${JSON.stringify({ schema: PREFERENCES_SCHEMA, searchProvider: this.current.searchProvider,
      shieldMode: this.current.shieldMode, siteExceptions: this.current.siteExceptions }, null, 2)}\n`;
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
      this.writeError = `Preferences could not be saved (${errorCode(error)}). Changes apply to this session only.`;
      return false;
    }
  }
}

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

/** The parts of a browsing profile that saved Shield choices touch. */
export interface PreferenceProfile {
  readonly kind: 'normal' | 'private';
  readonly pipeline: {
    readonly exceptions: SiteExceptions;
    readonly protectionStatus: ShieldStatus | undefined;
    setMode(mode: ShieldMode): void;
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
