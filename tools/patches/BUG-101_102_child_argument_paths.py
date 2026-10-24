r"""BUG-101: child-process arguments ending in a backslash are mis-quoted.

Windows command-line parsing (CommandLineToArgvW, the CLR, Chromium) reads a
backslash directly before a quote as escaping it, so "Z:\" swallows its closing
quote and merges with the next argument. Affected: the first-install verifier
(share `Z:\` or `\\PC\Share\`), launchHelper (an install at a drive root gives
`-InstallRoot D:\`) and the helper's `--user-data-dir`. Trailing backslashes are
doubled before the closing quote; no value here can contain a quote itself.

BUG-102: start-install.ps1 resolved a relative -Destination with .NET's process
directory, which PowerShell's Set-Location does not change.

Run with --test-only to add just the regressions (RED reproduction).
"""
import sys
from patchlib import apply

hunks = [
    # Install suite: optional process directory for the BUG-102 check.
    ('test/install/run.ts',
     "import { fakePackage, makeReleaseKey, PASSPHRASE, publishTo, sha256 } from '../update/fixtures';",
     "import { fakePackage, makeReleaseKey, PASSPHRASE, publishTo, ROOT, sha256 } from '../update/fixtures';"),
    ('test/install/run.ts',
     "function powershell(command: string): { status: number | null; output: string } {\n"
     "  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command], { encoding: 'utf8', timeout: 180_000 });",
     "function powershell(command: string, cwd?: string): { status: number | null; output: string } {\n"
     "  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command], { encoding: 'utf8', timeout: 180_000, cwd });"),
    ('test/install/run.ts',
     "  pass('BUG-098: bootstrap bytes are authenticated before extraction or executing the bundled runtime');\n",
     r"""  pass('BUG-098: bootstrap bytes are authenticated before extraction or executing the bundled runtime');
  // The child's process directory deliberately differs from its PowerShell location.
  const processCwd = path.join(TEMP, 'process-cwd'); const location = path.join(TEMP, 'ps-location');
  fs.mkdirSync(processCwd); fs.mkdirSync(location);
  const relative = powershell(`Set-Location -LiteralPath ${quote(location)}; & ${quote(path.join(ROOT, 'scripts', 'start-install.ps1'))} -Archive ${quote(trusted.zip)} -Sha256 ${trusted.digest} -Destination 'relative bootstrap' -ExtractOnly`, processCwd);
  assert.equal(relative.status, 0, relative.output);
  assert.ok(fs.existsSync(path.join(location, 'relative bootstrap', 'install.ps1')), relative.output);
  assert.deepEqual(entries(processCwd), []);
  pass('BUG-102: a relative -Destination resolves against the PowerShell location, not the process directory');
"""),
    ('test/install/run.ts',
     "  pass('installs 0.1.0: every file hash-checked, current junction, install.json, Desktop and Start shortcuts');\n",
     r"""  pass('installs 0.1.0: every file hash-checked, current junction, install.json, Desktop and Start shortcuts');

  const slashRoot = path.join(TEMP, 'slash-install'); const slashLinks = path.join(TEMP, 'slash-links'); fs.mkdirSync(slashLinks);
  const slashed = install(share + '\\', slashRoot, [slashLinks], 'off');
  assert.equal(slashed.status, 0, slashed.output);
  assert.equal(linkTarget(path.join(slashRoot, 'current')), real(path.join(slashRoot, 'app-0.1.0')));
  pass('BUG-101: a share path ending in a backslash (as a mapped drive root always does) reaches the verifier intact');
"""),

    # Helper suite: the stub records the arguments it actually parsed.
    ('test/app-update/helper.ts',
     "import { readResult } from '../../src/main/update/install-config';",
     "import { launchHelper } from '../../src/main/update/app-updater';\n"
     "import { readResult } from '../../src/main/update/install-config';"),
    ('test/app-update/helper.ts',
     """  '    File.WriteAllText(Path.Combine(root, "commandline-" + version + ".txt"), Environment.CommandLine);',\n""",
     r"""  '    File.WriteAllText(Path.Combine(root, "commandline-" + version + ".txt"), Environment.CommandLine);',
  '    File.WriteAllText(Path.Combine(root, "args-" + version + ".txt"), String.Join("\\n", Environment.GetCommandLineArgs(), 1, Environment.GetCommandLineArgs().Length - 1));',
"""),
    ('test/app-update/helper.ts',
     "  console.log(`Update helper summary: ${results.length} PASS`);",
     r"""  // BUG-101: the real launchHelper with values ending in a backslash, as a drive-root install has.
  const probe = path.join(TEMP, 'bind-probe.ps1'); const bound = path.join(TEMP, 'bound.json');
  fs.writeFileSync(probe, ['param([string]$InstallRoot, [string]$Version, [string]$UserDataDir, [string]$Out)',
    '[IO.File]::WriteAllText($Out + \'.tmp\', (@{ InstallRoot = $InstallRoot; Version = $Version; UserDataDir = $UserDataDir; Unbound = @($args) } | ConvertTo-Json -Compress))',
    '[IO.File]::Move($Out + \'.tmp\', $Out)'].join('\r\n'));
  const driveRoot = path.parse(TEMP).root; const slashedProfile = profileDir + '\\';
  assert.equal(launchHelper(probe, ['-InstallRoot', driveRoot, '-Version', '0.1.1', '-UserDataDir', slashedProfile, '-Out', bound]), true);
  for (const deadline = Date.now() + 20_000; !fs.existsSync(bound) && Date.now() < deadline;) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
  assert.ok(fs.existsSync(bound), 'the launched helper bound its -Out parameter');
  assert.deepEqual(JSON.parse(fs.readFileSync(bound, 'utf8')), { InstallRoot: driveRoot, Version: '0.1.1', UserDataDir: slashedProfile, Unbound: [] });
  pass('BUG-101: launchHelper passes a drive-root install folder and a profile ending in a backslash intact');

  stopStubs();
  quitting = parent(1);
  const slashed = helper('app-0.1.1', '0.1.1', 'update', quitting.pid, ['-StartTimeoutSeconds', '30', '-UserDataDir', slashedProfile]);
  assert.equal(slashed.status, 0, slashed.output);
  assert.equal(current(), 'app-0.1.1');
  assert.deepEqual(fs.readFileSync(path.join(INSTALL, 'args-0.1.1.txt'), 'utf8').split('\n'), [`--user-data-dir=${slashedProfile}`]);
  pass('BUG-101: the restarted browser receives a profile folder ending in a backslash as one intact argument');

  console.log(`Update helper summary: ${results.length} PASS`);"""),
]

