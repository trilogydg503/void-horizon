/** BUG-049: startup retention must reach disk, including an otherwise idle close. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { HISTORY_DAYS, HISTORY_FILE, HistoryStore, MAX_HISTORY } from '../../src/main/history';

const DAY = 86400000;
const now = 200 * DAY;
const expired = { url: 'https://expired.example/', title: 'Expired fixture', visitedAt: now - (HISTORY_DAYS + 1) * DAY };
const recent = { url: 'https://recent.example/', title: 'Recent fixture', visitedAt: now };
const folder = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'void-history-retention-'));
const save = (file: string, entries: unknown[], schema = 1): void => fs.writeFileSync(file, JSON.stringify({ schema, entries }));
const read = (file: string): { entries: typeof recent[] } => JSON.parse(fs.readFileSync(file, 'utf8')) as { entries: typeof recent[] };

test('BUG-049: startup removes expired visits from disk before any new visit or idle close', () => {
  const root = folder(); const file = path.join(root, HISTORY_FILE);
  try {
    const boundary = { ...recent, url: 'https://boundary.example/', visitedAt: now - HISTORY_DAYS * DAY };
    save(file, [expired, boundary, recent]);
    const history = HistoryStore.open(root, () => now);
    assert.equal(history.size, 2);
    assert.deepEqual(read(file).entries, [boundary, recent]);
    history.flush();
    assert.deepEqual(read(file).entries, [boundary, recent]);
    assert.deepEqual(fs.readdirSync(root), [HISTORY_FILE]);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('BUG-049: excess valid history is saved in visit order with only the latest 5000 retained', () => {
  const root = folder(); const file = path.join(root, HISTORY_FILE);
  try {
    const entries = Array.from({ length: MAX_HISTORY + 10 }, (_, index) => ({ ...recent, url: `https://count.example/${index}`, visitedAt: now - DAY + index }));
    save(file, [...entries].reverse());
    const history = HistoryStore.open(root, () => now);
    history.flush();
    assert.equal(history.size, MAX_HISTORY);
    assert.deepEqual(read(file).entries, entries.slice(10));
    assert.equal(HistoryStore.open(root, () => now).size, MAX_HISTORY);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('BUG-049: failed startup pruning preserves original bytes, explains disk retention and retries on idle flush', () => {
  const root = folder(); const file = path.join(root, HISTORY_FILE);
  const blocked = `${file}.${process.pid}.tmp`;
  try {
    save(file, [expired, recent]); const original = fs.readFileSync(file);
    fs.mkdirSync(blocked);
    const history = HistoryStore.open(root, () => now);
    assert.equal(history.size, 1);
    assert.equal(history.persistent, false);
    assert.match(history.notice, /may remain on disk/);
    assert.deepEqual(fs.readFileSync(file), original);
    fs.rmdirSync(blocked);
    history.flush();
    assert.equal(history.persistent, true);
    assert.equal(history.notice, '');
    assert.deepEqual(read(file).entries, [recent]);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('BUG-049: invalid-entry repair remains pending after a failed write and retries without browsing', () => {
  const root = folder(); const file = path.join(root, HISTORY_FILE);
  const blocked = `${file}.${process.pid}.tmp`;
  try {
    save(file, [recent, { ...recent, url: 'javascript:alert(1)' }]);
    fs.mkdirSync(blocked);
    const history = HistoryStore.open(root, () => now);
    assert.equal(history.persistent, false);
    fs.rmdirSync(blocked);
    history.flush();
    assert.equal(history.persistent, true);
    assert.deepEqual(read(file).entries, [recent]);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('startup leaves an already-retained file and a newer schema byte-for-byte untouched', () => {
  const root = folder(); const file = path.join(root, HISTORY_FILE);
  try {
    save(file, [recent]); const valid = fs.readFileSync(file);
    HistoryStore.open(root, () => now).flush();
    assert.deepEqual(fs.readFileSync(file), valid);
    save(file, [expired, recent], 99); const future = fs.readFileSync(file);
    const history = HistoryStore.open(root, () => now);
    history.record(1, recent.url); history.flush(); history.clear();
    assert.equal(history.persistent, false);
    assert.deepEqual(fs.readFileSync(file), future);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
