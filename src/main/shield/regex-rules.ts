/**
 * BUG-160: regex network rules whose last option value is itself a regex.
 *
 * uBlock filters write rules such as `/^https:…$/$script,to=com|de|in,ipaddress=/^64\.…$/`.
 * Ghostery 2.20.1 looks for the options at the LAST unescaped `$`. Here that `$` ends the option's
 * own regex, so the engine finds no options and takes the whole line, options included, as one
 * regular expression. Every `|` in the options then separates alternatives: on 2026-12-22 the
 * alternative `de` blocked any request whose address contains "de", on every site.
 *
 * The options that carry a regex value (`ipaddress=`, `header=`) are not supported by the engine,
 * which drops such rules whenever it does see the options. Dropping the misread lines gives the
 * same result, so no working rule is lost.
 */
import { proceduralFilterText } from './procedural';

/** `/pattern/$option` with a value, another option or the end of the line after the option name. */
const REGEX_WITH_OPTIONS = /^(?:@@)?\/.+\/\$~?[a-z][a-z0-9_-]*(?:[=,]|$)/i;

/** True for a regex rule with options that the engine would read as part of the pattern. */
export function isMisreadRegexRule(raw: string): boolean {
  const line = raw.trim();
  if (!line.startsWith('/') && !line.startsWith('@@/')) return false;
  let last = line.lastIndexOf('$');
  // The engine skips an escaped `\$`.
  while (last > 0 && line[last - 1] === '\\') last = line.lastIndexOf('$', last - 1);
  // It reads options only when the character after that `$` is not a slash.
  return last > 0 && line[last + 1] === '/' && REGEX_WITH_OPTIONS.test(line);
}

/** List text for the main engine, at startup and in the update worker alike (both must parse identically). */
export function engineFilterText(text: string): string {
  return proceduralFilterText(text).split('\n').filter((line) => !isMisreadRegexRule(line)).join('\n');
}
