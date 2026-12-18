/**
 * Reading the home update share (docs/UPDATES.md). Runs inside the update utility
 * process (share-worker.ts) so a slow or vanished share never blocks the browser.
 *
 * - latest.json is verified with the pinned key before use, on every check and again
 *   before a download starts; only a strictly newer version that the owner has not
 *   rolled back from is offered.
 * - A download goes to a fresh staging folder. Files identical to the active version
 *   (same path, size and re-computed SHA-256) are copied locally; the rest stream from
 *   the share. Every size and hash must match before the folder becomes app-<version>.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { Transform } from 'node:stream';
import { isNewer, MANIFEST_MAX_BYTES, publicKeyFromPem, SIGNATURE_MAX_BYTES, UpdateRefusal, verifySignedManifest, type ManifestFile, type ReleaseManifest } from './manifest';

export interface ShareRequest {
  readonly share: string; readonly publicKeyPem: string; readonly installed: string;
  /** A version the owner rolled back from or that failed to start; not offered again. */
  readonly skip: string;
}
export interface DownloadRequest extends ShareRequest { readonly root: string; readonly active: string }
export type CheckResult =
  | { readonly kind: 'current'; readonly latest: string }
  | { readonly kind: 'skipped'; readonly version: string }
  | { readonly kind: 'newer'; readonly version: string; readonly electron: string; readonly bytes: number };

const STAGING = /^staging-[0-9a-f]{16}$/;
const FREE_SPACE_MARGIN = 256 * 1024 ** 2;
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function readBounded(file: string, max: number, label: string): Promise<Buffer> {
  let handle: fs.promises.FileHandle;
  try { handle = await fs.promises.open(file, 'r'); }
  catch (error: unknown) {
    const code = (error as NodeJS.ErrnoException).code;
    throw new UpdateRefusal(code === 'ENOENT' ? `The update share has no ${label}.` : `The update share could not be read (${code ?? 'error'}).`);
  }
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > max) throw new UpdateRefusal(`The share's ${label} is not valid.`);
    const buffer = Buffer.alloc(stat.size);
    const { bytesRead } = await handle.read(buffer, 0, stat.size, 0);
    return buffer.subarray(0, bytesRead);
  } finally { await handle.close(); }
}

/** Signed latest.json from the share. One retry covers reading between publish's two renames. */
export async function readManifest(share: string, publicKeyPem: string): Promise<ReleaseManifest> {
  const key = publicKeyFromPem(publicKeyPem);
  for (let attempt = 0; ; attempt++) {
    const bytes = await readBounded(path.join(share, 'latest.json'), MANIFEST_MAX_BYTES, 'latest.json');
    const signature = await readBounded(path.join(share, 'latest.json.sig'), SIGNATURE_MAX_BYTES, 'latest.json.sig');
    try { return verifySignedManifest(bytes, signature, key); }
    catch (error: unknown) { if (attempt > 0 || !(error instanceof UpdateRefusal)) throw error; await delay(2000); }
  }
}

export async function checkShare(request: ShareRequest): Promise<CheckResult> {
  const manifest = await readManifest(request.share, request.publicKeyPem);
  if (!isNewer(manifest, request.installed)) return { kind: 'current', latest: manifest.version };
  if (manifest.version === request.skip) return { kind: 'skipped', version: manifest.version };
  return { kind: 'newer', version: manifest.version, electron: manifest.electron, bytes: manifest.files.reduce((sum, file) => sum + file.size, 0) };
}

async function hashFile(file: string, expectedSize: number, activity: () => void): Promise<string> {
  const digest = crypto.createHash('sha256'); let size = 0;
  await pipeline(fs.createReadStream(file), new Transform({ transform(chunk: Buffer, _encoding, done) {
    if (chunk.length > expectedSize - size) { done(new Error('Local file changed size')); return; }
    size += chunk.length; digest.update(chunk); activity(); done();
  } }));
  if (size !== expectedSize) throw new Error('Local file changed size');
  return digest.digest('hex');
}
async function matches(file: string, size: number, sha256: string, activity: () => void): Promise<boolean> {
  try {
    const stat = await fs.promises.lstat(file);
    return stat.isFile() && stat.size === size && await hashFile(file, size, activity) === sha256;
  } catch { return false; }
}
/** Stream `from` to a new file `to`, hashing exactly the bytes written. */
async function copyHashed(from: string, to: string, file: ManifestFile, progress: (size: number) => void): Promise<void> {
  const refuse = (): UpdateRefusal => new UpdateRefusal(`${file.path} does not match the signed release; the update was refused.`);
  const digest = crypto.createHash('sha256'); let size = 0;
  const counter = new Transform({ transform(chunk: Buffer, _encoding, done) {
    // Reject the first excess chunk before it reaches disk, even if the source grows.
    if (chunk.length > file.size - size) { done(refuse()); return; }
    digest.update(chunk); size += chunk.length; progress(size); done(null, chunk);
  } });
  await pipeline(fs.createReadStream(from), counter, fs.createWriteStream(to, { flags: 'wx' }));
  if (size !== file.size || digest.digest('hex') !== file.sha256) throw refuse();
}

