"""BUG-128 tests first: the shipped setting removes adSlots only; `full` stays a source-only test mode.

Run: python "tools\\patches\\BUG-128_ad_slots_only_tests.py"  (idempotent)
Expected RED until tools\\patches\\BUG-128_ad_slots_only.py changes the preload.
"""
from patchlib import apply

FIXTURE = 'test/fixtures/youtube-player.ts'
VARIANTS = 'test/unit/youtube-variants.test.ts'
COVERAGE = 'test/unit/youtube-coverage.test.ts'
PROBES = 'test/youtube/parity-probes.ts'
LIFECYCLE = 'test/youtube/lifecycle.ts'

apply('BUG-128_ad_slots_only_tests', [
    # Hook mechanics are shared by every arm; these suites exercise them with all fields present.
    ('test/unit/youtube-player.test.ts',
     'const toggle = (${installPlayerPruning.toString()})(${enabled}, location.origin);',
     "const toggle = (${installPlayerPruning.toString()})(${enabled}, location.origin, 'full'); // Shared hook mechanics, all fields."),
    ('test/unit/youtube-xhr.test.ts',
     'const toggle=(${installPlayerPruning.toString()})(true,location.origin);',
     "const toggle=(${installPlayerPruning.toString()})(true,location.origin,'full'); // Shared hook mechanics, all fields."),
    (VARIANTS,
     """test('the omitted and full arms remove every field on every surface', async () => {
  const expected = { initial: [], parse: [], response: [], counts: [1, 1, 1, 1, 1, 1, 1, 1, 1] };
  assert.deepEqual(await surfaces(), expected);
  assert.deepEqual(await surfaces('full'), expected);
});
""",
     """test('the omitted arm is the shipped setting: adSlots only on every surface, the same as field-ad-slots', async () => {
  const left = ['adPlacements', 'playerAds'];
  const expected = { initial: left, parse: left, response: left, counts: [0, 0, 1, 0, 0, 1, 0, 0, 1] };
  assert.deepEqual(await surfaces(), expected);
  assert.deepEqual(await surfaces('field-ad-slots'), expected);
});

test('the full arm, source-only since BUG-128, removes every field on every surface', async () => {
  assert.deepEqual(await surfaces('full'), { initial: [], parse: [], response: [], counts: [1, 1, 1, 1, 1, 1, 1, 1, 1] });
});
"""),
    ('test/youtube-coverage/cases.ts',
     """ * video ads", off by default), independent of EasyList (`shield/youtube-policy.ts`).
 */
export const PRUNED_PLAYER_FIELDS = ['adPlacements', 'playerAds', 'adSlots'] as const;
""",
     """ * video ads", off by default), independent of EasyList (`shield/youtube-policy.ts`).
 * Owner decision, 2026-11-04: the setting removes `adSlots` only, because removing the other two
 * fields brought YouTube's refusal. This is a chosen behavior, not a list gap.
 */
export const PRUNED_PLAYER_FIELDS = ['adSlots'] as const;
export const KEPT_PLAYER_FIELDS = ['adPlacements', 'playerAds'] as const;
"""),
    (COVERAGE,
     "import { COSMETIC_CASES, NETWORK_CASES, PRUNED_ENDPOINTS, PRUNED_PLAYER_FIELDS } from '../youtube-coverage/cases';",
     "import { COSMETIC_CASES, KEPT_PLAYER_FIELDS, NETWORK_CASES, PRUNED_ENDPOINTS, PRUNED_PLAYER_FIELDS } from '../youtube-coverage/cases';"),
    (COVERAGE,
     "for (const field of PRUNED_PLAYER_FIELDS) assert.ok(Array.isArray(original[field]), `fixture carries ${field}`);",
     "for (const field of [...PRUNED_PLAYER_FIELDS, ...KEPT_PLAYER_FIELDS]) assert.ok(Array.isArray(original[field]), `fixture carries ${field}`);"),
    # The fixture page's "ad decision" follows the field the shipped setting removes.
    (FIXTURE,
     "window.firstHasAd=Object.hasOwn(window.ytInitialPlayerResponse,'adPlacements');",
     "window.firstHasAd=Object.hasOwn(window.ytInitialPlayerResponse,'adSlots');"),
    (FIXTURE,
     "if(Object.hasOwn(value,'adPlacements'))await fetch('/player-slot?t='+tag);",
     "if(Object.hasOwn(value,'adSlots'))await fetch('/player-slot?t='+tag);"),
    (FIXTURE,
     "return {hasAd:Object.hasOwn(value,'adPlacements'),",
     "return {hasAd:Object.hasOwn(value,'adSlots'),"),
    (FIXTURE,
     "if(Object.hasOwn(value,'adPlacements'))fetch('/player-slot?t='+tag).then(",
     "if(Object.hasOwn(value,'adSlots'))fetch('/player-slot?t='+tag).then("),
    (FIXTURE,
     "const hasAd=Object.hasOwn(value,'adPlacements');",
     "const hasAd=Object.hasOwn(value,'adSlots');"),
    ('test/youtube/player.ts',
     """assert.equal(await js(tab.contents, "Object.hasOwn(window.ytInitialPlayerResponse,'adPlacements')"), false);""",
     """assert.equal(await js(tab.contents, "Object.hasOwn(window.ytInitialPlayerResponse,'adSlots')"), false);
    // BUG-128: the real preload path, with no test mode, leaves the other two fields in place.
    assert.deepEqual(await js(tab.contents, "['adPlacements','playerAds'].filter((key)=>Object.hasOwn(window.ytInitialPlayerResponse,key))"), ['adPlacements', 'playerAds']);"""),
    ('test/packaged/player.ts',
     "assert.equal(await tab.contents.executeJavaScript('window.firstHasAd'), false);",
     """assert.equal(await tab.contents.executeJavaScript('window.firstHasAd'), false);
    // BUG-128: packaged builds run the shipped setting, adSlots only.
    assert.deepEqual(await tab.contents.executeJavaScript("['adPlacements','playerAds'].filter((key)=>Object.hasOwn(window.ytInitialPlayerResponse,key))"), ['adPlacements', 'playerAds']);"""),
    (LIFECYCLE,
     "const expected = (enabled: boolean): string[] => enabled ? variant === 'field-ad-slots' ? fields.slice(0, 2) : [] : fields;",
     "const expected = (enabled: boolean): string[] => enabled ? variant === 'full' ? [] : fields.slice(0, 2) : fields;"),
    (LIFECYCLE,
     "assert.equal(await js(tab.contents, 'window.firstHasAd'), variant === 'field-ad-slots');",
     "assert.equal(await js(tab.contents, 'window.firstHasAd'), false);"),
    ('test/youtube/variants.ts',
     """    // A source run with no arm selected: no reply, no reporting, full behavior.
    arm = undefined; lines.length = 0;
    await load(shell, 'no-arm');
    assert.deepEqual(await js<Surfaces>(shell.tabs.active!.contents, READ), expected('full'));
    await delay(1300); assert.deepEqual(lines, []);
    pass('with no arm selected the full behavior applies and nothing is reported');
""",
     """    // A source run with no arm selected: no reply, no reporting, the shipped adSlots-only behavior.
    arm = undefined; lines.length = 0;
    await load(shell, 'no-arm');
    assert.deepEqual(await js<Surfaces>(shell.tabs.active!.contents, READ), expected('field-ad-slots'));
    await delay(1300); assert.deepEqual(lines, []);
    pass('with no arm selected the shipped adSlots-only behavior applies and nothing is reported');
"""),
    # Parity probes describe the production hook, so they follow the field it removes.
    (PROBES,
     "adPlacements:[{fixture:true}],playerAds:[],adSlots:[],captions:{fixture:'keep'}});",
     "adPlacements:[],playerAds:[],adSlots:[{fixture:true}],captions:{fixture:'keep'}});"),
    (PROBES,
     "const hasAds=value=>Object.hasOwn(value,'adPlacements');",
     "const hasAds=value=>Object.hasOwn(value,'adSlots');"),
    (PROBES,
     "playerResponseTextRetainsAdArray: Object.hasOwn(JSON.parse(text) as object, 'adPlacements'),",
     "playerResponseTextRetainsAdArray: Object.hasOwn(JSON.parse(text) as object, 'adSlots'),"),
])
