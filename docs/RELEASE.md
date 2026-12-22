# Phase 4a — unsigned Windows package

This is a local Windows 11 x64 development preview without Windows Authenticode
signing or a daily-driver recommendation. The optional signed home-share updater
and authenticated first-install bootstrap are described in [UPDATES.md](UPDATES.md)
and [INSTALL-BOOTSTRAP.md](INSTALL-BOOTSTRAP.md). Owner/device acceptance remains separate from tests.

**October 28 — 0.1.7 signed update published and verified:**
`rc-0-1-7-2026-10-28`, implementation `befc973`, includes BUG-122 document-save
history. Source 912/912, repeated native/package 20/20 groups, package 91/91 and
E2E 6/6, live canary 5 PASS; clean install/typecheck/lint/build/audit 0. Signed
manifest and all 78 files match through local/UNC share; final installed 0.1.7
EXE/ASAR match. No agent install/restart; hands-on acceptance remains separate.
[Current release ledger](RC-0-1-7-2026-10-28.md).

**Historical October 28 — 0.1.6 candidate ready for owner signing:**
`rc-0-1-6-2026-10-28`, commit `9cb231a`, delivers reopen, local history completion,
bookmark folders/export and download Pause/Resume/history. Source 905/905,
native/package 20/20 groups first run, package 84/84, E2E 6/6 and canary 5 PASS;
clean install/typecheck/lint/build/audit 0. Clipboard NOT RUN. Existing installed
and shared 0.1.5 remain unchanged. No publication/install by the agent.
[Candidate hashes, limits and signing command](RC-0-1-6-2026-10-28.md).

**October 28 — 0.1.5 candidate (supersedes 0.1.4 for signing):**
`rc-0-1-5-2026-10-28`, carries BUG-120 (plain Chromium user agent). Source 879/879,
native/package 20/20 groups on the unchanged rerun (first run hit BUG-113), packaged 78/78,
E2E 6/6, canary 5 PASS. Ledger: [RC-0-1-5-2026-10-28.md](RC-0-1-5-2026-10-28.md).

**October 28 — 0.1.4 candidate (supersedes 0.1.3 for signing):**
`rc-0-1-4-2026-10-28`, adds Download image / Copy image. Source 875/875, native/package
20/20 groups, packaged 78/78, E2E 6/6, canary 5 PASS. Ledger:
[RC-0-1-4-2026-10-28.md](RC-0-1-4-2026-10-28.md).

**October 27, evening — 0.1.3 candidate (supersedes 0.1.2 for signing):**
`rc-0-1-3-2026-10-27`, adds BUG-116 fresh update state after a restart. Source 870/870,
native/package 20/20 groups, packaged 75/75, E2E 6/6, canary 5 PASS. Ledger:
[RC-0-1-3-2026-10-27.md](RC-0-1-3-2026-10-27.md).

**October 27, later — 0.1.2 candidate (supersedes 0.1.1 for signing):**
`rc-0-1-2-2026-10-27`, adds BUG-114 Return after rollback. Source 868/868, native/package
20/20 groups, packaged 75/75, E2E 6/6, canary 5 PASS. Ledger:
[RC-0-1-2-2026-10-27.md](RC-0-1-2-2026-10-27.md).

**October 27 candidate (supersedes October 26 for signing):** `rc2-0-1-1-2026-10-27`,
app 0.1.1 / Electron 45.0.0, adds the BUG-112 startup-close fix. Source 867/867,
native/package 20/20 groups, packaged 75/75, E2E 6/6, YouTube canary 5 PASS. Hashes,
commands and NOT RUN items: [RC-0-1-1-2026-10-27.md](RC-0-1-1-2026-10-27.md).

**October 26 runtime migration (supersedes the wait below):** owner authorized
stable Electron **45.0.0**. Candidate **electron45-final-2026-10-26**, app **0.1.1**,
passes source **853/853**, native/package **20/20 groups**, packaged **75/75** and
TEMP update/rollback **6/6**, plus clean install/typecheck/lint/build and audit.
BUG-110/111 are verified closed. OS clipboard and candidate-specific owner checks
remain NOT RUN. One fixture startup timeout is retained with its successful
unchanged controls/repeat. See the
[migration ledger](ELECTRON45-2026-10-26.md) for final results and candidate paths.
The installed/published 0.1.0 remains the earlier 44.9.3 build until signed delivery.

**October 26 catch-up:** installed 0.1.0 still lacks completion; the preview contains
it (read-only ASAR checks). Electron 45 still has only 45.0.0, so the agreed wait
continues. No new release/install. **Second PC: owner PASS October 26** for share
access and installed About → Check now: 0.1.0 current, share offers 0.1.0, automatic
checks On. Its installation/browsing already passed. A real higher-version
update/restart/rollback remains pending.
[Current source/open-bug evidence and release order](VERIFY-OPEN-BUGS-2026-10-26.md).

**October 25 open-bug disposition:** the owner accepts BUG-021's documented denied
fullscreen pending-promise limitation for personal use; its technical tracker entry
remains upstream Blocked. BUG-065 remains Investigating, with verified fixture
close-source diagnostics. BUG-108 waits for the next higher signed release, and the
owner reaffirmed the Electron 45 first-point-release wait (only 45.0.0 currently
listed). [Current evidence](VERIFY-OPEN-BUGS-2026-10-25.md). No new release or install.

## Local polish preview — bookmark completion, October 25

`release\autocomplete-2026-10-25\VOID HORIZON-win32-x64\VOID HORIZON.exe`
contains `a58c0dd`: local bookmark inline address completion and BUG-106's lint
scope fix. App 0.1.0 / Electron 44.9.3; no publication, installation or key change.
Close older running copies before trying this preview. The published/installed
replacement-key release below remains unchanged.

