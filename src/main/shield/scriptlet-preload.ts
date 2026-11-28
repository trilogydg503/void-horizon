/**
 * BUG-143 filter-list scriptlets, page side (sandboxed frame preload, top frame only).
 *
 * Asks the main process synchronously, before any page script runs, which of VOID HORIZON's fixed
 * scriptlets this page's lists select and with which string arguments. Then runs `runScriptlets`
 * in the page's main world with those arguments as structured-clone data. The page world has no
 * Node or IPC; nothing here is downloaded, evaluated or built from list text.
 *
 * Behaviour follows uBlock Origin's documented scriptlets of the same names; the code is VOID
 * HORIZON's own. `runScriptlets` must stay self-contained: Electron serializes it.
 */
import { contextBridge, ipcRenderer } from 'electron';

/** Must equal `SCRIPTLET_CHANNEL` in `cosmetics.ts` (unit-tested). */
export const SCRIPTLET_PRELOAD_CHANNEL = 'horizon:scriptlets';

export interface PageScriptletCall {
  readonly name: string;
  readonly args: readonly string[];
}

/**
 * Install each selected scriptlet. `target` is the page's global (a stand-in only in unit tests).
 * Returns how many calls installed without throwing.
 */
export function runScriptlets(calls: readonly PageScriptletCall[], target?: unknown): number {
  const w = (target ?? globalThis) as Record<string, unknown> & typeof globalThis;
  const defineProperty = Object.defineProperty;
  const getOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
  type AnyFn = (...args: unknown[]) => unknown;
  const invoke = (fn: AnyFn, self: unknown, args: unknown[]): unknown => Reflect.apply(fn, self, args);
  /** The current own-or-inherited function value of `owner[prop]`, read without binding it. */
  const original = (owner: object, prop: string): AnyFn | undefined => {
    for (let o: object | null = owner; o !== null; o = Object.getPrototypeOf(o) as object | null) {
      const d = getOwnPropertyDescriptor(o, prop);
      if (d !== undefined) return typeof d.value === 'function' ? d.value as AnyFn : undefined;
    }
    return undefined;
  };
  const magic = `vh${Math.random().toString(36).slice(2, 10)}`;

  /** `/re/flags` is a regular expression; anything else is a literal substring. Empty matches everything. */
  const toRegex = (pattern: string): RegExp => {
    const literal = /^\/(.+)\/([dgimsuy]*)$/.exec(pattern);
    if (literal !== null) {
      try { return new RegExp(literal[1] ?? '', (literal[2] ?? '').replace(/[gy]/g, '')); } catch { return /(?!)/; }
    }
    return new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  };
  /** A needle with a leading `!` matches when the pattern does not. */
  const matcher = (needle: string): ((text: string) => boolean) => {
    const negate = needle.startsWith('!');
    const re = toRegex(negate ? needle.slice(1) : needle);
    return (text: string) => re.test(text) !== negate;
  };
  /** Text of a value as uBlock Origin compares it: a function's source, an object's handleEvent, else String(). */
  const textOf = (value: unknown): string => {
    try {
      const handler = typeof value === 'object' && value !== null ? (value as { handleEvent?: unknown }).handleEvent : undefined;
      return `${(typeof handler === 'function' ? handler : value) as string}`;
    } catch { return ''; }
  };
  const abort = (): never => { throw new ReferenceError(magic); };

  /**
   * Call `onOwner(owner, prop)` once the object owning the last property of `chain` exists,
   * following later assignments of intermediate objects (`a.b.c` before `a.b` exists).
   */
  const onChain = (root: object, chain: string, onOwner: (owner: object, prop: string) => void): void => {
    const dot = chain.indexOf('.');
    if (dot === -1) { onOwner(root, chain); return; }
    const head = chain.slice(0, dot), rest = chain.slice(dot + 1);
    const current = (root as Record<string, unknown>)[head];
    if ((typeof current === 'object' && current !== null) || typeof current === 'function') {
      onChain(current, rest, onOwner);
      return;
    }
    const descriptor = getOwnPropertyDescriptor(root, head);
    if (descriptor !== undefined && descriptor.configurable === false) return;
    let value: unknown = current;
    defineProperty(root, head, {
      configurable: true,
      enumerable: true,
      get: () => value,
      set: (next: unknown) => {
        value = next;
        if ((typeof next === 'object' && next !== null) || typeof next === 'function') onChain(next, rest, onOwner);
      },
    });
  };
  /** Replace `owner[prop]` with an accessor; keeps the current value for `get`/`set` to use. */
  const trap = (owner: object, prop: string, make: (read: () => unknown, write: (v: unknown) => void) => PropertyDescriptor): void => {
    const descriptor = getOwnPropertyDescriptor(owner, prop);
    if (descriptor !== undefined && descriptor.configurable === false) return;
    let value: unknown = (owner as Record<string, unknown>)[prop];
    defineProperty(owner, prop, { configurable: true, enumerable: descriptor?.enumerable ?? true,
      ...make(() => value, (next: unknown) => { value = next; }) });
  };

  const constant = (raw: string): { ok: boolean; value?: unknown } => {
    const noop = function (): void { /* noop */ };
    const table: Record<string, () => unknown> = {
      undefined: () => undefined, false: () => false, true: () => true, null: () => null,
      "''": () => '', emptyStr: () => '', '[]': () => [], emptyArr: () => [], '{}': () => ({}), emptyObj: () => ({}),
      noopFunc: () => noop, trueFunc: () => function (): boolean { return true; }, falseFunc: () => function (): boolean { return false; },
      throwFunc: () => function (): never { throw new Error(); }, noopCallbackFunc: () => function (): () => void { return noop; },
      yes: () => 'yes', no: () => 'no',
    };
    if (Object.hasOwn(table, raw)) return { ok: true, value: (table[raw] as () => unknown)() };
    if (/^-?\d+$/.test(raw)) {
      const n = Number(raw);
      if (Math.abs(n) <= 0x7fff) return { ok: true, value: n };
    }
    return { ok: false };
  };

  const scriptlets: Record<string, (args: readonly string[]) => void> = {
    // abort-on-property-read: throw when the page reads the property.
    aopr: ([chain = '']) => {
      if (chain === '') return;
      onChain(w, chain, (owner, prop) => trap(owner, prop, () => ({ get: abort, set: () => undefined })));
    },
    // abort-on-property-write: throw when the page assigns the property.
    aopw: ([chain = '']) => {
      if (chain === '') return;
      onChain(w, chain, (owner, prop) => trap(owner, prop, (read) => ({ get: read, set: abort })));
    },
    // abort-current-script: throw on access from a script whose text (or src) matches the needle.
    acs: ([chain = '', needle = '', context = '']) => {
      if (chain === '') return;
      const matches = matcher(needle), inContext = context === '' ? (): boolean => true : matcher(context);
      const doc = w.document as Document | undefined;
      const check = (): void => {
        const script = doc?.currentScript;
        if (script === null || script === undefined || script.tagName !== 'SCRIPT') return;
        const element = script as HTMLScriptElement;
        const text = element.src !== '' ? element.src : element.textContent ?? '';
        if (inContext(element.src) && matches(text)) abort();
      };
      onChain(w, chain, (owner, prop) => trap(owner, prop, (read, write) => ({
        get: () => { check(); return read(); },
        set: (v: unknown) => { check(); write(v); },
      })));
    },
    // set-constant: the property always reads as the given constant.
    set: ([chain = '', raw = '', mode = '']) => {
      if (chain === '') return;
      const parsed = constant(raw);
      if (!parsed.ok || (mode !== '' && mode !== 'asFunction' && mode !== 'asCallback')) return;
      let value = parsed.value;
      if (mode === 'asFunction') { const result = value; value = function (): unknown { return result; }; }
      if (mode === 'asCallback') { const result = value; value = function (): () => unknown { return function (): unknown { return result; }; }; }
      onChain(w, chain, (owner, prop) => trap(owner, prop, () => ({ get: () => value, set: () => undefined })));
    },
    // no-window-open-if: window.open(url) returns null when the URL matches (no needle: every call).
    nowoif: ([needle = '']) => {
      const matches = matcher(needle);
      const open = original(w, 'open');
      if (open === undefined) return;
      w.open = new Proxy(open, {
        apply: (real, self, args: unknown[]) => (matches(textOf(args[0] ?? '')) ? null : invoke(real, self, args)),
      }) as typeof w.open;
    },
    // no-setTimeout-if / no-setInterval-if: skip timers whose callback text and delay match.
    nostif: (args) => { defuseTimer('setTimeout', args); },
    nosiif: (args) => { defuseTimer('setInterval', args); },
    // addEventListener-defuser: skip listeners whose type and handler text match.
    aeld: ([type = '', needle = '']) => {
      const typeMatches = matcher(type), handlerMatches = matcher(needle);
      const proto = (w.EventTarget as { prototype?: EventTarget } | undefined)?.prototype;
      const add = proto === undefined ? undefined : original(proto, 'addEventListener');
      if (proto === undefined || add === undefined) return;
      proto.addEventListener = new Proxy(add, {
        apply: (real, self, args: unknown[]) => (typeMatches(textOf(args[0] ?? '')) && handlerMatches(textOf(args[1]))
          ? undefined : invoke(real, self, args)),
      });
    },
    // remove-node-text: remove nodes of a given name (`#text`, `script`, …) whose text matches.
    rmnt: ([nodeName = '', needle = '']) => {
      const doc = w.document as Document | undefined;
      const Observer = w.MutationObserver as typeof MutationObserver | undefined;
      if (nodeName === '' || doc === undefined || Observer === undefined) return;
      const wanted = nodeName.toLowerCase(), matches = matcher(needle);
      const consider = (node: Node): void => {
        if (node.nodeName.toLowerCase() === wanted && matches(node.textContent ?? '')) node.parentNode?.removeChild(node);
      };
      const observer = new Observer((records) => {
        for (const record of records) for (const node of Array.from(record.addedNodes)) consider(node);
      });
      observer.observe(doc, { childList: true, subtree: true });
      w.addEventListener?.('pagehide', () => observer.disconnect(), { once: true });
    },
  };

  function defuseTimer(name: 'setTimeout' | 'setInterval', [needle = '', delay = '']: readonly string[]): void {
    const real = original(w, name);
    if (real === undefined) return;
    const matches = matcher(needle);
    const delayMatches = (ms: number): boolean => {
      if (delay === '') return true;
      const negate = delay.startsWith('!'), body = negate ? delay.slice(1) : delay;
      const op = body[0], n = Number(op === '<' || op === '>' ? body.slice(1) : body);
      if (Number.isNaN(n)) return false;
      const hit = op === '<' ? ms < n : op === '>' ? ms > n : ms === n;
      return hit !== negate;
    };
    w[name] = new Proxy(real, {
      apply: (target, self, args: unknown[]) => {
        const ms = Number(args[1] ?? 0);
        if (matches(textOf(args[0])) && delayMatches(Number.isNaN(ms) ? 0 : ms)) {
          return invoke(target, self, [function (): void { /* defused */ }, args[1]]);
        }
        return invoke(target, self, args);
      },
    }) as never;
  }

  let installed = 0;
  for (const call of calls) {
    const run = scriptlets[call.name];
    if (run === undefined) continue;
    try { run(call.args.map(String)); installed++; } catch { /* one broken rule must not stop the others */ }
  }
  return installed;
}

/** Accept only the reply shape the main process sends. */
export function pageCalls(reply: unknown): PageScriptletCall[] {
  if (!Array.isArray(reply)) return [];
  const calls: PageScriptletCall[] = [];
  for (const item of reply as unknown[]) {
    if (typeof item !== 'object' || item === null) continue;
    const { name, args } = item as { name?: unknown; args?: unknown };
    if (typeof name === 'string' && Array.isArray(args) && args.every((arg) => typeof arg === 'string')) calls.push({ name, args });
  }
  return calls;
}

if (typeof window !== 'undefined' && window === window.top && /^https?:$/.test(location.protocol)) {
  try {
    const calls = pageCalls(ipcRenderer.sendSync(SCRIPTLET_PRELOAD_CHANNEL));
    if (calls.length !== 0) contextBridge.executeInMainWorld({ func: runScriptlets, args: [calls] });
  } catch { /* A failed request leaves the page without scriptlets, never broken. */ }
}
