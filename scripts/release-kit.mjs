// Build-PC only. A self-contained install kit for a device that cannot reach the update share
// (BUG-105): the trusted starter, a new authenticated bootstrap ZIP, a verified copy of the
// published release and a double-click launcher. No private key, signing or publishing.
//   npm run release:kit -- --build-label=<label> --share="C:\VoidHorizonUpdates" --update-share="\\<build PC>\VoidHorizonUpdates" --out="E:\VOID HORIZON Install Kit"
// The kit carries its own trust root, so it must travel on media the owner controls (USB),
// never through the share itself (docs/INSTALL-BOOTSTRAP.md).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import console from 'node:console';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { ensureParentFolder, options, root } from './release-common.mjs';
import { MANIFEST_MAX_BYTES, SIGNATURE_MAX_BYTES, keyFingerprint, publicKeyFromPem, verifySignedManifest } from '../out/src/main/update/manifest.js';

const args = options(process.argv.slice(2), ['build-label', 'app-dir', 'share', 'update-share', 'out']);
const label = args['build-label'];
if (typeof args['app-dir'] === 'string' ? label !== undefined : typeof label !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(label) || label.endsWith('-fixture')) throw new Error('Give a production --build-label (or --app-dir for tests).');
if (typeof args.share !== 'string' || !path.isAbsolute(args.share)) throw new Error('Give --share=<the published update folder, e.g. C:\\VoidHorizonUpdates>.');
// Same rule as install.ps1 -UpdateShare; no quote or percent sign, because it is written into a .cmd line.
const updateShare = args['update-share'];
if (typeof updateShare !== 'string' || updateShare.length > 400 || !/^([A-Za-z]:\\|\\\\[^\\/:*?"<>|]+\\[^\\/:*?"<>|]+)[^"%]*$/.test(updateShare)) {
  throw new Error('Give --update-share=<absolute folder the device checks later, e.g. \\\\PC\\VoidHorizonUpdates>.');
}
if (typeof args.out !== 'string' || !path.isAbsolute(args.out)) throw new Error('Give --out=<new absolute kit folder>.');
const out = path.resolve(args.out);
if (fs.existsSync(out)) throw new Error('The kit folder already exists; it is never overwritten.');

const appDir = typeof args['app-dir'] === 'string' ? path.resolve(args['app-dir']) : path.join(root, 'release', label, 'VOID HORIZON-win32-x64');
const asar = await import(pathToFileURL(path.join(root, 'node_modules/@electron/asar/lib/asar.js')).href);
const publicKey = publicKeyFromPem(asar.extractFile(path.join(appDir, 'resources', 'app.asar'), path.join('assets', 'update', 'release-public-key.pem')).toString('utf8'));

function readBounded(file, max) {
  const bytes = fs.readFileSync(file);
  if (bytes.length > max) throw new Error(`${file} is larger than update metadata may be.`);
  return bytes;
}
const sha256 = (file) => new Promise((resolve, reject) => {
  const digest = crypto.createHash('sha256');
  fs.createReadStream(file).on('error', reject).on('data', (chunk) => digest.update(chunk)).on('end', () => resolve(digest.digest('hex')));
});

// The check the device's installer makes, before anything is copied: signed with the package's key.
const share = path.resolve(args.share);
const manifestBytes = readBounded(path.join(share, 'latest.json'), MANIFEST_MAX_BYTES);
const signature = readBounded(path.join(share, 'latest.json.sig'), SIGNATURE_MAX_BYTES);
const manifest = verifySignedManifest(manifestBytes, signature, publicKey);

const parent = ensureParentFolder(out);
const staging = fs.mkdtempSync(path.join(parent, '.install-kit-'));
let complete = false;
try {
  const zip = path.join(staging, 'install-bootstrap.zip');
  const source = typeof args['app-dir'] === 'string' ? `--app-dir=${appDir}` : `--build-label=${label}`;
  const made = spawnSync(process.execPath, [path.join(root, 'scripts', 'release-bootstrap.mjs'), source, `--out=${zip}`], { encoding: 'utf8', windowsHide: true, timeout: 300_000 });
  if (made.status !== 0) throw new Error(`Bootstrap build failed: ${made.stdout}${made.stderr}`);
  fs.copyFileSync(path.join(root, 'scripts', 'start-install.ps1'), path.join(staging, 'start-install.ps1'), fs.constants.COPYFILE_EXCL);

  // The share layout install.ps1 reads: latest.json, its signature and releases\<version>.
  const updates = path.join(staging, 'updates');
  fs.mkdirSync(updates);
  fs.writeFileSync(path.join(updates, 'latest.json'), manifestBytes, { flag: 'wx' });
  fs.writeFileSync(path.join(updates, 'latest.json.sig'), signature, { flag: 'wx' });
  for (const file of manifest.files) {
    const from = path.join(share, 'releases', manifest.version, ...file.path.split('/'));
    const to = path.join(updates, 'releases', manifest.version, ...file.path.split('/'));
    if (!fs.lstatSync(from).isFile()) throw new Error(`The published ${file.path} is not a plain file; no kit was made.`);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL);
    if (fs.statSync(to).size !== file.size || await sha256(to) !== file.sha256) throw new Error(`The published ${file.path} does not match its signed manifest; no kit was made.`);
  }

  const digest = await sha256(zip);
  const fingerprint = keyFingerprint(publicKey);
  // Backslashes before a closing quote must be doubled (BUG-101); "%~dp0" always ends in one.
  const quotedUpdateShare = `"${updateShare.replace(/(\\+)$/, '$1$1')}"`;
  const command = `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-install.ps1" -Archive "%~dp0install-bootstrap.zip" -Sha256 ${digest} -Share "%~dp0updates" -UpdateShare ${quotedUpdateShare}`;
  fs.writeFileSync(path.join(staging, 'Install VOID HORIZON.cmd'), [
    '@echo off',
    'rem VOID HORIZON install kit, made on the trusted build PC. Keep it on media you control.',
    'rem The bootstrap ZIP must match the SHA-256 below before anything in it runs. The release in',
    'rem "updates" must match its Ed25519 signature and every file hash before anything is installed.',
    command,
    'echo.',
    'pause',
    '',
  ].join('\r\n'), { flag: 'wx' });
  // The same authenticated bootstrap carries the uninstaller, for a PC whose install has none or is broken.
  fs.writeFileSync(path.join(staging, 'Uninstall VOID HORIZON.cmd'), [
    '@echo off',
    'rem VOID HORIZON uninstaller, from the same authenticated bootstrap as the installer (SHA-256 below).',
    'rem It asks before removing anything and keeps the browser profile unless you say otherwise.',
    `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-install.ps1" -Archive "%~dp0install-bootstrap.zip" -Sha256 ${digest} -Uninstall`,
    'echo.',
    'pause',
    '',
  ].join('\r\n'), { flag: 'wx' });
  // The build PC's own calendar day, not UTC's (BUG-148): an evening build is not dated tomorrow.
  const now = new Date();
  const madeOn = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  fs.writeFileSync(path.join(staging, 'README.txt'), [
    `VOID HORIZON ${manifest.version} install kit (Electron ${manifest.electron}), made ${madeOn} on the build PC.`,
    '',
    'Install: double-click "Install VOID HORIZON.cmd" and answer its questions.',
    'Uninstall: double-click "Uninstall VOID HORIZON.cmd" (or use Settings > Apps once installed).',
    'It asks first and keeps your bookmarks, history and settings unless you say otherwise.',
    'No administrator rights, Node or network connection are needed to install.',
    'Your browser profile is per device and is not copied or synced.',
    '',
    `Bootstrap SHA-256:       ${digest}`,
    `Release key fingerprint: ${fingerprint}`,
    `Later updates:           ${updateShare}`,
    'If this PC cannot reach that share, the browser keeps working; Check now in About reports',
    'that the share could not be used. Update by running a newer kit, or once it is reachable.',
    '',
    'The same install from PowerShell, in this folder:',
    `powershell -NoProfile -ExecutionPolicy Bypass -File ".\\start-install.ps1" -Archive ".\\install-bootstrap.zip" -Sha256 ${digest} -Share ".\\updates" -UpdateShare ${quotedUpdateShare}`,
    '',
    'This kit is its own trust root: carry it on media you control. Never copy it to or run it',
    'from the update share.',
    '',
  ].join('\r\n'), { flag: 'wx' });
  fs.renameSync(staging, out);
  complete = true;
  const total = manifest.files.reduce((sum, file) => sum + file.size, 0);
  console.log(`Install kit: ${out}`);
  console.log(`VOID HORIZON ${manifest.version}: ${manifest.files.length} files, ${(total / 1024 ** 2).toFixed(1)} MiB, every hash checked against the signed manifest`);
  console.log(`Bootstrap SHA-256: ${digest}\nRelease key fingerprint: ${fingerprint}\nLater updates: ${updateShare}`);
  console.log('On the other device: double-click "Install VOID HORIZON.cmd" in the kit folder.');
} finally {
  if (!complete) {
    if (path.dirname(staging) === parent && path.basename(staging).startsWith('.install-kit-')) fs.rmSync(staging, { recursive: true, force: true });
    else { console.error('Unsafe kit staging cleanup path; nothing removed.'); process.exitCode = 1; }
  }
}
