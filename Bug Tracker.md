# Bug Tracker — VOID HORIZON

Contract: see `AGENTS.md` → "Bug Tracker.md contract". IDs are never reused.

**Next free ID: BUG-002**

## Open bug summary

| ID | Severity | Status | Title |
| --- | --- | --- | --- |
| BUG-001 | Low | Open | `make_icon.py` usage/output path does not match its location |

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
