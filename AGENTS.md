# AGENTS.md — VOID HORIZON

## Project identity and mission

**VOID HORIZON** is Jass3n1337's Windows 11 browser for the clear web.
Tagline: **Own your horizon.**

Build a daily-use browser with strong, built-in ad and tracker blocking,
responsive tabs, reliable media, and a dark VOID identity. Brave is the owner's
current clear-web browser and the practical comparison baseline.

This is a separate project from the I2P-native Void Browser and MyVibesRadio.
Normal clear-web HTTPS browsing belongs here. Do not reuse their profiles,
proxy assumptions, host policies, credentials, or source without review.
Handle `.i2p`/`.onion` addresses explicitly: explain that they require a separate
network/browser; never send those addresses to a clear-web search engine.

This file governs Codex and Claude Code equally. Work autonomously within the
requested scope. Deliver running, tested milestones, keep documentation current,
and leave a precise handoff for the next agent.

## Owner rules — mandatory

1. **NO HEREDOC.** No shell heredocs, Bash here-strings, or PowerShell
   here-strings in commands, generated scripts, examples, or documentation.
   Use the patch tool, checked-in scripts, normal quoted strings, arrays of
   lines, or structured file-write APIs. Prefer readable files to huge one-liners.
2. Target **Windows 11** first. Give copy-paste-friendly PowerShell commands.
   Paths with spaces must work. Do not assume WSL, Bash, or administrator rights.
3. Use repository-local Git identity only:

   ```powershell
   git config --local user.name "jass3n1337"
   git config --local user.email "53981802+trilogydg503@users.noreply.github.com"
   ```

   Never modify global identity. Configure these inside the actual project
   repository, then verify their effective values.
4. Track every discovered product defect in **`Bug Tracker.md`**.
5. Update **`README.md`** whenever behavior, setup, controls, commands,
   architecture, limitations, or verification changes.
6. Make local commits along the way, after coherent, verified milestones.
   Do not save the entire session for one giant final commit.
7. Maintain **`HANDOFF.md`** for future Codex ↔ Claude Code sessions.
8. No paid API keys, hosted backend, account, subscription, telemetry, or cloud
   sync is required for core browsing and blocking.
9. Protect the owner's files and existing edits. No destructive Git resets,
   force pushes, profile wiping, silent imports, or unsolicited publishing.
10. **Audio is King.** Browser effects and lifecycle changes must not disrupt
    user-started audio/video or create ghost playback.

## Start of every session

Read this file completely, then `README.md`, `Bug Tracker.md`, `HANDOFF.md`,
and `CLAUDE.md` if present. Read relevant design notes and nested `AGENTS.md`
files before editing their areas.

Inspect Git status, branch, recent commits, actual source, dependency lockfile,
available toolchain, and the current test/build baseline. Report important
documentation/code discrepancies and preserve unrelated changes. The running
code and reproducible evidence determine current behavior; document corrections
instead of treating old notes as proof.

For a greenfield repository, initialize Git only inside the intended project
directory, set the local identity, create the required docs and `.gitignore`,
and establish the first implementation plan. If the required docs are missing,
create them without inventing history. An absent `CLAUDE.md` is not a blocker.

When the user requests inspection only, do not edit or commit. When implementation
is authorized, complete inspection and proceed without a redundant permission
question. Ask only for a material decision the existing context cannot resolve.

## Architecture: prove the foundation first

Default prototype: **TypeScript + a supported stable Electron release**, using
**WebContentsView** for website tabs and a separate local browser interface.
Evaluate **`@ghostery/adblocker-electron`** as the initial maintained blocking
engine. Verify current APIs, maintenance, licensing, and supported filter
features from upstream documentation before installation. Pin resolved versions
in a lockfile; do not copy stale package names or version numbers from memory.

