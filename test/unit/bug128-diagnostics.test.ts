/**
 * BUG-128 diagnostics (offline, deterministic): the canary variants really separate EasyList
 * network rules, EasyList cosmetics and player pruning, and a YouTube ad-blocker refusal is a
 * canary failure. Uses the bundled lists only.
 */
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import type { ListRecord } from '../../src/main/shield/filter-cache';
import { initializeShield } from '../../src/main/shield/startup';
import { diagnosticPruningOverride, playerPruningEnabled } from '../../src/main/shield/youtube-policy';
import { COSMETIC_CASES, NETWORK_CASES } from '../youtube-coverage/cases';
import { evaluateCoverage, type CaseOutcome } from '../youtube-coverage/coverage';
import { BUG128_VARIANTS, bug128Variant, easyListPart, isCosmeticRule, variantRecords } from '../youtube/bug128-variants';
import { summarize } from '../youtube/bug128-summary';
import { observe, type Sample, videoVerdict } from '../youtube/canary-verdict';

const ROOT = path.join(__dirname, '..', '..', '..');

async function bundledRecords(): Promise<readonly ListRecord[]> {
  const startup = await initializeShield(ROOT, () => assert.fail('the bundled baseline must initialize'));
  assert.ok(startup);
  return startup.bundled;
}

/**
 * Balanced outcomes for one variant, keyed by case id. uBlock filters (BUG-143) is left out: it
 * blocks several of the same endpoints with its own rules, which would hide what the EasyList
 * part of each variant does. Real canary runs keep it, like production.
 */
async function balanced(variantId: string): Promise<Map<string, CaseOutcome>> {
  const variant = bug128Variant(variantId);
  assert.ok(variant);
  const easyListFamily = (await bundledRecords()).filter((record) => record.name !== 'ublock-filters');
  const coverage = evaluateCoverage(`variant ${variantId}`, variantRecords(easyListFamily, variant));
  return new Map(coverage.modes[0]!.outcomes.map((outcome) => [outcome.id, outcome]));
}

const easyListNetwork = NETWORK_CASES.filter((item) => item.expect === 'block' && item.list === 'EasyList');
const easyPrivacyNetwork = NETWORK_CASES.filter((item) => item.expect === 'block' && item.list === 'EasyPrivacy');
const fromEasyList = (outcome: CaseOutcome | undefined): boolean => outcome?.actual === 'block' && (outcome.list ?? '').startsWith('EasyList');

test('BUG-128: cosmetic rule syntax is told apart from network rules', () => {
  for (const line of ['youtube.com##yt-overlay-product-sticker', '###ad-banner', 'example.com#@#.ad', 'example.com#?#div:has(.ad)',
    'example.com#$#body { color: red }', 'example.com#%#//scriptlet', ' ##.ad ']) assert.equal(isCosmeticRule(line), true, line);
  for (const line of ['||youtube.com/pagead/', '@@||www.youtube.com^$generichide', '/ad_banner#', '||example.com/#ad$image',
    '|https://ads.example/', '$domain=example.com', '! comment ##x', '[Adblock Plus 2.0]', '']) assert.equal(isCosmeticRule(line), false, line);
  const text = '[Adblock Plus 2.0]\n! Title: EasyList\n||ads.example^\nexample.com##.ad\n@@||ok.example^$generichide\n';
  assert.equal(easyListPart(text, 'network'), '[Adblock Plus 2.0]\n! Title: EasyList\n||ads.example^\n@@||ok.example^$generichide\n');
  assert.equal(easyListPart(text, 'cosmetic'), '[Adblock Plus 2.0]\n! Title: EasyList\nexample.com##.ad\n');
});

test('BUG-128: variants A–F are distinct and never drop EasyPrivacy', async () => {
  assert.deepEqual(BUG128_VARIANTS.map((item) => item.id), ['A', 'B', 'C', 'D', 'E', 'F']);
  assert.equal(new Set(BUG128_VARIANTS.map((item) => `${item.easylist}/${String(item.pruning)}`)).size, BUG128_VARIANTS.length);
  assert.equal(bug128Variant('Z'), undefined);
  const records = await bundledRecords();
  for (const variant of BUG128_VARIANTS) {
    const result = variantRecords(records, variant);
    for (const record of records.filter((item) => item.name !== 'easylist')) assert.ok(result.includes(record), `${variant.id} kept ${record.name}`);
    assert.equal(result.some((item) => item.name === 'easylist'), variant.easylist !== 'off');
  }
  assert.throws(() => variantRecords(records.filter((item) => item.name !== 'easyprivacy'), BUG128_VARIANTS[0]!), /EasyPrivacy/);
});

