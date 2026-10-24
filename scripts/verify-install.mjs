// Only in an independently authenticated bootstrap. No code or key from the share.
import fs from 'node:fs';
import path from 'node:path';
import { Buffer } from 'node:buffer';
import process from 'node:process';
import console from 'node:console';
import { URL } from 'node:url';
import { MANIFEST_MAX_BYTES, SIGNATURE_MAX_BYTES, publicKeyFromPem, verifySignedManifest } from './manifest.cjs';

function readBounded(file, max) {
  const handle = fs.openSync(file, 'r');
  try {
    const stat = fs.fstatSync(handle);
    if (!stat.isFile() || stat.size > max) throw new Error('Invalid or oversized update metadata.');
    const bytes = Buffer.alloc(stat.size); let offset = 0;
    while (offset < bytes.length) {
      const count = fs.readSync(handle, bytes, offset, bytes.length - offset, null);
      if (!count) throw new Error('Incomplete update metadata.');
      offset += count;
    }
    return bytes;
  } finally { fs.closeSync(handle); }
}
try {
  const args = process.argv.slice(2);
  if (args.length !== 2 || !args.every(path.isAbsolute)) throw new Error('Expected absolute share and snapshot paths.');
  const [share, snapshot] = args;
  const key = publicKeyFromPem(fs.readFileSync(new URL('release-public-key.pem', import.meta.url), 'utf8'));
  const bytes = readBounded(path.join(share, 'latest.json'), MANIFEST_MAX_BYTES);
  const signature = readBounded(path.join(share, 'latest.json.sig'), SIGNATURE_MAX_BYTES);
  const manifest = verifySignedManifest(bytes, signature, key);
  fs.writeFileSync(snapshot, JSON.stringify(manifest), { flag: 'wx', mode: 0o600 });
} catch (error) {
  console.error(`First-install verification refused: ${error.message}`);
  process.exitCode = 1;
}
