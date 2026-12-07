import type { InspectorState } from './inspector';
import { isPermissionKind, isPermissionOrigin, isSerialPortId, type PermissionKind, type PermissionsState, type SerialChooserState } from './permissions';

export const UI_URL = 'void://browser/index.html';
export const COMMAND_CHANNEL = 'horizon:command';
export const STATE_CHANNEL = 'horizon:state';
export const COMPLETION_CHANNEL = 'horizon:complete-address';
/** Main to trusted UI only: cleaned clipboard text for the address bar's Paste and go. */
export const PASTE_AND_GO_CHANNEL = 'horizon:paste-and-go';
/** Longest address-bar input the UI may submit, typed or pasted. */
export const ADDRESS_INPUT_LIMIT = 4096;
export interface AddressCompletion { text: string; url: string }
export type ShieldMode = 'balanced' | 'strict';
export type SearchProvider = 'duckduckgo' | 'bing';
/** Browser theme: the trusted UI and websites' prefers-color-scheme follow it. */
export type AppTheme = 'dark' | 'light' | 'system';
export function isAppTheme(value: unknown): value is AppTheme { return value === 'dark' || value === 'light' || value === 'system'; }
export type BrowserCommand =
  | { action: 'state' | 'new-private-window' | 'new-tab' | 'reopen-closed-tab' | 'back' | 'forward' | 'reload' | 'stop' | 'shield-lists-check' | 'shield-lists-revert' | 'history-clear' | 'fullscreen-toggle' | 'fullscreen-exit' | 'bookmark-import-choose' | 'bookmark-import-cancel' | 'bookmark-export' | 'download-clear-finished' }
  | { action: 'inspector-open'; open: boolean }
  | { action: 'inspector-pause'; paused: boolean }
  | { action: 'inspector-clear' | 'download-folder-choose' | 'download-folder-reset' }
  | { action: 'activate' | 'close'; id: number }
  /** Rearrange: tab `id` goes to `index` (0 = first) in this window's order. */
  | { action: 'move-tab'; id: number; index: number }
  | { action: 'navigate'; input: string }
  | { action: 'search-provider'; provider: SearchProvider }
  | { action: 'shield-site'; id: number; enabled: boolean }
  | { action: 'shield-mode'; mode: ShieldMode }
  | { action: 'shield-panel' | 'downloads-panel' | 'bookmarks-panel' | 'history-panel' | 'page-tools-panel' | 'share-panel'; open: boolean }
  | { action: 'share-copy'; id: number; variant: 'link' | 'clean' | 'title' | 'email' }
  | { action: 'download-cancel' | 'download-retry' | 'download-save-again' | 'download-reveal' | 'download-open' | 'download-pause' | 'download-resume' | 'bookmark-toggle' | 'bookmark-open' | 'bookmark-remove' | 'history-open' | 'history-remove' | 'viewer-download' | 'viewer-open' | 'viewer-print' | 'viewer-source' | 'viewer-images' | 'page-print' | 'http-fallback'; id: number }
  | { action: 'bookmark-import-confirm'; token: string }
  | { action: 'bookmark-folder-create'; name: string }
  | { action: 'bookmark-folder-rename'; id: number; name: string }
  | { action: 'bookmark-folder-remove'; id: number }
  | { action: 'bookmark-move'; id: number; folderId: number }
  | { action: 'download-ask' | 'shield-auto-update' | 'block-third-party-cookies' | 'youtube-video-ads' | 'force-dark-pages'; enabled: boolean }
  | { action: 'appearance-theme'; theme: AppTheme }
  | { action: 'history-search'; query: string }
  | { action: 'page-find'; id: number; query: string; matchCase: boolean }
  | { action: 'page-find-next'; id: number; forward: boolean }
  | { action: 'page-zoom'; id: number; direction: 'in' | 'out' | 'reset' }
  | { action: 'permissions-clear' }
  | { action: 'shield-list-enabled'; name: string; enabled: boolean }
  | { action: 'permission-set'; id: number; top: string; origin: string; kind: PermissionKind; allowed: boolean }
  | { action: 'permission-revoke'; top: string; origin: string; kind: PermissionKind }
  | { action: 'about-panel'; open: boolean }
  | { action: 'serial-choose'; request: number; port: string }
  | { action: 'serial-cancel'; request: number }
  | { action: 'app-update-check' | 'app-update-restart' | 'app-update-rollback' | 'app-update-return' }
  | { action: 'app-update-checks'; enabled: boolean };
