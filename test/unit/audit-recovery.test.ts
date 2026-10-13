/** 2026-10-12 audit: disk privacy recovery and bounded filter-cache metadata. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { HISTORY_FILE, HistoryStore } from '../../src/main/history';
import { FilterCache, MANIFEST, PREVIOUS_MANIFEST } from '../../src/main/shield/filter-cache';

const temporary = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'void-audit-recovery-'));
const aside = 'history.unreadable-20261012T120000000Z.json';

for (const failedName of [HISTORY_FILE, aside]) {
  test(`BUG-060: failed Clear history deletion of ${failedName} retries at idle flush`, (t) => {
    const root = temporary();
    const file = path.join(root, HISTORY_FILE);
    fs.writeFileSync(file, JSON.stringify({ schema: 1, entries: [{ url: 'https://old.example/', title: 'Old visit', visitedAt: Date.now() }] }));
    fs.writeFileSync(path.join(root, aside), 'synthetic damaged history');
    const history = HistoryStore.open(root);
    const remove = fs.rmSync.bind(fs);
    let denied = true;
    t.mock.method(fs, 'rmSync', (target: fs.PathLike, options?: fs.RmOptions): void => {
      if (denied && path.basename(String(target)) === failedName) throw Object.assign(new Error('fixture denied'), { code: 'EACCES' });
      remove(target, options);
    });
    try {
      history.clear();
      assert.equal(history.size, 0);
      assert.match(history.notice, /could not be fully deleted/);
      denied = false;
      history.flush();
      assert.equal(fs.existsSync(file), false, 'cleared history must not return on restart');
      assert.equal(fs.existsSync(path.join(root, aside)), false, 'damaged copies must also be retried');
      assert.equal(history.notice, '');
      assert.equal(HistoryStore.open(root).size, 0);
    } finally { t.mock.restoreAll(); remove(root, { recursive: true, force: true }); }
  });
}

test('BUG-060: a new visit after a failed Clear is kept while old disk visits and copies are removed', (t) => {
  const root = temporary(); const remove = fs.rmSync.bind(fs);
  const history = HistoryStore.open(root);
  history.record(1, 'https://old.example/'); history.flush();
  fs.writeFileSync(path.join(root, aside), 'synthetic damaged history');
  let denied = true;
  t.mock.method(fs, 'rmSync', (target: fs.PathLike, options?: fs.RmOptions): void => {
    if (denied && path.basename(String(target)) === aside) throw Object.assign(new Error('fixture denied'), { code: 'EACCES' });
    remove(target, options);
  });
  try {
    history.clear(); history.record(2, 'https://new.example/');
    denied = false; history.flush();
    assert.equal(fs.existsSync(path.join(root, aside)), false);
    assert.deepEqual(HistoryStore.open(root).search('', 10).map((visit) => visit.url), ['https://new.example/']);
  } finally { t.mock.restoreAll(); history.flush(); remove(root, { recursive: true, force: true }); }
});

test('BUG-061: oversized current and previous filter manifests are rejected before their bytes are read', (t) => {
  const root = temporary(); const read = fs.readFileSync.bind(fs);
  const oversized = JSON.stringify({ schema: 1, updatedAt: '', lists: [] }) + ' '.repeat(128 * 1024);
  fs.writeFileSync(path.join(root, MANIFEST), oversized);
  fs.writeFileSync(path.join(root, PREVIOUS_MANIFEST), oversized);
  const reads: string[] = [];
  t.mock.method(fs, 'readFileSync', (...args: Parameters<typeof fs.readFileSync>): ReturnType<typeof fs.readFileSync> => {
    reads.push(String(args[0])); return read(...args);
  });
  try {
    const cache = new FilterCache(root);
    const loaded = cache.load([]);
    assert.match(loaded.notice, /bundled lists are in use/);
    assert.deepEqual(reads, [], 'size must be checked before reading either manifest');
    assert.throws(() => cache.previous([]), /size limit/);
  } finally { t.mock.restoreAll(); fs.rmSync(root, { recursive: true, force: true }); }
});
