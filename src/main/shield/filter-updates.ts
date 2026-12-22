/**
 * Manual and scheduled Horizon Shield list updates.
 *
 * Policy (same rules as tools/update_baseline.py):
 * - Only the approved sources recorded in the bundled PROVENANCE.json, over HTTPS on
 *   `easylist.to` or (uBlock filters, BUG-143) `ublockorigin.github.io`. Redirects are followed
 *   one hop at a time and only to HTTPS on the list's own host (at most 3). No subscriptions
 *   named inside list metadata are fetched (uBlock's `!#include` is already merged upstream).
 * - Bounded size (streamed; aborted past the cap), a per-attempt timeout and limited
 *   retries with backoff for network errors and 5xx responses only.
 * - Strict UTF-8, Adblock Plus header, expected title, 12-digit version, a minimum
 *   number of filter lines, and never older than the list in use.
 * - All lists must succeed or nothing changes. Engines are parsed off the main thread,
 *   then checked with known decisions before they replace anything.
 * - Lists are only ever parsed as filters: no list content is executed, and lists gain
 *   no Node, filesystem, shell or app IPC capability.
 * - Files and the manifest are written atomically before the new engines are applied.
 *   The previous set is kept for rollback. Any failure keeps the current lists active.
 */
import type { ListCatalogEntry, ListUpdateState, ShieldListInfo, ShieldStatus } from '../../shared/browser';
import { MAX_LIST_BYTES } from './baseline';
import { BUNDLED_MANIFEST, type FilterCache, listHeader, type ListRecord, type Manifest, manifestFor } from './filter-cache';
import { formatProblem, listVersion } from './list-format';
import { LIST_PURPOSE, selectLists } from './list-selection';
import { overblockingProblem } from './ordinary-traffic';
import { parseOffThread } from './parse-off-thread';
import type { ParsedEngine } from './engine-options';
import { HorizonShield } from './shield';

/** List hosts the updater may fetch from; each list stays on its own recorded host. */
export const APPROVED_HOSTS: ReadonlySet<string> = new Set(['easylist.to', 'ublockorigin.github.io']);
const REDIRECTS = new Set([301, 302, 303, 307, 308]);

/** One network hop. The transport never follows redirects itself. */
export interface Hop {
  readonly status: number;
  readonly location: string | undefined;
  readonly chunks: AsyncIterable<Uint8Array>;
  cancel(): void;
}
export type Transport = (url: string, signal: AbortSignal) => Promise<Hop>;

export interface UpdateLimits {
  readonly maxBytes: number;
  readonly timeoutMs: number;
  readonly attempts: number;
  readonly backoffMs: number;
  readonly maxRedirects: number;
  readonly minFilterLines: number;
}
export const DEFAULT_LIMITS: UpdateLimits = Object.freeze({
  maxBytes: MAX_LIST_BYTES, timeoutMs: 60_000, attempts: 2, backoffMs: 3_000, maxRedirects: 3, minFilterLines: 10_000,
});

/** Engines and statuses built from one set of records. */
export interface EngineSet {
  readonly balanced: { readonly shield: HorizonShield; readonly status: ShieldStatus };
  readonly strict?: { readonly shield: HorizonShield; readonly status: ShieldStatus };
}

class UpdateError extends Error {}

/** An approved list URL: HTTPS, an approved host (and `host` when given), default port, no credentials. */
export function approvedListUrl(raw: string, host?: string): URL {
  let url: URL;
  try { url = new URL(raw); } catch { throw new UpdateError('invalid source address'); }
  if (url.protocol !== 'https:' || !APPROVED_HOSTS.has(url.hostname) || (host !== undefined && url.hostname !== host) ||
      url.port !== '' || url.username !== '' || url.password !== '')
    throw new UpdateError(`refused source ${url.protocol}//${url.host}`);
  return url;
}

export function listInfo(records: readonly ListRecord[]): ShieldListInfo[] {
  return records.map((record) => ({ title: record.title, version: record.version, origin: record.origin }));
}

/**
 * Build both engines from records (startup path, main thread, before any window).
 * A Strict parse failure leaves working Balanced protection and explains why.
 */
