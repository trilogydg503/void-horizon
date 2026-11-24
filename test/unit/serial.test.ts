/** BUG-139: Web Serial chooser policy with a fake session; the native suite drives real Chromium. */
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import type { Session } from 'electron';
import { MAX_SERIAL_GRANT_ORIGINS, MAX_SERIAL_PORTS, SerialChooser, serialChoice, type SerialOwner, type SerialPortInfo, type SerialRequest } from '../../src/main/serial';
import { permissionKinds } from '../../src/main/permissions';
import { parseCommand } from '../../src/shared/browser';
import { uiAsset } from '../../src/main/ui-protocol';

const ORIGIN = 'https://armel.github.io';
const CH340: SerialPortInfo = { portId: 'D5646F4384E0F363507A110A545C00B9', portName: 'COM3', displayName: 'USB Serial', vendorId: '6790', productId: '29987', deviceInstanceId: 'USB\\VID_1A86&PID_7523\\8&3A944CE5&0&3' };
const OTHER: SerialPortInfo = { portId: 'AA11', portName: 'COM7', displayName: 'Bluetooth link' };

class FakeContents extends EventEmitter { destroyed = false; constructor(readonly id: number) { super(); } isDestroyed(): boolean { return this.destroyed; } destroy(): void { this.destroyed = true; this.emit('destroyed'); } }
function setup(origins = new Map<number, string>()) {
  const session = new EventEmitter();
  const chooser = new SerialChooser(session as unknown as Session, (contents) => origins.get(contents.id));
  const shown: SerialRequest[] = []; const settled: SerialRequest[] = []; let changed = 0; let accept = true;
  const owned = new Set<number>();
  const owner: SerialOwner = {
    owns: (contents) => owned.has(contents.id), show: (request) => { if (!accept) return false; shown.push(request); return true; },
    changed: () => { changed++; }, settled: (request) => { settled.push(request); },
  };
  const unregister = chooser.register(owner);
  const ask = (contents: FakeContents, ports: SerialPortInfo[] = [CH340]): string[] => {
    const answers: string[] = []; let prevented = false;
    session.emit('select-serial-port', { preventDefault: () => { prevented = true; } }, ports, contents, (id: string) => answers.push(id));
    assert.ok(prevented, 'Electron default handling must be prevented');
    return answers;
  };
  return { session, chooser, shown, settled, owned, origins, ask, unregister, changes: () => changed, refuse: () => { accept = false; } };
}
function page(t: ReturnType<typeof setup>, id: number, origin = ORIGIN): FakeContents {
  t.origins.set(id, origin); t.owned.add(id); return new FakeContents(id);
}

test('BUG-139 port labels are bounded plain text with USB ids; malformed ports are not listed', () => {
  assert.deepEqual(serialChoice(CH340), { id: CH340.portId, name: 'USB Serial (COM3)', detail: 'USB 1A86:7523' });
  assert.deepEqual(serialChoice({ portId: 'x1', portName: 'COM4' }), { id: 'x1', name: 'COM4', detail: '' });
  assert.deepEqual(serialChoice({ portId: 'x2', portName: 'COM5', displayName: 'COM5' }), { id: 'x2', name: 'COM5', detail: '' });
  const hostile = serialChoice({ portId: 'x3', portName: 'COM9‮', displayName: '<img src=x onerror=alert(1)>\n\u0000Evil' + 'a'.repeat(300), vendorId: '99999', productId: '1' })!;
  assert.equal(hostile.name.includes('\n') || hostile.name.includes('\u0000') || hostile.name.includes('‮'), false);
  assert.ok(hostile.name.length <= 120 + 64 + 3); assert.equal(hostile.detail, '');
  for (const portId of ['', 'a b', '../x', 'x'.repeat(129), 7]) assert.equal(serialChoice({ ...CH340, portId: portId as string }), undefined);
  assert.equal(serialChoice({ portId: 'x4', portName: '' })!.name, 'Serial port');
});

