/** BUG-128 YT-2a: fixed developer-only arms narrow removal per field/surface and report only integers. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import vm from 'node:vm';
import { installPlayerPruning, WARNING_TEXT } from '../../src/main/shield/youtube-preload';
import { diagnosticPruningVariant, formatPlayability, formatPruningCounts, PLAYABILITY_STATUSES, PRUNING_VARIANTS, type PruningVariant } from '../../src/main/shield/youtube-policy';
import { REFUSAL_TEXT } from '../youtube/canary-verdict';

const ALL = ['adPlacements', 'playerAds', 'adSlots'];
const RESPONSE = "'https://www.youtube.com/youtubei/v1/player'";

function page(variant?: string): vm.Context {
  const context = vm.createContext({ URL });
  const args = variant === undefined ? 'true,location.origin' : `true,location.origin,${JSON.stringify(variant)}`;
  vm.runInContext(`window = globalThis; window.top = window; location = {origin:'https://www.youtube.com'};
    class Response { constructor(url, value) { this._url=url; this._value=value; } get url() {return this._url;}
      json() { return Promise.resolve(this._value); } }
    const toggle = (${installPlayerPruning.toString()})(${args});
    function player() {return {videoDetails:{videoId:'fixture0001',title:'Video'},playabilityStatus:{status:'OK'},
      adPlacements:[1],playerAds:[2],adSlots:[3],streamingData:{url:'legitimate'},captions:{track:'keep'}};}
    function kept(value) {return JSON.stringify(['adPlacements','playerAds','adSlots'].filter(k=>Object.hasOwn(value,k)));}`, context);
  return context;
}

/** Ad fields left in player data on each surface, plus the page's aggregate counts. */
async function surfaces(variant?: string): Promise<{ initial: string[]; parse: string[]; response: string[]; counts: number[] }> {
  const context = page(variant);
  const read = (code: string): string[] => JSON.parse(vm.runInContext(code, context) as string) as string[];
  const initial = read('window.ytInitialPlayerResponse=player(); kept(window.ytInitialPlayerResponse)');
  const parse = read('kept(JSON.parse(JSON.stringify(player())))');
  const response = JSON.parse(await (vm.runInContext(`new Response(${RESPONSE}, player()).json().then(kept)`, context) as Promise<string>)) as string[];
  return { initial, parse, response, counts: JSON.parse(vm.runInContext("JSON.stringify(toggle('counts'))", context) as string) as number[] };
}

test('the omitted arm is the shipped setting: adSlots only on every surface, the same as field-ad-slots', async () => {
  const left = ['adPlacements', 'playerAds'];
  const expected = { initial: left, parse: left, response: left, counts: [0, 0, 1, 0, 0, 1, 0, 0, 1] };
  assert.deepEqual(await surfaces(), expected);
  assert.deepEqual(await surfaces('field-ad-slots'), expected);
});

test('the full arm, source-only since BUG-128, removes every field on every surface', async () => {
  assert.deepEqual(await surfaces('full'), { initial: [], parse: [], response: [], counts: [1, 1, 1, 1, 1, 1, 1, 1, 1] });
});

test('a field arm removes only that field, on every surface', async () => {
  for (const [variant, index] of [['field-placements', 0], ['field-player-ads', 1], ['field-ad-slots', 2]] as const) {
    const left = ALL.filter((_, position) => position !== index);
    const result = await surfaces(variant);
    assert.deepEqual([result.initial, result.parse, result.response], [left, left, left], variant);
    assert.deepEqual(result.counts, Array.from({ length: 9 }, (_, slot) => slot % 3 === index ? 1 : 0), variant);
  }
});

test('a surface arm removes every field there and nothing elsewhere', async () => {
  for (const [variant, name, index] of [['surface-initial', 'initial', 0], ['surface-parse', 'parse', 1], ['surface-response', 'response', 2]] as const) {
    const result = await surfaces(variant);
    for (const surface of ['initial', 'parse', 'response'] as const) assert.deepEqual(result[surface], surface === name ? [] : ALL, `${variant} ${surface}`);
    assert.deepEqual(result.counts, Array.from({ length: 9 }, (_, slot) => Math.floor(slot / 3) === index ? 1 : 0), variant);
  }
});

test('every arm installs the same hooks; only removal differs', () => {
  for (const variant of PRUNING_VARIANTS) {
    const context = vm.createContext({ URL });
    const hooked = `window=globalThis;window.top=window;location={origin:'https://www.youtube.com'};
      class Response { get url() {return '';} json() {return Promise.resolve(null);} }
      const parse=JSON.parse,json=Response.prototype.json;
      (${installPlayerPruning.toString()})(false,location.origin,${JSON.stringify(variant)});
      [JSON.parse!==parse,Response.prototype.json!==json,Object.getOwnPropertyDescriptor(window,'ytInitialPlayerResponse').get!==undefined].join()`;
    assert.equal(vm.runInContext(hooked, context), 'true,true,true', variant);
  }
});

