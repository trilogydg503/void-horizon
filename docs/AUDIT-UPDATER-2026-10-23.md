# Claude Code updater review — October 23, 2026

Historical review before the ordered fixes: BUG-098/099 and the newly found BUG-100
are now fixed and verified. Current evidence and remaining bugs are in
[VERIFY-BUG098-099.md](VERIFY-BUG098-099.md); use the
[authenticated bootstrap procedure](INSTALL-BOOTSTRAP.md) for first installation.

Reviewed `fa2cb2b..2c8504c`: signed manifest/release scripts, first installation,
utility-process share access, About/IPC wiring, restart helper and real-package E2E.
Incoming branch `main` was clean. No dependency, runtime, profile schema or release
key changes were needed. The current pin remains Electron 44.9.3; the owner's
recorded runtime-upgrade decision is outside this slice.

## Findings and delivered fixes

- **BUG-096:** Windows refusing Start-Process after the junction swap stranded
  `current` on the new executable. A real invalid-executable fixture reproduced it.
  Switch/start exceptions now enter recovery, restoring the previous junction and
  relaunching the working browser. A failed recovery is reported honestly.
- **BUG-097:** a valid signed three-byte entry caused all 2 MiB of a substituted
  share file to be read before refusal. Streaming now rejects excess chunks before
  writing them. Size/hash checks cover the bytes actually copied from both the
  share and reused local files. Installer FileStream copying is bounded too, with
  the same 4 GiB aggregate manifest limit. Existing files/profile/audio are preserved.
- **BUG-098, Open:** the initial PowerShell installer never verifies Ed25519 and
  displays a fingerprint read from the unsigned manifest. Changing executable
  bytes and their hashes while keeping the fingerprint and stale signature still
  installs them. The unchanged trusted repository script was used in the probe;
  replacing the share's script itself is an additional bootstrap trust issue.
  Installer text and docs disclose this accurately. This is not a cryptographic
  fix. An independently authenticated bootstrap plus a trusted-key manifest
  verifier is the next security slice before relying on installation on new devices.
- **BUG-099, Investigating (source finding):** the worker reports progress only
  after each whole file, while the app's 60-second idle timer resets only on progress.
  A valid slow file can therefore be treated as idle. A timed native reproduction
  is still required; this session makes no measured slow-share claim. Confirm with
  a throttled disposable source before implementing chunk/activity reporting.

Installed-app signature verification was reviewed and remains enforced before
parsing/downloading. All reproductions use throwaway keys, tiny fake packages and
TEMP install/share/shortcut directories. The fake tampered executable is never run.

## Verification

Commands run from `C:\Void Horizon` in PowerShell:

```powershell
npm run typecheck
npm run lint
npm run build
$env:PSModulePath = 'C:\Windows\System32\WindowsPowerShell\v1.0\Modules'
node --test out/test/unit/update-share-ops.test.js
npm run test:install
$env:VOID_HORIZON_SKIP_CLIPBOARD = '1'
npm test
```

Typecheck/lint/build PASS. Copy units **5/5 PASS**, installer **9/9 PASS**;
native helper **7/7 PASS** includes the previously failing invalid executable.
Final complete `npm test` **PASS, exit 0: 821/821 executed checks** (273 unit +
548 native); clipboard NOT RUN. The clean rerun includes all source suites and the
corrected native assertion. Fresh package **73/73 PASS**, all 74 app modules and
13 curated assets match; helper byte-match and hardening fuse readback PASS.
`npm run test:e2e-update` **6/6 PASS, exit 0**: real packages, verified 0.1.0 →
0.1.1, explicit restart with the same isolated profile, rollback to 0.1.0.
Fix commit `839ddf9`; native assertion correction `306a720`; final acceptance and
fixing-hash records are included in the ensuing documentation commit.

```powershell
node scripts/package-windows.mjs --build-label=updater-audit-2026-10-23
node scripts/package-windows.mjs --fixture --build-label=updater-audit-2026-10-23
npm run test:packaged -- --build-label=updater-audit-2026-10-23
npm run test:e2e-update
```

The direct packaging scripts ran after the fresh compile without replacing `out`
under an active source test. Package gates ran after source tests, E2E after package
gates; native suites were not run concurrently. Candidate version 0.1.0, Electron
44.9.3; owner public key unchanged. Executable SHA-256:
`5ADAE313E9B9BC9F9FA48E1F3B5C5FD8A374BC0894D1FA5FB5447C54F208936A`.

Evidence under ignored `test-results/`:

- `bug096-red.log`: Windows invalid-application error and current `app-0.1.4`
  instead of `app-0.1.1`.
- `bug097-red.log`: 2,097,152 bytes read for a three-byte signed entry.
- `bug097-green.log`, `codex-install-green.log`: bounded-copy/local-mutation and
  installer preservation/limit checks.
- `codex-install-trust-probe.log`: reproduced unsigned first-install substitution;
  original local reproducer retained as `codex-install-trust-probe.cjs.txt`.
- `codex-updater-audit-full.log`: broad run that stopped on the stale exact-text
  updater assertion after earlier groups passed.
- `codex-updater-audit-native.log`: native updater **7/7 PASS** after adjusting a
  stale exact-text assertion for the source-independent bounded-copy refusal.
- `codex-updater-audit-final.log`: clean complete rerun, exit 0, **821/821 PASS**
  after that assertion fix; 90 accessibility, 14 HTTPS, 13 media, 7 helper, 7 updater,
  6 launcher and 9 installer checks. No clipboard check is included in that total.
- `codex-updater-audit-package-build.log`, `codex-updater-audit-packaged.log`: fresh
  production/fixture builds and **73/73 PASS** on `updater-audit-2026-10-23`.
- `codex-updater-audit-e2e.log`: **6/6 PASS**, real packages, throwaway key, isolated
  install/share and profile; no owner install or live share is used.

The initial sandbox run failed filesystem operations; it is environment evidence.
The first native broad run passed earlier suites but ultimately failed installation
because Node inherited the bundled PowerShell 7 module directory, which hid
Windows PowerShell 5.1's Get-FileHash. The command-local native module path above
resolves this without modifying machine settings. Source/test work continued
during that first run, so it is not claimed as a clean pre-change full baseline.
The next broad run passed all earlier groups but stopped on the updater's stale
message assertion; the tampered file was correctly refused. Only that assertion
changed afterwards; the native updater rerun passed. It is not a product regression
or a claimed full-command PASS. The fresh complete rerun passed afterwards.

Real OS clipboard tests are deliberately NOT RUN while the owner is using the PC.
Real SMB connectivity, passphrase prompts, owner installs and manual device checks
remain NOT RUN. No share/firewall/account setting, owner private key or owner profile was
read or modified. No publishing, pushing or device installation was performed.
