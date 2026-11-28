/**
 * BUG-142: the lists' procedural cosmetic rules (`#?#…:has-text(…)`) reach the page as hide-only
 * marker rules. Main-side bounds, the real bundled lists through both engine paths, and the
 * page-side helpers of the bundled preload (DOM matching itself is the native `test:procedural`).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { PROCEDURAL_CHANNEL } from '../../src/main/shield/cosmetics';
import { parseOffThread } from '../../src/main/shield/parse-off-thread';
import { boundProceduralRules, MAX_PROCEDURAL_RULES, proceduralFilterText } from '../../src/main/shield/procedural';
import { markMatches, MAX_WAIT_MS, MIN_WAIT_MS, nextWait, pageRules, PROCEDURAL_PRELOAD_CHANNEL } from '../../src/main/shield/procedural-preload';
import { HorizonShield } from '../../src/main/shield/shield';
import { bundledText } from '../fixtures/list-server';

const ROOT = path.join(__dirname, '..', '..', '..');

test('proceduralFilterText rewrites only domain-prefixed #?# / #@?# cosmetic lines', () => {
  const input = [
    'discord.com#?#.wrapper:has-text(Get Reward)',
    'a.example,~b.example,*.c.example#@?#.x:has-text(y)',
    '#?#div:has-text(generic)',
    'deliveroo.*#?#a[role="button"]:has(p:has-text(Sponsored))',
    '||ads.example/path#?#^$script',
    '! comment with example.com#?#.ad',
    'example.com##.plain',
    '[$domain=example.com]#?#.adguard-modifier',
  ].join('\r\n');
  assert.deepEqual(proceduralFilterText(input).split('\r\n'), [
    'discord.com##.wrapper:has-text(Get Reward)',
    'a.example,~b.example,*.c.example#@#.x:has-text(y)',
    '##div:has-text(generic)',
    'deliveroo.*##a[role="button"]:has(p:has-text(Sponsored))',
    '||ads.example/path#?#^$script',
    '! comment with example.com#?#.ad',
    'example.com##.plain',
    '[$domain=example.com]#?#.adguard-modifier',
  ]);
});

test('boundProceduralRules keeps hide-only rules with a valid marker and refuses the rest', () => {
  const ast = { type: 'class', name: 'ad' };
  const result = boundProceduralRules([
    { ast, attribute: 'abc123' },
    { ast, attribute: undefined, directive: { type: 'pseudo-class', name: 'remove' } },
    { ast, attribute: 'x"onclick' },
    { ast, attribute: '' },
    { ast, attribute: '1leading-digit' },
  ]);
  assert.deepEqual(result.rules, [{ ast, attribute: 'abc123' }]);
  assert.equal(result.skipped, 4);
});

test('boundProceduralRules caps the rule count and the serialized size', () => {
  const many = Array.from({ length: MAX_PROCEDURAL_RULES + 5 }, (_, i) => ({ ast: { i }, attribute: `a${i}` }));
  const capped = boundProceduralRules(many);
  assert.equal(capped.rules.length, MAX_PROCEDURAL_RULES);
  assert.equal(capped.skipped, 5);
  const huge = boundProceduralRules([{ ast: { text: 'x'.repeat(300 * 1024) }, attribute: 'big' }, { ast: {}, attribute: 'small' }]);
  assert.deepEqual(huge.rules.map((rule) => rule.attribute), ['small']);
  const cyclic: Record<string, unknown> = {};
  cyclic['self'] = cyclic;
  assert.equal(boundProceduralRules([{ ast: cyclic, attribute: 'loop' }]).rules.length, 0);
});

test('the bundled EasyList gives discord.com a :has-text rule whose hiding CSS rides with the cosmetic stylesheet', () => {
  const shield = HorizonShield.fromLists([{ name: 'easylist', text: bundledText(ROOT, 'easylist') }]);
  const { rules, skipped } = shield.proceduralRulesFor('https://discord.com/channels/@me');
  assert.ok(rules.length >= 1, 'EasyList has discord.com#?#…:has-text(Get Reward)');
  assert.equal(skipped, 0);
  const serialized = JSON.stringify(rules);
  assert.match(serialized, /has-text/);
  assert.match(serialized, /Get Reward/);
  const { styles } = shield.cosmeticsFor('https://discord.com/channels/@me', undefined);
  for (const rule of rules) {
    assert.ok(styles.includes(`[${rule.attribute}]`), `hiding CSS for marker ${rule.attribute}`);
  }
  assert.match(styles, /display: none !important/);
  // A site without procedural rules gets none, and the plain-selector engine path is unchanged there.
  assert.deepEqual(shield.proceduralRulesFor('https://plain-site.example/').rules, []);
});

test('procedural rules are scoped: a #@?# exception and an unrelated host remove them', () => {
  const rule = 'proc.example#?#.card:has-text(Sponsored)';
  const on = HorizonShield.fromLists([{ name: 'fixture', text: rule }]);
  assert.equal(on.proceduralRulesFor('https://www.proc.example/a').rules.length, 1);
  assert.equal(on.proceduralRulesFor('https://proc.example.attacker.test/').rules.length, 0);
  const excepted = HorizonShield.fromLists([{ name: 'fixture', text: `${rule}\nproc.example#@?#.card:has-text(Sponsored)` }]);
  assert.equal(excepted.proceduralRulesFor('https://proc.example/').rules.length, 0);
  // Action rules are parsed but never sent: Horizon Shield hides only.
  const action = HorizonShield.fromLists([{ name: 'fixture', text: 'proc.example#?#.card:has-text(Sponsored):remove()' }]);
  assert.deepEqual(action.proceduralRulesFor('https://proc.example/').rules, []);
});

test('the list-update worker engine gives the same procedural rules as the startup engine', async () => {
  const text = bundledText(ROOT, 'fanboy-annoyance');
  const [parsed] = await parseOffThread([[text]]);
  assert.ok(parsed !== undefined);
  const worker = HorizonShield.fromSerialized(parsed, ['fanboy-annoyance']);
  const startup = HorizonShield.fromLists([{ name: 'fanboy-annoyance', text }]);
  const url = 'https://www.ign.com/articles/x';
  const fromWorker = worker.proceduralRulesFor(url);
  assert.ok(fromWorker.rules.length >= 1, 'Fanboy has ign.com#?#.promo-card:has-text(…)');
  assert.deepEqual(fromWorker, startup.proceduralRulesFor(url));
});

test('the preload and the main process use the same channel', () => {
  assert.equal(PROCEDURAL_PRELOAD_CHANNEL, PROCEDURAL_CHANNEL);
});

test('the built preload is a self-contained bundle: only electron is left to the sandbox require', () => {
  const built = fs.readFileSync(path.join(ROOT, 'out/src/main/shield/procedural-preload.js'), 'utf8');
  assert.ok(built.startsWith('/* VOID HORIZON preload bundle'), 'npm run build bundles the matcher');
  assert.match(built, /@ghostery\/adblocker-extended-selectors 2\.20\.1 \(MPL-2\.0\), unmodified/);
  const external = [...built.matchAll(/\brequire\("([^"]+)"\)/g)].map((match) => match[1]).filter((name) => !name?.startsWith('./'));
  assert.deepEqual([...new Set(external)].sort(), ['@ghostery/adblocker-extended-selectors', 'electron'],
    'the matcher request is served by the bundle, electron by the sandbox');
  assert.doesNotMatch(built, /\beval\(|new Function\(/);
});

test('pageRules accepts only the reply shape the main process sends', () => {
  const ast = { type: 'class', name: 'x' };
  assert.deepEqual(pageRules([{ ast, attribute: 'm1' }, { ast: 'string', attribute: 'm2' }, { ast, attribute: 'bad attr' }, null, 7]),
    [{ ast, attribute: 'm1' }]);
  assert.deepEqual(pageRules(undefined), []);
  assert.deepEqual(pageRules({ ast, attribute: 'm1' }), []);
});

test('markMatches marks each match once and skips a rule whose matcher throws', () => {
  const attributes = new Map<object, Set<string>>();
  const element = (): Element => {
    const own = new Set<string>();
    const fake = { hasAttribute: (name: string) => own.has(name), setAttribute: (name: string) => { own.add(name); } };
    attributes.set(fake, own);
    return fake as unknown as Element;
  };
  const a = element(), b = element();
  const rules = [{ ast: { r: 1 }, attribute: 'm1' }, { ast: { r: 2 }, attribute: 'm2' }, { ast: { r: 3 }, attribute: 'm3' }] as never[];
  const select = (_root: Element, ast: unknown): Element[] => {
    const r = (ast as { r: number }).r;
    if (r === 2) throw new Error('bad rule');
    return r === 1 ? [a, b] : [b];
  };
  const root = element();
  assert.equal(markMatches(root, rules, select), 3);
  assert.equal(markMatches(root, rules, select), 0, 'a second pass marks nothing new');
  assert.deepEqual([...attributes.get(a as object)!], ['m1']);
  assert.deepEqual([...attributes.get(b as object)!].sort(), ['m1', 'm3']);
});

test('nextWait keeps re-scans between 100 ms and 2 s and a pass under ~5% of the time', () => {
  assert.equal(nextWait(0), MIN_WAIT_MS);
  assert.equal(nextWait(10), 200);
  assert.equal(nextWait(1000), MAX_WAIT_MS);
});
