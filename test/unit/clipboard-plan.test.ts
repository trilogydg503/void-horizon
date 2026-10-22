import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clipboardPlan } from '../clipboard/plan';
const raw = (name: string): string => `electron application/osclipboard;format="${name}"`;

test('clipboard suite backs up standard formats and drops only Windows bookkeeping formats', () => {
  assert.deepEqual(clipboardPlan([]), { keep: [] });
  assert.deepEqual(clipboardPlan([[]]), { keep: [] });
  assert.deepEqual(clipboardPlan([['image/png', raw('DataObject'), raw('Ole Private Data'), raw('CanUploadToCloudClipboard'), raw('CanIncludeInClipboardHistory')]]), { keep: ['image/png'] });
  assert.deepEqual(clipboardPlan([['text/plain', 'text/html', 'electron application/bookmark']]), { keep: ['text/plain', 'text/html', 'electron application/bookmark'] });
  assert.deepEqual(clipboardPlan([['text/html', 'text/plain', raw('Chromium internal source URL'), raw('Chromium internal source RFH token')]]), { keep: ['text/html', 'text/plain'] });
  assert.equal(clipboardPlan([['text/plain', raw('Chromium Web Custom MIME Data Format')]]).refuse, 'Windows format "Chromium Web Custom MIME Data Format"', 'site-provided custom data is content');
});

test('clipboard suite refuses copied files, private formats and multiple items before writing', () => {
  assert.equal(clipboardPlan([['text/plain', raw('FileNameW')]]).refuse, 'Windows format "FileNameW"');
  assert.equal(clipboardPlan([[raw('CF_HDROP')]]).refuse, 'Windows format "CF_HDROP"');
  assert.equal(clipboardPlan([['text/plain', raw('Star Embed Source (XML)')]]).refuse, 'Windows format "Star Embed Source (XML)"');
  assert.equal(clipboardPlan([['text/plain'], ['image/png']]).refuse, '2 clipboard items');
  assert.deepEqual(clipboardPlan([[raw('CF_HDROP')]]).keep, []);
});
