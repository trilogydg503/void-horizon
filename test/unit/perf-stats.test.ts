import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { countArgument, environment, percentile, summarize } from '../perf/stats';

test('nearest-rank percentiles and summaries are exact and order-independent', () => {
  const sorted = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.equal(percentile(sorted, 50), 50); assert.equal(percentile(sorted, 95), 95);
  assert.equal(percentile(sorted, 99), 99); assert.equal(percentile(sorted, 100), 100);
  assert.equal(percentile([7], 50), 7);
  assert.deepEqual(summarize([3, 1, 2, 4]), { count: 4, min: 1, p50: 2, p95: 4, p99: 4, max: 4, mean: 2.5 });
  assert.deepEqual(summarize([0.12345, 0.98765], 2), { count: 2, min: 0.12, p50: 0.12, p95: 0.99, p99: 0.99, max: 0.99, mean: 0.56 });
});

test('empty, non-finite and invalid inputs are refused instead of producing numbers', () => {
  assert.throws(() => summarize([]), /No samples/);
  assert.throws(() => summarize([1, Number.NaN]), /Non-finite/);
  assert.throws(() => summarize([1, Number.POSITIVE_INFINITY]), /Non-finite/);
  assert.throws(() => percentile([1], 0), /Invalid percentile/);
  assert.throws(() => percentile([1], 101), /Invalid percentile/);
});

test('sample-count arguments are bounded integers', () => {
  assert.equal(countArgument(['--rounds=3'], 'rounds', 12), 3);
  assert.equal(countArgument([], 'rounds', 12), 12);
  for (const raw of ['0', '-1', '1.5', 'x', '1001', '']) assert.throws(() => countArgument([`--rounds=${raw}`], 'rounds', 12), /integer/);
});

test('the environment record identifies the machine and build without owner details', () => {
  const record = environment(path.join(__dirname, '../../..'));
  assert.ok(record.logicalCpus > 0 && record.totalMemoryGiB > 0 && record.versions['node']);
  assert.match(record.commit, /^([0-9a-f]{7,}|unknown)$/);
  const values: unknown[] = [...Object.values(record as unknown as Record<string, unknown>), ...Object.values(record.versions)];
  const text = values.map(String).join('|').toLowerCase();
  for (const personal of [os.hostname(), os.userInfo().username, os.homedir(), os.tmpdir()])
    if (personal.length >= 3) assert.equal(text.includes(personal.toLowerCase()), false, 'personal detail in benchmark environment');
});
