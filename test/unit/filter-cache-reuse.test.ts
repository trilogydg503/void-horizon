/** BUG-063: observe reads and atomic replacement in disposable cache directories. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { MAX_LIST_BYTES } from '../../src/main/shield/baseline';
import { FilterCache } from '../../src/main/shield/filter-cache';

const incoming = Buffer.from('[Adblock Plus 2.0]\n! synthetic cache fixture\n||ads.example^\n');
const sha256 = createHash('sha256').update(incoming).digest('hex');

function fixture(t: TestContext): { root: string; target: string; cache: FilterCache } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-cache-reuse-'));
  t.after(() => { t.mock.restoreAll(); fs.rmSync(root, { recursive: true, force: true }); });
  return { root, target: path.join(root, `${sha256}.txt`), cache: new FilterCache(root) };
}

function observe(t: TestContext, target: string): { reads: string[]; replacements: string[] } {
  const read = fs.readFileSync.bind(fs);
  const rename = fs.renameSync.bind(fs);
  const reads: string[] = [];
  const replacements: string[] = [];
  t.mock.method(fs, 'readFileSync', (...args: Parameters<typeof fs.readFileSync>): ReturnType<typeof fs.readFileSync> => {
    reads.push(String(args[0]));
    return read(...args);
  });
  t.mock.method(fs, 'renameSync', (from: fs.PathLike, to: fs.PathLike): void => {
    if (String(to) === target) replacements.push(String(from));
    rename(from, to);
  });
  return { reads, replacements };
}

test('BUG-063: an oversized cached file is replaced atomically without reading its bytes', (t) => {
  const { root, target, cache } = fixture(t);
  const handle = fs.openSync(target, 'wx');
  try { fs.ftruncateSync(handle, MAX_LIST_BYTES + 1); } finally { fs.closeSync(handle); }
  const observed = observe(t, target);
  assert.equal(cache.storeList(incoming), sha256);
  assert.deepEqual(observed.reads, [], 'reject oversized metadata before any reuse read');
  assert.equal(observed.replacements.length, 1);
  assert.deepEqual(fs.readFileSync(target), incoming);
  assert.deepEqual(fs.readdirSync(root), [`${sha256}.txt`]);
});

test('BUG-063: valid bytes are reused and bounded corrupt bytes are atomically repaired', (t) => {
  const { target, cache } = fixture(t);
  assert.equal(cache.storeList(incoming), sha256); // Missing file is the ordinary cold-update path.
  const observed = observe(t, target);
  assert.equal(cache.storeList(incoming), sha256);
  assert.deepEqual(observed.reads, [target]);
  assert.deepEqual(observed.replacements, []);
  fs.writeFileSync(target, Buffer.alloc(incoming.length, 0));
  assert.equal(cache.storeList(incoming), sha256);
  assert.equal(observed.replacements.length, 1);
  assert.deepEqual(fs.readFileSync(target), incoming);
});

test('BUG-063: symbolic-link metadata is rejected before reuse reads (portable metadata control)', (t) => {
  const { target, cache } = fixture(t);
  fs.writeFileSync(target, incoming);
  const stat = fs.lstatSync;
  // A file symlink needs Windows developer mode/admin; exercise its lstat result without that dependency.
  t.mock.method(fs, 'lstatSync', (file: fs.PathLike): fs.Stats => {
    const result = stat(file);
    if (String(file) === target) {
      result.isFile = () => false;
      result.isSymbolicLink = () => true;
    }
    return result;
  });
  const observed = observe(t, target);
  assert.equal(cache.storeList(incoming), sha256);
  assert.deepEqual(observed.reads, []);
  assert.equal(observed.replacements.length, 1);
  assert.deepEqual(fs.readFileSync(target), incoming);
});

test('BUG-063: a real directory link is never read or traversed for replacement', (t) => {
  const { root, target, cache } = fixture(t);
  const linked = path.join(root, 'linked-directory');
  fs.mkdirSync(linked);
  fs.writeFileSync(path.join(linked, 'keep.txt'), 'preserve linked content');
  fs.symlinkSync(linked, target, process.platform === 'win32' ? 'junction' : 'dir');
  const observed = observe(t, target);
  // Windows can refuse replacing a directory junction with a file. Fail closed; never delete its target.
  try { assert.equal(cache.storeList(incoming), sha256); }
  catch (error: unknown) {
    assert.ok(['EISDIR', 'EPERM', 'EACCES', 'ENOTDIR'].includes((error as NodeJS.ErrnoException).code ?? ''));
    assert.equal(fs.lstatSync(target).isSymbolicLink(), true);
  }
  assert.deepEqual(observed.reads, []);
  assert.equal(fs.readFileSync(path.join(linked, 'keep.txt'), 'utf8'), 'preserve linked content');
  assert.equal(fs.readdirSync(root).some((name) => name.endsWith('.tmp')), false);
});

test('BUG-063: failed atomic replacement preserves old bytes and removes the temporary file', (t) => {
  const { root, target, cache } = fixture(t);
  const previous = Buffer.from('corrupt cache retained on write failure');
  fs.writeFileSync(target, previous);
  t.mock.method(fs, 'renameSync', (): never => { throw Object.assign(new Error('fixture write denied'), { code: 'EACCES' }); });
  assert.throws(() => cache.storeList(incoming), /fixture write denied/);
  assert.deepEqual(fs.readFileSync(target), previous);
  assert.deepEqual(fs.readdirSync(root), [`${sha256}.txt`]);
});