export function enginesFromRecords(records: readonly ListRecord[], strictError = ''): EngineSet {
  const balanced = HorizonShield.fromLists(sourcesOf(records, false));
  if (!records.some((record) => record.strictOnly)) return enginesFromParsed(records, [balanced], strictError);
  try {
    return enginesFromParsed(records, [balanced, HorizonShield.fromLists(sourcesOf(records, true))]);
  } catch (failure: unknown) {
    return enginesFromParsed(records, [balanced], `Strict filters could not be parsed: ${failure instanceof Error ? failure.message : String(failure)}`);
  }
}

function sourcesOf(records: readonly ListRecord[], strict: boolean): { name: string; text: string }[] {
  return records.filter((record) => strict || !record.strictOnly).map((record) => ({ name: record.title, text: record.text }));
}

function enginesFromParsed(records: readonly ListRecord[], shields: readonly HorizonShield[], strictError = ''): EngineSet {
  const base = records.filter((record) => !record.strictOnly);
  const strictAvailable = shields.length > 1;
  const balanced = { shield: shields[0]!, status: { state: 'active', mode: 'balanced', strictAvailable, strictError: strictAvailable ? '' : strictError, lists: listInfo(base), detail: '' } as ShieldStatus };
  return strictAvailable
    ? { balanced, strict: { shield: shields[1]!, status: { state: 'active', mode: 'strict', strictAvailable, strictError: '', lists: listInfo(records), detail: '' } } }
    : { balanced };
}

const probeFrame = { origin: 'https://news.example', parent: null };
const probe = (url: string): Electron.OnBeforeRequestListenerDetails =>
  ({ id: 1, url, method: 'GET', resourceType: 'script', referrer: '', timestamp: 0, uploadData: [], webContentsId: 1, frame: probeFrame } as unknown as Electron.OnBeforeRequestListenerDetails);

/** A well-known request each approved network list blocks on its own (checked against the bundled lists). */
const LIST_PROBES: Readonly<Record<string, readonly [string, string]>> = {
  easylist: ['https://securepubads.g.doubleclick.net/tag/js/gpt.js', 'a known ad script'],
  easyprivacy: ['https://www.google-analytics.com/analytics.js', 'a known tracking script'],
};

/** Why a set would block ordinary web addresses in either mode, or undefined (`ordinary-traffic.ts`). */
export function setOverblocks(set: EngineSet): string | undefined {
  for (const [label, engine] of [['Balanced', set.balanced.shield], ['Strict', set.strict?.shield]] as const) {
    const problem = engine === undefined ? undefined : overblockingProblem(engine);
    if (problem !== undefined) return `${label} engine ${problem}`;
  }
  return undefined;
}

/** Compatibility check: a new engine must leave ordinary addresses alone and still make well-known decisions for its lists. */
export function compatibilityProblem(set: EngineSet, names: readonly string[] = ['easylist']): string | undefined {
  const overblocks = setOverblocks(set);
  if (overblocks !== undefined) return overblocks;
  for (const [label, engine] of [['Balanced', set.balanced.shield], ['Strict', set.strict?.shield]] as const) {
    if (engine === undefined) continue;
    for (const name of names) {
      const known = LIST_PROBES[name];
      if (known !== undefined && engine.decide(probe(known[0])).action !== 'block') return `${label} engine no longer blocks ${known[1]}`;
    }
    if (engine.decide(probe('https://news.example/static/app.js')).action !== 'allow') return `${label} engine blocks ordinary first-party content`;
  }
  return undefined;
}

function filterLines(text: string): number {
  let count = 0;
  for (const line of text.split('\n')) if (line.trim() && !line.startsWith('!') && !line.startsWith('[')) count += 1;
  return count;
}

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export interface UpdaterOptions {
  readonly cache: FilterCache;
  readonly transport: Transport;
  /** Active records at startup (bundled or downloaded); also the approved-source list. */
  readonly records: readonly ListRecord[];
  /** Bundled records, the floor for rollback and verification. */
  readonly bundled: readonly ListRecord[];
  readonly updatedAt: string;
  /** Publish the validated engine catalog; must not touch hooks, tabs or media. */
  readonly apply: (set: EngineSet) => void;
  readonly onChange: () => void;
  readonly available: boolean;
  readonly startupNotice?: string;
  /** Why Strict is unavailable at startup, kept when a set without Strict is rebuilt. */
  readonly strictError?: string;
  readonly limits?: Partial<UpdateLimits>;
  readonly parse?: (sets: readonly (readonly string[])[]) => Promise<ParsedEngine[]>;
  readonly now?: () => Date;
  /** Approved lists the owner turned off; they are neither parsed nor downloaded. */
  readonly disabled?: readonly string[];
  /** Save a changed list choice (normal-profile preferences), after it is applied. */
  readonly saveSelection?: (disabled: readonly string[]) => void;
}

