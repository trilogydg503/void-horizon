import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { BookmarkStore, BOOKMARKS_FILE, BOOKMARKS_BACKUP } from '../../src/main/bookmarks';
import { bookmarkHtml } from '../../src/main/bookmark-export-html';
import { parseBookmarkHtml } from '../../src/main/bookmark-html';
import { parseCommand } from '../../src/shared/browser';

test('folder migration preserves v1 bytes, reopening keeps moves, deletion unfiles bookmarks', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-folders-'));
  try {
    const initial = JSON.stringify({ schema: 1, bookmarks: [{ url: 'https://example.com/', title: 'Example', addedAt: 1 }] });
    fs.writeFileSync(path.join(dir, BOOKMARKS_FILE), initial);
    const store = BookmarkStore.open(dir);
    assert.equal(fs.readFileSync(path.join(dir, BOOKMARKS_FILE), 'utf8'), initial);
    const id = store.createFolder('Research');
    assert.equal(fs.readFileSync(path.join(dir, BOOKMARKS_BACKUP), 'utf8'), initial);
    store.move(store.list()[0]!.id, id); store.renameFolder(id, 'Reading');
    const reopened = BookmarkStore.open(dir);
    assert.deepEqual(reopened.listFolders(), [{ id, name: 'Reading' }]);
    assert.equal(reopened.list()[0]!.folderId, id);
    reopened.removeFolder(id);
    assert.equal(BookmarkStore.open(dir).list()[0]!.folderId, undefined);
    assert.equal(reopened.size, 1);
    assert.throws(() => reopened.move(1, 999));
    assert.throws(() => reopened.createFolder('  '));
    reopened.createFolder('Taken'); assert.throws(() => reopened.createFolder('taken'));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('folder HTML export escapes hostile text and round-trips URLs/titles with standard import', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-export-'));
  try {
    const store = BookmarkStore.open(dir);
    store.toggle('https://example.com/?a=1&b=2', '<script>"quoted" & café</script>');
    const folder = store.createFolder('Work <img onerror="oops">'); store.move(store.list()[0]!.id, folder);
    store.toggle('https://unfiled.example/', 'Unfiled');
    const html = bookmarkHtml(store);
    assert.ok(html.includes('<H3>Work &lt;img onerror=&quot;oops&quot;&gt;</H3>'));
    assert.ok(!html.includes('<script>')); assert.ok(!html.includes('<img'));
    const parsed = parseBookmarkHtml(Buffer.from(html));
    assert.equal(parsed.entries.length, 2);
    assert.equal(parsed.entries.find(e => e.url.startsWith('https://example.com/'))?.title, '<script>"quoted" & café</script>');
    assert.deepEqual(parseCommand({ action: 'bookmark-move', id: 1, folderId: 0 }), { action: 'bookmark-move', id: 1, folderId: 0 });
    for (const value of [{ action: 'bookmark-export', path: 'C:/secret' }, { action: 'bookmark-move', id: 1, folderId: -1 }, { action: 'bookmark-folder-create', name: 'x'.repeat(161) }]) assert.throws(() => parseCommand(value));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('unknown saved folders recover to Unfiled and future schemas stay untouched', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-folder-recovery-'));
  try {
    fs.writeFileSync(path.join(dir, BOOKMARKS_FILE), JSON.stringify({ schema: 2, folders: [{ id: 1, name: 'Okay' }, { id: 1, name: 'Duplicate' }], bookmarks: [{ url: 'https://example.com/', title: 'Example', addedAt: 0, folderId: 999 }] }));
    const store = BookmarkStore.open(dir);
    assert.equal(store.listFolders().length, 1); assert.equal(store.list()[0]!.folderId, undefined); assert.ok(store.notice);
    const future = '{"schema":3,"folders":[]}'; fs.writeFileSync(path.join(dir, BOOKMARKS_FILE), future);
    const newer = BookmarkStore.open(dir); newer.createFolder('Session only');
    assert.equal(newer.persistent, false); assert.equal(fs.readFileSync(path.join(dir, BOOKMARKS_FILE), 'utf8'), future);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
