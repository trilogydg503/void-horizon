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
      return { shield, status: { state: 'active', lists, detail: '' } };
    } catch (engineError: unknown) {
      error = `The filter engine could not load the bundled lists (${engineError instanceof Error ? engineError.message : String(engineError)})`;
    }
  } else {
    error = baseline.error;
  }
  if (!confirmUnprotected(error)) return undefined;
  return { shield: HorizonShield.fromLists([]), status: { state: 'unprotected', lists: [], detail: error } };
}
