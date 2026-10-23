/**
 * Signed release manifests for app updates from the owner's home network share
 * (docs/UPDATES.md). Shared by the app (verify) and the release scripts (sign).
 *
 * - The signature is checked over the exact `latest.json` bytes before they are parsed.
 * - Every field is validated; file paths are plain relative names that cannot leave the
 *   app folder, name a Windows device or alternate data stream, or collide ignoring case.
 * - Only a strictly newer version is ever offered (no downgrade to an old signed release).
 */
import crypto from 'node:crypto';

export const MANIFEST_SCHEMA = 1;
export const PRODUCT = 'void-horizon';
export const PLATFORM = 'win32-x64';
export const MANIFEST_MAX_BYTES = 1024 * 1024;
export const SIGNATURE_MAX_BYTES = 256;
export const MAX_FILES = 5000;
export const MAX_FILE_BYTES = 1024 ** 3;
export const MAX_TOTAL_BYTES = 4 * 1024 ** 3;
const MAX_PATH_LENGTH = 200;

export interface ManifestFile { readonly path: string; readonly size: number; readonly sha256: string }
export interface ReleaseManifest {
  readonly schema: 1; readonly product: typeof PRODUCT; readonly platform: typeof PLATFORM;
  readonly version: string; readonly publishedAt: string; readonly electron: string;
  readonly keyFingerprint: string; readonly files: readonly ManifestFile[];
}

/** A refused update; `message` is a complete sentence for the Updates panel. */
export class UpdateRefusal extends Error {}

const VERSION = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
/** Plain release versions only (`1.2.3`); no prerelease or build tags. */
export function parseVersion(value: unknown): [number, number, number] | null {
  const match = typeof value === 'string' ? VERSION.exec(value) : null;
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}
export function compareVersions(a: string, b: string): number {
  const left = parseVersion(a); const right = parseVersion(b);
  if (!left || !right) throw new RangeError('Invalid version');
  for (let index = 0; index < 3; index++) if (left[index] !== right[index]) return left[index]! - right[index]!;
  return 0;
}

const SEGMENT = /^[A-Za-z0-9_()+-][A-Za-z0-9 ._()+-]*$/;
const DEVICE = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;
/** A forward-slash path inside the app folder that Windows stores exactly as written. */
export function isSafeRelativePath(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_PATH_LENGTH) return false;
  return value.split('/').every((segment) => SEGMENT.test(segment) && !DEVICE.test(segment) && !/[ .]$/.test(segment));
}

/** SHA-256 of the DER public key, as 64 lowercase hex digits; shown to the owner to compare. */
export function keyFingerprint(publicKey: crypto.KeyObject): string {
  return crypto.createHash('sha256').update(publicKey.export({ type: 'spki', format: 'der' })).digest('hex');
}
export function publicKeyFromPem(pem: string): crypto.KeyObject {
  const key = crypto.createPublicKey(pem);
  if (key.asymmetricKeyType !== 'ed25519') throw new UpdateRefusal('The bundled update key is not an Ed25519 key.');
  return key;
}

const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
function exactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  return Object.keys(value).sort().join(',') === [...keys].sort().join(',');
}

