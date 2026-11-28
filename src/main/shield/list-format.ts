/**
 * Filter-list header formats (BUG-143 part 2).
 *
 * - `adblock-plus` (EasyList family): first line `[Adblock Plus …]`, `! Version: YYYYMMDDHHMM`.
 * - `ublock` (uBlock filters, `filters.min.txt`): first line `! Title: …`, no `! Version:`, and
 *   `! Last modified: Sat, 28 Nov 2026 16:29:06 +0000`. Its version is that instant in UTC as
 *   YYYYMMDDHHMM, so both formats compare the same way ("never older than the list in use").
 *
 * A list keeps its format: a download or cached copy must have the format of the bundled list
 * it replaces, so an EasyList file without `! Version:` is refused, never dated by its header.
 */

export type ListFormat = 'adblock-plus' | 'ublock';

/** `! Key: value` from a list header (first 8 KiB). */
export function listHeader(text: string, key: string): string | undefined {
  const match = new RegExp(`^! ${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}: (.+?)\\r?$`, 'm').exec(text.slice(0, 8192));
  return match?.[1]?.trim();
}

export function listFormat(text: string): ListFormat | undefined {
  if (text.startsWith('[Adblock Plus')) return 'adblock-plus';
  if (text.startsWith('! Title: ')) return 'ublock';
  return undefined;
}

export function isFilterListText(text: string): boolean {
  return listFormat(text) !== undefined;
}

/** Why `text` cannot replace `reference` (the bundled or current copy of the same list), or undefined. */
export function formatProblem(text: string, reference: string): string | undefined {
  const format = listFormat(text);
  if (format === undefined) return 'not a filter list';
  return format === listFormat(reference) ? undefined : 'the list header changed format';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** `[Sat, ]28 Nov 2026 16:29[:06] (+0000|UTC|GMT)`. */
const MODIFIED = /^(?:[A-Z][a-z]{2}, )?(\d{1,2}) ([A-Z][a-z]{2}) (\d{4}) (\d{2}):(\d{2})(?::\d{2})? (?:\+0000|UTC|GMT)$/;

/** The 12-digit version of a list, or undefined when its header has none (or a malformed one). */
export function listVersion(text: string): string | undefined {
  const format = listFormat(text);
  if (format === undefined) return undefined;
  const version = listHeader(text, 'Version');
  if (version !== undefined || format === 'adblock-plus') return version !== undefined && /^\d{12}$/.test(version) ? version : undefined;
  const modified = listHeader(text, 'Last modified');
  const match = modified === undefined ? null : MODIFIED.exec(modified);
  if (match === null) return undefined;
  const [, day = '', monthName = '', year = '', hour = '', minute = ''] = match;
  const month = MONTHS.indexOf(monthName) + 1;
  const d = Number(day), h = Number(hour), m = Number(minute);
  if (month === 0 || d < 1 || d > 31 || h > 23 || m > 59) return undefined;
  return `${year}${String(month).padStart(2, '0')}${day.padStart(2, '0')}${hour}${minute}`;
}