This is a starting architecture, not a claim of Brave-level security or blocking.
Before substantial UI work, build an architecture spike proving remote-content
isolation, first-request blocking, cosmetics, multiple tabs, private sessions,
popups, and media. Record actual capabilities and gaps in
`docs/ARCHITECTURE.md`. If a required capability cannot be implemented safely,
document the blocker and assess another maintained embedding approach before
building more features on it. Avoid starting a Chromium fork by default.

Keep clear boundaries:

| Area | Responsibility |
| --- | --- |
| Main process | Tab/session lifecycle, navigation policy, permissions, downloads |
| Trusted UI | Address bar, tabs, bookmarks, settings, Shield controls |
| Website views | Untrusted page content; no privileged application interface |
| Horizon Shield | Filter engine, policy, scoped exceptions, explainable events |
| Profile storage | Versioned settings, bookmarks/history, migrations |
| Diagnostics | Bounded local evidence, redacted export, no telemetry |

Choose a small maintainable UI stack; keep privileged modules typed. Prefer
focused modules over a giant main file. Derive live tab state from browser
events, not guesses or repeated full-page injections.

Electron's `webRequest` hooks have a single active listener per event. Centralize
ownership; adding diagnostics or header logic must not replace blocker hooks.
Use a documented integration point or one coordinated policy pipeline. Test
this explicitly. Dispose views, webContents, event handlers, and timers correctly.

## Horizon Shield — the flagship feature

### Blocking behavior

- Default **Balanced** mode blocks ads and tracking with reviewed lists such
  as EasyList/EasyPrivacy. **Strict** adds supported optional annoyance filters.
  **Off for this site** is an explicit, visible, reversible exception.
- Use a mature filter parser/engine, not a small collection of hostname regexes.
  Block matching requests before transmission and implement supported cosmetic
  rules. Document the difference between network blocking and hiding content.
- Evaluate scriptlet support separately. If enabled, use audited engine-provided
  mechanisms with narrowly defined privileges. Lists must never gain Node,
  filesystem, shell, or app IPC capabilities. Never execute arbitrary downloaded
  code as part of updating filter lists.
- Attach protection before any page navigation, including restored tabs,
  newly created tabs, popups, and private sessions. Ship a licensed baseline
  so a fresh install can block without first fetching lists.
- Verify subframes, redirects, workers/service workers, WebSockets, caches,
  and other engine-specific paths. A top-level-page demo is insufficient.
  Document coverage gaps rather than claiming universal interception.
- Use proper URL parsing and public-suffix-aware site matching. Do not confuse
  `example.com` with `example.com.attacker.test`. Separate network-rule
  exceptions, cosmetic exceptions, and user-approved site overrides.
- Never silently disable the blocker to repair a website. Offer an explicit
  scoped exception and a clear route to restore protection.
- No acceptable-ads program, paid allowlist, or hidden advertising exception.

### Updates and reliability

- Provide manual and scheduled updates, source attribution, enabled-list
  controls, last successful update time, and honest update/error status.
- Fetch approved sources over HTTPS with bounded size, timeouts, limited
  retries/backoff, validated redirects, and parser compatibility checks.
- Build updates off the browsing hot path, validate, then replace active data
  atomically. Retain the last known-good data for rollback.
- A failed download, malformed list, or corrupt cache must not silently turn
  protection off. Use the working cache or bundled baseline. If neither can
  initialize, show the error and require an explicit user choice before browsing
  without protection. Do not hang indefinitely on startup.
- Track provenance/licenses for bundled lists and engine assets. No automatic
  fetching of arbitrary subscriptions embedded in downloaded list metadata.

### Controls and truthfulness

The toolbar Shield button opens a compact panel with actual protection state,
per-site mode, observed blocked requests, active lists, and exception controls.
Expose a bounded local request inspector for diagnosing breakage. Show matching
rule/list where the engine supports it; mark unavailable information honestly.

