/**
 * Downloaded filter lists in the profile (`<userData>/filters/`).
 *
 * - List files are content-addressed (`<sha256>.txt`) and never edited in place.
 * - `manifest.json` names the downloaded version in use for each approved list; lists it
 *   does not name use the bundled baseline. It is replaced atomically (temp, fsync,
 *   rename). Before each replacement the old manifest becomes `manifest.previous.json`,
 *   the last known-good set used for rollback.
 * - Startup verifies every named file (hash, size, UTF-8, title, version) before use.
 *   A damaged manifest or file falls back to the previous set, then to the bundled
 *   baseline, with an explanation. Protection is never dropped because of the cache.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { MAX_LIST_BYTES } from './baseline';

export const MANIFEST = 'manifest.json';
export const PREVIOUS_MANIFEST = 'manifest.previous.json';
// Eight approved entries need only a few KiB; corrupt metadata must not block startup.
export const MAX_MANIFEST_BYTES = 64 * 1024;
const SHA256 = /^[0-9a-f]{64}$/;
const VERSION = /^\d{12}$/;

/** One approved list as currently active. `text` is the verified list content. */
export interface ListRecord {
  readonly name: string;
  readonly title: string;
  readonly url: string;
  readonly strictOnly: boolean;
  readonly version: string;
  readonly sha256: string;
  readonly origin: 'bundled' | 'downloaded';
  /** Provenance from the bundled PROVENANCE.json, shown in the Shield panel. */
  readonly license: string;
  readonly attribution: string;
  readonly text: string;
}

export interface ManifestEntry { readonly name: string; readonly version: string; readonly sha256: string; readonly fetchedAt: string }
export interface Manifest { readonly schema: 1; readonly updatedAt: string; readonly lists: readonly ManifestEntry[] }

export const BUNDLED_MANIFEST: Manifest = Object.freeze({ schema: 1, updatedAt: '', lists: Object.freeze([]) });

/** `! Key: value` from a list header. */
export function listHeader(text: string, key: string): string | undefined {
  const match = new RegExp(`^! ${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}: (.+?)\\r?$`, 'm').exec(text.slice(0, 8192));
  return match?.[1]?.trim();
}

function errorText(error: unknown): string {
  return (error as NodeJS.ErrnoException).code ?? (error instanceof Error ? error.message : String(error));
}

function parseManifest(raw: string, names: ReadonlySet<string>): Manifest {
  const data = JSON.parse(raw) as unknown;
  if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new Error('not an object');
  const record = data as Record<string, unknown>;
  if (record['schema'] !== 1) throw new Error('unsupported schema');
  const updatedAt = record['updatedAt'];
  if (typeof updatedAt !== 'string' || updatedAt.length > 64) throw new Error('invalid updatedAt');
  const lists = record['lists'];
  if (!Array.isArray(lists) || lists.length > names.size) throw new Error('invalid lists');
  const seen = new Set<string>();
  const entries = (lists as unknown[]).map((item) => {
    if (typeof item !== 'object' || item === null) throw new Error('invalid entry');
    const entry = item as Record<string, unknown>;
    const { name, version, sha256, fetchedAt } = entry;
    if (typeof name !== 'string' || !names.has(name) || seen.has(name)) throw new Error('unknown or duplicate list');
    if (typeof version !== 'string' || !VERSION.test(version)) throw new Error(`${name}: invalid version`);
    if (typeof sha256 !== 'string' || !SHA256.test(sha256)) throw new Error(`${name}: invalid hash`);
    if (typeof fetchedAt !== 'string' || fetchedAt.length > 64) throw new Error(`${name}: invalid fetch time`);
    seen.add(name);
    return { name, version, sha256, fetchedAt };
  });
  return { schema: 1, updatedAt, lists: entries };
}

export class FilterCache {
  constructor(readonly directory: string) {}

  private file(sha256: string): string {
    return path.join(this.directory, `${sha256}.txt`);
  }

