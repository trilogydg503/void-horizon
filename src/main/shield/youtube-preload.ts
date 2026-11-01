/** Authored, fixed player-data behavior; no downloaded scriptlet code or page bridge. */
import { contextBridge, ipcRenderer } from 'electron';

/** Must be self-contained: Electron serializes this function into the page world. */
export function installPlayerPruning(initiallyEnabled: boolean, expectedOrigin: string, variant = 'full'): (next: boolean | 'counts') => unknown {
  if (location.origin !== expectedOrigin || window !== window.top) return () => undefined;
  let enabled = initiallyEnabled;
  const descriptor = Object.getOwnPropertyDescriptor;
  const define = Object.defineProperty;
  const apply = Reflect.apply;
  const remove = Reflect.deleteProperty;
  const isArray = Array.isArray;
  const ownValue = (value: unknown, key: string): unknown => {
    if (typeof value !== 'object' || value === null) return undefined;
    const property = descriptor(value, key);
    return property && 'value' in property ? property.value as unknown : undefined;
  };
  // BUG-128 YT-2a arms (youtube-policy.ts). Surfaces: 0 initial global, 1 JSON.parse, 2 Response.json/JSON-XHR.
  const fields = ['adPlacements', 'playerAds', 'adSlots'];
  const onlyField = ['field-placements', 'field-player-ads', 'field-ad-slots'].indexOf(variant);
  const onlySurface = ['surface-initial', 'surface-parse', 'surface-response'].indexOf(variant);
  const counts = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const player = (value: unknown, surface: number): void => {
    if (onlySurface !== -1 && onlySurface !== surface) return;
    if (typeof value !== 'object' || value === null || isArray(value)) return;
    const id = ownValue(ownValue(value, 'videoDetails'), 'videoId');
    const status = ownValue(ownValue(value, 'playabilityStatus'), 'status');
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(id) || typeof status !== 'string') return;
    for (let index = 0; index < fields.length; index++) {
      if (onlyField !== -1 && onlyField !== index) continue;
      const field = fields[index]!;
      const property = descriptor(value, field);
      // No accessor invocation, deep walk, wildcard path or unrelated property edit.
      if (property?.configurable && 'value' in property && isArray(property.value) && remove(value, field)) {
        const slot = surface * fields.length + index;
        counts[slot] = counts[slot]! + 1;
      }
    }
  };
  const prune = (value: unknown, surface: number): unknown => {
    if (!enabled) return value;
    try {
      player(value, surface); player(ownValue(value, 'playerResponse'), surface);
      if (isArray(value) && value.length <= 32) {
        for (let i = 0; i < value.length; i++) {
          const item = ownValue(value, String(i));
          player(item, surface); player(ownValue(item, 'playerResponse'), surface);
        }
      }
    } catch { /* Preserve native results for hostile/frozen/reviver-created objects. */ }
    return value;
  };
  const endpoint = (raw: unknown): boolean => {
    if (typeof raw !== 'string' || raw.length > 8192) return false;
    try {
      const url = new URL(raw);
      return url.origin === expectedOrigin && (url.pathname === '/youtubei/v1/player' || url.pathname === '/youtubei/v1/next');
    } catch { return false; }
  };
  // JSON.parse keeps native revivers, argument handling and thrown errors.
  const parseDescriptor = descriptor(JSON, 'parse');
  if (parseDescriptor && typeof parseDescriptor.value === 'function') {
    const parse = JSON.parse;
    define(JSON, 'parse', { ...parseDescriptor, value: new Proxy(parse, {
      apply(target, receiver, args: Parameters<typeof JSON.parse>): unknown { return prune(apply(target, receiver, args), 1); },
    }) });
  }
  // Literal initial player data does not necessarily pass through JSON.parse.
  const current = descriptor(window, 'ytInitialPlayerResponse');
  if (!current || (current.configurable && 'value' in current && current.writable)) {
    let value: unknown = current?.value;
    define(window, 'ytInitialPlayerResponse', { configurable: true, enumerable: current?.enumerable ?? true,
      get: () => prune(value, 0), set: (next: unknown) => { value = prune(next, 0); },
    });
    prune(value, 0);
  }
  // Preserve the real Response, headers/status/body consumption and rejected promises.
  const jsonDescriptor = descriptor(Response.prototype, 'json');
  const urlDescriptor = descriptor(Response.prototype, 'url');
  // eslint-disable-next-line @typescript-eslint/unbound-method -- Reflect.apply supplies the native Response receiver.
  const responseUrl = urlDescriptor?.get;
  if (jsonDescriptor && typeof jsonDescriptor.value === 'function' && responseUrl) {
    const json = jsonDescriptor.value as Response['json'];
    define(Response.prototype, 'json', { ...jsonDescriptor, value: new Proxy(json, {
      apply(target, receiver: Response, args: []): Promise<unknown> {
        const promise = apply(target, receiver, args) as Promise<unknown>;
        let selected = false;
        try { selected = endpoint(apply(responseUrl, receiver, [])); } catch { /* native result remains */ }
        return selected ? promise.then((value) => prune(value, 2)) : promise;
      },
    }) });
  }
  // Read the actual native JSON response; do not replace XHR/open/send/events.
  if (typeof XMLHttpRequest !== 'undefined') {
    const prototype = XMLHttpRequest.prototype;
    const response = descriptor(prototype, 'response');
    // eslint-disable-next-line @typescript-eslint/unbound-method -- Captured native getters receive the XHR via Reflect.apply.
    const type = descriptor(prototype, 'responseType')?.get;
    // eslint-disable-next-line @typescript-eslint/unbound-method -- Captured native getters receive the XHR via Reflect.apply.
    const url = descriptor(prototype, 'responseURL')?.get;
    // eslint-disable-next-line @typescript-eslint/unbound-method -- Captured native getters receive the XHR via Reflect.apply.
    const state = descriptor(prototype, 'readyState')?.get;
    if (response?.configurable && response.get && type && url && state) {
      // eslint-disable-next-line @typescript-eslint/unbound-method -- Proxy.apply supplies the original native getter receiver.
      define(prototype, 'response', { ...response, get: new Proxy(response.get, {
        apply(target, receiver: XMLHttpRequest, args: []): unknown {
          // Preserve native receiver errors, null while loading, and response identity.
          const value: unknown = apply(target, receiver, args);
          if (enabled) try {
            if (apply(type, receiver, []) === 'json' && apply(state, receiver, []) === 4 && endpoint(apply(url, receiver, []))) return prune(value, 2);
          } catch { /* Native result remains usable if inspection fails. */ }
          return value;
        },
      }) });
    }
  }
  return (next: boolean | 'counts'): unknown => {
    if (next === 'counts') return counts;
    if (typeof next === 'boolean') enabled = next;
    return undefined;
  };
}