export class FilterUpdater {
  private records: ListRecord[];
  private disabled: readonly string[];
  private readonly limits: UpdateLimits;
  private current: ListUpdateState;
  private readonly observers = new Set<(state: ListUpdateState) => void>();

  constructor(private readonly options: UpdaterOptions) {
    this.records = [...options.records];
    this.disabled = selectLists(options.records, options.disabled).disabled;
    this.limits = { ...DEFAULT_LIMITS, ...options.limits };
    this.current = {
      status: 'idle', checkedAt: '', updatedAt: options.updatedAt, available: options.available,
      canRevert: options.available && options.cache.hasPrevious(),
      detail: options.available ? options.startupNotice ?? '' : 'List updates are unavailable while Horizon Shield is off for this session.',
    };
  }

  get state(): ListUpdateState { return { ...this.current }; }
  get active(): readonly ListRecord[] { return this.records; }
  /** Every approved list with provenance and the owner's choice, in catalog order. */
  get catalog(): ListCatalogEntry[] {
    return this.records.map((record) => ({ name: record.name, title: record.title,
      purpose: LIST_PURPOSE[record.name] ?? (record.strictOnly ? 'Annoyances' : 'Ads and trackers'), strictOnly: record.strictOnly,
      enabled: !this.disabled.includes(record.name), version: record.version, origin: record.origin,
      source: record.url, license: record.license, attribution: record.attribution }));
  }
  addObserver(observer: (state: ListUpdateState) => void): () => void {
    this.observers.add(observer); return () => { this.observers.delete(observer); };
  }

  /** Download, verify, parse off-thread, store, then apply. Any failure keeps current lists. */
  async check(): Promise<ListUpdateState> {
    if (!this.current.available || this.current.status === 'checking') return this.state;
    const hosts = [...new Set(this.records.filter((record) => !this.disabled.includes(record.name)).map((record) => new URL(record.url).hostname))];
    this.set({ status: 'checking', operation: 'check', detail: `Checking ${hosts.join(' and ')} for newer lists…` });
    try {
      const downloaded = new Map<string, Uint8Array>();
      const changed: ListRecord[] = [];
      const next: ListRecord[] = [];
      for (const record of this.records) {
        // A list the owner turned off is not downloaded; its stored version is kept for later.
        if (this.disabled.includes(record.name)) { next.push(record); continue; }
        const data = await this.download(record);
        const text = this.validate(record, data);
        const version = listVersion(text)!;
        if (version > record.version) {
          const updated: ListRecord = { ...record, version, text, origin: 'downloaded', sha256: '' };
          downloaded.set(record.name, data); changed.push(updated); next.push(updated);
        } else next.push(record);
      }
      if (changed.length === 0) {
        this.set({ status: 'current', checkedAt: this.now().toISOString(), detail: `Lists are up to date (${this.describe(this.records.filter((record) => !this.disabled.includes(record.name)))}).` });
        return this.state;
      }
      const set = await this.build(next);
      const now = this.now(); // Timestamp the validated set being saved, not download start.
      // Persist first, so the active engines always match what the next start loads.
      const stored = next.map((record) => downloaded.has(record.name) ? { ...record, sha256: this.options.cache.storeList(downloaded.get(record.name)!) } : record);
      const previous = this.manifest(this.records);
      const fetched = new Map(previous.lists.map((entry) => [entry.name, entry.fetchedAt]));
      for (const record of changed) fetched.set(record.name, now.toISOString());
      this.options.cache.commit(manifestFor(stored, now.toISOString(), fetched), previous);
      this.options.apply(set);
      this.records = stored;
      this.set({ status: 'updated', checkedAt: this.now().toISOString(), updatedAt: now.toISOString(), canRevert: true,
        detail: `Updated ${this.describe(changed)}. New requests use them now; pages already open are not reloaded.` });
    } catch (error: unknown) {
      this.set({ status: 'failed', checkedAt: this.now().toISOString(),
        detail: `Update failed: ${error instanceof Error ? error.message : String(error)}. The current lists stay active.` });
    }
    return this.state;
  }

