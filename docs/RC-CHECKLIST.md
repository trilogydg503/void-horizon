# Release-candidate checklist — VOID HORIZON

A candidate is a specific commit plus the unsigned package built from it. It is
accepted for the owner's own daily testing only after every automated gate passes
and the owner has recorded each manual check below as PASS, FAIL or NOT RUN.
NOT RUN is never PASS. This is the owner's personal browser for their own devices.
Authenticated installation and opt-in signed updates are implemented and tested;
real home-share/device acceptance (U5) remains. Windows Authenticode signing is
separate. No public distribution or profile sync is implied (see `docs/RELEASE.md`).

## Current release pointer — December 2, 2026

Published/installed **0.1.27** (Electron 45.6.0, Chromium 156.0.8078.114, Node.js 24.23.0; BUG-144 build tooling;
app features as 0.1.26): see the [candidate ledger](RC-0-1-27-2026-12-02.md). All required automated gates PASS on the
first run; full and production `npm audit` 0. Share and this PC's install verified (79/79); owner reports the PCs on
45.6.0. 0.1.26 is the rollback version. Merged to `main` (fast-forward to `a936b70`). USB install kit rebuilt on `D:` for 0.1.27 (0.1.25
kit renamed aside); read-only check PASS; Sandbox install NOT RUN.

## Release pointer — November 29, 2026

Published **0.1.26** (Electron 45.5.0; address bar Paste and go, Downloads Open): see the
[candidate ledger](RC-0-1-26-2026-11-29.md). Published by the owner right after the gate; no agent share/install check
and no USB kit were made for it.

## Release pointer — November 28, 2026

Published/installed **0.1.25** (Electron 45.5.0 unchanged; BUG-141 pop-up rules, BUG-142 procedural hiding, BUG-143
filter scripts and the bundled uBlock filters list): see the [candidate ledger](RC-0-1-25-2026-11-28.md). All required
automated gates PASS (the Strict canary step rerun after a gate-runner quoting error, see the ledger); full and
production `npm audit` 0. Share and this PC's install verified (79/79); owner reports both PCs on 0.1.25. 0.1.24 is the
rollback version. Merged to `main`. USB install kit rebuilt on `D:` for 0.1.25 (0.1.24 kit renamed aside); read-only
check PASS; Sandbox install NOT RUN.

## Release pointer — November 24, 2026 (later)

Published/installed **0.1.24** (Electron 45.5.0, runtime only; Chromium 156.0.8078.109): see the
[candidate ledger](RC-0-1-24-2026-11-24.md). All required automated gates PASS on the first run; full and production
`npm audit` 0. Share and this PC's install verified (78/78); owner reports all PCs read 45.5.0. 0.1.23 is the rollback
version. Merged to `main`. USB install kit rebuilt on `F:` for 0.1.24 (0.1.22 kit renamed aside); read-only check
PASS; Sandbox install NOT RUN.

## Release pointer — November 24, 2026

Published/installed **0.1.23** (Electron 45.4.1; Web Serial port chooser, BUG-139): see the
[candidate ledger](RC-0-1-23-2026-11-24.md). All required automated gates PASS on the first run; full and production
`npm audit` 0. Share and this PC's install verified (78/78); other PC not yet reported. 0.1.22 is the rollback
version. The USB kit on the stick is still 0.1.22.

## Release pointer — November 23, 2026

Published/installed **0.1.22** (Electron 45.4.1; bundled filter lists refreshed to `202611232117`): see the
[candidate ledger](RC-0-1-22-2026-11-23.md). All required automated gates PASS on the first run; full and production
`npm audit` 0. Share and this PC's install verified; other PC not yet reported. 0.1.21 is the rollback version. USB
install kit rebuilt on `F:` (0.1.21 kit renamed aside) and installed cleanly in Windows Sandbox.

## Release pointer — November 19, 2026

Published/installed **0.1.21** (Electron 45.4.1, runtime only, upstream security backports): see the
[candidate ledger](RC-0-1-21-2026-11-19.md). All required automated gates PASS on the first run; full and production
`npm audit` 0. Share and this PC's install verified; the other PC updated (owner-reported). 0.1.20 is the rollback version. USB install
kit rebuilt from it on `E:` (0.1.20 kit renamed aside).

## Release pointer — November 17, 2026

Published/installed **0.1.20** (Electron 45.3.4, runtime only): see the [candidate ledger](RC-0-1-20-2026-11-17.md).
All required automated gates PASS on the first run. Full `npm audit` reports 9 high, dev-only findings from one upstream
`picomatch` advisory (no fix yet); production audit 0; owner accepted it for this candidate. Share and this PC's install
verified; the other PC updated (owner-reported). 0.1.19 is the rollback version. USB install kit rebuilt from it on `E:` (0.1.19 kit renamed aside).

## Release pointer — November 16, 2026

Published/installed **0.1.19** (bigger VOID HORIZON label with a glow; Electron 45.3.3 unchanged): see the
[candidate ledger](RC-0-1-19-2026-11-16.md). All required automated gates PASS on the first run; share and this PC's install
verified; the other PC updated (owner-reported). 0.1.18 is the rollback version. USB install kit rebuilt from it on `E:`.
Published/installed before it: **0.1.18** (Appearance, link menu, Electron 45.3.3; [ledger](RC-0-1-18-2026-11-16.md)),
which this pointer did not record at the time.

## Previous release pointer — November 13, 2026

Published/installed **0.1.17** (Electron 45.3.2 runtime only): see the [candidate ledger](RC-0-1-17-2026-11-13.md). All
required automated gates PASS on the first run; share and this PC's install verified; other PC not yet reported. 0.1.16 is
the rollback version. USB install kit rebuilt from it on `E:`.

## Previous release pointer — November 10, 2026 (evening)

Published/installed 0.1.16 (Electron 45.3.0 runtime only): see the [candidate ledger](RC-0-1-16-2026-11-10.md). All
required automated gates PASS on the first run; share and this PC's install verified, the other PC updated
(owner-reported). 0.1.15 is the rollback version.

## Previous release pointer — November 10, 2026

Published/installed 0.1.15 (Electron 45.2.3 runtime, About Electron mark): see the
[candidate ledger](RC-0-1-15-2026-11-10.md). All required automated gates PASS on the first run; share and this PC's install
verified, the other PC updated (owner-reported). 0.1.14 is the rollback version.

