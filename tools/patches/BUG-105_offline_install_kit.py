r"""BUG-105: a device that cannot reach the update share has no way to install.

install.ps1 read the release only from -Share, and an unreachable \\PC\Share
failed with a raw Resolve-Path error. Now:
- install.ps1 refuses an unreachable share with directions to an install kit,
  and takes -UpdateShare: the folder recorded in install.json for later checks
  (default -Share), so a kit on USB installs its own verified copy and keeps the
  home share for updates;
- start-install.ps1 defaults -Destination to a new %LOCALAPPDATA% folder and
  passes -UpdateShare through, so a double-click launcher needs no paths;
- npm run release:kit runs the new scripts/release-kit.mjs (written separately).

Run with --test-only to add just the regressions (RED reproduction).
"""
import sys
from patchlib import apply

hunks = [
    ('test/install/run.ts',
     "import { fakePackage, makeReleaseKey, PASSPHRASE, publishTo, ROOT, sha256 } from '../update/fixtures';",
     "import { fakePackage, makeReleaseKey, PASSPHRASE, publishTo, ROOT, runScript, sha256 } from '../update/fixtures';"),
    ('test/install/run.ts',
     "  pass('BUG-101: a share path ending in a backslash (as a mapped drive root always does) reaches the verifier intact');\n",
     r"""  pass('BUG-101: a share path ending in a backslash (as a mapped drive root always does) reaches the verifier intact');

  // BUG-105: a device that cannot reach the share is pointed to an install kit; nothing is created.
  const unreachableRoot = path.join(TEMP, 'unreachable');
  const unreachable = install(path.join(TEMP, 'no-such-share'), unreachableRoot, [deniedLinks]);
  assert.notEqual(unreachable.status, 0); assert.match(unreachable.output, /cannot\s+reach/); assert.match(unreachable.output, /install\s+kit/);
  assert.equal(fs.existsSync(unreachableRoot), false); assert.deepEqual(entries(deniedLinks), []);
  pass('BUG-105: an unreachable share is refused with directions to an install kit, before any change');

  const homeShare = '\\\\HOME-PC\\VoidHorizonUpdates';
  const usb = path.join(TEMP, 'USB'); const kit = path.join(usb, 'VOID HORIZON Install Kit');
  const kitArgs = (from: string, out: string): string[] => [`--app-dir=${packaged}`, `--share=${from}`, `--update-share=${homeShare}`, `--out=${out}`];
  const forged = path.join(TEMP, 'forged-share'); fs.mkdirSync(forged);
  fs.copyFileSync(latestPath, path.join(forged, 'latest.json'));
  fs.writeFileSync(path.join(forged, 'latest.json.sig'), crypto.sign(null, fs.readFileSync(latestPath), stranger.privateKey).toString('base64'));
  const forgedKit = runScript('release-kit.mjs', kitArgs(forged, path.join(TEMP, 'forged-kit')), '');
  assert.notEqual(forgedKit.status, 0); assert.match(forgedKit.output, /not signed with this installation/);
  assert.equal(fs.existsSync(path.join(TEMP, 'forged-kit')), false);
  const madeKit = runScript('release-kit.mjs', kitArgs(share, kit), '');
  assert.equal(madeKit.status, 0, madeKit.output);
  assert.notEqual(runScript('release-kit.mjs', kitArgs(share, kit), '').status, 0, 'an existing kit is never overwritten');
  assert.deepEqual(entries(usb), ['VOID HORIZON Install Kit'], 'no kit staging folder is left');
  assert.deepEqual(entries(TEMP).filter((name) => name.startsWith('.install-kit-')), []);
  pass('BUG-105: the kit builder refuses a release not signed with the package key and never overwrites a kit');

  const kitDigest = sha256(path.join(kit, 'install-bootstrap.zip'));
  assert.ok(madeKit.output.includes(kitDigest), madeKit.output);
  const launcher = fs.readFileSync(path.join(kit, 'Install VOID HORIZON.cmd'), 'utf8');
  for (const part of ['-File "%~dp0start-install.ps1"', '-Archive "%~dp0install-bootstrap.zip"', `-Sha256 ${kitDigest}`, '-Share "%~dp0updates"', `-UpdateShare "${homeShare}"`]) assert.ok(launcher.includes(part), `${part} in ${launcher}`);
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
"""),
]

