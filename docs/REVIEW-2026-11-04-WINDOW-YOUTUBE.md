# Independent review — blank window and YouTube mitigation

November 4, 2026. Reviewed `main` at `d830a8a` (initial tree clean), including source/test
changes since `baae4b5`, the 0.1.11–0.1.13 release records, retained gate logs and owner
reports. Implementation: BUG-132 `b162da9`, runtime `558d4b1`, BUG-128 mitigation `8475eba`,
current app version `3e40e54` (0.1.13 / Electron 45.2.2). This review changes records only.

## Assessment

**BUG-132: accept the fix for the reproduced minimized-window failure.** Both layout paths
previously copied minimized content bounds (0x0) into their views. The guard keeps the bounds
while minimized; restore/maximize listeners apply current bounds before normal use. Tab
visibility still updates, including a tab activated while minimized. Listener teardown is
present in TabManager. The repair introduces no reload or playback operation.

The regression test forces page events and a state publish while minimized, then asserts UI
and active-page bounds and visibility after restoration, maximized restoration and switching
tabs while minimized. This is materially stronger than the earlier media-only check. Retained
evidence includes a failing test before the repair and the owner's successful source check.
The real-site instrument's retained 45.2.2 summary records 15 cycles with zero size/visibility
failures. Ordinary taskbar operation on the installed version still needs an owner report;
the tested repair does not establish a fix for every possible blank-rendering failure.

**BUG-128: accept 0.1.13 as a supported experimental mitigation; keep Investigating.** The
actual production preload now omits the diagnostic argument and defaults to `field-ad-slots`.
It removes only configurable array-valued `adSlots` on recognized player objects. The other
two fields remain. The ownership/origin/site-exception/opt-in gates are retained, and source
diagnostic flags remain ignored by packaged startup. No new IPC privileges, downloaded code,
network listener ownership or security flags were introduced in this change.

Unit, native and packaged assertions explicitly check the narrowed behavior. Updating the
synthetic fixture's ad decision from `adPlacements` to `adSlots` reflects the chosen product
behavior; it is not evidence of how YouTube itself selects ads. Tests retain the old full mode
for shared hook mechanics and compare the shipped default separately. A signed-out canary
cannot reproduce the owner's signed-in refusal. The decisive evidence is the owner's repeated
full/narrow/full comparisons and approximately 42 minutes across three videos during an active
refusal, followed by the first successful installed report. Neither proves long-term immunity.

The four-second spinner is an observed startup delay with unknown cause. “Experiencing
interruptions?” and rising parse counters do not establish ad-block detection or count network
retries. No evidence currently justifies an engine swap, client impersonation or hiding the
refusal. If delays worsen, measure startup and media/request timing with bounded diagnostics.

**BUG-133 remains Investigating.** Reload clearing the stuck mini player is owner-confirmed.
The warning first appears at full size. The missing X may follow the player error state, but
neither static upstream reading nor our fixtures establish the live DOM cause. Do not close
it merely because the workaround currently avoids the refusal.

## Findings

1. **BUG-134 (new, Medium, verification tooling):** `tools/blank-window-real.mjs` exits 0 after
   failed automatic cycles and after early window destruction. Its summary reports requested
   cycles even if none completed. The actual extracted branch was executed in a VM with two
   controlled observations: zero-size/hidden views returned 0 with failure counters at 1;
   early destruction returned 0 with no cycle events. Reproduction is retained in ignored
   `test-results/codex-review-probe-exit.mjs`. No live rendering failure is inferred.
2. **Documentation:** the release checklist still labels October 28's 0.1.7 as current, and
   BUG-128's earlier “Current next step” predates the shipped mitigation. Current pointers are
   corrected in this review; historical results remain historical.
3. **No additional production regression established** by this source review. BUG-113's
   retained failure on the first 0.1.12 run and unchanged successful rerun are recorded honestly.
   The `host marker never` result narrows where that helper stalled, but does not establish why.

## Fresh verification

Environment: Windows 11, Node 24.19.0, npm 11.17.0, Electron binary 45.2.2; local Git identity
verified. `python.exe` resolved to an inaccessible WindowsApps alias; no Python patch was needed.

| Command/check | Fresh result |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | PASS |
| `npm run test:unit` in sandbox | FAIL: 279/346, 67 failures; TEMP rename/symlink EPERM and child-process restrictions |
| Same unit command outside sandbox | PASS: 346/346 |
| `npm run test:shell` outside sandbox | PASS: 32/32, including BUG-132 bounds/visibility assertions |
| `npm run test:media` outside sandbox | PASS: 13/13, including minimize/restore audio and teardown |
| `npm run test:youtube-regression` outside sandbox | PASS: 7/7 stages, evidence `test-results/youtube-regression/2026-11-04T21-00-20-628Z` |
| Controlled execution of the probe's actual automatic branch | BUG-134 reproduced in two cases |
| Read-only 0.1.13 share check outside sandbox | Signature, inventory and all 78 payloads match candidate through local and UNC paths |
| Installed copy read-only | `current` resolves to `app-0.1.13`; EXE/ASAR hashes match the candidate ledger |

Logs use `test-results/codex-review-2026-11-04-*` (ignored). The sandbox share read failed
with UNKNOWN; normal Windows access succeeded. These environment failures remain recorded
separately from the successful reruns. No dependency pins or browser code changed.

No new live YouTube canary or owner-profile session was launched for this review. The prior
release's full package/E2E/canary results were inspected, not claimed as fresh runs.

## Next work

**Subsequent BUG-134 repair (November 4):** the requested tooling slice below is now complete.
Automatic mode counts completed cycles and fails bad/incomplete runs or capture exceptions;
dark pixels alone are diagnostic. Four actual-branch regression tests passed (11 controlled
scenarios; all four failed before the repair), plus typecheck/lint/build and a real Electron
two-cycle loopback smoke with `passed: true`. See BUG-134 and the current handoff for evidence.
The remaining bullets below retain the original review recommendations.

1. Repair BUG-134's completed-cycle accounting and failure exit status, with isolated negative
   tests. Keep it out of automated pass/fail decisions until then. The existing asserting shell
   test continues to provide the regression gate for BUG-132.
2. Keep 0.1.13 in ordinary signed-in use over several days, including first use after hours
   away, playlists and longer videos. Record warnings, observed ads and startup-delay changes;
   no repeated full-mode exposure is required for daily acceptance. Retain BUG-128 until that
   evidence exists. Confirm installed taskbar minimize/restore during normal use.
3. Investigate BUG-133 if the stuck box recurs; inspect whether the X is absent, hidden or
   covered before choosing a repair. Avoid a speculative replacement close button.
4. BUG-113 is a separate test-reliability slice. Preserve its ten-second readiness assertion
   while investigating PowerShell startup; longer timeouts alone would not explain the defect.

No new release is warranted solely by this documentation review.
