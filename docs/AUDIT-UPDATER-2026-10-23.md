# Claude Code updater review — October 23, 2026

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
The final full-source and fresh-package results are recorded in HANDOFF after they
finish. No whole-suite PASS is inferred from targeted checks.

Evidence under ignored `test-results/`:

- `bug096-red.log`: Windows invalid-application error and current `app-0.1.4`
  instead of `app-0.1.1`.
- `bug097-red.log`: 2,097,152 bytes read for a three-byte signed entry.
- `bug097-green.log`, `codex-install-green.log`: bounded-copy/local-mutation and
  installer preservation/limit checks.
- `codex-install-trust-probe.log`: reproduced unsigned first-install substitution;
  original local reproducer retained as `codex-install-trust-probe.cjs.txt`.
- `codex-updater-audit-full.log`: final source regression.

The initial sandbox run failed filesystem operations; it is environment evidence.
The first native broad run passed earlier suites but ultimately failed installation
because Node inherited the bundled PowerShell 7 module directory, which hid
Windows PowerShell 5.1's Get-FileHash. The command-local native module path above
resolves this without modifying machine settings. Source/test work continued
during that first run, so it is not claimed as a clean pre-change full baseline.

Real OS clipboard tests are deliberately NOT RUN while the owner is using the PC.
Real SMB connectivity, passphrase prompts, owner installs and manual device checks
remain NOT RUN. No share/firewall/account setting, private key or owner profile was
read or modified. No publishing, pushing or device installation was performed.
