# VOID HORIZON

**Own your horizon.** A Windows 11 browser for the clear web with built-in ad and
tracker blocking (**Horizon Shield**).

> **Status: Phase 1b in progress — real Horizon Shield baseline.** Tabs, address/search
> and navigation controls work, and `npm start` blocks ads and trackers with bundled,
> hash-verified **EasyList + EasyPrivacy** lists, offline from first launch. Not yet:
> list updates, Balanced/Strict modes, per-site exceptions, the Shield panel and
> counters. This is a development preview. Daily-driver and Brave-replacement gates
> have not passed.

## Implemented (spike level, verified by automated tests)

- Separate trusted local UI with a restricted `void://browser/` protocol, CSP,
  sandboxed preload and sender/frame/payload/ownership-validated IPC
- Tab strip, new/close/switch tabs, live titles/loading/audio state; hostile titles
  rendered as text, with the actual URL displayed separately from editable input
- HTTPS-preferred address parsing, explicit HTTP, submission-only search using
  DuckDuckGo or Bing (selectable; resets to DuckDuckGo on restart)
- `.onion`/`.i2p` address explanation; never submitted to clear-web search
- Back, forward, reload, stop and keyboard shortcuts; unsaved-page Stay/Leave prompt
- Icon-backed development desktop launcher, without an installer or admin rights

- Website tabs as sandboxed, context-isolated `WebContentsView`s with no Node access
- Horizon Shield network blocking (Ghostery engine) attached to every session before
  its first navigation. Covers subresources, subframes, redirects, WebSockets and
  service-worker fetches. `$third-party`/`domain=` rules are judged against the
  requesting document's origin, not the page-controlled referrer.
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

Shield panel with per-navigation/session counters, Balanced/Strict/Off-for-this-site
modes and scoped exceptions (rest of Phase 1b); list updates with last-known-good
rollback (Phase 2); request inspector, downloads, bookmarks/history/session restore,
permission prompts, find/zoom and packaging. Phase 1c brings basic downloads. Phases
are defined in `AGENTS.md`.

## Windows prerequisites

- Windows 11
- Node.js 24 and npm (developed on Node 24.19.0, npm 11.17.0)
- Git
- Python 3 (only for checked-in source patch scripts; not needed to launch)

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
| `npm run build` | Clean `out\`, compile main/preloads and browser renderer |
| `npm run test:unit` | Address/command/navigation policy and hook-ownership tests, after a build |
| `npm run test:spike` | Electron end-to-end spike against the local fixture server, after a build. Opens a window for about a minute. |
| `npm run test:shell` | Real Electron shell regressions against local fixtures, after a build |
| `npm test` | Build + unit + spike + shell |
| `npm start` | Build and open the browser shell. Pass a URL: `npm start -- https://example.com` |
| `npm run launcher:desktop` | Build and create `VOID HORIZON.lnk` on the Windows Desktop |
| `powershell -NoProfile -ExecutionPolicy Bypass -File test/launcher/run.ps1` | Verify a fixture shortcut, launch it and close its window normally (after build) |

Spike results are written to `test-results\spike-results.json` (git-ignored). The spike
uses a temporary profile under `%TEMP%\void-horizon-spike-*`; the next run deletes it.
Shell tests use their own fresh `%TEMP%\void-horizon-shell-*` profiles and leave them
for inspection; they do not touch the normal profile. Results and the rendered shell
preview are in `test-results\` (ignored). Fixtures are HTTP on `*.localhost` only;
trusted HTTPS fixtures remain a Phase 1b task.

## Launch and controls

Use `npm start`, or double-click **VOID HORIZON** on your Desktop after creating the
launcher. The shortcut runs the compiled local build directly, uses the supplied `.ico`,
and handles `C:\Void Horizon` with spaces. Run `npm run build` after source changes.
It depends on this repository and `node_modules`; it is not a packaged app. The script
refuses to overwrite an existing shortcut. To move the repository, explicitly remove
the old shortcut and recreate it from the new location. No terminal appears on launch.
There is no packaged executable or packaged launch command yet.

| Shortcut | Control |
| --- | --- |
| Ctrl+L / Alt+D | Focus and select address |
| Ctrl+T / Ctrl+W | New / close current tab |
| Ctrl+Tab / Ctrl+Shift+Tab | Next / previous tab |
| Ctrl+1…8 / Ctrl+9 | Numbered tab / last tab |
| Alt+Left / Alt+Right | Back / forward |
| Ctrl+R / F5 | Reload |
| Escape | In the address bar, the first Escape discards an edit; otherwise Escape stops a loading page |

Enter submits an address/search. No typed text is sent before submission; suggestions
are off and have no opt-in switch yet. Bare domains use HTTPS; HTTP requires typing
`http://`. There is no automatic insecure fallback or certificate bypass. HTTP is
marked “Not encrypted”. Search-provider changes and tab switching do not reload media.
Closing a playing tab stops its contents; no sleeping tabs or auto-restored media exist.

## Profile location

`npm start` uses Electron's default user-data folder, named after `productName`:
`%APPDATA%\VOID HORIZON` (verified), outside the repository. The normal profile is the
`persist:horizon` partition. Private profiles are in-memory only.
Private windows have no user-facing command yet; private isolation is tested by the
spike only. There are no bookmark/history/restore/settings files yet. Saved downloads
would remain on disk; private mode cannot hide traffic from websites, networks or ISPs.
Permissions remain default-deny except gesture-gated fullscreen/sanitized clipboard
write; no camera/microphone/location prompts or grant controls yet. Third-party-cookie
blocking is unsupported/unverified; no working switch is advertised.
Downloads still use Electron defaults: no managed progress/cancel/retry/open UI yet.
Do not treat that behavior as a completed safe-download feature.

