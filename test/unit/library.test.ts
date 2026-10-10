import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { BOOKMARKS_BACKUP, BOOKMARKS_FILE, BookmarkStore, libraryTitle, libraryUrl, MAX_BOOKMARKS } from '../../src/main/bookmarks';
import { HISTORY_DAYS, HISTORY_FILE, HistoryStore, MAX_HISTORY, SAVE_DELAY_MS } from '../../src/main/history';

const folder = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-library-'));
const json = (file: string): unknown => JSON.parse(fs.readFileSync(file, 'utf8'));
const DAY = 24 * 60 * 60 * 1000;

test('library URLs are HTTP(S) without credentials; titles are sanitized and bounded', () => {
  assert.equal(libraryUrl('https://example.com/a?b=1#c'), 'https://example.com/a?b=1#c');
  assert.equal(libraryUrl('http://Example.COM'), 'http://example.com/');
  for (const refused of ['about:blank', 'file:///C:/Windows/win.ini', 'javascript:alert(1)', 'data:text/html,x', 'void://browser/index.html',
    'https://user:pass@example.com/', `https://example.com/${'a'.repeat(2048)}`, 'not a url'])
    assert.equal(libraryUrl(refused), undefined, refused);
  assert.equal(libraryTitle('  Hello\u0000\u202eWorld \n\t ', 'https://x.test/'), 'Hello World');
  assert.equal(libraryTitle('', 'https://x.test/'), 'https://x.test/');
  assert.equal([...libraryTitle('x'.repeat(1000), 'https://x.test/')].length, 300);
});

test('bookmarks toggle, persist atomically with a backup, and survive a restart', () => {
  const directory = folder();
  const store = BookmarkStore.open(directory);
  assert.equal(store.notice, '');
  assert.deepEqual(fs.readdirSync(directory), []);
  assert.equal(store.toggle('https://example.com/', '<img src=x onerror=alert(1)> Example', 1000), true);
  assert.equal(store.toggle('https://bbc.co.uk/news', 'News', 2000), true);
  assert.equal(store.has('https://example.com/'), true);
  assert.deepEqual(json(path.join(directory, BOOKMARKS_FILE)), { schema: 1, bookmarks: [
    { url: 'https://example.com/', title: '<img src=x onerror=alert(1)> Example', addedAt: 1000 },
    { url: 'https://bbc.co.uk/news', title: 'News', addedAt: 2000 }] });
  assert.equal(store.toggle('https://example.com/', 'ignored'), false);
  assert.equal((json(path.join(directory, BOOKMARKS_BACKUP)) as { bookmarks: unknown[] }).bookmarks.length, 2);
  const reopened = BookmarkStore.open(directory);
  assert.deepEqual(reopened.list().map((item) => item.url), ['https://bbc.co.uk/news']);
  assert.equal(reopened.notice, '');
  reopened.remove(reopened.list()[0]!.id);
  assert.equal(BookmarkStore.open(directory).size, 0);
  assert.throws(() => reopened.toggle('file:///C:/secret.txt', 'x'), /Only HTTP and HTTPS/);
  assert.throws(() => reopened.toggle('https://user:pw@example.com/', 'x'), /without credentials/);
  assert.throws(() => reopened.remove(999), /Unknown bookmark/);
});

test('hostile or invalid saved bookmarks are dropped and the original is kept aside', () => {
  const directory = folder();
  fs.writeFileSync(path.join(directory, BOOKMARKS_FILE), JSON.stringify({ schema: 1, extra: true, bookmarks: [
    { url: 'https://example.com/', title: 'Good', addedAt: 1 },
    { url: 'javascript:alert(1)', title: 'Script', addedAt: 1 },
    { url: 'file:///C:/Windows/win.ini', title: 'File', addedAt: 1 },
    { url: 'https://example.com/', title: 'Duplicate', addedAt: 1 },
    { url: 'https://a.test/', title: 'Bad\u0000title', addedAt: 1 },
    { url: 'https://b.test/', title: 'Bad time', addedAt: -5 },
    'not an object'] }));
  const store = BookmarkStore.open(directory);
  assert.deepEqual(store.list().map((item) => item.title), ['Good']);
  assert.match(store.notice, /^7 invalid or excess bookmark\(s\) were ignored\. The original file was kept as bookmarks\.repaired-/);
  assert.equal(fs.readdirSync(directory).filter((name) => name.startsWith('bookmarks.repaired-')).length, 1);
  assert.equal((json(path.join(directory, BOOKMARKS_FILE)) as { bookmarks: unknown[] }).bookmarks.length, 1);
});

test('unreadable bookmarks restore the backup, else start empty; a newer schema is left untouched', () => {
  const directory = folder();
  const store = BookmarkStore.open(directory);
  store.toggle('https://one.test/', 'One'); store.toggle('https://two.test/', 'Two');
  fs.writeFileSync(path.join(directory, BOOKMARKS_FILE), '{"schema":1,"bookmarks":[');
  const restored = BookmarkStore.open(directory);
  assert.deepEqual(restored.list().map((item) => item.title), ['One']);
  assert.match(restored.notice, /could not be read \(not valid UTF-8 JSON\)\. The previous saved copy was restored\. The unreadable file was kept as bookmarks\.unreadable-/);
  const empty = folder();
  fs.writeFileSync(path.join(empty, BOOKMARKS_FILE), 'garbage');
  assert.match(BookmarkStore.open(empty).notice, /no usable backup exists\. The bookmark list is empty\./);
  const newer = folder();
  const future = JSON.stringify({ schema: 2, folders: [] });
  fs.writeFileSync(path.join(newer, BOOKMARKS_FILE), future);
  const read = BookmarkStore.open(newer);
  assert.equal(read.persistent, false);
  read.toggle('https://x.test/', 'X');
  assert.equal(fs.readFileSync(path.join(newer, BOOKMARKS_FILE), 'utf8'), future);
});

