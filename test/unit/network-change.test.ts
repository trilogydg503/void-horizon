import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { networkChangesIn } from '../fixtures/network-change';

const OFFSET = 1_000_000;
const log = (events: { time: number; type: number; params?: object }[]): string => JSON.stringify({
  constants: { logEventTypes: { NETWORK_IP_ADDRESSES_CHANGED: 5, NETWORK_CHANGED: 6, NETWORK_CONNECTIVITY_CHANGED: 7, NETWORK_QUALITY_CHANGED: 8, URL_REQUEST_START_JOB: 9 }, timeTickOffset: OFFSET },
  events: events.map((event) => ({ ...event, time: String(event.time) })),
});

test('network-change evidence names only Windows network changes inside the check window (BUG-066)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-netlog-'));
  const file = path.join(dir, 'log.json');
  fs.writeFileSync(file, log([
    { time: 100, type: 5 }, { time: 500, type: 8 }, { time: 600, type: 9 },
    { time: 700, type: 5 }, { time: 800, type: 7, params: { new_connection_type: 'CONNECTION_WIFI' } }, { time: 900, type: 6, params: { new_connection_type: 'CONNECTION_NONE' } },
  ]));
  assert.deepEqual(networkChangesIn(file, OFFSET + 650), ['NETWORK_IP_ADDRESSES_CHANGED', 'NETWORK_CONNECTIVITY_CHANGED CONNECTION_WIFI', 'NETWORK_CHANGED CONNECTION_NONE']);
  assert.deepEqual(networkChangesIn(file, OFFSET + 1000), [], 'changes before the check never justify a retry');
  fs.writeFileSync(file, log([{ time: 600, type: 9 }, { time: 700, type: 8 }]));
  assert.deepEqual(networkChangesIn(file, OFFSET), [], 'quality estimates and request errors are not network changes');
  fs.writeFileSync(file, `${log([{ time: 700, type: 5 }]).slice(0, -2)},`);
  assert.deepEqual(networkChangesIn(file, OFFSET), ['NETWORK_IP_ADDRESSES_CHANGED'], 'a log stopped mid-write is still read');
  fs.rmSync(dir, { recursive: true, force: true });
});
