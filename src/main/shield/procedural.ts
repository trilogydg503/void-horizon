/**
 * BUG-142: procedural cosmetic rules (`#?#…:has-text(…)`, `:upward`, `:xpath`, …).
 *
 * The engine turns each hiding rule into a marker attribute plus a CSS rule
 * `[attribute] { display: none !important }`; that CSS rides along with the normal cosmetic
 * stylesheet (`HorizonShield.cosmeticsFor`). The page-side preload (`procedural-preload.ts`) only
 * finds matching elements and sets the attribute. Lists stay data: selectors are evaluated by
 * Ghostery's matcher, never executed as code.
 *
 * Rules with an action (`:remove()`, `:style()`, `:remove-attr()`, …) are not sent: Horizon Shield
 * hides only.
 */

/**
 * EasyList and Fanboy write procedural rules with ABP's `#?#` (and exceptions with `#@?#`).
 * Ghostery 2.20.1's line classifier marks those lines unsupported and drops them before parsing,
 * while the same rule in uBO's `##` / `#@#` form is parsed and classified as extended. Only lines
 * whose prefix is a plain domain list are rewritten, so network rules are never touched.
 */
const PROCEDURAL_MARKER = /^([a-z0-9.*,~_-]*)#(@?)\?#(?=\S)/gim;

/** List text for the main engine, startup and list-update worker alike (both must parse identically). */
export function proceduralFilterText(text: string): string {
  return text.replace(PROCEDURAL_MARKER, '$1#$2#');
}

/** Ghostery's AST for one selector. Treated as opaque, engine-produced, structured-clone data. */
export type ProceduralAst = unknown;

export interface ProceduralRule {
  readonly ast: ProceduralAst;
  readonly attribute: string;
}

/** What `getCosmeticsFilters` returns in `extended`. */
export interface EngineExtendedRule {
  readonly ast: ProceduralAst;
  readonly attribute?: string | undefined;
  readonly directive?: unknown;
}

export interface ProceduralRules {
  readonly rules: readonly ProceduralRule[];
  /** Rules with an action other than hiding, or an unusable marker; not sent to the page. */
  readonly skipped: number;
}

/** Bounds for the IPC reply. The bundled lists give a few rules per site; these leave ample room. */
export const MAX_PROCEDURAL_RULES = 512;
export const MAX_PROCEDURAL_BYTES = 256 * 1024;

/** The engine's marker is a short hash token; anything else is refused rather than used as an attribute name. */
const ATTRIBUTE = /^[a-z][a-z0-9-]{0,63}$/i;

/** Keep hide-only rules with a valid marker, within count and size bounds. */
export function boundProceduralRules(extended: readonly EngineExtendedRule[]): ProceduralRules {
  const rules: ProceduralRule[] = [];
  let skipped = 0;
  let bytes = 0;
  for (const rule of extended) {
    if (rule.directive !== undefined || typeof rule.attribute !== 'string' || !ATTRIBUTE.test(rule.attribute)) {
      skipped++;
      continue;
    }
    let size: number;
    try {
      size = JSON.stringify(rule.ast)?.length ?? Infinity;
    } catch {
      size = Infinity;
    }
    if (rules.length >= MAX_PROCEDURAL_RULES || bytes + size > MAX_PROCEDURAL_BYTES) {
      skipped++;
      continue;
    }
    bytes += size;
    rules.push({ ast: rule.ast, attribute: rule.attribute });
  }
  return { rules, skipped };
}
