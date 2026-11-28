/**
 * BUG-143: list scriptlet rules select VOID HORIZON's own fixed scriptlets. Main-side name mapping
 * and bounds, the real bundled EasyPrivacy through both engine paths, exceptions/scoping, and the
 * page runtime against stand-in globals (real DOM behaviour is the native `test:scriptlets`).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { SCRIPTLET_CHANNEL } from '../../src/main/shield/cosmetics';
import { parseOffThread } from '../../src/main/shield/parse-off-thread';
import { pageCalls, runScriptlets, SCRIPTLET_PRELOAD_CHANNEL, type PageScriptletCall } from '../../src/main/shield/scriptlet-preload';
import { canonicalScriptlet, MAX_SCRIPTLET_ARG_LENGTH, MAX_SCRIPTLET_CALLS, planScriptlets, scriptletsExcluded } from '../../src/main/shield/scriptlets';
import { HorizonShield } from '../../src/main/shield/shield';
import { bundledText } from '../fixtures/list-server';

const ROOT = path.join(__dirname, '..', '..', '..');

test('canonicalScriptlet maps uBlock Origin names and aliases, with or without .js, and nothing else', () => {
  assert.equal(canonicalScriptlet('set-constant.js'), 'set');
  assert.equal(canonicalScriptlet('set'), 'set');
  assert.equal(canonicalScriptlet('abort-current-inline-script'), 'acs');
  assert.equal(canonicalScriptlet(' nowoif '), 'nowoif');
  assert.equal(canonicalScriptlet('window.open-defuser.js'), 'nowoif');
  assert.equal(canonicalScriptlet('no-setInterval-if'), 'nosiif');
  for (const name of ['json-prune', 'trusted-set-constant', 'noeval', 'constructor', '__proto__', 'toString', 'hasOwnProperty', '']) {
    assert.equal(canonicalScriptlet(name), undefined, name);
  }
});

test('BUG-143: list scriptlets skip the whole YouTube family and nothing that only looks like it', () => {
  for (const host of ['youtube.com', 'www.youtube.com', 'music.youtube.com', 'TV.YouTube.com', 'www.youtube.com.', 'youtube-nocookie.com',
    'www.youtube-nocookie.com', 'youtubekids.com', 'www.youtubekids.com']) assert.equal(scriptletsExcluded(host), true, host);
  for (const host of ['ssyoutube.com', 'youtube.com.evil.example', 'notyoutube.com', 'youtubetomp3.cc', 'nsfwyoutube.com', 'example.com', ''])
    assert.equal(scriptletsExcluded(host), false, host);
});

test('planScriptlets keeps implemented names once, bounds arguments and counts the rest', () => {
  const plan = planScriptlets([
    { name: 'set', args: ['a.b', 'true'] },
    { name: 'set-constant.js', args: [' a.b ', 'true'] },
    { name: 'json-prune', args: ['x'] },
    { name: 'nowoif', args: ['x'.repeat(MAX_SCRIPTLET_ARG_LENGTH + 1)] },
    { name: 'nowoif', args: Array.from({ length: 11 }, () => 'a') },
  ]);
  assert.deepEqual(plan.calls, [{ name: 'set', args: ['a.b', 'true'] }]);
  assert.equal(plan.unsupported, 3);
  const many = planScriptlets(Array.from({ length: MAX_SCRIPTLET_CALLS + 3 }, (_, i) => ({ name: 'aopr', args: [`p${i}`] })));
  assert.equal(many.calls.length, MAX_SCRIPTLET_CALLS);
  assert.equal(many.unsupported, 3);
});

test('the bundled EasyPrivacy selects set and acs scriptlets on its listed sites, with arguments as written', () => {
  const shield = HorizonShield.fromLists([{ name: 'easyprivacy', text: bundledText(ROOT, 'easyprivacy') }]);
  const espn = shield.scriptletsFor('https://www.espn.com/nfl/');
  assert.deepEqual(espn.calls.filter((call) => call.name === 'set').map((call) => call.args).sort(), [
    ['Navigator.prototype.globalPrivacyControl', 'false'],
    ['navigator.globalPrivacyControl', 'false'],
  ]);
  const xda = shield.scriptletsFor('https://www.xda-developers.com/a/');
  assert.ok(xda.calls.some((call) => call.name === 'acs' && call.args[0] === 'document.createElement' && call.args[1] === 'admiral'),
    JSON.stringify(xda.calls));
  assert.deepEqual(shield.scriptletsFor('https://plain-site.example/').calls, []);
});

test('scriptlet rules are scoped and honour #@#+js exceptions', () => {
  const rules = ['ads.example##+js(nowoif)', 'ads.example##+js(aopr, popunder)', 'ads.example#@#+js(aopr, popunder)'].join('\n');
  const shield = HorizonShield.fromLists([{ name: 'fixture', text: rules }]);
  assert.deepEqual(shield.scriptletsFor('https://www.ads.example/watch').calls, [{ name: 'nowoif', args: [] }]);
  assert.deepEqual(shield.scriptletsFor('https://ads.example.attacker.test/').calls, []);
  const disabled = HorizonShield.fromLists([{ name: 'fixture', text: `${rules}\nads.example#@#+js()` }]);
  assert.deepEqual(disabled.scriptletsFor('https://ads.example/').calls, [], '#@#+js() turns every scriptlet off on that site');
  const unknown = HorizonShield.fromLists([{ name: 'fixture', text: 'ads.example##+js(json-prune, ads)' }]);
  assert.deepEqual(unknown.scriptletsFor('https://ads.example/'), { calls: [], unsupported: 1 });
});

test('the list-update worker engine selects the same scriptlets as the startup engine', async () => {
  const text = bundledText(ROOT, 'easyprivacy');
  const [parsed] = await parseOffThread([[text]]);
  assert.ok(parsed !== undefined);
  const url = 'https://www.xda-developers.com/';
  assert.deepEqual(HorizonShield.fromSerialized(parsed, ['easyprivacy']).scriptletsFor(url),
    HorizonShield.fromLists([{ name: 'easyprivacy', text }]).scriptletsFor(url));
});

test('the preload and the main process use the same channel; the built preload needs only electron', () => {
  assert.equal(SCRIPTLET_PRELOAD_CHANNEL, SCRIPTLET_CHANNEL);
  const built = fs.readFileSync(path.join(ROOT, 'out/src/main/shield/scriptlet-preload.js'), 'utf8');
  assert.deepEqual([...new Set([...built.matchAll(/\brequire\("([^"]+)"\)/g)].map((match) => match[1]))], ['electron']);
  assert.doesNotMatch(built, /\beval\(|new Function\(/);
});

test('pageCalls accepts only {name, args: string[]} items', () => {
  assert.deepEqual(pageCalls([{ name: 'set', args: ['a', 'true'] }, { name: 'set', args: [1] }, { name: 7, args: [] }, null]),
    [{ name: 'set', args: ['a', 'true'] }]);
  assert.deepEqual(pageCalls('x'), []);
});

/** A stand-in page global with the APIs the scriptlets wrap. */
function fakeGlobal(): Record<string, unknown> & { opened: unknown[]; timers: unknown[]; listeners: unknown[] } {
  const g = { opened: [] as unknown[], timers: [] as unknown[], listeners: [] as unknown[] } as Record<string, unknown> & { opened: unknown[]; timers: unknown[]; listeners: unknown[] };
  g['open'] = (url: unknown): unknown => { g.opened.push(url); return { window: true }; };
  g['setTimeout'] = (fn: unknown, ms: unknown): number => { g.timers.push([typeof fn === 'function' ? String(fn) : fn, ms]); return g.timers.length; };
  g['setInterval'] = g['setTimeout'];
  class FakeTarget { addEventListener(type: string, handler: unknown): void { g.listeners.push([type, String(handler)]); } }
  g['EventTarget'] = FakeTarget;
  return g;
}
const run = (calls: PageScriptletCall[], g: Record<string, unknown>): number => runScriptlets(calls, g);

