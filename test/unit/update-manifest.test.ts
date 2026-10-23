import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';
import {
  compareVersions, isNewer, isSafeRelativePath, keyFingerprint, MANIFEST_MAX_BYTES, publicKeyFromPem, serializeManifest, signManifest,
  UpdateRefusal, validateManifest, verifySignedManifest, type ReleaseManifest,
} from '../../src/main/update/manifest';

const owner = crypto.generateKeyPairSync('ed25519');
const stranger = crypto.generateKeyPairSync('ed25519');
const hash = (text: string): string => crypto.createHash('sha256').update(text).digest('hex');
function manifest(overrides: Partial<Record<keyof ReleaseManifest, unknown>> = {}): ReleaseManifest {
  return {
    schema: 1, product: 'void-horizon', platform: 'win32-x64', version: '0.1.1', publishedAt: '2026-10-23T20:00:00.000Z', electron: '44.9.3',
    keyFingerprint: keyFingerprint(owner.publicKey),
    files: [{ path: 'VOID HORIZON.exe', size: 3, sha256: hash('exe') }, { path: 'resources/app.asar', size: 4, sha256: hash('asar') },
      { path: 'locales/es-419.pak', size: 0, sha256: hash('') }],
    ...overrides,
  } as ReleaseManifest;
}
const signed = (value: ReleaseManifest, key = owner.privateKey): { bytes: Buffer; sig: Buffer } => {
  const bytes = serializeManifest(value);
  return { bytes, sig: Buffer.from(signManifest(bytes, key)) };
};
const refused = (run: () => unknown, pattern: RegExp): void => { assert.throws(run, (error: unknown) => error instanceof UpdateRefusal && pattern.test(error.message)); };

test('a manifest signed by the pinned owner key verifies and round-trips exactly', () => {
  const { bytes, sig } = signed(manifest());
  const result = verifySignedManifest(bytes, sig, owner.publicKey);
  assert.equal(result.version, '0.1.1');
  assert.deepEqual(serializeManifest(result), bytes);
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result.files) && Object.isFrozen(result.files[0]));
  // CRLF from a Windows editor on the signature file is tolerated; nothing else is.
  assert.equal(verifySignedManifest(bytes, Buffer.from(sig.toString().replace('\n', '\r\n')), owner.publicKey).version, '0.1.1');
});