  /** Read and fully verify one cached list against its manifest entry and bundled metadata. */
  private verified(entry: ManifestEntry, bundled: ListRecord): ListRecord {
    const file = this.file(entry.sha256);
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.size > MAX_LIST_BYTES) throw new Error(`${bundled.title}: cached file is not a regular file within the size limit`);
    const data = fs.readFileSync(file);
    if (createHash('sha256').update(data).digest('hex') !== entry.sha256) throw new Error(`${bundled.title}: cached file failed its SHA-256 check`);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(data);
    if (!text.startsWith('[Adblock Plus') || listHeader(text, 'Title') !== bundled.title || listHeader(text, 'Version') !== entry.version)
      throw new Error(`${bundled.title}: cached file header does not match`);
    return { ...bundled, version: entry.version, sha256: entry.sha256, origin: 'downloaded', text };
  }

  private readManifest(name: string, names: ReadonlySet<string>): Manifest | undefined {
    let raw: string;
    try {
      const file = path.join(this.directory, name);
      const stat = fs.lstatSync(file);
      if (!stat.isFile() || stat.size > MAX_MANIFEST_BYTES) throw new Error('manifest is not a regular file within the size limit');
      raw = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file));
    } catch (error: unknown) {
      if (errorText(error) === 'ENOENT') return undefined;
      throw error;
    }
    return parseManifest(raw, names);
  }

  /** Records for a manifest: verified downloads over bundled ones; a newer bundled list wins. */
  resolve(manifest: Manifest, bundled: readonly ListRecord[]): ListRecord[] {
    return bundled.map((record) => {
      const entry = manifest.lists.find((item) => item.name === record.name);
      if (entry === undefined || entry.version < record.version) return record;
      return this.verified(entry, record);
    });
  }

  /**
   * Startup selection: current manifest, else the previous one, else bundled lists.
   * Never throws; `notice` explains any fallback. `updatedAt` is '' for bundled lists.
   */
  load(bundled: readonly ListRecord[]): { records: ListRecord[]; notice: string; updatedAt: string } {
    const names = new Set(bundled.map((record) => record.name));
    const problems: string[] = [];
    for (const [file, label] of [[MANIFEST, 'Downloaded filter lists'], [PREVIOUS_MANIFEST, 'The previous downloaded lists']] as const) {
      try {
        const manifest = this.readManifest(file, names);
        if (manifest === undefined) { if (file === MANIFEST) return { records: [...bundled], notice: '', updatedAt: '' }; continue; }
        const records = this.resolve(manifest, bundled);
        const kind = records.some((record) => record.origin === 'downloaded') ? 'previous downloaded lists are' : 'bundled lists are';
        const notice = problems.length ? `${problems.join(' ')} The ${kind} in use.` : '';
        return { records, notice, updatedAt: manifest.updatedAt };
      } catch (error: unknown) {
        problems.push(`${label} could not be used (${errorText(error)}).`);
      }
    }
    return { records: [...bundled], notice: `${problems.join(' ')} The bundled lists are in use.`, updatedAt: '' };
  }

  /** The verified previous set for rollback, or undefined when there is none. */
  previous(bundled: readonly ListRecord[]): { records: ListRecord[]; updatedAt: string } | undefined {
    const manifest = this.readManifest(PREVIOUS_MANIFEST, new Set(bundled.map((record) => record.name)));
    return manifest === undefined ? undefined : { records: this.resolve(manifest, bundled), updatedAt: manifest.updatedAt };
  }

  hasPrevious(): boolean {
    return fs.existsSync(path.join(this.directory, PREVIOUS_MANIFEST));
  }

  /** Store list bytes under their hash (atomic; an existing verified file is reused). */
  storeList(data: Uint8Array): string {
    const sha256 = createHash('sha256').update(data).digest('hex');
    fs.mkdirSync(this.directory, { recursive: true });
    const target = this.file(sha256);
    // Do not follow links or read oversized corrupt files merely to decide reuse.
    // A file with this hash must also have the incoming list's exact byte length.
    let stat: fs.Stats | undefined;
    try { stat = fs.lstatSync(target); }
    catch (error: unknown) { if (errorText(error) !== 'ENOENT') throw error; }
    if (stat?.isFile() && stat.size <= MAX_LIST_BYTES && stat.size === data.byteLength
      && createHash('sha256').update(fs.readFileSync(target)).digest('hex') === sha256) return sha256;
    this.writeAtomic(target, data);
    return sha256;
  }

  /** Make `next` current; the manifest it replaces (or the bundled set) becomes the previous one. */
  commit(next: Manifest, current: Manifest): void {
    fs.mkdirSync(this.directory, { recursive: true });
    this.writeAtomic(path.join(this.directory, PREVIOUS_MANIFEST), Buffer.from(`${JSON.stringify(current, null, 2)}\n`));
    this.writeAtomic(path.join(this.directory, MANIFEST), Buffer.from(`${JSON.stringify(next, null, 2)}\n`));
    this.collect([next, current]);
  }

  /** Remove list files no manifest refers to, and stale temporary files. */
  private collect(keep: readonly Manifest[]): void {
    const wanted = new Set(keep.flatMap((manifest) => manifest.lists.map((entry) => `${entry.sha256}.txt`)));
    for (const entry of fs.readdirSync(this.directory)) {
      if ((/^[0-9a-f]{64}\.txt$/.test(entry) && !wanted.has(entry)) || entry.endsWith('.tmp'))
        try { fs.rmSync(path.join(this.directory, entry), { force: true }); } catch { /* Retried on the next commit. */ }
    }
  }

  private writeAtomic(target: string, data: Uint8Array): void {
    const temporary = `${target}.${process.pid}.tmp`;
    try {
      const handle = fs.openSync(temporary, 'w');
      try { fs.writeFileSync(handle, data); fs.fsyncSync(handle); } finally { fs.closeSync(handle); }
      fs.renameSync(temporary, target);
    } catch (error: unknown) {
      try { fs.rmSync(temporary, { force: true }); } catch { /* Reported by the caller. */ }
      throw error;
    }
  }
}

/** The manifest describing a set of active records (downloaded entries only). */
export function manifestFor(records: readonly ListRecord[], updatedAt: string, fetched: ReadonlyMap<string, string> = new Map()): Manifest {
  return {
    schema: 1, updatedAt,
    lists: records.filter((record) => record.origin === 'downloaded')
      .map((record) => ({ name: record.name, version: record.version, sha256: record.sha256, fetchedAt: fetched.get(record.name) ?? updatedAt })),
  };
}
