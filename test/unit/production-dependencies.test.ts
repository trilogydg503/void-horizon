import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const ROOT = path.join(__dirname, '../../..');
type Metadata = { name: string; version: string; main: string; bin?: { mammoth: string }; dependencies: Record<string, string> };
type Lock = { packages: Record<string, { version: string; dependencies?: Record<string, string> }> };
interface Policy {
  productionDependencies(this: void, pkg: { dependencies: Record<string, string> }, lock: Lock): Set<string>;
  includeDependencyFile(this: void, name: string, relative: string): boolean;
  libraryMetadata(this: void, meta: Metadata): Metadata;
}
const policy = async (): Promise<Policy> => await import(pathToFileURL(path.join(ROOT, 'scripts/production-dependencies.mjs')).href) as Policy;

test('packaged library closure omits the unused Mammoth CLI advisory but preserves DOCX/Markdown dependencies', async () => {
  const { productionDependencies } = await policy();
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { dependencies: Record<string, string> };
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8')) as Lock;
  const needed = productionDependencies(pkg, lock);
  assert.ok(needed.has('node_modules/mammoth'));
  assert.ok(needed.has('node_modules/jszip'));
  assert.ok([...needed].some((file) => file.endsWith('/@xmldom/xmldom')));
  assert.ok(needed.has('node_modules/markdown-it/node_modules/argparse'), 'Markdown retains its separately locked dependency');
  assert.equal(needed.has('node_modules/argparse'), false);
  assert.equal([...needed].some((file) => file.endsWith('/sprintf-js')), false);
  const changed = structuredClone(lock);
  changed.packages['node_modules/mammoth']!.version = '1.13.1';
  assert.throws(() => productionDependencies(pkg, changed), /Review library-only packaging/);
});

test('library exclusion is edge-specific; another package still requiring that dependency is never silently broken', async () => {
  const { productionDependencies } = await policy();
  const lock: Lock = { packages: {
    'node_modules/mammoth': { version: '1.13.0', dependencies: { argparse: '1' } },
    'node_modules/other': { version: '1', dependencies: { argparse: '1' } },
    'node_modules/argparse': { version: '1', dependencies: { 'sprintf-js': '1' } },
    'node_modules/sprintf-js': { version: '1' },
  } };
  const needed = productionDependencies({ dependencies: { mammoth: '1', other: '1' } }, lock);
  assert.ok(needed.has('node_modules/argparse'));
  assert.ok(needed.has('node_modules/sprintf-js'));
});

test('copy policy cannot smuggle nested packages; staged Mammoth metadata removes only its reviewed unused CLI', async () => {
  const { includeDependencyFile, libraryMetadata } = await policy();
  for (const relative of ['node_modules', 'node_modules/argparse/index.js', 'node_modules\\sprintf-js'])
    assert.equal(includeDependencyFile('mammoth', relative), false);
  assert.equal(includeDependencyFile('mammoth', 'bin/mammoth'), false);
  assert.equal(includeDependencyFile('mammoth', 'lib/index.js'), true);
  assert.equal(includeDependencyFile('other', 'bin/mammoth'), true);
  const source: Metadata = { name: 'mammoth', version: '1.13.0', main: './lib/index.js', bin: { mammoth: 'bin/mammoth' }, dependencies: { argparse: '~1.0.3', jszip: '^3' } };
  const staged = libraryMetadata(source);
  assert.equal(staged.bin, undefined); assert.deepEqual(staged.dependencies, { jszip: '^3' });
  assert.equal(source.dependencies['argparse'], '~1.0.3', 'installed metadata stays untouched');
  assert.throws(() => libraryMetadata({ ...source, main: 'changed.js' }), /Review changed library/);
});
