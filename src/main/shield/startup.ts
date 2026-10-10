/**
 * Horizon Shield startup. Protection is never silently off: if the bundled
 * baseline or the engine fails, the user must explicitly choose to browse
 * without protection (default: quit), and the UI then shows Shield as OFF.
 */
import type { ShieldStatus } from '../../shared/browser';
import { loadBaseline } from './baseline';
import { HorizonShield } from './shield';

export interface ShieldStartup {
  readonly shield: HorizonShield;
  readonly status: ShieldStatus;
  readonly strict?: { readonly shield: HorizonShield; readonly status: ShieldStatus };
  readonly strictError?: string;
}

/** Returns undefined when the user declines to browse unprotected. */
export async function initializeShield(
  root: string,
  confirmUnprotected: (error: string) => boolean,
): Promise<ShieldStartup | undefined> {
  const baseline = await loadBaseline(root);
  let error: string;
  if (baseline.ok) {
    try {
      const shield = HorizonShield.fromLists(baseline.sources);
      const lists = baseline.lists.map((list) => ({ title: list.title, version: list.version }));
      // Optional Strict failure never drops the working Balanced baseline. Both engines
      // are built before browsing; selection only swaps an already-validated reference.
      const strictBaseline = await loadBaseline(root, { mode: 'strict' });
      let strict: ShieldStartup['strict'];
      let strictError = '';
      if (strictBaseline.ok) {
        try {
          strict = { shield: HorizonShield.fromLists(strictBaseline.sources), status: {
            state: 'active', mode: 'strict', strictAvailable: true, detail: '',
            lists: strictBaseline.lists.map((list) => ({ title: list.title, version: list.version })),
          } };
        } catch (failure: unknown) { strictError = `Strict filters could not be parsed: ${String(failure)}`; }
      } else strictError = strictBaseline.error;
      return { shield, strict, strictError, status: { state: 'active', mode: 'balanced',
        strictAvailable: strict !== undefined, strictError, lists, detail: '' } };
    } catch (engineError: unknown) {
      error = `The filter engine could not load the bundled lists (${engineError instanceof Error ? engineError.message : String(engineError)})`;
    }
  } else {
    error = baseline.error;
  }
  if (!confirmUnprotected(error)) return undefined;
  return { shield: HorizonShield.fromLists([]), status: { state: 'unprotected', lists: [], detail: error } };
}
