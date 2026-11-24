/**
 * Web Serial (navigator.serial): the owner picks one port in the trusted UI for each
 * request. Electron has no chooser of its own and cancels the request without one.
 *
 * Electron 45 on Windows asks the session's device permission handler before a page may
 * open a chosen port, so the chosen port is remembered here, in memory only, for the
 * requesting origin. Nothing is written to the profile. Only `electron` types are imported,
 * so the policy below runs in plain Node unit tests.
 */
import type { Session, WebContents } from 'electron';
import { isSerialPortId, permissionOrigin, type SerialChooserState, type SerialPortChoice } from '../shared/permissions';

/** Electron's SerialPort structure; every field is treated as hostile device text. */
export interface SerialPortInfo {
  portId: string; portName: string; displayName?: string;
  vendorId?: string; productId?: string; serialNumber?: string; deviceInstanceId?: string;
}
/** A window that can show the chooser for website contents it owns. */
export interface SerialOwner {
  owns(contents: WebContents): boolean;
  /** Show the chooser now, or return false to cancel the request. */
  show(request: SerialRequest): boolean;
  changed(request: SerialRequest): void;
  settled(request: SerialRequest): void;
}

export const MAX_SERIAL_PORTS = 64;
export const MAX_SERIAL_GRANT_ORIGINS = 64;
export const MAX_SERIAL_GRANTS_PER_ORIGIN = 16;


function plain(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim();
}
function usbId(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{1,5}$/.test(value)) return '';
  const number = Number(value);
  return number <= 0xffff ? number.toString(16).toUpperCase().padStart(4, '0') : '';
}

/** What the chooser shows for one port: plain text only, never HTML. */
export function serialChoice(port: SerialPortInfo): SerialPortChoice | undefined {
  if (!port || typeof port !== 'object' || typeof port.portId !== 'string' || !isSerialPortId(port.portId)) return undefined;
  const portName = plain(port.portName, 64); const display = plain(port.displayName, 120);
  const name = display && portName && display !== portName ? `${display} (${portName})` : display || portName || 'Serial port';
  const vendor = usbId(port.vendorId); const product = usbId(port.productId);
  return { id: port.portId, name, detail: vendor && product ? `USB ${vendor}:${product}` : '' };
}

/** The identity Electron later passes to the device permission handler for this port. */
function grantKey(port: { deviceInstanceId?: unknown; portId?: unknown }): string | undefined {
  if (typeof port.deviceInstanceId === 'string' && port.deviceInstanceId && port.deviceInstanceId.length <= 512) return `device:${port.deviceInstanceId.toUpperCase()}`;
  if (isSerialPortId(port.portId)) return `token:${port.portId}`;
  return undefined;
}
/** The device permission handler sends `{ device_instance_id, name }` on Windows (probed on Electron 45.4.1). */
function deviceKeys(device: unknown): string[] {
  if (!device || typeof device !== 'object') return [];
  const record = device as Record<string, unknown>;
  const keys: string[] = [];
  for (const id of [record['device_instance_id'], record['deviceInstanceId']]) {
    if (typeof id === 'string' && id && id.length <= 512) keys.push(`device:${id.toUpperCase()}`);
  }
  for (const token of [record['token'], record['portId']]) if (isSerialPortId(token)) keys.push(`token:${token}`);
  return keys;
}

/** One pending navigator.serial.requestPort() call. Settles exactly once. */
export class SerialRequest {
  private readonly ports = new Map<string, SerialPortInfo>();
  private done = false;
  constructor(readonly id: number, readonly contents: WebContents, readonly origin: string, ports: readonly SerialPortInfo[],
    private readonly finish: (request: SerialRequest, port: SerialPortInfo | undefined) => void) {
    for (const port of ports) this.add(port);
  }
  get open(): boolean { return !this.done; }
  state(): SerialChooserState {
    return { request: this.id, origin: this.origin, ports: [...this.ports.values()].map((port) => serialChoice(port)!) };
  }
  /** Connect the listed port. An unknown id throws and leaves the chooser open. */
  choose(portId: string): void {
    const port = this.ports.get(portId);
    if (this.done || !port) throw new Error('Serial port is no longer listed');
    this.settle(port);
  }
  cancel(): void { if (!this.done) this.settle(undefined); }
  /** True when the visible list changed. */
  add(port: SerialPortInfo): boolean {
    if (this.done || !serialChoice(port) || this.ports.has(port.portId) || this.ports.size >= MAX_SERIAL_PORTS) return false;
    this.ports.set(port.portId, { ...port }); return true;
  }
  remove(port: SerialPortInfo): boolean { return !this.done && !!port && this.ports.delete(port.portId); }
  private settle(port: SerialPortInfo | undefined): void { this.done = true; this.finish(this, port); }
}

