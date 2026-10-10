export const UI_URL = 'void://browser/index.html';
export const COMMAND_CHANNEL = 'horizon:command';
export const STATE_CHANNEL = 'horizon:state';
export type SearchProvider = 'duckduckgo' | 'bing';
export type BrowserCommand =
  | { action: 'state' | 'new-tab' | 'back' | 'forward' | 'reload' | 'stop' }
  | { action: 'activate' | 'close'; id: number }
  | { action: 'navigate'; input: string }
  | { action: 'search-provider'; provider: SearchProvider };
export interface TabState {
  id: number; title: string; url: string; loading: boolean; audible: boolean;
  canGoBack: boolean; canGoForward: boolean;
}
export interface ShieldListInfo { title: string; version: string }
/** Actual protection state. 'unprotected' only after an explicit user choice at startup. */
export interface ShieldStatus { state: 'active' | 'unprotected'; lists: ShieldListInfo[]; detail: string }
export interface BrowserState {
  tabs: TabState[]; activeId: number | null; message: string; provider: SearchProvider; shield: ShieldStatus;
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
    case 'search-provider':
      if (keys === 'action,provider' && (record['provider'] === 'duckduckgo' || record['provider'] === 'bing'))
        return { action: 'search-provider', provider: record['provider'] };
  }
  throw new Error('Invalid command payload');
}
