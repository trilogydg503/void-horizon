"""Uninstaller (owner request 2026-12-18): scripts/uninstall.ps1 reaches every install.

- release-bootstrap.mjs puts uninstall.ps1 in the authenticated bootstrap ZIP.
- install.ps1 (scripts/install-from-share.ps1) copies it to <install folder>\\uninstall.ps1 and, for the default
  install folder or an explicit -AppsEntryKey, lists VOID HORIZON in Settings > Apps (HKCU, no administrator rights).
  A custom -InstallRoot (every test) never writes the real Settings entry.
- start-install.ps1 gains -Uninstall: authenticate and extract the bootstrap, then run its uninstall.ps1.
- release-kit.mjs writes "Uninstall VOID HORIZON.cmd" and a README line.
- test/install/run.ts covers it with a test registry key under HKCU\\Software, removed afterwards.

Run: python "tools\\patches\\uninstaller.py"  (idempotent)
RED first: python "tools\\patches\\uninstaller.py" --tests-only
"""
import sys

from patchlib import apply

NAME = 'uninstaller'
INSTALLER = 'scripts/install-from-share.ps1'

SOURCE = [
    ('scripts/release-bootstrap.mjs',
     "    [path.join(root, 'scripts/install-from-share.ps1'), 'install.ps1'],\n",
     "    [path.join(root, 'scripts/install-from-share.ps1'), 'install.ps1'],\n"
     "    [path.join(root, 'scripts/uninstall.ps1'), 'uninstall.ps1'],\n"),

    (INSTALLER,
     "# later update checks, so an install kit on USB can keep the home share (BUG-105).\n",
     "# later update checks, so an install kit on USB can keep the home share (BUG-105).\n"
     "# It also copies uninstall.ps1 into the install folder and, for the default install folder, lists VOID HORIZON\n"
     "# in Settings > Apps > Installed apps (a per-user entry; no administrator rights).\n"),
    (INSTALLER,
     "    [ValidateSet('ask', 'on', 'off')][string]$Checks = 'ask',\n",
     "    [ValidateSet('ask', 'on', 'off')][string]$Checks = 'ask',\n"
     "    # The Settings > Apps entry. Written for the default install folder, or for any folder when given here ('' for none).\n"
     "    [string]$AppsEntryKey = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\VOID HORIZON',\n"),
    (INSTALLER,
     "foreach ($required in @($node, $verifier, (Join-Path $PSScriptRoot 'manifest.cjs'), (Join-Path $PSScriptRoot 'release-public-key.pem'))) {\n",
     "foreach ($required in @($node, $verifier, (Join-Path $PSScriptRoot 'manifest.cjs'), (Join-Path $PSScriptRoot 'release-public-key.pem'), (Join-Path $PSScriptRoot 'uninstall.ps1'))) {\n"),
    (INSTALLER,
     "Write-JsonAtomic $configPath ([ordered]@{ schema = 1; share = $updateRoot; checks = [bool]$checksOn })\n"
     "\n"
     "# 6. Shortcuts to current\\VOID HORIZON.exe; a shortcut to anything else is only replaced on request.\n",
     "Write-JsonAtomic $configPath ([ordered]@{ schema = 1; share = $updateRoot; checks = [bool]$checksOn })\n"
     "\n"
     "# 6. The uninstaller beside the version folders, where an update never removes it. For the default install\n"
     "#    folder (or an explicit -AppsEntryKey) also a per-user Settings > Apps entry that runs it.\n"
     "$uninstaller = Join-Path $InstallRoot 'uninstall.ps1'\n"
     "Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'uninstall.ps1') -Destination $uninstaller -Force\n"
     "$defaultRoot = [IO.Path]::GetFullPath((Join-Path $env:LOCALAPPDATA 'Programs\\VOID HORIZON')).TrimEnd('\\')\n"
     "$listed = $false\n"
     "if ($AppsEntryKey -and ($PSBoundParameters.ContainsKey('AppsEntryKey') -or $InstallRoot.TrimEnd('\\') -ieq $defaultRoot)) {\n"
     "    $powershellExe = Join-Path $env:SystemRoot 'System32\\WindowsPowerShell\\v1.0\\powershell.exe'\n"
     "    if (-not (Test-Path -LiteralPath $AppsEntryKey)) { New-Item -Path $AppsEntryKey -Force | Out-Null }\n"
     "    $entryValues = [ordered]@{\n"
     "        DisplayName = 'VOID HORIZON'\n"
     "        DisplayIcon = (Join-Path $current 'VOID HORIZON.exe') + ',0'\n"
     "        InstallLocation = $InstallRoot\n"
     "        UninstallString = '\"' + $powershellExe + '\" -NoProfile -ExecutionPolicy Bypass -File \"' + $uninstaller + '\" -InstallRoot \"' + $InstallRoot + '\" -PauseAtEnd'\n"
     "    }\n"
     "    foreach ($name in @($entryValues.Keys)) { New-ItemProperty -LiteralPath $AppsEntryKey -Name $name -PropertyType String -Value $entryValues[$name] -Force | Out-Null }\n"
     "    foreach ($name in @('NoModify', 'NoRepair')) { New-ItemProperty -LiteralPath $AppsEntryKey -Name $name -PropertyType DWord -Value 1 -Force | Out-Null }\n"
     "    $listed = $true\n"
     "}\n"
     "\n"
     "# 7. Shortcuts to current\\VOID HORIZON.exe; a shortcut to anything else is only replaced on request.\n"),
    (INSTALLER,
     "Write-Host \"Automatic update checks: $(if ($checksOn) { 'on' } else { 'off' })\"\n",
     "Write-Host \"Automatic update checks: $(if ($checksOn) { 'on' } else { 'off' })\"\n"
     "if ($listed) { Write-Host 'To uninstall: Settings > Apps > Installed apps > VOID HORIZON, or run uninstall.ps1 in the install folder.' }\n"
     "else { Write-Host \"To uninstall: run $uninstaller\" }\n"),

    ('scripts/start-install.ps1',
     "    [switch]$ExtractOnly\n"
     ")\n",
     "    [switch]$ExtractOnly,\n"
     "    # Run the authenticated bootstrap's uninstall.ps1 instead of installing (the kit's \"Uninstall VOID HORIZON.cmd\").\n"
     "    [switch]$Uninstall\n"
     ")\n"),
    ('scripts/start-install.ps1',
     "if (-not $ExtractOnly -and [string]::IsNullOrWhiteSpace($Share)) {",
     "if ($ExtractOnly -and $Uninstall) { throw 'Use -ExtractOnly or -Uninstall, not both.' }\n"
     "if (-not $ExtractOnly -and -not $Uninstall -and [string]::IsNullOrWhiteSpace($Share)) {"),
    ('scripts/start-install.ps1',
     "    if (-not (Test-Path -LiteralPath (Join-Path $payload 'install.ps1') -PathType Leaf)) { throw 'Bootstrap has no installer.' }\n",
     "    if (-not (Test-Path -LiteralPath (Join-Path $payload 'install.ps1') -PathType Leaf)) { throw 'Bootstrap has no installer.' }\n"
     "    if ($Uninstall -and -not (Test-Path -LiteralPath (Join-Path $payload 'uninstall.ps1') -PathType Leaf)) { throw 'This bootstrap has no uninstaller; make a new install kit on the build PC.' }\n"),
    ('scripts/start-install.ps1',
     "Write-Host \"Authenticated bootstrap extracted to $Destination\"\n",
     "Write-Host \"Authenticated bootstrap extracted to $Destination\"\n"
     "if ($Uninstall) {\n"
     "    & (Join-Path $Destination 'uninstall.ps1')\n"
     "    exit $LASTEXITCODE\n"
     "}\n"),

    ('scripts/release-kit.mjs',
     "  // The build PC's own calendar day, not UTC's (BUG-148): an evening build is not dated tomorrow.\n",
     "  // The same authenticated bootstrap carries the uninstaller, for a PC whose install has none or is broken.\n"
     "  fs.writeFileSync(path.join(staging, 'Uninstall VOID HORIZON.cmd'), [\n"
     "    '@echo off',\n"
     "    'rem VOID HORIZON uninstaller, from the same authenticated bootstrap as the installer (SHA-256 below).',\n"
     "    'rem It asks before removing anything and keeps the browser profile unless you say otherwise.',\n"
     "    `powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"%~dp0start-install.ps1\" -Archive \"%~dp0install-bootstrap.zip\" -Sha256 ${digest} -Uninstall`,\n"
     "    'echo.',\n"
     "    'pause',\n"
     "    '',\n"
     "  ].join('\\r\\n'), { flag: 'wx' });\n"
     "  // The build PC's own calendar day, not UTC's (BUG-148): an evening build is not dated tomorrow.\n"),
    ('scripts/release-kit.mjs',
     "    'Install: double-click \"Install VOID HORIZON.cmd\" and answer its questions.',\n",
     "    'Install: double-click \"Install VOID HORIZON.cmd\" and answer its questions.',\n"
     "    'Uninstall: double-click \"Uninstall VOID HORIZON.cmd\" (or use Settings > Apps once installed).',\n"
     "    'It asks first and keeps your bookmarks, history and settings unless you say otherwise.',\n"),
]

