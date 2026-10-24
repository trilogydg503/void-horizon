# BUG-098/099 — ordered fixes, October 23, 2026

Incoming `bd827c2`, branch main, clean. Implemented high-severity first-install trust
before medium-severity transfer timeouts. Milestones: `6cc34e7` (BUG-098), `3b9b9e0`
(BUG-099). Runtime Electron 44.9.3, dependencies and owner release key unchanged.

## BUG-098

The independently trusted starter authenticates the complete bootstrap ZIP with a
separately obtained SHA-256 before extraction or execution. It copies remote data
locally first (128 MiB bound), so the hashed bytes are the extracted bytes. The
bootstrap includes the package public key, reviewed manifest parser/verifier and
portable Node verified against the official binary hash, with the complete license.
The starter itself must come independently from the trusted repository/build PC;
it cannot establish its own authenticity from an untrusted share.

The installer uses its local verifier/key, checks Ed25519 before JSON parsing or
installation changes, and reads a verified local snapshot for all bounded file
copies. Loader environment hooks are removed only for the verifier child and the
parent environment is restored. No executable from the release share is run before
verification. Publishing writes a refusal at the old share-root installer path.
Old scripts/packages retain their original behavior.

Targeted verification: typecheck/lint/build PASS, units **273/273**, installer
**13/13**, including changed ZIP, original edited-exe/edited-hash/unchanged-fingerprint
attack, stranger/missing signature, genuine install/repair, bounded copying,
ambient loader refusal and explicit authenticated key replacement. Fake executables
are never run. Logs: `test-results/bug098-install-final.log`, `bug098-unit.log`.

Owner procedure and trust/maintenance limits: [INSTALL-BOOTSTRAP.md](INSTALL-BOOTSTRAP.md).
No destination Node installation is needed. The reviewed portable Node binary is
copied from the build PC, not downloaded or installed silently.

## BUG-099

Before the fix, the real AppUpdater watchdog timed out continuously active share
copying, local reuse hashing/copying and existing-version verification. The controlled
fixture uses an internal 800 ms deadline and actual file streams delivered every
100 ms; it runs through the same production progress throttle, with an explicit
in-process worker adapter. This is not a measured slow-SMB/native-device transfer.
Red result: three active failures and a correctly timed-out stalled control.

Copy/hash chunks now report real work. Worker IPC is throttled to 250 ms using a
monotonic clock, plus one completion message; no synthetic keepalive interval. The
production deadline remains **60 seconds of inactivity**. Existing-version verification
and local reuse are included; local hashing is also bounded by the signed size.
Green: **4/4** deadline cases, including stalled-after-first-byte cancellation and
cleanup, plus **5/5** signed size/hash/mutation controls. Logs:
`test-results/bug099-red.log`, `bug099-green.log`.

## Final gates

```powershell
npm run typecheck
npm run lint
$env:PSModulePath = 'C:\Windows\System32\WindowsPowerShell\v1.0\Modules'
$env:VOID_HORIZON_SKIP_CLIPBOARD = '1'
npm test
node scripts/package-windows.mjs --build-label=bug-fixes-final-2026-10-23
node scripts/package-windows.mjs --fixture --build-label=bug-fixes-final-2026-10-23
node scripts/release-bootstrap.mjs --build-label=bug-fixes-final-2026-10-23 --out="C:\Void Horizon\release\bug-fixes-final-2026-10-23\install-bootstrap.zip"
npm run test:packaged -- --build-label=bug-fixes-final-2026-10-23
npm run test:e2e-update
```

Final source regression **PASS, exit 0: 830/830** (277 unit + 553 native); real OS
clipboard NOT RUN. Log: `test-results/bug98-100-final-full.log`.
Fresh package **74/74 PASS**, all **75** app modules and **13** curated assets match,
runtime/fuses/helper checks PASS. Real-package E2E **6/6 PASS, exit 0**, beginning with
authenticated-bootstrap installation, then 0.1.0 → 0.1.1 and rollback. Only disposable
keys/installations/profiles are used in E2E. No owner private key was read. Package,
E2E and older-bug gates ran serially after source, without competing native UI fixtures.
Logs: `test-results/bug98-100-final-package-build.log`, `bug98-100-final-packaged.log`,
`bug98-100-final-e2e.log`, `bug098-final-bootstrap-build.log`, `bug098-final-bootstrap-auth.log`.

Candidate: `release\bug-fixes-final-2026-10-23\VOID HORIZON-win32-x64\VOID HORIZON.exe`,
version 0.1.0, SHA-256 `9B9ED2012CB9D5AA48FC94A5A1ACDBB47CE45484A2F0EDE9790E2BFC244FA6BC`.
Bootstrap ZIP SHA-256 (from this trusted build-PC run):
`0eff1056e69e5204a9e042e79badd5f9e111dd3d58376c8efcd49c11d32ab3ca`.
`start-install.ps1 -ExtractOnly` authenticates the final real ZIP into the new ignored
release inspection directory; no owner installation is attempted.

The first full attempt stopped at the unrelated editing-fixture Paste assertion.
Standalone reproduction confirmed it (BUG-100): simulated clipboard contents retained
an unrelated native canPaste flag. The test seam now controls only format availability,
preserving native editability/read-only/ownership and all positive assertions. The
new unavailable-format control and existing cases pass **12/12**, including ASAR; no
OS clipboard content read/write or product editing-policy change. Native availability
metadata is observed before the one test-only flag override. The clean full rerun then
passed **830/830**. The initial
real-bootstrap inspection was moved from test-results into the ignored release
artifact folder `release/bug-fixes-2026-10-23/bootstrap-inspected` so its generated
CommonJS parser is not treated as repository lint input.

Fixing commits: **6cc34e7** (BUG-098), **3b9b9e0** (BUG-099), **9e25c0d**
(BUG-100). This final evidence and hash record is included in the ensuing docs commit.

Real SMB, owner-device installs, interactive/passphrase prompts and real clipboard
tests remain NOT RUN. No owner profile/sign-in/file/share/firewall change, publish or
push. Existing candidates are preserved. Next free BUG-101.

## Older bugs checked in priority order

- **BUG-065:** ten further complete beforeunload runs PASS, retaining every native
  log (`test-results/bug065-current-run01.log` through `run10.log`). No recurrence or
  cause identified; Investigating remains the honest status. Existing lifecycle/ID
  trace instrumentation remains enabled before arming, without suppressed failures
  or increased waits. Summary `bug065-current-repeat.log`.
- **BUG-021:** observation-only native media fixture copy reports hidden-page,
  trusted-UI and child-frame denial promises all pending after at least 1.3 s; native
  fullscreen remains denied and all 13 media checks pass. No policy/assertion changes.
  Log `test-results/bug021-current-probe.log`, generator `bug021-probe.py`.
  [Upstream #37719](https://github.com/electron/electron/issues/37719) was read live
  and remains closed as not planned. Keep Blocked; no security workaround or runtime
  upgrade is implied.

The controlled BUG-099 worker adapter drives pipeline cleanup to completion. Killing
a real utility process can retain interrupted staging, which the next download reaps
through the existing stale-staging cleanup. No immediate-cleanup claim is inferred
from the in-process timeout fixture. Real slow-SMB timing remains unmeasured.
