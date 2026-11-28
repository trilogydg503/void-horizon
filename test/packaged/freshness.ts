/** Verify every curated application file, rather than a hand-picked module subset. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const MODULE_ROOTS = ['out/src/main', 'out/src/shared', 'out/ui/src/ui'];
const OWNED_ROOTS = ['out', 'src/ui', 'assets/icons', 'assets/filters', 'assets/licenses', 'assets/update'];

export function productionFiles(root: string): string[] {
  const files: string[] = [];
  const collect = (relative: string): void => {
    for (const item of fs.readdirSync(path.join(root, relative), { withFileTypes: true })) {
      const child = `${relative}/${item.name}`;
      if (item.isSymbolicLink()) throw new Error(`Unexpected application symlink: ${child}`);
      if (item.isDirectory()) collect(child);
      else if (item.isFile() && item.name.endsWith('.js')) files.push(child);
    }
  };
  for (const directory of MODULE_ROOTS) collect(directory);
  for (const item of fs.readdirSync(path.join(root, 'src/ui'), { withFileTypes: true })) {
    if (item.isSymbolicLink()) throw new Error(`Unexpected UI symlink: ${item.name}`);
    if (item.isFile() && /\.(html|css)$/.test(item.name)) files.push(`src/ui/${item.name}`);
  }
  files.push('assets/icons/void-horizon.ico', 'assets/licenses/MPL-SOURCES.json',
    'assets/filters/PROVENANCE.json', 'assets/filters/NOTICE.md');
  // Present once the owner has run release:keygen (docs/UPDATES.md).
  if (fs.existsSync(path.join(root, 'assets/update/release-public-key.pem'))) files.push('assets/update/release-public-key.pem');
  const provenance = JSON.parse(fs.readFileSync(path.join(root, 'assets/filters/PROVENANCE.json'), 'utf8')) as { lists?: { file?: unknown; licenseFile?: unknown }[] };
  assert.ok(Array.isArray(provenance.lists) && provenance.lists.length > 0, 'Missing bundled filter inventory');
  for (const list of provenance.lists) {
    assert.ok(typeof list.file === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]*\.txt$/.test(list.file), 'Unsafe bundled filter filename');
    files.push(`assets/filters/${list.file}`);
    if (list.licenseFile !== undefined) {
      assert.ok(typeof list.licenseFile === 'string' && /^[a-z0-9][a-z0-9-]{0,63}-LICENSE\.txt$/.test(list.licenseFile), 'Unsafe bundled licence filename');
      files.push(`assets/filters/${list.licenseFile}`);
    }
  }
  assert.equal(new Set(files).size, files.length, 'Duplicate application/filter inventory');
  return files.sort();
}

export function verifyProductionArchive(root: string, entries: readonly string[], read: (relative: string) => Buffer): { files: number; modules: number; assets: number } {
  const expected = productionFiles(root), permitted = new Set<string>();
  for (const file of expected) {
    let relative = file;
    while (relative) { permitted.add(`/${relative}`); relative = path.posix.dirname(relative); if (relative === '.') break; }
  }
  for (const entry of entries) {
    if (OWNED_ROOTS.some((directory) => entry === `/${directory}` || entry.startsWith(`/${directory}/`))) {
      assert.ok(permitted.has(entry), `Unexpected packaged application file/directory: ${entry}`);
    }
  }
  const membership = new Set(entries);
  for (const file of expected) {
    assert.ok(membership.has(`/${file}`), `Missing production file: ${file}`);
    assert.ok(read(file).equals(fs.readFileSync(path.join(root, file))), `Stale production file: ${file}`);
  }
  const modules = expected.filter((file) => file.startsWith('out/')).length;
  return { files: expected.length, modules, assets: expected.length - modules };
}
