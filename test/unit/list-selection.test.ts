/** Phase 3l: per-list choices — selection rules, updater rebuilds, startup, schedule, preferences and IPC. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { PreferenceStore } from '../../src/main/preferences';
import { FilterCache } from '../../src/main/shield/filter-cache';
import { DAILY_CHECK_MS, FilterSchedule, STARTUP_GRACE_MS } from '../../src/main/shield/filter-schedule';
import { type EngineSet, FilterUpdater } from '../../src/main/shield/filter-updates';
import { selectLists } from '../../src/main/shield/list-selection';
import { ScheduleStore } from '../../src/main/shield/schedule-store';
import { initializeShield, type ShieldStartup } from '../../src/main/shield/startup';
import { parseCommand, type ListUpdateState } from '../../src/shared/browser';
import { bundledText, ListServer, newerList, nodeTransport } from '../fixtures/list-server';
import { TestScheduleClock } from '../fixtures/schedule-clock';

const ROOT = path.join(__dirname, '..', '..', '..');
const AD = 'https://securepubads.g.doubleclick.net/tag/js/gpt.js';
const TRACKER = 'https://www.google-analytics.com/analytics.js';
const FIRST_PARTY = 'https://news.example/static/app.js';
const server = new ListServer();
before(async () => { await server.start(); });
after(async () => { await server.stop(); });
const folder = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-list-choice-'));
const frame = { origin: 'https://news.example', parent: null };
const script = (url: string): Electron.OnBeforeRequestListenerDetails =>
  ({ id: 1, url, method: 'GET', resourceType: 'script', referrer: '', timestamp: 0, uploadData: [], webContentsId: 2, frame } as unknown as Electron.OnBeforeRequestListenerDetails);
const decide = (set: { shield: { decide: (d: Electron.OnBeforeRequestListenerDetails) => { action: string } } }, url: string): string => set.shield.decide(script(url)).action;

async function startup(disabled: readonly string[] = []): Promise<ShieldStartup> {
  const result = await initializeShield(ROOT, () => assert.fail('bundled lists must load'), { cacheDir: path.join(folder(), 'filters'), disabled });
  assert.ok(result); return result;
}
async function setup(disabled: readonly string[] = []): Promise<{ updater: FilterUpdater; applied: EngineSet[]; saved: (readonly string[])[] }> {
  const start = await startup(disabled);
  const applied: EngineSet[] = []; const saved: (readonly string[])[] = [];
  const updater = new FilterUpdater({ cache: new FilterCache(path.join(folder(), 'filters')), transport: nodeTransport(server), records: start.records, bundled: start.bundled,
    updatedAt: start.updatedAt, available: true, apply: (set) => applied.push(set), onChange: () => undefined, limits: { backoffMs: 0, timeoutMs: 5000 },
    disabled: start.disabled, saveSelection: (names) => saved.push(names) });
  return { updater, applied, saved };
}

test('selection keeps catalog order, ignores unknown names and never turns off every ads/tracker list', async () => {
  const { records } = await startup();
  assert.deepEqual(selectLists(records, ['easyprivacy', 'future-list']).disabled, ['easyprivacy']);
  assert.deepEqual(selectLists(records, ['easyprivacy']).enabled.map((r) => r.name), ['easylist', 'fanboy-annoyance', 'ublock-filters']);
  const all = selectLists(records, ['easylist', 'easyprivacy', 'fanboy-annoyance', 'ublock-filters']);
  assert.deepEqual(all.enabled.map((r) => r.name), ['easylist', 'easyprivacy', 'ublock-filters']); assert.deepEqual(all.disabled, ['fanboy-annoyance']);
  assert.match(all.notice, /would turn off every ads and tracker list/);
  assert.equal(all.strictError, "Fanboy's Annoyance List is turned off in Filter lists");
  assert.equal(selectLists(records).notice, ''); assert.equal(selectLists(records).strictError, '');
  assert.deepEqual(records.map((r) => [r.name, r.license !== '', r.attribution]), [
    ...['easylist', 'easyprivacy', 'fanboy-annoyance'].map((name) => [name, true, 'The EasyList authors (https://easylist.to/)']),
    ['ublock-filters', true, 'The uBlock Origin uAssets contributors (https://github.com/uBlockOrigin/uAssets)']]);
  assert.equal(records.find((r) => r.name === 'ublock-filters')?.license, 'GPL-3.0');
});

test('startup parses only lists that are on, before any request; a choice is not reported as a Strict failure', async () => {
  const off = await startup(['easyprivacy']);
  assert.equal(decide(off, TRACKER), 'allow'); assert.equal(decide(off, AD), 'block'); assert.equal(decide(off, FIRST_PARTY), 'allow');
  assert.deepEqual(off.status.lists.map((l) => l.title), ['EasyList', 'uBlock filters']); assert.deepEqual(off.disabled, ['easyprivacy']);
  assert.equal(off.records.length, 4, 'every approved list stays listed');
  assert.ok(off.strict); assert.equal(decide(off.strict, TRACKER), 'allow');
  const noStrict = await startup(['fanboy-annoyance']);
  assert.equal(noStrict.strict, undefined); assert.equal(noStrict.strictError, '');
  assert.equal(noStrict.status.strictError, "Fanboy's Annoyance List is turned off in Filter lists");
  const guarded = await startup(['easylist', 'easyprivacy', 'ublock-filters']);
  assert.equal(decide(guarded, AD), 'block'); assert.equal(decide(guarded, TRACKER), 'block'); assert.match(guarded.selectionNotice, /stay on/);
});

test('turning a list off/on rebuilds off-thread, applies by reference, then saves the choice', async () => {
  const { updater, applied, saved } = await setup();
  const states: ListUpdateState[] = []; updater.addObserver((s) => states.push(s));
  const state = await updater.setListEnabled('easyprivacy', false);
  assert.equal(state.status, 'applied', state.detail); assert.equal(state.operation, 'select');
  assert.match(state.detail, /^EasyPrivacy is off\. New requests use the change now; pages already open are not reloaded\.$/);
  assert.deepEqual(states.map((s) => s.status), ['checking', 'applied']);
  assert.equal(decide(applied[0]!.balanced, TRACKER), 'allow'); assert.equal(decide(applied[0]!.balanced, AD), 'block');
  assert.equal(decide(applied[0]!.strict!, TRACKER), 'allow');
  assert.deepEqual(applied[0]!.balanced.status.lists.map((l) => l.title), ['EasyList', 'uBlock filters']);
  assert.deepEqual(saved, [['easyprivacy']]);
  assert.deepEqual(updater.catalog.map((l) => `${l.name}:${l.enabled}:${l.origin}`),
    ['easylist:true:bundled', 'easyprivacy:false:bundled', 'fanboy-annoyance:true:bundled', 'ublock-filters:true:bundled']);
  assert.equal(updater.catalog[0]!.source, 'https://easylist.to/easylist/easylist.txt');
  assert.equal(updater.catalog[3]!.source, 'https://ublockorigin.github.io/uAssets/filters/filters.min.txt');
  assert.equal((await updater.setListEnabled('easyprivacy', false)).status, 'applied', 'an unchanged choice is a no-op');
  assert.equal(applied.length, 1);
  await updater.setListEnabled('easyprivacy', true);
  assert.equal(decide(applied[1]!.balanced, TRACKER), 'block'); assert.deepEqual(saved.at(-1), []);
});

test('refusals throw before anything changes: last ads/tracker list, unknown list, busy updater', async () => {
  const { updater, applied, saved } = await setup(['easyprivacy', 'ublock-filters']);
  assert.throws(() => updater.setListEnabled('easylist', false), /At least one ads or tracker list must stay on/);
  assert.throws(() => updater.setListEnabled('future-list', false), /Unknown filter list/);
  server.routes.clear(); server.serveBundled(ROOT);
  const checking = updater.check();
  assert.throws(() => updater.setListEnabled('easyprivacy', true), /in progress/);
  await checking;
  assert.equal(applied.length, 0); assert.deepEqual(saved, []);
  assert.equal(updater.catalog.find((l) => l.name === 'easyprivacy')!.enabled, false);
});

test('Strict is unavailable while its list is off and returns when it is back on', async () => {
  const { updater, applied } = await setup();
  await updater.setListEnabled('fanboy-annoyance', false);
  assert.equal(applied[0]!.strict, undefined);
  assert.equal(applied[0]!.balanced.status.strictError, "Fanboy's Annoyance List is turned off in Filter lists");
  await updater.setListEnabled('fanboy-annoyance', true);
  assert.ok(applied[1]!.strict); assert.equal(applied[1]!.balanced.status.strictError, '');
});

test('checks never download a list that is off; a newer list that stops blocking its probe is refused', async () => {
  server.routes.clear(); server.serveBundled(ROOT); server.requests.length = 0;
  const { updater } = await setup(['easyprivacy']);
  const state = await updater.check();
  assert.equal(state.status, 'current'); assert.doesNotMatch(state.detail, /EasyPrivacy/);
  assert.equal(server.requests.includes('/easylist/easyprivacy.txt'), false);
  assert.ok(server.requests.includes('/easylist/easylist.txt'));
  server.serve('/easylist/easyprivacy.txt', newerList(bundledText(ROOT, 'easyprivacy'), '209912312359', ['@@||google-analytics.com^']));
  const { updater: all, applied } = await setup();
  const refused = await all.check();
  assert.equal(refused.status, 'failed'); assert.match(refused.detail, /no longer blocks a known tracking script/); assert.equal(applied.length, 0);
});

test('a list choice is not a scheduled-check result: no history, success or backoff', () => {
  const observers = new Set<(s: ListUpdateState) => void>();
  let state: ListUpdateState = { available: true, status: 'idle', checkedAt: '', updatedAt: '', canRevert: false, detail: '' };
  let checks = 0;
  const updates = { get state() { return state; }, check: () => { checks += 1; return Promise.resolve(state); },
    addObserver: (fn: (s: ListUpdateState) => void) => { observers.add(fn); return () => { observers.delete(fn); }; } };
  const emit = (status: ListUpdateState['status'], operation: ListUpdateState['operation']): void => { state = { ...state, status, operation }; for (const fn of observers) fn(state); };
  const clock = new TestScheduleClock(); const store = ScheduleStore.open(folder());
  const schedule = new FilterSchedule(updates, store, true, () => undefined, clock);
  const before = store.record;
  emit('checking', 'select'); emit('failed', 'select'); emit('checking', 'select'); emit('applied', 'select');
  assert.deepEqual({ ...store.record }, before);
  clock.advance(STARTUP_GRACE_MS); assert.equal(checks, 1, 'the daily check still runs on time');
  emit('current', 'check'); assert.equal(store.record.nextAt, clock.now() + DAILY_CHECK_MS); schedule.dispose();
});

test('preferences schema 4 saves list choices; older files keep every list on and are not rewritten; hostile entries drop', () => {
  const directory = folder(); const file = path.join(directory, 'preferences.json');
  const v3 = { schema: 3, searchProvider: 'bing', shieldMode: 'strict', siteExceptions: [], askDownloadDestination: false, autoUpdateLists: true };
  fs.writeFileSync(file, JSON.stringify(v3)); const bytes = fs.readFileSync(file);
  const store = PreferenceStore.open(directory);
  assert.deepEqual(store.values.disabledLists, []); assert.equal(store.notice, ''); assert.deepEqual(fs.readFileSync(file), bytes);
  assert.equal(store.update({ disabledLists: ['fanboy-annoyance', 'easyprivacy', 'easyprivacy'] }), true);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { ...v3, schema: 8, disabledLists: ['easyprivacy', 'fanboy-annoyance'], blockThirdPartyCookies: false, downloadFolder: null, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });
  assert.deepEqual(fs.readFileSync(path.join(directory, 'preferences.backup.json')), bytes);
  assert.deepEqual(PreferenceStore.open(directory).values.disabledLists, ['easyprivacy', 'fanboy-annoyance']);
  for (const bad of [['../evil'], ['Easy List'], ['a'.repeat(65)], Array.from({ length: 9 }, (_, i) => `list-${i}`)]) assert.throws(() => store.update({ disabledLists: bad }));
  fs.writeFileSync(file, JSON.stringify({ ...v3, schema: 4, disabledLists: ['easyprivacy', '<img>', 7, 'easyprivacy'] }));
  const repaired = PreferenceStore.open(directory);
  assert.deepEqual(repaired.values.disabledLists, ['easyprivacy']); assert.match(repaired.notice, /3 invalid or duplicate filter list choice\(s\) dropped/);
  fs.writeFileSync(file, JSON.stringify({ ...v3, schema: 4, disabledLists: 'easyprivacy' }));
  assert.match(PreferenceStore.open(directory).notice, /filter list choices reset to all on/);
});

test('IPC accepts only an exact list name and boolean', () => {
  assert.deepEqual(parseCommand({ action: 'shield-list-enabled', name: 'easyprivacy', enabled: false }), { action: 'shield-list-enabled', name: 'easyprivacy', enabled: false });
  for (const payload of [{ name: '../x', enabled: false }, { name: 'easyprivacy', enabled: 'no' }, { name: 'easyprivacy' },
    { name: 'easyprivacy', enabled: true, url: 'https://evil.example/list.txt' }, { name: 'EasyPrivacy', enabled: true }, { name: 7, enabled: true }])
    assert.throws(() => parseCommand({ action: 'shield-list-enabled', ...payload }));
});
