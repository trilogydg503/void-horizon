import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { FilterUpdater } from '../../src/main/shield/filter-updates';
import { FilterCache } from '../../src/main/shield/filter-cache';
import { initializeShield } from '../../src/main/shield/startup';
import { parseOffThread } from '../../src/main/shield/parse-off-thread';
import { bundledText, ListServer, newerList, nodeTransport } from '../fixtures/list-server';

test('BUG-033 unchanged/updated checks timestamp completion after real downloads and parsing', async () => {
  const root = path.join(__dirname, '../../..'); const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-update-time-'));
  const startup = await initializeShield(root, () => assert.fail('bundled lists must load'), { cacheDir: directory }); assert.ok(startup);
  const server = new ListServer(); await server.start(); server.serveBundled(root);
  let now = Date.UTC(2026, 9, 11, 12); const transport = nodeTransport(server);
  const updater = new FilterUpdater({ cache: new FilterCache(directory), records: startup.records, bundled: startup.bundled,
    updatedAt: '', available: true, now: () => new Date(now), onChange: () => undefined, apply: () => undefined,
    transport: async (url, signal) => { const hop = await transport(url, signal); now += 1000; return hop; },
    parse: async (sets) => { const bytes = await parseOffThread(sets); now += 1500; return bytes; },
  });
  try {
    const begin = now; const current = await updater.check(); assert.equal(current.status, 'current');
    assert.ok(now > begin); assert.equal(current.checkedAt, new Date(now).toISOString());
    server.serve('/easylist/easylist.txt', newerList(bundledText(root, 'easylist'), '209912312359'));
    const updated = await updater.check(); assert.equal(updated.status, 'updated', updated.detail);
    assert.equal(updated.checkedAt, new Date(now).toISOString()); assert.equal(updated.updatedAt, new Date(now).toISOString());
  } finally { await server.stop(); }
});
