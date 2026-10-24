// Publish an already-verified package folder to the home update share (docs/UPDATES.md):
//   npm run release:publish -- --build-label=<label> --share="\\<build PC>\VoidHorizonUpdates"
// Refuses a version that is not newer than the share's signed latest.json, a package whose
// bundled release key differs from the signing key, links, and any existing release folder.
// The release folder is copied first and re-hashed from the share; latest.json and its
// signature are written to temporary names and renamed into place last.
import { Buffer } from 'node:buffer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { pathToFileURL } from 'node:url';
import {
  compareVersions, keyFingerprint, parseVersion, publicKeyFromPem, serializeManifest, signManifest, verifySignedManifest,
} from '../out/src/main/update/manifest.js';
import { DEFAULT_KEY_FILE, PUBLIC_KEY_FILE, listFiles, options, readPassphrase, root } from './release-common.mjs';

// --app-dir (tests) names a package folder directly instead of release\<label>.
const args = options(process.argv.slice(2), ['build-label', 'app-dir', 'share', 'key', 'public-key']);
const label = args['build-label'];
if (typeof args['app-dir'] === 'string' ? label !== undefined : typeof label !== 'string' || !/^[a-z][a-z0-9-]{0,47}$/.test(label) || label.endsWith('-fixture')) {
  throw new Error('Give --build-label=<production label> of an existing package (not a -fixture build).');
}
if (typeof args.share !== 'string' || args.share.length === 0) throw new Error('Give --share=<folder or \\\\PC\\share path> for the update share.');
const share = path.resolve(args.share);
const keyFile = path.resolve(typeof args.key === 'string' ? args.key : DEFAULT_KEY_FILE);
const publicFile = path.resolve(typeof args['public-key'] === 'string' ? args['public-key'] : PUBLIC_KEY_FILE);
const appDir = typeof args['app-dir'] === 'string' ? path.resolve(args['app-dir']) : path.join(root, 'release', label, 'VOID HORIZON-win32-x64');
if (!fs.statSync(share).isDirectory()) throw new Error(`The update share is not a folder: ${share}`);

// What is being published: the package's own metadata, not the working tree.
const asar = await import(pathToFileURL(path.join(root, 'node_modules/@electron/asar/lib/asar.js')).href);
const archive = path.join(appDir, 'resources', 'app.asar');
const packaged = JSON.parse(asar.extractFile(archive, 'package.json').toString('utf8'));
if (packaged.name !== 'void-horizon' || packaged.productName !== 'VOID HORIZON') throw new Error('This package is not VOID HORIZON.');
const version = packaged.version;
if (!parseVersion(version)) throw new Error(`The package version is not a plain x.y.z version: ${version}`);
const electron = fs.readFileSync(path.join(appDir, 'version'), 'utf8').trim();
if (!parseVersion(electron)) throw new Error('The package has no readable Electron version file.');

// The signing key, the repository public key and the key bundled in the package must agree,
// otherwise this release could not verify the next one.
const publicKey = publicKeyFromPem(fs.readFileSync(publicFile, 'utf8'));
let bundled;
try { bundled = publicKeyFromPem(asar.extractFile(archive, path.join('assets', 'update', 'release-public-key.pem')).toString('utf8')); }
catch { throw new Error('The package does not bundle the release public key. Run release:keygen first, then rebuild and package.'); }
if (keyFingerprint(bundled) !== keyFingerprint(publicKey)) throw new Error('The package bundles a different release key than assets/update. Rebuild the package.');
let privateKey;
try { privateKey = crypto.createPrivateKey({ key: fs.readFileSync(keyFile, 'utf8'), passphrase: await readPassphrase('Release key passphrase: ') }); }
catch (error) { throw new Error(error.code === 'ENOENT' ? `No release key at ${keyFile}. Run release:keygen first.` : 'The release key could not be opened (wrong passphrase?).', { cause: error }); }
if (keyFingerprint(crypto.createPublicKey(privateKey)) !== keyFingerprint(publicKey)) throw new Error('The private key does not match assets/update/release-public-key.pem.');

// Never go backwards, and never trust an existing latest.json that we did not sign.
const latest = path.join(share, 'latest.json');
if (fs.existsSync(latest)) {
  const current = verifySignedManifest(fs.readFileSync(latest), fs.readFileSync(`${latest}.sig`), publicKey);
  if (compareVersions(version, current.version) <= 0) throw new Error(`The share already offers ${current.version}; bump package.json "version" above it, rebuild and package.`);
}
const releases = path.join(share, 'releases');
const destination = path.join(releases, version);
if (fs.existsSync(destination)) throw new Error(`The share already has a releases\\${version} folder; it is never overwritten.`);

const sha256 = (file) => new Promise((resolve, reject) => {
  const digest = crypto.createHash('sha256');
  fs.createReadStream(file).on('error', reject).on('data', (chunk) => digest.update(chunk)).on('end', () => resolve(digest.digest('hex')));
});
const files = [];
for (const relative of listFiles(appDir)) {
  const file = path.join(appDir, ...relative.split('/'));
  files.push({ path: relative, size: fs.statSync(file).size, sha256: await sha256(file) });
}

fs.mkdirSync(releases, { recursive: true });
const partial = path.join(releases, `.${version}.partial-${crypto.randomBytes(6).toString('hex')}`);
fs.mkdirSync(partial);
for (const file of files) {
  const target = path.join(partial, ...file.path.split('/'));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(path.join(appDir, ...file.path.split('/')), target, fs.constants.COPYFILE_EXCL);
  if (fs.statSync(target).size !== file.size || await sha256(target) !== file.sha256) throw new Error(`Copy to the share did not match: ${file.path}. The partial folder was left for inspection: ${partial}`);
}
fs.renameSync(partial, destination);

const install = path.join(root, 'scripts', 'install-from-share.ps1');
if (fs.existsSync(install)) fs.writeFileSync(path.join(share, 'install.ps1'), "throw 'Use an independently authenticated install-bootstrap ZIP and the trusted start-install.ps1. Never execute an installer directly from the share.'\r\n");

const manifest = { schema: 1, product: 'void-horizon', platform: 'win32-x64', version, publishedAt: new Date().toISOString(), electron,
  keyFingerprint: keyFingerprint(publicKey), files };
const bytes = serializeManifest(manifest);
const signature = signManifest(bytes, privateKey);
verifySignedManifest(bytes, Buffer.from(signature), publicKey);
const suffix = crypto.randomBytes(6).toString('hex');
fs.writeFileSync(`${latest}.${suffix}.tmp`, bytes, { flag: 'wx' });
fs.writeFileSync(`${latest}.sig.${suffix}.tmp`, signature, { flag: 'wx' });
fs.renameSync(`${latest}.sig.${suffix}.tmp`, `${latest}.sig`);
fs.renameSync(`${latest}.${suffix}.tmp`, latest);

const total = files.reduce((sum, file) => sum + file.size, 0);
console.log(`Published VOID HORIZON ${version} (Electron ${electron}): ${files.length} files, ${(total / 1024 ** 2).toFixed(1)} MiB`);
console.log(`Share: ${share}`);
console.log(`Key fingerprint: ${keyFingerprint(publicKey)}`);