/** One per website session: routes chooser requests to the owning window and holds this run's chosen ports. */
export class SerialChooser {
  private readonly owners = new Set<SerialOwner>();
  private readonly pending = new Map<number, SerialRequest>();
  /** The window showing each request. A closing tab leaves its window before `destroyed` fires. */
  private readonly shownBy = new Map<SerialRequest, SerialOwner>();
  /** origin → chosen port identities, insertion-ordered so the oldest is dropped at the cap. */
  private readonly grants = new Map<string, Set<string>>();
  private nextId = 1;
  private disposed = false;

  /** `topOrigin` returns the page origin when the contents may ask for a port, else undefined. */
  constructor(session: Pick<Session, 'on'>, private readonly topOrigin: (contents: WebContents) => string | undefined) {
    session.on('select-serial-port', (event, ports, contents, callback) => {
      event.preventDefault();
      this.select(ports, contents, callback);
    });
    session.on('serial-port-added', (_event, port, contents) => { this.update(contents, (request) => request.add(port)); });
    session.on('serial-port-removed', (_event, port, contents) => { this.update(contents, (request) => request.remove(port)); });
    session.on('serial-port-revoked', (_event, details) => { this.revoke(details.origin, details.port); });
  }

  register(owner: SerialOwner): () => void {
    this.owners.add(owner);
    return () => {
      this.owners.delete(owner);
      for (const [request, shown] of [...this.shownBy]) if (shown === owner) request.cancel();
    };
  }
  /** How many ports pages may open this run (all origins). */
  get granted(): number { let count = 0; for (const ports of this.grants.values()) count += ports.size; return count; }
  allows(origin: unknown, device: unknown): boolean {
    const canonical = permissionOrigin(origin); if (this.disposed || !canonical) return false;
    const ports = this.grants.get(canonical);
    return !!ports && deviceKeys(device).some((key) => ports.has(key));
  }
  /** Forget chosen ports. Ports already open stay open until the page closes them. */
  clear(): void { this.grants.clear(); }
  dispose(): void {
    this.disposed = true;
    for (const request of [...this.pending.values()]) request.cancel();
    this.grants.clear(); this.owners.clear();
  }

  private select(ports: readonly SerialPortInfo[], contents: WebContents, callback: (portId: string) => void): void {
    let answered = false;
    const answer = (portId: string): void => {
      if (answered) return; answered = true;
      try { callback(portId); } catch { /* The requesting frame is already gone. */ }
    };
    const origin = this.disposed || contents.isDestroyed() || this.pending.has(contents.id) ? undefined : this.topOrigin(contents);
    if (!origin) { answer(''); return; }
    const navigate = (details: { isMainFrame: boolean; isSameDocument: boolean }): void => {
      if (details.isMainFrame && !details.isSameDocument) request.cancel();
    };
    const gone = (): void => request.cancel();
    const request = new SerialRequest(this.nextId++, contents, origin, ports, (settled, port) => {
      this.pending.delete(contents.id);
      // Plain emitter calls: safe on destroyed contents too.
      contents.off('did-start-navigation', navigate); contents.off('render-process-gone', gone); contents.off('destroyed', gone);
      if (port && !this.disposed && !contents.isDestroyed() && this.topOrigin(contents) === origin) { this.grant(origin, port); answer(port.portId); } else answer('');
      const shown = this.shownBy.get(settled); this.shownBy.delete(settled);
      shown?.settled(settled);
    });
    this.pending.set(contents.id, request);
    contents.on('did-start-navigation', navigate); contents.on('render-process-gone', gone); contents.once('destroyed', gone);
    const owner = [...this.owners].find((candidate) => candidate.owns(contents));
    if (owner) this.shownBy.set(request, owner);
    if (!owner || !owner.show(request)) { this.shownBy.delete(request); request.cancel(); }
  }
  private update(contents: WebContents, change: (request: SerialRequest) => boolean): void {
    const request = contents ? this.pending.get(contents.id) : undefined;
    if (!request || !change(request)) return;
    this.shownBy.get(request)?.changed(request);
  }
  private grant(origin: string, port: SerialPortInfo): void {
    const key = grantKey(port); if (!key) return;
    const ports = this.grants.get(origin) ?? new Set<string>();
    this.grants.delete(origin); ports.delete(key); ports.add(key);
    while (ports.size > MAX_SERIAL_GRANTS_PER_ORIGIN) ports.delete(ports.values().next().value!);
    this.grants.set(origin, ports);
    while (this.grants.size > MAX_SERIAL_GRANT_ORIGINS) this.grants.delete(this.grants.keys().next().value!);
  }
  private revoke(origin: unknown, port: unknown): void {
    const canonical = permissionOrigin(origin); const ports = canonical ? this.grants.get(canonical) : undefined;
    if (!ports || !port || typeof port !== 'object') return;
    const record = port as Record<string, unknown>;
    for (const key of [grantKey(record), ...deviceKeys(record)]) if (key) ports.delete(key);
    if (!ports.size) this.grants.delete(canonical!);
  }
}
