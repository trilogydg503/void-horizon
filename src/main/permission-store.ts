/** Versioned allow decisions only. Corruption never restores older, possibly revoked grants. */
import path from 'node:path';
import { isPermissionKind, isPermissionOrigin, type PermissionGrant } from '../shared/permissions';
import { errorCode, readVersionedJson, setAside, writeJsonAtomic } from './json-file';

export const MAX_PERMISSION_GRANTS = 500;
/** 500 entries × two canonical origins of at most 2048 characters plus JSON overhead. */
export const MAX_PERMISSION_BYTES = 4 * 1024 * 1024;
const key = (g: PermissionGrant): string => JSON.stringify([g.top, g.origin, g.kind]);
function parse(record: Record<string, unknown>): PermissionGrant[] | undefined {
  if (Object.keys(record).sort().join(',') !== 'grants,schema' || !Array.isArray(record['grants']) || record['grants'].length > MAX_PERMISSION_GRANTS) return undefined;
  const grants: PermissionGrant[] = [];
  for (const value of record['grants']) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    const g = value as Record<string, unknown>;
    if (Object.keys(g).sort().join(',') !== 'kind,origin,top' || !isPermissionOrigin(g['top']) || !isPermissionOrigin(g['origin']) || !isPermissionKind(g['kind'])) return undefined;
    grants.push({ top: g['top'], origin: g['origin'], kind: g['kind'] });
  }
  if (new Set(grants.map(key)).size !== grants.length) return undefined;
  return grants;
}
export class PermissionStore {
  private readonly grants = new Map<string, PermissionGrant>();
  private readOnly = false;
  private diskValid = false;
  private notes = '';
  private writeError = '';
  private constructor(private readonly directory?: string) {}
  static open(directory?: string): PermissionStore {
    const store = new PermissionStore(directory);
    if (!directory) return store;
    const file = path.join(directory, 'permissions.json');
    const read = readVersionedJson(file, MAX_PERMISSION_BYTES, 1);
    if (read.kind === 'missing') return store;
    if (read.kind === 'newer') { store.readOnly = true; store.notes = 'Permission choices are from a newer VOID HORIZON. All capabilities are blocked; the file is unchanged.'; return store; }
    const parsed = read.kind === 'ok' ? parse(read.record) : undefined;
    if (parsed) { for (const g of parsed) store.grants.set(key(g), g); store.diskValid = true; return store; }
    const aside = read.kind === 'ok' || read.regular ? setAside(directory, file, 'permissions', 'unreadable', 'permission choices') : { ok: false, note: '' };
    store.readOnly = !aside.ok;
    store.notes = `Permission choices were invalid. All capabilities are blocked; older backup grants are not restored.${aside.note}`;
    return store;
  }
  get persistent(): boolean { return !!this.directory && !this.readOnly && !this.writeError; }
  get canAllow(): boolean { return !this.readOnly; }
  get notice(): string { return [this.notes, this.writeError].filter(Boolean).join(' '); }
  get entries(): PermissionGrant[] { return [...this.grants.values()].map((g) => ({ ...g })); }
  allows(top: string, origin: string, kind: PermissionGrant['kind']): boolean { return this.grants.has(key({ top, origin, kind })); }
  set(top: string, origin: string, kind: PermissionGrant['kind'], allowed: boolean): void {
    if (!isPermissionOrigin(top) || !isPermissionOrigin(origin) || !isPermissionKind(kind) || typeof allowed !== 'boolean') throw new Error('Invalid permission choice');
    if (allowed && !this.canAllow) throw new Error('Permission choices are unavailable');
    const grant = { top, origin, kind }; const id = key(grant);
    if (allowed && !this.grants.has(id) && this.grants.size >= MAX_PERMISSION_GRANTS) throw new Error('Permission choice limit reached');
    if (allowed) this.grants.set(id, grant); else this.grants.delete(id);
    this.save();
  }
  clear(): void { this.grants.clear(); this.save(); }
  private save(): void {
    if (!this.directory || this.readOnly) return;
    try {
      writeJsonAtomic(path.join(this.directory, 'permissions.json'), { schema: 1, grants: this.entries }, this.diskValid ? path.join(this.directory, 'permissions.backup.json') : undefined);
      this.diskValid = true; this.writeError = '';
    } catch (error: unknown) {
      this.writeError = `Permission choices could not be saved (${errorCode(error)}). Changes apply only to this run; previous choices may return after restart.`;
    }
  }
}
