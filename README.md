# VOID HORIZON

**Own your horizon.** A Windows 11 browser for the clear web with built-in ad and
tracker blocking (**Horizon Shield**).

> **Status: Phase 0 — Foundation (architecture spike complete).** This is not a usable
> browser yet. It has no address bar or tab UI, and **no real-world filter lists are
> bundled, so `npm start` blocks nothing**. Do not use it for browsing.

## Implemented (spike level, verified by automated tests)

- Website tabs as sandboxed, context-isolated `WebContentsView`s with no Node access
- Horizon Shield network blocking (Ghostery engine) attached to every session before
  its first navigation. Covers subresources, subframes, redirects, WebSockets and
  service-worker fetches.
- Cosmetic element hiding (CSS only, top-level frame only; no scriptlets)
- A single policy pipeline owning all `webRequest` hooks, so diagnostics cannot replace
  blocking
- Private profiles: in-memory, isolated cookies, cleared on dispose
- Popups: unsolicited ones denied; user-initiated ones open as tabs with `window.opener`
  kept
- Navigation policy: website tabs cannot navigate to `file:`, `chrome:` and similar
- Default-deny permissions (except fullscreen and gesture-gated clipboard write)

Details, evidence and gaps: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Planned (not implemented)

Browser UI (address bar, tabs, Shield panel), Balanced/Strict/Off-for-this-site modes,
a bundled licensed EasyList/EasyPrivacy baseline with updates and last-known-good
rollback, request inspector, downloads, bookmarks/history/session restore, permission
prompts, find/zoom, packaging and a desktop shortcut. Phases are defined in `AGENTS.md`.

## Windows prerequisites

- Windows 11
- Node.js 24 and npm (developed on Node 24.19.0, npm 11.17.0)
- Git
- Python 3 (only for the optional icon generator)

No administrator rights, WSL, paid API keys, or accounts are needed.

## Setup and commands (PowerShell, from the repository folder)

```powershell
cd "C:\Void Horizon"
npm ci
npm run setup:electron   # optional: Electron 44 otherwise downloads its binary on first launch
```

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript check (no output files) |
| `npm run lint` | ESLint with type-aware rules |
| `npm run build` | Clean `out\` and compile |
| `npm run test:unit` | Unit tests (navigation policy, hook-ownership guard), after a build |
| `npm run test:spike` | Electron end-to-end spike against the local fixture server, after a build. Opens a window for about a minute. |
| `npm test` | Build + unit + spike |
| `npm start` | Build and open the spike window. Pass a URL: `npm start -- https://example.com` |

Spike results are written to `test-results\spike-results.json` (git-ignored). The spike
uses a temporary profile under `%TEMP%\void-horizon-spike-*`; the next run deletes it.

## Profile location

`npm start` uses Electron's default user-data folder, named after `productName`:
`%APPDATA%\VOID HORIZON` (verified), outside the repository. The normal profile is the
`persist:horizon` partition. Private profiles are in-memory only.

## Horizon Shield (current state)

- Engine: `@ghostery/adblocker-electron` 2.20.1 (MPL-2.0)
- Lists: **none bundled yet.** The automated spike uses a small test-only fixture list.
- Modes, per-site exceptions, updates: not implemented

## Project icon

`assets\icons\void-horizon.ico` is multi-resolution (16, 20, 24, 32, 40, 48, 64, 96,
128, 256 px; verified). It is used by:

- the main window icon (`src\main\main.ts`, also the spike window) — **in use now**,
- the Windows packager `icon` setting — planned (Phase 1),
- the desktop shortcut — planned (Phase 1).

`assets\icons\make_icon.py` generated it (needs `numpy` and `Pillow`). Do not
regenerate the icon without owner approval; see BUG-001 for a path issue in that script.

## Troubleshooting

- **"Electron failed to install correctly"**: delete `node_modules\electron` and run
  `npm ci`, then `npm run setup:electron`.
- **Spike shows FAIL or INCONCLUSIVE**: read the detail line under each check and
  `test-results\spike-results.json`. Don't treat INCONCLUSIVE as a pass.

## Project documents

- [`AGENTS.md`](AGENTS.md): the shared Codex ↔ Claude Code contract (wins on conflict)
- [`CLAUDE.md`](CLAUDE.md): Claude Code working habits
- [`HANDOFF.md`](HANDOFF.md): current session state and the next task
- [`Bug Tracker.md`](Bug%20Tracker.md): defects
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): architecture, spike evidence, gaps

## Licensing notes

Ghostery adblocker packages are MPL-2.0 and are used unmodified from npm. Filter-list
licensing (EasyList/EasyPrivacy: GPLv3 / CC BY-SA 3.0) must be handled before any list is
bundled.