if '--test-only' not in sys.argv:
    hunks += [
        ('scripts/install-from-share.ps1',
         "param(\n    [Parameter(Mandatory = $true)][string]$Share,\n",
         "# -Share is where this release is read from. -UpdateShare (default: -Share) is recorded for\n"
         "# later update checks, so an install kit on USB can keep the home share (BUG-105).\n"
         "param(\n    [Parameter(Mandatory = $true)][string]$Share,\n    [string]$UpdateShare,\n"),
        ('scripts/install-from-share.ps1',
         "$shareRoot = (Resolve-Path -LiteralPath $Share).ProviderPath\n",
         r"""# A device that cannot reach the share gets directions, not a raw Resolve-Path error (BUG-105).
if (-not (Test-Path -LiteralPath $Share -PathType Container)) {
    throw "This PC cannot reach $Share, so nothing was installed. Use an install kit made on the build PC (docs/INSTALL-BOOTSTRAP.md, Install kit), or first check that File Explorer on this PC can open that folder."
}
$shareRoot = (Resolve-Path -LiteralPath $Share).ProviderPath
# Need not be reachable now: an absolute drive or \\server\share folder.
if ([string]::IsNullOrWhiteSpace($UpdateShare)) { $updateRoot = $shareRoot }
elseif ($UpdateShare.Length -gt 400 -or $UpdateShare -notmatch '^([A-Za-z]:\\|\\\\[^\\/:*?"<>|]+\\[^\\/:*?"<>|]+)') { throw 'Give -UpdateShare as an absolute folder such as \\PC\VoidHorizonUpdates; nothing was installed.' }
else { $updateRoot = $UpdateShare }
"""),
        ('scripts/install-from-share.ps1',
         'Write-Host "VOID HORIZON $version (Electron $($manifest.electron)) from $shareRoot"\n',
         'Write-Host "VOID HORIZON $version (Electron $($manifest.electron)) from $shareRoot"\n'
         'if ($updateRoot -ne $shareRoot) { Write-Host "Later updates are checked at: $updateRoot" }\n'),
        ('scripts/install-from-share.ps1',
         "    default { Ask 'Check this share for VOID HORIZON updates automatically? Each update is verified and only applied when you restart.' $(",
         "    default { Ask \"Check $updateRoot for VOID HORIZON updates automatically? Each update is verified and only applied when you restart.\" $("),
        ('scripts/install-from-share.ps1',
         "share = $shareRoot; checks",
         "share = $updateRoot; checks"),
        ('scripts/start-install.ps1',
         "    [Parameter(Mandatory = $true)][string]$Destination,\n    [string]$Share,\n",
         "    # Default: a new folder under %LOCALAPPDATA%, so a double-click kit launcher needs no path.\n"
         "    [string]$Destination = (Join-Path $env:LOCALAPPDATA ('VoidHorizonBootstrap-' + [guid]::NewGuid().ToString('N'))),\n"
         "    [string]$Share,\n"
         "    # Recorded for later update checks (default: -Share); see install.ps1 (BUG-105).\n"
         "    [string]$UpdateShare,\n"),
        ('scripts/start-install.ps1',
         "if (-not $ExtractOnly) { & (Join-Path $Destination 'install.ps1') -Share $Share }",
         "if (-not $ExtractOnly) {\n"
         "    $installArgs = @{ Share = $Share }\n"
         "    if ($UpdateShare) { $installArgs.UpdateShare = $UpdateShare }\n"
         "    & (Join-Path $Destination 'install.ps1') @installArgs\n"
         "}"),
        ('package.json',
         '    "release:bootstrap": "npm run build && node scripts/release-bootstrap.mjs",\n',
         '    "release:bootstrap": "npm run build && node scripts/release-bootstrap.mjs",\n'
         '    "release:kit": "npm run build && node scripts/release-kit.mjs",\n'),
    ]

apply('BUG-105 offline install kit', hunks)
