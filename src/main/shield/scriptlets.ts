/**
 * BUG-143: filter-list scriptlets (`site##+js(name, arg, …)`), main-process side.
 *
 * Lists choose a scriptlet by name and pass string arguments; that is all they control. The code
 * that runs is VOID HORIZON's own fixed implementation (`scriptlet-preload.ts`), authored from
 * uBlock Origin's documented behaviour, never downloaded and never built from list text. A name
 * not in `SCRIPTLET_NAMES` is counted and ignored.
 */

/** Canonical names VOID HORIZON implements, with the uBlock Origin aliases that mean the same thing. */
export const SCRIPTLET_NAMES: Readonly<Record<string, ScriptletName>> = Object.freeze({
  'abort-on-property-read': 'aopr', aopr: 'aopr',
  'abort-on-property-write': 'aopw', aopw: 'aopw',
  'abort-current-script': 'acs', acs: 'acs', 'abort-current-inline-script': 'acs', acis: 'acs',
  'set-constant': 'set', set: 'set',
  'no-window-open-if': 'nowoif', nowoif: 'nowoif', 'window.open-defuser': 'nowoif',
  'no-setTimeout-if': 'nostif', nostif: 'nostif', 'setTimeout-defuser': 'nostif',
  'no-setInterval-if': 'nosiif', nosiif: 'nosiif', 'setInterval-defuser': 'nosiif',
  'addEventListener-defuser': 'aeld', aeld: 'aeld',
  'remove-node-text': 'rmnt', rmnt: 'rmnt',
});

export type ScriptletName = 'aopr' | 'aopw' | 'acs' | 'set' | 'nowoif' | 'nostif' | 'nosiif' | 'aeld' | 'rmnt';

export interface ScriptletCall {
  readonly name: ScriptletName;
  readonly args: readonly string[];
}

export interface ScriptletPlan {
  readonly calls: readonly ScriptletCall[];
  /** Matched rules naming a scriptlet VOID HORIZON does not implement (ignored). */
  readonly unsupported: number;
}

/**
 * Sites where list scriptlets never run. uBlock filters carries YouTube scriptlet rules for more
 * hosts than the two player origins; YouTube stays under the BUG-128 "Remove YouTube video ads"
 * setting, so no list script reaches any YouTube site. Matched as the site or a subdomain of it.
 */
export const SCRIPTLET_EXCLUDED_SITES: readonly string[] = Object.freeze(['youtube.com', 'youtube-nocookie.com', 'youtubekids.com']);

export function scriptletsExcluded(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return SCRIPTLET_EXCLUDED_SITES.some((site) => host === site || host.endsWith(`.${site}`));
}

export const MAX_SCRIPTLET_CALLS = 128;
export const MAX_SCRIPTLET_ARGS = 10;
export const MAX_SCRIPTLET_ARG_LENGTH = 2048;

/** uBlock Origin writes `name.js`; both spellings mean the same scriptlet. */
export function canonicalScriptlet(name: string): ScriptletName | undefined {
  const bare = name.trim().replace(/\.js$/, '');
  return Object.hasOwn(SCRIPTLET_NAMES, bare) ? SCRIPTLET_NAMES[bare] : undefined;
}

/** A matched, non-excepted script rule as Ghostery parses it. */
export interface ParsedScript {
  readonly name: string;
  readonly args: readonly string[];
}

/** Keep implemented scriptlets with bounded arguments, once each, up to `MAX_SCRIPTLET_CALLS`. */
export function planScriptlets(parsed: readonly ParsedScript[]): ScriptletPlan {
  const calls: ScriptletCall[] = [];
  const seen = new Set<string>();
  let unsupported = 0;
  for (const script of parsed) {
    const name = canonicalScriptlet(script.name);
    if (name === undefined || script.args.length > MAX_SCRIPTLET_ARGS ||
        script.args.some((arg) => typeof arg !== 'string' || arg.length > MAX_SCRIPTLET_ARG_LENGTH)) {
      unsupported++;
      continue;
    }
    const args = script.args.map((arg) => arg.trim());
    const key = JSON.stringify([name, args]);
    if (seen.has(key)) continue;
    if (calls.length >= MAX_SCRIPTLET_CALLS) {
      unsupported++;
      continue;
    }
    seen.add(key);
    calls.push({ name, args });
  }
  return { calls, unsupported };
}