## Previous release pointer — November 7, 2026

Published/installed 0.1.14 (BUG-129 Google sign-in, BUG-136 router HTTP offer), Electron 45.2.2: see the
[candidate ledger](RC-0-1-14-2026-11-07.md) for artifacts, gates, share and install evidence. M15 (Google sign-in) owner PASS
on the other PC; M14 (router) is pending on this package.

## Previous release pointer — November 4, 2026

Published/installed 0.1.13 (now the rollback version), Electron 45.2.2: use the
[candidate ledger](RC-0-1-13-2026-11-04.md) for its exact artifacts, automated gates,
delivery evidence and remaining manual checks. The [independent review](REVIEW-2026-11-04-WINDOW-YOUTUBE.md)
keeps BUG-128 open and records BUG-134 in the standalone window probe.
Historical manual acceptance below does not establish acceptance of this release.

## Historical candidate — October 28, 2026

**0.1.7 `rc-0-1-7-2026-10-28`, implementation `befc973`**: includes BUG-122.
Clean install/typecheck/lint/build/audit 0; source **912/912**, repeated native/
package **20/20 groups** on the first run, package **91/91**, E2E **6/6** PASS.
Live canary **5 PASS / 0 FAIL / 0 INCONCLUSIVE**. Signed share publication verified:
all 78 files match via local/UNC paths. Seven additional companion-ASAR checks cover
document save history. [0.1.7 ledger and exact hashes](RC-0-1-7-2026-10-28.md).

Baseline was installed/shared 0.1.6. Final read-only observation: installed
`current` → app-0.1.7, EXE/ASAR match the candidate; share offers signed 0.1.7.
No agent install/restart. Candidate-specific real clipboard, hands-on M1–M13,
native export dialog, other-browser HTML import and actual-device update/rollback
flow verification remain NOT RUN. Folder schema 2 is preserved but cannot be shown
by 0.1.5. Historical evidence below retains its original build scope.

## Historical baseline — October 26, 2026

The published/installed production package is **rekey-2026-10-24**, version 0.1.0,
Electron 44.9.3, with the owner's replacement public key. Typecheck/lint/build,
units 277/277, installer/key-replacement 15/15, fresh package 74/74 and authenticated
bootstrap inspection PASS. Source 834/834 (real clipboard NOT RUN) was run earlier
October 24 before this asset-only key replacement; E2E 6/6 retains October 23 scope.
Neither broad result is a new run against this candidate. Exact hashes and
bootstrap trust instructions: [RELEASE.md](RELEASE.md), [INSTALL-BOOTSTRAP.md](INSTALL-BOOTSTRAP.md).
The replacement-key packages and bootstrap are new artifacts; previous packages
and manual reports retain their original key/build scope. The owner published 0.1.0:
signature, all 78 files and build-PC UNC read access verify. Owner installation on
this PC is complete with automatic checks On and installed Desktop/Start shortcuts;
owner confirms the installed update check works and bookmarks/saved tabs are present.
Second-device installation/browsing has owner PASS (October 25, USB kit).
Its share access and installed About/Check now have **owner PASS October 26**:
0.1.0 up to date, share offers 0.1.0, checks On. A real version upgrade/restart/
rollback remains pending. A later uninstalled bookmark-completion preview exists;
it does not update the installed 0.1.0.

**Current release work:** the owner authorized Electron **45.0.0** on October 26,
superseding the first-point-release wait. Candidate **electron45-final-2026-10-26**,
app **0.1.1**, passes clean install/typecheck/lint/build, source **853/853**,
native/package **20/20 groups**, package **75/75**, and TEMP update/rollback E2E
**6/6**. BUG-110/111 are closed; BUG-065 remains closed by owner acceptance.
OS clipboard, actual-device higher-version update/rollback and final-candidate
owner matrix remain NOT RUN. No publication/install. One native fixture startup
timeout is retained separately from its successful unchanged repeat.
[Runtime review and fresh evidence](ELECTRON45-2026-10-26.md)
supersede the earlier runtime-wait step in the
[morning evidence](VERIFY-OPEN-BUGS-2026-10-26.md).

**October 28 — 0.1.5 candidate:** **rc-0-1-5-2026-10-28** (BUG-120 plain Chromium user agent)
supersedes rc-0-1-4 for signing. Source **879/879**, native/package **20/20 groups** (unchanged
rerun after a BUG-113 first-run failure), package **78/78**, E2E **6/6**, canary **5 PASS**.
[0.1.5 ledger](RC-0-1-5-2026-10-28.md).

**October 28 — 0.1.4 candidate:** **rc-0-1-4-2026-10-28** (Download image / Copy image)
supersedes rc-0-1-3 for signing. Source **875/875**, native/package **20/20 groups**, package
**78/78**, E2E **6/6**, canary **5 PASS**. [0.1.4 ledger](RC-0-1-4-2026-10-28.md).

**October 27, evening — 0.1.3 candidate:** **rc-0-1-3-2026-10-27** (BUG-116) supersedes
rc-0-1-2 for signing. Source **870/870**, native/package **20/20 groups**, package **75/75**,
E2E **6/6**, canary **5 PASS**. [0.1.3 ledger](RC-0-1-3-2026-10-27.md).

**October 27, later — 0.1.2 candidate:** **rc-0-1-2-2026-10-27** (BUG-114 Return) supersedes
rc2-0-1-1 for signing. Source **868/868**, native/package **20/20 groups**, package **75/75**,
E2E **6/6**, canary **5 PASS**. [0.1.2 ledger](RC-0-1-2-2026-10-27.md).

**October 27 replacement candidate:** **rc2-0-1-1-2026-10-27** (app code `16b22f1`, BUG-112
startup-close fix) supersedes electron45-final-2026-10-26 for signing. Clean install,
audit 0, source **867/867**, native/package **20/20 groups**, package **75/75**, TEMP
E2E **6/6**, YouTube canary **5 PASS**. OS clipboard on the candidate, signed delivery
and the owner matrix remain NOT RUN. [Candidate ledger](RC-0-1-1-2026-10-27.md).