test('BUG-139 chooser IPC accepts only a request number and a listed-shape port id', () => {
  assert.deepEqual(parseCommand({ action: 'serial-choose', request: 3, port: CH340.portId }), { action: 'serial-choose', request: 3, port: CH340.portId });
  assert.deepEqual(parseCommand({ action: 'serial-cancel', request: 3 }), { action: 'serial-cancel', request: 3 });
  for (const bad of [{ action: 'serial-choose', request: 0, port: 'a' }, { action: 'serial-choose', request: 1.5, port: 'a' }, { action: 'serial-choose', request: 1, port: '../COM3' },
    { action: 'serial-choose', request: 1, port: 'a', origin: ORIGIN }, { action: 'serial-choose', request: 1 }, { action: 'serial-cancel', request: '1' }, { action: 'serial-cancel' }])
    assert.throws(() => parseCommand(bad));
  // Serial never becomes a saved Allow choice and adds no UI asset route.
  assert.deepEqual(permissionKinds('serial'), []);
  assert.equal(uiAsset('void://browser/serial.js'), undefined);
});

test('BUG-139 choosing a listed port answers once and admits only that device for that origin this run', () => {
  const t = setup(); const tab = page(t, 1);
  const answers = t.ask(tab, [CH340, OTHER]);
  assert.equal(t.shown.length, 1); const request = t.shown[0]!;
  assert.deepEqual(request.state(), { request: request.id, origin: ORIGIN, ports: [serialChoice(CH340), serialChoice(OTHER)] });
  assert.throws(() => request.choose('NOT-LISTED')); assert.ok(request.open); assert.deepEqual(answers, []);
  request.choose(CH340.portId); request.cancel(); assert.throws(() => request.choose(CH340.portId));
  assert.deepEqual(answers, [CH340.portId]); assert.deepEqual(t.settled, [request]);
  const device = { device_instance_id: CH340.deviceInstanceId, name: 'USB Serial' };
  assert.ok(t.chooser.allows(ORIGIN, device));
  assert.ok(t.chooser.allows(ORIGIN + '/', { device_instance_id: CH340.deviceInstanceId!.toLowerCase() }));
  assert.equal(t.chooser.allows('https://armel.github.io.attacker.test', device), false);
  assert.equal(t.chooser.allows('http://armel.github.io', device), false);
  assert.equal(t.chooser.allows(ORIGIN, { device_instance_id: 'USB\\VID_0403&PID_6001\\OTHER', name: 'FTDI' }), false);
  assert.equal(t.chooser.allows(ORIGIN, { name: 'USB Serial' }), false);
  assert.equal(t.chooser.granted, 1);
  t.session.emit('serial-port-revoked', {}, { port: CH340, frame: null, origin: ORIGIN });
  assert.equal(t.chooser.allows(ORIGIN, device), false); assert.equal(t.chooser.granted, 0);
  // Tabs left listening: none.
  for (const event of ['did-start-navigation', 'render-process-gone', 'destroyed']) assert.equal(tab.listenerCount(event), 0, event);
});

test('BUG-139 cancel, navigation, crash and closing the tab answer with no port and grant nothing', () => {
  for (const end of ['cancel', 'navigate', 'crash', 'close'] as const) {
    const t = setup(); const tab = page(t, 2);
    const answers = t.ask(tab);
    if (end === 'navigate') {
      tab.emit('did-start-navigation', { isMainFrame: false, isSameDocument: false });
      tab.emit('did-start-navigation', { isMainFrame: true, isSameDocument: true });
      assert.ok(t.shown[0]!.open, 'subframe and same-document navigation keep the chooser');
      tab.emit('did-start-navigation', { isMainFrame: true, isSameDocument: false });
    } else if (end === 'crash') tab.emit('render-process-gone', {}, { reason: 'crashed' });
    // Like the real shell: the closing tab leaves its window before its contents are destroyed.
    else if (end === 'close') { t.owned.delete(tab.id); tab.destroy(); }
    else t.shown[0]!.cancel();
    assert.deepEqual(answers, [''], end); assert.equal(t.shown[0]!.open, false); assert.deepEqual(t.settled, [t.shown[0]]);
    assert.equal(t.chooser.granted, 0);
    for (const event of ['did-start-navigation', 'render-process-gone', 'destroyed']) assert.equal(tab.listenerCount(event), 0, `${end}: ${event}`);
  }
});

