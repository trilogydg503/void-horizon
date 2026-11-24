import type { Session, WebContents } from 'electron';
import { canPageFullscreen } from './fullscreen';
import { permissionOrigin, type PermissionKind, type PermissionsState } from '../shared/permissions';
import { PermissionStore } from './permission-store';
import { SerialChooser } from './serial';

/** Deny immediately unless the owner already chose Allow. No pending page callbacks. */
export class PermissionController {
  private readonly contents = new Map<number, WebContents>();
  private readonly observers = new Set<() => void>();
  private disposed = false;
  /** BUG-139: Web Serial chooser routing and this run's chosen ports. */
  readonly serial: SerialChooser;
  constructor(private readonly session: Session, private readonly store = PermissionStore.open()) {
    session.setPermissionRequestHandler((contents, permission, callback, details) => {
      callback(this.decide(contents, permission, details.requestingUrl, details.isMainFrame,
        permissionKinds(permission, 'mediaTypes' in details ? details.mediaTypes : undefined),
        'securityOrigin' in details ? details.securityOrigin : undefined));
    });
    session.setPermissionCheckHandler((contents, permission, origin, details) =>
      this.decide(contents, permission, details.requestingUrl ?? origin, details.isMainFrame,
        permissionKinds(permission, details.mediaType ? [details.mediaType] : undefined), details.securityOrigin, origin));
    this.serial = new SerialChooser(session, (contents) => this.serialOrigin(contents));
    // HID and USB stay blocked. Serial admits only a port the owner chose for this origin this run (BUG-139).
    session.setDevicePermissionHandler((details) => !this.disposed && details.deviceType === 'serial' && this.serial.allows(details.origin, details.device));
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
      grants: this.store.entries, saved: this.store.persistent, canAllow: !this.disposed && this.store.canAllow, notice: this.store.notice,
      serialPorts: this.disposed ? 0 : this.serial.granted };
  }
  set(contents: WebContents, top: string, origin: string, kind: PermissionKind, allowed: boolean): void {
    if (this.disposed || this.contents.get(contents.id) !== contents || this.top(contents) !== top || !this.origins(contents).includes(origin)) throw new Error('Permission page changed');
    if (allowed && kind === 'notifications' && origin !== top) throw new Error('Embedded notifications are unsupported');
    this.store.set(top, origin, kind, allowed); this.changed();
  }
  /** Block one saved Allow. Needs no live page: it can only remove an existing exact choice. */
  revoke(top: string, origin: string, kind: PermissionKind): void {
    if (this.disposed || !this.store.allows(top, origin, kind)) throw new Error('No such permission choice');
    this.store.set(top, origin, kind, false); this.changed();
  }
  clear(): void { this.store.clear(); this.serial.clear(); this.changed(); }
  dispose(): void {
    if (this.contents.size) throw new Error('Close permission owners before disposal');
    this.disposed = true; this.store.clear(); this.serial.dispose(); this.observers.clear();
    // Keep deny handlers installed on Electron's retained ephemeral session.
  }
  private top(contents?: WebContents): string {
    try { return contents && !contents.isDestroyed() ? permissionOrigin(contents.mainFrame.origin) ?? '' : ''; }
    catch { return ''; } // Crashed/disposed frames can throw while contents still exists.
  }
  /** BUG-139: the tracked page's own origin when it may ask for a serial port. */
  private serialOrigin(contents: WebContents): string | undefined {
    if (this.disposed || contents.isDestroyed() || this.contents.get(contents.id) !== contents) return undefined;
    return this.top(contents) || undefined;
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
    // BUG-139: Web Serial for top-level pages only. This lets the page ask; the chooser is the consent.
    if (permission === 'serial') {
      const origin = permissionOrigin(raw);
      return !!origin && main && contents !== null && this.serialOrigin(contents) === origin
        && (security === undefined || permissionOrigin(security) === origin) && (checkedOrigin === undefined || permissionOrigin(checkedOrigin) === origin);
    }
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