## Horizon Shield (current state)

- Engine: `@ghostery/adblocker-electron` 2.20.1 (MPL-2.0).
- Lists: **EasyList + EasyPrivacy**, bundled unmodified in `assets\filters\`. Exact
  versions, upstream commits and SHA-256 hashes are in `assets\filters\PROVENANCE.json`;
  attribution and licence are in `assets\filters\NOTICE.md`. Loading is local only:
  no network request is made at startup. Automated tests use a small test-only fixture
  list instead.
- Startup verifies every list's SHA-256 before use. If a list is missing, modified or
  unparsable, VOID HORIZON shows an error with **Quit** (default) or **Browse without
  protection**. In the second case, the toolbar shows **Horizon Shield · OFF** in red
  for the whole session. Protection is never silently dropped.
- Toolbar: **Horizon Shield · On · EasyList + EasyPrivacy**; the new-tab page shows the
  list date.
- What it does: network blocking cancels matching requests before they are sent
  (including subframes, redirects, WebSockets and service-worker fetches). Cosmetic
  rules hide matching elements in the top-level page with CSS. `$third-party`/`domain=`
  rules use the requesting document's origin.
- What it does not do (yet): `$redirect` rules block instead of substituting a
  harmless stub (Electron refuses the stub), so a few sites may break where a stub
  was intended. Scriptlets (`##+js`) and extended selectors (`#?#`) are not run.
  There are no cosmetics inside iframes.
- **Updating the lists** (maintainer step; the browser never updates them itself yet):

  ```powershell
  python tools\update_baseline.py
  git diff --stat -- assets/filters
  npm test
  ```

  Then commit `assets\filters\*` together. Never hand-edit a list; its hash check
  would fail and Shield would refuse to start protected.
- Modes, per-site exceptions, counters and scheduled updates are not implemented.

## Project icon

`assets\icons\void-horizon.ico` is multi-resolution (16, 20, 24, 32, 40, 48, 64, 96,
128, 256 px; verified). It is used by:

- the main window icon (`src\main\browser-shell.ts`, also the spike window) — **in use now**,
- the Windows packager `icon` setting — planned (Phase 1),
- the desktop shortcut — **in use now** (`scripts\create-desktop-launcher.ps1`).

The generator and preview are deleted in the incoming owner working tree; those
changes are preserved. The `.ico` is unchanged. Do not regenerate it without approval;
BUG-001 retains the historical generator issue.

## Troubleshooting

- **"Electron failed to install correctly"**: delete `node_modules\electron` and run
  `npm ci`, then `npm run setup:electron`.
- **Spike shows FAIL or INCONCLUSIVE**: read the detail line under each check and
  `test-results\spike-results.json`. Don't treat INCONCLUSIVE as a pass.
- **Tests report `spawn EPERM`**: child-process execution was blocked by the execution
  environment. Run the same commands in a normal PowerShell terminal; this is not a
  passing test result. Electron suites open real Windows windows.
- **Page fails to load**: check the actual URL and connection. HTTPS failures have no
  bypass; no automatic switch to HTTP occurs. Browsing-error UX remains limited.

## Current verification

Windows 11 Pro 10.0.26300; Node 24.19.0; Electron 44.7.0 / Chromium 152.0.7977.130.
Typecheck, lint and build pass; unit tests **24/24**, architecture spike **87/87**
(0 INCONCLUSIVE), and shell checks **20/20** pass. The production app was launched
and its toolbar read back as "Horizon Shield · On · EasyList + EasyPrivacy" (UI ready
in ~0.75 s, including hash checks and list parsing). Shell automation checks
IPC rejection, tab ownership, hostile titles, address drafts, Escape handling, per-tab
status messages, first-request protection with test-only rules, keyboard commands,
navigation, background audio/close and window close during last-tab close. One
intermittent shell hang is under investigation (BUG-004). Native
unsaved-page dialog appearance, desktop/taskbar icon appearance, DPI, fullscreen,
suspend/resume, HTTPS fixtures and packaged download security metadata remain NOT RUN.
The desktop shortcut's target, quoted arguments and icon path are verified by readback;
the launcher test also confirms overwrite refusal, actual Windows launch and normal
close/exit. The requested shortcut was created on the owner's Desktop.

## Project documents

- [`AGENTS.md`](AGENTS.md): the shared Codex ↔ Claude Code contract (wins on conflict)
- [`CLAUDE.md`](CLAUDE.md): Claude Code working habits
- [`HANDOFF.md`](HANDOFF.md): current session state and the next task
- [`Bug Tracker.md`](Bug%20Tracker.md): defects
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): architecture, spike evidence, gaps

## Licensing notes

Ghostery adblocker packages are MPL-2.0 and are used unmodified from npm. EasyList and
EasyPrivacy are bundled unmodified under their dual licence (GPLv3+ or CC BY-SA 3.0+),
attributed to "The EasyList authors (https://easylist.to/)". See
`assets\filters\NOTICE.md`. Review the licence choice before any public release.
Keep Electron's Chromium runtime current and review dependency advisories before
release. Phase 1b's baseline adds no npm dependencies and does not change the lockfile.
No telemetry, cloud sync, remote UI assets, filter-update traffic or paid services are
required or
implemented. Submitted searches and explicitly visited sites make network requests.
