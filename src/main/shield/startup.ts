/**
 * Horizon Shield startup. Protection is never silently off: if the bundled
 * baseline or the engine fails, the user must explicitly choose to browse
 * without protection (default: quit), and the UI then shows Shield as OFF.
 */
import type { ShieldStatus } from '../../shared/browser';
import { type BaselineResult, loadBaseline } from './baseline';
import { FilterCache, type ListRecord } from './filter-cache';
import { enginesFromRecords } from './filter-updates';
import { selectLists } from './list-selection';
import { HorizonShield } from './shield';

export interface ShieldStartup {
  readonly shield: HorizonShield;
  readonly status: ShieldStatus;
  readonly strict?: { readonly shield: HorizonShield; readonly status: ShieldStatus };
  readonly strictError?: string;
  /** Active lists (bundled or verified downloads); empty when unprotected. */
  readonly records: readonly ListRecord[];
  /** The bundled baseline: the floor for rollback. */
  readonly bundled: readonly ListRecord[];
  /** When the downloaded set in use was saved; '' for bundled lists. */
  readonly updatedAt: string;
  /** Why downloaded lists were not used, if they could not be. */
  readonly cacheNotice: string;
  /** Known lists the saved choice keeps off (catalog order). */
  readonly disabled: readonly string[];
  /** Why a saved list choice could not be applied as written, or ''. */
  readonly selectionNotice: string;
}

function records(result: Extract<BaselineResult, { ok: true }>): ListRecord[] {
  return result.lists.map((list, index) => ({
    name: list.name, title: list.title, url: list.url, strictOnly: list.strictOnly, version: list.version,
    sha256: list.sha256, origin: 'bundled', license: list.license, attribution: list.attribution, text: result.sources[index]!.text,
  }));
}

/**
 * Returns undefined when the user declines to browse unprotected. With `cacheDir`,
 * verified downloaded lists newer than the bundled ones are used; any cache problem
 * falls back to the previous downloaded set or the bundled lists, with a notice.
 */
export async function initializeShield(
  root: string,
  confirmUnprotected: (error: string) => boolean,
  { cacheDir, disabled = [] }: { cacheDir?: string; disabled?: readonly string[] } = {},
): Promise<ShieldStartup | undefined> {
  const baseline = await loadBaseline(root);
  let error: string;
  if (baseline.ok) {
    try {
      // Optional Strict failure never drops the working Balanced baseline. Both engines
      // are built before browsing; selection only swaps an already-validated reference.
      const strictBaseline = await loadBaseline(root, { mode: 'strict' });
      const strictError = strictBaseline.ok ? '' : strictBaseline.error;
      const bundled = records(strictBaseline.ok ? strictBaseline : baseline);
      const cached = cacheDir === undefined ? { records: bundled, notice: '', updatedAt: '' } : new FilterCache(cacheDir).load(bundled);
      let selected = cached;
      // Only lists the owner keeps on are parsed; every approved list stays in `records`.
      let chosen = selectLists(selected.records, disabled);
      let set;
      try {
        set = enginesFromRecords(chosen.enabled, strictError || chosen.strictError);
      } catch (cacheError: unknown) {
        if (selected.records.every((record) => record.origin === 'bundled')) throw cacheError;
        selected = { records: bundled, updatedAt: '',
          notice: `Downloaded lists could not be parsed (${cacheError instanceof Error ? cacheError.message : String(cacheError)}). The bundled lists are in use.` };
        chosen = selectLists(bundled, disabled);
        set = enginesFromRecords(chosen.enabled, strictError || chosen.strictError);
      }
      // A Strict list the owner turned off is a choice, not a startup failure to carry forward.
      return { shield: set.balanced.shield, status: set.balanced.status, strict: set.strict,
        strictError: chosen.strictError && !strictError ? '' : set.balanced.status.strictError ?? '',
        records: selected.records, bundled, updatedAt: selected.updatedAt, cacheNotice: selected.notice,
        disabled: chosen.disabled, selectionNotice: chosen.notice };
    } catch (engineError: unknown) {
      error = `The filter engine could not load the bundled lists (${engineError instanceof Error ? engineError.message : String(engineError)})`;
    }
  } else {
    error = baseline.error;
  }
  if (!confirmUnprotected(error)) return undefined;
  return { shield: HorizonShield.fromLists([]), status: { state: 'unprotected', lists: [], detail: error },
    records: [], bundled: [], updatedAt: '', cacheNotice: '', disabled: [], selectionNotice: '' };
}
