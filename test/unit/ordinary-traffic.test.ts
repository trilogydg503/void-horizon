/**
 * Overblocking guard: a list set that blocks everyday addresses is refused at update and at startup,
 * while the real lists and single narrow rules pass.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { FilterCache, type ListRecord, MANIFEST, manifestFor, PREVIOUS_MANIFEST } from '../../src/main/shield/filter-cache';
import { FilterUpdater } from '../../src/main/shield/filter-updates';
import { blockedOrdinaryAddresses, ORDINARY_ADDRESSES, overblockingProblem } from '../../src/main/shield/ordinary-traffic';
import { HorizonShield } from '../../src/main/shield/shield';
import { initializeShield } from '../../src/main/shield/startup';
import { bundledText, ListServer, newerList, nodeTransport } from '../fixtures/list-server';

const ROOT = path.join(__dirname, '..', '..', '..');
const LISTS = ['easylist', 'easyprivacy', 'ublock-filters', 'fanboy-annoyance'];
/** A valid regex rule with one alternative far too short: the effect BUG-160 had. */
const runaway = (piece: string): string => `/^https:qqq|${piece}|^qqqq/`;
const server = new ListServer();
before(async () => { await server.start(); });
after(async () => { await server.stop(); });

const engine = (...rules: string[]): HorizonShield => HorizonShield.fromLists([{ name: 'test', text: ['[Adblock Plus 2.0]', ...rules].join('\n') }]);
const script = (url: string): Electron.OnBeforeRequestListenerDetails =>
  ({ id: 1, url, method: 'GET', resourceType: 'script', referrer: '', webContentsId: 2, frame: { origin: 'https://news.example', parent: null } } as unknown as Electron.OnBeforeRequestListenerDetails);
const blocked = (shield: HorizonShield | undefined, url: string): boolean => shield?.decide(script(url)).action === 'block';

test('the bundled lists block none of the sample addresses, in Balanced or Strict', () => {
  for (const names of [LISTS.slice(0, 3), LISTS]) {
    const shield = HorizonShield.fromLists(names.map((name) => ({ name, text: bundledText(ROOT, name) })));
    assert.deepEqual(blockedOrdinaryAddresses(shield), []);
    assert.equal(overblockingProblem(shield), undefined);
  }
});

test('a rule that runs away on a common short piece of text is caught', () => {
  assert.equal(new Set(ORDINARY_ADDRESSES).size, ORDINARY_ADDRESSES.length);
  const pieces = ('ar at au be br ca cc ch cl cn co com cz de dk es eu fi fr gr hu id in io it jp kr me mx my nl no nz org pl pt ro ru se to tv uk us '
    + 'js css json html www cdn static api example').split(' ');
  for (const piece of pieces) assert.match(overblockingProblem(engine(runaway(piece))) ?? 'missed', /^blocks ordinary web addresses: \d+ of \d+ samples, such as https:/, piece);
  for (const rule of ['|https://', '*$script', '*$image,third-party', '||example^', '||com^', '/^https/']) assert.ok(overblockingProblem(engine(rule)), rule);
});

test('one or two blocked samples are a rule, not a runaway list', () => {
  assert.equal(overblockingProblem(engine('||www.museum.example^', '||fonts.gstatic.com^$font')), undefined);
  assert.equal(overblockingProblem(engine('||ads.example^', '/banner/*$image', '||tracker.example^$third-party')), undefined);
});

/** A profile cache whose `sets` were saved one after another; the last one is current. */
function cacheWith(records: readonly ListRecord[], sets: readonly (readonly [string, string[]])[]): string {
  const directory = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-ordinary-')), 'filters');
  const cache = new FilterCache(directory);
  let current = manifestFor(records, '');
  for (const [version, rules] of sets) {
    const text = newerList(bundledText(ROOT, 'easylist'), version, rules);
    const next = manifestFor(records.map((record) => record.name === 'easylist'
      ? { ...record, version, text, origin: 'downloaded' as const, sha256: cache.storeList(Buffer.from(text)) } : record), `2099-01-01T00:00:00.${version.slice(-3)}Z`);
    cache.commit(next, current); current = next;
  }
  return directory;
}

test('an update that would block ordinary addresses is refused and writes nothing', async () => {
  server.routes.clear(); server.serveBundled(ROOT);
  server.serve('/easylist/easylist.txt', newerList(bundledText(ROOT, 'easylist'), '209912312359', [runaway('de')]));
  const cacheDir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-ordinary-')), 'filters');
  const startup = await initializeShield(ROOT, () => assert.fail('bundled lists must load'), { cacheDir });
  assert.ok(startup);
  let applied = 0;
  const updater = new FilterUpdater({ cache: new FilterCache(cacheDir), transport: nodeTransport(server), records: startup.records, bundled: startup.bundled,
    updatedAt: '', available: true, apply: () => { applied += 1; }, onChange: () => undefined, limits: { backoffMs: 0, timeoutMs: 5000 } });
  const state = await updater.check();
  assert.equal(state.status, 'failed');
  assert.match(state.detail, /compatibility check \(Balanced engine blocks ordinary web addresses: \d+ of \d+ samples, such as https:.*\)\. The current lists stay active\.$/);
  assert.equal(applied, 0);
  assert.equal(fs.existsSync(path.join(cacheDir, MANIFEST)), false);
});

test('saved lists that block ordinary addresses are not used at startup: previous lists, then bundled', async () => {
  const bundled = (await initializeShield(ROOT, () => assert.fail('must load')))?.bundled;
  assert.ok(bundled);
  const start = (cacheDir: string) => initializeShield(ROOT, () => assert.fail('must stay protected'), { cacheDir });
  const good: [string, string[]] = ['209912310001', ['||good-marker.example^']];
  const bad: [string, string[]] = ['209912310002', [runaway('de')]];

  const previous = await start(cacheWith(bundled, [good, bad]));
  assert.match(previous?.cacheNotice ?? '', /^Downloaded lists are not in use \(Balanced engine blocks ordinary web addresses: .*\)\. The previous downloaded lists are in use\.$/);
  assert.equal(previous?.updatedAt, '2099-01-01T00:00:00.001Z');
  assert.equal(blocked(previous?.shield, 'https://good-marker.example/a.js'), true);
  assert.equal(blocked(previous?.shield, 'https://claude.ai/index.js'), false);

  for (const sets of [[bad], [bad, ['209912310003', [runaway('com')]] as [string, string[]]]]) {
    const cacheDir = cacheWith(bundled, sets);
    const fallback = await start(cacheDir);
    assert.match(fallback?.cacheNotice ?? '', /\. The bundled lists are in use\.$/);
    assert.deepEqual(fallback?.status.lists.map((list) => list.origin), ['bundled', 'bundled', 'bundled']);
    assert.equal(blocked(fallback?.shield, 'https://claude.ai/index.js'), false);
    assert.equal(blocked(fallback?.shield, 'https://securepubads.g.doubleclick.net/tag/js/gpt.js'), true);
    assert.equal(fs.existsSync(path.join(cacheDir, PREVIOUS_MANIFEST)), true, 'startup changes no saved file');
  }

  const fine = await start(cacheWith(bundled, [good]));
  assert.equal(fine?.cacheNotice, '');
  assert.equal(blocked(fine?.shield, 'https://good-marker.example/a.js'), true);
  // A bad list the owner turned off is never parsed, so the rest of the set is used as saved.
  const off = await initializeShield(ROOT, () => assert.fail('must load'), { cacheDir: cacheWith(bundled, [bad]), disabled: ['easylist'] });
  assert.equal(off?.cacheNotice, '');
});
