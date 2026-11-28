import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { ENGINE_OPTIONS } from '../../src/main/shield/engine-options';
import { FilterCache, MANIFEST, PREVIOUS_MANIFEST } from '../../src/main/shield/filter-cache';
import { approvedListUrl, type EngineSet, FilterUpdater, type UpdaterOptions } from '../../src/main/shield/filter-updates';
import { ElectronBlocker } from '../../src/main/shield/ghostery';
import { parseOffThread } from '../../src/main/shield/parse-off-thread';
import { initializeShield } from '../../src/main/shield/startup';
import { bundledText, ListServer, newerList, nodeTransport, UBLOCK_LIST_PATH } from '../fixtures/list-server';

const ROOT = path.join(__dirname, '..', '..', '..');
const NEWER = '209912312359';
const MARKER = 'https://updated-marker.example/marker.js';
const server = new ListServer();
before(async () => { await server.start(); });
after(async () => { await server.stop(); });

const frame = { origin: 'https://news.example', parent: null };
const script = (url: string): Electron.OnBeforeRequestListenerDetails =>
  ({ id: 1, url, method: 'GET', resourceType: 'script', referrer: '', timestamp: 0, uploadData: [], webContentsId: 2, frame } as unknown as Electron.OnBeforeRequestListenerDetails);

/** Fresh cache folder, startup through it, and an updater wired to the loopback server. */
async function setup(options: Partial<UpdaterOptions> = {}): Promise<{ updater: FilterUpdater; applied: EngineSet[]; cacheDir: string }> {
  const cacheDir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-lists-')), 'filters');
  const startup = await initializeShield(ROOT, () => assert.fail('bundled lists must load'), { cacheDir });
  assert.ok(startup);
  const applied: EngineSet[] = [];
  const updater = new FilterUpdater({
    cache: new FilterCache(cacheDir), transport: nodeTransport(server), records: startup.records, bundled: startup.bundled,
    updatedAt: startup.updatedAt, available: true, apply: (set) => applied.push(set), onChange: () => undefined,
    limits: { backoffMs: 0, timeoutMs: 5000 }, ...options,
  });
  return { updater, applied, cacheDir };
}

function serveAll(easylist: string | Buffer = bundledText(ROOT, 'easylist')): void {
  server.routes.clear();
  server.serveBundled(ROOT);
  server.serve('/easylist/easylist.txt', easylist);
}

test('only HTTPS easylist.to sources are approved', () => {
  assert.equal(approvedListUrl('https://easylist.to/easylist/easylist.txt').href, 'https://easylist.to/easylist/easylist.txt');
  for (const refused of ['http://easylist.to/easylist/easylist.txt', 'https://easylist.to.evil.example/x.txt', 'https://evil.example/easylist.txt',
    'https://easylist.to:8443/x.txt', 'https://user:pass@easylist.to/x.txt', 'file:///C:/x.txt', 'not a url'])
    assert.throws(() => approvedListUrl(refused), refused);
});

test('worker-parsed engines are byte-identical to the main-thread engine', async () => {
  const text = bundledText(ROOT, 'easyprivacy');
  const [parsed] = await parseOffThread([[text]]);
  assert.ok(parsed);
  assert.deepEqual(Buffer.from(parsed.main), Buffer.from(ElectronBlocker.parse(text, ENGINE_OPTIONS).serialize()));
});