Typecheck/lint/build PASS; completion **9/9**, matching units **5/5**, package
**75/75**, all **77 app modules + 13 assets** current. Full source exited 1 at the
last installer suite (**BUG-107**, `Get-FileHash` hidden by an inherited PowerShell 7
module path). BUG-107 is now fixed: installer suite **19/19**. After BUG-109 (test-only
looped-audio check), full `npm test` with the real clipboard suite is **exit 0, 864/864
PASS**. The preview package above predates those fixes, which touch only the bootstrap
installer and a test, not the app. **BUG-108:** shortcuts open the
installed 0.1.0, which has no completion. **Owner PASS October 25:** preview launched
by full path, `y` completed to `youtube.com` on the real profile. This accepts that
completion check; the broader final-candidate manual matrix remains NOT RUN.
BUG-065 is closed by owner acceptance (October 26, cause unproven); BUG-021's limitation is
owner-accepted for personal use. Signed real higher-version update/restart/rollback
remains pending.

[Controls, exact commands, SHA-256 and evidence](VERIFY-AUTOCOMPLETE-2026-10-25.md).

## Current automated candidate — replacement key, October 24

The owner replaced the release signing key locally. Use
`release\rekey-2026-10-24\VOID HORIZON-win32-x64\VOID HORIZON.exe`, app **0.1.0**,
Electron **44.9.3**, public-key fingerprint
`a317a26214a085990b259234d4ff907916a782a50e0e7271988d7528f8892038`.
EXE SHA-256: `8ba04219a65767ce91c571095236d3cb2cbaec9c228378bb80752b3267a39d48`.

Matching `release\rekey-2026-10-24\install-bootstrap.zip` SHA-256:
`b6f9c1a7635f16587951bfc4113682b4951bd087418169b300d4a86404c9fb16`.
The trusted starter authenticated/extracted it into `bootstrap-inspected`. Both
ASARs and the bootstrap byte-match the new repository public key; installer,
verifier/parser/license bytes match source and portable Node matches its reviewed pin.
This inspection accesses no owner private key or passphrase.

**PASS:** typecheck/lint/build; units **277/277**; installer/key-replacement **15/15**;
fresh production/fixture package **74/74**, with all **75** app modules and **13**
curated assets current. Logs `test-results/rekey-1024-*`; artifact evidence
`rekey-1024-artifacts.json`. Full source **834/834** was run earlier October 24
before this asset-only key replacement; E2E **6/6** retains October 23 scope.
Neither broad gate was rerun for this public-key rebuild. Real OS clipboard and
second-device SMB acceptance remain NOT RUN; installed first-launch/check/restore
has the owner's confirmation below.

The share backing folder was empty when this 0.1.0 candidate was built. Its initial
publication used `--build-label=rekey-2026-10-24 --share="C:\VoidHorizonUpdates"`.
That step is complete below; later releases require a higher version. Never
overwrite an existing version or discard an old signed manifest to bypass key/
version checks. Older packages/bootstraps retain their previous key and bytes.
**Publication confirmed October 24:** the owner published 0.1.0 at
`2026-10-24T22:19:55.013Z`. Read-only verification of the signed manifest with the
replacement public key and all **78 files / 411,710,708 bytes** PASS; every file
matches the tested package. The signed manifest is readable over
`\\DESKTOP-HOME\VoidHorizonUpdates` from the build PC. Evidence:
`test-results/rekey-1024-published.json`. This proves a working matching signer,
without inspecting the passphrase/private key. Do not republish this version.

**Owner installation completed October 24** on the build PC with automatic checks
On and confirmed Desktop shortcut replacement. Read-only `findInstallation` confirms
0.1.0, `\\DESKTOP-HOME\VoidHorizonUpdates`, checks=true, current -> app-0.1.0 and no
previous version. Installed EXE and ASAR SHA-256 match the tested package; Desktop
and Start-menu shortcuts target current. No owner browser/profile opened by the
agent. **Owner PASS (October 24):** "Update works" and bookmarks/saved tabs are
present, in response to the installed About/Check now/restore steps. This accepts
the first-launch/update-check/bookmark-tab restore flow on this PC, not a new
version transfer/restart/rollback or other profile data. Another device and a real
version upgrade/restart/rollback remain pending.

## Earlier October 24 release-readiness continuation

The [current exit gates](RC-CHECKLIST.md) now separate personal stable acceptance
from public distribution. Remaining personal-device work: real U5 share/install/
signed update/restart/rollback; the agreed Electron 45 point-release migration;
hands-on acceptance on that exact candidate; disposition of BUG-065 (owner-accepted
October 26) and upstream BUG-021; final sign-off. Existing M1–M13 reports retain their original build scope.
Registry and official release listings still show 45.0.0 only on October 24;
the recorded point-release wait and Electron 44.9.3 pin remain.

BUG-103 resolves the development-only npm Undici dependency to patched 7.30.1;
the online audit reports zero advisories. This is the `@electron/get` dependency,
not an upgrade of Node/Electron's embedded HTTP implementation. It is absent from
the current package's dependency inventory. Clean install (retry after a transient
Windows EPERM), typecheck/lint/build, full source **834/834** (real clipboard NOT RUN),
existing package **74/74** and live audit PASS; logs `test-results/release-1024-*`.
The candidate's E2E 6/6 retains its October 23 scope and was not rerun for this development
dependency change. No package, live share, owner key,
profile or device was replaced by this lockfile change. BUG-104 corrects the
superseded publish/launch instructions; current U5 uses the candidate below and
requires a new version if 0.1.0 is already on the share.

## Earlier automated candidate — BUG-101/102, October 23 (previous key)

`release\bug101-2026-10-23\VOID HORIZON-win32-x64\VOID HORIZON.exe`: app **0.1.0**,
Electron **44.9.3**, owner public key unchanged (fingerprint `8bdd7bdd…a6ea`). Adds
BUG-101 (installer verifier, restart helper launch and `--user-data-dir` keep paths
ending in a backslash intact) and BUG-102 (relative bootstrap destination), `98e41f7`.
Typecheck/lint/build PASS; complete source **834/834** (277 unit + 557 native; OS
clipboard NOT RUN); fresh production/fixture **74/74**, all **75** app modules + **13**
curated assets match, helper byte-match PASS; real-package update/rollback E2E **6/6**.
Executable SHA-256: `1CFFF6C59EE03B0ADFACBDF647B1409451F75D49E9E003A00A27E62D4D2ECE93`.
Bootstrap ZIP beside the app folder: `install-bootstrap.zip`, SHA-256 from this trusted
build-PC run `c21da1fe9d0e9bcc14b2168b0343d17c2e8b77ab7c9b1e7f8cb11b56b75ea0b5`;
authenticated/extracted for inspection into `bootstrap-inspected` (installer byte-matches
source). Nothing published or installed on an owner device. Logs `test-results/bug101-*`.

