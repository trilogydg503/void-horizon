import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { adEndpointCategory, NETWORK_CASES } from '../youtube-coverage/cases';
import { countVerdicts, markdownRow, observe, overallVerdict, parseEvidenceJson, parseVideoList, redactUrl, type Sample, videoVerdict } from '../youtube/canary-verdict';

const ROOT = path.join(__dirname, '..', '..', '..');
const ids = ['AAAAAAAAAA1', 'BBBBBBBBBB2', 'CCCCCCCCCC3'];

function samples(count: number, overrides: Partial<Sample> = {}, step = 1): Sample[] {
  return Array.from({ length: count }, (_, i) => ({ at: i * 1000, host: 'www.youtube.com', playerPresent: true, adShowing: false,
    playerAdSelectors: [], pageAdSelectors: [], playability: 'OK', playerState: 1, contentTime: i * step, paused: false, ...overrides }));
}

test('the video list needs the owner approval line, 3–5 unique public watch IDs and nothing else', () => {
  assert.throws(() => parseVideoList(ids.join('\n')), /not approved/);
  assert.throws(() => parseVideoList(`# approved-by-owner: PENDING\n${ids.join('\n')}`), /not approved/);
  const approved = '# approved-by-owner: 2026-10-27\n';
  assert.deepEqual(parseVideoList(`${approved}${ids[0]!}\nhttps://www.youtube.com/watch?v=${ids[1]!}&t=5\n# comment\n\n${ids[2]!}`),
    { approvedOn: '2026-10-27', ids });
  assert.throws(() => parseVideoList(`${approved}${ids.slice(0, 2).join('\n')}`), /Expected 3–5/);
  assert.throws(() => parseVideoList(`${approved}${[...ids, ids[0]!].join('\n')}`), /Duplicate/);
  for (const bad of ['http://www.youtube.com/watch?v=AAAAAAAAAA1', 'https://www.youtube.com.attacker.test/watch?v=AAAAAAAAAA1',
    'https://www.youtube.com/feed/history', 'not-an-id']) assert.throws(() => parseVideoList(`${approved}${ids.join('\n')}\n${bad}`), bad);
});

