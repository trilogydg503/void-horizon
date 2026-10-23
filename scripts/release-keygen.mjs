// Create the owner's Ed25519 release-signing key (docs/UPDATES.md). Run once on the build PC:
//   npm run release:keygen
// The private key is passphrase-encrypted and stays outside the repository and every
// browser profile. The public key is written to assets/update and bundled into the app.
// --replace keeps the old private key beside the new one (renamed), never deletes it.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import console from 'node:console';
import { keyFingerprint } from '../out/src/main/update/manifest.js';
import { DEFAULT_KEY_FILE, MIN_PASSPHRASE, PUBLIC_KEY_FILE, options, readPassphrase } from './release-common.mjs';

const args = options(process.argv.slice(2), ['replace', 'key', 'public-key']);
const keyFile = path.resolve(typeof args.key === 'string' ? args.key : DEFAULT_KEY_FILE);
const publicFile = path.resolve(typeof args['public-key'] === 'string' ? args['public-key'] : PUBLIC_KEY_FILE);

if (fs.existsSync(keyFile) && !args.replace) {
  throw new Error(`A release key already exists: ${keyFile}\nKeep using it. Only with --replace is a new key made (every device then needs a manual reinstall).`);
}
const passphrase = await readPassphrase(`New passphrase for the release key (at least ${MIN_PASSPHRASE} characters): `);
if (passphrase.length < MIN_PASSPHRASE) throw new Error(`The passphrase must have at least ${MIN_PASSPHRASE} characters.`);
if (await readPassphrase('Type the passphrase again: ') !== passphrase) throw new Error('The passphrases did not match; nothing was written.');

const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519', {
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem', cipher: 'aes-256-cbc', passphrase },
});
fs.mkdirSync(path.dirname(keyFile), { recursive: true });
if (fs.existsSync(keyFile)) {
  const aside = `${keyFile}.replaced-${new Date().toISOString().replace(/[-:.]/g, '')}.pem`;
  fs.renameSync(keyFile, aside);
  console.log(`Previous key kept as: ${aside}`);
}
fs.writeFileSync(keyFile, privateKey, { flag: 'wx' });
fs.mkdirSync(path.dirname(publicFile), { recursive: true });
fs.writeFileSync(publicFile, publicKey);

console.log(`Private key (encrypted): ${keyFile}`);
console.log(`Public key: ${publicFile}`);
console.log(`Key fingerprint: ${keyFingerprint(crypto.createPublicKey(publicKey))}`);
console.log('Back up the private key file and its passphrase offline (for example a USB stick). Without them no device accepts a new update.');
console.log('Commit the public key, rebuild and package before the first publish.');
