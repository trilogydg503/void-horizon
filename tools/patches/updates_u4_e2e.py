"""U4 (docs/UPDATES.md): end-to-end update test support.

- package-windows.mjs: test-only --out-dir/--version/--release-key so the E2E builds two
  versions into TEMP with a throwaway key (never the owner's key, never release/).
- A restart keeps an explicit --user-data-dir: the app passes it to the helper, and the
  helper starts the next version with the same profile (tests and RC profiles never fall
  back to the owner's normal profile).
Inserted beside, never inside, the text of earlier updater patches so those keep replaying.
"""
from patchlib import apply

PACKAGE = 'scripts/package-windows.mjs'
UPDATER = 'src/main/update/app-updater.ts'
SETUP = 'src/main/update/setup.ts'
HELPER = 'scripts/update-helper.ps1'
HELPER_TEST = 'test/app-update/helper.ts'

LABEL_CHECK = "if (label !== undefined && !/^[a-z][a-z0-9-]{0,47}$/.test(label)) throw new Error('Invalid build label; use 1-48 lowercase letters, digits or hyphens, starting with a letter.');\n"
KEY_NOTE = "  else console.log('No release key yet (npm run release:keygen): this package cannot verify app updates.');\n"
SPAWN_OPTION = "  readonly spawnHelper?: (helper: string, args: string[]) => void;\n"
WILL_QUIT_ARGS = "['-InstallRoot', installation.root, '-Version', pending.target, '-Mode', pending.mode, '-ParentPid', String(process.pid)]"
SETUP_QUIT = "    quit: () => app.quit(),\n"
HELPER_TIMEOUT = "    [int]$CloseTimeoutSeconds = 300\n"
STUB_LAUNCH = "  '    File.AppendAllText(Path.Combine(root, \"launches.txt\"), version + Environment.NewLine);',\n"

apply('Updates U4 end-to-end support', [
    (PACKAGE, LABEL_CHECK,
     LABEL_CHECK
     + "// Update tests only (test/e2e-update): build into an absolute TEMP folder with a given version and release key.\n"
     + "const testOption = (name) => process.argv.find((argument) => argument.startsWith(`--${name}=`))?.slice(name.length + 3);\n"
     + "const outDir = testOption('out-dir'); const versionOverride = testOption('version'); const releaseKey = testOption('release-key');\n"
     + "if ((outDir !== undefined || versionOverride !== undefined || releaseKey !== undefined) && (outDir === undefined || !path.isAbsolute(outDir) || label === undefined || fixture)) {\n"
     + "  throw new Error('--out-dir (absolute), --version and --release-key are for update tests: use them with --build-label, never with --fixture.');\n"
     + "}\n"
     + "if (versionOverride !== undefined && !/^(0|[1-9]\\d{0,5})\\.(0|[1-9]\\d{0,5})\\.(0|[1-9]\\d{0,5})$/.test(versionOverride)) throw new Error('Invalid --version; use x.y.z.');\n"),
    (PACKAGE,
     "const destination = path.join(root, 'release', label === undefined",
     "const destination = path.join(outDir ?? path.join(root, 'release'), label === undefined"),
    (PACKAGE,
     "    name: pkg.name, productName: pkg.productName, version: pkg.version, description: pkg.description,\n",
     "    name: pkg.name, productName: pkg.productName, version: versionOverride ?? pkg.version, description: pkg.description,\n"),
    (PACKAGE, KEY_NOTE,
     KEY_NOTE
     + "  // Update tests only: a temporary key replaces the owner's in this package.\n"
     + "  if (releaseKey !== undefined) {\n"
     + "    await fs.mkdir(path.join(stage, 'assets/update'), { recursive: true });\n"
     + "    await fs.copyFile(path.resolve(releaseKey), path.join(stage, 'assets/update/release-public-key.pem'));\n"
     + "  }\n"),

    (UPDATER, SPAWN_OPTION,
     SPAWN_OPTION
     + "  /** Extra helper arguments: an explicit profile folder the next version must reuse. */\n"
     + "  readonly relaunchArgs?: readonly string[];\n"),
    (UPDATER, WILL_QUIT_ARGS, WILL_QUIT_ARGS[:-1] + ", ...(this.options.relaunchArgs ?? [])]"),
    (SETUP, SETUP_QUIT,
     SETUP_QUIT
     + "    // A launch with --user-data-dir (tests, RC checks) restarts into that same profile.\n"
     + "    relaunchArgs: app.commandLine.hasSwitch('user-data-dir') ? ['-UserDataDir', app.getPath('userData')] : [],\n"),

    (HELPER, HELPER_TIMEOUT,
     "    [int]$CloseTimeoutSeconds = 300,\n"
     "    # The profile folder the browser was started with (--user-data-dir); empty for the normal profile.\n"
     "    [string]$UserDataDir = ''\n"),
    (HELPER,
     "    return Start-Process -FilePath (Join-Path $current 'VOID HORIZON.exe') -WorkingDirectory $current -PassThru\n",
     "    $exe = Join-Path $current 'VOID HORIZON.exe'\n"
     "    if ($UserDataDir) { return Start-Process -FilePath $exe -WorkingDirectory $current -ArgumentList ('\"--user-data-dir=' + $UserDataDir + '\"') -PassThru }\n"
     "    return Start-Process -FilePath $exe -WorkingDirectory $current -PassThru\n"),
    (HELPER,
     "$current = Join-Path $InstallRoot 'current'\n$currentItem",
     "if ($UserDataDir -and (-not [IO.Path]::IsPathRooted($UserDataDir) -or -not (Test-Path -LiteralPath $UserDataDir -PathType Container))) { Log \"profile folder not found: $UserDataDir\"; exit 1 }\n"
     "$current = Join-Path $InstallRoot 'current'\n$currentItem"),

    ('package.json',
     '    "test:app-update": "electron out/test/app-update/run.js",\n',
     '    "test:app-update": "electron out/test/app-update/run.js",\n'
     '    "test:e2e-update": "npm run build && node out/test/e2e-update/run.js",\n'),

    (HELPER_TEST, STUB_LAUNCH,
     STUB_LAUNCH
     + "  '    File.WriteAllText(Path.Combine(root, \"commandline-\" + version + \".txt\"), Environment.CommandLine);',\n"),
    (HELPER_TEST,
     "  const updated = helper('app-0.1.1', '0.1.1', 'update', quitting.pid, ['-StartTimeoutSeconds', '30']);\n",
     "  const profileDir = path.join(TEMP, 'profile with spaces'); fs.mkdirSync(profileDir);\n"
     "  const updated = helper('app-0.1.1', '0.1.1', 'update', quitting.pid, ['-StartTimeoutSeconds', '30', '-UserDataDir', profileDir]);\n"),
    (HELPER_TEST,
     "  pass('waits for the quitting browser, switches current, starts the new version and keeps only active + previous');\n",
     "  assert.ok(fs.readFileSync(path.join(INSTALL, 'commandline-0.1.1.txt'), 'utf8').includes(`\"--user-data-dir=${profileDir}\"`), 'the same profile folder is passed on');\n"
     "  pass('waits for the quitting browser, switches current, starts the new version with the same profile and keeps only active + previous');\n"),
])
