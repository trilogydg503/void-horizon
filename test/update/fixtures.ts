/** Shared app-update fixtures: a release key in TEMP, small fake packages and a TEMP share. */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { publicKeyFromPem } from '../../src/main/update/manifest';

export const ROOT = path.join(__dirname, '..', '..', '..');
export const PASSPHRASE = 'correct horse battery staple';

export function runScript(script: string, args: string[], input: string, env: Record<string, string> = {}): { status: number | null; output: string } {
  // Under Electron suites process.execPath is electron.exe: run the script as plain Node,
  // without Electron's asar fs layer (it would present resources/app.asar as a folder).
  const result = spawnSync(process.execPath, [path.join(ROOT, 'scripts', script), ...args],
    { input, encoding: 'utf8', timeout: 120_000, env: { ...process.env, ...env, ELECTRON_RUN_AS_NODE: '1', ELECTRON_NO_ASAR: '1' } });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}
export const sha256 = (file: string): string => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

/** A package-shaped folder: real app.asar with metadata and the bundled public key, dummy binaries. */
export async function fakePackage(directory: string, version: string, publicPem: string, extra: Record<string, string> = {}): Promise<string> {
  const asar = await import(pathToFileURL(path.join(ROOT, 'node_modules/@electron/asar/lib/asar.js')).href) as typeof import('@electron/asar');
  const source = path.join(directory, `src-${version}`); const app = path.join(directory, `app-${version}`);
  fs.mkdirSync(path.join(source, 'assets', 'update'), { recursive: true });
  fs.writeFileSync(path.join(source, 'package.json'), JSON.stringify({ name: 'void-horizon', productName: 'VOID HORIZON', version }));
  fs.writeFileSync(path.join(source, 'assets', 'update', 'release-public-key.pem'), publicPem);
  fs.mkdirSync(path.join(app, 'resources'), { recursive: true }); fs.mkdirSync(path.join(app, 'locales'));
  await asar.createPackage(source, path.join(app, 'resources', 'app.asar'));
  fs.writeFileSync(path.join(app, 'VOID HORIZON.exe'), `exe ${version}`);
  fs.writeFileSync(path.join(app, 'version'), '44.9.3');
  fs.writeFileSync(path.join(app, 'locales', 'en-US.pak'), 'locale');
  for (const [relative, text] of Object.entries(extra)) {
    fs.mkdirSync(path.dirname(path.join(app, relative)), { recursive: true });
    fs.writeFileSync(path.join(app, relative), text);
  }
  return app;
}

export interface ReleaseKey { readonly keyArgs: string[]; readonly pem: string; readonly publicKey: crypto.KeyObject; readonly keyFile: string }
export function makeReleaseKey(directory: string): ReleaseKey {
  const keyFile = path.join(directory, 'signing', 'key.pem'); const publicFile = path.join(directory, 'public.pem');
  const keyArgs = [`--key=${keyFile}`, `--public-key=${publicFile}`];
  const made = runScript('release-keygen.mjs', keyArgs, `${PASSPHRASE}\n${PASSPHRASE}\n`);
  if (made.status !== 0) throw new Error(`release-keygen failed: ${made.output}`);
  const pem = fs.readFileSync(publicFile, 'utf8');
  return { keyArgs, pem, publicKey: publicKeyFromPem(pem), keyFile };
}
export function publishTo(share: string, app: string, key: ReleaseKey, input = `${PASSPHRASE}\n`): { status: number | null; output: string } {
  return runScript('release-publish.mjs', [`--app-dir=${app}`, `--share=${share}`, ...key.keyArgs], input);
}
