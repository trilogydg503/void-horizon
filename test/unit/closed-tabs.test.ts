import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ClosedTabs } from '../../src/main/closed-tabs';
import { parseCommand } from '../../src/shared/browser';

test('recently closed tabs are bounded, newest first and normal-window only', () => {
  const normal = new ClosedTabs(true); const privateTabs = new ClosedTabs(false);
  for (let i = 0; i < 30; i++) {
    normal.remember(`https://example.com/${i}`, 'Saved');
    privateTabs.remember(`https://example.com/${i}`, 'Private');
  }
  for (let i = 29; i >= 5; i--) assert.equal(normal.take()?.url, `https://example.com/${i}`);
  assert.equal(normal.available, false); assert.equal(privateTabs.take(), undefined);
});

test('reopen never retains internal, generated, credential-bearing or separate-network URLs', () => {
  const tabs = new ClosedTabs(true);
  for (const url of ['about:blank', 'void://viewer/test', 'blob:https://example.com/id', 'file:///test', 'https://me:secret@example.com/', 'http://example.onion/', 'https://example.i2p/']) tabs.remember(url, 'Hostile');
  assert.equal(tabs.take(), undefined);
  tabs.remember('https://example.com/', 'Hi\u202e\nthere');
  assert.equal(tabs.take()?.title, 'Hi there');
  assert.deepEqual(parseCommand({ action: 'reopen-closed-tab' }), { action: 'reopen-closed-tab' });
  assert.throws(() => parseCommand({ action: 'reopen-closed-tab', url: 'https://example.com/' }));
});
