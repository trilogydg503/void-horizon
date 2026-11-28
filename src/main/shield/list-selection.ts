/**
 * The owner's per-list choices (Shield panel → Filter lists).
 *
 * - Choices name approved lists only; unknown names (for example from a newer build
 *   with more lists) are ignored, never trusted.
 * - Balanced protection never ends up with no ads/tracker list. A saved choice that
 *   would do that keeps those lists on and explains why.
 * - Strict needs at least one annoyance list. When the owner turns every one off,
 *   Strict is unavailable for that reason; it is not reported as a load failure.
 */
import type { ListRecord } from './filter-cache';

/** Plain-language purpose shown beside each bundled list. */
export const LIST_PURPOSE: Readonly<Record<string, string>> = Object.freeze({
  easylist: 'Ads',
  easyprivacy: 'Trackers',
  'fanboy-annoyance': 'Annoyances: social widgets, popups and cookie-banner hiding',
  'ublock-filters': 'Ads, pop-ups and site scripts (uBlock Origin)',
});

export interface ListSelection {
  /** Records to parse, in catalog order. */
  readonly enabled: ListRecord[];
  /** Known lists that stay off, in catalog order. */
  readonly disabled: string[];
  /** Why Strict is unavailable because of this choice, or ''. */
  readonly strictError: string;
  /** Why a saved choice could not be applied as written, or ''. */
  readonly notice: string;
}

export function selectLists(records: readonly ListRecord[], disabled: readonly string[] = []): ListSelection {
  const off = new Set(disabled);
  let notice = '';
  if (records.some((record) => !record.strictOnly) && records.every((record) => record.strictOnly || off.has(record.name))) {
    for (const record of records) if (!record.strictOnly) off.delete(record.name);
    notice = 'Saved filter list choices would turn off every ads and tracker list, so those lists stay on.';
  }
  const enabled = records.filter((record) => !off.has(record.name));
  const strictOff = records.filter((record) => record.strictOnly && off.has(record.name));
  const strictError = strictOff.length > 0 && !enabled.some((record) => record.strictOnly)
    ? `${strictOff.map((record) => record.title).join(' and ')} ${strictOff.length === 1 ? 'is' : 'are'} turned off in Filter lists`
    : '';
  return { enabled, disabled: records.filter((record) => off.has(record.name)).map((record) => record.name), strictError, notice };
}
