# HANDOFF — VOID HORIZON

## 2026-10-10 — Session 1 (Claude Code): Phase 0 foundation + architecture spike

- **Branch:** `main` (no remote; nothing pushed)
- **Latest implementation commit:** `cc49408` feat: Phase 0 spike - isolated tabs with Horizon Shield
  (this handoff ships in the docs commit after it)
- **Working tree:** clean after the handoff commit. Ignored: `node_modules\`, `out\`, `test-results\`.
- **Local identity:** `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com` (repository-local, verified).
- **Environment:** Windows 11 Pro 10.0.26300; Node 24.19.0; npm 11.17.0; Git 2.55.0.windows.3;
  Python 3.14.7. Electron 44.7.0 (Chromium 152.0.7977.130, Node 24.21.0).

### What changed

1. `bee7ad6` Foundation: Git init, `.gitignore`, README, Bug Tracker, HANDOFF, ARCHITECTURE,
   icon assets (owner-supplied; untouched).
2. `cc49408` Spike: TypeScript + Electron + `WebContentsView` + Ghostery engine.
   - `src/main/shield/`: `ghostery.ts` (only import point; undoes the import's
     security-warning side effect), `shield.ts` (decisions), `pipeline.ts` (sole
     `webRequest` owner, observers), `cosmetics.ts` (validated CSS-only IPC)
   - `src/main/profiles.ts`: protected normal/private sessions
   - `src/main/tabs.ts`: tab lifecycle, gesture-gated popups, navigation policy
   - `src/main/navigation-policy.ts`, `permissions.ts`, `hardening.ts`, `main.ts`
   - `test/fixtures/server.ts`, `test/spike/run.ts`, `test/unit/*`

### Key decisions (reasons in `docs/ARCHITECTURE.md`)

- **`ElectronBlocker.enableBlockingInSession` is not used.** It registers webRequest
  hooks directly and global, unvalidated IPC, and it runs scriptlets. The pipeline
  calls the engine instead.
- **TypeScript is pinned to 6.0.3**, not 7.0.2: `typescript-eslint` 8.71.1 supports only `<6.1.0`.
- **`@types/node` is pinned to 24.x** to match Electron's embedded Node 24.21.0.
- **Popups** become tabs via `createWindow`, which keeps `window.opener`. They need real
  input on the opener within 5 s.
- **Fixtures** use `*.localhost` hostnames (Chromium's native loopback), so there are no
  browser flags and no TLS changes.

### Verification (exact commands)

| Command | Result |
| --- | --- |
| `npm run typecheck` | automated PASS |
| `npm run lint` | automated PASS |
| `npm run build` | automated PASS |
| `npm run test:unit` | automated PASS, 9/9 |
| `npm run test:spike` | automated PASS, 77/77, 0 INCONCLUSIVE (3 consecutive runs) |
| `npm ci` then `npm test` | automated PASS (clean-install reproducibility; Electron binary lazily downloaded) |
| Launch `electron .` | smoke PASS: window "VOID HORIZON" opened; closed by script |
| Window/taskbar icon rendering, DPI | NOT RUN (manual) |
| HTTPS fixtures | NOT RUN (no trusted local test cert yet) |
| Media fullscreen, suspend/resume, video | NOT RUN |

### Bugs

- Open: **BUG-001** (Low): `make_icon.py` documented path/output root is wrong. It needs owner sign-off to fix.
- Next free ID: **BUG-002**. No app defects were found in the spike. Upstream limitations are
  recorded in `docs/ARCHITECTURE.md` → "Known gaps".

### Safety notes

- The spike writes a temporary profile to `%TEMP%\void-horizon-spike-*`. The next run deletes it.
- `npm start` uses `%APPDATA%\VOID HORIZON` (created during the smoke launch; contains no
  browsing data beyond `about:blank`).
- `npm start` has **zero filter rules**. Nothing in the app may present it as protection.
- No secrets, profiles, or logs are committed.

### Doc/code discrepancies found

- `assets/icons/make_icon.py` docstring says `tools\make_icon.py`; it lives in `assets\icons\` (BUG-001).
- `CLAUDE.md` patching rule targets "existing source files". Everything this session was
  new, so it was written with Write/Edit; no patch scripts exist yet in `tools\patches\`.

### Next task (recommended): Phase 1a — trusted browser shell

Build the trusted UI as a separate `WebContentsView` served from a restricted app protocol
(`void://`) with a strict CSP. Add a typed IPC layer that validates sender frame and payload,
an address bar with predictable input parsing (HTTPS preferred; `.onion`/`.i2p` explained, never
sent to search), a tab strip, back/forward/reload/stop, and standard shortcuts.

Acceptance criteria:
- UI IPC rejects calls from website tabs and subframes (automated test).
- The real URL is always visible, and page titles/favicons are treated as hostile input.
- Spike suite stays 77/77, and the hook-ownership guard still passes.
- README/ARCHITECTURE/HANDOFF updated; focused commit.

Then **Phase 1b**: bundled licensed EasyList/EasyPrivacy baseline (offline first run),
Balanced/Strict/Off-for-this-site, Shield panel with honest counters, HTTPS fixture, and
derive the rule source context from the initiating frame instead of the referrer.

Reproduce the baseline: `cd "C:\Void Horizon"; npm ci; npm test`
