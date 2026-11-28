/**
 * BUG-141: Horizon Shield pop-up rules.
 *
 * EasyList ships thousands of `$popup` rules (its `*_popup.txt` sections, including the adult
 * pop-up ad servers). Ghostery 2.20.1's option parser does not know `popup` and drops the
 * whole filter, so none of them ever ran: a click anywhere on a page could open an ad tab.
 *
 * This module extracts those rules from the enabled lists' text and rewrites each one as a
 * `$subdocument` rule for a separate, network-only engine (`HorizonShield.decidePopup`). That
 * engine is consulted only for pop-up and new-tab targets (TabManager), never for ordinary
 * requests, so the rewrite cannot block a real subframe.
 *
 * Why `subdocument`: Ghostery treats every `main_frame` request as first-party, which would make
 * `$popup,third-party` never match. `subdocument` has no special casing, so party (`third-party`)
 * and opener scoping (`domain=`) keep their list meaning, judged against the opener's page.
 *
 * Pure text processing: list content is data, never executed.
 */

/** Content-type options. A pop-up rule's own types are replaced by the single pop-up type. */
const CONTENT_TYPES = new Set([
  'all', 'image', 'media', 'object', 'object-subrequest', 'other', 'ping', 'beacon', 'script', 'css', 'stylesheet',
  'frame', 'subdocument', 'xhr', 'xmlhttprequest', 'websocket', 'font', 'doc', 'document', 'popup', 'popunder',
  'webrtc', 'genericblock', 'generichide', 'elemhide', 'specifichide', 'ghide', 'shide', 'ehide',
]);

/** Options that would turn a pop-up rule into something other than block/allow; such lines are skipped. */
const NOT_BLOCK_OR_ALLOW = /^(csp|redirect|redirect-rule|removeparam|queryprune|replace|header|permissions|urltransform|uritransform|rewrite|empty|mp4)(=|$)/;

/** The type every rewritten pop-up rule uses (see the module comment). */
export const POPUP_RULE_TYPE = 'subdocument';

/** Cosmetic and scriptlet separators: such lines are never network rules. */
const COSMETIC = /#[@?$%]?#|#\+js|#@\+js|\$\$|\$@\$/;

export interface PopupFilterText {
  /** Rewritten rules, one per line, for the pop-up engine. */
  readonly text: string;
  /** How many `$popup` rules (blocking and exceptions) were carried over. */
  readonly count: number;
}

/** Rewrite one list line, or return undefined when it is not a usable `$popup` rule. */
export function popupRule(raw: string): string | undefined {
  const line = raw.trim();
  if (line === '' || line.startsWith('!') || line.startsWith('[') || COSMETIC.test(line)) return undefined;
  const dollar = line.lastIndexOf('$');
  if (dollar < 0) return undefined;
  const options = line.slice(dollar + 1).split(',').map((option) => option.trim());
  if (!options.includes('popup')) return undefined;
  const kept: string[] = [];
  for (const option of options) {
    if (option === '') return undefined;
    if (NOT_BLOCK_OR_ALLOW.test(option)) return undefined;
    if (!CONTENT_TYPES.has(option.replace(/^~/, ''))) kept.push(option);
  }
  // A rule with no address pattern ("$popup,third-party,domain=site.example") means "pop-ups opened
  // from these sites". It must name at least one opener site, or it would refuse every pop-up anywhere.
  if (dollar === 0 && !kept.some(namesOpenerSite)) return undefined;
  return `${line.slice(0, dollar)}$${[...kept, POPUP_RULE_TYPE].join(',')}`;
}

/** `domain=`/`from=` naming at least one site positively (not only `~excluded` ones). */
function namesOpenerSite(option: string): boolean {
  const match = /^(?:domain|from)=(.+)$/.exec(option);
  return match !== null && match[1]!.split('|').some((site) => site !== '' && !site.startsWith('~'));
}

/** Every usable `$popup` rule in `text`, rewritten for the pop-up engine. */
export function popupFilterText(text: string): PopupFilterText {
  const rules: string[] = [];
  const lines: string[] = [];
  for (const line of text.split('\n')) {
    const rule = popupRule(line);
    if (rule !== undefined) { rules.push(rule); lines.push(rule); continue; }
    // BUG-143: keep uBlock's `!#if` structure so a conditional `$popup` rule keeps its condition.
    const directive = line.trim();
    if (directive.startsWith('!#if ') || directive === '!#else' || directive === '!#endif') lines.push(directive);
  }
  return { text: lines.join('\n'), count: rules.length };
}

/** Shows an engine rule in list terms: the internal pop-up type reads as `popup` again. */
export function popupRuleLabel(rule: string | undefined): string | undefined {
  if (rule === undefined) return undefined;
  const dollar = rule.lastIndexOf('$');
  if (dollar < 0) return rule;
  const options = rule.slice(dollar + 1).split(',').map((option) => (option === POPUP_RULE_TYPE || option === 'frame' ? 'popup' : option));
  return `${rule.slice(0, dollar)}$${options.join(',')}`;
}
