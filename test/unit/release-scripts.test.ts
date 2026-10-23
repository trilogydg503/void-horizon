import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { keyFingerprint, publicKeyFromPem, verifySignedManifest } from '../../src/main/update/manifest';

const ROOT = path.join(__dirname, '..', '..', '..');
const PASS = 'correct horse battery staple';
const run = (script: string, args: string[], input: string): { status: number | null; output: string } => {
  const result = spawnSync(process.execPath, [path.join(ROOT, 'scripts', script), ...args], { input, encoding: 'utf8', timeout: 60_000 });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
};
const sha = (file: string): string => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

async function fakePackage(directory: string, version: string, publicPem: string): Promise<string> {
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
  return app;
}

test('release keygen and publish sign a share that only accepts newer, matching, untampered releases', async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'vh-release-'));
  try {
    const key = path.join(temp, 'signing', 'key.pem'); const pub = path.join(temp, 'public.pem');
    const share = path.join(temp, 'share'); fs.mkdirSync(share);
    const keys = ['--key=' + key, '--public-key=' + pub];

    assert.match(run('release-keygen.mjs', keys, 'too short\ntoo short\n').output, /at least 12 characters/);
    assert.match(run('release-keygen.mjs', keys, `${PASS}\nsomething else\n`).output, /did not match; nothing was written/);
    assert.equal(fs.existsSync(key), false);
    const made = run('release-keygen.mjs', keys, `${PASS}\n${PASS}\n`);
    assert.equal(made.status, 0, made.output);
    const pem = fs.readFileSync(pub, 'utf8'); const publicKey = publicKeyFromPem(pem);
    assert.match(made.output, new RegExp(`Key fingerprint: ${keyFingerprint(publicKey)}`));
    assert.match(fs.readFileSync(key, 'utf8'), /BEGIN ENCRYPTED PRIVATE KEY/);
    assert.throws(() => crypto.createPrivateKey({ key: fs.readFileSync(key, 'utf8'), passphrase: 'wrong passphrase!' }));
    const keyBytes = fs.readFileSync(key);
    assert.match(run('release-keygen.mjs', keys, `${PASS}\n${PASS}\n`).output, /already exists/);
    assert.deepEqual(fs.readFileSync(key), keyBytes);

    const first = await fakePackage(temp, '0.1.0', pem);
    const publish = (app: string, input = `${PASS}\n`): { status: number | null; output: string } =>
      run('release-publish.mjs', ['--app-dir=' + app, '--share=' + share, ...keys], input);
    const wrong = publish(first, 'not the passphrase\n');
    assert.notEqual(wrong.status, 0); assert.match(wrong.output, /could not be opened/);
    assert.deepEqual(fs.readdirSync(share), []);

    const published = publish(first);
    assert.equal(published.status, 0, published.output);
    const manifest = verifySignedManifest(fs.readFileSync(path.join(share, 'latest.json')), fs.readFileSync(path.join(share, 'latest.json.sig')), publicKey);
    assert.equal(manifest.version, '0.1.0'); assert.equal(manifest.electron, '44.9.3');
    assert.deepEqual(manifest.files.map((file) => file.path), ['VOID HORIZON.exe', 'locales/en-US.pak', 'resources/app.asar', 'version']);
    for (const file of manifest.files) {
      const copied = path.join(share, 'releases', '0.1.0', ...file.path.split('/'));
      assert.equal(sha(copied), file.sha256); assert.equal(sha(path.join(first, ...file.path.split('/'))), file.sha256);
    }
    assert.deepEqual(fs.readdirSync(share).sort(), ['install.ps1', 'latest.json', 'latest.json.sig', 'releases'].filter((name) => name !== 'install.ps1' || fs.existsSync(path.join(ROOT, 'scripts', 'install-from-share.ps1'))));

    assert.match(publish(first).output, /already offers 0\.1\.0/);
    const stranger = crypto.generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' }).toString();
    assert.match(publish(await fakePackage(path.join(temp, 'other'), '0.1.1', stranger)).output, /bundles a different release key/);

    const latest = path.join(share, 'latest.json'); const good = fs.readFileSync(latest);
    fs.writeFileSync(latest, good.toString().replace('"0.1.0"', '"9.9.9"'));
    assert.match(publish(await fakePackage(path.join(temp, 'tampered'), '0.1.1', pem)).output, /not signed with this installation's release key/);
    fs.writeFileSync(latest, good);

    const second = publish(await fakePackage(path.join(temp, 'next'), '0.1.1', pem));
    assert.equal(second.status, 0, second.output);
    assert.equal(verifySignedManifest(fs.readFileSync(latest), fs.readFileSync(`${latest}.sig`), publicKey).version, '0.1.1');
    assert.deepEqual(fs.readdirSync(path.join(share, 'releases')).sort(), ['0.1.0', '0.1.1']);
    assert.deepEqual(fs.readdirSync(share).filter((name) => name.endsWith('.tmp')), []);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
