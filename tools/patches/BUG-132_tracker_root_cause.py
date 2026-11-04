"""BUG-132 records: replace the investigation fields with the established cause and fix.

Rewrites the span from each old field to the next, so withdrawn reasoning is stated once as withdrawn.
Run: python "tools\\patches\\BUG-132_tracker_root_cause.py"  (idempotent)
"""
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
TRACKER = ROOT / 'Bug Tracker.md'

SUMMARY_OLD_START = '**November 4 — BUG-132 opened:**'
SUMMARY_OLD_END = '[Entry](#bug-132--window-stays-blank-after-time-in-the-background-until-resized).'
SUMMARY_NEW = """**November 4 — BUG-132 fixed in source, awaiting owner verification:** a minimized window reports
0x0 content bounds, and layout applied them to the toolbar and page views, leaving the window blank
until a resize. Real YouTube cycles: 15 of 15 before, 0 of 15 after. Not yet in a release; installed
0.1.10 still has it. [Entry](#bug-132--window-stays-blank-after-time-in-the-background-until-resized)."""

STATUS_OLD = """- **Severity/status:** Medium / Investigating. A resize recovers it, but the whole browser looks
  dead until then. Root cause not established."""
STATUS_NEW = """- **Severity/status:** Medium / Fixed — awaiting verification. A resize recovered it, but the whole
  browser looked dead until then. Owner verification on the fixed build NOT RUN; not yet released."""

FIELDS_START = '- **Affected files:** unknown.'
FIELDS_END = '## BUG-131 — Chromium logs a rejected WidgetHost message at source startup'
FIELDS_NEW = """- **Affected files:** `src/main/browser-shell.ts`, `src/main/tabs.ts`, `test/shell/run.ts`,
  `test/open-bugs/plan.ts`.
- **Root cause:** application bug. `BaseWindow.getContentBounds()` returns 0x0 while the window is minimized.
  `TabManager.layout()` runs on page events (`did-start-loading`, `did-stop-loading`, navigation and others) and
  `BrowserShell.layoutUi()` runs on every state publish; both applied that size to their views. Restoring from
  minimized raises no `resize`, so nothing corrected it. Evidence in the real shell with real YouTube
  (`tools/blank-window-real.mjs`): `minimize` content `[0,0]` with views intact; `restore` content `[1267,765]`
  with toolbar `[0,0,0,0]` and page `[0,132,0,0]`, and no `resize` event in the whole log. This accounts for:
  intermittent (needs an event while minimized, so time away raises the odds); a resize repairing it; pages
  treated as hidden in the window in front (`hidden` page visibility at 0x0 in the instrument, `Idle` renderers
  in the live capture); and the toolbar-without-page state (the next publish repairs only the toolbar, the
  page view waits for its own next event).
- **Withdrawn:** Chromium native occlusion was the leading candidate and is **not** the cause. The owner
  reproduced the blank within about 35 s on installed 0.1.10 with `--disable-features=CalculateNativeWinOcclusion`,
  confirmed present on the running processes. Production keeps Chromium's default; no switch was added.
  Earlier short-trigger probes missed this because `tools/blank-window-probe.mjs` has no layout code of its own.
- **Why suites missed it:** `test/media/run.ts` already minimized and restored, but checked audio and video only,
  not view size, and caused no state change that exposed a blank view to its assertions.
- **Fix:** layout keeps existing view bounds while minimized, and runs again on `restore` and `maximize`. View
  visibility still updates while minimized. `tools/patches/BUG-132_minimized_layout.py`; regression
  `tools/patches/BUG-132_regression.py`.
- **Verification:**
  - RED first: the new shell check failed on the old code with `restored: page view`, expected 1267x633, actual 0x0.
  - Automated PASS after fix: `npm run typecheck`, `npm run lint`, `npm run build`; `npm run test:unit` 345/345;
    `npm run test:shell` 32/32 (covers page events while minimized, restore to maximized, and a tab switched while
    minimized); `npm run test:media` 13/13 (audio keeps running across native minimize and restore, no page
    reload); `npm run test:restore` 9/9. Both patch scripts replay with zero changes.
  - Real YouTube, real shell, signed-out throwaway profile, 15 minimize and restore cycles, 4 s away: views at 0x0
    on 15 of 15 restores before; 0 of 15 after, page and toolbar `visible` every time, 0x0 never applied.
  - NOT RUN: full `npm test`, package gate, owner check on the fixed build (including a real taskbar restore; the
    automated cycles restore through Electron's API), and long-playing audio on real YouTube across minimize.
  - Limit: this covers minimized windows. A blank in a window that was only covered and never minimized would be a
    different path and should be reopened with `tools/blank-window-state.ps1` output.
- **Fixing commit(s):** recorded in the ensuing documentation commit.

"""


def main():
    raw = TRACKER.read_bytes()
    newline = '\r\n' if b'\r\n' in raw else '\n'
    text = raw.decode('utf-8').replace('\r\n', '\n')
    if FIELDS_NEW.split('\n')[0] in text and SUMMARY_NEW.split('\n')[0] in text:
        print('BUG-132_tracker_root_cause: already present; nothing written')
        return
    for anchor in (SUMMARY_OLD_START, SUMMARY_OLD_END, STATUS_OLD, FIELDS_START, FIELDS_END):
        count = text.count(anchor)
        if count != 1:
            print(f'BUG-132_tracker_root_cause: ABORT, nothing written. Anchor found {count} times: {anchor[:70]}', file=sys.stderr)
            sys.exit(1)
    start = text.index(SUMMARY_OLD_START)
    end = text.index(SUMMARY_OLD_END) + len(SUMMARY_OLD_END)
    text = text[:start] + SUMMARY_NEW + text[end:]
    text = text.replace(STATUS_OLD, STATUS_NEW)
    start = text.index(FIELDS_START)
    end = text.index(FIELDS_END)
    text = text[:start] + FIELDS_NEW + text[end:]
    temporary = TRACKER.with_name(TRACKER.name + '.patch-tmp')
    temporary.write_bytes(text.replace('\n', newline).encode('utf-8'))
    os.replace(temporary, TRACKER)
    print('  Bug Tracker.md: 3 hunk(s)')
    print('BUG-132_tracker_root_cause: applied')


main()
