/**
 * Updater U2 (docs/UPDATES.md): first install from a share, run as the owner would run it.
 * Real release key, real publish script and real install.ps1 under Windows PowerShell,
 * all inside one TEMP folder: never the owner's install folder, shortcuts or profile.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fakePackage, makeReleaseKey, publishTo, sha256 } from '../update/fixtures';

// Long names, as Windows shortcuts report them (TEMP is often an 8.3 short path).
const TEMP = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'vh-install-')));
const results: string[] = [];
function pass(name: string): void { results.push(name); console.log(`PASS [install] ${name}`); }

const quote = (value: string): string => `'${value.replaceAll("'", "''")}'`;
function powershell(command: string): { status: number | null; output: string } {
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command], { encoding: 'utf8', timeout: 180_000 });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}
function install(share: string, root: string, folders: string[], checks: 'on' | 'off' = 'on'): { status: number | null; output: string } {
  return powershell(`& ${quote(path.join(share, 'install.ps1'))} -InstallRoot ${quote(root)} -ShortcutFolders ${folders.map(quote).join(',')} -Checks ${checks} -Yes`);
}
const shortcutTarget = (link: string): string => powershell(`(New-Object -ComObject WScript.Shell).CreateShortcut(${quote(link)}).TargetPath`).output.trim();
// Real paths: TEMP may be spelled with 8.3 short names on one side only.
const linkTarget = (junction: string): string => fs.realpathSync.native(path.resolve(fs.readlinkSync(junction))).toLowerCase();
const real = (target: string): string => fs.realpathSync.native(target).toLowerCase();
const entries = (directory: string): string[] => fs.readdirSync(directory).sort();

async function main(): Promise<void> {
  const key = makeReleaseKey(TEMP);
  const share = path.join(TEMP, 'share'); fs.mkdirSync(share);
  const published = publishTo(share, await fakePackage(path.join(TEMP, 'pkg'), '0.1.0', key.pem), key);
  assert.equal(published.status, 0, published.output);
  assert.ok(fs.existsSync(path.join(share, 'install.ps1')));
  pass('publish places install.ps1 at the share root');

  const root = path.join(TEMP, 'install'); const desktop = path.join(TEMP, 'desktop'); const start = path.join(TEMP, 'start');
  fs.mkdirSync(desktop); fs.mkdirSync(start);
  const first = install(share, root, [desktop, start]);
  assert.equal(first.status, 0, first.output);
  const app = path.join(root, 'app-0.1.0'); const current = path.join(root, 'current');
  const manifest = JSON.parse(fs.readFileSync(path.join(share, 'latest.json'), 'utf8')) as { files: { path: string; sha256: string }[]; keyFingerprint: string };
  assert.match(first.output, new RegExp(`Release key fingerprint: ${manifest.keyFingerprint}`));
  for (const file of manifest.files) assert.equal(sha256(path.join(app, ...file.path.split('/'))), file.sha256, file.path);
  assert.ok(fs.lstatSync(current).isSymbolicLink(), 'current is a link');
  assert.equal(linkTarget(current), real(app));
  const config = JSON.parse(fs.readFileSync(path.join(root, 'install.json'), 'utf8')) as { schema: number; share: string; checks: boolean };
  assert.deepEqual({ ...config, share: real(config.share) }, { schema: 1, share: real(share), checks: true });
  for (const folder of [desktop, start]) assert.equal(shortcutTarget(path.join(folder, 'VOID HORIZON.lnk')).toLowerCase(), path.join(current, 'VOID HORIZON.exe').toLowerCase());
  assert.deepEqual(entries(root), ['app-0.1.0', 'current', 'install.json']);
  pass('installs 0.1.0: every file hash-checked, current junction, install.json, Desktop and Start shortcuts');

  const other = path.join(TEMP, 'other-desktop'); fs.mkdirSync(other);
  const foreign = path.join(other, 'VOID HORIZON.lnk');
  assert.equal(powershell(`$s = (New-Object -ComObject WScript.Shell).CreateShortcut(${quote(foreign)}); $s.TargetPath = 'C:\\Windows\\notepad.exe'; $s.Save()`).status, 0);
  const repair = install(share, root, [desktop, start, other], 'off');
  assert.equal(repair.status, 0, repair.output);
  assert.match(repair.output, /already installed and matches/);
  assert.match(repair.output, /Kept .*other-desktop\\VOID HORIZON\.lnk unchanged/);
  assert.equal(shortcutTarget(foreign).toLowerCase(), 'c:\\windows\\notepad.exe');
  assert.equal((JSON.parse(fs.readFileSync(path.join(root, 'install.json'), 'utf8')) as { checks: boolean }).checks, false);
  pass('rerun repairs only; a shortcut to another program is kept; the checks choice is updated');

  assert.equal(publishTo(share, await fakePackage(path.join(TEMP, 'pkg2'), '0.1.1', key.pem, { 'resources/extra.txt': 'new in 0.1.1' }), key).status, 0);
  const locale = path.join(share, 'releases', '0.1.1', 'locales', 'en-US.pak'); const good = fs.readFileSync(locale);
  fs.writeFileSync(locale, Buffer.alloc(2 * 1024 * 1024, 65));
  const oversized = install(share, root, [desktop]);
  assert.notEqual(oversized.status, 0); assert.match(oversized.output, /exceeds manifest size/);
  assert.deepEqual(entries(root), ['app-0.1.0', 'current', 'install.json']);
  assert.equal(linkTarget(current), real(app));
  pass('BUG-097: oversized share bytes are refused before copying and leave current unchanged');

  fs.writeFileSync(locale, 'LOCALE'); // same length: the hash, rather than the size, must refuse it.
  const tampered = install(share, root, [desktop]);
  assert.notEqual(tampered.status, 0);
  assert.match(tampered.output, /locales\/en-US\.pak on the share does not match latest\.json; nothing was installed/);
  assert.deepEqual(entries(root), ['app-0.1.0', 'current', 'install.json']);
  assert.equal(linkTarget(current), real(app));
  pass('a tampered share file is refused; no staging folder is left and current is unchanged');

  fs.writeFileSync(locale, good);
  const second = install(share, root, [desktop]);
  assert.equal(second.status, 0, second.output);
  assert.equal(linkTarget(current), real(path.join(root, 'app-0.1.1')));
  assert.equal(fs.readFileSync(path.join(current, 'resources', 'extra.txt'), 'utf8'), 'new in 0.1.1');
  assert.deepEqual(entries(root), ['app-0.1.0', 'app-0.1.1', 'current', 'install.json']);
  pass('installing 0.1.1 moves current and keeps 0.1.0 for rollback');

  const latest = path.join(share, 'latest.json'); const signed = fs.readFileSync(latest, 'utf8');
  const unsafe = JSON.parse(signed) as { files: unknown[] };
  unsafe.files.push({ path: '../evil.txt', size: 1, sha256: '0'.repeat(64) });
  fs.writeFileSync(latest, JSON.stringify(unsafe));
  const fresh = path.join(TEMP, 'fresh');
  const traversal = install(share, fresh, [desktop]);
  assert.notEqual(traversal.status, 0); assert.match(traversal.output, /unsafe file path: \.\.\/evil\.txt/);
  assert.equal(fs.existsSync(fresh), false);
  fs.writeFileSync(latest, signed);
  pass('a path that leaves the install folder is refused before anything is created');

  const tooLarge = JSON.parse(signed) as { files: { path: string; size: number; sha256: string }[] };
  tooLarge.files = ['VOID HORIZON.exe', 'resources/app.asar', 'one.bin', 'two.bin', 'three.bin']
    .map((file) => ({ path: file, size: 1024 ** 3, sha256: '0'.repeat(64) }));
  fs.writeFileSync(latest, JSON.stringify(tooLarge));
  const totalLimit = install(share, fresh, [desktop]);
  assert.notEqual(totalLimit.status, 0); assert.match(totalLimit.output, /4 GiB release limit/);
  assert.equal(fs.existsSync(fresh), false, 'aggregate limit fails before creating the install root');
  fs.writeFileSync(latest, signed);
  pass('BUG-097: aggregate manifest sizes above 4 GiB are refused without creating any files');

  const blocked = path.join(TEMP, 'blocked'); fs.mkdirSync(path.join(blocked, 'current'), { recursive: true });
  fs.writeFileSync(path.join(blocked, 'current', 'keep.txt'), 'owner data');
  const refused = install(share, blocked, [desktop]);
  assert.notEqual(refused.status, 0); assert.match(refused.output, /is a real folder, not the install link/);
  assert.equal(fs.readFileSync(path.join(blocked, 'current', 'keep.txt'), 'utf8'), 'owner data');
  pass('a real folder named current is never replaced');

  console.log(`Install summary: ${results.length} PASS`);
}

main().catch((error: unknown) => {
  console.error('FAIL [install]', error);
  process.exitCode = 1;
}).finally(() => {
  // Junction links are removed as links; rmSync never follows them into their targets.
  try { fs.rmSync(TEMP, { recursive: true, force: true }); } catch (error: unknown) { console.error('Cleanup failed', TEMP, error); }
});
