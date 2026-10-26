# Open bugs and release gate — October 26, 2026

**Later October 26 instruction:** the owner authorized migration to stable 45.0.0,
superseding the runtime-wait steps below. Source now prepares 0.1.1. Follow the
[Electron 45 ledger](ELECTRON45-2026-10-26.md) for fresh execution results; this
earlier source/package evidence retains its original 44.9.3 scope.

Incoming checkout: `main`, `7c88f49`, clean. Repository-local identity verified as
`jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`. Windows 11; Node 24.19.0,
npm 11.17.0, Python 3.15.1. Package and lockfile remain app 0.1.0 / Electron 44.9.3.

## Open-bug findings

- **BUG-065 — Investigating.** The original failure still shows an unexpected Leave
  and destruction during media arming, before that cycle requested a close. It has
  no caller stack. Reviewed `TabManager.closeTab`, the native completion listener,
  trusted commands/shortcuts and the new fixture tracing. No cause or safe product
  fix is established. Ten further native runs pass all five groups each, including
  **240 immediate Stay → Leave cycles**, with full per-run logs retained. No recurrence.
  Preserve the lifecycle policy and retain traces on recurrence.
- **BUG-021 — upstream Blocked; accepted for personal use.** Preserve the owner's
  October 25 disposition and default-deny policy. The upstream issue remains
  [closed as not planned](https://github.com/electron/electron/issues/37719).
  A fresh observation-only probe reports hidden/trusted-UI/child promises `pending`
  after at least 1.3 seconds; fullscreen remains denied and media checks pass 13/13.
  Recheck promise settlement during the runtime migration; acceptance is no API fix.
- **BUG-108 — Open, awaiting delivery.** Read-only checks confirm the installed EXE
  is still 0.1.0 and its ASAR preload lacks `horizon:complete-address`; the
  `autocomplete-2026-10-25` preview contains it. Install metadata still enables checks
  against `\\DESKTOP-HOME\VoidHorizonUpdates`. No owner profile was opened. Close this
  entry only after a newer signed release is installed and completion works there.

No new product defect established; next free ID remains **BUG-110**. Nothing has
been published, installed, signed, or changed in the owner's profiles or shortcuts.

## Release order

1. **Second-PC share/current-version check: owner PASS October 26.** Following the
   Windows credential flow, Explorer opened the home share, then installed About →
   **Check now** reported 0.1.0 up to date, share offers 0.1.0, at 4:10:35 PM. The
   screenshot shows Electron 44.9.3 and automatic checks On. Its earlier USB-kit
   installation/browsing PASS remains; this is not a higher-version update/rollback.
2. **Keep the agreed runtime wait.** Fresh `npm view electron@45 version --json`
   returns only `"45.0.0"`. The official [45.0.0 release notes](https://releases.electronjs.org/release/v45.0.0)
   were checked. Do not prepare 0.1.1 on 44.9.3 or overwrite published 0.1.0.
3. Once the first 45.0.x point release exists, review its changes and migrate on a
   bounded slice. Explicitly review sandboxed-preload module/global removals, ASAR
   file-descriptor semantics, popup/opener isolation and the internal beforeunload
   completion event. Run clean-install, typecheck/lint/build, full source, fresh
   production/fixture package and real-package update/rollback E2E gates. Recheck
   Shield first requests, cookies/private storage, PDF, media and fullscreen denial.
4. **BUG-065: done, owner acceptance October 26.** Code review found only tab-close
   input or a window close can produce the logged signature. The cause is unproven. See
   the tracker entry. Keep the lifecycle gate. A traced recurrence gets a new bug ID.
5. Gate a higher app version containing completion, then have the owner sign/publish
   it. Verify real installed update → explicit restart → rollback with saved state
   preserved, plus completion in the installed copy (BUG-108). Keep old artifacts.
6. Complete M1–M13 and the added clipboard, tab-strip, bookmark/playback checks on
   that exact candidate, then record personal stable sign-off and hashes. Earlier
   manual passes and automated fixture results keep their original build scope.

Windows Authenticode and public-distribution licensing remain separate owner
decisions. Neither is newly imposed on personal-device release acceptance.

## Verification

| Command/check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint` | automated PASS |
| `npm test` with `VOID_HORIZON_SKIP_CLIPBOARD=1` | automated PASS, exit 0; **852/852**: 282 units + 87 spike + 483 other checks; includes build, installer 19/19, autocomplete 9/9, media 13/13, accessibility 90/90 |
| `npm audit --json` | live PASS, zero advisories |
| `npm ls --depth=0` | PASS, installed direct dependency pins match package/lockfile |
| `node out/test/beforeunload/controls.js` | automated PASS, 3/3 expected-failure attribution controls; deliberately failing children are distinct from a real recurrence |
| Ten serial native beforeunload runs | automated PASS, 10/10 runs, 5/5 groups each; 240 Stay/Leave cycles and each run's audio/form/overlapping-close/disposal checks; no BUG-065 recurrence |
| Observation-only fullscreen probe | automated PASS, 13/13 media checks; hidden/trusted-UI/child promises remain pending after >=1.3 s, with denial intact |
| Installed/preview archive check | read-only PASS, installed completion absent / preview present |
| New packaging, clean dependency install, update E2E, real OS clipboard, owner manual/device matrix | NOT RUN this session |

Full source log: `test-results/catchup-2026-10-26-full-source.log`. Controls:
`test-results/catchup-2026-10-26-controls.log`. Targeted orchestration:
`test-results/catchup-2026-10-26-probes.ps1` and its `.log`. Tests ran serially on
disposable fixtures, without opening an owner profile or touching the OS clipboard.
All ten `catchup-2026-10-26-beforeunload-01.log` through `-10.log` are retained;
fullscreen observations are in `catchup-2026-10-26-fullscreen.log`. The probes and
their extra checks are separate from the full-source 852 total. The observation-only
generator `test-results/bug021-probe.py` is local ignored evidence retained from the
earlier investigation, not a maintained command available on a fresh checkout.
The initial Windows sandbox failed before starting a process; reported commands
used approved execution outside it. No product defect is attributed to that failure.

The installed/preview read-only probe is retained as ignored local evidence:
`test-results/catchup-2026-10-26-installed.mjs` and its `.log`. Initial scratch-probe
attempts used the wrong archive path/module; the corrected check reads the actual
preload entry and passes for both copies. These were probe mistakes, not app defects.

## Later owner-device acceptance — second PC

Owner photos `PXL_20261026_230853999.jpg` (Explorer share contents) and
`PXL_20261026_231044724.jpg` (installed About/Check now) were viewed as supplied;
no photos or credentials were copied into the repository. The latter displays
0.1.0 / Electron 44.9.3, the configured home UNC share, automatic checks checked,
last checked 10/26/2026 4:10:35 PM, next check 10:10:35 PM, and current-version success.

The earlier `UNKNOWN` share-read failure recovered after the Windows network
credential flow. Build-PC read-only checks found the share present with Everyone
Read, server service/listener running and a successful local UNC manifest read.
The Wi-Fi profile was Public and the standard SMB-In rule disabled; full firewall
port-filter inspection was denied without administrator access. Those observations
do not establish the initial cause; the later second-PC success required no network
change by the agent. Account identity was read to guide the owner; no password was
requested, read, entered by the agent, or retained.

**Owner manual PASS:** second-device share access and installed signed-manifest
current-version check. **NOT RUN:** a real higher-version download/restart/rollback,
saved-credential persistence across Windows sign-out/reboot, unattended scheduled
check, or final-candidate manual acceptance. No new product defect/ID or app fix.
