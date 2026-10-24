"""Exercise authentication, original tamper, stranger keys, and key replacement."""
from patchlib import already_applied, apply

# BUG-101/102 later extended the fixtures import and the powershell() helper.
already_applied('BUG-098 first-install regressions', [
    ('test/install/run.ts', "import { makeBootstrap, openBootstrap } from '../update/bootstrap';"),
    ('test/install/run.ts', "BUG-098: changing keys requires an explicitly authenticated new bootstrap; the old key refuses it"),
])

apply('BUG-098 first-install regressions', [
    ('test/install/run.ts',
     "import { fakePackage, makeReleaseKey, publishTo, sha256 } from '../update/fixtures';",
     "import crypto from 'node:crypto';\nimport { fakePackage, makeReleaseKey, PASSPHRASE, publishTo, sha256 } from '../update/fixtures';\nimport { makeBootstrap, openBootstrap } from '../update/bootstrap';"),
    ('test/install/run.ts', 'const results: string[] = [];', "let bootstrap: string;\nconst results: string[] = [];"),
    ('test/install/run.ts',
     "path.join(share, 'install.ps1'))} -InstallRoot",
     "path.join(bootstrap, 'install.ps1'))} -Share ${quote(share)} -InstallRoot"),
    ('test/install/run.ts',
     "  pass('publish places install.ps1 at the share root');",
     """  const packaged = path.join(TEMP, 'pkg', 'app-0.1.0');
  const trusted = makeBootstrap(TEMP, packaged); bootstrap = trusted.folder;
  const corrupted = path.join(TEMP, 'changed-bootstrap.zip'); fs.copyFileSync(trusted.zip, corrupted);
  fs.appendFileSync(corrupted, 'tampered');
  const badDestination = path.join(TEMP, 'must-not-extract');
  const badZip = openBootstrap(corrupted, trusted.digest, badDestination);
  assert.notEqual(badZip.status, 0); assert.match(badZip.output, /SHA-256 does not match/);
  assert.equal(fs.existsSync(badDestination), false);
  pass('BUG-098: bootstrap bytes are authenticated before extraction or executing the bundled runtime');
  const legacy = powershell(`& ${quote(path.join(share, 'install.ps1'))}`);
  assert.notEqual(legacy.status, 0); assert.match(legacy.output, /authenticated install-bootstrap/);
  pass('BUG-098: publishing replaces the legacy share installer with a fail-closed instruction');

  const latestPath = path.join(share, 'latest.json'); const originalManifest = fs.readFileSync(latestPath);
  const sigPath = latestPath + '.sig'; const originalSignature = fs.readFileSync(sigPath);
  const sourceExe = path.join(share, 'releases', '0.1.0', 'VOID HORIZON.exe'); const originalExe = fs.readFileSync(sourceExe);
  const attacked = JSON.parse(originalManifest.toString()) as { files: { path: string; size: number; sha256: string }[] };
  fs.writeFileSync(sourceExe, 'substituted executable - never executed');
  const exeEntry = attacked.files.find((file) => file.path === 'VOID HORIZON.exe')!;
  exeEntry.size = fs.statSync(sourceExe).size; exeEntry.sha256 = sha256(sourceExe);
  fs.writeFileSync(latestPath, JSON.stringify(attacked));
  const deniedRoot = path.join(TEMP, 'denied'); const deniedLinks = path.join(TEMP, 'denied-links'); fs.mkdirSync(deniedLinks);
  const attack = install(share, deniedRoot, [deniedLinks]);
  assert.notEqual(attack.status, 0); assert.match(attack.output, /not signed with this installation/);
  assert.equal(fs.existsSync(deniedRoot), false); assert.deepEqual(entries(deniedLinks), []);
  fs.writeFileSync(sourceExe, originalExe); fs.writeFileSync(latestPath, originalManifest);
  pass('BUG-098: original replaced-exe/edited-hash/unchanged-fingerprint attack is refused before installation');

  const stranger = crypto.generateKeyPairSync('ed25519');
  fs.writeFileSync(sigPath, crypto.sign(null, originalManifest, stranger.privateKey).toString('base64'));
  const alien = install(share, deniedRoot, [deniedLinks]);
  assert.notEqual(alien.status, 0); assert.match(alien.output, /not signed with this installation/);
  fs.rmSync(sigPath);
  const missingSignature = install(share, deniedRoot, [deniedLinks]);
  assert.notEqual(missingSignature.status, 0); assert.equal(fs.existsSync(deniedRoot), false);
  fs.writeFileSync(sigPath, originalSignature);
  pass('BUG-098: stranger-key and missing-signature releases are refused without install changes');
  const signingKey = crypto.createPrivateKey({ key: fs.readFileSync(key.keyFile), passphrase: PASSPHRASE });
  const signLatest = (): void => { fs.writeFileSync(sigPath, crypto.sign(null, fs.readFileSync(latestPath), signingKey).toString('base64')); };
"""),
    ('test/install/run.ts',
     "  fs.writeFileSync(latest, JSON.stringify(unsafe));",
     "  fs.writeFileSync(latest, JSON.stringify(unsafe)); signLatest();"),
    ('test/install/run.ts',
     r'/unsafe file path: \.\.\/evil\.txt/', r'/unsafe file path/'),
    ('test/install/run.ts',
     "  fs.writeFileSync(latest, signed);\n  pass('a path that leaves",
     "  fs.writeFileSync(latest, signed); signLatest();\n  pass('a path that leaves"),
    ('test/install/run.ts',
     "  fs.writeFileSync(latest, JSON.stringify(tooLarge));",
     "  fs.writeFileSync(latest, JSON.stringify(tooLarge)); signLatest();"),
    ('test/install/run.ts', r'/4 GiB release limit/', r'/release is too large|4 GiB release limit/'),
    ('test/install/run.ts',
     "  fs.writeFileSync(latest, signed);\n  pass('BUG-097: aggregate",
     "  fs.writeFileSync(latest, signed); signLatest();\n  pass('BUG-097: aggregate"),
    ('test/install/run.ts',
     "  console.log(`Install summary: ${results.length} PASS`);",
     """  const replacementDir = path.join(TEMP, 'replacement'); fs.mkdirSync(replacementDir);
  const replacementKey = makeReleaseKey(replacementDir);
  const replacementShare = path.join(replacementDir, 'share'); fs.mkdirSync(replacementShare);
  const replacementApp = await fakePackage(path.join(replacementDir, 'pkg'), '0.2.0', replacementKey.pem);
  assert.equal(publishTo(replacementShare, replacementApp, replacementKey).status, 0);
  const oldKeyRefuses = install(replacementShare, root, [desktop]);
  assert.notEqual(oldKeyRefuses.status, 0); assert.equal(linkTarget(current), real(path.join(root, 'app-0.1.1')));
  bootstrap = makeBootstrap(replacementDir, replacementApp).folder;
  const replaced = install(replacementShare, root, [desktop]);
  assert.equal(replaced.status, 0, replaced.output);
  assert.equal(linkTarget(current), real(path.join(root, 'app-0.2.0')));
  pass('BUG-098: changing keys requires an explicitly authenticated new bootstrap; the old key refuses it');

  console.log(`Install summary: ${results.length} PASS`);
"""),
    ('test/e2e-update/run.ts',
     "import { makeReleaseKey, publishTo, ROOT, sha256 } from '../update/fixtures';",
     "import { makeReleaseKey, publishTo, ROOT, sha256 } from '../update/fixtures';\nimport { makeBootstrap } from '../update/bootstrap';"),
    ('test/e2e-update/run.ts',
     "  const install = powershell(`& ${quote(path.join(SHARE, 'install.ps1'))} -InstallRoot",
     "  const bootstrap = makeBootstrap(TEMP, first);\n  const install = powershell(`& ${quote(path.join(bootstrap.folder, 'install.ps1'))} -Share ${quote(SHARE)} -InstallRoot"),
])