## Earlier automated candidate — ordered bug fixes, October 23

`release\bug-fixes-final-2026-10-23\VOID HORIZON-win32-x64\VOID HORIZON.exe`: app
**0.1.0**, Electron **44.9.3**, owner public key unchanged. BUG-098 independently
authenticated first-install bootstrap and BUG-099 actual copy/hash progress; BUG-100
fixes only the clipboard-safe verification fixture. Typecheck/lint/build PASS;
complete source **830/830** (277 unit + 553 native; OS clipboard NOT RUN), fresh
production/fixture **74/74**, all **75** app modules + **13** curated assets match;
authenticated-bootstrap real-package update/rollback E2E **6/6 PASS**.
Executable SHA-256: `9B9ED2012CB9D5AA48FC94A5A1ACDBB47CE45484A2F0EDE9790E2BFC244FA6BC`.
Bootstrap ZIP beside the app folder: `install-bootstrap.zip`, SHA-256 from this trusted
build-PC run `0eff1056e69e5204a9e042e79badd5f9e111dd3d58376c8efcd49c11d32ab3ca`.
Use an independently trusted starter/digest per the bootstrap guide. No owner device
install, live publish or manual acceptance implied. Keep whole folder; `-fixture`
is test-only. Older candidates remain unchanged. [Evidence/remaining bugs](VERIFY-BUG098-099.md).

## Earlier automated candidate — updater audit, October 23

`release\updater-audit-2026-10-23\VOID HORIZON-win32-x64\VOID HORIZON.exe`: app
**0.1.0**, Electron **44.9.3**, owner's existing public update key unchanged. Adds
startup-exception recovery (BUG-096) and bounded, verified update copies (BUG-097).
Typecheck/lint/build PASS; full source **821/821** with clipboard NOT RUN; fresh
production + fixture package gate **73/73**, all 74 compiled app modules and 13
curated assets byte-match, including the public key; restart helper byte-match PASS.
Real-package update/rollback E2E **6/6 PASS** with a throwaway key and isolated profile.
SHA-256: `5ADAE313E9B9BC9F9FA48E1F3B5C5FD8A374BC0894D1FA5FB5447C54F208936A`.
Keep the entire folder. `-fixture` is test-only. Nothing published or installed on
an owner device; older candidates, including `release-0-1-0`, retain their original
bytes and lack these fixes. [Audit and remaining trust limits](AUDIT-UPDATER-2026-10-23.md).

## Earlier automated candidate — pre-release maintenance, October 21

`release\prerelease-2026-10-21\VOID HORIZON-win32-x64\VOID HORIZON.exe`: Electron
**44.9.3** security release (Chromium 152.0.7977.167 with backported fixes, Node
24.22.0), tldts 7.4.19, and crashed-tab guidance (BUG-094). Typecheck/lint/build PASS;
source **785/785**, package **72/72**, all 68 app modules + 12 assets match; soak and
20 crash recoveries PASS. SHA-256:
`1931FA2A7D3D636CDF635EB6CD11C2B2AB501500A58A371CD78441761BC3185F`.
[Runtime review, benchmarks and soak](PRERELEASE-2026-10-21.md). Electron 45 is a
separate future migration. Keep whole folder; `-fixture` is test-only.

## Earlier automated candidate — reachable tab strip, October 19

`release\tab-strip-2026-10-19\VOID HORIZON-win32-x64\VOID HORIZON.exe`: tabs shrink
to fit, the selected tab stays in view, the wheel scrolls an overflowing strip and
middle-click closes a tab (BUG-093). Includes the bookmark and BUG-092 changes below.
Typecheck/lint/build PASS; source **783/783**, package **72/72**; all 68 app modules +
12 assets match. SHA-256:
`986183C343E1C626FB7C6EB45780B34C04E27C4D8E2B3FB4ED659022B4CC439E`.
Keep whole folder; `-fixture` is test-only; previous packages preserved.

## Earlier automated candidate — bookmarks open in a new tab, October 19

`release\bookmark-tabs-2026-10-19\VOID HORIZON-win32-x64\VOID HORIZON.exe`: Bookmarks
→ Open adds and activates a new tab (an untouched new tab is reused), leaving the
current page and its playback alone. Includes BUG-092 below. Typecheck/lint/build
PASS; source **782/782** (with the real-clipboard suite), package **72/72**; all 68
app modules + 12 assets match. SHA-256:
`A5ECDF95F18CC63BB19A354C237C177D3EDA25EB7CAF64A088B2454D0667A923`.
Keep whole folder; `-fixture` is test-only; previous packages preserved.

## Earlier automated candidate — page-owned editing shortcuts, October 19

`release\page-shortcuts-2026-10-19\VOID HORIZON-win32-x64\VOID HORIZON.exe` lets
websites receive Windows editing shortcuts before Chromium's native edit (BUG-092);
the app keeps only its context menus. Includes all selection, text editing, popup,
clean-link and runtime repairs below. Typecheck/lint/build PASS; source **766/766**,
package **72/72**; all 68 app modules + 12 assets match. SHA-256:
`A0012E72CB5435825E62D7371C6EED01CE7BB03C2B3C71209E6DF4F117DB0B2C`.
[Commands/evidence and manual limits](VERIFY-PAGE-SHORTCUTS-2026-10-19.md).
Keep whole folder; `-fixture` is test-only; previous packages preserved.

## Earlier automated candidate — selection polish, October 18