export function validateManifest(value: unknown): ReleaseManifest {
  const refuse = (reason: string): never => { throw new UpdateRefusal(`The update manifest is not valid: ${reason}.`); };
  if (!record(value) || !exactKeys(value, ['schema', 'product', 'platform', 'version', 'publishedAt', 'electron', 'keyFingerprint', 'files'])) refuse('unexpected fields');
  const manifest = value as Record<string, unknown>;
  if (manifest['schema'] !== MANIFEST_SCHEMA) refuse('unsupported schema');
  if (manifest['product'] !== PRODUCT || manifest['platform'] !== PLATFORM) refuse('it is for another product or platform');
  if (!parseVersion(manifest['version'])) refuse('invalid version');
  const published = manifest['publishedAt'];
  if (typeof published !== 'string' || published.length > 40 || Number.isNaN(Date.parse(published)) || new Date(published).toISOString() !== published) refuse('invalid publish time');
  if (typeof manifest['electron'] !== 'string' || !parseVersion(manifest['electron'])) refuse('invalid runtime version');
  if (typeof manifest['keyFingerprint'] !== 'string' || !/^[0-9a-f]{64}$/.test(manifest['keyFingerprint'])) refuse('invalid key fingerprint');
  const files = manifest['files'];
  if (!Array.isArray(files) || files.length === 0 || files.length > MAX_FILES) refuse('invalid file list');
  const seen = new Set<string>(); const directories = new Set<string>(); let total = 0;
  for (const file of files as unknown[]) {
    if (!record(file) || !exactKeys(file, ['path', 'size', 'sha256'])) refuse('invalid file entry');
    const entry = file as Record<string, unknown>;
    if (!isSafeRelativePath(entry['path'])) refuse('unsafe file path');
    const size = entry['size'];
    if (!Number.isSafeInteger(size) || (size as number) < 0 || (size as number) > MAX_FILE_BYTES) refuse('invalid file size');
    if (typeof entry['sha256'] !== 'string' || !/^[0-9a-f]{64}$/.test(entry['sha256'])) refuse('invalid file hash');
    const lower = (entry['path'] as string).toLowerCase();
    if (seen.has(lower) || directories.has(lower)) refuse('duplicate or conflicting file path');
    seen.add(lower);
    const parts = lower.split('/');
    for (let depth = 1; depth < parts.length; depth++) directories.add(parts.slice(0, depth).join('/'));
    total += size as number;
  }
  for (const directory of directories) if (seen.has(directory)) refuse('duplicate or conflicting file path');
  if (total > MAX_TOTAL_BYTES) refuse('the release is too large');
  if (!seen.has('void horizon.exe') || !seen.has('resources/app.asar')) refuse('the browser executable or application archive is missing');
  return Object.freeze({ ...(manifest as unknown as ReleaseManifest), files: Object.freeze((files as ManifestFile[]).map((file) => Object.freeze({ path: file.path, size: file.size, sha256: file.sha256 }))) });
}

/** The exact bytes that are signed and published as `latest.json`. */
export function serializeManifest(manifest: ReleaseManifest): Buffer {
  return Buffer.from(`${JSON.stringify(validateManifest(manifest), null, 2)}\n`, 'utf8');
}
export function signManifest(bytes: Buffer, privateKey: crypto.KeyObject): string {
  return `${crypto.sign(null, bytes, privateKey).toString('base64')}\n`;
}

/** Verify `latest.json` against `latest.json.sig` with the pinned key, then parse and validate it. */
export function verifySignedManifest(bytes: Buffer, signatureText: Buffer, publicKey: crypto.KeyObject): ReleaseManifest {
  if (bytes.length > MANIFEST_MAX_BYTES) throw new UpdateRefusal('The update manifest is too large.');
  if (signatureText.length > SIGNATURE_MAX_BYTES) throw new UpdateRefusal('The update signature is not valid.');
  const text = signatureText.toString('latin1').replace(/\r?\n$/, '');
  if (!/^[A-Za-z0-9+/]{86}==$/.test(text)) throw new UpdateRefusal('The update signature is not valid.');
  const signature = Buffer.from(text, 'base64');
  if (signature.length !== 64 || !crypto.verify(null, bytes, publicKey, signature)) {
    throw new UpdateRefusal('The update is not signed with this installation\'s release key, so it was refused.');
  }
  let parsed: unknown;
  try { parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); }
  catch { throw new UpdateRefusal('The update manifest is not valid: not UTF-8 JSON.'); }
  const manifest = validateManifest(parsed);
  if (manifest.keyFingerprint !== keyFingerprint(publicKey)) throw new UpdateRefusal('The update manifest names a different release key.');
  return manifest;
}

/** True only for a strictly newer version; an older or equal signed release is never offered. */
export function isNewer(manifest: ReleaseManifest, installed: string): boolean {
  return compareVersions(manifest.version, installed) > 0;
}