| Remaining step for the owner's devices | Required evidence | State |
| --- | --- | --- |
| Finish U5 on the actual home share and a second device | Authenticate the bootstrap with an independently obtained digest; install; verify saved state; receive a newer signed version; explicitly restart; roll back with the same profile | Owner published/installed 0.1.0 on this PC October 24, checks On, Desktop shortcut replaced; signature/files/metadata/shortcuts verified. Owner PASS: installed update check and bookmarks/saved tabs. **Second-device installation/browsing: owner PASS October 25** via USB kit (BUG-105). **Share access and installed Check now: owner PASS October 26**, 0.1.0 current, share offers 0.1.0, automatic checks On. **October 27: owner published rc2-0-1-1-2026-10-27; the installed copy updated 0.1.0 → 0.1.1 and restarted via the helper (owner PASS: About shows 0.1.1 · Electron 45.0.0, 0.1.0 kept; installed exe/asar match the candidate; bookmark completion works, BUG-108 closed).** **October 27, later: owner published rc-0-1-2-2026-10-27; the installed copy updated 0.1.0 → 0.1.2 (owner PASS: About shows 0.1.2 · Electron 45.0.0; installed exe/asar match the candidate). About offered Use previous version (0.1.1) although the helper removed app-0.1.1 a second later: BUG-116.** **October 27, evening: owner published rc-0-1-3-2026-10-27; 0.1.2 → 0.1.3 (owner PASS: About at once showed the update line and Use previous version (0.1.2), BUG-116 verified; exe/asar match). Device rollback 0.1.3 → 0.1.2 PASS; back to 0.1.3 via Check now in un-reopened 0.1.2. Second attempt with the reopen: 0.1.2 showed Return to 0.1.3, confirmed, and the helper restarted into 0.1.3 (BUG-114 owner PASS, closed).** Second-device update remains NOT RUN |
| Electron 45 migration | Owner authorized stable 45.0.0; review breaking changes, clean install, source/package/E2E gates including beforeunload, cookies, PDF and media | Automated PASS on app 0.1.1 / Electron 45.0.0: clean install/typecheck/lint/build, source 853/853, native/package 20/20 groups, package 75/75, TEMP E2E 6/6. Actual 44.9.3 → 45.0.0 owner-device upgrade remains U5 ([ledger](ELECTRON45-2026-10-26.md)) |
| Candidate-specific hands-on acceptance | M1–M13 on that candidate, plus real clipboard/external editor, many-tab close/scroll and bookmark opening during playback; record exact build and results | NOT RUN on the final candidate; earlier reports below retain their scope |
| Remaining low-severity limitations | BUG-065: capture bounded trace if it recurs and resolve or explicitly accept; BUG-021: retain denied fullscreen policy and recheck the pending-promise limitation on runtime upgrades | BUG-065 **closed by owner acceptance October 26** (cause unproven; lifecycle gate and close-source tracing retained). BUG-021 remains upstream Blocked, **owner-accepted October 25 for personal use**, so its release disposition is complete |
| YouTube ad canary | Layer 1 (`npm run test:unit`) PASS on bundled and current downloaded lists; Layer 2 `tools\canary\Invoke-YouTubeCanary.ps1` on the candidate with the owner-approved list, row recorded in [YOUTUBE-CANARY.md](YOUTUBE-CANARY.md); FAIL handled per that page | See the run log in [YOUTUBE-CANARY.md](YOUTUBE-CANARY.md); INCONCLUSIVE is not PASS |
| Personal stable sign-off | Record exact version, commit, package/bootstrap hashes, automated results and owner acceptance; keep rollback available | Pending the steps above |

The current scope is the owner's personal browser. Public distribution introduces
the separate application/filter licensing and source-availability decisions in C.
Windows Authenticode is not supplied by the Ed25519 update key. Neither a paid
certificate nor public distribution is silently made a prerequisite for personal use.

M1–M13 below are historical evidence and reusable procedures, not fresh passes.
Do not publish an old candidate just because an earlier example names it. Check
the live destination version first: if 0.1.0 is already published, build and gate
a newer version rather than replacing its bytes. See [UPDATES.md](UPDATES.md).

## October 23 — repeatable remaining-bug gates

The owner approved automated remaining-bug acceptance and substitute fixtures for
the forgotten popup and attachment sites. Run
`npm run test:open-bugs -- --build-label=prerelease-2026-10-21 --repeat=10`.
It includes actual Windows Save As/overwrite Yes and No/Cancel, Ask-off generated
attachment/ZoneId, cache/reopen, idle listeners, popup labeling, focus controls,
permission refusal, lifecycle repeats and package checks. Details, evidence and
limits: [`OPEN-BUG-GATES.md`](OPEN-BUG-GATES.md).

These are automated fixture results. They do not mark the historical manual
M1–M13 table as newly passed on this candidate. Normal-profile state, first-launch
prompt appearance, real sign-ins, physical DPI/Narrator and sleep/wake remain
separate observations. BUG-083 is now closed: the advisory was withdrawn upstream
October 22 and the approved October 23 live audit is clean. That gate used Electron
44.9.3; the October 26 owner-authorized 45.0.0 migration is recorded above.

## Earlier automated candidate — pre-release maintenance, October 21

Use **prerelease-2026-10-21**: Electron 44.9.3 security release, tldts 7.4.19,
crashed-tab guidance (BUG-094) and all October 19 changes below. Typecheck/lint/build
PASS; source **785/785** (real clipboard 12/12), package **72/72**; soak and 20 crash
recoveries PASS ([evidence](PRERELEASE-2026-10-21.md)). Every manual check M1–M13 below
is **NOT RUN** on this exact build; earlier owner passes keep their own build scope.

## Earlier automated candidate — reachable tab strip, October 19

Use **tab-strip-2026-10-19**: every tab stays closable with many open (BUG-093),
plus the bookmark, BUG-092 and earlier changes. Typecheck/lint/build PASS; source
**783/783**, package **72/72**, all 68 app modules + 12 assets match. Owner check:
open 20+ tabs, close the far-right one with its ×, middle-click another, scroll the
row with the wheel (**NOT RUN**).

## Earlier automated candidate — bookmarks open in a new tab, October 19

Use **bookmark-tabs-2026-10-19**: Bookmarks → Open adds a new tab (reusing an
untouched new tab), plus BUG-092 and everything below. Typecheck/lint/build PASS;
source **782/782**, package **72/72**, all 68 app modules + 12 assets match. Owner
check: open a bookmark while music plays in the current tab — a new tab appears and
the music keeps playing (**NOT RUN**).