  /**
   * Turn one approved list on or off. Refusals throw before anything changes. New engines
   * are parsed off the main thread and checked like an update, then swapped in by
   * reference: no hook, tab or page is touched and nothing reloads.
   */
  setListEnabled(name: string, enabled: boolean): Promise<ListUpdateState> {
    const record = this.records.find((item) => item.name === name);
    if (!this.current.available || record === undefined) throw new Error('Unknown filter list');
    if (this.current.status === 'checking') throw new Error('A list operation is in progress');
    const disabled = this.records.filter((item) => item.name === name ? !enabled : this.disabled.includes(item.name)).map((item) => item.name);
    if (!this.records.some((item) => !item.strictOnly && !disabled.includes(item.name))) throw new Error('At least one ads or tracker list must stay on');
    if (disabled.join(',') === this.disabled.join(',')) return Promise.resolve(this.state);
    return this.select(record, disabled, enabled);
  }

  private async select(record: ListRecord, disabled: readonly string[], enabled: boolean): Promise<ListUpdateState> {
    const verb = enabled ? 'on' : 'off';
    this.set({ status: 'checking', operation: 'select', detail: `Turning ${verb} ${record.title}…` });
    try {
      const set = await this.build(this.records, disabled);
      this.options.apply(set);
      this.disabled = disabled;
      try { this.options.saveSelection?.(disabled); } catch { /* The preferences store reports its own save problems. */ }
      this.set({ status: 'applied', detail: `${record.title} is ${verb}. New requests use the change now; pages already open are not reloaded.` });
    } catch (error: unknown) {
      this.set({ status: 'failed', detail: `Could not turn ${verb} ${record.title}: ${error instanceof Error ? error.message : String(error)}. The previous list choice stays active.` });
    }
    return this.state;
  }

  /** Return to the previous set (the last known-good lists before the latest change). */
  async revert(): Promise<ListUpdateState> {
    if (!this.current.available || this.current.status === 'checking' || !this.current.canRevert) return this.state;
    this.set({ status: 'checking', operation: 'rollback', detail: 'Restoring the previous lists…' });
    try {
      const previous = this.options.cache.previous(this.options.bundled);
      if (previous === undefined) throw new Error('no previous lists are stored');
      const set = await this.build(previous.records);
      this.options.cache.commit(this.manifest(previous.records, previous.updatedAt), this.manifest(this.records));
      this.options.apply(set);
      this.records = previous.records;
      this.set({ status: 'reverted', updatedAt: previous.updatedAt, canRevert: true,
        detail: `Restored the previous lists (${this.describe(this.records)}). Pages already open are not reloaded.` });
    } catch (error: unknown) {
      this.set({ status: 'failed', detail: `Could not restore the previous lists: ${error instanceof Error ? error.message : String(error)}. The current lists stay active.` });
    }
    return this.state;
  }

  private now(): Date { return this.options.now?.() ?? new Date(); }

  private set(change: Partial<ListUpdateState>): void {
    this.current = { ...this.current, ...change };
    for (const observer of this.observers) observer(this.state);
    this.options.onChange();
  }

  private describe(records: readonly ListRecord[]): string {
    // Versions are UTC minute stamps; same-day releases differ only by time.
    const v = (record: ListRecord): string => record.version;
    return records.map((record) => `${record.title} ${v(record).slice(0, 4)}-${v(record).slice(4, 6)}-${v(record).slice(6, 8)} ${v(record).slice(8, 10)}:${v(record).slice(10, 12)} UTC`).join(', ');
  }

  /** The manifest that describes the current records, keeping their recorded fetch times. */
  private manifest(records: readonly ListRecord[], updatedAt = this.current.updatedAt): Manifest {
    if (!records.some((record) => record.origin === 'downloaded')) return BUNDLED_MANIFEST;
    return manifestFor(records, updatedAt);
  }