/** Leftover staging folders from an interrupted download (our own exact names only). */
export function removeStaleStaging(root: string): void {
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !STAGING.test(entry.name)) continue;
    // BUG-157: one that is still in use is removed by a later check, and never blocks this one.
    try { fs.rmSync(path.join(root, entry.name), { recursive: true, force: true }); } catch { /* Retried next time. */ }
  }
}

/** Download and verify the share's newer release into `<root>\app-<version>`. */
export async function downloadRelease(request: DownloadRequest, progress: (done: number, total: number) => void): Promise<{ version: string; reused: number; copied: number }> {
  const manifest = await readManifest(request.share, request.publicKeyPem);
  if (!isNewer(manifest, request.installed)) throw new UpdateRefusal(`The share offers ${manifest.version}, which is not newer than ${request.installed}; nothing was downloaded.`);
  if (manifest.version === request.skip) throw new UpdateRefusal(`Version ${manifest.version} was rolled back or did not start; it is not downloaded again.`);
  const target = path.join(request.root, `app-${manifest.version}`);
  const total = manifest.files.reduce((sum, file) => sum + file.size, 0);
  if (fs.existsSync(target)) {
    let checked = 0; let intact = true;
    for (const file of manifest.files) {
      if (!await matches(path.join(target, ...file.path.split('/')), file.size, file.sha256, () => progress(checked, total))) { intact = false; break; }
      checked += file.size; progress(checked, total);
    }
    if (intact) {
      progress(total, total);
      return { version: manifest.version, reused: manifest.files.length, copied: 0 };
    }
    // BUG-157: a copy that does not match (half deleted, or changed on disk) is never used. It is always newer than
    // the running version, so never the active folder: set it aside under a staging name (removed below with the
    // other leftovers) and copy the release again, verifying every file.
    try { fs.renameSync(target, path.join(request.root, `staging-${crypto.randomBytes(8).toString('hex')}`)); } catch (error: unknown) {
      const code = (error as NodeJS.ErrnoException).code ?? 'error';
      throw new UpdateRefusal(`app-${manifest.version} does not match the release and could not be replaced (${code}); a file in it may be in use. Remove that folder from ${request.root}, then check again.`);
    }
  }
  const space = await fs.promises.statfs(request.root);
  if (space.bavail * space.bsize < total + FREE_SPACE_MARGIN) throw new UpdateRefusal(`Not enough free disk space for VOID HORIZON ${manifest.version} (${Math.ceil(total / 1024 ** 2)} MiB needed).`);
  removeStaleStaging(request.root);
  const staging = path.join(request.root, `staging-${crypto.randomBytes(8).toString('hex')}`);
  fs.mkdirSync(staging);
  const source = path.join(request.share, 'releases', manifest.version);
  let done = 0; let reused = 0; let copied = 0;
  try {
    for (const file of manifest.files) {
      const parts = file.path.split('/');
      const to = path.join(staging, ...parts);
      fs.mkdirSync(path.dirname(to), { recursive: true });
      const local = path.join(request.active, ...parts);
      if (await matches(local, file.size, file.sha256, () => progress(done, total))) { await copyHashed(local, to, file, (size) => progress(done + size, total)); reused++; }
      else {
        await copyHashed(path.join(source, ...parts), to, file, (size) => progress(done + size, total)).catch((error: unknown) => {
          if (error instanceof UpdateRefusal) throw error;
          const code = (error as NodeJS.ErrnoException).code;
          throw new UpdateRefusal(code === 'ENOENT' ? `The share is missing ${file.path} for ${manifest.version}.` : `Copying ${file.path} from the share failed (${code ?? 'error'}).`);
        });
        copied++;
      }
      done += file.size; progress(done, total);
    }
    fs.renameSync(staging, target);
  } catch (error: unknown) {
    fs.rmSync(staging, { recursive: true, force: true });
    throw error;
  }
  return { version: manifest.version, reused, copied };
}
