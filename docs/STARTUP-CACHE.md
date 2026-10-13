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
close sends WM_CLOSE to only the probe's own PID; forced teardown is failure cleanup.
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

The app calls `app.quit()` when it loses the profile lock, before readiness.
Pinned Electron's quit schedules shutdown through the main loop; its immediate
exit path can end the process before that loop is ready.
[Pinned exit implementation](https://github.com/electron/electron/blob/v44.7.0/shell/browser/browser.cc).
Next experiment: use supported `app.exit(0)` only for that windowless secondary
and prove forwarding, persistent storage, first-request protection and error absence.
It must never replace primary/window-close handling: immediate exit skips normal
quit hooks and unsaved-page prompts.
[Immediate exit API](https://www.electronjs.org/docs/latest/api/app#appexitexitcode).

BUG-056 remains Investigating. No cache deletion, migration, ACL change, disabled
GPU acceleration or stderr suppression is justified by this evidence.
