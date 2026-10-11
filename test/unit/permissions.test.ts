import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { PermissionStore, MAX_PERMISSION_GRANTS, MAX_PERMISSION_BYTES } from '../../src/main/permission-store';
import { uiAsset } from '../../src/main/ui-protocol';
import { permissionKinds } from '../../src/main/permissions';
import { parseCommand } from '../../src/shared/browser';
import { isPermissionOrigin, permissionOrigin } from '../../src/shared/permissions';

const TOP = 'https://example.com', FRAME = 'https://embed.example.net:444';
test('BUG-034 trusted permission module/styles have explicit assets without widening protocol access', () => {
  assert.deepEqual(uiAsset('void://browser/permissions.js'), ['out/ui/src/ui/permissions.js', 'text/javascript']);
  assert.deepEqual(uiAsset('void://browser/permissions.css'), ['src/ui/permissions.css', 'text/css']);
  for (const raw of ['void://browser/permissions.js?token=x', 'void://browser/permissions.css#x', 'void://other/permissions.js', 'void://browser/permission-store.js', 'void://browser/../permissions.json']) assert.equal(uiAsset(raw), undefined);
});
test('permission origins require trustworthy schemes, exact ports, canonical origins and no credentials', () => {
  assert.equal(permissionOrigin(`${FRAME}/path?secret=token#fragment`), FRAME);
  assert.equal(permissionOrigin('https://example.com.attacker.test/x'), 'https://example.com.attacker.test');
  for (const raw of ['null', 'about:blank', 'file:///test', 'data:text/html,test', `blob:${TOP}/id`, 'http://example.com', 'https://user:pass@example.com', 'http://localhost.attacker.test', 'https://example.com/' + 'a'.repeat(2048)]) assert.equal(permissionOrigin(raw), undefined);
  for (const origin of ['http://localhost:123', 'http://site.localhost:321', 'http://127.0.0.1:123', 'http://[::1]:123']) assert.ok(isPermissionOrigin(origin));
  for (const raw of [`${TOP}/`, `${TOP}?q=x`, 'https://EXAMPLE.com', 'https://example.com:443', undefined]) assert.equal(isPermissionOrigin(raw), false);
});
test('permission IPC accepts only a boolean choice for an exact origin/capability/owned tab shape', () => {
  const command = { action: 'permission-set', id: 1, top: TOP, origin: FRAME, kind: 'camera', allowed: true };
  assert.deepEqual(parseCommand(command), command); assert.deepEqual(parseCommand({ action: 'permissions-clear' }), { action: 'permissions-clear' });
  for (const patch of [{ id: 0 }, { id: 1.5 }, { top: TOP + '/' }, { origin: 'file:///x' }, { kind: 'usb' }, { allowed: 'true' }, { partition: 'persist:horizon' }, { path: 'permissions.json' }, { origin: FRAME + '?token=x' }]) assert.throws(() => parseCommand({ ...command, ...patch }));
  assert.throws(() => parseCommand({ action: 'permissions-clear', profile: 'normal' }));
  // BUG-040: revoke names one exact saved choice; no tab, partition or page payload.
  const revoke = { action: 'permission-revoke', top: TOP, origin: FRAME, kind: 'camera' };
  assert.deepEqual(parseCommand(revoke), revoke);
  for (const patch of [{ id: 1 }, { allowed: false }, { top: 'javascript:alert(1)' }, { origin: FRAME + '/' }, { kind: 'usb' }, { partition: 'persist:horizon' }]) assert.throws(() => parseCommand({ ...revoke, ...patch }));
});
test('media requests need known separate capabilities; unsupported permissions never map to a grant', () => {
  assert.deepEqual(permissionKinds('media', ['audio', 'video', 'audio']), ['microphone', 'camera']);
  for (const value of [undefined, [], ['unknown'], ['audio', 'unknown']]) assert.deepEqual(permissionKinds('media', value), []);
  for (const kind of ['usb', 'hid', 'serial', 'midi', 'display-capture', 'mediaKeySystem', 'unknown', 'clipboard-sanitized-write']) assert.deepEqual(permissionKinds(kind), []);
  assert.deepEqual(permissionKinds('geolocation-approximate'), ['location']);
});
test('normal grants survive a reload, preserve exact embedding scopes, and revoke without restoring backup grants', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-permissions-unit-')); const file = path.join(dir, 'permissions.json');
  const store = PermissionStore.open(dir); assert.ok(store.persistent); assert.equal(fs.existsSync(file), false);
  store.set(TOP, FRAME, 'camera', true); store.set(TOP, FRAME, 'microphone', true);
  const loaded = PermissionStore.open(dir); assert.ok(loaded.allows(TOP, FRAME, 'camera'));
  assert.equal(loaded.allows(FRAME, FRAME, 'camera'), false); assert.equal(loaded.allows(TOP, 'https://embed.example.net', 'camera'), false);
  loaded.set(TOP, FRAME, 'camera', false); assert.equal(PermissionStore.open(dir).allows(TOP, FRAME, 'camera'), false);
  assert.ok(fs.readFileSync(path.join(dir, 'permissions.backup.json'), 'utf8').includes('camera'));
  fs.writeFileSync(file, '{broken'); const corrupt = PermissionStore.open(dir); assert.deepEqual(corrupt.entries, []); assert.match(corrupt.notice, /older backup grants are not restored/);
  assert.ok(fs.readdirSync(dir).some((n) => n.startsWith('permissions.unreadable-')));
  corrupt.set(TOP, TOP, 'location', true); corrupt.clear(); assert.deepEqual(PermissionStore.open(dir).entries, []);
});
test('hostile, oversized and future schemas deny rather than granting; future files remain unchanged', () => {
  for (const raw of [JSON.stringify({ schema: 1, grants: [{ top: TOP, origin: FRAME, kind: 'usb' }] }), JSON.stringify({ schema: 1, grants: [{ top: TOP, origin: FRAME, kind: 'camera', allowed: true }] }), JSON.stringify({ schema: 1, grants: [], secrets: 'ignored?' }), 'x'.repeat(MAX_PERMISSION_BYTES + 1)]) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-permissions-hostile-')); fs.writeFileSync(path.join(dir, 'permissions.json'), raw);
    const store = PermissionStore.open(dir); assert.deepEqual(store.entries, []); assert.ok(store.notice); assert.equal(store.allows(TOP, FRAME, 'camera'), false);
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-permissions-future-')); const raw = JSON.stringify({ schema: 2, grants: [{ top: TOP, origin: TOP, kind: 'camera' }] }); const file = path.join(dir, 'permissions.json'); fs.writeFileSync(file, raw);
  const store = PermissionStore.open(dir); assert.equal(store.canAllow, false); assert.equal(store.persistent, false); assert.deepEqual(store.entries, []);
  assert.throws(() => store.set(TOP, TOP, 'camera', true)); store.clear(); assert.equal(fs.readFileSync(file, 'utf8'), raw);
});
test('BUG-035 every bounded grant set fits the read limit and survives a revoke/save/reopen', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-permissions-size-'));
  const long = `https://${'a'.repeat(2000)}.test`;
  const grants = Array.from({ length: MAX_PERMISSION_GRANTS }, (_, i) => ({ top: long, origin: `${long}:${1000 + i}`, kind: 'camera' }));
  const data = JSON.stringify({ schema: 1, grants }); assert.ok(Buffer.byteLength(data) > 1024 * 1024); assert.ok(Buffer.byteLength(data) < MAX_PERMISSION_BYTES);
  fs.writeFileSync(path.join(dir, 'permissions.json'), data);
  const store = PermissionStore.open(dir); assert.equal(store.entries.length, MAX_PERMISSION_GRANTS);
  store.set(long, grants[0]!.origin, 'camera', false); assert.equal(PermissionStore.open(dir).entries.length, MAX_PERMISSION_GRANTS - 1);
});
test('private choices never write, saved choices are bounded, and failed revocation clearly reports run-only state', () => {
  const privateStore = PermissionStore.open(); privateStore.set(TOP, TOP, 'camera', true); assert.equal(privateStore.persistent, false); privateStore.clear(); assert.deepEqual(privateStore.entries, []);
  for (let i = 0; i < MAX_PERMISSION_GRANTS; i++) privateStore.set(TOP, `https://host${i}.example.test`, 'camera', true);
  assert.throws(() => privateStore.set(TOP, FRAME, 'camera', true)); privateStore.set(TOP, 'https://host0.example.test', 'camera', false); privateStore.set(TOP, FRAME, 'camera', true);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-permissions-write-')); const store = PermissionStore.open(dir); store.set(TOP, TOP, 'camera', true);
  const file = path.join(dir, 'permissions.json'); fs.renameSync(file, path.join(dir, 'saved.json')); fs.mkdirSync(file);
  store.set(TOP, TOP, 'camera', false); assert.equal(store.allows(TOP, TOP, 'camera'), false); assert.equal(store.persistent, false); assert.match(store.notice, /previous choices may return after restart/);
});