test('an unknown arm behaves as full; policy Off removes nothing on any arm and counts stay zero', async () => {
  assert.deepEqual((await surfaces('anything-else')).counts, [1, 1, 1, 1, 1, 1, 1, 1, 1]);
  for (const variant of PRUNING_VARIANTS) {
    const context = page(variant);
    vm.runInContext('toggle(false)', context);
    assert.equal(vm.runInContext('kept(JSON.parse(JSON.stringify(player())))', context), JSON.stringify(ALL), variant);
    assert.equal(vm.runInContext("JSON.stringify(toggle('counts'))", context), '[0,0,0,0,0,0,0,0,0]', variant);
  }
});

test('a repeated read of pruned data counts one removal, not one per hook', () => {
  const context = page('full');
  vm.runInContext('window.ytInitialPlayerResponse=player(); window.ytInitialPlayerResponse; window.ytInitialPlayerResponse', context);
  assert.equal(vm.runInContext("JSON.stringify(toggle('counts'))", context), '[1,1,1,0,0,0,0,0,0]');
});

test('only one exact flag on an unpackaged run selects an arm', () => {
  const exe = ['electron', '.'];
  for (const variant of PRUNING_VARIANTS) {
    assert.equal(diagnosticPruningVariant([...exe, `--bug128-variant=${variant}`], false), variant);
    assert.equal(diagnosticPruningVariant(['VOID HORIZON.exe', `--bug128-variant=${variant}`], true), undefined);
  }
  assert.equal(diagnosticPruningVariant(exe, false), undefined);
  for (const flag of ['--bug128-variant', '--bug128-variant=', '--bug128-variant=FULL', '--bug128-variant=full ', '--bug128-variant=x', '--bug128-variant=constructor']) {
    assert.equal(diagnosticPruningVariant([...exe, flag], false), undefined, flag);
  }
  assert.equal(diagnosticPruningVariant([...exe, '--bug128-variant=full', '--bug128-variant=surface-parse'], false), undefined);
});

/** A page with the source-only report on or off; `own` is what the fixture player answers. */
function reportingPage(reporting: boolean, enabled = true, variant = 'full', own = 'undefined'): vm.Context {
  const context = vm.createContext({ URL });
  vm.runInContext(`window = globalThis; window.top = window; location = {origin:'https://www.youtube.com'};
    class Response { constructor(url, value) { this._url=url; this._value=value; } get url() {return this._url;} json() { return Promise.resolve(this._value); } }
    let playerCalls = 0;
    document = {getElementById: () => ({getPlayerResponse: () => { playerCalls++; return ${own}; }})};
    const toggle = (${installPlayerPruning.toString()})(${String(enabled)},location.origin,${JSON.stringify(variant)},${String(reporting)});
    function player() {return {videoDetails:{videoId:'fixture0001'},playabilityStatus:{status:'OK'},adPlacements:[1],playerAds:[2],adSlots:[3]};}`, context);
  return context;
}
const report = (context: vm.Context): number[] => JSON.parse(vm.runInContext("JSON.stringify(toggle('playability'))", context) as string) as number[];
const REFUSED = "{playabilityStatus:{status:'ERROR',reason:'SECRET-REASON',errorScreen:{playerEnforcementRenderer:{}}}}";

test('without the report nothing is observed and the player is never read', () => {
  const context = reportingPage(false, true, 'full', REFUSED);
  vm.runInContext('JSON.parse(JSON.stringify(player()))', context);
  assert.equal(vm.runInContext("[typeof toggle('playability'), typeof toggle('player'), playerCalls].join()", context), 'undefined,undefined,0');
});

test('the report counts each object once, before removal, on every arm and with removal off', async () => {
  for (const variant of PRUNING_VARIANTS) {
    for (const enabled of [true, false]) {
      const context = reportingPage(true, enabled, variant);
      vm.runInContext('window.ytInitialPlayerResponse=player(); window.ytInitialPlayerResponse; JSON.parse(JSON.stringify(player()))', context);
      await (vm.runInContext(`new Response(${RESPONSE}, player()).json()`, context) as Promise<unknown>);
      const counts = report(context), label = `${variant} ${String(enabled)}`;
      assert.deepEqual([counts[0], counts[8], counts[16]], [1, 1, 1], label);
      assert.equal(counts.reduce((sum, value) => sum + value, 0), 3, label);
      assert.equal(vm.runInContext('Object.hasOwn(JSON.parse(JSON.stringify(player())),"adSlots")', context), !enabled || ['field-placements', 'field-player-ads', 'surface-initial', 'surface-response'].includes(variant), label);
    }
  }
});

