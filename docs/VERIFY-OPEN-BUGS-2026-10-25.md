# Remaining open bugs — October 25, 2026

Incoming checkout: `main`, `104e7f2`, clean. Local Git identity verified as
`jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`. Windows 11 10.0.26300;
Node 24.19.0, npm 11.17.0, Python 3.15.1; Electron/lockfile remain 44.9.3.

## BUG-065: identify an unexpected close, without guessing its cause

The original `test-results/bug064-full-final.log` ends with cycle 14 prompt 29,
Leave, native completion true and destruction during `arm()`. The cycle's
explicit Stay/Leave close has not started. This establishes an unexpected unload
attempt, but the old trace cannot identify its caller or distinguish external
input from a lifecycle race. The fixture HTML only contains a looping audio
element; it has no page script that requests a close.

`test/beforeunload/run.ts` now records timestamps, tab/webContents/owner identity,
close-command/manager/native-method call stacks, key modifiers and native page/UI
input. Existing renderer-loss, native unload and destruction observations remain.
The fixture wrappers return the original method's promise/value. They do not
delay or cancel closes, alter prompts, resume media or change production code.
An arming check still fails on destroyed contents; caught failures retain a unique
ignored `test-results/beforeunload-failure-<pid>-<time>.json` and console trace.

The new `test/beforeunload/controls.ts` runs three disposable children. Each
deliberately closes the armed page through a different path and must exit 1 with
the destroyed-media assertion, correct source stack and persisted evidence.
The parent reports PASS only if these expected failures are attributed correctly.
Direct main calls show `arm`; native Ctrl+W shows the key/modifier and
`BrowserShell.shortcut`; trusted IPC shows `ui-ipc.js`. These are positive controls
for the diagnostic method, not a reproduction of the historical cause.

```powershell
cd "C:\Void Horizon"
npm run build
node out/test/beforeunload/controls.js
npm run test:beforeunload
```

Patch: `tools/patches/BUG-065_close_attribution.py`; rerunning changes zero hunks.
Evidence: `test-results/bug065-attribution-controls.log`,
`test-results/beforeunload-controls-xAtE1n/{main,shortcut,ipc}.log`,
`test-results/bug065-attribution-normal.log`.
BUG-065 remains **Investigating**: no historical cause or product fix is claimed.
Diagnostics implementation commit: **`1878380`**. The subsequent full source run
also passes the unchanged five beforeunload checks with this instrumentation.

## BUG-021: upstream behavior persists; personal-use disposition accepted

The current compiled media fixture was copied by the retained observation-only
`test-results/bug021-probe.py`. It waits an additional second before reading the
existing denial-result variables. All existing native/DOM policy assertions stay
in place; permission denial is unchanged. The source build's normal media suite
also remains unchanged.

```powershell
python test-results/bug021-probe.py
node node_modules/electron/cli.js out/test/media/bug021-probe.js
```

Result: hidden page, trusted UI and cross-origin child frame each report `pending`
after at least 1.3 seconds; fullscreen stays denied. Media **13/13 PASS**, exit 0.
Log: `test-results/bug021-1025-probe.log`. This probe is generated evidence, not a
checked-in test command available on a fresh checkout; `npm run test:media` is the
maintained denial/media regression.

[Electron issue #37719](https://github.com/electron/electron/issues/37719), checked
live October 25, remains closed as not planned. No app-level promise replacement
or weaker permission policy is proposed. The owner explicitly accepted this
documented limitation for personal use in this session. **Blocked** remains the
technical tracker status; it is no longer a personal-release blocker. Recheck on
the planned runtime upgrade, because acceptance does not mean the API is repaired.

## BUG-108: preserve the owner's runtime wait

`npm view electron@45 version --json` returned only `"45.0.0"` on October 25.
The owner explicitly reaffirmed waiting for the first Electron 45 point release.
Version 0.1.0 and Electron 44.9.3 remain pinned. No publication, installation,
shortcut, signing-key or profile change was made. BUG-108 remains **Open** until
a newer signed release brings bookmark completion to the installed copy. The
owner's earlier preview completion PASS retains its original scope.

## Verification

| Command/check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | automated PASS before and after the fixture change |
| `npm run test:unit` | automated PASS, 282/282 (baseline) |
| `npm run test:beforeunload` | automated PASS, baseline 5/5 and changed fixture 5/5 |
| `node out/test/beforeunload/controls.js` | automated PASS, 3/3 expected-failure attribution controls |
| Observation-only native fullscreen probe | automated PASS, 13/13; three pending promises reproduced |
| Full source with `VOID_HORIZON_SKIP_CLIPBOARD=1` | automated PASS, exit 0; **852/852** (282 unit + 87 spike + 483 other checks); no BUG-065 recurrence |
| Patch rerun / `git diff --check` | PASS |
| Packaging, update E2E, real OS clipboard, owner device/manual matrix | NOT RUN this session |

Baseline logs: `test-results/catchup-1025-{typecheck,lint,build,unit,beforeunload}.log`.
Changed fixture logs: `test-results/bug065-attribution-{typecheck,lint,build,controls,normal}.log`.
Full source log: `test-results/bug065-1025-full-source.log`.
The full run includes accessibility **90/90** across five DPI scales, installer
**19/19**, autocomplete **9/9** and media **13/13**. The three diagnostic controls
and the earlier observation-only media probe are separate results, not additions
to the full-source total. The earlier 864/864 real-clipboard result in the project
history retains its original scope; this session skipped those twelve checks.
Initial sandbox process launches were denied before verification could start;
the reported successful runs used approved execution outside that sandbox.
All native checks use disposable fixture profiles. Existing owner files, profiles,
installed applications and old candidates are preserved. New bug IDs: none;
next free remains **BUG-110**.
