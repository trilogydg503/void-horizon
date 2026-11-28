/**
 * BUG-142 procedural cosmetics, page side (sandboxed frame preload, isolated world).
 *
 * Asks the main process for the top-level page's hide-only procedural rules, finds matching
 * elements with Ghostery's matcher and sets each rule's marker attribute. Hiding itself is the
 * `[marker] { display: none !important }` CSS the main process already inserted. Nothing from the
 * lists runs as code, and nothing is exposed to the page.
 *
 * Sandboxed preloads cannot load npm packages, so the build bundles the matcher into this file
 * (`scripts/bundle-preloads.mjs`). Keep imports to `electron` and the matcher only.
 */
import { ipcRenderer } from 'electron';
import { querySelectorAll, type AST } from '@ghostery/adblocker-extended-selectors';

/** Must equal `PROCEDURAL_CHANNEL` in `cosmetics.ts` (unit-tested). */
export const PROCEDURAL_PRELOAD_CHANNEL = 'horizon:procedural-cosmetics';

export interface PageRule {
  readonly ast: AST;
  readonly attribute: string;
}

/** Re-scan pacing: at least `MIN_WAIT_MS` between passes, and a pass may use at most ~5% of the time. */
export const MIN_WAIT_MS = 100;
export const MAX_WAIT_MS = 2000;
export function nextWait(passMs: number): number {
  return Math.min(MAX_WAIT_MS, Math.max(MIN_WAIT_MS, Math.ceil(passMs * 20)));
}

/** Accept only the reply shape the main process sends. */
export function pageRules(reply: unknown): PageRule[] {
  if (!Array.isArray(reply)) return [];
  const rules: PageRule[] = [];
  for (const item of reply as unknown[]) {
    if (typeof item !== 'object' || item === null) continue;
    const { ast, attribute } = item as { ast?: unknown; attribute?: unknown };
    if (typeof attribute === 'string' && /^[a-z][a-z0-9-]{0,63}$/i.test(attribute) && typeof ast === 'object' && ast !== null) {
      rules.push({ ast: ast as AST, attribute });
    }
  }
  return rules;
}

/** One pass: mark every element each rule matches. A rule that throws is skipped. Returns elements newly marked. */
export function markMatches(root: Element, rules: readonly PageRule[], select: (root: Element, ast: AST) => Element[] = querySelectorAll): number {
  let marked = 0;
  for (const rule of rules) {
    let found: Element[];
    try {
      found = select(root, rule.ast);
    } catch {
      continue;
    }
    for (const element of found) {
      if (!element.hasAttribute(rule.attribute)) {
        element.setAttribute(rule.attribute, '');
        marked++;
      }
    }
  }
  return marked;
}

function start(rules: readonly PageRule[]): void {
  let wait = MIN_WAIT_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let observer: MutationObserver | undefined;
  const pass = (): void => {
    timer = undefined;
    const root = document.documentElement;
    if (root === null) return;
    const began = performance.now();
    markMatches(root, rules);
    wait = nextWait(performance.now() - began);
  };
  const begin = (): void => {
    pass();
    // Marking sets attributes only, and attributes are not observed, so a pass never re-triggers itself.
    observer = new MutationObserver(() => {
      if (timer === undefined) timer = setTimeout(pass, wait);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  };
  window.addEventListener('pagehide', () => {
    observer?.disconnect();
    if (timer !== undefined) clearTimeout(timer);
  }, { once: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin, { once: true });
  else begin();
}

if (typeof window !== 'undefined' && window === window.top && /^https?:$/.test(location.protocol)) {
  ipcRenderer.invoke(PROCEDURAL_PRELOAD_CHANNEL).then((reply: unknown) => {
    const rules = pageRules(reply);
    if (rules.length !== 0) start(rules);
  }).catch(() => undefined);
}
