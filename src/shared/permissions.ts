/** Exact origins and capabilities shared by IPC, storage and permission policy. */
export const PERMISSION_KINDS = ['camera', 'microphone', 'location', 'notifications', 'clipboard-read'] as const;
export type PermissionKind = typeof PERMISSION_KINDS[number];
export const isPermissionKind = (value: unknown): value is PermissionKind =>
  typeof value === 'string' && (PERMISSION_KINDS as readonly string[]).includes(value);

/** Powerful capabilities require HTTPS, or Chromium's potentially trustworthy loopback HTTP. */
export function permissionOrigin(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || raw.length > 2048) return undefined;
  try {
    const u = new URL(raw);
    if (u.username || u.password) return undefined;
    const loopback = u.hostname === 'localhost' || u.hostname.endsWith('.localhost') || u.hostname === '127.0.0.1' || u.hostname === '[::1]';
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && loopback)) return undefined;
    return u.origin;
  } catch { return undefined; }
}
export const isPermissionOrigin = (raw: unknown): raw is string => permissionOrigin(raw) === raw && typeof raw === 'string';
export interface PermissionGrant { top: string; origin: string; kind: PermissionKind }
export interface PermissionsState {
  top: string; origins: string[]; grants: PermissionGrant[]; saved: boolean; canAllow: boolean; notice: string;
  /** Serial ports chosen this run, all sites together; memory only, never saved. */
  serialPorts: number;
}
/** BUG-139: Web Serial chooser for one pending navigator.serial.requestPort(). Names are device text. */
export interface SerialPortChoice { id: string; name: string; detail: string }
export interface SerialChooserState { request: number; origin: string; ports: SerialPortChoice[] }
/** Electron port ids; the main process also checks the id against the pending request. */
export const isSerialPortId = (value: unknown): value is string => typeof value === 'string' && /^[0-9A-Za-z_-]{1,128}$/.test(value);
