import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { checkShare, downloadRelease, readManifest } from '../../src/main/update/share-ops';
import { fakePackage, makeReleaseKey, publishTo, sha256, type ReleaseKey } from '../update/fixtures';

let temp: string; let key: ReleaseKey; let share: string; let root: string; let active: string;
const request = (overrides: Partial<{ installed: string; skip: string; share: string }> = {}): Parameters<typeof downloadRelease>[0] =>
  ({ share, publicKeyPem: key.pem, installed: '0.1.0', skip: '', root, active, ...overrides });
const entries = (): string[] => fs.readdirSync(root).sort();

before(async () => {
  temp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'vh-share-ops-')));
  key = makeReleaseKey(temp);
  share = path.join(temp, 'share'); root = path.join(temp, 'install'); fs.mkdirSync(share); fs.mkdirSync(root);
  const first = await fakePackage(path.join(temp, 'p0'), '0.1.0', key.pem, { 'resources/big.bin': 'unchanged '.repeat(1000) });
  assert.equal(publishTo(share, first, key).status, 0);
  active = path.join(root, 'app-0.1.0'); fs.cpSync(first, active, { recursive: true });
  const second = await fakePackage(path.join(temp, 'p1'), '0.1.1', key.pem, { 'resources/big.bin': 'unchanged '.repeat(1000), 'resources/new.txt': 'new' });
  assert.equal(publishTo(share, second, key).status, 0);
});
after(() => { fs.rmSync(temp, { recursive: true, force: true }); });

test('check offers only a strictly newer, verified version that was not rolled back', async () => {
  assert.deepEqual(await checkShare(request()), { kind: 'newer', version: '0.1.1', electron: '44.9.3', bytes: (await readManifest(share, key.pem)).files.reduce((sum, file) => sum + file.size, 0) });
  assert.deepEqual(await checkShare(request({ installed: '0.1.1' })), { kind: 'current', latest: '0.1.1' });
  assert.deepEqual(await checkShare(request({ installed: '0.2.0' })), { kind: 'current', latest: '0.1.1' });
  assert.deepEqual(await checkShare(request({ skip: '0.1.1' })), { kind: 'skipped', version: '0.1.1' });
  await assert.rejects(checkShare(request({ share: path.join(temp, 'nowhere') })), /has no latest\.json/);
});