test('nowoif refuses matching window.open calls only; no needle refuses all; ! negates', () => {
  const g = fakeGlobal();
  run([{ name: 'nowoif', args: ['/ads|pop/'] }], g);
  const open = g['open'] as (url: string) => unknown;
  assert.equal(open('https://pop.example/x'), null);
  assert.deepEqual(open('https://news.example/'), { window: true });
  assert.deepEqual(g.opened, ['https://news.example/']);
  const all = fakeGlobal(); run([{ name: 'nowoif', args: [] }], all);
  assert.equal((all['open'] as (u: string) => unknown)('https://anything.example/'), null);
  const neg = fakeGlobal(); run([{ name: 'nowoif', args: ['!same.example'] }], neg);
  assert.equal((neg['open'] as (u: string) => unknown)('https://other.example/'), null);
  assert.deepEqual((neg['open'] as (u: string) => unknown)('https://same.example/'), { window: true });
});

test('set fixes a value, including on a chain created later; unknown values are ignored', () => {
  const g = fakeGlobal();
  run([{ name: 'set', args: ['adsEnabled', 'false'] }, { name: 'set', args: ['cfg.player.preroll', '0'] },
    { name: 'set', args: ['blocker', 'noopFunc'] }, { name: 'set', args: ['bad', 'alert(1)'] }, { name: 'set', args: ['fn', 'true', 'asFunction'] }], g);
  g['adsEnabled'] = true;
  assert.equal(g['adsEnabled'], false);
  g['cfg'] = { player: { preroll: 30 } };
  assert.equal((g['cfg'] as { player: { preroll: number } }).player.preroll, 0, 'applies once the page builds the chain');
  assert.equal(typeof g['blocker'], 'function');
  assert.equal('bad' in g, false, 'a value outside the fixed table is never set');
  assert.equal((g['fn'] as () => boolean)(), true);
});

