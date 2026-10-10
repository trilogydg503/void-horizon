# HANDOFF — VOID HORIZON

## 2026-10-10 — Session 2 (Codex): Phase 1a trusted shell + desktop launcher

- **Branch:** `main`; nothing pushed.
- **Latest implementation commit:** `4300625` — feat: add Phase 1a trusted browser
  shell and desktop launcher. This final handoff/hash record is included in the ensuing
  documentation commit; that commit's own hash is intentionally not embedded here.
- **Working tree:** incoming owner deletions of `assets/icons/make_icon.py` and
  `assets/icons/void-horizon-preview.png` are preserved, unstaged. They will remain
  dirty after our commits. Rechecked after `4300625`: those are the only remaining
  owner changes. The `.ico` is unchanged. Generated builds/results ignored.
- **Local identity:** `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`, set and verified
  repository-locally. Sandbox `.git` writes required escalation; no global changes.
- **Environment:** Windows 11 Pro 10.0.26300; Node 24.19.0; npm 11.17.0;
  Electron 44.7.0 / Chromium 152.0.7977.130. No dependencies or lockfile changes.

### Delivered behavior and decisions

- `src/main/browser-shell.ts`, `ui-protocol.ts`, `ui-ipc.ts`, `ui-preload.ts` and
  `src/ui/`: local VOID chrome, tab strip, address/search, back/forward/reload/stop,
  standard shortcuts and live browser event state. Remote pages retain all isolation
  flags and use their own protected profile. The UI session is ephemeral and separate.
- `src/shared/browser.ts`: typed state/commands and strict payload parsing. UI IPC
  requires the registered contents, its main frame and the exact trusted document;
  IDs belong to that shell. Website IPC, other frames and malformed calls are rejected.
- `src/main/address.ts`, `navigation-policy.ts`: HTTPS preference, explicit HTTP,
  submission-only DuckDuckGo/Bing search and special-network rejection/explanation.
  Search choice is session-only. Drafts survive page events; actual URL stays separate.
- `tabs.ts`: optional chrome inset, live event callbacks, input shortcuts,
  beforeunload-aware close and disposal. No reload on switch/provider change. Stay
  preserves a tab; Leave destroys it. Destruction removes entries and closes audio.
- `scripts/create-desktop-launcher.ps1`: no-admin development `.lnk` using the supplied
  icon, quoted root and local Electron binary. Refuses overwrites and verifies readback.
  **Created `VOID HORIZON.lnk` on the owner's Desktop.** This depends on the checkout;
  packaged app/installer remains planned. Test shortcut launch/normal exit also passed.
- Main/preloads build as CommonJS; browser renderer builds as ES module under `out/ui/`.
  Python patch script/plan retained at `tools/patches/phase1a.py` and `.json`; final plan
  is consolidated against `cc49408`, atomic per file and idempotent (zero-change rerun
  verified). `capture_phase1a.py` is a preparation tool, not an app dependency.
- Production Shield still has **zero real lists**, explicitly shown in UI and README.
  No pretend active mode/toggle/counters, no list updates or downloads UI added here.

### Exact verification and evidence

| Command/check | Result |
| --- | --- |
| `npm run typecheck` | automated PASS, main and UI configs |
| `npm run lint` | automated PASS |
| `npm run build` | automated PASS |
| `npm run test:unit` | automated PASS, 12/12 |
| `npm run test:spike` | automated PASS, 77/77; 0 FAIL, 0 INCONCLUSIVE |
| `npm run test:shell` | automated PASS, 17/17 |
| `npm test` | automated PASS, build/unit/spike/shell; final extra CSP/destruction checks then passed in targeted shell rerun |
| `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/create-desktop-launcher.ps1 -Destination test-results` | automated PASS, test shortcut creation/readback |
| `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/create-desktop-launcher.ps1` | PASS, requested Desktop shortcut created/read back |
| `powershell -NoProfile -ExecutionPolicy Bypass -File test/launcher/run.ps1` | automated PASS, creation, readback, overwrite refusal, actual launch and normal close/exit |
| `python tools/patches/phase1a.py` | PASS, consolidated plan rerun reports 0 files changed |
| `git diff --check` | PASS |
| `test-results/shell-preview.png` | Rendered capture inspected: readable VOID chrome and honest no-lists notice |
| Native beforeunload dialog appearance, shortcut/taskbar icon rendering, DPI | NOT RUN manually |
| HTTPS fixture, fullscreen/video, suspend/resume, packaged downloads/metadata | NOT RUN |

The first sandboxed `npm test` was blocked by Node `spawn EPERM`; the same tests pass
with child-process access outside that sandbox. Expected CSP/IPC rejection messages in
shell output are negative-control evidence, not test failures. The shell harness keeps
the app alive until asynchronous destruction assertions and JSON reporting complete.

### Bugs, limits and safety

- Open **BUG-001**: legacy generator path bug; generator is absent through owner
  deletion, preserved without restoration/regeneration. No new approval gate is inferred.
- **BUG-002** special-network navigation and **BUG-003** beforeunload/close lifecycle
  are Verified/Closed with regressions. Next free ID: **BUG-004**.
- Upstream gaps remain: top-frame cosmetics only, disabled scriptlets, referrer-derived
  network source context. Fix source context in 1b; keep pipeline hook ownership intact.
- Spike uses its existing `%TEMP%/void-horizon-spike-*` fixture profiles. Shell uses
  fresh `%TEMP%/void-horizon-shell-*`, retained for inspection. No owner-profile wipes.
  Launcher smoke used normal `%APPDATA%/VOID HORIZON` with `about:blank` only.
- Real lists/modes/exceptions/updates, managed downloads, private-window controls,
  bookmarks/history/restore and packaging are pending. No daily-driver claim.
- Documentation discrepancy corrected: prior README advertised a generator/prerequisite
  that is absent in the incoming tree. Historical Session 1's “clean” claim applies
  to its session only; current owner deletions remain dirty.

### Next concrete task — Phase 1b: operational Horizon Shield

Bundle a licensed reviewed EasyList/EasyPrivacy baseline with provenance and offline
initialization. Add honest Balanced/Strict/Off-for-site panel, scoped exceptions and
defined per-navigation/session counters without replacing pipeline listeners. Derive
request source from the initiating frame. Add trusted local HTTPS fixtures without
weakening production TLS. Acceptance: offline cold loads block server-observed requests;
cosmetics/exceptions are scoped; every new/private/popup tab stays protected; failed
initialization never silently presents active protection; shell/media regressions pass.
Keep safe scheduled/manual updates and atomic cache recovery in Phase 2 unless needed
to make that baseline reliable. Phase 1c: basic safe downloads. Packaging/icon installer
verification remains later; the development desktop launcher is delivered now.

Reproduce: `cd "C:\Void Horizon"`, `npm ci` when reinstalling dependencies, then
`npm run typecheck`, `npm run lint`, `npm test`; launcher test follows a build.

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