/** A downloaded document shown from the local viewer cache (never fetched twice). */
export interface ViewerTabState {
  name: string; format: string; unsupported: boolean;
  /** Redacted source label: no credentials, query or fragment. */
  source: string;
  status: 'receiving' | 'ready' | 'failed'; received: number; total: number;
  /** Markdown only: whether the source text is shown; null for other formats. */
  sourceView: boolean | null;
  /** Remote images held back until Load images, and whether they were loaded. */
  remoteImages: number; imagesLoaded: boolean;
}
export interface TabState {
  id: number; title: string; url: string; loading: boolean; audible: boolean;
  canGoBack: boolean; canGoForward: boolean;
  /** Saved metadata only: no website has been requested yet. */
  deferred: boolean;
  /** Nothing loaded, no opener, not restored: the browser's own new-tab surface. */
  fresh: boolean;
  /** Document viewer state; null for ordinary pages. */
  viewer: ViewerTabState | null;
  /** A browser-created PDF component exists in this website tab (including embedded PDFs). */
  hasPdf?: boolean;
  /** BUG-094: the page's renderer is gone (crash, kill, OOM); Reload recovers it. */
  crashed?: boolean;
  /** Registrable site of the page; null for non-web pages. */
  site: string | null; shieldOff: boolean;
  /** Network requests and pop-ups (BUG-141, counted on the opener) blocked by a rule since this tab last started loading a page. */
  blocked: number;
}
export interface ShieldListInfo { title: string; version: string; origin?: 'bundled' | 'downloaded' }
/** List names as written in PROVENANCE.json; the only names IPC and preferences accept. */
export const isListName = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
/** One approved filter list: provenance plus the owner's on/off choice (Shield panel). */
export interface ListCatalogEntry {
  name: string; title: string; purpose: string; strictOnly: boolean; enabled: boolean;
  version: string; origin: 'bundled' | 'downloaded'; source: string; license: string; attribution: string;
}
export interface ListScheduleState {
  enabled: boolean; available: boolean; nextCheckAt: string; lastSuccessAt: string; lastAttemptAt: string; detail: string;
}
/** Manual and scheduled list updates (Shield panel). */
export interface ListUpdateState {
  status: 'idle' | 'checking' | 'updated' | 'current' | 'failed' | 'reverted' | 'applied';
  /** 'select' turns one list on or off; it is not a network check. */
  operation?: 'check' | 'rollback' | 'select';
  /** A complete sentence for the Shield panel; never claims more than happened. */
  detail: string;
  /** ISO time of the last finished check, or ''. */
  checkedAt: string;
  /** ISO time the downloaded set in use was saved, or '' for bundled lists. */
  updatedAt: string;
  canRevert: boolean;
  /** False while Shield is unprotected for this session. */
  available: boolean;
}
/** Actual protection state. 'unprotected' only after an explicit user choice at startup. */
export interface ShieldStatus {
  state: 'active' | 'unprotected'; lists: ShieldListInfo[]; detail: string;
  /** Absent only in legacy fixture profiles without a mode catalog. */
  mode?: ShieldMode; strictAvailable?: boolean; strictError?: string;
}
export interface DownloadState {
  id: number; name: string; source: string; initiator: string; received: number; total: number;
  status: 'progressing' | 'paused' | 'completed' | 'cancelled' | 'interrupted' | 'save-failed';
  path: string; detail: string; retryPending: boolean; active?: boolean;
  canResume?: boolean; startedAt?: number; fromHistory?: boolean;
  /** A web source Retry can request again; false for page-generated or refused files. */
  retryable: boolean;
  /** Ask mode: waiting for the owner's Save As answer; `path` stays empty until the file is placed. */
  choosing: boolean;
}
export interface PreferencesState {
  /** True only while choices are actually written to the normal profile's file. */
  saved: boolean;
  /** Recovery or unavailability explanation; empty when there is nothing to report. */
  notice: string;
}
/** One bookmark or history row; `time` is when it was added or visited (ms since epoch). */
export interface LibraryEntry { id: number; url: string; title: string; time: number; folderId?: number }
export interface LibraryState {
  /** False in windows without saved bookmarks/history (private windows). */
  available: boolean;
  /** The active tab's page is bookmarked. */
  bookmarked: boolean;
  /** Filled only while the bookmarks panel is open (newest first). */
  bookmarks: LibraryEntry[];
  bookmarkCount: number;
  folders: Array<{ id: number; name: string }>;
  bookmarkExport: { busy: boolean; detail: string } | null;
  /** Why the last folder create/rename in this window was refused; '' otherwise. */
  folderNotice: string;
  /** Filled only while the history panel is open: newest 200 matching `historyQuery`. */
  history: LibraryEntry[];
  historyQuery: string;
  historyTotal: number;
  /** Combined status retained; panel notices use each independent store. */
  saved: boolean;
  bookmarksSaved: boolean; historySaved: boolean;
  notice: string;
}
export interface PageToolsState {
  available: boolean; query: string; matchCase: boolean; matches: number; activeMatch: number;
  searching: boolean; zoomPercent: number;
}
export interface BookmarkImportState {
  phase: 'idle' | 'choosing' | 'reading' | 'ready' | 'done' | 'failed';
  detail: string; filename: string; token: string | null;
  total: number; invalid: number; duplicates: number; additions: number; canConfirm: boolean; canChoose: boolean;
  /** At most 100 validated, plain-text preview rows. Full candidates stay in main memory. */
  sample: Array<{ url: string; title: string }>;
}
export interface FullscreenState { window: boolean; pageId: number | null; origin: string }
/** App updates from the owner's home network share (docs/UPDATES.md). Normal window only. */
export interface AppUpdateState {
  version: string; electron: string;
  /** False when this copy was not installed from a share (source, release folder): it never updates itself. */
  installed: boolean;
  /** The share this copy was installed from, for display; '' when not installed. */
  share: string;
  /** The owner's choice in install.json: check the share automatically. */
  checks: boolean;
  status: 'unavailable' | 'idle' | 'checking' | 'current' | 'downloading' | 'ready' | 'failed' | 'restarting';
  /** A complete sentence; never claims more than happened. */
  detail: string;
  /** The newer version being downloaded or ready to apply; '' otherwise. */
  pending: string;
  /** Download progress, 0 to 1. */
  progress: number;
  checkedAt: string; nextCheckAt: string;
  /** The kept older version Use previous version switches to; '' when none. */
  previous: string;
  /** BUG-114: the newer version the owner switched back from; Return re-verifies it. '' when none. */
  returnTo: string;
  /** What the last restart helper reported (updated, reverted, rolled back); '' when nothing new. */
  lastResult: string;
}
/** Share panel: what the active tab would share. Filled only while the panel is open. */
export interface ShareState {
  open: boolean;
  /** False when the active tab has no web address (new tab, about:blank, page-generated file). */
  available: boolean;
  title: string; url: string;
  /** The same page without tracking parts; null when nothing would change. */
  cleanUrl: string | null;
  /** Locally generated QR code: an SVG path of dark modules in a `size` × `size` square. */
  qr: { size: number; path: string } | null;
  privateWindow: boolean;
  notice: string;
}
export interface BrowserState {
  permissions: PermissionsState;
  /** BUG-139: the Web Serial port chooser for the active tab; null when none is open. */
  serialChooser: SerialChooserState | null;
  profile: 'normal' | 'private';
  privateWindowsAvailable: boolean;
  /** Monotonic per-window snapshot order, in-memory only. */
  revision: number;
  inspector: InspectorState;
  fullscreen: FullscreenState;
  bookmarkImport: BookmarkImportState | null;
  pageTools: PageToolsState; pageToolsPanelOpen: boolean;
  share: ShareState;
  canReopenClosed: boolean;
  tabs: TabState[]; activeId: number | null; message: string; provider: SearchProvider; shield: ShieldStatus;
  /** BUG-136: the active tab's http: address after a local device failed over HTTPS; null otherwise. */
  httpFallback: string | null;
  /** Blocked requests in this window's tabs since launch. */
  blockedTotal: number; panelOpen: boolean;
  downloadHistory: { saved: boolean; notice: string };
  downloads: DownloadState[]; downloadFolder: string; downloadsPanelOpen: boolean;
  /** "Ask where to save each file" for this window's profile. */
  downloadAsk: boolean;
  downloadFolderState: { custom: boolean; busy: boolean; notice: string };
  bookmarksPanelOpen: boolean; historyPanelOpen: boolean; library: LibraryState;
  /** Normal-profile preference persistence; private windows never save. */
  preferences: PreferencesState;
  /** Normal tabs only; recovery notices also appear in the toolbar. */
  restore: PreferencesState;
  /** Null when this window has no list updater (tests, private windows). */
  lists: ListUpdateState | null;
  listSchedule: ListScheduleState | null;
  /** Approved lists with provenance and choices; null without a list updater (private windows). */
  listCatalog: ListCatalogEntry[] | null;
  /** Third-party cookie blocking: the saved choice (normal profile) and this launch's actual state. */
  cookies: { available: boolean; saved: boolean; active: boolean };
  /** "Remove YouTube video ads" (BUG-128): changeable in normal windows; private windows show their copy. */
  youtubeAds: { available: boolean; enabled: boolean };
  /** Theme and "Force dark mode on light websites": changed in the normal window; every window follows. */
  appearance: { available: boolean; theme: AppTheme; forceDarkPages: boolean; error: string };
  aboutPanelOpen: boolean;
  /** Null in private windows and windows without an app updater. */
  appUpdate: AppUpdateState | null;
}
export interface BrowserBridge {
  /** Local bookmark/history URL lookup; private windows return null. */
  completeAddress(input: string): Promise<AddressCompletion | null>;
  command(command: BrowserCommand): Promise<BrowserState>;
  subscribe(listener: (state: BrowserState) => void): () => void;
  /** Address bar Paste and go: main sends text the UI submits like Enter. */
  onPasteAndGo(listener: (text: string) => void): () => void;
}

