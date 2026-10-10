import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCommand } from '../../src/shared/browser';

test('page tools IPC accepts bounded literal queries and exact tab-bound commands', () => {
  for (const payload of [
    { action: 'page-find', id: 1, query: '<img onerror=alert(1)>', matchCase: false },
    { action: 'page-find', id: 1, query: '', matchCase: true },
    { action: 'page-find', id: 1, query: 'x'.repeat(512), matchCase: false },
    { action: 'page-find-next', id: 1, forward: false },
    { action: 'page-zoom', id: 1, direction: 'reset' },
    { action: 'page-tools-panel', open: true },
  ]) assert.deepEqual(parseCommand(payload), payload);
  for (const payload of [
    { action: 'page-find', id: 1, query: 'x'.repeat(513), matchCase: false },
    { action: 'page-find', id: 1, query: 'x', matchCase: 'yes' },
    { action: 'page-find', id: 0, query: 'x', matchCase: true },
    { action: 'page-find', id: 1, query: 'x', matchCase: true, url: 'https://attacker.test' },
    { action: 'page-find-next', id: 1, forward: 1 },
    { action: 'page-find-next', id: -1, forward: true },
    { action: 'page-zoom', id: 1, direction: '500' },
    { action: 'page-zoom', id: 1.5, direction: 'in' },
    { action: 'page-tools-panel', open: true, id: 1 },
  ]) assert.throws(() => parseCommand(payload));
});
