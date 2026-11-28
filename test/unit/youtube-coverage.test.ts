/**
 * Layer 1 YouTube regression check: deterministic, offline, in the default suite.
 * Bundled lists always run; the installed browser's downloaded lists run when present.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { FilterCache, type ListRecord } from '../../src/main/shield/filter-cache';
import { initializeShield } from '../../src/main/shield/startup';
import { HorizonShield } from '../../src/main/shield/shield';
import { isPlayerOrigin } from '../../src/main/shield/youtube-policy';
import { installPlayerPruning } from '../../src/main/shield/youtube-preload';
import { COSMETIC_CASES, KEPT_PLAYER_FIELDS, NETWORK_CASES, PRUNED_ENDPOINTS, PRUNED_PLAYER_FIELDS } from '../youtube-coverage/cases';
import { describeFailures, evaluateCoverage, ownerFilterCacheDir, type SetCoverage } from '../youtube-coverage/coverage';

const ROOT = path.join(__dirname, '..', '..', '..');
const FIXTURE = fs.readFileSync(path.join(ROOT, 'test', 'fixtures', 'youtube-player-response.json'), 'utf8');
const report: { bundled?: SetCoverage; cached?: SetCoverage | string } = {};

async function bundledRecords(): Promise<readonly ListRecord[]> {
  const startup = await initializeShield(ROOT, () => assert.fail('the bundled baseline must initialize'));
  assert.ok(startup);
  return startup.bundled;
}

function assertCovered(coverage: SetCoverage): void {
  assert.ok(coverage.modes.length === 2, `${coverage.label}: Balanced and Strict engines expected`);
  const lost = describeFailures(coverage);
  assert.deepEqual(lost, [], `YouTube coverage lost:\n${lost.join('\n')}`);
}

function writeReport(): void {
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results', 'youtube-coverage.json'), JSON.stringify({ checkedAt: new Date().toISOString(), ...report }, null, 2));
}

test('each YouTube case cites a rule that exists in the bundled list it names', async () => {
  const records = await bundledRecords();
  for (const item of [...NETWORK_CASES.filter((entry) => entry.expect === 'block'), ...COSMETIC_CASES]) {
    const record = records.find((entry) => entry.title === item.list);
    assert.ok(record, `${item.id}: unknown list ${String(item.list)}`);
    assert.ok(record.text.split(/\r?\n/).includes(item.rule!), `${item.id}: ${String(item.rule)} is not a line of bundled ${record.title}`);
  }
  assert.ok(NETWORK_CASES.some((entry) => entry.expect === 'allow' && entry.url.includes('googlevideo.com')));
});

test('bundled baseline: Balanced and Strict block YouTube ad endpoints, allow playback and hide ad slots', async () => {
  const coverage = evaluateCoverage('bundled', await bundledRecords());
  report.bundled = coverage; writeReport();
  assertCovered(coverage);
  // The cases cite EasyList-family rules. uBlock filters (BUG-143) blocks several of the same
  // endpoints with its own rules and wins the attribution in the full set, which must still
  // pass every case (above); exact attribution is checked on the EasyList family alone.
  const cited = evaluateCoverage('bundled EasyList family', (await bundledRecords()).filter((record) => record.name !== 'ublock-filters'));
  assertCovered(cited);
  assert.ok(coverage.youtubeScriptletRules > 0, 'uBlock filters carries YouTube scriptlet rules');
  assert.ok(isPlayerOrigin('https://www.youtube.com/watch?v=x'), 'list scriptlets are never sent to YouTube player pages (BUG-128)');
  const full = HorizonShield.fromLists((await bundledRecords()).filter((record) => !record.strictOnly).map((record) => ({ name: record.title, text: record.text })));
  for (const host of ['www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'tv.youtube.com', 'www.youtube-nocookie.com', 'www.youtubekids.com'])
    assert.deepEqual(full.scriptletsFor(`https://${host}/watch?v=x`), { calls: [], unsupported: 0 }, `no list scriptlets on ${host}`);
  assert.ok(full.scriptletsFor('https://www.pornhub.com/').calls.length > 0, 'uBlock filters scriptlets do reach other sites');
  for (const mode of cited.modes) {
    for (const outcome of mode.outcomes.filter((item) => item.kind === 'network' && item.expected === 'block')) {
      assert.equal(outcome.ruleChanged, false, `${mode.mode} ${outcome.id}: matched ${String(outcome.rule)}`);
      assert.equal(outcome.list, NETWORK_CASES.find((item) => item.id === outcome.id)?.list, outcome.id);
    }
    assert.equal(mode.droppedScripts, 0, 'the EasyList family produces no YouTube scriptlets');
  }
  assert.equal(cited.youtubeScriptletRules, 0);
});

test('current cached lists keep every YouTube case', async (t) => {
  const directory = ownerFilterCacheDir();
  const bundled = await bundledRecords();
  // Read-only: the same verification and fallback the browser uses at startup.
  const cached = new FilterCache(directory).load(bundled);
  if (!cached.records.some((record) => record.origin === 'downloaded')) {
    report.cached = `NOT RUN: no downloaded lists in ${directory}${cached.notice ? ` (${cached.notice})` : ''}`;
    writeReport();
    t.skip(report.cached);
    return;
  }
  if (cached.notice) t.diagnostic(`cache notice: ${cached.notice}`);
  const coverage = evaluateCoverage(`cached ${cached.updatedAt}`, cached.records);
  report.cached = coverage; writeReport();
  for (const list of coverage.lists) t.diagnostic(`${list.title} ${list.version} (${list.origin})`);
  for (const mode of coverage.modes) {
    for (const outcome of mode.outcomes.filter((item) => item.ruleChanged)) t.diagnostic(`${mode.mode} ${outcome.id}: now ${String(outcome.rule)} [${String(outcome.list)}]`);
    if (mode.droppedScripts > 0) t.diagnostic(`${mode.mode}: ${mode.droppedScripts} YouTube scriptlets produced and not run`);
  }
  assertCovered(coverage);
});

function page(enabled: boolean): vm.Context {
  const context = vm.createContext({ URL, fixtureText: FIXTURE });
  vm.runInContext(`window = globalThis; window.top = window; location = {origin:'https://www.youtube.com'};
    class Response { constructor(url, value) { this._url=url; this._value=value; } get url() {return this._url;}
      json() { return Promise.resolve(this._value); } }
    const toggle = (${installPlayerPruning.toString()})(${enabled}, location.origin);`, context);
  return context;
}

const withoutAds = (): Record<string, unknown> => {
  const value = JSON.parse(FIXTURE) as Record<string, unknown>;
  for (const field of PRUNED_PLAYER_FIELDS) delete value[field];
  return value;
};

test('sanitized player-response fixture: pruning strips ad fields and leaves video fields untouched', async () => {
  const original = JSON.parse(FIXTURE) as Record<string, unknown>;
  for (const field of [...PRUNED_PLAYER_FIELDS, ...KEPT_PLAYER_FIELDS]) assert.ok(Array.isArray(original[field]), `fixture carries ${field}`);
  const context = page(true);
  const parsed = vm.runInContext('JSON.parse(fixtureText)', context) as unknown;
  assert.deepEqual(JSON.parse(JSON.stringify(parsed)), withoutAds());
  const initial = vm.runInContext('window.ytInitialPlayerResponse = JSON.parse(JSON.stringify(JSON.parse(fixtureText))); window.ytInitialPlayerResponse', context) as unknown;
  assert.deepEqual(JSON.parse(JSON.stringify(initial)), withoutAds());
  for (const endpoint of PRUNED_ENDPOINTS) {
    // Object built outside JSON.parse, so only the Response.json path can prune it.
    const fetched = await (vm.runInContext(`new Response('https://www.youtube.com${endpoint}?prettyPrint=false',
      eval('(' + fixtureText + ')')).json()`, context) as Promise<unknown>);
    assert.deepEqual(JSON.parse(JSON.stringify(fetched)), withoutAds(), endpoint);
  }
  const wrapped = vm.runInContext("JSON.parse('{\"playerResponse\":' + fixtureText + '}').playerResponse", context) as unknown;
  assert.deepEqual(JSON.parse(JSON.stringify(wrapped)), withoutAds());
});

test('player-response fixture is left intact when pruning is off or the endpoint is not a player API', async () => {
  const off = page(false);
  assert.deepEqual(JSON.parse(JSON.stringify(vm.runInContext('JSON.parse(fixtureText)', off))), JSON.parse(FIXTURE));
  const on = page(true);
  const other = await (vm.runInContext("new Response('https://www.youtube.com/youtubei/v1/browse', eval('(' + fixtureText + ')')).json()", on) as Promise<unknown>);
  assert.deepEqual(JSON.parse(JSON.stringify(other)), JSON.parse(FIXTURE));
});