`release\selection-2026-10-18\VOID HORIZON-win32-x64\VOID HORIZON.exe` excludes
toolbar/button labels from new-tab selections (BUG-090), preserving welcome text
and input editing. Includes earlier text editing, popup, clean-link and runtime
repairs. Typecheck/lint/build PASS; source **765/765**, package **71/71**; all 68 app
modules + 12 assets match. SHA-256:
`95340FA06B6D96D9E29A08213C03E488E8AC40E0B59B8BCDDDB2D5FE3EF162AB`.
[Commands/evidence and manual limits](VERIFY-SELECTION-2026-10-18.md).
Keep whole folder; `-fixture` is test-only; previous packages preserved. The owner
reported copy/paste working with a LibreOffice Writer screenshot; that scoped
transfer pass does not establish acceptance of this new candidate. Original RC
gates and detailed native clipboard/menu acceptance remain; unsigned preview.

## Earlier automated candidate — text editing, October 18

`release\text-editing-2026-10-18\VOID HORIZON-win32-x64\VOID HORIZON.exe` includes
BUG-089's native editing menus/shortcuts, private clipboard disclosure and the
earlier popup, clean-link and maintenance repairs. Typecheck/lint/build PASS;
source **764/764**, fresh package **70/70**, all 68 modules and 12 assets match.
SHA-256: `FC4D4CC9A2BDAC91A86A3E883024900CEF40CF455E092F1EC62B8FD29A3EF8BE`.
[Exact commands, evidence and limits](VERIFY-TEXT-EDITING-2026-10-18.md).
Keep the whole folder; `-fixture` is test-only. Older packages retained. Automated
clipboard operations use safe seams; external-editor/OS clipboard formats and
physical menu/DPI acceptance remain manual, alongside the original RC gates.
No fresh owner acceptance, signing or installer is claimed.

## Earlier automated candidate — embedded blobs, October 18

`release\blob-popups-2026-10-18\VOID HORIZON-win32-x64\VOID HORIZON.exe` includes
BUG-087's native initiating-frame blob validation, plus the earlier maintenance
and clean-link repairs. Typecheck/lint/build PASS, source **750/750**, fresh package
**61/61**, all 66 modules and 12 assets match. SHA-256:
`216DDF3B632950D8E8AD2CC8543D7BB4A3CC8CC90C372E74DA91334C90ADC2CC`.
[Commands/evidence and manual boundaries](VERIFY-BLOB-POPUPS-2026-10-18.md).
Keep whole folder; `-fixture` test-only. Older packages preserved. Owner/manual
acceptance, signing/installer and original RC gates remain. BUG-083 retains its
upstream source-install residual with verified packaged mitigation. Text editing
followed in the newer candidate above; it is absent from this older candidate.

## Earlier automated candidate — clean links, October 18

`release\clean-links-2026-10-18\VOID HORIZON-win32-x64\VOID HORIZON.exe` includes
the maintenance milestone below plus BUG-085's conservative YouTube query cleaning.
Typecheck/lint/build PASS; full source **737/737**, fresh package **53/53**,
all 65 modules and 12 assets match. SHA-256:
`A5A511A281D7AD255E6388683FEF90FC556F10906392F280F2632E9848AA6995`.
[Exact verification and limits](VERIFY-CLEAN-LINKS-2026-10-18.md).
Whole folder required; `-fixture` test-only. Previous packages retained. No new
owner/manual acceptance, benchmarks, signing or installer is claimed. BUG-087 and
the original RC gates remain; BUG-083 retains its source-install upstream residual.

## Earlier automated candidate — maintenance finalized October 18

`release\maintenance-2026-10-17\VOID HORIZON-win32-x64\VOID HORIZON.exe`:
Electron 44.9.0 / Chromium 152.0.7977.167 / Node 24.22.0, markdown-it 15.0.3,
Mammoth library-only packaging with reviewed CLI/advisory dependency exclusion.
Clean install/typecheck/lint/build PASS; full source **734/734**, new package
**52/52**, all 65 modules and 12 assets match. Executable SHA-256:
`BC0048AC908AD9223C63CD8E57AB2B887F73660494083FCCD4B5DA86355AFE84`.
Keep the entire folder; the `-fixture` companion is test-only. Previous packages
are preserved. BUG-084/088 are verified closed; BUG-083 retains an upstream source-
install advisory with verified packaged mitigation. Source npm audit is not clean.
[Commands, provenance and evidence](MAINTENANCE-2026-10-17.md).
No fresh owner/manual acceptance, benchmarks, signing or installer is claimed.
BUG-085/087 and original-owner RC gates remain to do.

## Earlier owner-accepted candidate — October 17 audit

Latest owner-accepted package: `release\doc-toolbar-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
Implementation `0aeb7db`, acceptance `cfc3d6e`; source 730/730 and package 52/52
are its previously recorded gates. Executable SHA-256 freshly matches
`64BEA50B8267F1333B71A073D62DCE1FF07E95BCE8B3554D40C9059BFE40EBD6`.
Keep the whole folder; fixture companion is test-only. This audit does not rebuild
or replace it. [Fresh audit results and remaining gates](AUDIT-2026-10-17.md)
supersede older currentness claims below. BUG-083/084 dependency/runtime maintenance
and BUG-085 clean-link / BUG-087 embedded-origin popup semantics are open. It remains an unsigned preview.

## Earlier 2026-10-15 embedded PDF original-save build

Product commit `ad332a6` fixes BUG-076: original embedded PDF saves export the
component's received bytes through Downloads, avoiding expired-link/POST refetches.
Production: `release\pdf-original-save-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
SHA-256: `766BD973AD25A571C767D27E99FD3BC6372A745FBA046A69F08E914446A8E35D`.
Keep the whole folder. Earlier candidates are retained; `-fixture` is test-only.

