/**
 * BUG-128 diagnostic variants (test-only; never packaged). The EasyList checkbox switches three
 * things at once: EasyList network rules, EasyList cosmetic rules and the authored player
 * pruning. Each variant changes one of them, on the same validated list bytes, so a YouTube
 * refusal can be attributed. EasyPrivacy and the Strict annoyance list are never changed.
 */
import type { ListRecord } from '../../src/main/shield/filter-cache';

export type EasyListPart = 'full' | 'network' | 'cosmetic' | 'off';

export interface Bug128Variant {
  readonly id: string;
  readonly easylist: EasyListPart;
  readonly pruning: boolean;
  readonly label: string;
}

export const BUG128_VARIANTS: readonly Bug128Variant[] = [
  { id: 'A', easylist: 'full', pruning: true, label: 'opt-in diagnostic: EasyList on, pruning forced on' },
  { id: 'B', easylist: 'full', pruning: false, label: 'EasyList on, pruning off' },
  { id: 'C', easylist: 'network', pruning: false, label: 'EasyList network rules only, pruning off' },
  { id: 'D', easylist: 'cosmetic', pruning: false, label: 'EasyList cosmetic rules only, pruning off' },
  { id: 'E', easylist: 'off', pruning: false, label: "owner's workaround: EasyList off, pruning off" },
  { id: 'F', easylist: 'off', pruning: true, label: 'EasyList off, pruning forced on' },
];

export function bug128Variant(id: string | undefined): Bug128Variant | undefined {
  return BUG128_VARIANTS.find((variant) => variant.id === id);
}

/** Element hiding/exception syntax: `domains##`, `#@#`, `#?#`, `#$#`, `#%#` and their `@` forms. */
const COSMETIC = /^[^\s/|$]*#@?[?$%]?#/;

/** True for a cosmetic rule; comments, headers and blank lines are neither kind. */
export function isCosmeticRule(line: string): boolean {
  return COSMETIC.test(line.trim());
}

function isRule(line: string): boolean {
  const trimmed = line.trim();
  return trimmed !== '' && !trimmed.startsWith('!') && !trimmed.startsWith('[');
}

/** Keep comments/headers and only the requested rule kind. */
export function easyListPart(text: string, part: 'network' | 'cosmetic'): string {
  return text.split(/\r?\n/).filter((line) => !isRule(line) || isCosmeticRule(line) === (part === 'cosmetic')).join('\n');
}

/**
 * The records a variant runs with. A partial EasyList keeps its version but gets a title that
 * says so (the report shows it); its hash no longer describes the text, so it is marked.
 */
export function variantRecords(records: readonly ListRecord[], variant: Bug128Variant): ListRecord[] {
  const result: ListRecord[] = [];
  for (const record of records) {
    if (record.name !== 'easylist' || variant.easylist === 'full') { result.push(record); continue; }
    if (variant.easylist === 'off') continue;
    result.push({ ...record, title: `${record.title} [${variant.easylist} rules only, BUG-128 variant ${variant.id}]`,
      sha256: `derived-from:${record.sha256}`, text: easyListPart(record.text, variant.easylist) });
  }
  if (!result.some((record) => record.name === 'easyprivacy')) throw new Error('BUG-128 variants require EasyPrivacy');
  return result;
}
