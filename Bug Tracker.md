# Bug Tracker — VOID HORIZON

Contract: see `AGENTS.md` → "Bug Tracker.md contract". IDs are never reused.

**Next free ID: BUG-008**

## Open bug summary

| ID | Severity | Status | Title |
| --- | --- | --- | --- |
| BUG-001 | Low | Open | `make_icon.py` usage/output path does not match its location |
| BUG-004 | Medium | Investigating | Intermittent shell-suite hang at the beforeunload close step |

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
- **Fixing commit(s):** `4300625` (Phase 1a implementation and regressions).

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
- **Fixing commit(s):** `4300625` (Phase 1a implementation and regressions).

## BUG-004 — Intermittent shell-suite hang at the beforeunload close step

- **Severity:** Medium (test reliability; may hide a real tab-close lifecycle hang)
- **Status:** Investigating
- **Discovered:** 2026-10-10, Session 3 baseline (Claude Code)
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; HEAD `7808d12`
- **Reproduction:** `npm run test:spike` then `npm run test:shell`. Observed once in 17 runs
  (the first shell run of the session, straight after the spike). Not reproduced in 16
  subsequent runs, including two spike→shell sequences, nor in 8 runs after the fixes below.
- **Expected:** The suite finishes in ~5 s with all checks passing.
- **Actual:** Last PASS was "background playback continues through switching and ends on
  close"; the "beforeunload Stay retains the live tab" step never completed and the 60 s
  suite timeout fired. The following `Object has been destroyed` at `TabManager.adopt`
  was fallout: `app.exit(1)` destroyed the window while a `close` command was still
  pending. That fallout exposed BUG-005.
- **Evidence:** Session 3 console output (not retained beyond this record).
- **Affected files:** `test/shell/run.ts`; possibly `src/main/tabs.ts` `closeTab()`
- **Root cause:** Unknown. `closeTab()` resolves only on `destroyed` or on a
  non-prevented `will-prevent-unload`. If Chromium neither shows the beforeunload prompt
  nor closes the contents, that promise never settles. Unconfirmed hypothesis.
- **Fix:** Diagnostics only so far. The suite timeout now names the pending stage plus
  live state (prompt count, destroyed flag, tab count):
  `tools/patches/BUG-004_shell_stage_diagnostics.py`. Do not add a production close
  timeout until the stuck await is identified.
- **Verification:** NOT RUN (no reproduction yet).
- **Fixing commit(s):** — (diagnostics land with the BUG-005..007 fix commit)

## BUG-005 — Window close is abandoned when the last tab is closing

- **Severity:** Low
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Session 3 review of BUG-004 fallout
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; HEAD `7808d12`
- **Reproduction:** Close the last tab (Ctrl+W) and close the window before that tab has
  finished unloading. Automated: `command({action:'close'})` on the last tab, then
  `window.close()` without awaiting.
- **Expected:** The window closes.
- **Actual:** The pending close command resumed first and created a replacement tab, so
  the window's `closeAll()` saw one tab and kept the window open. In the other ordering,
  `createTab()` ran against a destroyed window and threw `Object has been destroyed`.
- **Evidence:** New shell regression timed out waiting for window destruction before the fix.
- **Affected files:** `src/main/browser-shell.ts`, `test/shell/run.ts`
- **Root cause:** The replacement-tab rule ignored the shell's `closing` state and window
  destruction after awaiting the unload.
- **Fix:** Create the replacement tab only when the window is neither closing nor
  destroyed. `tools/patches/BUG-005_last_tab_close_race.py`.
- **Verification:** Automated PASS: `npm run test:shell` (19/19, 8 consecutive runs).
- **Fixing commit(s):** recorded in the following docs commit.

## BUG-006 — Escape in the address bar stops loading instead of discarding the edit

- **Severity:** Low
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Session 3 Phase 1a review
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; HEAD `7808d12`
- **Reproduction:** Start loading a slow page, type in the address bar, press Escape.
- **Expected:** As documented, Escape discards the address edit. A further Escape stops
  the load.
- **Actual:** The UI contents' `before-input-event` turned Escape into `stop` and
  prevented it, so the address input never saw the key. The draft remained.
- **Evidence:** New shell regression (held-open `site/slow.html` fixture) timed out waiting
  for the draft to clear before the fix.
- **Affected files:** `src/main/browser-shell.ts`, `src/ui/browser.ts`,
  `test/shell/run.ts`, `test/fixtures/server.ts`
- **Root cause:** The main-process shortcut handler didn't distinguish trusted-UI input
  from website input for Escape.
- **Fix:** Escape from website contents still stops loading in the main process. The
  trusted UI handles its own Escape (capture phase): discard an address edit first, else
  stop a loading tab. `tools/patches/BUG-006_escape_address_edit.py`.
- **Verification:** Automated PASS: `npm run test:shell`.
- **Fixing commit(s):** recorded in the following docs commit.

## BUG-007 — Status message from one tab is shown on every tab

- **Severity:** Low
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Session 3 Phase 1a review
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; HEAD `7808d12`
- **Reproduction:** Submit `hidden.onion` (or a failing address) in one tab, then open or
  switch to another tab.
- **Expected:** Each tab shows its own status. A new tab shows the default message.
- **Actual:** A single window-wide `message` field. The other tab's explanation or
  "Page could not load" appeared on unrelated tabs.
- **Evidence:** New shell regression asserted a new tab's state contained the `.onion`
  explanation before the fix.
- **Affected files:** `src/main/browser-shell.ts`, `test/shell/run.ts`
- **Root cause:** Status was modelled per window instead of per tab.
- **Fix:** Per-tab messages. Cleared on that tab's next submission/back/forward/reload,
  dropped when the tab is gone. `tools/patches/BUG-007_per_tab_status.py`.
- **Verification:** Automated PASS: `npm run test:shell`.
- **Fixing commit(s):** recorded in the following docs commit.