test('one changed byte, a stranger key or a malformed signature is refused before parsing', () => {
  const { bytes, sig } = signed(manifest());
  const tampered = Buffer.from(bytes); tampered[tampered.indexOf('0.1.1') + 4] = 0x32;
  refused(() => verifySignedManifest(tampered, sig, owner.publicKey), /not signed with this installation's release key/);
  const other = signed(manifest(), stranger.privateKey);
  refused(() => verifySignedManifest(other.bytes, other.sig, owner.publicKey), /not signed/);
  for (const bad of ['', 'not base64', `${sig.toString().trim()}x`, ` ${sig.toString()}`, Buffer.alloc(300, 0x41).toString()]) {
    refused(() => verifySignedManifest(bytes, Buffer.from(bad), owner.publicKey), /signature is not valid/);
  }
  const garbage = Buffer.from('{not json', 'utf8');
  refused(() => verifySignedManifest(garbage, Buffer.from(signManifest(garbage, owner.privateKey)), owner.publicKey), /not UTF-8 JSON/);
  refused(() => verifySignedManifest(Buffer.alloc(MANIFEST_MAX_BYTES + 1), sig, owner.publicKey), /too large/);
});

test('a correctly signed manifest that names another key is still refused', () => {
  const { bytes, sig } = signed(manifest({ keyFingerprint: keyFingerprint(stranger.publicKey) }));
  refused(() => verifySignedManifest(bytes, sig, owner.publicKey), /different release key/);
});

test('only strictly newer plain versions are offered', () => {
  assert.equal(isNewer(manifest({ version: '0.1.1' }), '0.1.0'), true);
  assert.equal(isNewer(manifest({ version: '0.1.0' }), '0.1.0'), false);
  assert.equal(isNewer(manifest({ version: '0.0.9' }), '0.1.0'), false);
  assert.equal(compareVersions('0.10.0', '0.9.9') > 0, true);
  assert.equal(compareVersions('1.0.0', '0.99.99') > 0, true);
  for (const version of ['1.0', '01.0.0', '1.0.0-beta', '1.0.0+build', 'v1.0.0', ' 1.0.0', 1]) refused(() => validateManifest(manifest({ version })), /invalid version/);
});

test('file paths cannot leave the app folder, name devices or streams, or collide', () => {
  for (const good of ['VOID HORIZON.exe', 'resources/app.asar', 'locales/es-419.pak', 'resources/filter-notices/NOTICE.md']) assert.equal(isSafeRelativePath(good), true, good);
  for (const bad of ['../evil.exe', 'resources/../../evil', './x', '/abs', 'C:/x', 'C:x', 'a\\b', 'app.asar:stream', 'nul', 'NUL.txt', 'com1',
    'lpt9.log', 'a/', '/', '', 'trailing.', 'trailing ', ' lead', 'a//b', '%APPDATA%', 'a\u0000b', 'é.pak', 'x'.repeat(201)]) {
    assert.equal(isSafeRelativePath(bad), false, JSON.stringify(bad));
  }
  const base = manifest().files;
  refused(() => validateManifest(manifest({ files: [...base, { path: 'Resources/App.asar', size: 1, sha256: hash('x') }] })), /duplicate or conflicting/);
  refused(() => validateManifest(manifest({ files: [...base, { path: 'resources', size: 1, sha256: hash('x') }] })), /duplicate or conflicting/);
  refused(() => validateManifest(manifest({ files: [...base, { path: 'VOID HORIZON.exe/inner', size: 1, sha256: hash('x') }] })), /duplicate or conflicting/);
  refused(() => validateManifest(manifest({ files: [...base, { path: '../evil.exe', size: 1, sha256: hash('x') }] })), /unsafe file path/);
});

test('every field is exact, bounded and required', () => {
  const base = manifest();
  refused(() => validateManifest({ ...base, extra: true }), /unexpected fields/);
  refused(() => validateManifest(manifest({ schema: 2 })), /unsupported schema/);
  refused(() => validateManifest(manifest({ product: 'other' })), /another product/);
  refused(() => validateManifest(manifest({ platform: 'linux-x64' })), /another product/);
  refused(() => validateManifest(manifest({ publishedAt: '2026-10-23' })), /publish time/);
  refused(() => validateManifest(manifest({ electron: 'latest' })), /runtime version/);
  refused(() => validateManifest(manifest({ keyFingerprint: 'AB'.repeat(32) })), /key fingerprint/);
  refused(() => validateManifest(manifest({ files: [] })), /invalid file list/);
  refused(() => validateManifest(manifest({ files: Array.from({ length: 5001 }, (_, index) => ({ path: `f${index}`, size: 0, sha256: hash('') })) })), /invalid file list/);
  refused(() => validateManifest(manifest({ files: [{ ...base.files[0]!, size: -1 }, base.files[1]!] })), /invalid file size/);
  refused(() => validateManifest(manifest({ files: [{ ...base.files[0]!, size: 1.5 }, base.files[1]!] })), /invalid file size/);
  refused(() => validateManifest(manifest({ files: [{ ...base.files[0]!, sha256: 'A'.repeat(64) }, base.files[1]!] })), /invalid file hash/);
  refused(() => validateManifest(manifest({ files: [{ ...base.files[0]!, mode: 0o755 }, base.files[1]!] })), /invalid file entry/);
  refused(() => validateManifest(manifest({ files: [base.files[1]!] })), /executable or application archive is missing/);
  const huge = Array.from({ length: 5 }, (_, index) => ({ path: `big${index}.bin`, size: 1024 ** 3, sha256: hash('') }));
  refused(() => validateManifest(manifest({ files: [...base.files, ...huge] })), /too large/);
});

test('the bundled key loader accepts only Ed25519 public keys', () => {
  const pem = owner.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  assert.equal(keyFingerprint(publicKeyFromPem(pem)), keyFingerprint(owner.publicKey));
  const rsa = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }).publicKey.export({ type: 'spki', format: 'pem' }).toString();
  refused(() => publicKeyFromPem(rsa), /not an Ed25519 key/);
});
