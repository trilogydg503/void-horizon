/**
 * BUG-161: the packaging tool gets the patched plist through `tools/plist-compat`. An audit-clean tree
 * is not enough: with plist 5 alone, `@electron/packager` fails to use `import plist from 'plist'`.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const ROOT = path.join(__dirname, '..', '..', '..');
const load = (relative: string): Promise<Record<string, unknown>> =>
  import(pathToFileURL(path.join(ROOT, 'node_modules', relative)).href) as Promise<Record<string, unknown>>;

test('every plist in the dependency tree is the adapter over a patched version', () => {
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8')) as
    { packages: Record<string, { version?: string; resolved?: string; link?: boolean; dev?: boolean }> };
  const entries = Object.entries(lock.packages).filter(([name]) => /(^|\/)node_modules\/plist$/.test(name));
  assert.deepEqual(entries.map(([name, entry]) => [name, entry.resolved, entry.link]), [['node_modules/plist', 'tools/plist-compat', true]]);
  const patched = Object.entries(lock.packages).filter(([name]) => name.endsWith('node_modules/plist-patched'));
  assert.equal(patched.length, 1);
  assert.equal(patched[0]![1].version, '5.2.2');
  assert.equal(patched[0]![1].dev, true, 'build tooling only; never a packaged dependency');
});

test('the packaging tool loads, and its plist default export parses and builds', async () => {
  const plist = (await load('plist/index.mjs'))['default'] as { parse(xml: string): unknown; build(value: unknown): string };
  const value = { CFBundleName: 'A & B', count: 3, on: true, list: ['a', 'b'], nested: { half: 1.5 } };
  assert.equal(JSON.stringify(plist.parse(plist.build(value))), JSON.stringify(value));
  assert.equal(typeof (await load('@electron/packager/dist/index.js'))['packager'], 'function');
  await load('@electron/packager/dist/mac.js');
});
