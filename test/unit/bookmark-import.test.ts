import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { BOOKMARKS_BACKUP, BOOKMARKS_FILE, BookmarkStore, MAX_BOOKMARKS } from '../../src/main/bookmarks';
import { IMPORT_MAX_BYTES, IMPORT_MAX_LINKS, parseBookmarkHtml, readBookmarkExport } from '../../src/main/bookmark-html';
import { parseCommand } from '../../src/shared/browser';

const exportHtml = (content: string): Buffer => Buffer.from(`<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8"><TITLE>Bookmarks</TITLE><H1>Bookmarks</H1><DL><p>${content}</DL><p>`);
const link = (url: string, title = 'Title'): string => `<DT><A HREF="${url}" ADD_DATE="123">${title}</A>`;
function folder(): string { const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-import-unit-')); return directory; }

test('bookmark export parsing decodes entities, flattens folders and keeps the first canonical URL', () => {
  const parsed = parseBookmarkHtml(exportHtml('<DT><H3>Folder</H3><DL><p>' + link('HTTPS://EXAMPLE.COM/path?q=1&amp;a=2', 'A &amp; B &#x1f30c;') + '</DL>' + link('https://example.com/path?q=1&amp;a=2', 'Replace me') + link('http://other.test/', 'Other')));
  assert.equal(parsed.total, 3); assert.equal(parsed.duplicates, 1); assert.equal(parsed.invalid, 0);
  assert.deepEqual(parsed.entries, [{ url: 'https://example.com/path?q=1&a=2', title: 'A & B 🌌' }, { url: 'http://other.test/', title: 'Other' }]);
});

test('hostile imports reject schemes, credentials, control characters and separate networks without searching', () => {
  const rejected = ['javascript:alert(1)', 'data:text/html,boom', 'file:///C:/private', 'about:blank', 'void://browser/index.html', 'https://name:secret@example.test/', 'https://secret.onion/', 'http://sub.hidden.I2P./', 'https://bad.test/&#10;path', '//example.test/', 'a search query', 'https://x.test/' + 'a'.repeat(2048)];
  const parsed = parseBookmarkHtml(exportHtml(rejected.map(url => link(url)).join('') + link('https://example.com.attacker.test/', '&lt;img onerror=boom&gt; ‮Title<script>boom()</script>')));
  assert.equal(parsed.invalid, rejected.length); assert.equal(parsed.entries.length, 1);
  assert.equal(parsed.entries[0]!.url, 'https://example.com.attacker.test/');
  assert.equal(parsed.entries[0]!.title, '<img onerror=boom> Title');
});

test('only bounded strict UTF-8 Netscape exports are accepted, including BOM and empty exports', () => {
  assert.equal(parseBookmarkHtml(Buffer.concat([Buffer.from([239, 187, 191]), exportHtml('')])).total, 0);
  for (const bytes of [Buffer.from('<a href="https://test/">HTML page</a>'), Buffer.from('<!DOCTYPE NETSCAPE-Bookmark-file-1><a href="https://test/">No list</a>'), Buffer.from([255, 254, 65, 0]), Buffer.alloc(IMPORT_MAX_BYTES + 1)])
    assert.throws(() => parseBookmarkHtml(bytes));
  assert.throws(() => parseBookmarkHtml(exportHtml(link('javascript:bad').repeat(IMPORT_MAX_LINKS + 1))), /10000-link/);
  assert.throws(() => parseBookmarkHtml(exportHtml(Array.from({ length: MAX_BOOKMARKS + 1 }, (_, i) => link(`https://s${i}.test/`)).join(''))), /5000 valid/);
});

test('malformed and missing-href anchors do not become saved bookmarks', () => {
  const parsed = parseBookmarkHtml(Buffer.from('<!DOCTYPE NETSCAPE-Bookmark-file-1><DL><A>No href</A><A HREF="https://truncated.test/">truncated'));
  assert.equal(parsed.total, 2); assert.equal(parsed.invalid, 2); assert.deepEqual(parsed.entries, []);
});

test('selected export reads reject wrong extensions, folders, oversized files and missing files', () => {
  const directory = folder(); const file = path.join(directory, 'Bookmarks with spaces.HTML');
  fs.writeFileSync(file, exportHtml(link('https://ok.test/')));
  assert.equal(readBookmarkExport(file).entries.length, 1);
  fs.mkdirSync(path.join(directory, 'folder.html'));
  assert.throws(() => readBookmarkExport(path.join(directory, 'folder.html')), /regular/);
  assert.throws(() => readBookmarkExport(path.join(directory, 'bookmarks.json')), /local/);
  assert.throws(() => readBookmarkExport(path.join(directory, 'missing.html')));
  assert.throws(() => readBookmarkExport('\\\\server\\bookmarks.html'), /local/);
  fs.writeFileSync(file, Buffer.alloc(IMPORT_MAX_BYTES + 1));
  assert.throws(() => readBookmarkExport(file), /2 MiB/);
});

test('atomic bookmark merge preserves existing titles, skips duplicates and survives restart with a backup', () => {
  const directory = folder(); const store = BookmarkStore.open(directory);
  store.toggle('https://existing.test/', 'Original', 1);
  const before = fs.readFileSync(path.join(directory, BOOKMARKS_FILE));
  assert.equal(store.importEntries([{ url: 'https://existing.test/', title: 'Replacement' }, { url: 'https://new.test/', title: 'New' }, { url: 'https://new.test/', title: 'Duplicate' }], 2), 1);
  assert.equal(store.find(1)!.title, 'Original'); assert.equal(store.find(2)!.title, 'New');
  assert.deepEqual(fs.readFileSync(path.join(directory, BOOKMARKS_BACKUP)), before);
  assert.equal(BookmarkStore.open(directory).size, 2);
  const saved = fs.readFileSync(path.join(directory, BOOKMARKS_FILE));
  assert.equal(store.importEntries([{ url: 'https://new.test/', title: 'Other' }]), 0);
  assert.deepEqual(fs.readFileSync(path.join(directory, BOOKMARKS_FILE)), saved);
});

test('invalid, oversized and capacity-exceeding batches leave memory, disk and IDs unchanged', () => {
  const directory = folder(); const store = BookmarkStore.open(directory);
  store.toggle('https://existing.test/', 'Keep', 1); const before = fs.readFileSync(path.join(directory, BOOKMARKS_FILE));
  const valid = { url: 'https://valid.test/', title: 'Valid' };
  for (const entry of [{ url: 'javascript:alert(1)', title: 'Bad' }, { url: 'https://x.onion/', title: 'Bad' }, { url: 'https://x.test/', title: '\u202eHostile' }]) {
    assert.throws(() => store.importEntries([valid, entry]));
    assert.equal(store.size, 1); assert.deepEqual(fs.readFileSync(path.join(directory, BOOKMARKS_FILE)), before);
  }
  assert.throws(() => store.importEntries(Array.from({ length: MAX_BOOKMARKS }, (_, i) => ({ url: `https://s${i}.test/`, title: 'Test' }))), /5000/);
  assert.throws(() => store.importEntries(Array.from({ length: 2500 }, (_, i) => ({ url: `https://s${i}.test/${'a'.repeat(1900)}`, title: 'Test' }))), /size limit/);
  assert.equal(store.size, 1); assert.deepEqual(fs.readFileSync(path.join(directory, BOOKMARKS_FILE)), before);
  store.importEntries([valid], 2); assert.equal(store.find(2)!.url, valid.url);
});

test('failed atomic import keeps the live list and previous file; recovery/newer schemas stay safe', () => {
  const directory = folder(); const store = BookmarkStore.open(directory);
  store.toggle('https://keep.test/', 'Keep', 1);
  const before = fs.readFileSync(path.join(directory, BOOKMARKS_FILE));
  fs.mkdirSync(path.join(directory, `${BOOKMARKS_FILE}.${process.pid}.tmp`));
  assert.throws(() => store.importEntries([{ url: 'https://new.test/', title: 'New' }]), /Nothing was imported/);
  assert.equal(store.size, 1); assert.deepEqual(fs.readFileSync(path.join(directory, BOOKMARKS_FILE)), before);
  const newer = folder(); const raw = '{"schema":99,"bookmarks":[]}'; fs.writeFileSync(path.join(newer, BOOKMARKS_FILE), raw);
  assert.throws(() => BookmarkStore.open(newer).importEntries([{ url: 'https://new.test/', title: 'New' }]));
  assert.equal(fs.readFileSync(path.join(newer, BOOKMARKS_FILE), 'utf8'), raw);
  fs.rmdirSync(path.join(directory, `${BOOKMARKS_FILE}.${process.pid}.tmp`));
  store.remove(1); // existing backup is the pre-removal list
  fs.writeFileSync(path.join(directory, BOOKMARKS_FILE), 'damaged');
  assert.equal(BookmarkStore.open(directory).size, 1);
});

test('import IPC only accepts action controls and one bounded UUID preview token, never a path or candidates', () => {
  const token = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  assert.deepEqual(parseCommand({ action: 'bookmark-import-confirm', token }), { action: 'bookmark-import-confirm', token });
  for (const action of ['bookmark-import-choose', 'bookmark-import-cancel']) {
    assert.deepEqual(parseCommand({ action }), { action });
    assert.throws(() => parseCommand({ action, path: 'C:\\private.html' }));
  }
  for (const value of [{ action: 'bookmark-import-confirm', token: 'x'.repeat(1000) }, { action: 'bookmark-import-confirm', token, entries: [] }, { action: 'bookmark-import-confirm', token, path: 'x' }])
    assert.throws(() => parseCommand(value));
});
