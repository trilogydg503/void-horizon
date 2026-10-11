import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { FilterSchedule, DAILY_CHECK_MS, STARTUP_GRACE_MS, RETRY_CHECK_MS } from '../../src/main/shield/filter-schedule';
import { ScheduleStore } from '../../src/main/shield/schedule-store';
import { PreferenceStore } from '../../src/main/preferences';
import { parseCommand, type ListUpdateState } from '../../src/shared/browser';
import { TestScheduleClock } from '../fixtures/schedule-clock';
const folder = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-schedule-unit-'));
class Updates {
  state: ListUpdateState = { available: true, status: 'idle', checkedAt: '', updatedAt: '', canRevert: false, detail: '' };
  readonly observers = new Set<(s: ListUpdateState) => void>();
  checks = 0;
  addObserver(fn: (s: ListUpdateState) => void): () => void { this.observers.add(fn); return () => { this.observers.delete(fn); }; }
  check(): Promise<ListUpdateState> { this.checks++; this.emit('checking', 'check'); return Promise.resolve(this.state); }
  emit(status: ListUpdateState['status'], operation: 'check' | 'rollback' = 'check'): void {
    this.state = { ...this.state, status, operation }; for (const fn of this.observers) fn(this.state);
  }
}
function setup(enabled = false, directory = folder()): { schedule: FilterSchedule; updates: Updates; clock: TestScheduleClock; store: ScheduleStore; directory: string } {
  const updates = new Updates(); const clock = new TestScheduleClock(); const store = ScheduleStore.open(directory);
  const schedule = new FilterSchedule(updates, store, enabled, () => undefined, clock);
  return { schedule, updates, clock, store, directory };
}
test('off is silent; enabling waits a minute; disabling and disposal cancel every pending timer/observer', () => {
  const { schedule, updates, clock, directory } = setup();
  clock.advance(10 * DAILY_CHECK_MS); assert.equal(updates.checks, 0); assert.deepEqual(fs.readdirSync(directory), []);
  schedule.setEnabled(true); assert.equal(clock.timers, 1); clock.advance(STARTUP_GRACE_MS - 1); assert.equal(updates.checks, 0);
  schedule.setEnabled(false); clock.advance(DAILY_CHECK_MS); assert.equal(updates.checks, 0);
  schedule.setEnabled(true); clock.advance(STARTUP_GRACE_MS); assert.equal(updates.checks, 1); assert.equal(clock.timers, 0);
  schedule.dispose(); updates.emit('current'); assert.equal(clock.timers, 0); assert.equal(updates.observers.size, 0);
});
test('success and unchanged manual checks postpone daily work; busy operations cannot overlap; rollback pauses without claiming check success', () => {
  const { schedule, updates, clock, store } = setup(true);
  clock.advance(STARTUP_GRACE_MS); updates.emit('updated'); const first = store.record.lastSuccess;
  assert.equal(store.record.nextAt, first + DAILY_CHECK_MS); clock.advance(DAILY_CHECK_MS - 1); assert.equal(updates.checks, 1);
  updates.emit('checking'); clock.advance(STARTUP_GRACE_MS); assert.equal(updates.checks, 1);
  updates.emit('current'); const last = store.record.lastSuccess; assert.ok(last > first);
  clock.advance(1000); updates.emit('reverted', 'rollback'); assert.equal(store.record.lastSuccess, last);
  const attempt = store.record.lastAttempt; updates.emit('checking', 'rollback'); updates.emit('failed', 'rollback');
  assert.equal(store.record.lastAttempt, attempt); assert.equal(store.record.failures, 0);
  clock.advance(DAILY_CHECK_MS - 1); assert.equal(updates.checks, 1); clock.advance(1); assert.equal(updates.checks, 2); schedule.dispose();
});
test('failed checks back off 1/2/4/8/16/24 hours and retain success/retry history across restart', () => {
  const s = setup(true); s.clock.advance(STARTUP_GRACE_MS); s.updates.emit('current'); const success = s.store.record.lastSuccess;
  for (const hours of [1, 2, 4, 8, 16, 24, 24]) {
    s.updates.emit('failed'); const before = s.updates.checks;
    assert.equal(s.store.record.lastSuccess, success); assert.equal(s.store.record.nextAt - s.clock.now(), hours * RETRY_CHECK_MS);
    s.clock.advance(hours * RETRY_CHECK_MS - 1); assert.equal(s.updates.checks, before); s.clock.advance(1); assert.equal(s.updates.checks, before + 1);
  }
  s.updates.emit('failed'); const record = s.store.record; s.schedule.dispose();
  const clock = new TestScheduleClock(); clock.time = s.clock.time; const updates = new Updates();
  const resumed = new FilterSchedule(updates, ScheduleStore.open(s.directory), true, () => undefined, clock);
  assert.equal(resumed.state.lastSuccessAt, new Date(success).toISOString());
  clock.advance(record.nextAt - clock.now() - 1); assert.equal(updates.checks, 0); clock.advance(1); assert.equal(updates.checks, 1); resumed.dispose();
});
test('suspend and long wake produce one delayed check; future timestamps and backward clocks do not create a retry storm', () => {
  const s = setup(true); s.schedule.suspend(); s.clock.advance(10 * DAILY_CHECK_MS); assert.equal(s.updates.checks, 0);
  s.schedule.resume(); s.clock.advance(STARTUP_GRACE_MS - 1); assert.equal(s.updates.checks, 0); s.clock.advance(1); assert.equal(s.updates.checks, 1);
  s.updates.emit('current'); s.clock.time -= 10 * DAILY_CHECK_MS; s.schedule.resume();
  assert.ok(Date.parse(s.schedule.state.nextCheckAt) <= s.clock.now() + DAILY_CHECK_MS);
  s.clock.advance(DAILY_CHECK_MS); assert.equal(s.updates.checks, 2); s.schedule.dispose();
});
test('corrupt/oversized/hostile schedule files are preserved; backup restores history; future schemas stay untouched and unavailable', () => {
  const directory = folder(); const store = ScheduleStore.open(directory);
  store.save({ lastAttempt: 1000, lastSuccess: 1000, nextAt: 2000, failures: 0, result: 'success' });
  store.save({ ...store.record, nextAt: 3000 }); fs.writeFileSync(path.join(directory, 'schedule.json'), '{broken');
  const restored = ScheduleStore.open(directory); assert.equal(restored.record.nextAt, 2000); assert.match(restored.notice, /backup/);
  assert.ok(fs.readdirSync(directory).some((x) => x.startsWith('schedule.unreadable-')));
  for (const data of ['x'.repeat(5000), JSON.stringify({ schema: 1, lastAttempt: -1, lastSuccess: 'fake', nextAt: 1, failures: 100, result: { toString: 'bad' } })]) {
    const d = folder(); fs.writeFileSync(path.join(d, 'schedule.json'), data); const s = ScheduleStore.open(d); assert.equal(s.record.result, 'none'); assert.match(s.notice, /invalid/);
  }
  const futureDir = folder(); const future = '{"schema":2,"unknown":true}'; fs.writeFileSync(path.join(futureDir, 'schedule.json'), future);
  const s = setup(true, futureDir); assert.equal(s.schedule.state.available, false); s.clock.advance(10 * DAILY_CHECK_MS); assert.equal(s.updates.checks, 0);
  assert.equal(fs.readFileSync(path.join(futureDir, 'schedule.json'), 'utf8'), future); s.schedule.dispose();
});
test('schedule write failure stays usable and honestly reports run-only history; unavailable Shield never schedules', () => {
  const directory = folder(); fs.mkdirSync(path.join(directory, 'schedule.json')); const s = setup(true, directory);
  assert.match(s.schedule.state.detail, /could not be saved/); s.clock.advance(STARTUP_GRACE_MS); assert.equal(s.updates.checks, 1); s.schedule.dispose();
  const updates = new Updates(); updates.state.available = false; const clock = new TestScheduleClock(); const blocked = new FilterSchedule(updates, ScheduleStore.open(folder()), true, () => undefined, clock);
  assert.equal(blocked.state.available, false); clock.advance(DAILY_CHECK_MS); assert.equal(updates.checks, 0);
  blocked.setEnabled(false); assert.equal(blocked.state.enabled, false); assert.throws(() => blocked.setEnabled(true)); blocked.dispose();
});
test('schema-2 choices migrate only on save with automatic checks off; invalid opt-ins reset safely; IPC refuses URLs/intervals/partitions', () => {
  const directory = folder(); const old = { schema: 2, searchProvider: 'bing', shieldMode: 'strict', siteExceptions: ['example.com'], askDownloadDestination: true };
  const file = path.join(directory, 'preferences.json'); fs.writeFileSync(file, JSON.stringify(old)); const bytes = fs.readFileSync(file);
  const store = PreferenceStore.open(directory); assert.equal(store.values.autoUpdateLists, false); assert.equal(store.values.askDownloadDestination, true); assert.deepEqual(fs.readFileSync(file), bytes);
  store.update({ autoUpdateLists: true }); assert.deepEqual(fs.readFileSync(path.join(directory, 'preferences.backup.json')), bytes); assert.equal(PreferenceStore.open(directory).values.autoUpdateLists, true);
  fs.writeFileSync(file, JSON.stringify({ ...old, schema: 3, autoUpdateLists: 'yes' })); const repaired = PreferenceStore.open(directory);
  assert.equal(repaired.values.autoUpdateLists, false); assert.match(repaired.notice, /reset to off/);
  assert.deepEqual(parseCommand({ action: 'shield-auto-update', enabled: true }), { action: 'shield-auto-update', enabled: true });
  for (const extra of [{ url: 'https://evil.example' }, { interval: 1 }, { partition: 'private' }]) assert.throws(() => parseCommand({ action: 'shield-auto-update', enabled: true, ...extra }));
  assert.throws(() => parseCommand({ action: 'shield-auto-update', enabled: 'true' }));
});