## Earlier automated candidate — page-owned editing shortcuts, October 19

Use **page-shortcuts-2026-10-19**: websites now receive editing shortcuts first
(BUG-092), plus every repair in the selection candidate below. Typecheck/lint/build
PASS; source **766/766**, package **72/72**, all 68 app modules + 12 assets match.
[Commands/hash and scope](VERIFY-PAGE-SHORTCUTS-2026-10-19.md). Native Ctrl+C/X/V,
Ctrl+Shift+V and Insert/Delete defaults now have an automated real-clipboard PASS
on the source build ([clipboard suite](VERIFY-CLIPBOARD-2026-10-19.md), full source
780/780). Human external-editor acceptance on this package remains **NOT RUN**.
Nine older unresolved entries and original manual gates remain.

## Earlier automated candidate — selection polish, October 18

Use **selection-2026-10-18**, including BUG-090's control-free new-tab selection,
native text editing and the earlier repairs. Typecheck/lint/build PASS; source
**765/765**, package **71/71**, all 68 app modules + 12 assets match.
[Commands/hash and scope](VERIFY-SELECTION-2026-10-18.md). Nine older unresolved
entries and original manual gates remain. The owner clipboard transfer PASS below
retains its reported scope; physical selection/clipboard formats on this new build
are **NOT RUN**, with no candidate-wide owner acceptance inferred.

## Earlier automated candidate — text editing, October 18

Use **text-editing-2026-10-18**, including native text editing menus/shortcuts,
private clipboard disclosure and the prior popup, clean-link and runtime repairs.
Typecheck/lint/build PASS; source **764/764**, fresh package **70/70**, all 68 modules
and 12 assets match. [Commands/hash and evidence](VERIFY-TEXT-EDITING-2026-10-18.md).
BUG-089 is verified closed for the missing editing menu. Test clipboard actions use
safe seams. **Owner PASS (October 18):** copy/paste works; screenshot shows new-tab
text pasted into LibreOffice Writer. Exact executable/hash and input method are
unconfirmed. Reverse transfer, rich/plain OS formats, physical mouse/keyboard menu
selection and DPI/Narrator acceptance remain **NOT RUN** for this candidate.
Original owner/RC gates and nine older unresolved bug entries remain. Previous
named reports retain their original build/date scope.

## Earlier automated candidate — embedded blobs, October 18

