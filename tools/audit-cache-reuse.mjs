// Read-only with respect to owner data: reproduce cache reuse using one new TEMP folder.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath, URL } from 'node:url';
import { Buffer } from 'node:buffer';
import process from 'node:process';
import console from 'node:console';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const { FilterCache } = require(path.join(root, 'out/src/main/shield/filter-cache.js'));
const { MAX_LIST_BYTES } = require(path.join(root, 'out/src/main/shield/baseline.js'));
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-cache-reuse-audit-'));
const resolved = path.resolve(folder);
if (path.dirname(resolved) !== path.resolve(os.tmpdir()) || !path.basename(resolved).startsWith('void-horizon-cache-reuse-audit-'))
  throw new Error('Refuse operations outside this owned fixture directory');
const bytes = Buffer.from('[Adblock Plus 2.0]\n! synthetic audit list\n||ads.example^\n');
const hash = createHash('sha256').update(bytes).digest('hex');
const cached = path.join(folder, `${hash}.txt`);
const handle = fs.openSync(cached, 'wx');
try { fs.ftruncateSync(handle, MAX_LIST_BYTES + 1); } finally { fs.closeSync(handle); }
const original = fs.readFileSync;
let readBytes = 0;
fs.readFileSync = (...args) => {
  if (String(args[0]) === cached) readBytes += fs.statSync(cached).size;
  return original(...args);
};
try {
  new FilterCache(folder).storeList(bytes);
  const observed = { issue: 'BUG-063', runtime: process.versions.node, cacheLimit: MAX_LIST_BYTES,
    corruptBytesReadSynchronously: readBytes, finalSize: fs.statSync(cached).size,
    oversizedCacheWasRead: readBytes > MAX_LIST_BYTES };
  assert.equal(fs.readFileSync(cached).equals(bytes), true);
  fs.mkdirSync(path.join(root, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(root, 'test-results/audit-cache-reuse.json'), JSON.stringify(observed, null, 2));
  console.log(JSON.stringify(observed));
} finally {
  fs.readFileSync = original;
  fs.rmSync(resolved, { recursive: true, force: true });
}
