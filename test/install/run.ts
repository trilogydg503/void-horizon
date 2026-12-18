/**
 * Updater U2 (docs/UPDATES.md): first install from a share, run as the owner would run it.
 * Real release key, real publish script and real install.ps1 under Windows PowerShell,
 * all inside one TEMP folder: never the owner's install folder, shortcuts or profile.
 */
import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fakePackage, makeReleaseKey, PASSPHRASE, publishTo, ROOT, runScript, sha256 } from '../update/fixtures';
import { makeBootstrap, openBootstrap } from '../update/bootstrap';

// Long names, as Windows shortcuts report them (TEMP is often an 8.3 short path).
const TEMP = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'vh-install-')));
let bootstrap: string;
const results: string[] = [];
// Uninstall stages write a Settings > Apps entry only here, never the real one; removed afterwards.
const TEST_KEY = `HKCU:\\Software\\VoidHorizonTest-${crypto.randomBytes(8).toString('hex')}`;
const APPS_KEY = `${TEST_KEY}\\Uninstall\\VOID HORIZON`;
const REAL_APPS_KEY = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\VOID HORIZON';
function pass(name: string): void { results.push(name); console.log(`PASS [install] ${name}`); }

// BUG-107: PowerShell 7 puts its Core-only Utility module first on PSModulePath, and a Windows PowerShell
// child started from that environment inherits it: Get-FileHash then cannot load. Every child here does.
const SHADOW = path.join(TEMP, 'ps7-modules');
fs.mkdirSync(path.join(SHADOW, 'Microsoft.PowerShell.Utility'), { recursive: true });
fs.writeFileSync(path.join(SHADOW, 'Microsoft.PowerShell.Utility', 'Microsoft.PowerShell.Utility.psd1'), ['@{',
  "  GUID = '1da87e53-152b-403e-98dc-74d7b4d63d59'", "  ModuleVersion = '7.0.0.0'", "  CompatiblePSEditions = @('Core')",
  "  PowerShellVersion = '7.0'", "  CmdletsToExport = @('Get-FileHash')", '}'].join('\r\n'));
const CHILD_ENV = { ...process.env, PSModulePath: [SHADOW, process.env['PSModulePath']].filter(Boolean).join(';') };

const quote = (value: string): string => `'${value.replaceAll("'", "''")}'`;
function powershell(command: string, cwd?: string): { status: number | null; output: string } {
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command], { encoding: 'utf8', timeout: 180_000, cwd, env: CHILD_ENV });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}
function install(share: string, root: string, folders: string[], checks: 'on' | 'off' = 'on'): { status: number | null; output: string } {
  return powershell(`& ${quote(path.join(bootstrap, 'install.ps1'))} -Share ${quote(share)} -InstallRoot ${quote(root)} -ShortcutFolders ${folders.map(quote).join(',')} -Checks ${checks} -Yes`);
}
const shortcutTarget = (link: string): string => powershell(`(New-Object -ComObject WScript.Shell).CreateShortcut(${quote(link)}).TargetPath`).output.trim();
// Real paths: TEMP may be spelled with 8.3 short names on one side only.
const linkTarget = (junction: string): string => fs.realpathSync.native(path.resolve(fs.readlinkSync(junction))).toLowerCase();
const real = (target: string): string => fs.realpathSync.native(target).toLowerCase();
const entries = (directory: string): string[] => fs.readdirSync(directory).sort();
/** A Settings > Apps entry's values, or null when the key does not exist. */
function appsEntry(key: string): Record<string, unknown> | null {
  const read = powershell(`if (Test-Path -LiteralPath ${quote(key)}) { Get-ItemProperty -LiteralPath ${quote(key)} | Select-Object DisplayName, DisplayIcon, InstallLocation, UninstallString, NoModify, NoRepair | ConvertTo-Json -Compress } else { 'null' }`);
  assert.equal(read.status, 0, read.output);
  return JSON.parse(read.output.trim()) as Record<string, unknown> | null;
}

