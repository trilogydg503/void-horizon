import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseCommand } from '../../src/shared/browser';
test('private window IPC accepts an exact action, never a URL, profile, path or foreign window ID', () => {
  assert.deepEqual(parseCommand({ action: 'new-private-window' }), { action: 'new-private-window' });
  for (const extra of [{ id: 1 }, { url: 'https://example.com' }, { partition: 'persist:horizon' }, { private: false }, { path: 'C:/private' }])
    assert.throws(() => parseCommand({ action: 'new-private-window', ...extra }));
});
