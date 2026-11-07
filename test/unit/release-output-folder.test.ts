import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../update/fixtures';

// BUG-135: the owner's kit command `--out="E:\VOID HORIZON Install Kit"` failed twice.
type Common = { ensureParentFolder: (target: string) => string };
const common = async (): Promise<Common> => await import(pathToFileURL(path.join(ROOT, 'scripts/release-common.mjs')).href) as Common;

test('an output folder directly on a drive root is accepted without creating the root', async () => {
  const { ensureParentFolder } = await common();
  // Node's recursive mkdir throws EPERM on an existing drive root such as E:\ or C:\.
  // The root exists, so nothing is created or written there.
  const driveRoot = path.parse(os.tmpdir()).root;
  assert.equal(ensureParentFolder(path.join(driveRoot, 'VOID HORIZON Install Kit')), driveRoot);
});

test('a missing parent folder is still created', async () => {
  const { ensureParentFolder } = await common();
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'void-release-out-'));
  try {
    const parent = path.join(base, 'USB stick', 'kits');
    assert.equal(ensureParentFolder(path.join(parent, 'VOID HORIZON Install Kit')), parent);
    assert.ok(fs.statSync(parent).isDirectory());
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test('release npm scripts start with node so arguments with spaces arrive unescaped', () => {
  // A script line that starts with `npm` (a .cmd) makes npm escape appended arguments for two cmd
  // layers; they reach node through one, keeping a literal ^ (`^--out=E:\VOID^ HORIZON^ ...`).
  const scripts = (JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts;
  for (const name of ['release:bootstrap', 'release:kit', 'release:keygen', 'release:publish']) {
    assert.match(scripts[name] ?? '', /^node scripts\/release-[a-z]+\.mjs$/, `${name} runs node directly`);
    assert.equal(scripts[`pre${name}`], 'npm run build', `pre${name} still builds first`);
  }
});
