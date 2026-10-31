r"""BUG-128: run the diagnostic matrix in a signed-in throwaway profile.

The signed-out pilot (variant A, 5/5 played, 2026-10-31) did not reproduce the
refusal, so the matrix needs a signed-in session. Owner decision 2026-10-31: a
separate TEMP profile the owner signs into themselves, reused for every variant
run, deleted afterwards. The owner's own profile is never used.

- canary.ts `--signed-in-profile`: accepts only a TEMP `void-horizon-bug128-signin-*`
  directory carrying the script-written marker; it may be reused (non-empty).
- canary.ts `--sign-in`: opens youtube.com in that profile and waits up to 10 min
  until session cookie *names* appear; no values are read; no video runs.
- Variant runs in a signed-in profile refuse to start when it is not signed in.
- Invoke-Bug128Matrix.ps1 `-SignedIn`: creates the profile and marker, runs the
  sign-in step, reuses the profile for every run and deletes it in `finally`.
"""
from patchlib import apply

CANARY = 'test/youtube/canary.ts'
MATRIX = 'tools/canary/Invoke-Bug128Matrix.ps1'

hunks = [
    (CANARY,
     "// Refuse anything but a fresh, empty, script-created TEMP directory: never the owner's profile.\n"
     "const real = (target: string): string => { try { return fs.realpathSync.native(target).toLowerCase(); } catch { return ''; } };\n"
     "const temp = real(os.tmpdir());\n"
     "if (!path.basename(profileDir).startsWith('void-horizon-youtube-canary-') || !temp || real(path.dirname(profileDir)) !== temp\n"
     "  || !fs.existsSync(profileDir) || fs.readdirSync(profileDir).length > 0) {\n"
     "  console.error(`Refusing to run: --canary-profile must be a new empty ${temp}\\\\void-horizon-youtube-canary-* directory.`);\n"
     "  process.exit(2);\n"
     "}\n",
     "// Refuse anything but a fresh, empty, script-created TEMP directory: never the owner's profile.\n"
     "// BUG-128: a signed-in diagnostic profile (`--signed-in-profile`) is a script-created TEMP directory with\n"
     "// its marker; it is reused across variant runs. The owner signs in there themselves (`--sign-in`).\n"
     "const signedInProfile = process.argv.includes('--signed-in-profile');\n"
     "const signIn = process.argv.includes('--sign-in');\n"
     "const SIGNED_IN_MARKER = 'bug128-signed-in-profile.json';\n"
     "const prefix = signedInProfile ? 'void-horizon-bug128-signin-' : 'void-horizon-youtube-canary-';\n"
     "const real = (target: string): string => { try { return fs.realpathSync.native(target).toLowerCase(); } catch { return ''; } };\n"
     "const temp = real(os.tmpdir());\n"
     "const reusable = signedInProfile && fs.existsSync(path.join(profileDir, SIGNED_IN_MARKER));\n"
     "if (!path.basename(profileDir).startsWith(prefix) || !temp || real(path.dirname(profileDir)) !== temp\n"
     "  || !fs.existsSync(profileDir) || (!reusable && fs.readdirSync(profileDir).length > 0)) {\n"
     "  console.error(`Refusing to run: --canary-profile must be a new empty ${temp}\\\\${prefix}* directory${signedInProfile ? ' with its marker' : ''}.`);\n"
     "  process.exit(2);\n"
     "}\n"
     "if (signIn && !signedInProfile) { console.error('Refusing to run: --sign-in needs --signed-in-profile.'); process.exit(2); }\n"),
    (CANARY,
     "if (variant && updateLists) { console.error('Refusing to run: a BUG-128 variant uses fixed list bytes; --update-lists is not allowed.'); process.exit(2); }\n",
     "if (variant && updateLists) { console.error('Refusing to run: a BUG-128 variant uses fixed list bytes; --update-lists is not allowed.'); process.exit(2); }\n"
     "if (process.argv.includes('--sign-in') && variantArg !== undefined) { console.error('Refusing to run: --sign-in runs no variant.'); process.exit(2); }\n"),
    (CANARY,
     "  shell.window.setTitle('VOID HORIZON — YouTube canary (test window, muted)');\n",
     "  shell.window.setTitle('VOID HORIZON — YouTube canary (test window, muted)');\n"
     "  if (signIn) {\n"
     "    // The owner signs in by hand; only cookie names are checked, never values.\n"
     "    shell.window.setTitle('VOID HORIZON — BUG-128 sign-in (test profile, deleted after the tests)');\n"
     "    await shell.command({ action: 'navigate', input: 'https://www.youtube.com/' });\n"
     "    console.log('[canary] Sign in to YouTube in the test window. Waiting up to 10 minutes...');\n"
     "    const end = Date.now() + 10 * 60_000;\n"
     "    let count = await signedInCookies();\n"
     "    while (count === 0 && Date.now() < end && !shell.window.isDestroyed()) { await delay(2000); count = await signedInCookies(); }\n"
     "    if (count > 0) await delay(5000); // let the sign-in redirect finish\n"
     "    console.log(`[canary] Sign-in ${count > 0 ? 'detected' : 'NOT detected'} (${count} session cookie name(s)).`);\n"
     "    if (!shell.window.isDestroyed()) shell.window.destroy();\n"
     "    app.exit(count > 0 ? 0 : 4);\n"
     "    return;\n"
     "  }\n"),
    (CANARY,
     "  const cookiesBefore = await signedInCookies();\n",
     "  const cookiesBefore = await signedInCookies();\n"
     "  if (signedInProfile && cookiesBefore === 0) throw new Error('The BUG-128 diagnostic profile is not signed in; refusing a signed-out run');\n"),
    (CANARY,
     "    isolation: { profileDir, singleInstanceLockRequested: false, audioMuted: 'mute-audio switch + muted webContents',\n",
     "    isolation: { profileDir, signedInDiagnosticProfile: signedInProfile, singleInstanceLockRequested: false, audioMuted: 'mute-audio switch + muted webContents',\n"),
    (MATRIX,
     "  [ValidateSet('Balanced', 'Strict')][string]$Mode = 'Strict',\n"
     "  [switch]$SkipBuild\n",
     "  [ValidateSet('Balanced', 'Strict')][string]$Mode = 'Strict',\n"
     "  [switch]$SignedIn,\n"
     "  [switch]$SkipBuild\n"),
    (MATRIX,
     "  Results: test-results\\bug128\\<date>_<time>\\NN_<variant>.json, refusal/ad screenshots, and\n",
     "  -SignedIn (owner decision 2026-10-31): one throwaway TEMP profile is created first and a test\n"
     "  window opens on youtube.com; the owner signs in there by hand (only cookie names are checked).\n"
     "  Every run then reuses that profile, and it is deleted at the end, whatever happens. The owner's\n"
     "  own profile is never used. Videos watched there join the account's YouTube history.\n"
     "\n"
     "  Results: test-results\\bug128\\<date>_<time>\\NN_<variant>.json, refusal/ad screenshots, and\n"),
    (MATRIX,
     "$env:VOID_HORIZON_FILTER_CACHE = $Snapshot\n"
     "$problems = 0\n"
     "try {\n",
     "$env:VOID_HORIZON_FILTER_CACHE = $Snapshot\n"
     "$problems = 0\n"
     "$signedInDir = $null\n"
     "try {\n"
     "  if ($SignedIn) {\n"
     "    $signedInDir = Join-Path ([IO.Path]::GetTempPath()) ('void-horizon-bug128-signin-' + [guid]::NewGuid().ToString('N').Substring(0, 12))\n"
     "    New-Item -ItemType Directory -Path $signedInDir | Out-Null\n"
     "    Set-Content -LiteralPath (Join-Path $signedInDir 'bug128-signed-in-profile.json') -Value '{\"purpose\":\"BUG-128 signed-in diagnostic profile; deleted by Invoke-Bug128Matrix.ps1\"}' -Encoding ASCII\n"
     "    Write-Host '[bug128] SIGN IN NOW: a test window opens on YouTube. Sign in there yourself (up to 10 minutes).'\n"
     "    Write-Host '[bug128] This is a throwaway test profile, not your own; it is deleted when the matrix ends.'\n"
     "    & $Electron $CanaryJs \"--canary-profile=$signedInDir\" '--signed-in-profile' '--sign-in' \"--videos=$VideoList\" \"--out=$(Join-Path $runDir 'sign-in.json')\" | Out-Host\n"
     "    if ($LASTEXITCODE -ne 0) { throw \"Sign-in was not completed (exit $LASTEXITCODE); nothing was run.\" }\n"
     "  }\n"),
    (MATRIX,
     "    $profileDir = Join-Path ([IO.Path]::GetTempPath()) ('void-horizon-youtube-canary-' + [guid]::NewGuid().ToString('N').Substring(0, 12))\n"
     "    New-Item -ItemType Directory -Path $profileDir | Out-Null\n",
     "    if ($SignedIn) { $profileDir = $signedInDir; $profileArgs = @('--signed-in-profile') }\n"
     "    else {\n"
     "      $profileDir = Join-Path ([IO.Path]::GetTempPath()) ('void-horizon-youtube-canary-' + [guid]::NewGuid().ToString('N').Substring(0, 12))\n"
     "      New-Item -ItemType Directory -Path $profileDir | Out-Null\n"
     "      $profileArgs = @()\n"
     "    }\n"),
    (MATRIX,
     "        '--lists=owner-cache' \"--play-seconds=$PlaySeconds\" '--label=automated' \"--commit=$commit\" \"--variant=$variant\" | Out-Host\n"
     "      $code = $LASTEXITCODE\n"
     "    } finally {\n"
     "      $deleted = Remove-CanaryProfile $profileDir\n"
     "      if (-not $deleted) { Write-Warning \"[bug128] Delete the leftover throwaway profile manually: $profileDir\"; $problems++ }\n"
     "    }\n",
     "        '--lists=owner-cache' \"--play-seconds=$PlaySeconds\" '--label=automated' \"--commit=$commit\" \"--variant=$variant\" @profileArgs | Out-Host\n"
     "      $code = $LASTEXITCODE\n"
     "    } finally {\n"
     "      if (-not $SignedIn) {\n"
     "        $deleted = Remove-CanaryProfile $profileDir\n"
     "        if (-not $deleted) { Write-Warning \"[bug128] Delete the leftover throwaway profile manually: $profileDir\"; $problems++ }\n"
     "      }\n"
     "    }\n"),
    (MATRIX,
     "} finally {\n"
     "  Remove-Item Env:\\VOID_HORIZON_FILTER_CACHE -ErrorAction SilentlyContinue\n"
     "}\n",
     "} finally {\n"
     "  Remove-Item Env:\\VOID_HORIZON_FILTER_CACHE -ErrorAction SilentlyContinue\n"
     "  if ($signedInDir) {\n"
     "    $deleted = Remove-CanaryProfile $signedInDir\n"
     "    Write-Host \"[bug128] Signed-in test profile deleted: $deleted\"\n"
     "    if (-not $deleted) { Write-Warning \"[bug128] Delete the signed-in test profile manually: $signedInDir\"; $problems++ }\n"
     "  }\n"
     "}\n"),
]

apply('BUG-128 signed-in matrix', hunks)