Typecheck/lint/build PASS. Full source **729/729 PASS**, exit 0 (234 unit + 495
native), including PDF 22/22. Fresh package **52/52 PASS**, exit 0: all **65 app
modules + 12 assets** match, fuses/notices, first-request protection, ASAR conversion,
one-time embedded original PDF bytes/ZoneId, downloads/private storage/media and
production launch/startup/cookies pass. No dependency/lockfile change. See
[verification](VERIFY-PDF-ORIGINAL-2026-10-15.md) for exact commands and boundaries.

Owner viewing/printing PASS was recorded before this save milestone (`c8cdd3c`);
original-site Save, native picker appearance and the remaining RC manual gates
are NOT RUN. First component only, original-copy PDF exports up to 100 MiB;
annotation/edited saves retain upstream behavior. No daily-driver acceptance,
fresh dependency-currentness audit or clean install is claimed.

## Earlier 2026-10-15 PDF and queue catch-up build

`release\pdf-queue-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe` includes
BUG-063 cache bounds, BUG-070 unanswered Save As admission, the PDF popup/embedded
follow-up, page Print/Ctrl+P, and BUG-077/078/079 fixes (`3c1df56`). Keep its complete folder.
SHA-256: `3DAC822E08BE456DD4FA7C407C1FD9898CF5EB61CD177BDB1FC58B8BFBF31643`.

Production and test-companion packaging PASS.
`npm run test:packaged -- --build-label=pdf-queue-2026-10-15` **51/51 PASS**, exit 0: all **64 app modules +
12 assets** byte-match, fuses/notices/provenance, production instance/startup/cookies,
ASAR workers/viewer, downloads/NTFS marking, private storage and media. New PDF popup
paths are verified separately in the source suite (16/16); the package gate's existing
viewer checks cover Markdown/DOCX and cached inline PDF, not every popup route.
The `-fixture` companion is test-only. Existing candidates are retained unchanged.

Source typecheck/lint/build PASS; final `npm test` **713/713 PASS**, exit 0 (224 unit +
489 native), after a test-only popup-readiness/focus correction (BUG-080).
Evidence: `test-results/catchup-final-verified-full.log`, `catchup-packaged.log`.
Owner PDF viewing and printing are manual PASS as reported 2026-10-15, closing
BUG-072/073/075. Specific printer/private-mode and Save As presentation were not
specified. BUG-076 was open at this milestone; the later original-save build above fixes it.
No general daily-driver acceptance or dependency-currentness claim is made here.

## Earlier 2026-10-15 PDF audit build — unverified, retained

`release\pdf-audit-v2-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe`
contains the uncommitted PDF popup/embedded navigation, Download/Print/Ctrl+P and
viewer-transfer-bound changes, plus the independent uncommitted BUG-063 cache fix.
SHA-256: `30C891204BE57CEA6454C2F1EA9D912FC57E6E17CC10233F6789E30252F74F1E`.
The whole folder is required. Its `-fixture` companion is test-only.

Both builds PASS; static package checks PASS for all **64 modules + 12 assets**,
fuses, filter provenance and license notices. The launch gate is **BLOCKED** by
`spawn EPERM`; a direct older audit companion launch also hits Electron's directory
ACL check before startup. **No native/visual/print/package acceptance PASS.**
Final source typecheck/lint/build PASS, targeted 30/30 PASS; broad 223 PASS / one TLS
fixture blocked by OpenSSL spawn EPERM. Git staging/commits blocked by read-only `.git`.
This is a review build, not a promoted release candidate. The last previously verified
candidate remains **`share-2026-10-15`**, with historical results below. Earlier audit
packages and all owner candidates are retained unchanged. See [audit](AUDIT-2026-10-15.md)
and [HANDOFF](../HANDOFF.md) for remaining BUG-076 and native acceptance commands.

## Previous candidate history

2026-10-14 candidate:
`release\save-retry-final-2026-10-14\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
Product `66d7b34` adds retained Save failed/Save again recovery and fixes BUG-067's
open-dialog pruning; harness fixes `6994c7d`/`be16a41` cover loop-safe playback
evidence and bounded optional captures. Source **631/631** PASS, exit 0; then
test-only remaining media-loop corrections pass affected Save As **21/21** and
final fresh Windows package **50/50**. All **57 app modules + 12 assets** match.
Typecheck/lint/build PASS; audit 0 advisories/157 packages. No production module
changed after the full source gate. New production/fixture folders coexist with
all earlier packages. Keep the whole production folder; `...-fixture` is test-only.

Original owner Save again/real native picker acceptance and remaining manual gates
are NOT RUN. Retained bytes remain after exit; retry rows are not restored. BUG-063,
BUG-065/066 and new source-audit BUG-070 remain open/investigating. That candidate
runs Electron 44.7.0; on 2026-10-15 the source moved to **44.7.2** (full source
631/631 PASS). New candidate **`release\electron-4472-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe`**
(`347046a`: Electron 44.7.2 + BUG-071; `version` file 44.7.2; SHA-256
`41170BEE72C7EF5792C86DAC0447CAD9F26C72FEC612A00A034BA4D370E351C3`): full source 632/632,
packaged **50/50** PASS, exit 0; 57 app modules + 12 assets byte-match. The `...-fixture`
companion is test-only; all older packages are retained for rollback.

**Historical sharing candidate (2026-10-15):** `release\share-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe`,
built from `f1fa00c` (adds page sharing to the viewer candidate below). SHA-256
`59FE629690972A99BFE8BAAF59C5F319DF5DB74781C3B24520F77A3C8D5B6C44`. Full source `npm test`
**680/680** and packaged **51/51** PASS, exit 0; 63 app modules + 12 assets byte-match;
53 production packages inventoried. Manual NOT RUN additionally: real clipboard paste, mail
client, phone scan of the QR code.

**Previous candidate:** `release\viewer-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe`,
built from `5a155af` (document viewer parts 1–4, BUG-071/072, Electron 44.7.2; `version` 44.7.2).
SHA-256 `CD0C8B2075A6A7C5FDE59F35A2AE46F0D6BA852ADB1039553E25F423A5221B82`. Full source
`npm test` 669/669 and `npm run test:packaged -- --build-label=viewer-2026-10-15` **51/51** PASS,
exit 0: 62 app modules + 12 assets byte-match; the new packaged check opens Markdown, DOCX and an
inline PDF from ASAR. `DEPENDENCIES.json` lists 52 production packages with nested versions.
Manual NOT RUN: real printing, Windows "Open in app" with an Office/Notepad handler, the
built-in PDF viewer's own Print, and owner checks of BUG-071/072 on real sites.
[Upstream release](https://github.com/electron/electron/releases/tag/v44.7.2).

Historical 2026-10-13 candidate:
`release\download-folder-2026-10-12\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
Default download folder Change/Reset, schema-6 normal persistence, independent private
choices and in-flight destination preservation are included. Audit BUG-060/061 fixes
are retained; BUG-063 remains open for cache-reuse resource bounds. Source **626/626**,
packaged **49/49**, typecheck/lint/build PASS, exit 0. All **57 app modules + 12 assets**
match the current build. Both new labeled folders are built side by side; older outputs
are unchanged. Native folder picker answers are stubbed in automation; its presentation
and the remaining owner release checks stay pending. [Audit](AUDIT-2026-10-12.md).
The previous startup candidate and its evidence follow below.
Implementation commits: `3ddad57` (audit recovery), `7831693` (default folder).

