export const UI_URL = 'void://browser/index.html';
export const COMMAND_CHANNEL = 'horizon:command';
export const STATE_CHANNEL = 'horizon:state';
export type SearchProvider = 'duckduckgo' | 'bing';
export type BrowserCommand =
  | { action: 'state' | 'new-tab' | 'back' | 'forward' | 'reload' | 'stop' }
  | { action: 'activate' | 'close'; id: number }
  | { action: 'navigate'; input: string }
  | { action: 'search-provider'; provider: SearchProvider }
  | { action: 'shield-site'; id: number; enabled: boolean }
  | { action: 'shield-panel'; open: boolean };
export interface TabState {
  id: number; title: string; url: string; loading: boolean; audible: boolean;
  canGoBack: boolean; canGoForward: boolean;
  /** Registrable site of the page; null for non-web pages. */
  site: string | null; shieldOff: boolean;
  /** Network requests blocked by a rule since this tab last started loading a page. */
  blocked: number;
}
export interface ShieldListInfo { title: string; version: string }
/** Actual protection state. 'unprotected' only after an explicit user choice at startup. */
export interface ShieldStatus { state: 'active' | 'unprotected'; lists: ShieldListInfo[]; detail: string }
export interface BrowserState {
  tabs: TabState[]; activeId: number | null; message: string; provider: SearchProvider; shield: ShieldStatus;
  /** Blocked requests in this window's tabs since launch. */
  blockedTotal: number; panelOpen: boolean;
}
export interface BrowserBridge {
  command(command: BrowserCommand): Promise<BrowserState>;
  subscribe(listener: (state: BrowserState) => void): () => void;
}

export function parseCommand(value: unknown): BrowserCommand {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('Invalid command');
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort().join(',');
  switch (record['action']) {
    case 'state': case 'new-tab': case 'back': case 'forward': case 'reload': case 'stop':
      if (keys === 'action') return { action: record['action'] };
      break;
    case 'activate': case 'close':
      if (keys === 'action,id' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0)
        return { action: record['action'], id: record['id'] as number };
      break;
    case 'navigate':
      if (keys === 'action,input' && typeof record['input'] === 'string' && record['input'].length <= 4096)
        return { action: 'navigate', input: record['input'] };
      break;
    case 'shield-site':
      if (keys === 'action,enabled,id' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0 && typeof record['enabled'] === 'boolean')
        return { action: 'shield-site', id: record['id'] as number, enabled: record['enabled'] };
      break;
    case 'shield-panel':
      if (keys === 'action,open' && typeof record['open'] === 'boolean') return { action: 'shield-panel', open: record['open'] };
      break;
    case 'search-provider':
      if (keys === 'action,provider' && (record['provider'] === 'duckduckgo' || record['provider'] === 'bing'))
        return { action: 'search-provider', provider: record['provider'] };
  }
  throw new Error('Invalid command payload');
}