Use **blob-popups-2026-10-18**, including BUG-087's owned-frame blob admission,
previous runtime/dependency and clean-link repairs. Typecheck/lint/build PASS,
source **750/750**, package **61/61**, all 66 modules and 12 assets match.
[Commands/hash and exact evidence](VERIFY-BLOB-POPUPS-2026-10-18.md).
BUG-087 is verified closed; original owner/RC acceptance remains **NOT RUN** for
this candidate. Earlier named reports retain their scope. Nine unresolved bug
entries remain (older eight plus BUG-083's upstream source-install residual).
Text copy/cut/paste followed in the newer candidate above.

## Earlier automated candidate — clean links, October 18

Use **clean-links-2026-10-18**, including the reviewed runtime/dependency upgrade
and BUG-085 repair. Typecheck/lint/build PASS; full source **737/737**, package
**53/53**, all 65 modules and 12 assets match. BUG-085 is verified closed.
[Commands, candidate hash and evidence](VERIFY-CLEAN-LINKS-2026-10-18.md).
Owner/manual acceptance remains **NOT RUN** for this candidate; previous named
reports retain their original scope. BUG-087, BUG-083's source-install residual
and the original RC owner gates remain unresolved.

## Earlier automated candidate — maintenance finalized October 18

Use **maintenance-2026-10-17**: Electron 44.9.0, markdown-it 15.0.3 and reviewed
library-only Mammoth packaging. Clean install/typecheck/lint/build PASS, source
**734/734**, fresh package **52/52** with all 65 modules and 12 assets matching.
Exact executable hash, command logs and dependency residuals:
[maintenance ledger](MAINTENANCE-2026-10-17.md). BUG-084/088 are verified closed;
BUG-083 is upstream Blocked with packaged mitigation verified. This new candidate
has **no owner/manual acceptance yet**. Previous named reports keep their scope.
BUG-085/087 and the remaining owner gates below are still open.

## Earlier owner-accepted candidate — October 17 audit

Use **doc-toolbar-2026-10-15**, product `0aeb7db`, owner acceptance `cfc3d6e`.
Its prior source 730/730 and package 52/52 evidence and matching executable hash
are reconciled in the [current audit](AUDIT-2026-10-17.md). No package changed here.
Older ledger rows and manual reports below retain their original build/date scope;
their old "current" fields do not supersede this section.

The audit tracks new dependency/runtime maintenance (BUG-083/084) and a reproduced
YouTube clean-link defect (BUG-085) and embedded-origin blob popup refusal (BUG-087).
Remaining owner gates include BUG-041/056/058/
064/071 and the partial M2/M5 steps. BUG-065/066 remain Investigating; BUG-021 is
upstream Blocked. Existing owner passes are retained, without inferring fresh
native-dialog, printer, physical-device or candidate-wide acceptance.

## Earlier original-save build — automated release ledger

`pdf-original-save-2026-10-15`, product `ad332a6`: **52/52 packaged checks PASS**,
exit 0; all 65 app modules and 12 assets match. Full source **729/729 PASS**,
exit 0 (234 unit + 495 native); typecheck/lint/build PASS.

- [x] BUG-076 native PDF 22/22: trusted and native Save, original HTTP/POST bytes
  without refetch, Ask/cancel, iframe replacement, 17 MiB multi-block export,
  ZoneId=3, private disposal and advancing audible media.
- [x] ASAR original-save regression, both new packages, complete packaged gate,
  byte freshness, executable fuses and notices.
- [x] Local owner-acceptance and implementation commits; 28 related patches replay unchanged.
- [x] Owner PDF viewing/printing manual PASS, reported 2026-10-15 on the prior candidate.
- [ ] Original owner-site saving in the new candidate; real picker presentation
  and remaining manual checks below. No specific printer/private mode inferred.

BUG-076 is closed within its documented original-copy/first-component scope.
This remains a tested unsigned development preview. [Exact evidence](VERIFY-PDF-ORIGINAL-2026-10-15.md).

## Earlier catch-up build — automated release ledger

`pdf-queue-2026-10-15` has **51/51 packaged checks PASS**, exit 0; all 64 app modules
and 12 assets match. Cache (`b8ab811`), Save As queue (`ab4ae0d`), PDF popup/control
and overflow follow-ups are included. Existing folders/manual results are retained.

- [x] Typecheck, lint, build; 224 unit checks in the incoming native catch-up.
- [x] Native update/media 6/6, Save As queue/placement 22/22, viewer 25/25, PDF popup 16/16.
- [x] Both packages, complete packaged gate 51/51, byte freshness/fuses/notices.
- [x] Local Git write/commit capability restored through approved commands.
- [x] Final complete source run after BUG-080 fixture readiness/focus correction: **713/713 PASS**, exit 0 (224 unit + 489 native).
- [x] Owner PDF viewing and printing: manual PASS reported 2026-10-15; printer type and profile mode not specified.
- [ ] Native Save As presentation and any remaining detailed printer/private-mode checks not covered by that report.
- [ ] BUG-076 embedded HTTP one-time Save (known open gap).

This is a tested development preview; manual acceptance is still incomplete. The
older blocked audit build below does not describe current Git/native capabilities.

## Earlier source follow-up — not accepted

The 2026-10-15 **`pdf-audit-v2-2026-10-15`** package is an **unverified review build**
from the dirty tree, including PDF changes and the independent BUG-063 cache fix.
Build and static package checks pass; native launch gates are blocked by this session's
sandbox/ACL/spawn restrictions. It does not supersede the previously verified
`share-2026-10-15` candidate. No owner/manual result below applies to this new package.

- [x] Typecheck/lint/build and targeted units 30/30.
- [x] Static package byte freshness (64 modules + 12 assets), fuses and notices.
- [ ] Full source/native gate: broad units 223 PASS, TLS fixture blocked; native suites blocked.
- [ ] Popup HTTP/blob top/blob frame/direct blob rendering; native downloads/private/audio.
- [ ] Original owner statement flow, Download/Save As and real Windows/physical printing.
- [ ] Resolve BUG-076 before claiming fetch-once saving for embedded expiring HTTP PDFs.
- [ ] Local implementation/docs commits: `.git` writes currently denied.

See [audit](AUDIT-2026-10-15.md), [release](RELEASE.md) and [handoff](../HANDOFF.md).
Historical candidate records and manual results follow.

## Previous candidate records

**2026-10-14 candidate update:** `save-retry-final-2026-10-14`, product `66d7b34`,
harness `6994c7d`/`be16a41`. Selected-destination refusal now retains bytes and shows
Save failed/Save again; no redownload or lock bypass. Full source **631/631** PASS;
final test-only loop-evidence correction passes affected Save As **21/21** and
fresh package **50/50**, exit 0. All **57 app modules and 12 assets** byte-match.
The latest fields and automated table below replace older candidate evidence;
historical owner results are retained. Original Save again/native picker acceptance
is NOT RUN; BUG-064 remains Fixed — awaiting verification. BUG-067/068/069 are closed.
BUG-063/065/066/070 remain open/investigating. Runtime is still 44.7.0; 44.7.2
maintenance/revalidation is next before daily-driver acceptance.

Next manual check, at a convenient playback stop: close the older build, launch the
new production, Ctrl+J with Ask on, download a harmless file to an existing filename
and confirm replacement. If Windows refuses it, verify Save failed/Show retained
file and Save again after releasing the file or choosing another destination. Cancel
must preserve retained bytes. Do not modify permissions or forcibly close another app.

**2026-10-13 candidate update:** `download-folder-2026-10-12` includes the default-folder
Change/Reset controls and BUG-060/061 audit repairs. Source **626/626** and package
**49/49** PASS, exit 0; all **57 app modules and 12 assets** match. Production:
`release\download-folder-2026-10-12\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
Older candidates and the owner results below are historical and retained. New folder
picker presentation/selection is **NOT RUN** manually; automation stubs its answer
and verifies actual Chromium/NTFS files. M2/M5 and original BUG-056 owner acceptance
remain pending. BUG-058's new fixture-package side passes; no owner no-prompt result
is inferred. BUG-063 is an open cache-reuse bound follow-up. This candidate is a preview.

Next manual check: close the old build at a convenient playback stop, launch the new
production folder, open Downloads (Ctrl+J), Change folder, choose a throwaway local
folder and download a harmless small file. Reset to default and confirm the next file
uses Windows Downloads/VOID HORIZON. Keep existing M5 Ask-off/ZoneId/claude.ai checks.
Schema 6 is backed up on migration; old binaries use defaults and leave newer choices
readonly, so use this candidate after changing preferences.

**General release acceptance remains blocked by incomplete manual gates.** The
following owner-result recap refers to the previous candidate; the dated folder-build
update above and current package fields below govern the latest automated evidence.
Owner results to 21:47 are reconciled into section B: **11 PASS** (M1, M3, M4, M6,
M7, M8, M9, M10, M11, M12, M13) and **2 partial** (M2, M5). 2026-10-12: the current
candidate is **`startup-cache-2026-10-12`** (BUG-056 secondary-startup fix, package
gate 38/38); **BUG-056 is Fixed — awaiting** the owner's normal reopen of it. M2's
prompt is now identified from firewall rules as the Windows Defender Firewall prompt
raised by test fixtures (**BUG-058**), not SmartScreen. BUG-055's corrected interactive backup paste is closed.
The YouTube watch-page report **BUG-053 is Verified/Closed** with owner-confirmed
long normal/private playback at 16:29. Latest full production-source verification
is **590/590** in Claude's catch-up run, Windows package **31/31**. The release-test slice adds
four archive freshness units and compares **all 56 app modules and 12 curated
assets**, replacing the former 15-file subset. Browser code and package are unchanged.
BUG-041 remains Fixed — awaiting verification; its attribution needs owner acceptance.
Native picker answers remain stubbed. Earlier audit: [`AUDIT-2026-10-11.md`](AUDIT-2026-10-11.md).

| Field | Value |
| --- | --- |
| Version | 0.0.1, unsigned Windows x64 development preview |
| Product source fixes | `66d7b34` (BUG-064/067); `6994c7d`/`be16a41` (BUG-068/069 harness); retains folder/audit/YouTube/library/startup fixes |
| Owner acceptance milestone | `51fc1b3` (BUG-053 normal/private long-play closure); supplied executable hash not independently established |
| Current package gate | 50/50 PASS, complete application freshness: 57 compiled modules and 12 curated assets; `catchup-2026-10-14-packaged-final.log` |
| Earlier download verification milestone | `1c4411f` (`test: verify BUG-046/047 in rebuilt Windows package`); regressions retained and rerun in this candidate |
| Privacy verification milestone | `bb7216c` (`test: verify packaged private storage isolation and cleanup`); retained and rerun in current companion |
| Runtime | Electron 44.7.0 / Chromium 152.0.7977.130 |
| Built | 2026-10-14, Windows 11, Node 24.19.0 / npm 11.17.0 |
| Package | `release\save-retry-final-2026-10-14\VOID HORIZON-win32-x64\VOID HORIZON.exe` (keep the whole folder); product `66d7b34`, harness `be16a41`, gate 50/50 |
| Previous candidates | `release\youtube-xhr-2026-10-11\` (owner M1–M13 runs above), `release\rc-b4ee3bf\` (owner run found BUG-046/047), `release\rc-6100a81\` (BUG-044/045), `release\phase4a-final-d191e37\`; preserved |

Current production package built and verified by Codex on 2026-10-14. Launch the
production executable above, after closing the previous browser. Folders named
`fixture` or ending in `-fixture` are automated test companions. Download page-generated
files again from the ChatGPT/claude.ai page; their old blob rows cannot be retried.

## A. Automated gates

Run from PowerShell in `C:\Void Horizon`. Use a fresh bounded build label for
new packages; the builder refuses existing outputs and leaves older folders intact.

```powershell
npm ci
npm run typecheck
npm run lint
npm test
node scripts/package-windows.mjs --build-label=next-rc
node scripts/package-windows.mjs --fixture --build-label=next-rc
npm run test:packaged -- --build-label=next-rc
npm audit
npm view electron version
```

| Gate | Current evidence (2026-10-14; dated older rows are historical) |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | PASS |
| Full `npm test` | PASS 631/631 (192 unit + 439 native), exit 0; `catchup-2026-10-14-full-final.log`. Final test-only loop-comparison repairs then pass affected Save As 21/21 and rebuilt ASAR gates; no later production-module change |
| `npm ci` clean install (157 packages) | PASS on `6100a81`; dependencies and lockfile unchanged since |
| Labeled production/fixture builds | PASS for `save-retry-final-2026-10-14`; older outputs preserved; `catchup-2026-10-14-{package,fixture}-final-build.log` |
| `npm run test:packaged -- --build-label=save-retry-final-2026-10-14` | PASS 50/50, exit 0; `catchup-2026-10-14-packaged-final.log`. Locked page-generated recovery, marking/audio, folder/private, production restart/cookies/startup and full freshness |
| `npm run test:launcher` / `-IsolationOnly` preflight | PASS 6/6 real Windows fixture / 3/3 no-launch preflight; both guard profile isolation before launch |
| `npm run test:private` | PASS 12/12 for the packaged-privacy follow-up |
| Files inside `resources\app.asar` | All 57 compiled application modules and 12 curated assets byte-match current source/build. Missing, stale and unexpected app files fail before native launch |
| Freshness regression cases | PASS 4/4: previously unchecked stale modules/UI/icon/list bytes, missing/extra files, filename bounds and duplicate list inventory |
| Entire `npm run test:unit` | PASS 192/192 in final full source run, including capture deadline/late-completion control |
| `npm audit --json` (online, includes dev dependencies) | PASS, 0 advisories in 157 packages, freshly queried; `catchup-2026-10-14-audit.json`. Advisory absence does not prove browser security |
| Runtime maintenance | `npm view electron version` returns 44.7.2; candidate remains pinned 44.7.0. Upgrade/revalidate next; other pins unchanged, no new broad outdated query |
| 21:47 catch-up baseline | Fresh typecheck/lint/build PASS; units 175/175, restore 9/9, production packaged instance/restart 7/7 PASS. Logs `catchup-2026-10-11-{unit,restore,instance}.log`. Owner-profile cache error not resolved by these isolated tests |

## B. Manual checks (owner, at the Windows machine)

Results in the table come from the owner's 2026-10-11 reports and screenshots:
the 11:50 ChatGPT download recheck on the BUG-046/047 rebuild, then 16:29 long play
and the 16:52–17:10, 17:26–17:45, 17:48–17:52 and 21:47 manual runs on the current
`youtube-xhr-2026-10-11` package.
Screenshots were viewed in place, not copied; the running executable's hash was not
independently established. Evidence per gate is in
[`MANUAL-ACCEPTANCE-2026-10-11.md`](MANUAL-ACCEPTANCE-2026-10-11.md). Earlier
candidate `b4ee3bf` results stay in HANDOFF and are not promoted to this table.

**Done October 23 (owner PASS):** BUG-056 (Runs 1–3 "no cache errors", saved state
unchanged) and BUG-058/M2 (no prompt). Nothing remains for this candidate; the next
owner pass is M1–M13 on the Electron 45 candidate. The procedure is kept for reuse.

**Procedure:** BUG-056 (normal-profile reopen) and
BUG-058/M2 (first-launch prompt). The M5 save steps are covered by the October 23
native gates; the full M1–M13 pass moves to the Electron 45 candidate.

1. Close every VOID HORIZON window, then back up with [`PROFILE-BACKUP.md`](PROFILE-BACKUP.md)
   steps 1–2 (stop before its step 4).
2. In a Terminal (PowerShell) tab, paste this block and press Enter. The browser opens
   with your normal profile; the block waits until you close it.

   ```powershell
   . {
     $vh = "C:\Void Horizon\release\prerelease-2026-10-21\VOID HORIZON-win32-x64\VOID HORIZON.exe"
     $log = Join-Path $env:TEMP "void-horizon-open-1.txt"
     Start-Process -FilePath $vh -RedirectStandardError $log -Wait
     $hits = Select-String -LiteralPath $log -Pattern "cache" -SimpleMatch
     if ($hits) { $hits | ForEach-Object { $_.Line } } else { Write-Host "Run 1: no cache errors" }
   }
   ```

   While it opens, note whether **any** Windows prompt appears (BUG-058/M2; none is
   expected; if one does, press Cancel and note its title). Check that saved tabs,
   bookmarks, history and the Shield setting are there.
3. Leave the browser open. In a **second** Terminal tab, run the same block with
   `open-1` changed to `open-2` and `Run 1` to `Run 2`. This is the launch-while-running
   case behind BUG-056. Expected: no second window; the existing one comes forward,
   and that tab prints "Run 2: no cache errors".
4. Close the browser. The first tab now prints its result.
5. Run the block once more with `open-3` / `Run 3` (a normal reopen), check your saved
   state again, then close it.

Report the three printed results plus whether a prompt appeared. Any printed cache
line is a FAIL: send the exact text. Nothing here deletes or repairs a cache or profile.

Automated fixtures do not establish taskbar/SmartScreen appearance, real native
dialogs, devices or physical sleep/wake. Owner reports and supplied screenshots
provide evidence for named checks; unobserved steps stay **NOT RUN**. Unless a check says
otherwise, use a throwaway profile so your normal profile is never opened:

```powershell
$vh = "C:\Void Horizon\release\rekey-2026-10-24\VOID HORIZON-win32-x64\VOID HORIZON.exe"
$rc = Join-Path $env:TEMP "void-horizon-rc-manual"
New-Item -ItemType Directory -Force -Path $rc | Out-Null
& $vh "--user-data-dir=$rc" "https://example.com/"
```

Downloads still go to your normal `Downloads\VOID HORIZON` folder; use small,
harmless files. When finished, close every VOID HORIZON window, then remove the
throwaway profile:

```powershell
$rcCleanup = [IO.Path]::GetFullPath((Join-Path $env:TEMP "void-horizon-rc-manual"))
$rcTemp = [IO.Path]::GetFullPath($env:TEMP).TrimEnd('\') + '\'
if (-not $rcCleanup.StartsWith($rcTemp, [StringComparison]::OrdinalIgnoreCase) -or [IO.Path]::GetFileName($rcCleanup) -ne "void-horizon-rc-manual") { throw "Refuse cleanup outside the named test profile" }
Remove-Item -LiteralPath $rcCleanup -Recurse -Force
```

| # | Check | Steps | Expected | Result |
| --- | --- | --- | --- | --- |
| M1 | Icon | Look at `VOID HORIZON.exe` in Explorer, the title bar, the taskbar button and Alt+Tab. | Obsidian tile with the emerald→cyan horizon arc everywhere; never the default Electron icon. | **Owner PASS** (17:00): owner confirms every requested place; screenshot shows the custom icon on the Explorer executable, title bar and taskbar. |
| M2 | SmartScreen / unsigned launch | Launch the local build. Optionally, also copy the folder from a zip downloaded through a browser. | A local build starts without a prompt. A downloaded copy may show "Windows protected your PC"; record exactly what appears. Do not turn SmartScreen off. | **Partial**: owner reports a Windows prompt on each new build or installer and clicks Allow; the browser then runs. Which prompt it is (SmartScreen vs firewall) and its wording are not captured. A prompt on a locally built copy differs from the expected no-prompt launch, so identify it before calling this PASS. SmartScreen left on. **2026-10-12 identified (read-only firewall listing, BUG-058):** 12 inbound Allow rules (TCP+UDP, Public) exist for `electron.exe`, `release\0.0.1`, `release\fixture`, `rc-b4ee3bf` and three `-fixture` packages; none for the production `youtube-xhr-2026-10-11` or `startup-cache-2026-10-12` builds. The prompt was the Windows Defender Firewall prompt, raised by test fixtures listening on all interfaces, now loopback-only. The idle browser opens no socket; a WebRTC page can still prompt (see README Troubleshooting). Remaining for PASS: the owner's first launch of the new candidate shows no prompt. |
| M3 | Shield on real sites | Open two ad-supported news sites, then the Shield panel. Also narrow the window to about half the screen. | Shield shows On with the bundled lists; the page count is above zero; pages remain usable. In a narrow window the button still reads `Horizon Shield · On` in full (BUG-045). Note any breakage and site. | **Owner PASS**: three ad-heavy sites. 17:01 Strict, 10 page / 161 window blocks, full button label readable at a narrow width; 17:27 Taboola News, Strict, 40 page / 134 window blocks; 17:39 Dailymotion, normal Balanced 204 and private Strict 89 page blocks. Lists downloaded 2026-10-11 13:38 UTC; pages usable. |
| M4 | Address bar (BUG-043) | Type `3.14`, `node.js`, `example.com`, `router.lan/`. | The first two search; `example.com` opens over HTTPS; `router.lan/` tries that host. | **Owner PASS**: 17:04 `3.14` and `node.js` searched, `example.com` opened Example Domain, bare `router.lan` searched. 17:31 `router.lan/` went to `https://router.lan/`; it could not load there and the toolbar said "Page could not load", with no HTTP fallback (by design). The blank page area is the documented limited error UX; type `http://router.lan/` for an HTTP-only router. |
| M5 | Save As and page-generated files (BUG-046/047) | Downloads → turn on "Ask where to save". Download a small file twice, saving onto the same name the second time. Download the ChatGPT/claude.ai generated attachment again from its page with Ask on, then off. | Native dialog; Windows asks before replacing; panel names a completed nonempty file and final path. Page-generated files have no Retry; request them again from the page. `Get-Content -LiteralPath "<saved file>" -Stream Zone.Identifier` shows `ZoneId=3`. | **Partial owner PASS**: ChatGPT generated file with Ask on (11:50); VOID HORIZON ZIP with Ask on completed 5,216,156/5,216,156 bytes, Show in folder found it and it extracts (17:10); 200 MB ZIP with Ask on completed 209,979,281/209,979,281 bytes and copies normally in Explorer (17:30). The 17:33 screenshots were Brave and are not counted. **Overwrite PASS (17:48, VOID HORIZON):** a 50 MB ZIP completed 52,445,335/52,445,335 bytes with Ask on; downloading it again into the same folder showed VOID HORIZON's "Save download as" dialog and Windows' "sample-50mb.zip already exists. Do you want to replace it?" Ask off, `ZoneId=3` and the claude.ai attachment NOT RUN. BUG-046/047 closed. |
| M6 | Media and tabs | Play audio/video on a real site, switch tabs, open the Shield panel, change Balanced↔Strict. | Playback continues; nothing reloads; closing the tab stops the sound (no ghost audio). | **Owner PASS**: long normal/private YouTube playback (16:29); paused video resumes only on Play after wake; 17:39 two Dailymotion videos (normal and private window) played through Balanced↔Strict changes with the Shield panel open and no audio gaps; owner confirms closing a tab with audio or video playing stops the sound (report, no screenshot). |
| M7 | Fullscreen | Make a video fullscreen, then press Esc. Also try F11. | The origin strip stays visible in page fullscreen; Esc returns to the window; playback continues. | **Owner PASS**: fullscreen leaves through the Exit button, Esc and F11. Origin-strip appearance not captured in the screenshots. |
| M8 | Sleep and wake | With media paused in a tab, Start → Power → Sleep, then wake the PC. | The window and tabs are intact; nothing auto-plays or reloads; media resumes when you press play. | **Owner PASS**: physical sleep/wake; YouTube stayed paused until the owner pressed Play. |
| M9 | Display scaling | Move the window between monitors with different scaling (if you have them), or change Windows scaling. | Text and controls stay sharp and reachable; nothing is clipped at the minimum window size. | **Owner PASS** (16:56): owner confirms scaling works; two screenshots show readable browser and video at clearly different sizes. Exact scaling percentages not captured. |
| M10 | Screen reader | Start Narrator (Ctrl+Win+Enter). Tab through the toolbar, tabs and Shield panel. | Tabs, the address bar and the Shield button state are announced with readable names. | **Owner PASS** by report (16:52 screenshot shows Narrator running over the browser). Exact announcements not transcribed; this does not accept BUG-041's harness attribution. |
| M11 | Private window | Ctrl+Shift+N, open a site, close the private window. | Private badge and title; afterwards the normal window's History has no entry for that site. | **Owner PASS**: Ctrl+Shift+N opens a private window (17:39 screenshot shows the Private badge and "Private window" title); owner reports it leaves no history after closing. No screenshot of the History check. Automated five-backend cleanup also passes. |
| M12 | Ordinary profile (your real profile) | Follow [`PROFILE-BACKUP.md`](PROFILE-BACKUP.md): close every VOID HORIZON window, back up the profile, then launch the production executable with no `--user-data-dir`. | Your saved tabs, bookmarks, history and Shield choices appear unchanged; nothing is lost or reset. A saved blank tab returns as a plain new tab, not "Saved · New tab" (BUG-044). | **Owner PASS for recorded saved state**: 17:52 showed history 112/112, bookmarks and Balanced Shield On. The 21:47 screenshot shows the corrected backup block grouped with `>>` prompts, one backup success, then production relaunch with several Saved tabs, bookmarks and Shield On; owner reports bookmarks/history all there. BUG-055 closed. Saved websites deliberately remain dormant. Website cookies/logins and backup completeness not independently inspected. Console cache error separately logged as BUG-056; no data-loss inference. |
| M13 | YouTube watch-page ads | Play a longer video signed in and signed out in Private, with Shield enabled. Observe ordinary playback, sponsored content and ads through the play interval. | Supported ads prevented without disrupting normal playback. Record actual opportunities and any regression; no universal claim. | Owner PASS: no ads during long normal/private play; screenshots 16:29:35/46 show private 17:26/28:49 and normal Strict 18:11/27:41. BUG-053 closed. Exact runtime/list versions and ad opportunities unmeasured. |
| M14 | Router login (BUG-136, added November 7) | Type the router address without `http://` (owner's home router: `192.168.88.1`). Click **Open over HTTP**, then log in. | The first attempt fails over HTTPS and the toolbar offers Open over HTTP; nothing loads until you click. The login page then appears marked “HTTP · Not encrypted”, Shield stays on, and logging in works. Automated companion: `npm run test:router-login` (in `npm test`). | **Owner PASS** November 7 16:37 on the source build (`3769552`, `npm start`): login page over HTTP, Not encrypted, Shield Strict ("it worked!"). Completed login not stated. **Installed 0.1.14:** owner used the button earlier that day (report); at 18:14 the router opened directly over HTTP, Not encrypted, Shield Strict, with no button, because the saved tab and history remember the choice (owner: keep it). To repeat the button step, use a Private window |
| M15 | Fresh Google sign-in (BUG-129, added November 7) | On the **other PC** (or anywhere VOID HORIZON is not signed in to Google): open youtube.com in a normal window, click **Sign in** and sign in with your account. Do not sign out of a working account to test this. | Google asks for the password (and any phone prompt) and you end up signed in on YouTube. It must not show "Couldn't sign you in — This browser or app may not be secure". Automated companion: `npm run test:sign-in` (in `npm test`; loopback stand-in, never contacts Google). | **Owner PASS** November 7 on installed **0.1.14** on the other PC: fresh sign-in, then YouTube showed the owner's videos (owner-confirmed, no screenshot). Installed 0.1.13 had refused |

Backup for M12: use the step-by-step [`PROFILE-BACKUP.md`](PROFILE-BACKUP.md). It
copies; it never moves or deletes your profile, and refuses to run while the
packaged browser is open.

## C. Owner decisions before any public distribution

These are decisions, not checks; nothing here is automated.

- **Application license.** Decided 2026-12-21: GPL-3.0-or-later (`LICENSE`). When sharing
  a build, its exact source commit must be available on GitHub.
- **Filter-list license choice.** EasyList lists are dual-licensed (GPLv3 or
  CC BY-SA 3.0). Pick one for redistribution; the bundled notices record both.
- **MPL source availability.** Ghostery modules are MPL-2.0. The package ships
  preferred-source links (`assets/licenses/MPL-SOURCES.json`); confirm that
  satisfies your distribution channel.
- **Windows Authenticode signing.** Separate from the existing signed home-share
  update/install path. Choose distribution and Windows signing requirements before
  public release; the personal-device updater is already implemented (U5 pending).

## D. Sign-off

Record results in `HANDOFF.md` under a dated entry: candidate commit, each
M-number with PASS, FAIL or NOT RUN, and any defects (logged in `Bug Tracker.md`
with the next free ID). A FAIL blocks acceptance until it is fixed and the
affected gates are rerun on a new candidate.
