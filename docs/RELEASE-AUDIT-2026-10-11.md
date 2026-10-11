# Release verification follow-up — 2026-10-11

The YouTube watch-page milestone has owner acceptance: long signed-in normal and
signed-out private playback with no ads, confirmed at 16:29. BUG-053 is closed for
that reported behavior. The screenshots show private 17:26/28:49 and normal Strict
18:11/27:41. Exact running build/list versions and individual ad opportunities were
not measured. Embedded/unsupported schemas and stitched/creator ads remain gaps.

## Runtime and dependencies

Fresh read-only commands on Windows 11, Node 24.19.0 / npm 11.17.0:

```powershell
npm audit --json
npm outdated --json
npm view electron version
npm view @ghostery/adblocker version
npm view @ghostery/adblocker-electron version
npm view @ghostery/adblocker-electron-preload version
npm view tldts version
npm view htmlparser2 version
npm view @electron/packager version
npm view @electron/asar version
npm view @electron/fuses version
```

Audit: **0 advisories in 157 packages**, including development dependencies. This
is advisory database evidence, not a security certification. Runtime/production
and package-tool pins match registry latest: Electron 44.7.0, Ghostery 2.20.1,
tldts 7.4.18, htmlparser2 12.0.0, packager 20.3.0, ASAR 4.3.1, fuses 2.1.3.
Only dev TypeScript 7.0.2 and Node types 26.6.5 are newer than current pins 6.0.3
and 24.19.2. No install, lockfile change or toolchain migration performed; Node 24
types match the project's embedded/tooling Node major.

The [Electron support policy](https://www.electronjs.org/docs/latest/tutorial/electron-timelines)
supports the latest three stable majors and current minor releases within them.
The npm latest comparison establishes the current pin's release freshness for this
check; rerun upstream checks before each new runtime milestone. The official release
listing was unavailable through the web tool; registry results were available.

Ignored artifacts: `release-2026-10-11-audit.json` and
`release-2026-10-11-outdated.json` in `test-results`. No owner profile inspection,
account data or website traffic capture.

## Complete application freshness gate

The old package verifier compared 15 selected compiled files. This could miss a
stale navigation/security/worker module, UI HTML/CSS, icon or bundled filter asset.
No actual stale production package was found in this audit; this is a verification
coverage improvement, not a new product defect or bug-ID allocation.

`test/packaged/freshness.ts` independently inventories all compiled JavaScript under
the main/shared/trusted-UI build roots, UI HTML/CSS and curated icon/filter/license
metadata. It compares archive membership and bytes against current local build/source.
Bundled-list names are bounded; duplicates and source symlinks fail. Unexpected files
under the application-owned archive roots, missing files and stale bytes fail before
any native launch. Errors name files without printing their contents. Tests deliberately
substitute stale previously unchecked modules/UI/icon/list bytes, omit files and add
retired/test/unapproved files to establish failure behavior.

Actual production ASAR: **56 compiled modules + 12 curated assets** match. Existing
fixture/development-file exclusions, fuse/license readback and native browser gates
remain. npm dependency trees are covered by the existing lock/version/license
packager checks; this new gate compares application files/assets, not every dependency
byte or the Electron executable. It is freshness evidence, not code auditing/signing.

## Verification and candidate

Verification implementation: `6fb5121`; owner acceptance record: `51fc1b3`.
Production browser implementation/package remains `adf5f82`.

- Startup `npm run typecheck`, `npm run lint`, `npm run build` and
  `npm run test:youtube-player`: PASS, player 12/12.
- Final typecheck/lint/build: PASS. Patch scripts rerun idempotently; diff check PASS.
- New archive regressions: **4/4 PASS**; entire `npm run test:unit`: **175/175 PASS**.
- `npm run test:packaged -- --build-label=youtube-xhr-2026-10-11`: **31/31 PASS**,
  including complete production freshness, native YouTube data/CSS, audio,
  downloads, restart and populated private storage/cleanup.
- Last full production-source suite: **586/586 PASS** at `adf5f82`. Not repeated
  for this test-only change; production code, dependencies and existing package bytes
  are unchanged. No package rebuild is necessary for a plain Node verifier change.

Logs: `youtube-acceptance-baseline.log`, `release-full-freshness-unit.log` and
`release-full-freshness-packaged.log`. Production package remains
`release\youtube-xhr-2026-10-11\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
No old packages were moved, owner processes killed or playing pages reloaded.

The [RC checklist](RC-CHECKLIST.md) now identifies this candidate/evidence rather
than the old 550/29 milestone. YouTube is M13 owner PASS; M6 media and M11 private
window checks have partial owner evidence. Remaining physical device/suspend/wake,
native Save As/overwrite, screen-reader, scaling and profile-recovery checks are
still explicit. BUG-041 needs owner acceptance of its probable test-harness
attribution; BUG-021 is an upstream limitation. Next bug ID remains BUG-055.
