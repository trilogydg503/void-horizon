# Bug Tracker — VOID HORIZON

Contract: see `AGENTS.md` → "Bug Tracker.md contract". IDs are never reused.

**Next free ID: BUG-004**

## Open bug summary

| ID | Severity | Status | Title |
| --- | --- | --- | --- |
| BUG-001 | Low | Open | `make_icon.py` usage/output path does not match its location |

BUG-001's generator and preview are already deleted in the incoming working tree.
Those owner changes are preserved, unstaged. Its historical record remains open;
this session neither restores nor regenerates icon assets.

---

## BUG-001 — `make_icon.py` usage/output path does not match its location

- **Severity:** Low (tooling; the shipped icon is unaffected)
- **Status:** Open
- **Discovered:** 2026-10-10, Phase 0 inspection
- **Environment/build:** Windows 11 Pro 10.0.26300, Python 3.14.7, pre-source repository
- **Affected files:** `assets/icons/make_icon.py`
- **Reproduction (static inspection; not executed to avoid regenerating the icon):**
  1. Open `assets\icons\make_icon.py`.
  2. The docstring says to run `python tools\make_icon.py`, but no `tools\make_icon.py` exists.
  3. `main()` computes `root = Path(__file__).resolve().parent.parent`, which from the
     script's actual location resolves to `assets\`, so output would go to
     `assets\assets\icons\void-horizon.ico`.
- **Expected:** Running the documented command regenerates `assets\icons\void-horizon.ico`.
- **Actual:** The documented path does not exist; running the script from where it lives
  writes to the wrong directory.
- **Evidence:** Source lines 7–8 (usage) and 131–132 (`root`/`out_dir`).
- **Root cause:** The script was written for `tools\` and placed beside the icon.
- **Fix:** Not applied. The owner asked that the icon not be regenerated without approval.
  Proposed: move the script to `tools\make_icon.py` (matching its docstring) or compute
  `root` as `parents[2]`. Either change needs owner sign-off because the script also needs
  `numpy` and `Pillow`, which are not project dependencies.
- **Verification:** NOT RUN.
- **Fixing commit(s):** —

## BUG-002 — Special-network URLs accepted by clear-web navigation policy

- **Severity:** Medium
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Phase 1a inspection
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; Phase 0 `cc49408`
- **Reproduction:** Call `isAllowedTopLevelNavigation('https://site.onion/')` or
  `isAllowedSubframeNavigation('http://site.i2p/')`; both previously returned true.
- **Expected:** Special-network addresses are rejected; address-bar submissions explain
  the separate browser/network requirement and never send these addresses to search.
- **Actual:** Scheme-only policy accepted special-network HTTP(S) navigations.
- **Evidence:** Phase 0 `navigation-policy.ts` checked only protocols. New unit regressions
  cover main/subframe targets, trailing dots and deceptive suffixes; shell test checks
  `.onion` input stays on the existing page with an explanation.
- **Affected files:** `src/main/navigation-policy.ts`, `address.ts`, `browser-shell.ts`
- **Root cause:** Missing parsed-hostname policy.
- **Fix:** Reject `.onion`/`.i2p` hostname suffixes in tab navigation/popups and address
  resolution, including before search dispatch. This is a navigation guard; it does
  not implement a separate anonymity network or claim universal DNS/request filtering.
- **Verification:** Automated PASS: `npm run test:unit` and `npm run test:shell`.
- **Fixing commit(s):** Implementation hash recorded in ensuing handoff commit.

## BUG-003 — Tab close bypasses unsaved-page confirmation and forgets contents early

- **Severity:** Medium
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Phase 1a inspection
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; Phase 0 `cc49408`
- **Reproduction:** Open a page with a gesture-activated `beforeunload` handler and close
  its tab. Phase 0 removed the view/map entry before calling default `webContents.close()`.
- **Expected:** Stay preserves the live tab and its view; Leave destroys contents and
  then removes the tab. Closing the window must dispose every website and UI contents.
- **Actual:** Phase 0 did not request `waitForBeforeUnload`, had no prompt handler and
  forgot the tab before destruction. `dispose()` only removed the resize listener.
- **Evidence:** Phase 0 `tabs.ts` source; new real-renderer Stay/Leave regression with
  simulated native dialog choices; playback/close and existing destruction checks.
- **Affected files:** `src/main/tabs.ts`, `browser-shell.ts`, `test/shell/run.ts`
- **Root cause:** Lifecycle assumed close was unconditional and immediate.
- **Fix:** Explicit beforeunload-aware close, conservative Stay/Leave prompt, remove
  only on destruction, clean temporary close listeners, and dispose all owned contents.
- **Verification:** Automated PASS: `npm run test:shell`; native dialog appearance is
  NOT RUN manually. Background audio survives switching and ends when the tab closes.
- **Fixing commit(s):** Implementation hash recorded in ensuing handoff commit.