test('a newer list is verified, parsed off-thread, stored atomically, applied and survives a restart', async () => {
  serveAll(newerList(bundledText(ROOT, 'easylist'), NEWER, ['||updated-marker.example^']));
  const { updater, applied, cacheDir } = await setup();
  const before = updater.state;
  assert.equal(before.canRevert, false);
  const state = await updater.check();
  assert.equal(state.status, 'updated', state.detail);
  assert.match(state.detail, /^Updated EasyList 2099-12-31 23:59 UTC\. New requests use them now; pages already open are not reloaded\.$/);
  assert.equal(state.canRevert, true);
  assert.equal(applied.length, 1);
  assert.equal(applied[0]!.balanced.shield.decide(script(MARKER)).action, 'block');
  assert.equal(applied[0]!.strict?.shield.decide(script(MARKER)).action, 'block');
  assert.equal(applied[0]!.balanced.shield.decide(script('https://news.example/static/app.js')).action, 'allow');
  assert.deepEqual(applied[0]!.balanced.status.lists.map((list) => `${list.title}:${list.origin}`), ['EasyList:downloaded', 'EasyPrivacy:bundled', 'uBlock filters:bundled']);
  const manifest = JSON.parse(fs.readFileSync(path.join(cacheDir, MANIFEST), 'utf8')) as { lists: { name: string; version: string; sha256: string }[] };
  assert.deepEqual(manifest.lists.map((entry) => `${entry.name}@${entry.version}`), [`easylist@${NEWER}`]);
  assert.equal(fs.readFileSync(path.join(cacheDir, `${manifest.lists[0]!.sha256}.txt`), 'utf8'), newerList(bundledText(ROOT, 'easylist'), NEWER, ['||updated-marker.example^']));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(cacheDir, PREVIOUS_MANIFEST), 'utf8')), { schema: 1, updatedAt: '', lists: [] });
  assert.equal(fs.readdirSync(cacheDir).some((entry) => entry.endsWith('.tmp')), false);
  // A restart uses the verified download before any page loads.
  const restarted = await initializeShield(ROOT, () => assert.fail('must load'), { cacheDir });
  assert.equal(restarted?.cacheNotice, '');
  assert.equal(restarted?.shield.decide(script(MARKER)).action, 'block');
  assert.deepEqual(restarted?.status.lists.map((list) => list.origin), ['downloaded', 'bundled', 'bundled']);
});

