# Remaining-bug acceptance gates — October 23, 2026

Owner scope: personal browser installed on the owner's own devices. This task
does not add cloud/profile sync, publishing, an installer or app auto-updates.
The owner authorized the remaining-bug suite and approved a live dependency
advisory lookup. The original popup/attachment sites are no longer remembered;
the owner explicitly authorized substitute test fixtures.

## Reproduce

From `C:\Void Horizon` in PowerShell:

```powershell
npm run typecheck
npm run lint
npm run test:open-bugs -- --build-label=prerelease-2026-10-21 --repeat=10
```

Build the named production and fixture candidates first if using a different
label. Existing candidate folders are never overwritten. The command validates
labels and hashes both executables before launch; missing candidates fail.
Omitting `--build-label` runs source checks only. `--repeat=1` gives a short run;
10 is the default; the maximum is 50. The command intentionally remains separate
from `npm test`: it includes real Windows dialogs, repeated stress and optional
packaged checks. `npm run test:open-bugs:native` runs just the new native-dialog
case after a build.

Every invocation retains its own logs and report in a unique ignored
`test-results/open-bugs-*` directory. Gates run serially. Nonzero child exit,
timeout or a missing fresh completion marker fails the gate. The runner stops
on failure, records remaining gates as NOT RUN, and returns nonzero. It never
promotes old result JSON or a successful retry into proof of an earlier cause.

## Coverage and limits

| Gate | Evidence | Limit |
| --- | --- | --- |
| BUG-056 startup | Production entry, disposable persistent profile, cold/repeated/overlapping/simultaneous launches, server-observed cookies/storage, complete stderr, zero cache errors | Does not inspect or repair the owner's original cache/ACL/profile state |
| BUG-058 listeners | Production process-tree TCP/UDP snapshot; existing loopback unit/package checks | Does not certify SmartScreen or first-launch visual appearance; real WebRTC has separate documented UDP behavior |
| BUG-064/M5 native save | Unstubbed Save As; existing disposable target; No then Cancel preserves it; Yes replaces it; exact bytes, Internet ZoneId=3; Ask-off blob transfer; original audio/document survive | English Windows 11 desktop required; no original-site sign-in or owner file is used |
| BUG-064 recovery | Real Windows sharing lock, explicit Save failed, retained bytes, Save again after unlock, no new network transfer; private/cancel/substitution cases | Dialog answers in this existing recovery suite are stubbed; real-picker coverage comes from the separate native gate |
| BUG-071 popup | Genuine click opens blank popup; opener writes content; truthful about:blank address/security; fresh tabs remain fresh; opener audio continues | Deterministic replacement for the forgotten original site, explicitly accepted by owner |
| BUG-041 focus | Controlled activation loss removes the outline while focused element/geometry stay fixed; CDP focus emulation restores it without activating the window; full 100% panel keyboard suite | Original historical failure lacks an activation trace; mechanism is proven, exact historical cause remains uncertain |
| BUG-065 lifecycle | Ten runs by default, each with 24 immediate Stay/Leave cycles plus overlapping close/media checks; bounded traces include creation/navigation/input/renderer loss, tab/webContents/owner IDs | No recurrence is not a root cause; no timeout relaxation, automatic media restart or swallowed destroyed-contents error |
| BUG-021 fullscreen | Real media/fullscreen negative controls keep hidden/UI/embedded requests denied | Upstream denied promise may remain pending; no unsafe page-API shim |
| Permissions / Electron migration | Existing camera/microphone scope, device/screen denial and real getDisplayMedia refusal; packaged ASAR reads | Runs on the installed pin; does not claim Electron 45 runtime compatibility |
| BUG-083 package | Fresh production archive excludes sprintf-js, argparse 1.x and Mammoth CLI, retains real DOCX conversion | Live audit is a separate network operation, not silently repeated by the gate command |

All profiles, downloads and existing-file targets are freshly created fixtures.
The native helper checks the TEMP prefix and marker, then limits every Windows
control lookup and click to the exact fixture PID. It uses no global keystrokes,
clipboard, firewall-rule edits or OS display changes. Normal Windows Save As may
add disposable fixture names to Recent items. Test artifacts remain for inspection.
Production isolation, permission defaults, TLS and Shield policy are unchanged.

## Advisory and runtime decisions