// Sandboxed preloads cannot require local modules. These literals match the owned,
// top-frame, origin-validated read-only handshake in cosmetics.ts.
if (typeof window !== 'undefined' && window === window.top && /^https?:$/.test(location.protocol)) {
  const enabled: unknown = ipcRenderer.sendSync('horizon:youtube-player-policy');
  if (typeof enabled === 'boolean') {
    try {
      // BUG-128 developer-only arm; null (always, in packaged builds) is the full behavior with no reporting.
      const variant: unknown = ipcRenderer.sendSync('horizon:youtube-player-variant');
      const toggle: unknown = contextBridge.executeInMainWorld({ func: installPlayerPruning, args: [enabled, location.origin, typeof variant === 'string' ? variant : 'full'] });
      if (typeof toggle === 'function') {
        const control = toggle as (next: boolean | 'counts') => unknown;
        const update = (_event: Electron.IpcRendererEvent, value: unknown): void => {
          if (typeof value === 'boolean') control(value);
        };
        ipcRenderer.on('horizon:youtube-player-state', update);
        let reported = typeof variant === 'string' ? JSON.stringify(control('counts')) : '';
        const timer = typeof variant !== 'string' ? undefined : setInterval(() => {
          const counts = control('counts'), next = JSON.stringify(counts);
          if (next !== reported) { reported = next; ipcRenderer.send('horizon:youtube-player-counts', counts); }
        }, 1000);
        window.addEventListener('unload', () => { clearInterval(timer); ipcRenderer.removeListener('horizon:youtube-player-state', update); }, { once: true });
      }
    } catch { /* Failure must not prevent loading or change network protection. */ }
  }
}