Define counters: per-tab navigation count versus session total. Never duplicate
events or label estimated bytes as measured savings. No invented threats,
fingerprint scores, or marketing percentages. Annoyance filtering and automatic
cookie-consent handling must be tested separately; hiding a dialog is not consent
rejection. Do not auto-click acceptance buttons.

YouTube/Twitch/server-inserted ads, anti-blocking changes, DRM, and unsupported
filters may need separate investigation. Never promise all ads on every service
are blocked or full Chrome extension compatibility.

## Browser security and privacy requirements

- Keep the Chromium runtime current. Arbitrary-web browsing has a broader
  exposure than a single-site desktop app; track runtime upgrades as maintenance.
- Remote pages use `nodeIntegration: false`, `contextIsolation: true`,
  `sandbox: true`, and `webSecurity: true`; never use insecure launch flags
  or global certificate bypasses to fix compatibility.
- Remote content cannot call trusted UI IPC, read local files, execute commands,
  or control other tabs. If a cosmetic-filter preload is required, audit it and
  expose no general-purpose bridge to the page.
- Validate every privileged IPC sender/frame and payload, check bounds/types,
  and bind tab operations to ownership. Serve trusted UI through a restricted
  local application protocol with a suitable CSP and bounded asset paths.
- Treat page titles, URLs, favicons, filenames, downloads, and imported settings
  as hostile input. Keep the real URL visible and prevent browser-UI spoofing.
- Parse address input predictably. Prefer HTTPS; make HTTP and certificate
  failures clear. Require explicit user action for insecure fallback. Route only
  supported schemes. Never pass arbitrary page input to `shell.openExternal`.
- Mediate popups and external-protocol launches; deny unsolicited ones and prompt
  for supported user-initiated actions. New contents inherit isolation and Shield
  protection before navigation.
- Explicitly handle both permission requests and permission checks. Default deny;
  offer origin-specific user controls for supported camera, microphone, location,
  notifications, clipboard, and device permissions. Include embedded origins.
- Private windows use separate ephemeral sessions. Keep their cookies, storage,
  history, permissions, exceptions, and detailed diagnostics out of persistent
  profiles. Explain that saved downloads remain and private mode does not hide
  traffic from websites, the network, or an ISP.
- Aim to block third-party cookies using supported, verified runtime controls.
  Test partitioning/storage behavior. If unavailable, label it unsupported rather
  than showing a working switch. Do not emulate it by indiscriminately stripping
  cookie headers and breaking logins.
- No background browser telemetry, ad/rewards system, unsolicited prefetching,
  browsing-history upload, remote diagnostics, or remote UI assets. Disclose
  filter-update and any explicitly enabled update/security-service requests.
- Make search provider configurable. Address-bar suggestions default off; typed
  text must not be sent to a provider before submission without explicit opt-in.
- Do not advertise anonymity, fingerprint resistance, phishing protection,
  encrypted DNS, or VPN protection without implemented and verified mechanisms.
- Do not change Windows proxy/DNS/default-browser settings silently or share
  Brave's profile. Imports are explicit and begin with bookmarks, not passwords.
- Downloads need clear source/name/progress, cancel/retry, safe path handling,
  and explicit open actions. Never auto-run downloaded executables. Do not strip
  Windows origin/security metadata; verify packaged download handling.
- Profiles stay in the platform app-data directory, outside the repository.
  Use versioned schemas and atomic writes, with backup before migrations.
  Never put passwords/tokens in plaintext settings; defer password storage until
  a separately reviewed OS-backed design exists.
- Cap logs and retention. Redact credentials, tokens, query strings, and private
  browsing details from exported diagnostics; let the user preview an export.

## Daily-use behavior and VOID design

Deliver tabs, address/search bar, back/forward/reload/stop, bookmarks, history,
find in page, zoom, downloads, settings, and recoverable normal-session restore
in coherent phases. Preserve standard shortcuts, keyboard navigation, readable
focus rings, copy/paste, and Windows window behavior. Address bar editing must
not fight page navigation events.