2026-10-12 candidate: `release\startup-cache-2026-10-12\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
BUG-056's reproduced secondary startup cache collision is fixed: only a lock-losing,
windowless process exits immediately after forwarding. Source full **600/600 PASS**;
following test-only BUG-057 close repair, source startup **7/7**, native readiness
controls **2/2** and complete rebuilt package **38/38 PASS**. All 56 app modules/12
assets match the build; audio, downloads, private cleanup and persistent fixture
cookies/local storage pass. Typecheck/lint/build PASS, fresh audit 0 advisories/157
packages. Original owner reopen confirmation remains; no profile/cache/GPU changes.
[Startup method and evidence](STARTUP-CACHE.md). Older folders are preserved. The
owner's saved RC checklist edits were left untouched; README/HANDOFF retain later
21:47 evidence and this new candidate separately. Historical results below retain
their own build/verification scope.

Owner manual reports at 16:52–17:10 confirm icon appearances, Narrator, physical
sleep/wake with paused media, scaling and fullscreen exit controls. A VOID HORIZON
ZIP download with Ask on completed and is visible in Explorer. See the
[manual acceptance update](MANUAL-ACCEPTANCE-2026-10-11.md) for partial/remaining
steps and the clearer [normal-profile backup guide](PROFILE-BACKUP.md). Those results
are now reconciled into [`RC-CHECKLIST.md`](RC-CHECKLIST.md) section B.

21:47 profile follow-up: Saved tabs, bookmarks/history and Shield state return
after the guarded backup/reopen; M12 is owner PASS for this recorded state.
BUG-055's grouped interactive paste is closed. Manual tally is **11 PASS, 2
partial** (M2 prompt type; M5 Ask off/ZoneId/claude.ai). The console cache access
error is **BUG-056 Investigating**, with cause/functional impact unknown. No profile
or cache changes made. Fresh catch-up units 175/175, restore 9/9 and production
packaged startup/restart 7/7 PASS; preceding Claude full suite 590/590. Dormant tabs
do not establish cookie/login survival.

Release-verifier follow-up: **175/175 units and 31/31 package checks PASS**. All
**56 compiled app modules and 12 curated assets** now byte-match current build/source,
with missing/extra/stale files rejected. Fresh audit: 0 advisories/157 packages;
runtime/production/package-tool pins match registry latest. No browser/package/lock
change or new build needed; full production-source evidence remains 586/586.
[Audit and remaining gates](RELEASE-AUDIT-2026-10-11.md).

2026-10-11 native JSON-XHR continuation: typecheck/lint/build, source **586/586**,
focused player **12/12** and side-by-side Windows packages **31/31** PASS. Native
JSON player/next responses use the same bounded ad-array pruning and site/list
controls. Fifteen production modules byte-match source; actual ASAR JSON-XHR
requests are absent under protection and present under site Off. The owner confirmed
successful signed-in Strict playback at 15:54 and long normal/private playback at
16:29. BUG-053 is Verified/Closed for that report. New production path is
`release\youtube-xhr-2026-10-11\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
Older outputs remain unchanged; no owner playback was restarted.

Prior player-data continuation: source **582/582**, rebuilt Windows package
**31/31**, typecheck/lint/build PASS. The production ASAR includes the authored
early player preload and validated read-only/live policy path; the native companion
verifies actual ad-selection absence and Off/on. Fifteen production modules
byte-match compiled source. Previous package folders remain under
`release\before-player-2026-10-11-0.0.1` and `release\before-player-2026-10-11-fixture`.
BUG-054 is closed; BUG-053 still requires real signed-in/out sound/picture and
pre/mid-roll acceptance. No universal YouTube blocking claim.

2026-10-11 YouTube first slice: source **564/564**, rebuilt Windows package **30/30**,
typecheck/lint/build PASS. Adds hostname CSS in owned HTTP(S) frames; BUG-053's
in-player ads remain unresolved. The native companion verifies actual frame CSS,
restrictive style CSP, scoped exception, controls/isolation and server-observed blocks;
production `tabs.js` and `frame-cosmetics.js` byte-match compiled source. Previous
outputs remain under `release\before-youtube-2026-10-11-0.0.1` and
`release\before-youtube-2026-10-11-fixture`. See [YOUTUBE-ADS.md](YOUTUBE-ADS.md).

2026-10-11 latest follow-up: BUG-048/049/050/051 are Verified/Closed. History fix
`d6c19b2` and launcher test fix `bbb1c64` follow the earlier download/library fixes.
Typecheck/lint/build, full source **545/545** and rebuilt production/companion
**29/29** PASS. Previous packages are preserved in
`release\before-bug049-051-0.0.1` and `release\before-bug049-051-fixture` (older archives remain).
**Acceptance remains blocked** by incomplete manual gates. BUG-052 is closed as a
test-harness defect (focus rings measured while the suite window lost OS activation);
full source 550/550 PASS after the test-only fix. BUG-041 shares that mechanism and
is Fixed — awaiting verification. Picker answers are
stubbed in automated checks. See [`AUDIT-2026-10-11.md`](AUDIT-2026-10-11.md) and
[`RC-CHECKLIST.md`](RC-CHECKLIST.md) for evidence and remaining work.

