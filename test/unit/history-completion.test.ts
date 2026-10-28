import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { HistoryStore, HISTORY_DAYS } from '../../src/main/history';

test('history completion ranks recent eligible URLs and respects deletion, clear and expiry', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-history-complete-'));
  let now = Date.now(); const store = HistoryStore.open(directory, () => now);
  try {
    store.record(1, 'https://example.com/old', 'Old'); now++;
    store.record(2, 'https://example.com/new', 'New');
    assert.equal(store.complete('ex')?.url, 'https://example.com/new');
    store.remove(store.search('', 10)[0]!.id);
    assert.equal(store.complete('ex')?.url, 'https://example.com/old');
    store.record(3, 'http://secret.onion/', 'Hidden');
    assert.equal(store.complete('sec'), null);
    now += HISTORY_DAYS * 86400000 + 1;
    assert.equal(store.complete('ex'), null);
    store.record(4, 'https://example.com/next', 'Next');
    store.clear(); assert.equal(store.complete('ex'), null);
  } finally { store.flush(); fs.rmSync(directory, { recursive: true, force: true }); }
});
