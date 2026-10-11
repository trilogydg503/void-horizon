import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { placeDownload } from '../../src/main/download-path';

test('BUG-048: placement cannot normalize replacement permission to a different existing file', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'void-download-consent-'));
  try {
    for (const copy of [false, true]) {
      const source = path.join(root, 'stage');
      const target = path.join(root, 'report.txt');
      fs.writeFileSync(source, 'new download');
      fs.writeFileSync(target, 'existing owner file');
      const result = placeDownload(source, root, 'ｒｅｐｏｒｔ.txt', true, copy);
      assert.equal(result.replaced, false);
      assert.equal(fs.readFileSync(target, 'utf8'), 'existing owner file');
      assert.equal(fs.readFileSync(result.path, 'utf8'), 'new download');
      assert.notEqual(result.path, target);
    }
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