## Build and launch

From PowerShell in `C:\Void Horizon`:

```powershell
npm ci
npm run typecheck
npm run lint
npm test
node scripts/package-windows.mjs --build-label=next-rc
node scripts/package-windows.mjs --fixture --build-label=next-rc
npm run test:packaged -- --build-label=next-rc
& ".\release\next-rc\VOID HORIZON-win32-x64\VOID HORIZON.exe"
```

The package runs without Node, npm or this repository installed on the destination
computer. Keep the entire `VOID HORIZON-win32-x64` folder together, including its
`resources`, DLLs, locales and license files. Launching normally uses
`%APPDATA%\VOID HORIZON`, the same normal profile as development launches. Tests
in the npm/native suites override it, including the now guarded launcher fixture
(BUG-051). Only one process owns a
profile at a time. There is no portable-profile mode, installer, default-browser
registration, signing or automatic binary updater in this slice.

Choose a fresh label if `next-rc` already exists. The builder refuses an existing
output and never overwrites an earlier build. Old generated outputs
are ignored by Git. Do not commit them, test profiles or download files.
Launch the labeled production executable above (default builds use `release\0.0.1`).
`release\fixture` and labeled/archived `*-fixture` folders are automated test
companions. Close the old
browser before starting a new build, since the profile lock otherwise forwards
the launch to that running process.

## What the builder includes

`scripts/package-windows.mjs` uses pinned `@electron/packager` 20.3.0,
`@electron/asar` 4.3.1 and `@electron/fuses` 2.1.3 (Node ≥22.12). Its fresh staging
directory includes only compiled app JS, the local UI HTML/CSS, the supplied icon,
the three filter lists and their provenance, and the locked runtime dependency
closure. Installed package versions must match the lockfile. Tests, source maps
for app code, patch tools, profiles, logs and development packages are excluded.

The npm `electron` installer and its dependencies are deliberately excluded even
though Ghostery's Electron peer makes npm mark them as production. `electron` is
the packaged runtime's builtin module; shipping another Electron binary/installer
inside the app would be unnecessary. Unmodified npm dependencies retain their
own files, including any upstream source maps and notices.

The application is archived in `resources/app.asar`; both filter and bookmark
workers execute from that archive. The executable embeds `void-horizon.ico` and
uses `asInvoker`. Windows fuse readback verifies disabled RunAsNode, NODE_OPTIONS,
Node inspect arguments and extra file-protocol privileges, plus ASAR-only app
loading and embedded archive-integrity validation. Chromium behavior, TLS and
remote-page sandbox preferences are not weakened. No production test bridge is added.

## Notices and provenance

Keep these with the complete folder:

- `LICENSE` and `LICENSES.chromium.html`: Electron and its runtime components.
- `resources/THIRD-PARTY-NOTICES.txt`: full installed license/notice texts for every
  shipped npm dependency, with its exact npm archive URL and preferred-source
  links at the published commit for each MPL dependency. This includes
  unmodified Ghostery/MPL-2.0, tldts and htmlparser2 and their runtime dependencies.
- `resources/DEPENDENCIES.json`: shipped names, versions, license identifiers,
  source URLs and lockfile integrity records.
- `resources/filter-notices/NOTICE.md` and `PROVENANCE.json`: EasyList author
  attribution, dual-license terms, source versions, upstream commits and hashes.
  Unmodified filter texts and headers are inside the ASAR.

Missing dependency license text fails the build. The app itself is GPL-3.0-or-later
since 2026-12-21; its text ships as `resources/VOID-HORIZON-LICENSE.txt`. Anyone given a
build must be able to get its matching source, so push the released commit. Review the
filter license choice and full redistribution obligations before public release.
Preferred-source metadata is checked in at `assets/licenses/MPL-SOURCES.json`.
Run `npm run licenses:refresh` explicitly after MPL dependency changes; this uses
the npm registry's exact-version `gitHead` and repository metadata. Review and
commit the result. Ordinary packaging reads that snapshot and refuses missing or
version-mismatched MPL source entries; it never silently substitutes compiled npm
archives for the preferred source code.

## Verification boundaries

Side-by-side builds accept the same bounded `--build-label` in the packager and
package verifier. This session uses `youtube-xhr-2026-10-11`, without moving older
production/fixture directories or touching the owner's profile/playback:

```powershell
npm run build
node scripts/package-windows.mjs --build-label=youtube-xhr-2026-10-11
node scripts/package-windows.mjs --fixture --build-label=youtube-xhr-2026-10-11
npm run test:packaged -- --build-label=youtube-xhr-2026-10-11
```

The folders are `release\youtube-xhr-2026-10-11` and
`release\youtube-xhr-2026-10-11-fixture`. Only the production folder is for normal
browsing. Use a fresh valid label for a repeat build; no output is overwritten.

```powershell
npm run package:fixture
npm run test:packaged
```

Run after building the production package. The fixture build also refuses existing
output (`release\fixture`); move that output aside before another fixture build.
The companion package changes only its entry point and adds compiled fixture files;
it uses the same runtime, ASAR, fuses and production modules. It is test evidence,
never the app to ship. The production archive check refuses test contents.

