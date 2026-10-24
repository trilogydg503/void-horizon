/** Independently authenticate the bootstrap as data before executing any payload. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { ROOT, runScript, sha256 } from './fixtures';

export function makeBootstrap(directory: string, appDir: string): { folder: string; zip: string; digest: string } {
  const zip = path.join(directory, 'install-bootstrap.zip');
  const made = runScript('release-bootstrap.mjs', [`--app-dir=${appDir}`, `--out=${zip}`], '');
  assert.equal(made.status, 0, made.output);
  const digest = sha256(zip); assert.ok(made.output.includes(digest), made.output);
  const folder = path.join(directory, 'authenticated bootstrap');
  const opened = openBootstrap(zip, digest, folder);
  assert.equal(opened.status, 0, opened.output);
  return { folder, zip, digest };
}

export function openBootstrap(zip: string, digest: string, destination: string): { status: number | null; output: string } {
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File',
    path.join(ROOT, 'scripts', 'start-install.ps1'), '-Archive', zip, '-Sha256', digest, '-Destination', destination, '-ExtractOnly'],
  { encoding: 'utf8', windowsHide: true, timeout: 180_000 });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}