Use obsidian surfaces, emerald/cyan accents, restrained chrome, crisp typography,
and the supplied `void-horizon.ico`. The visible identity is **VOID HORIZON**;
the protection feature is **Horizon Shield**. Keep controls understandable.
Avoid expensive full-screen effects, fake scanlines, autoplay sound, unreadable
contrast, or dramatic security claims. Respect reduced motion and Windows DPI.

Audio is King: do not reload playing pages when settings/lists/theme change.
Background audio/video, fullscreen, tab switching, suspend/resume, and normal
window minimization must behave predictably. Sleeping tabs exclude active media,
downloads, and relevant user activity. Do not restore private tabs or auto-start
media after a restart. Keep unsaved-form and before-unload behavior usable.

## Implementation phases

| Phase | Deliverable and exit evidence |
| --- | --- |
| 0 — Foundation | Docs, local Git identity, architecture spike, isolated content and first-request blocking tests |
| 1 — First usable build | Multi-tab browsing, navigation/shortcuts, Shield, scoped exceptions, basic downloads, Windows launcher |
| 2 — Privacy and persistence | Private sessions, permission controls, normal-profile bookmarks/history/restore, safe filter updates and recovery |
| 3 — Daily-driver polish | Find/zoom, media/fullscreen, download manager, imports, accessibility/DPI, bounded diagnostics, measured performance |
| 4 — Release readiness | Packaged Windows verification, dependency/runtime review, license notices, documented gaps and update/rollback strategy |

Choose and complete the next coherent slice; do not implement every phase at
once. Each milestone needs working behavior, appropriate verification, updated
docs, a commit, and a handoff. Do not call an early prototype a secure Brave
replacement. No daily-driver recommendation until the relevant gates pass.

## Verification that matters

Use deterministic local HTTP/HTTPS fixtures on multiple origins, with an explicit
test-only localhost configuration. Test actual server-observed requests, not only
mocked counters. Never weaken production TLS or sandbox policy for fixtures.
Use the framework's supported Electron automation where applicable, plus manual
Windows checks that automation cannot establish.

Required coverage as features land:

- A cold-load blocked request never reaches the fixture; allowed content loads.
  Repeat for restored/new tabs, popups, redirects, frames and private sessions.
- Cosmetics actually hide matching elements; exceptions restore intended content
  and stay scoped. Strict mode does not silently become global Off.
- Adding request-inspector/header logic cannot overwrite network protection.
- Failed/oversized/malformed list updates and corrupt caches preserve usable
  rules; fresh offline installs initialize the bundled baseline.
- Untrusted pages cannot reach Node, app IPC, local files or privileged UI,
  including through frames/popups/protocol navigation.
- Private storage is isolated and gone after the last private window closes;
  do not claim disappearance based only on a hidden history panel.
- Tab open/close/reopen, background playback, fullscreen, stop→play, suspend/wake,
  crash recovery, downloads, permissions and unsaved forms behave correctly.
- Settings/bookmark migrations are recoverable; hostile imports and filenames
  cannot inject UI or escape approved paths.
- Repeated tab creation/destruction has no accumulating handlers/timers/views.
  Record startup time, memory, tab responsiveness and blocking overhead against
  a named environment. Compare Brave only with documented versions/settings.

Run typecheck, lint, meaningful relevant tests, and build after code changes.
Use clean dependency installs when needed to verify reproducibility. Record exact
commands and outcomes. Distinguish automated PASS, manual PASS, NOT RUN, and
BLOCKED. If Windows execution is unavailable, say so; a successful cross-build
does not prove the app launches on Windows. Never fabricate test results.

## Bug Tracker.md contract

Create `Bug Tracker.md` if absent. Use monotonically increasing `BUG-001` IDs.
Allocate from the highest existing ID and recorded next-ID counter; never reuse
an ID. Keep closed entries and update the next free ID when allocating.