The plain Node runner launches the actual production executable for first-request
blocking, forwarding, dormant restore, crash recovery and saved cookie-off/on
checks. Server-observed requests are the evidence. Separately, the native fixture
checks bundled offline initialization, both workers, cosmetic hiding, page
isolation, started audio through mode/tab/worker changes, real NTFS downloads with
`ZoneId=3`, and private cookie blocking/cleanup. Download checks now include page
`blob:`/`data:` links, page-file Save As/cancellation with no misleading Retry,
and a cancelled HTTP transfer followed by an actual Retry button click and a
second server-observed request. Every compiled app module and curated UI/icon/filter/
license asset must byte-match current build/source, and the application-owned archive
inventory must match, so stale, missing and unexpected production app files fail the
gate. The plain Node helper is outside both ASARs; no production probe is added.
The bookmark picker and Save As answers are stubbed; all parsing/saving and downloads are real.
`test/packaged/private-storage.ts` positively stores cookies, local-storage values,
IndexedDB records, Cache Storage bytes and a service worker before comparing normal
and two private windows on the same origin. After each private window's contents
are destroyed, it calls the production disposal helper and checks cookies/handlers/
download rows. A sandboxed companion-only view then inspects the retired in-memory
session: all five backends must be empty without creating new databases or caches.
Normal and second-private data remain intact; started normal audio/document identity
and saved private downloads with `ZoneId=3` are retained. The helper exists only in
the companion ASAR; production never reuses retired sessions or exposes a probe IPC.

Tests use fresh `%TEMP%\void-horizon-instance-*` and
`%TEMP%\void-horizon-packaged-*` profiles/destinations, with only loopback sites.
The fixture checks the default app-data path without reading it, then overrides
it before app ready. Results are ignored under `test-results\packaged-*.json`.
Source regression tests remain separate: packaging does not stand in for their
broader HTTPS, permission, lifecycle or accessibility coverage.

Latest packaged privacy gate (2026-10-11): packaged checks PASS **26/26**,
development private checks PASS **12/12**, typecheck/lint/build and patch replay PASS.
The preceding full source suite passed **527/527**; production modules are unchanged,
so it was not repeated for the companion-only additions. Production product code is
from fix `6be07c2`; current candidate/test commit is recorded in `RC-CHECKLIST.md`.
Owner confirmed the ChatGPT generated download with Ask on (11:50, 2026-10-11),
closing BUG-046/047. Full M5 remains partial: overwrite/marking, Ask off and claude.ai
recheck are not established by that screenshot.
Dependencies and runtime did not change; the clean-install/audit evidence below
is historical, not a claim that those commands ran again for this rebuild.

Automated evidence (2026-10-11, Windows 11 Pro 10.0.26300, Node 24.19.0,
Electron 44.7.0 / Chromium 152.0.7977.130): clean install, typecheck/lint/build,
final full source suite **517/517**, packaged checks **19/19**, online audit **0
advisories**. A prior clean-install run demonstrated BUG-042; its fixed run passed
unit checks but later saw private HTTPS `ERR_NETWORK_CHANGED`. The final full run
passed that suite without relaxing TLS or hiding errors. Two launches of an earlier
rebuilt companion executable returned Node `spawn UNKNOWN`; direct diagnostics
produced no JavaScript output. A fresh output rebuilt and ran successfully; cause
was not attributed. Keep earlier ignored build/test artifacts for that evidence.

Manual executable/taskbar icon appearance, SmartScreen prompts, real Save As UI,
real services/DRM, actual suspend/resume, mixed-monitor DPI, physical permissions,
screen readers, other filesystem types and public distribution remain NOT RUN.
The original bounded request inspector has no persistent export; release work
does not add telemetry or remote diagnostics.

## Maintenance and rollback

- Before an Electron upgrade, check upstream stable releases and supported APIs,
  then pin versions and update the lockfile. Re-run typecheck/lint, clean-install
  `npm test` and these packaged checks. Specifically reverify BUG-004's internal
  beforeunload completion marker and the experimental cookie switch.
  Then run the live YouTube canary (`tools\canary\Invoke-YouTubeCanary.ps1`; the
  player-data hook uses an experimental Electron API) and record its row in
  [YOUTUBE-CANARY.md](YOUTUBE-CANARY.md).
- **BUG-159 live-MP3 gate (blocks the upgrade):** `npm run test:live-mp3` must PASS on the new runtime. It is
  part of `npm test` and the open-bug gates. To try a candidate Electron before bumping the pin:
  `npm run build; npm run test:live-mp3 -- --electron="C:\path\to\candidate\electron.exe"`. A FAIL means
  that runtime carries the upstream Chromium 161 live-MP3 start delay
  ([electron/electron#56431](https://github.com/electron/electron/issues/56431)): live radio would wait about a
  minute, so keep the current runtime.
- Run an online `npm audit` and review advisories; a zero-advisory result is not a
  security certification. Audit again for every release candidate. Review the
  packager/ASAR/fuse tools too; they are development dependencies.
- Refresh bundled filters through `tools/update_baseline.py`, retaining unmodified
  licensed texts and updated provenance. Run blocking/cosmetic/update/rollback
  tests, including the offline YouTube coverage check, then the live YouTube canary.
  App startup stays offline; scheduled filter checks require opt-in.
- Runtime/application replacement is manual: close all VOID HORIZON processes,
  retain the previous complete folder, and use the tested new folder. Do not replace
  a running executable or its archive. There is no background binary updater.
- Before a version/schema change, explicitly back up the closed normal profile to
  a location the owner chooses. Never copy private sessions. Switching back to the
  prior app folder must respect schema compatibility; newer files are readonly in
  older builds. Do not delete profiles or silently restore grants/history. Restoring
  a profile backup can restore old site Allows and removed history, so it is a
  separate, explicit owner action. Filter rollback remains the Shield panel's
  tested **Use previous lists** path.

Upstream APIs reviewed for this slice: [Electron Packager options](https://electron.github.io/packager/main/interfaces/Options.html),
[Electron ASAR integrity](https://www.electronjs.org/docs/latest/tutorial/asar-integrity),
[Electron fuses](https://www.electronjs.org/docs/latest/tutorial/fuses).

The reproducible candidate checklist is [`RC-CHECKLIST.md`](RC-CHECKLIST.md): automated
gates with the current candidate's results, the owner's manual checks M1–M13
(PASS/partial/NOT RUN recorded individually) and the licensing decisions needed before any public
distribution. Signing/installer/auto-update need a separate scope decision.
