/**
 * Bundled Horizon Shield baseline: unmodified EasyList/EasyPrivacy files in
 * `assets/filters/`, described by `PROVENANCE.json` (written by
 * `tools/update_baseline.py`). Loading is local-only: no network request is made.
 *
 * Every list is verified against its recorded SHA-256 before use. Any problem
 * returns an explicit error; the caller decides how to proceed (never silently
 * unprotected, see `startup.ts`).
 */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { isFilterListText } from './list-format';
import type { FilterListSource } from './shield';

export const MAX_LIST_BYTES = 16 * 1024 * 1024;
const MAX_LISTS = 8;
/** The list-name format IPC and preferences accept (shared `isListName`). */
const LIST_NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;

export interface BaselineList {
  readonly name: string;
  readonly title: string;
  readonly version: string;
  readonly lastModified: string;
  readonly url: string;
  readonly sha256: string;
  readonly license: string;
  readonly attribution: string;
  readonly strictOnly: boolean;
}

export type BaselineResult =
  | { readonly ok: true; readonly sources: FilterListSource[]; readonly lists: BaselineList[] }
  | { readonly ok: false; readonly error: string };

export function baselineDirectory(root: string): string {
  return path.join(root, 'assets', 'filters');
}

function text(record: Record<string, unknown>, key: string, pattern: RegExp = /^[^\0]{1,512}$/u): string {
  const value = record[key];
  if (typeof value !== 'string' || !pattern.test(value)) throw new Error(`PROVENANCE.json: invalid "${key}"`);
  return value;
}

export async function loadBaseline(root: string, { maxBytes = MAX_LIST_BYTES, mode = 'balanced' }:
  { maxBytes?: number; mode?: 'balanced' | 'strict' } = {}): Promise<BaselineResult> {
  const directory = baselineDirectory(root);
  try {
    let provenance: unknown;
    try {
      provenance = JSON.parse(await readFile(path.join(directory, 'PROVENANCE.json'), 'utf8'));
    } catch (error: unknown) {
      throw new Error(`PROVENANCE.json is missing or unreadable (${error instanceof Error ? error.message : String(error)})`, { cause: error });
    }
    const entries = (provenance as { lists?: unknown } | null)?.lists;
    if (!Array.isArray(entries) || entries.length === 0 || entries.length > MAX_LISTS) {
      throw new Error('PROVENANCE.json: expected a non-empty "lists" array');
    }
    const sources: FilterListSource[] = [];
    const lists: BaselineList[] = [];
    for (const entry of entries as unknown[]) {
      if (typeof entry !== 'object' || entry === null) throw new Error('PROVENANCE.json: invalid list entry');
      const record = entry as Record<string, unknown>;
      if (record['mode'] !== undefined && record['mode'] !== 'strict') throw new Error('PROVENANCE.json: invalid list mode');
      const strictOnly = record['mode'] === 'strict';
      if (strictOnly && mode === 'balanced') continue;
      // A bare file name only: provenance can never point outside assets/filters.
      const file = text(record, 'file', /^[a-z0-9][a-z0-9-]{0,63}\.txt$/);
      const sha256 = text(record, 'sha256', /^[0-9a-f]{64}$/);
      const title = text(record, 'title');
      const data = await readFile(path.join(directory, file));
      if (data.length > maxBytes) throw new Error(`${title}: ${data.length} bytes exceeds the ${maxBytes}-byte limit`);
      const actual = createHash('sha256').update(data).digest('hex');
      if (actual !== sha256) throw new Error(`${title}: SHA-256 mismatch; the bundled list is corrupt or was modified`);
      const content = new TextDecoder('utf-8', { fatal: true }).decode(data);
      if (!isFilterListText(content)) throw new Error(`${title}: not a filter list`);
      sources.push({ name: title, text: content });
      lists.push({
        name: text(record, 'name', LIST_NAME), title, sha256, strictOnly,
        version: text(record, 'version'), lastModified: text(record, 'lastModified'),
        url: text(record, 'url'), license: text(record, 'license'), attribution: text(record, 'attribution'),
      });
    }
    if (lists.length === 0) throw new Error('PROVENANCE.json: no Balanced baseline lists');
    if (mode === 'strict' && !lists.some((list) => list.strictOnly)) throw new Error('Strict annoyance filters are not bundled.');
    return { ok: true, sources, lists };
  } catch (error: unknown) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}