async function main(): Promise<void> {
  const key = makeReleaseKey(TEMP);
  const share = path.join(TEMP, 'share'); fs.mkdirSync(share);
  const published = publishTo(share, await fakePackage(path.join(TEMP, 'pkg'), '0.1.0', key.pem), key);
  assert.equal(published.status, 0, published.output);
  assert.ok(fs.existsSync(path.join(share, 'install.ps1')));
  const packaged = path.join(TEMP, 'pkg', 'app-0.1.0');
  const trusted = makeBootstrap(TEMP, packaged); bootstrap = trusted.folder;
  const corrupted = path.join(TEMP, 'changed-bootstrap.zip'); fs.copyFileSync(trusted.zip, corrupted);
  fs.appendFileSync(corrupted, 'tampered');
  const badDestination = path.join(TEMP, 'must-not-extract');
  const badZip = openBootstrap(corrupted, trusted.digest, badDestination);
  assert.notEqual(badZip.status, 0); assert.match(badZip.output, /SHA-256 does not match/);
  assert.equal(fs.existsSync(badDestination), false);
  pass('BUG-098: bootstrap bytes are authenticated before extraction or executing the bundled runtime');
  // BUG-118: a forward-slash --out (as Git Bash passes it) used to exit 1 and leave the staging folder.
  const forward = path.join(TEMP, 'slash out'); fs.mkdirSync(forward);
  const slashedZip = path.join(forward, 'install-bootstrap.zip');
  const slashedMade = runScript('release-bootstrap.mjs', [`--app-dir=${packaged}`, `--out=${slashedZip.replaceAll('\\', '/')}`], '');
  assert.equal(slashedMade.status, 0, slashedMade.output);
  assert.deepEqual(entries(forward), ['install-bootstrap.zip'], slashedMade.output);
  assert.ok(slashedMade.output.includes(sha256(slashedZip)), slashedMade.output);
  pass('BUG-118: a forward-slash --out builds the bootstrap, exits 0 and leaves no staging folder');
  // The child's process directory deliberately differs from its PowerShell location.
  const processCwd = path.join(TEMP, 'process-cwd'); const location = path.join(TEMP, 'ps-location');
  fs.mkdirSync(processCwd); fs.mkdirSync(location);
  const relative = powershell(`Set-Location -LiteralPath ${quote(location)}; & ${quote(path.join(ROOT, 'scripts', 'start-install.ps1'))} -Archive ${quote(trusted.zip)} -Sha256 ${trusted.digest} -Destination 'relative bootstrap' -ExtractOnly`, processCwd);
  assert.equal(relative.status, 0, relative.output);
  assert.ok(fs.existsSync(path.join(location, 'relative bootstrap', 'install.ps1')), relative.output);
  assert.deepEqual(entries(processCwd), []);
  pass('BUG-102: a relative -Destination resolves against the PowerShell location, not the process directory');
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


  const root = path.join(TEMP, 'install'); const desktop = path.join(TEMP, 'desktop'); const start = path.join(TEMP, 'start');
  fs.mkdirSync(desktop); fs.mkdirSync(start);
  // The regression below is only meaningful while the shadow really hides the command.
  assert.match(powershell("if (Get-Command Get-FileHash -ErrorAction SilentlyContinue) { 'visible' } else { 'hidden' }").output, /hidden/);
  const hook = path.join(TEMP, 'ambient-hook.cjs'); const hookMarker = path.join(TEMP, 'hook-ran.txt');
  fs.writeFileSync(hook, `require('node:fs').writeFileSync(${JSON.stringify(hookMarker)}, 'must not execute');`);
  const first = powershell(`$env:NODE_OPTIONS = ${quote('--require=' + hook)}; & ${quote(path.join(bootstrap, 'install.ps1'))} -Share ${quote(share)} -InstallRoot ${quote(root)} -ShortcutFolders ${quote(desktop)},${quote(start)} -Checks on -Yes`);
  assert.equal(fs.existsSync(hookMarker), false, 'ambient Node preload hooks cannot run in the verifier');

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
  assert.deepEqual(entries(root), ['app-0.1.0', 'current', 'install.json', 'uninstall.ps1']);
  assert.deepEqual(fs.readFileSync(path.join(root, 'uninstall.ps1')), fs.readFileSync(path.join(ROOT, 'scripts', 'uninstall.ps1')));
  assert.match(first.output, /To uninstall: run .*uninstall\.ps1/);
  const realLocation = appsEntry(REAL_APPS_KEY)?.['InstallLocation'];
  assert.notEqual(typeof realLocation === 'string' ? realLocation.toLowerCase() : '', root.toLowerCase(), 'a custom install folder never writes the real Settings entry');
  pass('installs 0.1.0: every file hash-checked, current junction, install.json, Desktop and Start shortcuts');
  pass('BUG-107: hashes every file although an inherited PowerShell 7 module path hides Get-FileHash');

  const slashRoot = path.join(TEMP, 'slash-install'); const slashLinks = path.join(TEMP, 'slash-links'); fs.mkdirSync(slashLinks);
  const slashed = install(share + '\\', slashRoot, [slashLinks], 'off');
  assert.equal(slashed.status, 0, slashed.output);
  assert.equal(linkTarget(path.join(slashRoot, 'current')), real(path.join(slashRoot, 'app-0.1.0')));
  pass('BUG-101: a share path ending in a backslash (as a mapped drive root always does) reaches the verifier intact');

  // BUG-105: a device that cannot reach the share is pointed to an install kit; nothing is created.
  const unreachableRoot = path.join(TEMP, 'unreachable');
  const unreachable = install(path.join(TEMP, 'no-such-share'), unreachableRoot, [deniedLinks]);
  assert.notEqual(unreachable.status, 0); assert.match(unreachable.output, /cannot\s+reach/); assert.match(unreachable.output, /install\s+kit/);
  assert.equal(fs.existsSync(unreachableRoot), false); assert.deepEqual(entries(deniedLinks), []);
  pass('BUG-105: an unreachable share is refused with directions to an install kit, before any change');

  // BUG-150: Smart App Control blocks the unsigned browser. Say so first, and default to not installing.
  // Function shadows stand in for the registry value and the keyboard; the installer itself has no test switch.
  const withPolicy = (state: number | null, name: string, reply: string | null): { status: number | null; output: string; root: string } => {
    const policyRoot = path.join(TEMP, name);
    const shadows = [
      `function global:Get-ItemProperty { [CmdletBinding()] param([string]$LiteralPath) if ($LiteralPath -notlike 'HKLM:*CI\\Policy') { throw "unexpected read: $LiteralPath" } ${state === null ? '' : `[pscustomobject]@{ VerifiedAndReputablePolicyState = ${state} }`} }`,
      `function global:Read-Host($prompt) { Write-Host "PROMPT: $prompt"; '${reply ?? ''}' }`,
    ].join('; ');
    const done = powershell(`${shadows}; & ${quote(path.join(bootstrap, 'install.ps1'))} -Share ${quote(share)} -InstallRoot ${quote(policyRoot)} -ShortcutFolders ${quote(deniedLinks)} -Checks on${reply === null ? ' -Yes' : ''}`);
    return { ...done, root: policyRoot };
  };
  for (const [name, reply] of [['sac-unattended', null], ['sac-enter', ''], ['sac-no', 'n']] as const) {
    const warned = withPolicy(1, name, reply);
    assert.equal(warned.status, 0, warned.output);
    assert.match(warned.output, /Smart App Control is ON/); assert.match(warned.output, /Nothing was installed/);
    if (reply !== null) assert.match(warned.output, /PROMPT: Install VOID HORIZON anyway\? \[y\/N\]/);
    assert.equal(fs.existsSync(warned.root), false); assert.deepEqual(entries(deniedLinks), []);
  }
  const insisted = withPolicy(1, 'sac-yes', 'y');
  assert.equal(insisted.status, 0, insisted.output); assert.match(insisted.output, /Smart App Control is ON/);
  assert.equal(insisted.output.match(/PROMPT:/g)?.length, 1, 'one question, not two');
  assert.ok(fs.existsSync(path.join(insisted.root, 'current', 'VOID HORIZON.exe')), insisted.output);
  fs.rmSync(path.join(deniedLinks, 'VOID HORIZON.lnk'));
  const evaluating = withPolicy(2, 'sac-evaluating', '');
  assert.equal(evaluating.status, 0, evaluating.output); assert.match(evaluating.output, /Smart App Control is being evaluated/);
  assert.match(evaluating.output, /PROMPT: Install VOID HORIZON\? \[Y\/n\]/);
  assert.ok(fs.existsSync(path.join(evaluating.root, 'current', 'VOID HORIZON.exe')), evaluating.output);
  fs.rmSync(path.join(deniedLinks, 'VOID HORIZON.lnk'));
  for (const [name, state] of [['sac-off', 0], ['sac-unknown', null]] as const) {
    const quiet = withPolicy(state, name, '');
    assert.equal(quiet.status, 0, quiet.output); assert.doesNotMatch(quiet.output, /Smart App Control/);
    assert.ok(fs.existsSync(path.join(quiet.root, 'current', 'VOID HORIZON.exe')), quiet.output);
    fs.rmSync(path.join(deniedLinks, 'VOID HORIZON.lnk'));
  }
  pass('BUG-150: with Smart App Control on the installer warns and installs only after an explicit yes; evaluation is noted; off is silent');

  const homeShare = '\\\\HOME-PC\\VoidHorizonUpdates';
  const usb = path.join(TEMP, 'USB'); const kit = path.join(usb, 'VOID HORIZON Install Kit');
  const kitArgs = (from: string, out: string): string[] => [`--app-dir=${packaged}`, `--share=${from}`, `--update-share=${homeShare}`, `--out=${out}`];
  const forged = path.join(TEMP, 'forged-share'); fs.mkdirSync(forged);
  fs.copyFileSync(latestPath, path.join(forged, 'latest.json'));
  fs.writeFileSync(path.join(forged, 'latest.json.sig'), crypto.sign(null, fs.readFileSync(latestPath), stranger.privateKey).toString('base64'));
  const forgedKit = runScript('release-kit.mjs', kitArgs(forged, path.join(TEMP, 'forged-kit')), '');
  assert.notEqual(forgedKit.status, 0); assert.match(forgedKit.output, /not signed with this installation/);
  assert.equal(fs.existsSync(path.join(TEMP, 'forged-kit')), false);
  // BUG-148: build the kit where the calendar day differs from UTC's right now, so a UTC date would show.
  const kitZone = new Date().getUTCHours() >= 12 ? 'Pacific/Kiritimati' : 'Etc/GMT+12';
  const dayIn = (timeZone: string, at: Date): string => {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(at);
    const part = (type: string): string => parts.find((item) => item.type === type)?.value ?? '';
    return `${part('year')}-${part('month')}-${part('day')}`;
  };
  const kitStarted = new Date();
  const madeKit = runScript('release-kit.mjs', kitArgs(share, kit), '', { TZ: kitZone });
  const kitDays = new Set([dayIn(kitZone, kitStarted), dayIn(kitZone, new Date())]);
  assert.equal(madeKit.status, 0, madeKit.output);
  assert.notEqual(runScript('release-kit.mjs', kitArgs(share, kit), '').status, 0, 'an existing kit is never overwritten');
  assert.deepEqual(entries(usb), ['VOID HORIZON Install Kit'], 'no kit staging folder is left');
  assert.deepEqual(entries(TEMP).filter((name) => name.startsWith('.install-kit-')), []);
  pass('BUG-105: the kit builder refuses a release not signed with the package key and never overwrites a kit');

  const readmeFirst = fs.readFileSync(path.join(kit, 'README.txt'), 'utf8').split('\r\n')[0] ?? '';
  const madeOn = /, made (\d{4}-\d{2}-\d{2}) on the build PC\.$/.exec(readmeFirst)?.[1] ?? '';
  assert.notEqual(dayIn(kitZone, kitStarted), kitStarted.toISOString().slice(0, 10), `${kitZone} must be on another day than UTC for this check`);
  assert.ok(kitDays.has(madeOn), `README says "${madeOn}"; the build PC's day in ${kitZone} was ${[...kitDays].join(' or ')}: ${readmeFirst}`);
  pass('BUG-148: the kit README is dated by the local calendar day of the build PC, not the UTC day');

  const kitDigest = sha256(path.join(kit, 'install-bootstrap.zip'));
  assert.ok(madeKit.output.includes(kitDigest), madeKit.output);
  const launcher = fs.readFileSync(path.join(kit, 'Install VOID HORIZON.cmd'), 'utf8');
  for (const part of ['-File "%~dp0start-install.ps1"', '-Archive "%~dp0install-bootstrap.zip"', `-Sha256 ${kitDigest}`, '-Share "%~dp0updates"', `-UpdateShare "${homeShare}"`]) assert.ok(launcher.includes(part), `${part} in ${launcher}`);
  const unlauncher = fs.readFileSync(path.join(kit, 'Uninstall VOID HORIZON.cmd'), 'utf8');
  for (const part of ['-File "%~dp0start-install.ps1"', '-Archive "%~dp0install-bootstrap.zip"', `-Sha256 ${kitDigest}`, ' -Uninstall']) assert.ok(unlauncher.includes(part), `${part} in ${unlauncher}`);
  assert.match(fs.readFileSync(path.join(kit, 'README.txt'), 'utf8'), /Uninstall: double-click "Uninstall VOID HORIZON\.cmd"/);
  assert.deepEqual(fs.readFileSync(path.join(kit, 'start-install.ps1')), fs.readFileSync(path.join(ROOT, 'scripts', 'start-install.ps1')));
  assert.deepEqual(fs.readFileSync(path.join(kit, 'updates', 'latest.json')), fs.readFileSync(latestPath));
  // The launcher's starter with its default destination under a test LOCALAPPDATA, then the
  // authenticated installer with the test's own install folder and shortcuts.
  const kitAppData = path.join(TEMP, 'kit-appdata'); fs.mkdirSync(kitAppData);
  const opened = powershell(`$env:LOCALAPPDATA = ${quote(kitAppData)}; & ${quote(path.join(kit, 'start-install.ps1'))} -Archive ${quote(path.join(kit, 'install-bootstrap.zip'))} -Sha256 ${kitDigest} -ExtractOnly`);
  assert.equal(opened.status, 0, opened.output);
  const [kitBootstrap = '', ...extraBootstraps] = entries(kitAppData);
  assert.match(kitBootstrap, /^VoidHorizonBootstrap-[0-9a-f]{32}$/); assert.deepEqual(extraBootstraps, []);
  const kitInstaller = path.join(kitAppData, kitBootstrap, 'install.ps1');
  const kitRoot = path.join(TEMP, 'kit-install'); const kitLinks = path.join(TEMP, 'kit-links'); fs.mkdirSync(kitLinks);
  const fromKit = (updateShare: string): { status: number | null; output: string } => powershell(`& ${quote(kitInstaller)} -Share ${quote(path.join(kit, 'updates'))} -UpdateShare ${quote(updateShare)} -InstallRoot ${quote(kitRoot)} -ShortcutFolders ${quote(kitLinks)} -Checks on -Yes`);
  const relativeUpdates = fromKit('updates');
  assert.notEqual(relativeUpdates.status, 0); assert.match(relativeUpdates.output, /-UpdateShare/); assert.equal(fs.existsSync(kitRoot), false);
  const kitInstall = fromKit(homeShare);
  assert.equal(kitInstall.status, 0, kitInstall.output);
  assert.match(kitInstall.output, /Later updates are checked at: \\\\HOME-PC\\VoidHorizonUpdates/);
  for (const file of manifest.files) assert.equal(sha256(path.join(kitRoot, 'app-0.1.0', ...file.path.split('/'))), file.sha256, file.path);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(kitRoot, 'install.json'), 'utf8')), { schema: 1, share: homeShare, checks: true });
  assert.equal(shortcutTarget(path.join(kitLinks, 'VOID HORIZON.lnk')).toLowerCase(), path.join(kitRoot, 'current', 'VOID HORIZON.exe').toLowerCase());
  pass('BUG-105: a USB install kit installs every verified file and records the home share for later updates');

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
  assert.deepEqual(entries(root), ['app-0.1.0', 'current', 'install.json', 'uninstall.ps1']);
  assert.equal(linkTarget(current), real(app));
  pass('BUG-097: oversized share bytes are refused before copying and leave current unchanged');

  fs.writeFileSync(locale, 'LOCALE'); // same length: the hash, rather than the size, must refuse it.
  const tampered = install(share, root, [desktop]);
  assert.notEqual(tampered.status, 0);
  assert.match(tampered.output, /locales\/en-US\.pak on the share does not match latest\.json; nothing was installed/);
  assert.deepEqual(entries(root), ['app-0.1.0', 'current', 'install.json', 'uninstall.ps1']);
  assert.equal(linkTarget(current), real(app));
  pass('a tampered share file is refused; no staging folder is left and current is unchanged');

  fs.writeFileSync(locale, good);
  const second = install(share, root, [desktop]);
  assert.equal(second.status, 0, second.output);
  assert.equal(linkTarget(current), real(path.join(root, 'app-0.1.1')));
  assert.equal(fs.readFileSync(path.join(current, 'resources', 'extra.txt'), 'utf8'), 'new in 0.1.1');
  assert.deepEqual(entries(root), ['app-0.1.0', 'app-0.1.1', 'current', 'install.json', 'uninstall.ps1']);
  pass('installing 0.1.1 moves current and keeps 0.1.0 for rollback');

  const latest = path.join(share, 'latest.json'); const signed = fs.readFileSync(latest, 'utf8');
  const unsafe = JSON.parse(signed) as { files: unknown[] };
  unsafe.files.push({ path: '../evil.txt', size: 1, sha256: '0'.repeat(64) });
  fs.writeFileSync(latest, JSON.stringify(unsafe)); signLatest();
  const fresh = path.join(TEMP, 'fresh');
  const traversal = install(share, fresh, [desktop]);
  assert.notEqual(traversal.status, 0); assert.match(traversal.output, /unsafe file path/);
  assert.equal(fs.existsSync(fresh), false);
  fs.writeFileSync(latest, signed); signLatest();
  pass('a path that leaves the install folder is refused before anything is created');

  const tooLarge = JSON.parse(signed) as { files: { path: string; size: number; sha256: string }[] };
  tooLarge.files = ['VOID HORIZON.exe', 'resources/app.asar', 'one.bin', 'two.bin', 'three.bin']
    .map((file) => ({ path: file, size: 1024 ** 3, sha256: '0'.repeat(64) }));
  fs.writeFileSync(latest, JSON.stringify(tooLarge)); signLatest();
  const totalLimit = install(share, fresh, [desktop]);
  assert.notEqual(totalLimit.status, 0); assert.match(totalLimit.output, /release is too large|4 GiB release limit/);
  assert.equal(fs.existsSync(fresh), false, 'aggregate limit fails before creating the install root');
  fs.writeFileSync(latest, signed); signLatest();
  pass('BUG-097: aggregate manifest sizes above 4 GiB are refused without creating any files');

  const blocked = path.join(TEMP, 'blocked'); fs.mkdirSync(path.join(blocked, 'current'), { recursive: true });
  fs.writeFileSync(path.join(blocked, 'current', 'keep.txt'), 'owner data');
  const refused = install(share, blocked, [desktop]);
  assert.notEqual(refused.status, 0); assert.match(refused.output, /is a real folder, not the install link/);
  assert.equal(fs.readFileSync(path.join(blocked, 'current', 'keep.txt'), 'utf8'), 'owner data');
  pass('a real folder named current is never replaced');

  const replacementDir = path.join(TEMP, 'replacement'); fs.mkdirSync(replacementDir);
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

  await uninstallStages(kit, kitDigest);
  console.log(`Install summary: ${results.length} PASS`);

}

