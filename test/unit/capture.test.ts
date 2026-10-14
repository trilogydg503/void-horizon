import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WebContents } from 'electron';
import { captureArtifact } from '../capture';

// BUG-014: a compositor refusal must not throw out of a suite or leave a stale image behind.
function fakeContents(outcomes: ('viz' | 'empty' | 'ok')[]): { contents: WebContents; calls: () => number } {
  let calls = 0;
  const contents = {
    isDestroyed: () => false,
    invalidate: () => undefined,
    capturePage: () => {
      const outcome = outcomes[Math.min(calls++, outcomes.length - 1)];
      if (outcome === 'viz') return Promise.reject(new Error('UnknownVizError'));
      return Promise.resolve({ isEmpty: () => outcome === 'empty', toPNG: () => Buffer.from('png') });
    },
  };
  return { contents: contents as unknown as WebContents, calls: () => calls };
}

function artifactPath(): string {
  return path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-capture-')), 'nested', 'shot.png');
}

test('a persistent capture failure returns false and removes a stale artifact', async () => {
  const file = artifactPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'stale image from an earlier run');
  const { contents, calls } = fakeContents(['viz']);
  assert.equal(await captureArtifact(contents, file, 2), false);
  assert.equal(calls(), 2);
  assert.equal(fs.existsSync(file), false);
});

test('a pending capture is bounded, does not stack native requests and cannot write a late artifact', async () => {
  const file = artifactPath(); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, 'stale');
  let release!: (image: unknown) => void; let calls = 0;
  const contents = { capturePage: () => { calls++; return new Promise((resolve) => { release = resolve; }); } } as unknown as WebContents;
  assert.equal(await captureArtifact(contents, file, 3, 25), false);
  assert.equal(calls, 1); assert.equal(fs.existsSync(file), false);
  release({ isEmpty: () => false, toPNG: () => Buffer.from('late') });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(fs.existsSync(file), false);
});

test('a transient refusal or empty frame is retried and then written', async () => {
  const file = artifactPath();
  const { contents, calls } = fakeContents(['viz', 'empty', 'ok']);
  assert.equal(await captureArtifact(contents, file, 3), true);
  assert.equal(calls(), 3);
  assert.equal(fs.readFileSync(file, 'utf8'), 'png');
});
