import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { HistoryStore, HISTORY_DAYS } from '../../src/main/history';

test('BUG-123 history completion offers the site until the input reaches a path', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-history-site-'));
  let now = Date.now(); const store = HistoryStore.open(directory, () => now);
  const visit = (tab: number, url: string): void => { store.record(tab, url, 'Page'); now++; };
  try {
    visit(1, 'https://youtube.community/');
    visit(2, 'https://www.youtube.com/');
    visit(2, 'https://www.youtube.com/watch?v=abc&t=42');
    visit(3, 'https://duckduckgo.com/?q=private+words');
    visit(4, 'https://example.com/account/settings');
    visit(5, 'http://plain.test:8080/x?y=1');
    assert.deepEqual(store.complete('you'), { text: 'youtube.com', url: 'https://www.youtube.com/' });
    assert.deepEqual(store.complete('YouTube.c'), { text: 'YouTube.com', url: 'https://www.youtube.com/' });
    assert.equal(store.complete('youtube.com'), null, 'an exactly typed visited host is never extended');
    assert.equal(store.complete('youtube.com/'), null);
    assert.equal(store.complete('https://www.youtube.com'), null);
    assert.equal(store.complete('youtube.com/w')?.url, 'https://www.youtube.com/watch?v=abc&t=42');
    assert.deepEqual(store.complete('duck'), { text: 'duckduckgo.com', url: 'https://duckduckgo.com/' }, 'no earlier query from a hostname');
    assert.equal(store.complete('duckduckgo.com/?')?.url, 'https://duckduckgo.com/?q=private+words');
    assert.deepEqual(store.complete('exa'), { text: 'example.com', url: 'https://example.com/' });
    assert.equal(store.complete('example.com/'), null);
    assert.equal(store.complete('example.com/a')?.url, 'https://example.com/account/settings');
    assert.deepEqual(store.complete('plain'), { text: 'plain.test:8080', url: 'http://plain.test:8080/' });
    assert.equal(store.complete('plain.test:8080'), null);
    visit(6, 'http://hidden.onion/');
    assert.equal(store.complete('hid'), null);
  } finally { store.flush(); fs.rmSync(directory, { recursive: true, force: true }); }
});

test('history completion ranks recent eligible URLs and respects deletion, clear and expiry', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-history-complete-'));
  let now = Date.now(); const store = HistoryStore.open(directory, () => now);
  try {
    store.record(1, 'https://example.com/page-old', 'Old'); now++;
    store.record(2, 'https://example.com/page-new', 'New');
    assert.equal(store.complete('example.com/p')?.url, 'https://example.com/page-new');
    store.remove(store.search('', 10)[0]!.id);
    assert.equal(store.complete('example.com/p')?.url, 'https://example.com/page-old');
    store.record(3, 'http://secret.onion/', 'Hidden');
    assert.equal(store.complete('sec'), null);
    now += HISTORY_DAYS * 86400000 + 1;
    assert.equal(store.complete('ex'), null);
    store.record(4, 'https://example.com/next', 'Next');
    store.clear(); assert.equal(store.complete('ex'), null);
  } finally { store.flush(); fs.rmSync(directory, { recursive: true, force: true }); }
});