Each bug records: title, severity, status, discovered date, environment/build,
reproduction steps, expected/actual behavior, evidence, affected files, root
cause when known, fix, verification, and fixing commit(s). Use statuses **Open**,
**Investigating**, **Fixed — awaiting verification**, **Verified/Closed**, and
**Blocked**. Keep a compact open-bug summary at the top.

Log defects before or alongside their fix. Add useful regressions for security,
blocking, persistence, and lifecycle bugs. Close only after the relevant evidence
exists. Distinguish upstream limitations from app bugs and feature requests.
Do not put private browsing data or credentials in bug records.

## README.md contract

Keep README useful to the owner: current implemented features and limitations,
Windows prerequisites, exact install/dev/test/build commands, launch/shortcut
instructions, controls, profile location, Shield modes/lists/updates, privacy
behavior, permissions/downloads, architecture overview, troubleshooting, and
links to Bug Tracker and HANDOFF. Keep planned features visibly separate.

Document required filter/runtime maintenance and licensing attribution. Do not
describe an inactive toggle as protection. Update setup after dependency or build
changes. Include how to launch the packaged app and where the `.ico` is consumed.

## Local Git workflow

Use `git status` and inspect diffs before work and before every commit. Stage
specific intended files; avoid blanket staging in a dirty tree. Never commit
profiles, browsing history, downloads, logs with personal data, credentials,
`node_modules`, or generated installers. Commit dependency lockfiles and curated
source assets, including the project icon.

Use focused commits such as `feat: initialize isolated browser tabs`,
`feat: add Horizon Shield filter recovery`, or `fix: BUG-004 preserve media on
tab switch`. Include associated docs and regressions in the milestone.
Do not alter prior commits, discard user edits, or push without authorization.

Record fixing hashes in the tracker after the implementation commit; include
that record in the next documentation/handoff commit. Avoid self-referential
commit-hash churn. If commits are blocked by configuration or hooks, preserve
the work and report the actual blocker rather than claiming a commit happened.

## Codex ↔ Claude Code handoff

`AGENTS.md` is the shared working contract; `HANDOFF.md` is current session state.
`CLAUDE.md`, when present, is additional context. Resolve contradictions openly;
do not let stale Claude/Codex notes override these owner rules. If useful, create
a short CLAUDE.md entry pointing to AGENTS.md and the shared docs instead of
duplicating the entire contract. Preserve historical notes.

At session end and after a major milestone, update HANDOFF with:

- Current date, branch, latest implementation commit, and working-tree state.
- What actually changed, key files, and decisions/reasons.
- Exact verification commands/results and any untested environment.
- Open bug IDs, next free ID, upstream gaps and known blockers.
- Profile/test-fixture safety notes; no private data or secrets.
- The next concrete task, acceptance criteria, and how to reproduce it.

Include user edits left untouched. Never imply a dirty tree is clean. Before
the final handoff commit, record the current implementation HEAD; state that the
handoff itself is included in the ensuing docs commit instead of trying to put
that commit's own hash inside itself. The next agent rechecks Git at startup.

End user-facing sessions with a concise report of delivered behavior, validation,
commits, remaining material limits, and the next recommended step. Do not leave
the owner with an unexplained plan when the requested work can be completed.

## Upstream references — verify before implementation

- [Electron security](https://www.electronjs.org/docs/latest/tutorial/security)
- [WebContentsView](https://www.electronjs.org/docs/latest/api/web-contents-view)
- [Session APIs](https://www.electronjs.org/docs/latest/api/session)
- [WebRequest listener ownership](https://www.electronjs.org/docs/latest/api/web-request)
- [Ghostery Electron blocker](https://github.com/ghostery/adblocker/tree/master/packages/adblocker-electron)
- [EasyList project and licensing](https://easylist.to/)

These references describe upstream capabilities, not a completed implementation
or a security certification. Keep dependencies, capability evidence, and this
contract aligned with the code as the project develops.
