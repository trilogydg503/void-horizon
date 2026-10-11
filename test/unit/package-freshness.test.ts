import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { productionFiles, verifyProductionArchive } from '../packaged/freshness';

function cleanup(root: string): void {
  const temporary = path.resolve(os.tmpdir()), resolved = path.resolve(root);
  assert.ok(resolved.startsWith(`${temporary}${path.sep}void-horizon-package-freshness-`), 'Refuse cleanup outside the owned fixture directory');
  fs.rmSync(resolved, { recursive: true, force: true });
}

function fixture(): { root: string; archive: Map<string, Buffer> } {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-package-freshness-'));
  const source: Record<string, string> = {
    'out/src/main/main.js': 'main', 'out/src/main/navigation/policy.js': 'navigation',
    'out/src/shared/browser.js': 'types', 'out/ui/src/ui/browser.js': 'UI',
    'out/src/main/main.js.map': 'excluded map', 'src/ui/browser.html': '<html></html>',
    'src/ui/browser.css': 'body{}', 'src/ui/browser.ts': 'excluded source',
    'assets/icons/void-horizon.ico': 'icon', 'assets/licenses/MPL-SOURCES.json': '{}',
    'assets/filters/PROVENANCE.json': JSON.stringify({ lists: [{ file: 'easylist.txt' }] }),
    'assets/filters/NOTICE.md': 'license', 'assets/filters/easylist.txt': 'filter',
  };
  for (const [file, value] of Object.entries(source)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), value);
  }
  return { root, archive: new Map(productionFiles(root).map((file) => [file, fs.readFileSync(path.join(root, file))])) };
}

test('full application freshness discovers nested modules and curated UI/icon/filter assets', () => {
  const { root, archive } = fixture();
  try {
    const entries = [...archive.keys()].map((file) => `/${file}`);
    entries.push('/out', '/out/src', '/out/src/main', '/out/src/main/navigation');
    assert.deepEqual(verifyProductionArchive(root, entries, (file) => archive.get(file)!), { files: 11, modules: 4, assets: 7 });
    assert.equal(entries.some((file) => file.endsWith('.map') || file.endsWith('.ts')), false);
  } finally { cleanup(root); }
});

test('freshness rejects stale previously unchecked modules, UI, icon and bundled list bytes', () => {
  const { root, archive } = fixture();
  try {
    for (const file of ['out/src/main/navigation/policy.js', 'src/ui/browser.html', 'assets/icons/void-horizon.ico', 'assets/filters/easylist.txt']) {
      const saved = archive.get(file)!; archive.set(file, Buffer.from('stale'));
      assert.throws(() => verifyProductionArchive(root, [...archive.keys()].map((name) => `/${name}`), (name) => archive.get(name)!), /Stale production file/);
      archive.set(file, saved);
    }
  } finally { cleanup(root); }
});

test('freshness rejects missing expected files and unexpected stale application files', () => {
  const { root, archive } = fixture();
  try {
    const entries = [...archive.keys()].map((file) => `/${file}`);
    assert.throws(() => verifyProductionArchive(root, entries.filter((file) => !file.endsWith('/policy.js')), (file) => archive.get(file)!), /Missing production file/);
    for (const extra of ['/out/src/main/retired.js', '/out/test/probe.js', '/src/ui/old.html', '/assets/filters/unapproved.txt']) {
      assert.throws(() => verifyProductionArchive(root, [...entries, extra], (file) => archive.get(file)!), /Unexpected packaged application/);
    }
  } finally { cleanup(root); }
});

test('freshness bounds bundled filter filenames and refuses duplicate list entries', () => {
  const { root } = fixture();
  try {
    for (const lists of [[{ file: '../outside.txt' }], [{ file: 'C:\\outside.txt' }], [{ file: 'easylist.txt' }, { file: 'easylist.txt' }]]) {
      fs.writeFileSync(path.join(root, 'assets/filters/PROVENANCE.json'), JSON.stringify({ lists }));
      assert.throws(() => productionFiles(root), /Unsafe bundled filter filename|Duplicate application/);
    }
  } finally { cleanup(root); }
});
