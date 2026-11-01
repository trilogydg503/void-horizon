import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { PlayerPathTally, playerPath } from '../youtube/player-paths';
import { parityProbes } from '../youtube/parity-probes';
import { sourceUrl, summarizeRules, UPSTREAM_PINS, verifyUpstream } from '../youtube/parity-upstream';

test('YT-1: actual player hook preserves known text and endpoint boundaries, distinct from live blocking proof', async () => {
  const probes = await parityProbes();
  assert.equal(Object.keys(probes).length, 9);
  for (const [name, observed] of Object.entries(probes)) assert.equal(observed, true, name);
});

test('YT-1: route classification requires exact HTTPS origins and paths; query data never becomes a category', () => {
  assert.deepEqual(playerPath('https://www.youtube.com/youtubei/v1/player?token=SECRET#private'), { surface: 'desktop', route: 'player' });
  assert.deepEqual(playerPath('https://m.youtube.com/youtubei/v1/navigation/resolve_url'), { surface: 'mobile', route: 'resolve-url' });
  assert.deepEqual(playerPath('https://www.youtube-nocookie.com/embed/fixture0001'), { surface: 'embed', route: 'embed-watch' });
  for (const url of ['http://www.youtube.com/watch', 'https://www.youtube.com:444/watch', 'https://u:p@www.youtube.com/watch',
    'https://www.youtube.com.attacker.test/watch', 'https://www.youtube.com/youtubei/v1/player/ad_break',
    'https://www.youtube.com/youtubei/v1/player/extra', 'file:///watch', 'not a URL']) assert.equal(playerPath(url), undefined, url);
});

test('YT-1: aggregate evidence is bounded, detached and contains no input URLs, IDs, payloads or unknown strings', () => {
  const tally = new PlayerPathTally();
  for (let i = 0; i < 100_010; i++) tally.observe('https://www.youtube.com/watch?v=SECRET', 'mainFrame', 'allow');
  tally.observe('https://www.youtube.com/playlist?list=PRIVATE', 'SECRET TYPE', 'block');
  tally.observe('https://www.youtube.com/watch', 'xhr', 'SECRET ACTION');
  const snapshot = tally.snapshot();
  assert.equal(snapshot.length, 2);
  assert.equal(snapshot.find((row) => row.route === 'watch')?.count, 100_000);
  assert.equal(snapshot.find((row) => row.route === 'playlist')?.resourceType, 'other');
  assert.doesNotMatch(JSON.stringify(snapshot), /SECRET|PRIVATE|https:|youtube|\?/);
  snapshot[0]!.count = -1;
  assert.ok(tally.snapshot().every((row) => row.count > 0));
});

test('YT-1: source inventory separates commented rules and exceptions, and exposes unevaluated conditions', () => {
  const summary = summarizeRules(['!#if env_test', 'www.youtube.com##+js(json-prune, fixture)',
    '! www.youtube.com##+js(brave-yt-sabr-fix)', 'www.youtube.com#@#+js(excepted)',
    'youtube.com.attacker.test##+js(hostile)', 'youtube.com##+js(__proto__)', '!#endif'].join('\n'));
  assert.deepEqual(summary.active, { 'json-prune': 1, ['__proto__']: 1 });
  assert.deepEqual(summary.commented, { 'brave-yt-sabr-fix': 1 });
  assert.equal(summary.conditionalDirectives, 2);
  assert.equal(Object.getPrototypeOf(summary.active), Object.prototype);
});

test('YT-1: research pins cannot become arbitrary hosts, branches or traversal paths', () => {
  for (const pin of UPSTREAM_PINS) assert.match(sourceUrl(pin), /^https:\/\/raw\.githubusercontent\.com\//);
  const pin = UPSTREAM_PINS[0]!;
  for (const change of [{ repository: 'attacker/repo' }, { revision: 'master' }, { file: '../secrets' },
    { file: '/absolute' }, { file: 'file?token=x' }, { sha256: 'invalid' }]) assert.throws(() => sourceUrl({ ...pin, ...change }));
});

test('YT-1: research fetch verifies exact bytes before parsing and never supplies credentials or follows redirects', async () => {
  const text = 'www.youtube.com##+js(example, fixture)';
  const pin = { ...UPSTREAM_PINS[1]!, sha256: createHash('sha256').update(text).digest('hex') };
  const fetcher: typeof fetch = (_input, init) => {
    assert.equal(init?.credentials, 'omit'); assert.equal(init?.redirect, 'error'); assert.ok(init?.signal);
    return Promise.resolve(new Response(text));
  };
  const verified = await verifyUpstream(pin, fetcher);
  assert.deepEqual(verified.rules?.active, { example: 1 });
  assert.equal(verified.sha256, pin.sha256);
  await assert.rejects(verifyUpstream(UPSTREAM_PINS[1]!, fetcher), /SHA-256 mismatch/);
});

test('YT-1: research fetch refuses HTTP failures and both declared and streamed oversized content', async () => {
  const pin = UPSTREAM_PINS[0]!;
  await assert.rejects(verifyUpstream(pin, () => Promise.resolve(new Response('', { status: 302 }))), /HTTP 302/);
  await assert.rejects(verifyUpstream(pin, () => Promise.resolve(new Response('x', { headers: { 'content-length': String(3 * 1024 * 1024) } }))), /oversized/);
  await assert.rejects(verifyUpstream(pin, () => Promise.resolve(new Response(new Uint8Array(2 * 1024 * 1024 + 1)))), /oversized/);
});

test('YT-1: even hash-matching research bytes must be valid UTF-8', async () => {
  const bytes = new Uint8Array([0xff, 0xfe]);
  const pin = { ...UPSTREAM_PINS[0]!, sha256: createHash('sha256').update(bytes).digest('hex') };
  await assert.rejects(verifyUpstream(pin, () => Promise.resolve(new Response(bytes))), /encoded data|UTF-8/i);
});