test('a refusal with no videoDetails is seen, its enforcement key counted and its text not kept', () => {
  const context = reportingPage(true, true, 'field-ad-slots', REFUSED);
  vm.runInContext(`JSON.parse(JSON.stringify(${REFUSED}))`, context);
  const counts = report(context);
  assert.equal(counts[8 + 2], 1, 'parse ERROR');
  assert.equal(counts[24 + 1], 1, 'parse enforcement');
  assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(toggle('player'))", context) as string), [2, 1]);
  assert.equal(vm.runInContext('playerCalls', context), 1);
  assert.doesNotMatch(JSON.stringify(counts), /SECRET/);
});

test('accessors are not invoked and an unreadable player reports as such', () => {
  const context = reportingPage(true, true, 'full', "{get playabilityStatus() { throw new Error('page'); }}");
  vm.runInContext("JSON.parse('{\"playabilityStatus\":{\"status\":\"OK\"}}'); window.touched = 0; const hostile = {get playabilityStatus() { window.touched++; return {status:'OK'}; }}; window.ytInitialPlayerResponse = hostile;", context);
  assert.equal(vm.runInContext('window.touched', context), 0);
  assert.equal(report(context)[8], 1);
  assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(toggle('player'))", context) as string), [-1, 0]);
});

test('the hook and policy agree on status order, and the warning wording matches the canary', () => {
  PLAYABILITY_STATUSES.forEach((status, index) => {
    const context = reportingPage(true, true, 'full', `{playabilityStatus:{status:${JSON.stringify(status)}}}`);
    assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(toggle('player'))", context) as string), [index, 0], status);
  });
  const other = reportingPage(true, true, 'full', "{playabilityStatus:{status:'SOMETHING_NEW'}}");
  assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify(toggle('player'))", other) as string), [PLAYABILITY_STATUSES.length, 0]);
  assert.equal(WARNING_TEXT.source, REFUSAL_TEXT.source);
  assert.match("Ad blockers violate YouTube's Terms of Service", WARNING_TEXT);
});

test('the playability line holds fixed labels and integers; anything else is refused', () => {
  const at = new Date(2026, 10, 3, 7, 5, 9), counts = new Array<number>(27).fill(0);
  assert.equal(formatPlayability([...counts, -1, -1, 0], at),
    '[BUG-128 diagnostic] at=07:05:09 data: initial(none) parse(none) response(none) enforcement: initial=0 parse=0 response=0 warning=none player=not-read');
  const seen = [...counts]; seen[0] = 1; seen[8] = 2; seen[10] = 1; seen[15] = 4; seen[25] = 1;
  assert.equal(formatPlayability([...seen, 7, 2, 1], at),
    '[BUG-128 diagnostic] at=07:05:09 data: initial(OK=1) parse(OK=2 ERROR=1 OTHER=4) response(none) enforcement: initial=0 parse=1 response=0 warning=7s player=ERROR player-enforcement=yes');
  assert.match(formatPlayability([...counts, 3, -1, 0], at) ?? '', /warning=3s player=unreadable$/);
  for (const bad of [undefined, null, 'x', {}, [], [...counts, -1, -1], [...counts, -1, -1, 0, 0], ['https://www.youtube.com/watch?v=secret', ...counts.slice(1), -1, -1, 0],
    [-1, ...counts.slice(1), -1, -1, 0], [...counts, -2, -1, 0], [...counts, 1, 8, 0], [...counts, 1, -2, 0], [...counts, 1, 0, 2], [1.5, ...counts.slice(1), -1, -1, 0]]) {
    assert.equal(formatPlayability(bad, at), undefined, JSON.stringify(bad));
  }
});

test('the count line holds fixed labels and integers; anything else is refused', () => {
  const line = formatPruningCounts('surface-parse' satisfies PruningVariant, true, [0, 0, 0, 1, 2, 3, 0, 0, 0]);
  assert.equal(line, '[BUG-128 diagnostic] variant=surface-parse removal=on removed: initial(adPlacements=0 playerAds=0 adSlots=0) parse(adPlacements=1 playerAds=2 adSlots=3) response(adPlacements=0 playerAds=0 adSlots=0)');
  assert.match(formatPruningCounts('full', false, new Array<number>(9).fill(0)) ?? '', /removal=off/);
  for (const bad of [undefined, null, 'x', {}, [], new Array<number>(8).fill(0), new Array<number>(10).fill(0),
    [-1, 0, 0, 0, 0, 0, 0, 0, 0], [1.5, 0, 0, 0, 0, 0, 0, 0, 0], ['https://www.youtube.com/watch?v=secret', 0, 0, 0, 0, 0, 0, 0, 0], [Number.MAX_VALUE, 0, 0, 0, 0, 0, 0, 0, 0]]) {
    assert.equal(formatPruningCounts('full', true, bad), undefined, JSON.stringify(bad));
  }
});