  /** Engines for the lists the owner keeps on; every approved record stays stored and listed. */
  private async build(all: readonly ListRecord[], disabled: readonly string[] = this.disabled): Promise<EngineSet> {
    const chosen = selectLists(all, disabled);
    const records = chosen.enabled;
    const strict = records.some((record) => record.strictOnly);
    const sets = strict ? [sourcesOf(records, false), sourcesOf(records, true)] : [sourcesOf(records, false)];
    const engines = await (this.options.parse ?? parseOffThread)(sets.map((set) => set.map((source) => source.text)));
    const shields = engines.map((parsed, index) => HorizonShield.fromSerialized(parsed, sets[index]!.map((source) => source.name)));
    const set = enginesFromParsed(records, shields, this.options.strictError || chosen.strictError);
    const problem = compatibilityProblem(set, records.map((record) => record.name));
    if (problem) throw new UpdateError(`the new lists failed a compatibility check (${problem})`);
    return set;
  }

  private validate(record: ListRecord, data: Uint8Array): string {
    let text: string;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(data); } catch { throw new UpdateError(`${record.title}: not valid UTF-8`); }
    const problem = formatProblem(text, record.text);
    if (problem !== undefined) throw new UpdateError(`${record.title}: ${problem}`);
    if (listHeader(text, 'Title') !== record.title) throw new UpdateError(`${record.title}: unexpected list title`);
    const version = listVersion(text);
    if (version === undefined) throw new UpdateError(`${record.title}: missing or malformed version`);
    if (version < record.version) throw new UpdateError(`${record.title}: the server offered an older version than the one in use`);
    const lines = filterLines(text);
    if (lines < this.limits.minFilterLines) throw new UpdateError(`${record.title}: only ${lines} filter lines`);
    return text;
  }

  /** Download one list with bounded retries; only network failures and 5xx are retried. */
  private async download(record: ListRecord): Promise<Uint8Array> {
    let last: unknown;
    for (let attempt = 1; attempt <= this.limits.attempts; attempt++) {
      try {
        return await this.fetchFollowing(approvedListUrl(record.url), record.title);
      } catch (error: unknown) {
        last = error;
        if (error instanceof UpdateError) throw error;
        if (attempt < this.limits.attempts) await delay(this.limits.backoffMs * attempt);
      }
    }
    throw new UpdateError(`${record.title}: download failed (${last instanceof Error ? last.message : String(last)})`);
  }

  private async fetchFollowing(start: URL, title: string): Promise<Uint8Array> {
    let url = start;
    for (let hop = 0; ; hop++) {
      const signal = AbortSignal.timeout(this.limits.timeoutMs);
      const response = await this.options.transport(url.href, signal);
      if (REDIRECTS.has(response.status)) {
        response.cancel();
        if (hop >= this.limits.maxRedirects) throw new UpdateError(`${title}: too many redirects`);
        let target: URL;
        try { target = new URL(response.location ?? '', url); } catch { throw new UpdateError(`${title}: invalid redirect`); }
        try { url = approvedListUrl(target.href, start.hostname); } catch { throw new UpdateError(`${title}: refused redirect to ${target.protocol}//${target.host}`); }
        continue;
      }
      if (response.status >= 500) { response.cancel(); throw new Error(`HTTP ${response.status}`); }
      if (response.status !== 200) { response.cancel(); throw new UpdateError(`${title}: HTTP ${response.status}`); }
      return await this.readBounded(response, signal, title);
    }
  }

  private async readBounded(response: Hop, signal: AbortSignal, title: string): Promise<Uint8Array> {
    const parts: Uint8Array[] = [];
    let total = 0;
    for await (const chunk of response.chunks) {
      if (signal.aborted) { response.cancel(); throw new Error('timed out'); }
      total += chunk.byteLength;
      if (total > this.limits.maxBytes) { response.cancel(); throw new UpdateError(`${title}: larger than ${Math.round(this.limits.maxBytes / 1048576)} MiB`); }
      parts.push(chunk);
    }
    if (signal.aborted) throw new Error('timed out');
    return Buffer.concat(parts);
  }
}
