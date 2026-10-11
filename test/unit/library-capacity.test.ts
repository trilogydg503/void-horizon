/** BUG-050: valid libraries must survive ordinary saves, imports, backups and restart. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { BookmarkStore, BOOKMARKS_FILE, BOOKMARKS_BACKUP, MAX_BOOKMARKS } from '../../src/main/bookmarks';
import { HistoryStore, HISTORY_FILE, MAX_HISTORY } from '../../src/main/history';
import { writeJsonAtomic } from '../../src/main/json-file';

const now = 1_800_000_000_000;
// Quotes/backslashes, multi-byte Unicode and lone surrogates exercise JSON/UTF-8 accounting.
const title = '\ud800😀"\\'.repeat(75);
const url = (index: number): string => `https://capacity.example/${index}?q=${'x'.repeat(1980)}`;
const directory = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'void-library-capacity-'));

test('bounded atomic writes reject UTF-8/JSON expansion before changing the main file or its backup', () => {
  const root = directory();
  try {
    const file = path.join(root, 'main.json'); const backup = path.join(root, 'backup.json');
    fs.writeFileSync(file, 'existing main'); fs.writeFileSync(backup, 'existing backup');
    assert.throws(() => writeJsonAtomic(file, { schema: 1, title }, backup, 400), /reader size limit/);
    assert.equal(fs.readFileSync(file, 'utf8'), 'existing main');
    assert.equal(fs.readFileSync(backup, 'utf8'), 'existing backup');
    assert.deepEqual(fs.readdirSync(root).sort(), ['backup.json', 'main.json']);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('BUG-050: 5000 valid bookmarks survive toggle saves, restart and backup recovery above the old 4 MiB cap', () => {
  const root = directory();
  try {
    const entries = Array.from({ length: MAX_BOOKMARKS - 1 }, (_, index) => ({ url: url(index), title, addedAt: now }));
    fs.writeFileSync(path.join(root, BOOKMARKS_FILE), JSON.stringify({ schema: 1, bookmarks: entries }));
    const store = BookmarkStore.open(root);
    assert.equal(store.size, entries.length);
    assert.equal(store.toggle(url(MAX_BOOKMARKS), title, now), true);
    assert.equal(store.persistent, true);
    assert.ok(fs.statSync(path.join(root, BOOKMARKS_FILE)).size > 4 * 1024 * 1024);
    assert.equal(BookmarkStore.open(root).size, MAX_BOOKMARKS);
    // An ordinary removal must keep the full previous valid file as a usable backup.
    store.remove(store.list()[0]!.id);
    assert.ok(fs.statSync(path.join(root, BOOKMARKS_BACKUP)).size > 4 * 1024 * 1024);
    fs.writeFileSync(path.join(root, BOOKMARKS_FILE), 'damaged fixture');
    assert.equal(BookmarkStore.open(root).size, MAX_BOOKMARKS);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('BUG-050: all-or-nothing import uses the same supported capacity as ordinary bookmarks', () => {
  const root = directory();
  try {
    const store = BookmarkStore.open(root);
    const entries = Array.from({ length: MAX_BOOKMARKS }, (_, index) => ({ url: url(index), title }));
    assert.equal(store.importEntries(entries, now), MAX_BOOKMARKS);
    assert.equal(BookmarkStore.open(root).size, MAX_BOOKMARKS);
    assert.throws(() => store.importEntries([{ url: 'https://excess.example/', title: 'excess' }], now), /5000/);
    assert.equal(BookmarkStore.open(root).size, MAX_BOOKMARKS);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('BUG-050: 5000 long history entries survive a real writer flush and restart above the old 8 MiB cap', () => {
  const root = directory();
  const store = HistoryStore.open(root, () => now);
  try {
    for (let index = 0; index < MAX_HISTORY; index++) store.record(index, url(index), title);
    store.title(MAX_HISTORY - 1, 'updated ' + title);
    store.flush();
    assert.equal(store.persistent, true);
    assert.ok(fs.statSync(path.join(root, HISTORY_FILE)).size > 8 * 1024 * 1024);
    const reopened = HistoryStore.open(root, () => now);
    assert.equal(reopened.size, MAX_HISTORY);
    assert.match(reopened.search('', 1)[0]!.title, /^updated /);
  } finally { store.flush(); fs.rmSync(root, { recursive: true, force: true }); }
});
