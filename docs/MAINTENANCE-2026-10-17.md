# Runtime and dependency maintenance — 2026-10-17

Started October 17; finalized October 18. First implementation slice after the Windows audit. Base: `main` / `0d86ce0`;
previous browser implementation `0aeb7db`. Dependency versions and packaging change;
navigation, permissions, profiles and Shield policy are not relaxed.

Implemented and committed locally as `a111fe2`. Its fixing-hash record accompanies
the following clean-link milestone; this ledger retains the maintenance build scope.

## Reviewed changes

- **Electron 44.7.2 → 44.9.0**, exact manifest/lockfile pins. Registry version and
  integrity checked before install; clean `npm ci` and supported `setup:electron`
  pass. Runtime component/lifecycle integrations are revalidated by native gates.
  [44.9.0 notes](https://github.com/electron/electron/releases/tag/v44.9.0)
  include popup session/preferences inheritance and concurrent certificate-check
  fixes. The preceding
  [44.8.0 update](https://releases.electronjs.org/release/v44.8.0) includes Chromium
  152.0.7977.167, Node 24.22.0 and Windows fixes. No CVE-specific application exploit
  is claimed. BUG-084 records this maintenance requirement.
- **markdown-it 15.0.2 → 15.0.3**, exact pins. Its
  [changelog](https://raw.githubusercontent.com/markdown-it/markdown-it/15.0.3/CHANGELOG.md)
  fixes reference-parsing complexity and reference-label/title correctness, as well
  as unclosed HTML parsing complexity. The browser keeps raw HTML disabled. A
  converter regression checks 999/1000 Latin and astral Unicode code-point labels
  and a multiline title. It distinguishes the intended reference from auto-linked
  literal URLs. BUG-088 tracks the upstream availability fixes; no app crash was
  reproduced. Existing worker size/heap/deadline and sanitizer policies stay in place.
- **Mammoth 1.13.0 library-only Windows packaging**, without its unused CLI,
  argparse 1.0.10 or sprintf-js 1.0.3 closure. Library source is unmodified.
  Installed upstream dependencies and their lockfile metadata are not rewritten.

## DOCX advisory scope and mitigation

[GHSA-hp3w-g68c-fv3c](https://github.com/advisories/GHSA-hp3w-g68c-fv3c)
still has no patched upstream sprintf-js release. npm's suggested Mammoth downgrade
is not used. The real library entry `lib/index.js` and all its `lib/` files do not
import argparse; `bin/mammoth` uses it for command-line parsing. The app calls the
library's `convertToHtml` inside its bounded conversion worker. Existing native and
packaged DOCX rendering remains a required positive control.

`scripts/production-dependencies.mjs` defines the one reviewed exclusion, pinned to
Mammoth 1.13.0. An upstream version or library/CLI metadata change requires a new
review. Excluding this particular edge never silently excludes a dependency needed
by another package. The actual package verifier separately refuses any shipped
sprintf-js or argparse 1.x.

The packager copies each needed package separately, omitting nested `node_modules`
from parent copies so an unneeded nested package cannot bypass the reviewed closure.
It removes only `bin/mammoth`, its bin declaration and argparse dependency declaration
from the **staged** Mammoth package. All other code/dependencies remain unchanged;
the runtime inventory and third-party notices disclose the adjustment and retain the
upstream source archive, integrity, version and full license.

The development/install graph still contains the upstream CLI. **`npm audit`
continues to report three moderate affected nodes for this one advisory**, with
zero high/critical at this check. This is not an upstream repair or a zero-advisory
source install. BUG-083 remains tracked with the precise packaged mitigation and
upstream residual, rather than concealing the warning or changing its version label.

## Regressions and evidence

Three closure/copy/metadata unit tests verify positive DOCX/Markdown dependencies,
version-change review, edge-specific behavior, no indirect nested-copy bypass and
unchanged installed metadata. The new Markdown test exercises the real app converter.
Focused tests: **8/8 PASS**; all units in the upgraded full run: **238/238 PASS**.

The new package guard rejects the preserved `doc-toolbar-2026-10-15` archive for
containing sprintf-js, before launching its native tests:
`test-results/maintenance-2026-10-17-package-red.log`. This is expected red evidence
for the new mitigation, not a claim that its historical 52 checks never passed.

| Command | Result / ignored evidence |
| --- | --- |
| `npm install --save-dev --save-exact electron@44.9.0` | PASS, `maintenance-2026-10-17-install.log` |
| `npm install --save-exact markdown-it@15.0.3` | PASS, same install log |
| `npm ci`, `npm run setup:electron` | PASS, `maintenance-2026-10-17-ci.log` |
| `npm run typecheck`, `npm run build` | PASS, `maintenance-2026-10-17-{typecheck,build}.log` |
| `npm run lint` including final helper | PASS, `maintenance-2026-10-17-lint-final.log` |
| `node --test out/test/unit/production-dependencies.test.js out/test/unit/document-convert.test.js` | PASS 8/8, `maintenance-2026-10-17-focused-final.log` |
| `npm test` | PASS 734/734 (238 unit + 496 native), `maintenance-2026-10-17-full.log` |
| `node scripts/package-windows.mjs --build-label=maintenance-2026-10-17` and same with `--fixture` | PASS, `maintenance-2026-10-17-package-build.log` |
| `npm run test:packaged -- --build-label=maintenance-2026-10-17` | PASS 52/52, `maintenance-2026-10-17-packaged.log` |

Final typecheck/lint/build pass. The final build includes the package guard's Windows
ASAR path normalization; this test-only correction follows the full source run.
The fresh package gate proves all 65 modules and 12 assets match, actual Electron
44.9.0 / Chromium 152.0.7977.167 / Node 24.22.0, advisory dependency absence, working
ASAR DOCX/Markdown/PDF conversion/export, fuses/notices, production startup/cookies,
private five-backend cleanup, download origin marking and advancing audible media.
Source PDF 22/22, viewer 26/26, beforeunload 5/5 and media 13/13 pass; startup has
zero captured cache errors and the idle source browser binds zero sockets.

The internal Electron `BeforeUnloadFired` emitter was inspected in both pinned
tags; its `-before-unload-fired` body is unchanged. Copies used for review are ignored
evidence, with the TypeScript copy suffixed `.txt` so it is not linted as app source.
Native beforeunload, PDF rendering/Save/Print/export, permissions/cookies, private
storage, first-request blocking and media must pass on the actual new runtime.
No claim of compatibility rests on source inspection alone.

The packaged verifier also asserts the executed companion's Electron version
matches the exact manifest pin, and retains Electron/Chromium/Node versions in
its results. This is additional verification coverage for the runtime milestone,
not a claim that an incorrectly versioned production artifact was discovered.

Source/test changes use the three accompanying idempotent Python patch scripts;
all replay without changes. Package manifests/lockfile are generated by npm.
Initial local assertion/lint issues were test/fixture preparation errors and were
corrected; no extra production bug is inferred from them.

## Candidate, limits and next slice

The previous owner-accepted `doc-toolbar-2026-10-15` production remains preserved.
New automatically verified candidate:
`release\maintenance-2026-10-17\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
Keep its entire folder; `maintenance-2026-10-17-fixture` is test-only.
SHA-256: `BC0048AC908AD9223C63CD8E57AB2B887F73660494083FCCD4B5DA86355AFE84`.
No owner/manual acceptance is inferred for this new candidate. New-runtime
performance benchmarks were NOT RUN; October 17 audit measurements retain their
Electron 44.7.2 scope. Original-site Save As, printer/mail, physical sleep/wake,
DRM and remaining RC manual gates remain distinct from automated fixtures.
No owner profile, clipboard, real printer/mail app, active browser or OS network/
trust/default-browser configuration is touched. Fixtures use disposable TEMP
profiles/files and loopback. Core browsing still needs no paid key/account/backend.

BUG-085 clean-link semantics is the next compatibility repair. BUG-087 requires
browser-validated initiating-frame attribution; do not substitute an untrusted
referrer or broadly admit foreign blobs. Then continue the remaining original-owner
Save As/startup/manual release ledger before new office formats or broad UI features.