The approved online `npm audit --json` on October 23 exits 0 with zero advisories.
[GHSA-hp3w-g68c-fv3c](https://github.com/advisories/GHSA-hp3w-g68c-fv3c)
was withdrawn October 22 because callers should handle formatting exceptions.
This is an upstream advisory withdrawal, not a newly patched sprintf-js release.
The existing packaged exclusion stays in place and under regression coverage.

Both `npm view electron dist-tags --json` and the
[official stable release list](https://releases.electronjs.org/release?channel=stable)
still show 45.0.0 and 44.9.3 on October 23. The recorded owner decision is to wait
for a 45.0.x point release before migrating; keep exact 44.9.3 manifest/lock/runtime
pins until then. [Electron 45 breaking changes](https://www.electronjs.org/docs/latest/breaking-changes#breaking-api-changes-450)
require checking sandboxed preloads, display-capture permission classification,
ASAR descriptors/symlinks and private/media/clipboard lifecycle. Screen capture
remains explicitly unsupported/default-denied, including after camera/microphone
grants. Existing permission tests exercise that refusal; no new automatic prompt.

## Verification ledger

The final source regression and local implementation hash are recorded below
when complete. Earlier sandbox `spawn EPERM`, the user-interrupted baseline,
and development of this new native helper are not
product failures or completed baselines. The helper's Windows 11 task-dialog
buttons use ID 0, requiring the actual English Yes/No pair; no stubbed answer is
counted as real native confirmation. The existing Save As suite now has 22 checks,
correcting the older BUG-064 entry's historical 21-check count.

| October 23 command | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | PASS |
| `node --test out/test/unit/open-bug-gates.test.js` | PASS, 2/2 |
| `npm test` | PASS, exit 0, 787/787 (255 unit + 532 native); real clipboard 12/12 restored; accessibility 85/85, HTTPS 14/14 |
| `npm run test:open-bugs -- --build-label=prerelease-2026-10-21 --repeat=10` | PASS, 20/20 groups; 0 FAIL, 0 NOT RUN |
| Native picker/overwrite | PASS, 4/4; actual Windows Yes and No/Cancel, exact bytes and ZoneId, continuing audio |
| Focus attribution control / accessibility | PASS, 1 A/B control + 17/17 panel checks |
| Beforeunload repeats | PASS, 10 runs, 240 immediate Stay/Leave cycles plus 4 further checks/run |
| Existing source Save As recovery / shell / media | PASS, 22/22, 29/29, 13/13 |
| Production package gate | PASS, 72/72; all 68 app modules and 12 assets match current application source/build |
| Approved live `npm audit --json` | PASS, exit 0, zero advisories; upstream GHSA withdrawn |

Evidence: `test-results/open-bugs-uIbNeB/report.json` and its per-gate logs;
`test-results/open-bugs-verified.log`; full source `test-results/open-bugs-full-source.log`;
`open-bugs-focus.json`,
`open-bugs-native.json`, `open-bugs-audit-online-2026-10-23.json`.
Candidate executable SHA-256 remains
`1931FA2A7D3D636CDF635EB6CD11C2B2AB501500A58A371CD78441761BC3185F`.
No shipped application modules, dependency pins or packaged candidates changed.

Suite implementation commit: **`167cdae`**. The ensuing documentation/acceptance
commit records the full source result and BUG-041 owner decision; its own hash is
intentionally omitted here. Only gate disposition text changes after the full run;
targeted plan units, typecheck/lint/build verify that metadata update.

BUG-064 and BUG-071 are closed using the owner's explicitly authorized replacement
fixtures; BUG-083 is closed by advisory withdrawal; the owner explicitly accepted
the BUG-041 harness attribution, closing that gate. The run's original coverage
ledger predates those status updates and accurately labels untested original-site
conditions as partial. BUG-021 remains Blocked; BUG-065 Investigating;
BUG-056/058 retain original-profile/first-prompt observations. The owner confirmed
they have not yet checked both on this candidate, so these remain NOT RUN.
Those observations do not block running the automated suite and are not silently
recorded as manual PASS. The broader manual M1–M13 matrix remains build-specific.

The Electron 45 static review was refreshed against actual current source and the
installed Ghostery preload: no removed sandboxed preload shim/global references,
worker/subframe Node integration both false, no safeStorage/contentTracing or raw
ASAR descriptors passed to native consumers found. This remains a static review
of the 44.9.3 checkout, not an executed Electron 45 acceptance result.
