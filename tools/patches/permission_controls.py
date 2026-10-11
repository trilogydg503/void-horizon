"""Atomic/idempotent permission policy and owner-bound UI integration."""
from patchlib import apply

OLD = '''import type { Session } from 'electron';
import { canPageFullscreen } from './fullscreen';

/**
 * Clipboard write and active top-frame fullscreen are gated by a user
 * gesture inside Chromium. Everything else is denied until Phase 2 adds
 * origin-specific user controls.
 */
const GRANTED = new Set<string>(['clipboard-sanitized-write']);

export function applyDefaultDenyPermissions(session: Session): void {
  session.setPermissionRequestHandler((contents, permission, callback, details) => {
    callback(permission === 'fullscreen' ? canPageFullscreen(contents, details.isMainFrame) : GRANTED.has(permission));
  });
  session.setPermissionCheckHandler((contents, permission, _origin, details) =>
    permission === 'fullscreen' ? canPageFullscreen(contents, details.isMainFrame) : GRANTED.has(permission));
  session.setDevicePermissionHandler(() => false);
  session.setDisplayMediaRequestHandler((_request, callback) => {
    callback({});
  });
}
'''
NEW = '''import type { Session, WebContents } from 'electron';
import { canPageFullscreen } from './fullscreen';
import { permissionOrigin, type PermissionKind, type PermissionsState } from '../shared/permissions';
import { PermissionStore } from './permission-store';

/** Deny immediately unless the owner already chose Allow. No pending page callbacks. */
export class PermissionController {
  private readonly contents = new Map<number, WebContents>();
  private readonly observers = new Set<() => void>();
  private disposed = false;
  constructor(private readonly session: Session, private readonly store = PermissionStore.open()) {
    session.setPermissionRequestHandler((contents, permission, callback, details) => {
      callback(this.decide(contents, permission, details.requestingUrl, details.isMainFrame,
        permissionKinds(permission, 'mediaTypes' in details ? details.mediaTypes : undefined),
        'securityOrigin' in details ? details.securityOrigin : undefined));
    });
    session.setPermissionCheckHandler((contents, permission, origin, details) =>
      this.decide(contents, permission, details.requestingUrl ?? origin, details.isMainFrame,
        permissionKinds(permission, details.mediaType ? [details.mediaType] : undefined), details.securityOrigin, origin));
    session.setDevicePermissionHandler(() => false);
    session.setDisplayMediaRequestHandler((_request, callback) => callback({}));
  }
  track(contents: WebContents): void {
    if (this.disposed || contents.session !== this.session || this.contents.has(contents.id)) throw new Error('Invalid permission owner');
    this.contents.set(contents.id, contents);
    const changed = (): void => this.changed();
    const detach = (): void => {
      this.contents.delete(contents.id); contents.off('did-frame-navigate', changed);
      contents.off('render-process-gone', changed); this.changed();
    };
    contents.on('did-frame-navigate', changed); contents.on('render-process-gone', changed); contents.once('destroyed', detach);
  }
  addObserver(observer: () => void): () => void { this.observers.add(observer); return () => { this.observers.delete(observer); }; }
  state(contents?: WebContents): PermissionsState {
    const origins = contents ? this.origins(contents) : [];
    return { top: this.top(contents), origins,
      grants: this.store.entries, saved: this.store.persistent, canAllow: !this.disposed && this.store.canAllow, notice: this.store.notice };
  }
  set(contents: WebContents, top: string, origin: string, kind: PermissionKind, allowed: boolean): void {
    if (this.disposed || this.contents.get(contents.id) !== contents || this.top(contents) !== top || !this.origins(contents).includes(origin)) throw new Error('Permission page changed');
    if (allowed && kind === 'notifications' && origin !== top) throw new Error('Embedded notifications are unsupported');
    this.store.set(top, origin, kind, allowed); this.changed();
  }
  clear(): void { this.store.clear(); this.changed(); }
  dispose(): void {
    if (this.contents.size) throw new Error('Close permission owners before disposal');
    this.disposed = true; this.store.clear(); this.observers.clear();
    // Keep deny handlers installed on Electron's retained ephemeral session.
  }
  private top(contents?: WebContents): string {
    try { return contents && !contents.isDestroyed() ? permissionOrigin(contents.mainFrame.origin) ?? '' : ''; }
    catch { return ''; } // Crashed/disposed frames can throw while contents still exists.
  }
  private changed(): void { for (const observer of this.observers) observer(); }
  private origins(contents: WebContents): string[] {
    if (this.disposed || contents.isDestroyed() || this.contents.get(contents.id) !== contents) return [];
    try {
      if (!permissionOrigin(contents.mainFrame.origin)) return [];
      return [...new Set(contents.mainFrame.framesInSubtree.filter((frame) => !frame.detached && permissionOrigin(frame.url) === permissionOrigin(frame.origin))
        .map((frame) => permissionOrigin(frame.origin)).filter((origin): origin is string => !!origin))].slice(0, 64);
    } catch { return []; }
  }
  private decide(contents: WebContents | null, permission: string, raw: string, main: boolean,
    kinds: PermissionKind[], security?: string, checkedOrigin?: string): boolean {
    if (this.disposed) return false;
    if (permission === 'fullscreen') return canPageFullscreen(contents, main);
    // Preserve Chromium gesture gating for sanitized writes. Read remains explicit.
    if (permission === 'clipboard-sanitized-write') return contents !== null && this.contents.get(contents.id) === contents;
    const origin = permissionOrigin(raw);
    if (!origin || !kinds.length || security !== undefined && permissionOrigin(security) !== origin || checkedOrigin !== undefined && permissionOrigin(checkedOrigin) !== origin) return false;
    if (!contents) {
      // Electron reports notification checks without a document, including workers.
      // Admit only self grants with an open matching top frame; never embedded grants.
      return permission === 'notifications' && [...this.contents.values()].some((c) =>
        this.top(c) === origin && this.store.allows(origin, origin, 'notifications'));
    }
    const origins = this.origins(contents); const top = this.top(contents);
    if (!top || !origins.includes(origin) || main && origin !== top) return false;
    try {
      // Request callbacks lack frame IDs. If an opaque frame has the same URL origin
      // as a live non-opaque one, fail closed instead of attributing its request to it.
      if (contents.mainFrame.framesInSubtree.some((frame) => !frame.detached && permissionOrigin(frame.url) === origin && permissionOrigin(frame.origin) !== origin)) return false;
    } catch { return false; }
    if (permission === 'notifications' && origin !== top) return false;
    return kinds.every((kind) => this.store.allows(top, origin, kind));
  }
}

/** Media grants are separate: a combined request needs both, unknown types deny. */
export function permissionKinds(permission: string, media?: readonly string[]): PermissionKind[] {
  if (permission === 'media') {
    if (!media?.length || media.some((type) => type !== 'audio' && type !== 'video')) return [];
    return [...new Set(media.map((type) => type === 'audio' ? 'microphone' as const : 'camera' as const))];
  }
  if (permission === 'geolocation' || permission === 'geolocation-approximate') return ['location'];
  if (permission === 'notifications' || permission === 'clipboard-read') return [permission];
  return [];
}

/** Compatibility for explicitly deny-only sessions; production profiles own a controller. */
export function applyDefaultDenyPermissions(session: Session): void { new PermissionController(session); }
'''
hunks = [('src/main/permissions.ts', OLD, NEW)]
hunks += [
('src/main/profiles.ts', "import { applyDefaultDenyPermissions } from './permissions';", "import { PermissionController } from './permissions';\nimport { PermissionStore } from './permission-store';"),
('src/main/profiles.ts', '  readonly downloads: DownloadManager;', '  readonly downloads: DownloadManager;\n  readonly permissions: PermissionController;'),
('src/main/profiles.ts', "export function createNormalProfile(shield: HorizonShield, partition = 'persist:horizon'): BrowsingProfile {", "export function createNormalProfile(shield: HorizonShield, partition = 'persist:horizon', permissionDirectory?: string): BrowsingProfile {"),
('src/main/profiles.ts', "  return protect('normal', partition, shield);", "  return protect('normal', partition, shield, permissionDirectory);"),
('src/main/profiles.ts', '  profile.downloads.dispose();', '  profile.permissions.dispose();\n  profile.downloads.dispose();'),
('src/main/profiles.ts', 'function protect(kind: ProfileKind, partition: string, shield: HorizonShield): BrowsingProfile {', 'function protect(kind: ProfileKind, partition: string, shield: HorizonShield, permissionDirectory?: string): BrowsingProfile {'),
('src/main/profiles.ts', '  applyDefaultDenyPermissions(session);', '  const permissions = new PermissionController(session, PermissionStore.open(kind === \'normal\' ? permissionDirectory : undefined));'),
('src/main/profiles.ts', 'kind, partition, session, pipeline, downloads:', 'kind, partition, session, pipeline, permissions, downloads:'),
('src/main/main.ts', '  const profile = createNormalProfile(startup.shield);', "  const profile = createNormalProfile(startup.shield, 'persist:horizon', app.getPath('userData'));"),
('src/main/tabs.ts', '    websiteContents.add(contents);', '    websiteContents.add(contents);\n    profile.permissions.track(contents);'),
('src/main/browser-shell.ts', '  private readonly unregisterDownloads: () => void;', '  private readonly unregisterDownloads: () => void;\n  private readonly stopPermissionObserving: () => void;'),
('src/main/browser-shell.ts', '    this.stopModeObserving = profile.pipeline.addModeObserver(() => this.publish());', '    this.stopModeObserving = profile.pipeline.addModeObserver(() => this.publish());\n    this.stopPermissionObserving = profile.permissions.addObserver(() => this.schedulePublish());'),
('src/main/browser-shell.ts', 'this.stopSessionObserving?.(); clearTimeout', 'this.stopSessionObserving?.(); this.stopPermissionObserving(); clearTimeout'),
('src/main/browser-shell.ts', '      inspector: this.inspector.state(),', '      inspector: this.inspector.state(), permissions: this.profile.permissions.state(this.tabs.active?.contents),'),
('src/main/browser-shell.ts', "      case 'shield-mode':", "      case 'permission-set':\n        if (!tab || tab.id !== command.id || !this.tabs.has(command.id) || this.openPanel() !== 'shield') throw new Error('Open the active page permissions first');\n        this.profile.permissions.set(tab.contents, command.top, command.origin, command.kind, command.allowed); break;\n      case 'permissions-clear':\n        if (this.openPanel() !== 'shield') throw new Error('Open Horizon Shield first');\n        this.profile.permissions.clear(); break;\n      case 'shield-mode':"),
('src/shared/browser.ts', "import type { InspectorState } from './inspector';", "import type { InspectorState } from './inspector';\nimport { isPermissionKind, isPermissionOrigin, type PermissionKind, type PermissionsState } from './permissions';"),
('src/shared/browser.ts', "  | { action: 'page-zoom'; id: number; direction: 'in' | 'out' | 'reset' };", "  | { action: 'page-zoom'; id: number; direction: 'in' | 'out' | 'reset' }\n  | { action: 'permissions-clear' }\n  | { action: 'permission-set'; id: number; top: string; origin: string; kind: PermissionKind; allowed: boolean };"),
('src/shared/browser.ts', 'export interface BrowserState {', 'export interface BrowserState {\n  permissions: PermissionsState;'),
('src/shared/browser.ts', "    case 'inspector-clear':", "    case 'permission-set':\n      if (keys === 'action,allowed,id,kind,origin,top' && Number.isSafeInteger(record['id']) && (record['id'] as number) > 0 && isPermissionOrigin(record['top']) && isPermissionOrigin(record['origin']) && isPermissionKind(record['kind']) && typeof record['allowed'] === 'boolean')\n        return { action: 'permission-set', id: record['id'] as number, top: record['top'], origin: record['origin'], kind: record['kind'], allowed: record['allowed'] };\n      break;\n    case 'permissions-clear':\n      if (keys === 'action') return { action: 'permissions-clear' };\n      break;\n    case 'inspector-clear':"),
('src/ui/index.html', '    <button id="inspector-toggle"', '''    <details id="site-permissions">
      <summary>Site permissions</summary>
      <p id="permission-top" class="muted"></p>
      <label for="permission-origin">Requesting origin (including embedded pages)</label>
      <select id="permission-origin" aria-describedby="permission-note"></select>
      <div id="permission-choices"></div>
      <p id="permission-note" class="muted">Blocked by default. Allow applies to this exact origin on the page shown above. Retry the website action after changing a choice. Blocking prevents future requests; existing capture may continue until its tab closes.</p>
      <p class="muted">USB, HID, serial, Bluetooth, MIDI, embedded notifications and screen capture remain blocked. Clipboard writes keep Chromium's user-gesture policy. Location may need an OS/network provider; Allow does not guarantee availability.</p>
      <p id="permission-status" class="muted" role="status"></p>
      <button id="permissions-clear" type="button">Block all permissions in this profile</button>
    </details>
    <button id="inspector-toggle"'''),
('src/ui/index.html', '<link rel="stylesheet" href="inspector.css">', '<link rel="stylesheet" href="inspector.css"><link rel="stylesheet" href="permissions.css">'),
('src/ui/browser.ts', "import { renderInspector } from './inspector.js';", "import { renderInspector } from './inspector.js';\nimport { renderPermissions } from './permissions.js';"),
('src/ui/browser.ts', '  renderInspector(state.inspector);', '  renderInspector(state.inspector);\n  renderPermissions(state, command);'),
('src/ui/accessibility.ts', "'button, input, select, [tabindex=\"0\"]'", "'button, input, select, summary, [tabindex=\"0\"]'"),
('package.json', '    "test:scheduled": "electron out/test/scheduled/run.js",', '    "test:scheduled": "electron out/test/scheduled/run.js",\n    "test:permissions": "electron out/test/permissions/run.js",'),
('package.json', 'npm run test:scheduled && npm run test:library', 'npm run test:scheduled && npm run test:permissions && npm run test:library'),
]
apply('Permission controls', hunks)
