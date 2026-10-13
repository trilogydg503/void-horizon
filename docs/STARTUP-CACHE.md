# BUG-056 startup cache investigation — 2026-10-12

The reported disk/GPU cache errors reproduce in losing secondary launches of both
the unchanged source entry and the `youtube-xhr-2026-10-11` package. Cold, immediate
restart, settled restart and dormant primary launches have no captured errors.
This identifies a reproducible collision, without establishing which processes
were running during the owner's earlier screenshot.

After a build, run from ordinary PowerShell in the repository:

```powershell
npm run probe:startup-cache
npm run probe:startup-cache -- "--packaged-exe=C:\Void Horizon\release\youtube-xhr-2026-10-11\VOID HORIZON-win32-x64\VOID HORIZON.exe"
```

The plain Node harness supplies a freshly created TEMP `--user-data-dir` to every
child and serves only a loopback fixture. It never accepts an existing profile.
It seeds a persistent fixture cookie/local-storage value once, then verifies both
across immediate/reused/overlapping/simultaneous launches. Every explicitly opened
page loads an ordinary script while the bundled EasyList ad request stays absent
at the server. Restart without an address makes zero website requests. Normal
close waits for the probe's PID-owned VOID HORIZON window and posts WM_CLOSE through
the existing Windows fixture probe; forced teardown is failure cleanup.
Profiles are retained and their path is printed; no owner cache is touched.

Each child's stdout/stderr is capped at 64 KiB, drained through its `close` event
and saved in ignored `test-results/startup-cache-source.json` or `...-packaged.json`.
Dropped byte counts make absence inconclusive. Known cache signatures split across
chunks are covered by units. Process output substitutes fixture/repository/home
paths. This is fixture evidence, not an owner diagnostic-export feature. It does
not capture webpage payloads, real account cookies or local-storage content.

Initial source and packaged runs each passed all **6 behavior checks** and captured
**6 matching disk/GPU error lines**, three from each secondary. Their complete
stderr also preserves an additional persistent-cache sharing violation on one run:
`GPUPersistentCache/DawnGraphiteCache/<cache-key>`, Windows `0x20` (in use by another
process). No truncation; all children exit 0. Cookie/storage/Shield preservation is
fixture-specific and does not establish real-site sign-in survival or media acceptance.
Red reports/logs are retained separately as `bug056-source-red.json`,
`bug056-packaged-red.json`, `bug056-source-red.log`, `bug056-packaged-probe.log`.

Electron documents session data under the user-data folder by default, including
cookies and caches. [Session data paths](https://www.electronjs.org/docs/latest/api/app#appgetpathname).
Pinned runtime source derives its process-wide GPU caches from sessionData,
including `GPUPersistentCache`.
[Electron 44.7.0 cache paths](https://github.com/electron/electron/blob/v44.7.0/shell/browser/electron_browser_client.cc).
The probe records only fixed cache-directory existence/count/size, not their
contents. The older three-line disk/GPU error does not name its exact cache path;
no file-access trace is claimed.

The older app called `app.quit()` when it lost the profile lock, before readiness.
Pinned Electron's quit schedules shutdown through the main loop; its immediate
exit path can end the process before that loop is ready.
[Pinned exit implementation](https://github.com/electron/electron/blob/v44.7.0/shell/browser/browser.cc).
The source fix uses supported `app.exit(0)` only for that windowless secondary.
The first fixed source probe passes all six behavior checks with zero captured
cache errors; the unchanged older package fails the new strict regression.
It never replaces primary/window-close handling: immediate exit skips normal
quit hooks and unsaved-page prompts.
[Immediate exit API](https://www.electronjs.org/docs/latest/api/app#appexitexitcode).

`npm run test:startup-cache` adds `--expect-clean`: every child must close with
complete retained output and no known cache-error signatures, including persistent
cache sharing failures. This seventh check runs in `npm test` and on the actual
production executable in `npm run test:packaged`. Diagnostic mode remains available
to record a reproduction without treating it as a fixed-behavior PASS.

BUG-056 is Fixed — awaiting verification of the owner's original reopen. No cache
deletion, migration, ACL change, disabled GPU
acceleration or stderr suppression is applied.

Source milestone: typecheck/lint/build PASS; full `npm test` **600/600 PASS**
(178 units + 87 spike + 335 other native checks), zero FAIL/INCONCLUSIVE.
`bug056-full.log` records media, beforeunload, private cleanup, all five display
scales, HTTPS, restore, instance and startup checks. The final probe metadata/comment
cleanup was rebuilt; the follow-up failed dormant close after **5 PASS** and zero
cache errors (`bug056-final-source-probe.log`, BUG-057). Package testing did not
start. Fresh `npm audit --json`: zero advisories in 157
packages. No runtime/dependency/lockfile change or repeated clean install.
The old package remains preserved; the new labeled pair is under
`release/startup-cache-2026-10-12` and `...-fixture`.

Final BUG-057 repair: the fixed sleep/non-forced taskkill did not establish a ready
application window. A native control demonstrates status 0 while a windowless
fixture keeps running; an independently delayed second fixture verifies the new
PID/title-bound readiness and WM_CLOSE helper. Both controls PASS. The original
timeout did not record its exact window state; no product shutdown defect is inferred.
Final source startup **7/7 PASS**, rebuilt package **38/38 PASS**, including actual
production startup **7/7** with zero cache errors and complete output. All 56 app
modules/12 assets match current build; existing packaged media/storage/download
checks pass. Full source 600/600 preceded this test-only close repair; targeted final
source/package checks were rerun after it. Typecheck/lint/build and patch replay PASS.
Logs: `bug057-close-control.log/json`, `bug057-source-green.log`, `bug056-packaged.log`.

```powershell
node out/test/startup-cache/close-control.js
npm run test:packaged -- --build-label=startup-cache-2026-10-12
& ".\release\startup-cache-2026-10-12\VOID HORIZON-win32-x64\VOID HORIZON.exe"
```

Only use the production folder for browsing. Close the older browser at a convenient
stop so a new launch cannot forward into its process. Confirm normal reopen and
one second launch without cache errors, saved-state loss or playback interruption.
No owner profile was inspected, no cache was reset, and no owner playback was controlled.