test('BUG-128: each variant switches exactly the EasyList part it names', async () => {
  const [full, network, cosmetic, off] = await Promise.all(['A', 'C', 'D', 'E'].map((id) => balanced(id)));
  assert.ok(easyListNetwork.length > 0 && easyPrivacyNetwork.length > 0);
  for (const item of easyListNetwork) {
    assert.equal(fromEasyList(full!.get(item.id)), true, `A blocks ${item.id} with EasyList`);
    assert.equal(fromEasyList(network!.get(item.id)), true, `C blocks ${item.id} with EasyList network rules`);
    assert.equal(fromEasyList(cosmetic!.get(item.id)), false, `D has no EasyList network rule for ${item.id}`);
    assert.equal(fromEasyList(off!.get(item.id)), false, `E has no EasyList network rule for ${item.id}`);
  }
  for (const item of easyPrivacyNetwork) {
    for (const outcomes of [full, network, cosmetic, off]) assert.equal(outcomes!.get(item.id)?.actual, 'block', `EasyPrivacy still blocks ${item.id}`);
  }
  for (const item of COSMETIC_CASES.filter((entry) => entry.list === 'EasyList')) {
    assert.equal(full!.get(item.id)?.actual, 'hidden', `A hides ${item.id}`);
    assert.equal(network!.get(item.id)?.actual, 'missing', `C does not hide ${item.id}`);
    assert.equal(cosmetic!.get(item.id)?.actual, 'hidden', `D hides ${item.id}`);
    assert.equal(off!.get(item.id)?.actual, 'missing', `E does not hide ${item.id}`);
  }
  for (const outcomes of [full, network, cosmetic, off]) {
    for (const item of NETWORK_CASES.filter((entry) => entry.expect === 'allow')) assert.equal(outcomes!.get(item.id)?.actual, 'allow', item.id);
  }
});

test('BUG-128: pruning follows the YouTube setting, not EasyList; site exception, unprotected Shield and origin always win', () => {
  const base = { playerOrigin: true, excepted: false, unprotected: false };
  assert.equal(playerPruningEnabled({ ...base, enabled: true }), true);
  assert.equal(playerPruningEnabled({ ...base, enabled: false }), false);
  assert.equal(playerPruningEnabled({ ...base, enabled: true, override: false }), false);
  assert.equal(playerPruningEnabled({ ...base, enabled: false, override: true }), true);
  for (const override of [undefined, true, false]) {
    const extra = override === undefined ? {} : { override };
    for (const blocked of [{ excepted: true }, { unprotected: true }, { playerOrigin: false }])
      assert.equal(playerPruningEnabled({ ...base, enabled: true, ...blocked, ...extra }), false, JSON.stringify({ blocked, override }));
  }
});

test('BUG-128: the developer pruning switch works only on an unpackaged source run', () => {
  const exe = ['electron.exe', '.'];
  assert.equal(diagnosticPruningOverride([...exe, '--bug128-pruning=off'], false), false);
  assert.equal(diagnosticPruningOverride([...exe, '--bug128-pruning=on'], false), true);
  assert.equal(diagnosticPruningOverride(exe, false), undefined);
  assert.equal(diagnosticPruningOverride([...exe, '--bug128-pruning=maybe', '--bug128-pruning'], false), undefined);
  for (const flag of ['--bug128-pruning=off', '--bug128-pruning=on']) assert.equal(diagnosticPruningOverride(['VOID HORIZON.exe', flag], true), undefined);
});

function samples(count: number, overrides: Partial<Sample> = {}): Sample[] {
  return Array.from({ length: count }, (_, i) => ({ at: i * 1000, host: 'www.youtube.com', playerPresent: true, adShowing: false,
    playerAdSelectors: [], pageAdSelectors: [], playability: 'OK', playerState: 1, contentTime: i, paused: false, ...overrides }));
}

test('BUG-128: a YouTube ad-blocker refusal is a canary FAIL, never INCONCLUSIVE', () => {
  const refused = samples(12, { playability: 'ERROR', playerState: -1, contentTime: 0, paused: true });
  refused[5] = { ...refused[5]!, refusal: ['ad-blocker-text', 'unknown-signal'] };
  const observation = observe(refused);
  assert.deepEqual(observation.refusalSignals, ['ad-blocker-text']);
  const result = videoVerdict(observation);
  assert.equal(result.verdict, 'FAIL');
  assert.match(result.reasons.join('\n'), /REFUSED: YouTube ad-blocker refusal \(ad-blocker-text\)/);
  // Without a refusal signal the same non-OK playability stays INCONCLUSIVE, and normal play still passes.
  assert.equal(videoVerdict(observe(samples(12, { playability: 'ERROR' }))).verdict, 'INCONCLUSIVE');
  assert.deepEqual(observe(samples(61)).refusalSignals, []);
  assert.equal(videoVerdict(observe(samples(61))).verdict, 'PASS');
});

test('BUG-128: matrix summary suspects only rules never seen in a clean playback', () => {
  const video = (verdict: string, refused: boolean, rules: Record<string, number>): never => ({ videoId: 'AAAAAAAAAA1', verdict, reasons: [],
    observation: { refusalSignals: refused ? ['ad-blocker-text'] : [], playedSeconds: refused ? 0 : 30 }, requests: { rules } }) as never;
  const variant = (id: string): { id: string; label: string } => ({ id, label: `variant ${id}` });
  const summary = summarize([
    { bug128Variant: variant('A'), videos: [video('FAIL', true, { '||youtube.com/pagead/': 2, '||tracker.example^': 1 }), video('FAIL', true, {})] },
    { bug128Variant: variant('E'), videos: [video('PASS', false, { '||tracker.example^': 3 }), video('INCONCLUSIVE', false, { '||other.example^': 1 })] },
  ]);
  assert.deepEqual(summary.rows.map((row) => [row.variant, row.videos, row.refused, row.played, row.inconclusive]), [['A', 2, 2, 0, 0], ['E', 2, 0, 1, 1]]);
  assert.deepEqual(summary.suspects, [{ rule: '||youtube.com/pagead/', refusedVideos: 1 }]);
  assert.equal(summary.refusedWithoutRules, 1);
});