export function parseCommand(value: unknown): BrowserCommand {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('Invalid command');
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort().join(',');
  switch (record['action']) {
    case 'state': case 'new-private-window': case 'new-tab': case 'reopen-closed-tab': case 'back': case 'forward': case 'reload': case 'stop': case 'shield-lists-check': case 'shield-lists-revert': case 'history-clear': case 'fullscreen-toggle': case 'fullscreen-exit': case 'bookmark-import-choose': case 'bookmark-import-cancel': case 'bookmark-export': case 'download-clear-finished':
      if (keys === 'action') return { action: record['action'] };
      break;
    case 'permission-set':
      if (keys === 'action,allowed,id,kind,origin,top' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0 && isPermissionOrigin(record['top']) && isPermissionOrigin(record['origin']) && isPermissionKind(record['kind']) && typeof record['allowed'] === 'boolean')
        return { action: 'permission-set', id: record['id'] as number, top: record['top'], origin: record['origin'], kind: record['kind'], allowed: record['allowed'] };
      break;
    case 'permissions-clear':
      if (keys === 'action') return { action: 'permissions-clear' };
      break;
    case 'app-update-check': case 'app-update-restart': case 'app-update-rollback': case 'app-update-return':
      if (keys === 'action') return { action: record['action'] };
      break;
    case 'app-update-checks':
      if (keys === 'action,enabled' && typeof record['enabled'] === 'boolean') return { action: 'app-update-checks', enabled: record['enabled'] };
      break;
    case 'appearance-theme':
      if (keys === 'action,theme' && isAppTheme(record['theme'])) return { action: 'appearance-theme', theme: record['theme'] };
      break;
    case 'serial-choose':
      if (keys === 'action,port,request' && Number.isSafeInteger(record['request']) && (record['request'] as number) > 0 && isSerialPortId(record['port']))
        return { action: 'serial-choose', request: record['request'] as number, port: record['port'] };
      break;
    case 'serial-cancel':
      if (keys === 'action,request' && Number.isSafeInteger(record['request']) && (record['request'] as number) > 0)
        return { action: 'serial-cancel', request: record['request'] as number };
      break;
    case 'about-panel':
      if (keys === 'action,open' && typeof record['open'] === 'boolean') return { action: 'about-panel', open: record['open'] };
      break;
    case 'permission-revoke':
      if (keys === 'action,kind,origin,top' && isPermissionOrigin(record['top']) && isPermissionOrigin(record['origin']) && isPermissionKind(record['kind']))
        return { action: 'permission-revoke', top: record['top'], origin: record['origin'], kind: record['kind'] };
      break;
    case 'shield-list-enabled':
      if (keys === 'action,enabled,name' && isListName(record['name']) && typeof record['enabled'] === 'boolean')
        return { action: 'shield-list-enabled', name: record['name'], enabled: record['enabled'] };
      break;
    case 'inspector-clear': case 'download-folder-choose': case 'download-folder-reset':
      if (keys === 'action') return { action: record['action'] };
      break;
    case 'inspector-open':
      if (keys === 'action,open' && typeof record['open'] === 'boolean') return { action: 'inspector-open', open: record['open'] };
      break;
    case 'inspector-pause':
      if (keys === 'action,paused' && typeof record['paused'] === 'boolean') return { action: 'inspector-pause', paused: record['paused'] };
      break;
    case 'bookmark-folder-create':
      if (keys === 'action,name' && typeof record['name'] === 'string' && record['name'].length <= 160)
        return { action: 'bookmark-folder-create', name: record['name'] };
      break;
    case 'bookmark-folder-rename':
      if (keys === 'action,id,name' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0 && typeof record['name'] === 'string' && record['name'].length <= 160)
        return { action: 'bookmark-folder-rename', id: record['id'] as number, name: record['name'] };
      break;
    case 'bookmark-move':
      if (keys === 'action,folderId,id' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0 && Number.isSafeInteger(record['folderId']) && (record['folderId'] as number) >= 0)
        return { action: 'bookmark-move', id: record['id'] as number, folderId: record['folderId'] as number };
      break;
    case 'bookmark-import-confirm':
      if (keys === 'action,token' && typeof record['token'] === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(record['token']))
        return { action: 'bookmark-import-confirm', token: record['token'] };
      break;
    case 'download-ask': case 'shield-auto-update': case 'block-third-party-cookies': case 'youtube-video-ads': case 'force-dark-pages':
      if (keys === 'action,enabled' && typeof record['enabled'] === 'boolean') return { action: record['action'], enabled: record['enabled'] };
      break;
    case 'activate': case 'close': case 'download-cancel': case 'download-retry': case 'download-save-again': case 'download-reveal': case 'download-open': case 'download-pause': case 'download-resume':
    case 'bookmark-toggle': case 'bookmark-open': case 'bookmark-remove': case 'bookmark-folder-remove': case 'history-open': case 'history-remove':
    case 'viewer-download': case 'viewer-open': case 'viewer-print': case 'viewer-source': case 'viewer-images': case 'page-print': case 'http-fallback':
      if (keys === 'action,id' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0)
        return { action: record['action'], id: record['id'] as number };
      break;
    case 'move-tab':
      if (keys === 'action,id,index' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0
        && Number.isSafeInteger(record['index']) && (record['index'] as number) >= 0)
        return { action: 'move-tab', id: record['id'] as number, index: record['index'] as number };
      break;
    case 'navigate':
      if (keys === 'action,input' && typeof record['input'] === 'string' && record['input'].length <= ADDRESS_INPUT_LIMIT)
        return { action: 'navigate', input: record['input'] };
      break;
    case 'shield-mode':
      if (keys === 'action,mode' && (record['mode'] === 'balanced' || record['mode'] === 'strict'))
        return { action: 'shield-mode', mode: record['mode'] };
      break;
    case 'shield-site':
      if (keys === 'action,enabled,id' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0 && typeof record['enabled'] === 'boolean')
        return { action: 'shield-site', id: record['id'] as number, enabled: record['enabled'] };
      break;
    case 'page-find':
      if (keys === 'action,id,matchCase,query' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0 &&
        typeof record['query'] === 'string' && record['query'].length <= 512 && typeof record['matchCase'] === 'boolean')
        return { action: 'page-find', id: record['id'] as number, query: record['query'], matchCase: record['matchCase'] };
      break;
    case 'page-find-next':
      if (keys === 'action,forward,id' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0 && typeof record['forward'] === 'boolean')
        return { action: 'page-find-next', id: record['id'] as number, forward: record['forward'] };
      break;
    case 'page-zoom':
      if (keys === 'action,direction,id' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0 &&
        (record['direction'] === 'in' || record['direction'] === 'out' || record['direction'] === 'reset'))
        return { action: 'page-zoom', id: record['id'] as number, direction: record['direction'] };
      break;
    case 'history-search':
      if (keys === 'action,query' && typeof record['query'] === 'string' && record['query'].length <= 200)
        return { action: 'history-search', query: record['query'] };
      break;
    case 'share-copy':
      if (keys === 'action,id,variant' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0
        && (record['variant'] === 'link' || record['variant'] === 'clean' || record['variant'] === 'title' || record['variant'] === 'email'))
        return { action: 'share-copy', id: record['id'] as number, variant: record['variant'] };
      break;
    case 'shield-panel': case 'downloads-panel': case 'bookmarks-panel': case 'history-panel': case 'page-tools-panel': case 'share-panel':
      if (keys === 'action,open' && typeof record['open'] === 'boolean') return { action: record['action'], open: record['open'] };
      break;
    case 'search-provider':
      if (keys === 'action,provider' && (record['provider'] === 'duckduckgo' || record['provider'] === 'bing'))
        return { action: 'search-provider', provider: record['provider'] };
  }
  throw new Error('Invalid command payload');
}
