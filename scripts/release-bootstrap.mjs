// Build-PC only. Produces data to transfer; no private key, signing or publishing.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import console from 'node:console';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ensureParentFolder, options, root } from './release-common.mjs';
import { keyFingerprint, publicKeyFromPem } from '../out/src/main/update/manifest.js';

const args = options(process.argv.slice(2), ['build-label', 'app-dir', 'out']);
const label = args['build-label'];
if (typeof args['app-dir'] === 'string' ? label !== undefined : typeof label !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(label) || label.endsWith('-fixture')) throw new Error('Give a production --build-label (or --app-dir for tests).');
if (typeof args.out !== 'string' || !path.isAbsolute(args.out) || !args.out.endsWith('.zip')) throw new Error('Give --out=<new absolute .zip path>.');
// BUG-118: one spelling (backslashes) so the staging cleanup check compares like with like.
args.out = path.resolve(args.out);
if (fs.existsSync(args.out)) throw new Error('Bootstrap output already exists; it is never overwritten.');
const pin = JSON.parse(fs.readFileSync(path.join(root, 'assets/update/bootstrap-node.json'), 'utf8'));
const hash = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
if (process.platform !== 'win32' || process.arch !== 'x64' || process.versions.node !== pin.version || hash(process.execPath) !== pin.sha256) throw new Error('Bootstrap Node runtime differs from the reviewed pin; review/update assets/update/bootstrap-node.json first.');
if (hash(path.join(root, pin.license)) !== pin.licenseSha256) throw new Error('Bootstrap Node license differs from its reviewed hash.');
const appDir = typeof args['app-dir'] === 'string' ? args['app-dir'] : path.join(root, 'release', label, 'VOID HORIZON-win32-x64');
const asar = await import(pathToFileURL(path.join(root, 'node_modules/@electron/asar/lib/asar.js')).href);
const archive = path.join(appDir, 'resources/app.asar');
const meta = JSON.parse(asar.extractFile(archive, 'package.json').toString('utf8'));
if (meta.name !== 'void-horizon') throw new Error('Not a VOID HORIZON package.');
const pem = asar.extractFile(archive, path.join('assets', 'update', 'release-public-key.pem')).toString('utf8');
const fingerprint = keyFingerprint(publicKeyFromPem(pem));
const parent = ensureParentFolder(args.out);
const staging = fs.mkdtempSync(path.join(parent, '.bootstrap-'));
try {
  for (const [from, to] of [
    [process.execPath, 'node.exe'],
    [path.join(root, pin.license), 'LICENSE-node.txt'],
    [path.join(root, 'scripts/install-from-share.ps1'), 'install.ps1'],
    [path.join(root, 'scripts/uninstall.ps1'), 'uninstall.ps1'],
    [path.join(root, 'scripts/verify-install.mjs'), 'verify-install.mjs'],
    [path.join(root, 'out/src/main/update/manifest.js'), 'manifest.cjs'],
  ]) fs.copyFileSync(from, path.join(staging, to), fs.constants.COPYFILE_EXCL);
  fs.writeFileSync(path.join(staging, 'release-public-key.pem'), pem, { flag: 'wx' });
  fs.writeFileSync(path.join(staging, 'PROVENANCE.json'), JSON.stringify({ schema: 1, version: meta.version, keyFingerprint: fingerprint, node: pin }, null, 2));
  const quote = value => `'${value.replaceAll("'", "''")}'`;
  const powershell = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32/WindowsPowerShell/v1.0/powershell.exe');
  const zipped = spawnSync(powershell, ['-NoProfile', '-NonInteractive', '-Command', `Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::CreateFromDirectory(${quote(staging)}, ${quote(args.out)})`], { encoding: 'utf8', windowsHide: true, timeout: 120_000 });
  if (zipped.status !== 0) throw new Error(`Bootstrap ZIP failed: ${zipped.stdout}${zipped.stderr}`);
  console.log(`Bootstrap: ${args.out}\nSHA-256 (obtain independently on each device): ${hash(args.out)}\nPinned release key: ${fingerprint}`);
  console.log('Use the trusted scripts/start-install.ps1 with this independent digest. Never execute install.ps1 from the share or trust a checksum supplied only by that share.');
} finally {
  if (path.dirname(staging) === parent && path.basename(staging).startsWith('.bootstrap-')) fs.rmSync(staging, { recursive: true, force: true });
  else { console.error('Unsafe bootstrap staging cleanup path; nothing removed.'); process.exitCode = 1; }
}
