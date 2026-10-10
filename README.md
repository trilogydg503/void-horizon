# VOID HORIZON

**Own your horizon.** A Windows 11 browser for the clear web with built-in ad and
tracker blocking (**Horizon Shield**).

> **Status: Phase 0 — Foundation.** There is no usable browser yet. This repository
> holds the project contract, documentation, icon, and (once committed) the
> architecture spike. Do not use it for daily browsing.

## Implemented

Nothing user-facing yet. See `docs/ARCHITECTURE.md` for the spike's verified
capabilities and gaps.

## Planned (not implemented)

Multi-tab browsing, Horizon Shield (Balanced/Strict/Off-for-this-site), private
windows, permission controls, bookmarks/history/session restore, downloads, and
filter-list updates with last-known-good rollback. Phases are defined in `AGENTS.md`.

## Windows prerequisites

- Windows 11
- Node.js and npm (developed on Node 24.19.0, npm 11.17.0)
- Git
- Python 3 (only for the optional icon generator)

No administrator rights, WSL, paid API keys, or accounts are needed.

## Project icon

`assets\icons\void-horizon.ico` is multi-resolution (16, 20, 24, 32, 40, 48, 64, 96,
128, 256 px). It will be used by:

- the `BrowserWindow` icon (main process),
- the Windows packager `icon` setting,
- the desktop shortcut.

`assets\icons\make_icon.py` generated it (needs `numpy` and `Pillow`). Do not
regenerate the icon without owner approval; see BUG-001 for a path issue in that
script.

## Project documents

- `AGENTS.md`: the shared Codex ↔ Claude Code contract (wins on conflict)
- `CLAUDE.md`: Claude Code working habits
- `HANDOFF.md`: current session state and the next task
- `Bug Tracker.md`: defects
- `docs/ARCHITECTURE.md`: architecture and the spike's verified capabilities