test('the bookmark count is bounded', () => {
  const directory = folder();
  fs.writeFileSync(path.join(directory, BOOKMARKS_FILE), JSON.stringify({ schema: 1,
    bookmarks: Array.from({ length: MAX_BOOKMARKS }, (_, index) => ({ url: `https://s${index}.test/`, title: `S${index}`, addedAt: index })) }));
  const store = BookmarkStore.open(directory);
  assert.equal(store.size, MAX_BOOKMARKS);
  assert.throws(() => store.toggle('https://one-more.test/', 'x'), /At most 5000 bookmarks/);
});

test('history records committed web visits, merges same-tab repeats, updates titles and coalesces writes', async () => {
  const directory = folder();
  let now = 10 * DAY;
  const history = HistoryStore.open(directory, () => now);
  history.record(1, 'about:blank');
  history.record(1, 'https://example.com/');
  history.title(1, 'Example\u0007 Domain');
  now += 1000; history.record(1, 'https://example.com/'); // reload: same entry, newer time
  now += 1000; history.record(2, 'https://example.com/'); // another tab: a separate visit
  now += 1000; history.record(1, 'https://user:pw@secret.test/'); // credentials: not recorded
  history.record(1, 'file:///C:/Windows/win.ini');
  assert.deepEqual(history.search('', 10).map((entry) => `${entry.url}|${entry.title}`),
    ['https://example.com/|https://example.com/', 'https://example.com/|Example Domain']);
  assert.equal(fs.existsSync(path.join(directory, HISTORY_FILE)), false); // coalesced, not yet written
  await new Promise((resolve) => setTimeout(resolve, SAVE_DELAY_MS + 200));
  assert.equal((json(path.join(directory, HISTORY_FILE)) as { entries: unknown[] }).entries.length, 2);
  assert.deepEqual(fs.readdirSync(directory), [HISTORY_FILE]); // no backup copy is ever kept
  const reopened = HistoryStore.open(directory, () => now);
  assert.equal(reopened.size, 2);
  assert.equal(reopened.search('DOMAIN', 10).length, 1);
  assert.equal(reopened.search('nothing', 10).length, 0);
});

test('history keeps 90 days and at most 5000 visits', () => {
  const directory = folder();
  const now = 200 * DAY;
  fs.writeFileSync(path.join(directory, HISTORY_FILE), JSON.stringify({ schema: 1, entries: [
    { url: 'https://old.test/', title: 'Old', visitedAt: now - (HISTORY_DAYS + 1) * DAY },
    ...Array.from({ length: MAX_HISTORY + 10 }, (_, index) => ({ url: `https://s${index}.test/`, title: `S${index}`, visitedAt: now - DAY + index }))] }));
  const history = HistoryStore.open(directory, () => now);
  assert.equal(history.size, MAX_HISTORY);
  assert.equal(history.search('old.test', 10).length, 0);
  assert.equal(history.search('', 1)[0]!.url, `https://s${MAX_HISTORY + 9}.test/`);
  assert.equal(history.notice, '');
});

test('removing an entry or clearing history leaves nothing behind on disk', () => {
  const directory = folder();
  fs.writeFileSync(path.join(directory, HISTORY_FILE), 'damaged');
  const recovered = HistoryStore.open(directory);
  assert.match(recovered.notice, /History could not be read \(not valid UTF-8 JSON\), so it starts empty\. The unreadable file was kept as history\.unreadable-.*Clear history also deletes that copy\./);
  recovered.record(1, 'https://one.test/'); recovered.record(2, 'https://two.test/');
  recovered.remove(recovered.search('one', 1)[0]!.id);
  assert.doesNotMatch(fs.readFileSync(path.join(directory, HISTORY_FILE), 'utf8'), /one\.test/);
  recovered.clear();
  assert.equal(recovered.size, 0);
  assert.deepEqual(fs.readdirSync(directory), []);
  assert.equal(recovered.notice, '');
  recovered.flush(); // nothing pending: a cleared history writes nothing back
  assert.deepEqual(fs.readdirSync(directory), []);
});

test('invalid history entries are dropped; a newer schema is never replaced', () => {
  const directory = folder();
  fs.writeFileSync(path.join(directory, HISTORY_FILE), JSON.stringify({ schema: 1, entries: [
    { url: 'https://ok.test/', title: 'OK', visitedAt: Date.now() }, { url: 'javascript:alert(1)', title: 'x', visitedAt: 1 }, { url: 'https://t.test/', title: 'x', visitedAt: 'yesterday' }] }));
  const history = HistoryStore.open(directory);
  assert.equal(history.size, 1);
  assert.match(history.notice, /2 invalid history entries were ignored/);
  const newer = folder();
  const future = JSON.stringify({ schema: 9 });
  fs.writeFileSync(path.join(newer, HISTORY_FILE), future);
  const read = HistoryStore.open(newer);
  read.record(1, 'https://x.test/'); read.flush(); read.clear();
  assert.equal(fs.readFileSync(path.join(newer, HISTORY_FILE), 'utf8'), future);
  assert.match(read.notice, /newer VOID HORIZON \(schema 9\)/);
});