/** Owner request 2026-12-18: an uninstaller that removes only what the installer and updater made. */
async function uninstallStages(kit: string, kitDigest: string): Promise<void> {
  const base = path.join(TEMP, 'uninstall');
  const local = path.join(base, 'LocalAppData'); const roaming = path.join(base, 'RoamingAppData');
  const root = path.join(base, 'custom', 'VOID HORIZON'); const desktop = path.join(base, 'Desktop'); const start = path.join(base, 'Start');
  const profile = path.join(base, 'profile'); const pins = path.join(base, 'pins'); const outside = path.join(base, 'outside');
  for (const folder of [local, roaming, desktop, start, profile, pins, outside]) fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(profile, 'Bookmarks'), 'owner bookmarks');
  fs.writeFileSync(path.join(outside, 'keep.txt'), 'outside the install folder');
  const helpers = ['a', 'b'].map((digit) => path.join(local, `VoidHorizonBootstrap-${digit.repeat(32)}`));
  for (const helper of helpers) { fs.mkdirSync(helper); fs.writeFileSync(path.join(helper, 'install.ps1'), 'old bootstrap'); }
  fs.mkdirSync(path.join(local, 'VoidHorizonBootstrap-keep'));
  const realBefore = JSON.stringify(appsEntry(REAL_APPS_KEY));

  const installAt = (target: string, links: string): { status: number | null; output: string } =>
    powershell(`& ${quote(path.join(bootstrap, 'install.ps1'))} -Share ${quote(path.join(TEMP, 'replacement', 'share'))} -InstallRoot ${quote(target)} -ShortcutFolders ${quote(links)} -Checks off -Yes -AppsEntryKey ${quote(APPS_KEY)}`);
  const installed = installAt(root, desktop);
  assert.equal(installed.status, 0, installed.output);
  assert.match(installed.output, /To uninstall: Settings > Apps > Installed apps > VOID HORIZON/);
  assert.deepEqual(entries(root), ['app-0.2.0', 'current', 'install.json', 'uninstall.ps1']);
  const listed = appsEntry(APPS_KEY);
  const powershellExe = path.join(process.env['SystemRoot'] ?? 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  assert.deepEqual(listed, {
    DisplayName: 'VOID HORIZON', DisplayIcon: `${path.join(root, 'current', 'VOID HORIZON.exe')},0`, InstallLocation: root,
    UninstallString: `"${powershellExe}" -NoProfile -ExecutionPolicy Bypass -File "${path.join(root, 'uninstall.ps1')}" -InstallRoot "${root}" -PauseAtEnd`,
    NoModify: 1, NoRepair: 1,
  });
  pass('the installer copies uninstall.ps1 beside the versions and lists VOID HORIZON in Settings > Apps (test key)');

  // What an uninstall must leave alone: another program's shortcut, an owner file, a link out of an app folder.
  const shell = (link: string, target: string): void => { assert.equal(powershell(`$s = (New-Object -ComObject WScript.Shell).CreateShortcut(${quote(link)}); $s.TargetPath = ${quote(target)}; $s.Save()`).status, 0); };
  shell(path.join(desktop, 'Notepad.lnk'), 'C:\\Windows\\notepad.exe');
  shell(path.join(pins, 'VOID HORIZON.lnk'), path.join(root, 'current', 'VOID HORIZON.exe'));
  fs.symlinkSync(outside, path.join(root, 'app-0.2.0', 'linked'), 'junction');
  fs.writeFileSync(path.join(root, 'my notes.txt'), 'owner file');
  fs.writeFileSync(path.join(root, 'install.json.1234.tmp'), '{}');
  fs.writeFileSync(path.join(root, 'update-helper.lock'), '');
  fs.mkdirSync(path.join(root, `staging-${'c'.repeat(16)}`)); fs.writeFileSync(path.join(root, `staging-${'c'.repeat(16)}`, 'part'), 'x');
  fs.mkdirSync(path.join(root, 'shortcut-backups')); fs.writeFileSync(path.join(root, 'shortcut-backups', '20261218-101010000 Desktop.lnk'), 'set aside');

  const answers = (main: string, profileAnswer: string, backups: string): string => `function global:Read-Host($prompt) { Write-Host "PROMPT: $prompt"; if ($prompt -like 'Remove VOID HORIZON*') { '${main}' } elseif ($prompt -like 'Also delete your profile*') { '${profileAnswer}' } elseif ($prompt -like 'Delete the*') { '${backups}' } else { throw "unexpected prompt: $prompt" } }; `;
  const uninstall = (target: string, extra: string, prelude = ''): { status: number | null; output: string } =>
    powershell(`${prelude}& ${quote(path.join(target, 'uninstall.ps1'))} -InstallRoot ${quote(target)} -ShortcutFolders ${quote(desktop)},${quote(start)} -AppsEntryKey ${quote(APPS_KEY)} -ProfileFolder ${quote(profile)} -BootstrapParent ${quote(local)} -PinnedFolder ${quote(pins)} ${extra}; exit $LASTEXITCODE`);
  const snapshot = (): string => JSON.stringify([root, desktop, start, profile, local].map((folder) => [folder, entries(folder)]).concat([[APPS_KEY, JSON.stringify(appsEntry(APPS_KEY))]]));
  const before = snapshot();

  fs.copyFileSync(path.join(root, 'uninstall.ps1'), path.join(outside, 'uninstall.ps1'));
  const notOurs = uninstall(outside, '-Yes');
  assert.equal(notOurs.status, 0, notOurs.output); assert.match(notOurs.output, /not installed in .*nothing to remove/);
  assert.equal(fs.readFileSync(path.join(outside, 'keep.txt'), 'utf8'), 'outside the install folder'); fs.rmSync(path.join(outside, 'uninstall.ps1'));
  assert.equal(snapshot(), before);
  pass('uninstall: a folder without install.json, a current link or app-<version> folder is left untouched');

  const waitFor = (child: ChildProcess, text: string): Promise<void> => new Promise((resolve, reject) => {
    let seen = ''; const timer = setTimeout(() => reject(new Error(`no "${text}" from the helper process: ${seen}`)), 30_000);
    child.stdout?.on('data', (chunk: Buffer) => { seen += chunk.toString(); if (seen.includes(text)) { clearTimeout(timer); resolve(); } });
  });
  const stop = (child: ChildProcess): Promise<void> => new Promise((resolve) => { if (child.exitCode !== null) { resolve(); return; } child.once('exit', () => resolve()); child.kill(); });
  // A running copy: any program named VOID HORIZON.exe inside the install folder (here a copy of Node that waits).
  fs.copyFileSync(process.execPath, path.join(root, 'app-0.2.0', 'VOID HORIZON.exe'));
  const waitScript = path.join(base, 'wait.js'); fs.writeFileSync(waitScript, "console.log('ready'); setTimeout(() => undefined, 60000);\n");
  const running = spawn(path.join(root, 'current', 'VOID HORIZON.exe'), [waitScript], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  await waitFor(running, 'ready');
  const whileRunning = uninstall(root, '-Yes');
  await stop(running);
  assert.notEqual(whileRunning.status, 0); assert.match(whileRunning.output, /VOID HORIZON is still running/);
  assert.equal(snapshot(), before);
  pass('uninstall: refused with nothing removed while VOID HORIZON runs from the install folder');

  const holder = (file: string): ChildProcess => spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    `$held = [IO.File]::Open(${quote(file)}, 'OpenOrCreate', 'ReadWrite', 'None'); Write-Host held; Start-Sleep -Seconds 60`], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });
  const helperLock = holder(path.join(root, 'update-helper.lock'));
  await waitFor(helperLock, 'held');
  const duringRestart = uninstall(root, '-Yes');
  await stop(helperLock);
  assert.notEqual(duringRestart.status, 0); assert.match(duringRestart.output, /update restart is still under way/);
  assert.equal(snapshot(), before);
  pass('uninstall: refused with nothing removed while an update restart helper holds its lock');

  const declined = uninstall(root, '', answers('', 'n', 'n'));
  assert.equal(declined.status, 0, declined.output);
  assert.match(declined.output, /PROMPT: Remove VOID HORIZON from this PC\? \[y\/N\]/); assert.match(declined.output, /Nothing was removed/);
  assert.equal(snapshot(), before);
  pass('uninstall: Enter at the question means no, and nothing is removed');

  const profileLock = holder(path.join(profile, 'lockfile'));
  await waitFor(profileLock, 'held');
  const profileBusy = uninstall(root, '', answers('y', 'y', 'n'));
  await stop(profileLock); fs.rmSync(path.join(profile, 'lockfile'), { force: true });
  assert.notEqual(profileBusy.status, 0); assert.match(profileBusy.output, /profile is in use/);
  assert.equal(snapshot(), before);
  pass('uninstall: deleting a profile that a running browser holds is refused before anything is removed');

  // BUG-157: a file in use never leaves a version folder half deleted (the updater would refuse it).
  const versionFiles = ['VOID HORIZON.exe', path.join('resources', 'app.asar'), path.join('locales', 'en-US.pak')].map((file) => path.join(root, 'app-0.2.0', file));
  const inUse = holder(path.join(root, 'app-0.2.0', 'locales', 'en-US.pak'));
  await waitFor(inUse, 'held');
  const partial = uninstall(root, '-Yes');
  await stop(inUse);
  assert.notEqual(partial.status, 0); assert.match(partial.output, /a file in it is in use/); assert.match(partial.output, /not completely removed/);
  for (const file of versionFiles) assert.ok(fs.existsSync(file), `${file} is still there: ${partial.output}`);
  assert.deepEqual(entries(root).filter((name) => name.startsWith('staging-')), [], partial.output);
  assert.ok(appsEntry(APPS_KEY) !== null && fs.existsSync(path.join(root, 'uninstall.ps1')), 'it can be run again from Settings > Apps');
  pass('BUG-157: a version folder with a file in use stays complete under its own name and is reported; the uninstaller stays to run again');

  // As Settings > Apps runs it: the copy inside the install folder, which also deletes itself.
  const removed = uninstall(root, '', answers('y', '', ''));
  assert.equal(removed.status, 0, removed.output);
  assert.match(removed.output, /VOID HORIZON was removed from this PC/);
  assert.deepEqual(entries(root), ['my notes.txt', 'shortcut-backups'], removed.output);
  assert.match(removed.output, /Kept in .*: my notes\.txt, shortcut-backups/);
  assert.equal(fs.readFileSync(path.join(outside, 'keep.txt'), 'utf8'), 'outside the install folder', 'a link is never followed');
  assert.deepEqual(entries(desktop), ['Notepad.lnk']); assert.deepEqual(entries(start), []);
  assert.equal(appsEntry(APPS_KEY), null);
  assert.equal(fs.readFileSync(path.join(profile, 'Bookmarks'), 'utf8'), 'owner bookmarks'); assert.match(removed.output, /Your profile was kept in/);
  assert.deepEqual(entries(local), ['VoidHorizonBootstrap-keep']);
  assert.deepEqual(entries(pins), ['VOID HORIZON.lnk']); assert.match(removed.output, /still pinned to the taskbar/);
  pass('uninstall: removes versions, link, settings, shortcuts, Settings > Apps entry, old bootstraps and itself; keeps the profile, owner files and set-aside shortcuts');

  // The kit's Uninstall VOID HORIZON.cmd: default folders under a test LOCALAPPDATA and APPDATA.
  const kitRoot = path.join(local, 'Programs', 'VOID HORIZON'); const kitProfile = path.join(roaming, 'VOID HORIZON');
  const kitInstalled = installAt(kitRoot, start);
  assert.equal(kitInstalled.status, 0, kitInstalled.output);
  fs.mkdirSync(kitProfile); fs.writeFileSync(path.join(kitProfile, 'Bookmarks'), 'second profile');
  const fromKit = powershell(`$env:LOCALAPPDATA = ${quote(local)}; $env:APPDATA = ${quote(roaming)}; ${answers('y', 'y', 'n')}& ${quote(path.join(kit, 'start-install.ps1'))} -Archive ${quote(path.join(kit, 'install-bootstrap.zip'))} -Sha256 ${kitDigest} -Uninstall; exit $LASTEXITCODE`);
  assert.equal(fromKit.status, 0, fromKit.output);
  assert.match(fromKit.output, /Authenticated bootstrap extracted/); assert.match(fromKit.output, /Your profile in .* was deleted/);
  assert.equal(fs.existsSync(kitRoot), false, fromKit.output); assert.equal(fs.existsSync(kitProfile), false);
  assert.deepEqual(entries(local), ['Programs', 'VoidHorizonBootstrap-keep'], 'the kit bootstrap it ran from is gone too');
  assert.equal(JSON.stringify(appsEntry(REAL_APPS_KEY)), realBefore, 'the real Settings entry is untouched');
  pass('uninstall from the install kit: authenticated bootstrap, removes the install and its own bootstrap; the profile only after a yes');
}

main().catch((error: unknown) => {
  console.error('FAIL [install]', error);
  process.exitCode = 1;
}).finally(() => {
  // Junction links are removed as links; rmSync never follows them into their targets.
  try { fs.rmSync(TEMP, { recursive: true, force: true }); } catch (error: unknown) { console.error('Cleanup failed', TEMP, error); }
  powershell(`Remove-Item -LiteralPath ${quote(TEST_KEY)} -Recurse -Force -ErrorAction SilentlyContinue`);
});