test('unchanged versions report up to date and write nothing', async () => {
  serveAll();
  const { updater, applied, cacheDir } = await setup();
  const state = await updater.check();
  assert.equal(state.status, 'current');
  assert.match(state.detail, /^Lists are up to date \(EasyList \d{4}-\d{2}-\d{2} \d{2}:\d{2} UTC, EasyPrivacy/);
  assert.ok(state.checkedAt);
  assert.equal(applied.length, 0);
  assert.equal(fs.existsSync(cacheDir), false);
});

const failures: [string, () => void, RegExp, Partial<UpdaterOptions>?][] = [
  ['oversized', () => { serveAll(); }, /EasyList: larger than 1 MiB/, { limits: { maxBytes: 1024 * 1024, backoffMs: 0 } }],
  ['wrong title', () => { serveAll(newerList(bundledText(ROOT, 'easylist'), NEWER).replace('! Title: EasyList', '! Title: Totally Legit List')); }, /EasyList: unexpected list title/],
  ['missing version', () => { serveAll(bundledText(ROOT, 'easylist').replace(/^! Version: .*$/m, '')); }, /missing or malformed version/],
  ['not UTF-8', () => { serveAll(Buffer.concat([Buffer.from(newerList(bundledText(ROOT, 'easylist'), NEWER)), Buffer.from([0xff, 0xfe])])); }, /not valid UTF-8/],
  ['not a filter list', () => { serveAll('<html>captive portal</html>'); }, /EasyList: not a filter list/],
  // BUG-143: a list keeps its header format; uBlock filters is dated by `! Last modified:` and stays on its host.
  ['header format changed', () => { serveAll(`! Title: EasyList\n${newerList(bundledText(ROOT, 'easylist'), NEWER).replace(/^\[Adblock Plus[^\n]*\n/, '')}`); },
    /EasyList: the list header changed format/],
  ['uBlock filters without a date', () => { serveAll(); server.serve(UBLOCK_LIST_PATH, bundledText(ROOT, 'ublock-filters').replace(/^! Last modified: .*$/m, '')); },
    /uBlock filters: missing or malformed version/],
  ['uBlock filters redirected to another approved host', () => { serveAll(); server.redirect(UBLOCK_LIST_PATH, 'https://easylist.to/easylist/easylist.txt'); },
    /uBlock filters: refused redirect to https:\/\/easylist\.to/],
  ['truncated', () => { serveAll(newerList(bundledText(ROOT, 'easylist').split('\n').slice(0, 400).join('\n'), NEWER)); }, /only \d+ filter lines/],
  ['older version', () => { serveAll(newerList(bundledText(ROOT, 'easylist'), '200001010000')); }, /older version than the one in use/],
  ['not found', () => { serveAll(); server.serve('/easylist/easyprivacy.txt', 'gone', 404); }, /EasyPrivacy: HTTP 404/],
  ['server error', () => { serveAll(); server.serve('/easylist/easylist.txt', 'busy', 503); }, /EasyList: download failed \(HTTP 503\)/],
  ['redirect to another host', () => { serveAll(); server.redirect('/easylist/easylist.txt', 'https://evil.example/easylist.txt'); }, /refused redirect to https:\/\/evil\.example/],
  ['redirect to HTTP', () => { serveAll(); server.redirect('/easylist/easylist.txt', 'http://easylist.to/easylist/easylist.txt'); }, /refused redirect to http:\/\/easylist\.to/],
  ['redirect loop', () => { serveAll(); server.redirect('/easylist/easylist.txt', '/easylist/easylist.txt'); }, /too many redirects/],
  ['timeout', () => { serveAll(); server.routes.set('/easylist/easylist.txt', (_req, res) => { res.writeHead(200); res.write('[Adblock Plus 2.0]\n'); }); }, /download failed/, { limits: { timeoutMs: 300, backoffMs: 0 } }],
  ['compatibility', () => { serveAll(newerList(bundledText(ROOT, 'easylist'), NEWER, ['@@||securepubads.g.doubleclick.net^'])); }, /compatibility check \(Balanced engine no longer blocks a known ad script\)/],
];

for (const [label, arrange, reason, options] of failures) {
  test(`a failed update keeps the current lists and writes nothing: ${label}`, async () => {
    arrange();
    const { updater, applied, cacheDir } = await setup(options);
    const before = updater.active;
    const state = await updater.check();
    assert.equal(state.status, 'failed');
    assert.match(state.detail, reason);
    assert.match(state.detail, /The current lists stay active\.$/);
    assert.equal(applied.length, 0);
    assert.equal(updater.active, before);
    assert.equal(fs.existsSync(path.join(cacheDir, MANIFEST)), false);
  });
}

test('server errors are retried a bounded number of times', async () => {
  serveAll(); server.serve('/easylist/easylist.txt', 'busy', 503);
  server.requests.length = 0;
  const { updater } = await setup({ limits: { attempts: 3, backoffMs: 0 } });
  await updater.check();
  assert.equal(server.requests.filter((request) => request === '/easylist/easylist.txt').length, 3);
});

test('same-host HTTPS redirects are followed', async () => {
  serveAll();
  server.serve('/mirror/easylist.txt', newerList(bundledText(ROOT, 'easylist'), NEWER));
  server.redirect('/easylist/easylist.txt', '/mirror/easylist.txt', 301);
  const { updater, applied } = await setup();
  assert.equal((await updater.check()).status, 'updated');
  assert.equal(applied.length, 1);
});

test('rollback restores the previous set and can be undone', async () => {
  serveAll(newerList(bundledText(ROOT, 'easylist'), NEWER, ['||updated-marker.example^']));
  const { updater, applied, cacheDir } = await setup();
  await updater.check();
  const reverted = await updater.revert();
  assert.equal(reverted.status, 'reverted', reverted.detail);
  assert.equal(applied.at(-1)!.balanced.shield.decide(script(MARKER)).action, 'allow');
  assert.deepEqual(applied.at(-1)!.balanced.status.lists.map((list) => list.origin), ['bundled', 'bundled', 'bundled']);
  assert.deepEqual((JSON.parse(fs.readFileSync(path.join(cacheDir, MANIFEST), 'utf8')) as { lists: unknown[] }).lists, []);
  const restarted = await initializeShield(ROOT, () => assert.fail('must load'), { cacheDir });
  assert.equal(restarted?.shield.decide(script(MARKER)).action, 'allow');
  // The update stays available as the "previous" set.
  assert.equal((await updater.revert()).status, 'reverted');
  assert.equal(applied.at(-1)!.balanced.shield.decide(script(MARKER)).action, 'block');
});

test('a damaged cache falls back to the previous set or the bundled lists, never to no protection', async () => {
  serveAll(newerList(bundledText(ROOT, 'easylist'), NEWER, ['||updated-marker.example^']));
  const { updater, cacheDir } = await setup();
  await updater.check();
  const manifest = JSON.parse(fs.readFileSync(path.join(cacheDir, MANIFEST), 'utf8')) as { lists: { sha256: string }[] };
  fs.appendFileSync(path.join(cacheDir, `${manifest.lists[0]!.sha256}.txt`), '\n||tampered.example^\n');
  const tampered = await initializeShield(ROOT, () => assert.fail('must stay protected'), { cacheDir });
  assert.match(tampered?.cacheNotice ?? '', /Downloaded filter lists could not be used \(EasyList: cached file failed its SHA-256 check\)\. The bundled lists are in use\./);
  assert.equal(tampered?.status.state, 'active');
  assert.equal(tampered?.shield.decide(script('https://securepubads.g.doubleclick.net/tag/js/gpt.js')).action, 'block');
  for (const garbage of ['not json', JSON.stringify({ schema: 1, updatedAt: '', lists: [{ name: '../../evil', version: NEWER, sha256: 'a'.repeat(64), fetchedAt: '' }] }),
    JSON.stringify({ schema: 1, updatedAt: '', lists: [{ name: 'easylist', version: NEWER, sha256: '../../../Windows/win', fetchedAt: '' }] })]) {
    fs.writeFileSync(path.join(cacheDir, MANIFEST), garbage);
    fs.rmSync(path.join(cacheDir, PREVIOUS_MANIFEST), { force: true });
    const fallback = await initializeShield(ROOT, () => assert.fail('must stay protected'), { cacheDir });
    assert.match(fallback?.cacheNotice ?? '', /could not be used .*The bundled lists are in use\./);
    assert.deepEqual(fallback?.status.lists.map((list) => list.origin), ['bundled', 'bundled', 'bundled']);
  }
});

test('a bundled list newer than the cached one wins silently', async () => {
  const cacheDir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-lists-')), 'filters');
  const cache = new FilterCache(cacheDir);
  const old = newerList(bundledText(ROOT, 'easylist'), '200001010000');
  const sha256 = cache.storeList(Buffer.from(old));
  cache.commit({ schema: 1, updatedAt: '2000-01-01T00:00:00.000Z', lists: [{ name: 'easylist', version: '200001010000', sha256, fetchedAt: '' }] },
    { schema: 1, updatedAt: '', lists: [] });
  const startup = await initializeShield(ROOT, () => assert.fail('must load'), { cacheDir });
  assert.equal(startup?.cacheNotice, '');
  assert.deepEqual(startup?.status.lists.map((list) => list.origin), ['bundled', 'bundled', 'bundled']);
});

test('BUG-143: uBlock filters updates by its Last modified date, from its own host, and its scripts apply', async () => {
  const ublock = bundledText(ROOT, 'ublock-filters').replace(/^! Last modified: .*$/m, '! Last modified: Thu, 31 Dec 2099 23:59:41 +0000');
  serveAll();
  server.serve(UBLOCK_LIST_PATH, `${ublock}\n||ublock-marker.example^\nnews.example##+js(nowoif)\n`);
  server.requests.length = 0;
  const { updater, applied, cacheDir } = await setup();
  const state = await updater.check();
  assert.equal(state.status, 'updated', state.detail);
  assert.match(state.detail, /^Updated uBlock filters 2099-12-31 23:59 UTC\./);
  assert.ok(server.requests.includes(UBLOCK_LIST_PATH));
  assert.equal(applied[0]!.balanced.shield.decide(script('https://ublock-marker.example/a.js')).action, 'block');
  assert.equal(applied[0]!.strict?.shield.decide(script('https://ublock-marker.example/a.js')).action, 'block');
  assert.ok(applied[0]!.balanced.shield.scriptletsFor('https://news.example/').calls.some((call) => call.name === 'nowoif'));
  const manifest = JSON.parse(fs.readFileSync(path.join(cacheDir, MANIFEST), 'utf8')) as { lists: { name: string; version: string }[] };
  assert.deepEqual(manifest.lists.map((entry) => `${entry.name}@${entry.version}`), ['ublock-filters@209912312359']);
  const restarted = await initializeShield(ROOT, () => assert.fail('must load'), { cacheDir });
  assert.equal(restarted?.cacheNotice, '');
  assert.deepEqual(restarted?.status.lists.map((list) => `${list.title}:${list.origin}`), ['EasyList:bundled', 'EasyPrivacy:bundled', 'uBlock filters:downloaded']);
});

test('updates are refused while Shield is unprotected or another check is running', async () => {
  serveAll();
  const { updater: off } = await setup({ available: false });
  assert.equal((await off.check()).status, 'idle');
  assert.match(off.state.detail, /unavailable while Horizon Shield is off/);
  const { updater } = await setup();
  const first = updater.check();
  assert.equal(updater.state.status, 'checking');
  assert.equal((await updater.check()).status, 'checking');
  assert.equal((await first).status, 'current');
});