test('the checked-in video list is gated until the owner approves it', () => {
  const text = fs.readFileSync(path.join(ROOT, 'tools', 'canary', 'youtube-videos.txt'), 'utf8');
  if (!/^#\s*approved-by-owner:\s*\d{4}-\d{2}-\d{2}\s*$/m.test(text)) assert.throws(() => parseVideoList(text), /not approved/);
  else assert.ok(parseVideoList(text).ids.length >= 3);
});

test('verdicts: an observed ad is FAIL, real playback without ads is PASS, everything else INCONCLUSIVE', () => {
  assert.equal(videoVerdict(observe(samples(61))).verdict, 'PASS');
  const ad = samples(61).map((item, i) => i < 15 ? { ...item, adShowing: true, contentTime: 0 } : item);
  const failed = videoVerdict(observe(ad));
  assert.equal(failed.verdict, 'FAIL');
  assert.match(failed.reasons[0]!, /ad-showing.*15 sample/);
  assert.equal(videoVerdict(observe(samples(61, { pageAdSelectors: ['ytd-ad-slot-renderer'] }))).verdict, 'FAIL');
  assert.equal(videoVerdict(observe(samples(61, { playerAdSelectors: ['.ytp-ad-text'] }))).verdict, 'FAIL');
  // A broken or blocked player never becomes a PASS.
  assert.equal(videoVerdict(observe(samples(61, { playerState: 2 }, 0))).verdict, 'INCONCLUSIVE');
  assert.equal(videoVerdict(observe(samples(10))).verdict, 'INCONCLUSIVE');
  assert.match(videoVerdict(observe(samples(5, { host: 'consent.youtube.com', playerPresent: false }))).reasons[0]!, /consent/);
  assert.match(videoVerdict(observe(samples(61, { playability: 'LOGIN_REQUIRED' }))).reasons[0]!, /bot check/);
  assert.match(videoVerdict(observe(samples(61, { playability: 'ERROR' }))).reasons[0]!, /unavailable/);
  assert.match(videoVerdict(observe([], 'net::ERR_NAME_NOT_RESOLVED')).reasons[0]!, /network/);
  assert.equal(videoVerdict(observe(samples(61, { playerPresent: false, contentTime: null }))).verdict, 'INCONCLUSIVE');
  // Seeks/jumps are not counted as playback.
  assert.equal(observe(samples(30, {}, 30)).playedSeconds, 0);
});

test('overall verdict never counts INCONCLUSIVE as PASS', () => {
  assert.equal(overallVerdict(['PASS', 'PASS', 'PASS']), 'PASS');
  assert.equal(overallVerdict(['PASS', 'INCONCLUSIVE', 'PASS']), 'INCONCLUSIVE');
  assert.equal(overallVerdict(['PASS', 'FAIL', 'INCONCLUSIVE']), 'FAIL');
  assert.equal(overallVerdict([]), 'INCONCLUSIVE');
  assert.deepEqual(countVerdicts(['PASS', 'FAIL', 'INCONCLUSIVE', 'PASS']), { PASS: 2, FAIL: 1, INCONCLUSIVE: 1 });
});

test('request evidence is redacted and ad endpoints are classified from the case table', () => {
  assert.equal(redactUrl('https://www.youtube.com/pagead/adview?ai=SECRET&cpn=x#frag'), 'https://www.youtube.com/pagead/adview');
  assert.equal(redactUrl('https://user:pw@googleads.g.doubleclick.net/pagead/id'), 'https://googleads.g.doubleclick.net/pagead/id');
  assert.equal(redactUrl('https://www.youtube.com/api/stats/ads/aXJ0aGlzaXNhbG9uZ3Rva2VudmFsdWUxMjM0'), 'https://www.youtube.com/api/stats/ads/[id]');
  assert.equal(redactUrl('file:///C:/Users/x'), '[non-web URL]');
  for (const item of NETWORK_CASES) {
    const category = adEndpointCategory(item.url);
    if (item.expect === 'block') assert.ok(category, item.id);
    else assert.equal(category, undefined, item.id);
  }
  assert.equal(adEndpointCategory('https://www.youtube.com.attacker.test/pagead/x'), undefined);
});

test('canary automation is test-only: no release source or production package references it', () => {
  const walk = (directory: string): string[] => fs.readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) => entry.isDirectory() ? walk(path.join(directory, entry.name)) : [path.join(directory, entry.name)]);
  for (const file of walk(path.join(ROOT, 'src'))) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /canary|ad-showing|youtube-coverage/i, path.relative(ROOT, file));
  }
  // The production package copies only out/src/main and out/src/shared; fixture-only test files are listed explicitly.
  const packager = fs.readFileSync(path.join(ROOT, 'scripts', 'package-windows.mjs'), 'utf8');
  assert.doesNotMatch(packager, /out\/test\/youtube\/canary|out\/test\/youtube-coverage|canary/);
  assert.doesNotMatch(packager, /copy\('out\/test'/);
});

test('BUG-119: evidence JSON from Windows PowerShell 5.1 (UTF-8 BOM) still parses; other junk does not', () => {
  const json = '{\r\n  "ownerUnchanged": true,\r\n  "profileDeleted": true\r\n}';
  assert.deepEqual(parseEvidenceJson(`\uFEFF${json}`), { ownerUnchanged: true, profileDeleted: true });
  assert.deepEqual(parseEvidenceJson(json), { ownerUnchanged: true, profileDeleted: true });
  assert.throws(() => parseEvidenceJson(`\uFEFF\uFEFF${json}`));
});

test('summary rows stay one Markdown table row', () => {
  const row = markdownRow({ date: '2026-10-27 18:00', label: 'automated', commit: 'abc1234', app: '0.1.1', electron: '45.0.0',
    engine: '@ghostery/adblocker 2.20.1', mode: 'balanced', lists: [{ title: 'EasyList', version: '202610271750', origin: 'downloaded' }],
    listsUpdatedAt: '2026-10-27T18:00:10Z', counts: { PASS: 3, FAIL: 0, INCONCLUSIVE: 0 }, overall: 'PASS', note: 'a | b\nc' });
  assert.equal(row.split('\n').length, 1);
  assert.equal(row.split(' | ').length, 13);
  assert.match(row, /\*\*PASS\*\*/);
});
