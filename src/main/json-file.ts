/**
 * Crash-safe versioned JSON files in the app-data folder, shared by preferences,
 * bookmarks and history (profile storage).
 *
 * - Reads are bounded, regular-file only, strict UTF-8 and require an object with a
 *   positive integer `schema`. A higher schema is reported, never parsed or replaced.
 * - Writes are atomic: temporary file, fsync, rename. Optionally the replaced file is
 *   first copied to a backup (the last known-good copy).
 * - A damaged file is copied aside before anything replaces it (never overwriting a
 *   copy; the newest few kept). Callers must not write when that copy fails.
 */
import fs from 'node:fs';
import path from 'node:path';

const KEPT_ASIDE = 5;

export type VersionedRead =
  | { readonly kind: 'missing' }
  | { readonly kind: 'unreadable'; readonly reason: string; readonly regular: boolean }
  | { readonly kind: 'newer'; readonly schema: number }
  | { readonly kind: 'ok'; readonly record: Record<string, unknown> };

export function errorCode(error: unknown): string {
  const code = (error as NodeJS.ErrnoException).code;
  return code ?? (error instanceof Error ? error.message : String(error));
}

export function readVersionedJson(file: string, maxBytes: number, schema: number): VersionedRead {
  let raw: Buffer;
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile()) return { kind: 'unreadable', reason: 'not a regular file', regular: false };
    if (stat.size > maxBytes) return { kind: 'unreadable', reason: `larger than ${maxBytes / 1024} KiB`, regular: true };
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
  const found = record['schema'];
  if (typeof found !== 'number' || !Number.isSafeInteger(found) || found < 1) return { kind: 'unreadable', reason: 'missing or invalid schema version', regular: true };
  if (found > schema) return { kind: 'newer', schema: found };
  return { kind: 'ok', record };
}

/** Atomically replace `file` with `value` as JSON. With `backup`, the replaced file is copied there first. */
export function writeJsonAtomic(file: string, value: unknown, backup?: string, maxBytes = Infinity): void {
  const serialized = `${JSON.stringify(value, null, 2)}\n`;
  if (Buffer.byteLength(serialized, 'utf8') > maxBytes) throw new RangeError('Saved JSON exceeds its reader size limit');
  const temporary = `${file}.${process.pid}.tmp`;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const handle = fs.openSync(temporary, 'w');
    try { fs.writeFileSync(handle, serialized, 'utf8'); fs.fsyncSync(handle); } finally { fs.closeSync(handle); }
    if (backup !== undefined) {
      try { fs.copyFileSync(file, backup); }
      catch (error: unknown) { if (errorCode(error) !== 'ENOENT') throw error; }
    }
    fs.renameSync(temporary, file);
  } catch (error: unknown) {
    try { fs.rmSync(temporary, { force: true }); } catch { /* The caller reports the original error. */ }
    throw error;
  }
}

/** Copies set aside for `prefix` (for example `history`), oldest first. */
export function asideCopies(directory: string, prefix: string): string[] {
  const pattern = new RegExp(`^${prefix}\\.(?:unreadable|repaired)-\\d{8}T\\d{9}Z(?:-\\d+)?\\.json$`);
  try { return fs.readdirSync(directory).filter((entry) => pattern.test(entry)).sort(); } catch { return []; }
}

/**
 * Copy a damaged file aside before it is replaced and keep only the newest few copies.
 * `note` is the sentence to append to the caller's notice.
 */
export function setAside(directory: string, file: string, prefix: string, kind: 'unreadable' | 'repaired', label: string): { ok: boolean; note: string } {
  const stamp = new Date().toISOString().replace(/[-:.]/g, '');
  const failed = (reason: string): { ok: boolean; note: string } =>
    ({ ok: false, note: ` The ${label} file could not be copied aside (${reason}), so it was left unchanged and changes in this session are not saved.` });
  try {
    for (let index = 0; index < 100; index++) {
      const name = `${prefix}.${kind}-${stamp}${index ? `-${index}` : ''}.json`;
      try {
        fs.copyFileSync(file, path.join(directory, name), fs.constants.COPYFILE_EXCL);
      } catch (error: unknown) {
        if (errorCode(error) === 'EEXIST') continue;
        throw error;
      }
      const copies = asideCopies(directory, prefix);
      for (const old of copies.slice(0, Math.max(0, copies.length - KEPT_ASIDE))) fs.rmSync(path.join(directory, old), { force: true });
      return { ok: true, note: ` The ${label} file was kept as ${name}.` };
    }
    return failed('too many copies');
  } catch (error: unknown) {
    return failed(errorCode(error));
  }
}