test('a tampered or re-signed-by-a-stranger manifest is refused even after the publish-race retry', async () => {
  const latest = path.join(share, 'latest.json'); const good = fs.readFileSync(latest);
  try {
    fs.writeFileSync(latest, good.toString().replace('"0.1.1"', '"0.1.9"'));
    const started = Date.now();
    await assert.rejects(checkShare(request()), /not signed with this installation's release key/);
    assert.ok(Date.now() - started >= 1900, 'one delayed retry before refusing');
  } finally { fs.writeFileSync(latest, good); }
  const stranger = makeReleaseKey(path.join(temp, 'stranger'));
  await assert.rejects(checkShare({ ...request(), publicKeyPem: stranger.pem }), /not signed/);
});

test('BUG-097: share copies stop at the signed size before writing excess bytes', async (context) => {
  const blob = path.join(share, 'releases', '0.1.1', 'resources', 'new.txt');
  const good = fs.readFileSync(blob);
  const original = fs.createReadStream;
  let readBytes = 0;
  context.mock.method(fs, 'createReadStream', (...args: Parameters<typeof fs.createReadStream>) => {
    const stream = original(...args);
    if (args[0] === blob) stream.on('data', (chunk) => { readBytes += chunk.length; });
    return stream;
  });
  try {
    fs.writeFileSync(blob, Buffer.alloc(2 * 1024 * 1024, 65));
    await assert.rejects(downloadRelease(request(), () => undefined), /does not match the signed release/);
    assert.ok(readBytes <= 128 * 1024, `read ${readBytes} bytes for a signed ${good.length}-byte file`);
    assert.deepEqual(entries(), ['app-0.1.0'], 'oversized copy leaves no staging or new app folder');
  } finally { fs.writeFileSync(blob, good); }
});

test('BUG-097: reused local bytes are verified as copied, even if changed after their reuse hash', async (context) => {
  const local = path.join(active, 'resources', 'big.bin'); const good = fs.readFileSync(local);
  const original = fs.createReadStream; let changed = false;
  context.mock.method(fs, 'createReadStream', (...args: Parameters<typeof fs.createReadStream>) => {
    const stream = original(...args);
    if (args[0] === local && !changed) stream.once('end', () => {
      changed = true; fs.writeFileSync(local, Buffer.alloc(good.length, 66));
    });
    return stream;
  });
  try {
    await assert.rejects(downloadRelease(request(), () => undefined), /big\.bin.*does not match the signed release/);
    assert.equal(changed, true, 'the local file changed after its reuse hash');
    assert.deepEqual(entries(), ['app-0.1.0'], 'changed local bytes never become a ready version');
  } finally { fs.writeFileSync(local, good); }
});

test('download reuses identical local files, streams the rest, verifies everything and refuses tampering', async () => {
  const blob = path.join(share, 'releases', '0.1.1', 'resources', 'new.txt'); const good = fs.readFileSync(blob);
  // Same length: only the hash can tell (a size check alone would also catch a longer file).
  fs.writeFileSync(blob, 'NEW');
  await assert.rejects(downloadRelease(request(), () => undefined), /resources\/new\.txt.*does not match the signed release/);
  assert.deepEqual(entries(), ['app-0.1.0'], 'no staging folder or partial app folder is left');
  fs.writeFileSync(blob, 'evil');
  await assert.rejects(downloadRelease(request(), () => undefined), /resources\/new\.txt.*does not match the signed release/);
  assert.deepEqual(entries(), ['app-0.1.0'], 'no staging folder or partial app folder is left');
  fs.rmSync(blob);
  await assert.rejects(downloadRelease(request(), () => undefined), /share is missing resources\/new\.txt/);
  fs.writeFileSync(blob, good);

  fs.mkdirSync(path.join(root, 'staging-0123456789abcdef')); fs.mkdirSync(path.join(root, 'staging-keep-me'));
  const progress: number[] = [];
  const result = await downloadRelease(request(), (done, total) => progress.push(done / total));
  assert.equal(result.version, '0.1.1');
  assert.ok(result.reused >= 2 && result.copied >= 3, JSON.stringify(result));
  assert.equal(progress.at(-1), 1);
  assert.deepEqual(entries(), ['app-0.1.0', 'app-0.1.1', 'staging-keep-me'], 'only our own stale staging names are removed');
  for (const file of (await readManifest(share, key.pem)).files) assert.equal(sha256(path.join(root, 'app-0.1.1', ...file.path.split('/'))), file.sha256);

  const again = await downloadRelease(request(), () => undefined);
  assert.deepEqual(again, { version: '0.1.1', reused: (await readManifest(share, key.pem)).files.length, copied: 0 });
  // BUG-157: a kept copy that no longer matches (changed on disk, or half deleted) is set aside and copied again.
  fs.writeFileSync(path.join(root, 'app-0.1.1', 'resources', 'new.txt'), 'changed on disk');
  fs.rmSync(path.join(root, 'app-0.1.1', 'locales'), { recursive: true });
  const recopied = await downloadRelease(request(), () => undefined);
  assert.equal(recopied.version, '0.1.1'); assert.ok(recopied.copied >= 1, JSON.stringify(recopied));
  for (const file of (await readManifest(share, key.pem)).files) assert.equal(sha256(path.join(root, 'app-0.1.1', ...file.path.split('/'))), file.sha256);
  assert.deepEqual(entries(), ['app-0.1.0', 'app-0.1.1', 'staging-keep-me'], 'the set-aside copy is removed with the other leftovers');
  await assert.rejects(downloadRelease(request({ installed: '0.1.1' }), () => undefined), /not newer than 0\.1\.1; nothing was downloaded/);
  await assert.rejects(downloadRelease(request({ skip: '0.1.1' }), () => undefined), /rolled back or did not start/);
});
