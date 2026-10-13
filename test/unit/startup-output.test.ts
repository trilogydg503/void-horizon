import assert from 'node:assert/strict';
import { test } from 'node:test';
import { StartupOutput } from '../startup-cache/output';

test('startup output detects cache signatures split across process chunks', () => {
  const output = new StartupOutput();
  output.append(Buffer.from('ordinary startup\nUnable to move the ca'));
  output.append(Buffer.from('che: Access is denied. (0x5)\nGpu Cache Creation failed: -2\nFailed to open persistent cache files: sharing violation\n'));
  assert.equal(output.snapshot().cacheErrors.length, 3);
  assert.equal(output.snapshot().detection, 'observed');
});

test('startup output caps retained bytes and reports incomplete negative evidence', () => {
  const output = new StartupOutput();
  output.append(Buffer.alloc(StartupOutput.limit + 19, 65));
  output.append(Buffer.from('\nUnable to create cache\n'));
  const state = output.snapshot();
  assert.equal(state.retainedBytes, StartupOutput.limit);
  assert.equal(state.discardedBytes, 19 + Buffer.byteLength('\nUnable to create cache\n'));
  assert.equal(state.detection, 'inconclusive: output truncated');
});

test('startup output preserves UTF-8 split chunks and only matches cache failures', () => {
  const output = new StartupOutput();
  const bytes = Buffer.from('fixture → ready\ncache initialized\n');
  output.append(bytes.subarray(0, 9)); output.append(bytes.subarray(9));
  assert.equal(output.snapshot().text, bytes.toString());
  assert.equal(output.snapshot().detection, 'not observed');
});