test('BUG-139 requests without an eligible page, owner or free window are refused immediately', () => {
  const t = setup();
  const unknown = new FakeContents(3); t.owned.add(3); // no page origin: not tracked, embedded, opaque or insecure
  assert.deepEqual(t.ask(unknown), ['']);
  const unowned = new FakeContents(4); t.origins.set(4, ORIGIN);
  assert.deepEqual(t.ask(unowned), ['']);
  const tab = page(t, 5); const first = t.ask(tab); assert.deepEqual(t.ask(tab), [''], 'one chooser per tab');
  assert.deepEqual(first, []); t.shown[0]!.cancel();
  t.refuse(); assert.deepEqual(t.ask(page(t, 6)), [''], 'window refused (inactive tab, closing, busy)');
  const gone = page(t, 7); gone.destroyed = true; assert.deepEqual(t.ask(gone), ['']);
  assert.equal(t.chooser.granted, 0);
});

test('BUG-139 the open chooser follows plugged and unplugged ports within a bounded list', () => {
  const t = setup(); const tab = page(t, 8);
  t.ask(tab, []); const request = t.shown[0]!;
  assert.deepEqual(request.state().ports, []);
  t.session.emit('serial-port-added', {}, CH340, tab); assert.equal(t.changes(), 1);
  t.session.emit('serial-port-added', {}, CH340, tab); assert.equal(t.changes(), 1, 'duplicate add is ignored');
  t.session.emit('serial-port-added', {}, CH340, new FakeContents(99)); assert.equal(t.changes(), 1, 'other tabs do not change this list');
  assert.deepEqual(request.state().ports.map((p) => p.id), [CH340.portId]);
  t.session.emit('serial-port-removed', {}, CH340, tab); assert.deepEqual(request.state().ports, []);
  assert.throws(() => request.choose(CH340.portId), 'a removed port cannot be chosen');
  for (let i = 0; i < MAX_SERIAL_PORTS + 10; i++) t.session.emit('serial-port-added', {}, { portId: `P${i}`, portName: `COM${i}` }, tab);
  assert.equal(request.state().ports.length, MAX_SERIAL_PORTS);
});

test('BUG-139 Block all and private disposal forget chosen ports; grant storage is capped', () => {
  const t = setup(); const device = { device_instance_id: CH340.deviceInstanceId };
  t.ask(page(t, 9)); t.shown[0]!.choose(CH340.portId);
  assert.ok(t.chooser.allows(ORIGIN, device)); t.chooser.clear(); assert.equal(t.chooser.allows(ORIGIN, device), false);
  for (let i = 0; i < MAX_SERIAL_GRANT_ORIGINS + 5; i++) { const tab = page(t, 100 + i, `https://site${i}.example`); t.ask(tab); t.shown.at(-1)!.choose(CH340.portId); }
  assert.equal(t.chooser.granted, MAX_SERIAL_GRANT_ORIGINS);
  assert.equal(t.chooser.allows('https://site0.example', device), false, 'oldest origin dropped');
  assert.ok(t.chooser.allows(`https://site${MAX_SERIAL_GRANT_ORIGINS + 4}.example`, device));
  const tab = page(t, 500); const answers = t.ask(tab);
  t.chooser.dispose();
  assert.deepEqual(answers, [''], 'disposal cancels the pending chooser'); assert.equal(t.chooser.granted, 0);
  assert.deepEqual(t.ask(page(t, 501)), [''], 'disposed sessions refuse new requests');
  assert.equal(t.chooser.allows(`https://site${MAX_SERIAL_GRANT_ORIGINS + 4}.example`, device), false);
});

test('BUG-139 closing a window cancels its pending chooser', () => {
  const t = setup(); const answers = t.ask(page(t, 600));
  t.unregister();
  assert.deepEqual(answers, ['']);
});
