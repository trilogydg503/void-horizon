import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { loadBaseline } from '../../src/main/shield/baseline';
import { initializeShield } from '../../src/main/shield/startup';

const ROOT = path.join(__dirname, '..', '..', '..');
const LIST = '[Adblock Plus 2.0]\n! Title: Fixture\n||ads.example^\n';

/** A synthetic baseline in a fresh temporary root. */
function fixtureRoot(list = LIST, entry: Record<string, unknown> = {}): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-baseline-'));
  const directory = path.join(root, 'assets', 'filters');
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'fixture.txt'), list);
  const provenance = { schema: 1, lists: [{
    name: 'fixture', title: 'Fixture', file: 'fixture.txt', url: 'https://lists.example/fixture.txt',
    version: '202601010000', lastModified: '1 Jan 2026 00:00 UTC',
    sha256: createHash('sha256').update(LIST).digest('hex'),
    license: 'test', attribution: 'test', ...entry,
  }] };
  fs.writeFileSync(path.join(directory, 'PROVENANCE.json'), JSON.stringify(provenance));
  return root;
}

const page = { origin: 'https://news.example', parent: null };
const request = (url: string, resourceType: Electron.OnBeforeRequestListenerDetails['resourceType']): Electron.OnBeforeRequestListenerDetails =>
  ({ id: 1, url, method: 'GET', resourceType, referrer: '', timestamp: 0, uploadData: [], webContentsId: 2, frame: page } as unknown as Electron.OnBeforeRequestListenerDetails);

test('bundled baseline verifies offline and blocks real-world trackers, not first-party content', async () => {
  const startup = await initializeShield(ROOT, () => assert.fail('a valid baseline must not ask to browse unprotected'));
  assert.ok(startup);
  assert.equal(startup.status.state, 'active');
  assert.deepEqual(startup.status.lists.map((list) => list.title), ['EasyList', 'EasyPrivacy', 'uBlock filters']);
  for (const list of startup.status.lists) assert.match(list.version, /^\d{12}$/);
  assert.equal(startup.shield.decide(request('https://www.googletagmanager.com/gtag/js?id=G-1', 'script')).action, 'block');
  assert.equal(startup.shield.decide(request('https://securepubads.g.doubleclick.net/tag/js/gpt.js', 'script')).action, 'block');
  assert.equal(startup.shield.decide(request('https://news.example/static/app.js', 'script')).action, 'allow');
  assert.equal(startup.shield.decide(request('https://news.example/images/photo.jpg', 'image')).action, 'allow');
  assert.equal(startup.status.mode, 'balanced');
  assert.equal(startup.status.strictAvailable, true);
  assert.ok(startup.strict);
  assert.deepEqual(startup.strict.status.lists.map((list) => list.title), ['EasyList', 'EasyPrivacy', "Fanboy's Annoyance List", 'uBlock filters']);
  const annoyance = request('https://news.example/newsletterpopup.js', 'script');
  assert.equal(startup.shield.decide(annoyance).action, 'allow');
  assert.equal(startup.strict.shield.decide(annoyance).action, 'block');
  assert.equal(startup.strict.shield.decide(request('https://www.googletagmanager.com/gtag/js?id=G-1', 'script')).action, 'block');
  assert.equal(startup.strict.shield.decide(request('https://news.example/static/app.js', 'script')).action, 'allow');
  assert.equal(startup.shield.cosmeticsFor('https://news.example/', { classes: ['js-cookie-light'], hrefs: [], ids: ['oneSignalBell'] }).styles, '');
  assert.match(startup.strict.shield.cosmeticsFor('https://news.example/', { classes: ['js-cookie-light'], hrefs: [], ids: ['oneSignalBell'] }).styles, /js-cookie-light/);
});

test('a valid synthetic baseline loads with its provenance', async () => {
  const result = await loadBaseline(fixtureRoot());
  assert.ok(result.ok);
  assert.equal(result.sources[0]?.text, LIST);
  assert.equal(result.lists[0]?.version, '202601010000');
});

test('a modified list fails its SHA-256 check', async () => {
  const result = await loadBaseline(fixtureRoot(`${LIST}@@||ads.example^\n`));
  assert.equal(result.ok, false);
  assert.match(result.ok ? '' : result.error, /SHA-256 mismatch/);
});

test('provenance cannot point outside assets/filters', async () => {
  for (const file of ['../../package.json', 'sub/fixture.txt', 'C:\\fixture.txt', 'fixture.json']) {
    const result = await loadBaseline(fixtureRoot(LIST, { file }));
    assert.equal(result.ok, false, file);
    assert.match(result.ok ? '' : result.error, /invalid "file"/);
  }
});

test('missing provenance, oversized lists and non-lists are explicit errors', async () => {
  const missing = fixtureRoot();
  fs.rmSync(path.join(missing, 'assets', 'filters', 'PROVENANCE.json'));
  const noProvenance = await loadBaseline(missing);
  assert.match(noProvenance.ok ? '' : noProvenance.error, /PROVENANCE\.json is missing/);
  const oversized = await loadBaseline(fixtureRoot(), { maxBytes: 8 });
  assert.match(oversized.ok ? '' : oversized.error, /exceeds/);
  const html = '<html>not a list</html>';
  const notList = await loadBaseline(fixtureRoot(html, { sha256: createHash('sha256').update(html).digest('hex') }));
  assert.match(notList.ok ? '' : notList.error, /not a filter list/);
});

test('corrupt optional Strict filters preserve Balanced protection and explain unavailability', async () => {
  const root = fixtureRoot();
  const file = path.join(root, 'assets/filters/PROVENANCE.json');
  const provenance = JSON.parse(fs.readFileSync(file, 'utf8')) as { lists: Record<string, unknown>[] };
  provenance.lists.push({ ...provenance.lists[0], name: 'annoyance', title: 'Annoyance', file: 'annoyance.txt', mode: 'strict' });
  fs.writeFileSync(file, JSON.stringify(provenance));
  // Absent and tampered optional assets must never require dropping a good base.
  for (const optional of [undefined, `${LIST}tampered`]) {
    if (optional !== undefined) fs.writeFileSync(path.join(root, 'assets/filters/annoyance.txt'), optional);
    const startup = await initializeShield(root, () => assert.fail('Balanced is healthy'));
    assert.ok(startup);
    assert.equal(startup.status.state, 'active');
    assert.equal(startup.status.mode, 'balanced');
    assert.equal(startup.status.strictAvailable, false);
    assert.equal(startup.strict, undefined);
    assert.ok(startup.status.strictError);
    assert.equal(startup.shield.decide(request('https://ads.example/ad.js', 'script')).action, 'block');
  }
});

test('a failed baseline never silently starts unprotected', async () => {
  const broken = fixtureRoot(`${LIST}tampered\n`);
  let asked = '';
  const declined = await initializeShield(broken, (error) => { asked = error; return false; });
  assert.equal(declined, undefined);
  assert.match(asked, /SHA-256 mismatch/);
  const accepted = await initializeShield(broken, () => true);
  assert.ok(accepted);
  assert.equal(accepted.status.state, 'unprotected');
  assert.deepEqual(accepted.status.lists, []);
  assert.match(accepted.status.detail, /SHA-256 mismatch/);
});