if '--test-only' not in sys.argv:
    hunks += [
        ('scripts/install-from-share.ps1',
         """    $verifyArgs = @($verifier, $shareRoot, $snapshot) | ForEach-Object { '"' + $_ + '"' }""",
         """    # Backslashes before a closing quote must be doubled: "Z:\\" would swallow it (BUG-101).
    $verifyArgs = @($verifier, $shareRoot, $snapshot) | ForEach-Object { '"' + ($_ -replace '(\\\\+)$', '$1$1') + '"' }"""),
        ('scripts/update-helper.ps1',
         """    if ($UserDataDir) { return Start-Process -FilePath $exe -WorkingDirectory $current -ArgumentList ('"--user-data-dir=' + $UserDataDir + '"') -PassThru }""",
         """    # Backslashes before the closing quote must be doubled, or Chromium reads \\" as a quote (BUG-101).
    if ($UserDataDir) { return Start-Process -FilePath $exe -WorkingDirectory $current -ArgumentList ('"--user-data-dir=' + ($UserDataDir -replace '(\\\\+)$', '$1$1') + '"') -PassThru }"""),
        ('src/main/update/app-updater.ts',
         "  // Start-Process joins ArgumentList with spaces, so each element carries its own double quotes.\n"
         "  const list = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', helper, ...args]\n"
         "    .map((value) => literal(`\"${value}\"`)).join(',');",
         "  // Start-Process joins ArgumentList with spaces, so each element carries its own double quotes.\n"
         "  // Backslashes before a closing quote are doubled, or a drive-root \"D:\\\" swallows it (BUG-101).\n"
         "  const list = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', helper, ...args]\n"
         "    .map((value) => literal(`\"${value.replace(/(\\\\+)$/, '$1$1')}\"`)).join(',');"),
        ('scripts/start-install.ps1',
         "$Destination = [IO.Path]::GetFullPath($Destination)",
         "# Relative to the PowerShell location; .NET's process directory can differ (BUG-102).\n"
         "$Destination = [IO.Path]::GetFullPath($ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination))"),
    ]

apply('BUG-101/102 child argument paths', hunks)