test('aopr throws on read, aopw on write; other properties are untouched', () => {
  const g = fakeGlobal();
  g['popunder'] = { go: true };
  run([{ name: 'aopr', args: ['popunder'] }, { name: 'aopw', args: ['adLoader'] }], g);
  assert.throws(() => g['popunder'], ReferenceError);
  assert.throws(() => { g['adLoader'] = 1; }, ReferenceError);
  assert.equal(g['adLoader'], undefined);
});

test('nostif/nosiif defuse matching timers by callback text and delay; others run as written', () => {
  const g = fakeGlobal();
  run([{ name: 'nostif', args: ['adblock', '>1000'] }], g);
  const st = g['setTimeout'] as (fn: unknown, ms: number) => number;
  st(() => 'detect adblock', 3000);
  st(() => 'detect adblock', 500);
  st(() => 'render', 3000);
  const recorded = g.timers as [string, number][];
  assert.doesNotMatch(recorded[0]![0], /detect adblock/, 'matching text and delay: a no-op runs instead');
  assert.equal(recorded[0]![1], 3000, 'the timer itself is still created, so clearTimeout keeps working');
  assert.match(recorded[1]![0], /detect adblock/, 'delay outside >1000 runs as written');
  assert.match(recorded[2]![0], /render/);
});

test('aeld skips matching listeners and keeps others', () => {
  const g = fakeGlobal();
  run([{ name: 'aeld', args: ['click', 'popMagic'] }], g);
  const Target = g['EventTarget'] as new () => { addEventListener(type: string, handler: unknown): void };
  const target = new Target();
  target.addEventListener('click', function popMagic(): void { /* ad */ });
  target.addEventListener('click', function realHandler(): void { /* page */ });
  target.addEventListener('scroll', function popMagic(): void { /* other type */ });
  assert.deepEqual((g.listeners as [string, string][]).map(([type, text]) => `${type}:${/popMagic/.test(text) ? 'ad' : 'page'}`),
    ['click:page', 'scroll:ad']);
});

test('one broken rule does not stop the others, unknown names are skipped, bad regexes never match', () => {
  const g = fakeGlobal();
  Object.defineProperty(g, 'locked', { value: 1, configurable: false });
  const installed = run([{ name: 'set', args: ['locked', 'true'] }, { name: 'nope', args: [] },
    { name: 'nowoif', args: ['/(unclosed/'] }, { name: 'set', args: ['ok', 'true'] }], g);
  assert.equal(installed, 3, 'unknown name skipped; the others install');
  assert.equal(g['locked'], 1, 'non-configurable properties are left alone');
  assert.deepEqual((g['open'] as (u: string) => unknown)('https://x.example/'), { window: true }, 'invalid regex matches nothing');
  assert.equal(g['ok'], true);
});

test('runScriptlets is self-contained: it works when recompiled from its own source in a fresh context', () => {
  const sandbox = vm.createContext({ g: fakeGlobal() });
  const installed = vm.runInContext(`(${runScriptlets.toString()})([{ name: 'nowoif', args: ['ads'] }, { name: 'set', args: ['x', 'true'] }], g)`, sandbox) as number;
  assert.equal(installed, 2);
  const g = (sandbox as { g: Record<string, unknown> }).g;
  assert.equal((g['open'] as (u: string) => unknown)('https://ads.example/'), null);
  assert.equal(g['x'], true);
});