TESTS = [
    ('test/install/run.ts',
     "import { spawnSync } from 'node:child_process';\n",
     "import { spawn, spawnSync, type ChildProcess } from 'node:child_process';\n"),
    ('test/install/run.ts',
     "const results: string[] = [];\n",
     "const results: string[] = [];\n"
     "// Uninstall stages write a Settings > Apps entry only here, never the real one; removed afterwards.\n"
     "const TEST_KEY = `HKCU:\\\\Software\\\\VoidHorizonTest-${crypto.randomBytes(8).toString('hex')}`;\n"
     "const APPS_KEY = `${TEST_KEY}\\\\Uninstall\\\\VOID HORIZON`;\n"
     "const REAL_APPS_KEY = 'HKCU:\\\\Software\\\\Microsoft\\\\Windows\\\\CurrentVersion\\\\Uninstall\\\\VOID HORIZON';\n"),
    ('test/install/run.ts',
     "const entries = (directory: string): string[] => fs.readdirSync(directory).sort();\n",
     "const entries = (directory: string): string[] => fs.readdirSync(directory).sort();\n"
     "/** A Settings > Apps entry's values, or null when the key does not exist. */\n"
     "function appsEntry(key: string): Record<string, unknown> | null {\n"
     "  const read = powershell(`if (Test-Path -LiteralPath ${quote(key)}) { Get-ItemProperty -LiteralPath ${quote(key)} | Select-Object DisplayName, DisplayIcon, InstallLocation, UninstallString, NoModify, NoRepair | ConvertTo-Json -Compress } else { 'null' }`);\n"
     "  assert.equal(read.status, 0, read.output);\n"
     "  return JSON.parse(read.output.trim()) as Record<string, unknown> | null;\n"
     "}\n"),
    ('test/install/run.ts',
     "  assert.deepEqual(entries(root), ['app-0.1.0', 'current', 'install.json']);\n"
     "  pass('installs 0.1.0: every file hash-checked, current junction, install.json, Desktop and Start shortcuts');\n",
     "  assert.deepEqual(entries(root), ['app-0.1.0', 'current', 'install.json', 'uninstall.ps1']);\n"
     "  assert.deepEqual(fs.readFileSync(path.join(root, 'uninstall.ps1')), fs.readFileSync(path.join(ROOT, 'scripts', 'uninstall.ps1')));\n"
     "  assert.match(first.output, /To uninstall: run .*uninstall\\.ps1/);\n"
     "  const realLocation = appsEntry(REAL_APPS_KEY)?.['InstallLocation'];\n"
     "  assert.notEqual(typeof realLocation === 'string' ? realLocation.toLowerCase() : '', root.toLowerCase(), 'a custom install folder never writes the real Settings entry');\n"
     "  pass('installs 0.1.0: every file hash-checked, current junction, install.json, Desktop and Start shortcuts');\n"),
    ('test/install/run.ts',
     "  assert.deepEqual(entries(root), ['app-0.1.0', 'current', 'install.json']);\n"
     "  assert.equal(linkTarget(current), real(app));\n"
     "  pass('BUG-097: oversized share bytes",
     "  assert.deepEqual(entries(root), ['app-0.1.0', 'current', 'install.json', 'uninstall.ps1']);\n"
     "  assert.equal(linkTarget(current), real(app));\n"
     "  pass('BUG-097: oversized share bytes"),
    ('test/install/run.ts',
     "  assert.deepEqual(entries(root), ['app-0.1.0', 'current', 'install.json']);\n"
     "  assert.equal(linkTarget(current), real(app));\n"
     "  pass('a tampered share file",
     "  assert.deepEqual(entries(root), ['app-0.1.0', 'current', 'install.json', 'uninstall.ps1']);\n"
     "  assert.equal(linkTarget(current), real(app));\n"
     "  pass('a tampered share file"),
    ('test/install/run.ts',
     "  assert.deepEqual(entries(root), ['app-0.1.0', 'app-0.1.1', 'current', 'install.json']);\n",
     "  assert.deepEqual(entries(root), ['app-0.1.0', 'app-0.1.1', 'current', 'install.json', 'uninstall.ps1']);\n"),
    ('test/install/run.ts',
     "  for (const part of ['-File \"%~dp0start-install.ps1\"', '-Archive \"%~dp0install-bootstrap.zip\"', `-Sha256 ${kitDigest}`, '-Share \"%~dp0updates\"', `-UpdateShare \"${homeShare}\"`]) assert.ok(launcher.includes(part), `${part} in ${launcher}`);\n",
     "  for (const part of ['-File \"%~dp0start-install.ps1\"', '-Archive \"%~dp0install-bootstrap.zip\"', `-Sha256 ${kitDigest}`, '-Share \"%~dp0updates\"', `-UpdateShare \"${homeShare}\"`]) assert.ok(launcher.includes(part), `${part} in ${launcher}`);\n"
     "  const unlauncher = fs.readFileSync(path.join(kit, 'Uninstall VOID HORIZON.cmd'), 'utf8');\n"
     "  for (const part of ['-File \"%~dp0start-install.ps1\"', '-Archive \"%~dp0install-bootstrap.zip\"', `-Sha256 ${kitDigest}`, ' -Uninstall']) assert.ok(unlauncher.includes(part), `${part} in ${unlauncher}`);\n"
     "  assert.match(fs.readFileSync(path.join(kit, 'README.txt'), 'utf8'), /Uninstall: double-click \"Uninstall VOID HORIZON\\.cmd\"/);\n"),
    ('test/install/run.ts',
     "  console.log(`Install summary: ${results.length} PASS`);\n",
     "  await uninstallStages(kit, kitDigest);\n"
     "  console.log(`Install summary: ${results.length} PASS`);\n"),
    ('test/install/run.ts',
     "main().catch((error: unknown) => {\n",
     "/** Owner request 2026-12-18: an uninstaller that removes only what the installer and updater made. */\n"
     "async function uninstallStages(kit: string, kitDigest: string): Promise<void> {\n"
     "  const base = path.join(TEMP, 'uninstall');\n"
     "  const local = path.join(base, 'LocalAppData'); const roaming = path.join(base, 'RoamingAppData');\n"
     "  const root = path.join(base, 'custom', 'VOID HORIZON'); const desktop = path.join(base, 'Desktop'); const start = path.join(base, 'Start');\n"
     "  const profile = path.join(base, 'profile'); const pins = path.join(base, 'pins'); const outside = path.join(base, 'outside');\n"
     "  for (const folder of [local, roaming, desktop, start, profile, pins, outside]) fs.mkdirSync(folder, { recursive: true });\n"
     "  fs.writeFileSync(path.join(profile, 'Bookmarks'), 'owner bookmarks');\n"
     "  fs.writeFileSync(path.join(outside, 'keep.txt'), 'outside the install folder');\n"
     "  const helpers = ['a', 'b'].map((digit) => path.join(local, `VoidHorizonBootstrap-${digit.repeat(32)}`));\n"
     "  for (const helper of helpers) { fs.mkdirSync(helper); fs.writeFileSync(path.join(helper, 'install.ps1'), 'old bootstrap'); }\n"
     "  fs.mkdirSync(path.join(local, 'VoidHorizonBootstrap-keep'));\n"
     "  const realBefore = JSON.stringify(appsEntry(REAL_APPS_KEY));\n"
     "\n"
     "  const installAt = (target: string, links: string): { status: number | null; output: string } =>\n"
     "    powershell(`& ${quote(path.join(bootstrap, 'install.ps1'))} -Share ${quote(path.join(TEMP, 'replacement', 'share'))} -InstallRoot ${quote(target)} -ShortcutFolders ${quote(links)} -Checks off -Yes -AppsEntryKey ${quote(APPS_KEY)}`);\n"
     "  const installed = installAt(root, desktop);\n"
     "  assert.equal(installed.status, 0, installed.output);\n"
     "  assert.match(installed.output, /To uninstall: Settings > Apps > Installed apps > VOID HORIZON/);\n"
     "  assert.deepEqual(entries(root), ['app-0.2.0', 'current', 'install.json', 'uninstall.ps1']);\n"
     "  const listed = appsEntry(APPS_KEY);\n"
     "  const powershellExe = path.join(process.env['SystemRoot'] ?? 'C:\\\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');\n"
     "  assert.deepEqual(listed, {\n"
     "    DisplayName: 'VOID HORIZON', DisplayIcon: `${path.join(root, 'current', 'VOID HORIZON.exe')},0`, InstallLocation: root,\n"
     "    UninstallString: `\"${powershellExe}\" -NoProfile -ExecutionPolicy Bypass -File \"${path.join(root, 'uninstall.ps1')}\" -InstallRoot \"${root}\" -PauseAtEnd`,\n"
     "    NoModify: 1, NoRepair: 1,\n"
     "  });\n"
     "  pass('the installer copies uninstall.ps1 beside the versions and lists VOID HORIZON in Settings > Apps (test key)');\n"
     "\n"
     "  // What an uninstall must leave alone: another program's shortcut, an owner file, a link out of an app folder.\n"
     "  const shell = (link: string, target: string): void => { assert.equal(powershell(`$s = (New-Object -ComObject WScript.Shell).CreateShortcut(${quote(link)}); $s.TargetPath = ${quote(target)}; $s.Save()`).status, 0); };\n"
     "  shell(path.join(desktop, 'Notepad.lnk'), 'C:\\\\Windows\\\\notepad.exe');\n"
     "  shell(path.join(pins, 'VOID HORIZON.lnk'), path.join(root, 'current', 'VOID HORIZON.exe'));\n"
     "  fs.symlinkSync(outside, path.join(root, 'app-0.2.0', 'linked'), 'junction');\n"
     "  fs.writeFileSync(path.join(root, 'my notes.txt'), 'owner file');\n"
     "  fs.writeFileSync(path.join(root, 'install.json.1234.tmp'), '{}');\n"
     "  fs.writeFileSync(path.join(root, 'update-helper.lock'), '');\n"
     "  fs.mkdirSync(path.join(root, `staging-${'c'.repeat(16)}`)); fs.writeFileSync(path.join(root, `staging-${'c'.repeat(16)}`, 'part'), 'x');\n"
     "  fs.mkdirSync(path.join(root, 'shortcut-backups')); fs.writeFileSync(path.join(root, 'shortcut-backups', '20261218-101010000 Desktop.lnk'), 'set aside');\n"
     "\n"
     "  const answers = (main: string, profileAnswer: string, backups: string): string => `function global:Read-Host($prompt) { Write-Host \"PROMPT: $prompt\"; if ($prompt -like 'Remove VOID HORIZON*') { '${main}' } elseif ($prompt -like 'Also delete your profile*') { '${profileAnswer}' } elseif ($prompt -like 'Delete the*') { '${backups}' } else { throw \"unexpected prompt: $prompt\" } }; `;\n"
     "  const uninstall = (target: string, extra: string, prelude = ''): { status: number | null; output: string } =>\n"
     "    powershell(`${prelude}& ${quote(path.join(target, 'uninstall.ps1'))} -InstallRoot ${quote(target)} -ShortcutFolders ${quote(desktop)},${quote(start)} -AppsEntryKey ${quote(APPS_KEY)} -ProfileFolder ${quote(profile)} -BootstrapParent ${quote(local)} -PinnedFolder ${quote(pins)} ${extra}; exit $LASTEXITCODE`);\n"
     "  const snapshot = (): string => JSON.stringify([root, desktop, start, profile, local].map((folder) => [folder, entries(folder)]).concat([[APPS_KEY, JSON.stringify(appsEntry(APPS_KEY))]]));\n"
     "  const before = snapshot();\n"
     "\n"
     "  fs.copyFileSync(path.join(root, 'uninstall.ps1'), path.join(outside, 'uninstall.ps1'));\n"
     "  const notOurs = uninstall(outside, '-Yes');\n"
     "  assert.equal(notOurs.status, 0, notOurs.output); assert.match(notOurs.output, /not installed in .*nothing to remove/);\n"
     "  assert.equal(fs.readFileSync(path.join(outside, 'keep.txt'), 'utf8'), 'outside the install folder'); fs.rmSync(path.join(outside, 'uninstall.ps1'));\n"
     "  assert.equal(snapshot(), before);\n"
     "  pass('uninstall: a folder without install.json, a current link or app-<version> folder is left untouched');\n"
     "\n"
     "  const waitFor = (child: ChildProcess, text: string): Promise<void> => new Promise((resolve, reject) => {\n"
     "    let seen = ''; const timer = setTimeout(() => reject(new Error(`no \"${text}\" from the helper process: ${seen}`)), 30_000);\n"
     "    child.stdout?.on('data', (chunk: Buffer) => { seen += chunk.toString(); if (seen.includes(text)) { clearTimeout(timer); resolve(); } });\n"
     "  });\n"
     "  const stop = (child: ChildProcess): Promise<void> => new Promise((resolve) => { if (child.exitCode !== null) { resolve(); return; } child.once('exit', () => resolve()); child.kill(); });\n"
     "  // A running copy: any program named VOID HORIZON.exe inside the install folder (here a copy of Node that waits).\n"
     "  fs.copyFileSync(process.execPath, path.join(root, 'app-0.2.0', 'VOID HORIZON.exe'));\n"
     "  const waitScript = path.join(base, 'wait.js'); fs.writeFileSync(waitScript, \"console.log('ready'); setTimeout(() => undefined, 60000);\\n\");\n"
     "  const running = spawn(path.join(root, 'current', 'VOID HORIZON.exe'), [waitScript], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });\n"
     "  await waitFor(running, 'ready');\n"
     "  const whileRunning = uninstall(root, '-Yes');\n"
     "  await stop(running);\n"
     "  assert.notEqual(whileRunning.status, 0); assert.match(whileRunning.output, /VOID HORIZON is still running/);\n"
     "  assert.equal(snapshot(), before);\n"
     "  pass('uninstall: refused with nothing removed while VOID HORIZON runs from the install folder');\n"
     "\n"
     "  const holder = (file: string): ChildProcess => spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',\n"
     "    `$held = [IO.File]::Open(${quote(file)}, 'OpenOrCreate', 'ReadWrite', 'None'); Write-Host held; Start-Sleep -Seconds 60`], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true });\n"
     "  const helperLock = holder(path.join(root, 'update-helper.lock'));\n"
     "  await waitFor(helperLock, 'held');\n"
     "  const duringRestart = uninstall(root, '-Yes');\n"
     "  await stop(helperLock);\n"
     "  assert.notEqual(duringRestart.status, 0); assert.match(duringRestart.output, /update restart is still under way/);\n"
     "  assert.equal(snapshot(), before);\n"
     "  pass('uninstall: refused with nothing removed while an update restart helper holds its lock');\n"
     "\n"
     "  const declined = uninstall(root, '', answers('', 'n', 'n'));\n"
     "  assert.equal(declined.status, 0, declined.output);\n"
     "  assert.match(declined.output, /PROMPT: Remove VOID HORIZON from this PC\\? \\[y\\/N\\]/); assert.match(declined.output, /Nothing was removed/);\n"
     "  assert.equal(snapshot(), before);\n"
     "  pass('uninstall: Enter at the question means no, and nothing is removed');\n"
     "\n"
     "  const profileLock = holder(path.join(profile, 'lockfile'));\n"
     "  await waitFor(profileLock, 'held');\n"
     "  const profileBusy = uninstall(root, '', answers('y', 'y', 'n'));\n"
     "  await stop(profileLock); fs.rmSync(path.join(profile, 'lockfile'), { force: true });\n"
     "  assert.notEqual(profileBusy.status, 0); assert.match(profileBusy.output, /profile is in use/);\n"
     "  assert.equal(snapshot(), before);\n"
     "  pass('uninstall: deleting a profile that a running browser holds is refused before anything is removed');\n"
     "\n"
     "  // As Settings > Apps runs it: the copy inside the install folder, which also deletes itself.\n"
     "  const removed = uninstall(root, '', answers('y', '', ''));\n"
     "  assert.equal(removed.status, 0, removed.output);\n"
     "  assert.match(removed.output, /VOID HORIZON was removed from this PC/);\n"
     "  assert.deepEqual(entries(root), ['my notes.txt', 'shortcut-backups'], removed.output);\n"
     "  assert.match(removed.output, /Kept in .*: my notes\\.txt, shortcut-backups/);\n"
     "  assert.equal(fs.readFileSync(path.join(outside, 'keep.txt'), 'utf8'), 'outside the install folder', 'a link is never followed');\n"
     "  assert.deepEqual(entries(desktop), ['Notepad.lnk']); assert.deepEqual(entries(start), []);\n"
     "  assert.equal(appsEntry(APPS_KEY), null);\n"
     "  assert.equal(fs.readFileSync(path.join(profile, 'Bookmarks'), 'utf8'), 'owner bookmarks'); assert.match(removed.output, /Your profile was kept in/);\n"
     "  assert.deepEqual(entries(local), ['VoidHorizonBootstrap-keep']);\n"
     "  assert.deepEqual(entries(pins), ['VOID HORIZON.lnk']); assert.match(removed.output, /still pinned to the taskbar/);\n"
     "  pass('uninstall: removes versions, link, settings, shortcuts, Settings > Apps entry, old bootstraps and itself; keeps the profile, owner files and set-aside shortcuts');\n"
     "\n"
     "  // The kit's Uninstall VOID HORIZON.cmd: default folders under a test LOCALAPPDATA and APPDATA.\n"
     "  const kitRoot = path.join(local, 'Programs', 'VOID HORIZON'); const kitProfile = path.join(roaming, 'VOID HORIZON');\n"
     "  const kitInstalled = installAt(kitRoot, start);\n"
     "  assert.equal(kitInstalled.status, 0, kitInstalled.output);\n"
     "  fs.mkdirSync(kitProfile); fs.writeFileSync(path.join(kitProfile, 'Bookmarks'), 'second profile');\n"
     "  const fromKit = powershell(`$env:LOCALAPPDATA = ${quote(local)}; $env:APPDATA = ${quote(roaming)}; ${answers('y', 'y', 'n')}& ${quote(path.join(kit, 'start-install.ps1'))} -Archive ${quote(path.join(kit, 'install-bootstrap.zip'))} -Sha256 ${kitDigest} -Uninstall; exit $LASTEXITCODE`);\n"
     "  assert.equal(fromKit.status, 0, fromKit.output);\n"
     "  assert.match(fromKit.output, /Authenticated bootstrap extracted/); assert.match(fromKit.output, /Your profile in .* was deleted/);\n"
     "  assert.equal(fs.existsSync(kitRoot), false, fromKit.output); assert.equal(fs.existsSync(kitProfile), false);\n"
     "  assert.deepEqual(entries(local), ['Programs', 'VoidHorizonBootstrap-keep'], 'the kit bootstrap it ran from is gone too');\n"
     "  assert.equal(JSON.stringify(appsEntry(REAL_APPS_KEY)), realBefore, 'the real Settings entry is untouched');\n"
     "  pass('uninstall from the install kit: authenticated bootstrap, removes the install and its own bootstrap; the profile only after a yes');\n"
     "}\n"
     "\n"
     "main().catch((error: unknown) => {\n"),
    ('test/install/run.ts',
     "  try { fs.rmSync(TEMP, { recursive: true, force: true }); } catch (error: unknown) { console.error('Cleanup failed', TEMP, error); }\n",
     "  try { fs.rmSync(TEMP, { recursive: true, force: true }); } catch (error: unknown) { console.error('Cleanup failed', TEMP, error); }\n"
     "  powershell(`Remove-Item -LiteralPath ${quote(TEST_KEY)} -Recurse -Force -ErrorAction SilentlyContinue`);\n"),
]

if __name__ == '__main__':
    apply(NAME, TESTS if '--tests-only' in sys.argv else TESTS + SOURCE)
