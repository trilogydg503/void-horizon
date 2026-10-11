# VOID HORIZON — YouTube ad blocking investigation and implementation prompt

Paste this into **Codex or Claude Code inside the actual Windows VOID HORIZON repository**:

> Read `AGENTS.md` completely, then `README.md`, `Bug Tracker.md`,
> `HANDOFF.md`, `docs/ARCHITECTURE.md`, and `CLAUDE.md` where present. Inspect
> Git, source, tests, the current packaged build and the owner's recent screenshot
> before editing. Follow the repo's no-heredoc, Python patch-script, local Git,
> bug-tracker and handoff rules. Preserve unrelated owner work.
>
> **Goal:** Improve Horizon Shield so YouTube's sponsored watch-page content
> and in-player pre-roll/mid-roll ads are blocked when technically possible,
> without breaking normal video playback, sign-in, background audio, private
> sessions or Shield's first-request protection. The owner has shown a signed-in
> YouTube watch page in Strict mode with 32 blocked requests yet a Progressive
> pre-roll and sponsored panel still visible. Do not treat the counter as proof
> those ads were prevented.
>
> **First diagnose the actual gaps.** Confirm that youtube.com is not allowlisted
> and current downloaded lists are valid. Trace the app's existing Ghostery
> 2.20.1 pipeline, top-frame CSS cosmetic path, rule provenance and private
> sessions. The documented implementation disables `##+js` scriptlets and `#?#`
> extended selectors, performs no iframe cosmetics, and blocks rather than
> substitutes `$redirect` resources. Inspect current approved rules for
> YouTube-related scriptlets/selectors and establish which ones are discarded.
> Distinguish first-party player decisions, media requests, sponsored page cards
> and ads already included in a creator's video. Capture only minimal redacted
> diagnostics; never log cookies, authorization, account data, query tokens or
> full signed-in network payloads. Use an isolated test profile for diagnostics;
> keep the owner's normal profile untouched.
>
> **Compare implementation paths before choosing.** Prefer integration with
> Horizon Shield's existing policy pipeline, where every normal/private/popup
> session is already protected. A generic Chrome-store extension is not the
> default: Electron has only partial extension API support, loads unpacked
> extensions per persistent session, and cannot load one into an in-memory
> private session. Prototype an extension only if it demonstrably solves a
> specific missing capability without losing private coverage, hook ownership,
> sandboxing or validated IPC. Record the decision and tradeoffs in
> `docs/ARCHITECTURE.md`.
>
> **Implement a narrow, reviewable slice.** Start with real YouTube-scoped CSS
> and network cases supported by the existing engine. For in-player ads,
> investigate a small allowlisted set of audited scriptlet behaviors drawn from
> the existing engine's supported rules, rather than running arbitrary JavaScript
> from downloaded lists. Treat lists as data: bounds-check parameters, verify
> site/frame origin, preserve current CSP/sandbox/Node/IPC boundaries, and do not
> let untrusted pages request or configure privileged code. If a necessary
> behavior cannot work within those boundaries, record the gap and explain
> which path would be needed; do not add a brittle click-the-Skip-button loop,
> a playback-speed trick, or blanket blocking of YouTube media/API endpoints.
> Assess distribution licensing for any new bundled rules or code.
>
> **Verify in layers.** Add deterministic fixture cases for an ad decision,
> sponsored element, frame, player state transitions and a legitimate video
> control. Show blocked requests at the fixture server and distinguish CSS
> hiding from prevention. Exercise normal and private sessions, new and
> restored tabs, SPA navigation, the YouTube site exception, rollback/disabled
> lists, strict/balanced mode, tab switches, close/stop, and background audio.
> Test pre-roll and mid-roll opportunities on the real site with owner-observed
> sound and picture in both signed-in and signed-out sessions if available;
> ads may be nondeterministic, so label unavailable cases NOT RUN or
> INCONCLUSIVE. Do not automate the owner's login or copy its profile. Compare
> Brave only on the same video/account/network/time and note any differences.
>
> Do the relevant typecheck, lint, focused regressions, full `npm test`, package
> rebuild and `test:packaged` if production code changes. Update `Bug Tracker.md`
> (allocate the next actual ID, at least BUG-053 from the supplied handoff),
> README's Shield capability/limits, architecture and HANDOFF. Make focused
> local commits after verified slices, record test results and current hashes,
> and give the owner a simple reproducible manual test. Never claim universal
> YouTube ad blocking or daily-driver readiness from a single successful video.

## Why this phase exists

The supplied 2026-10-11 screenshot shows an in-player Progressive ad and a
separate sponsored card while Horizon Shield is on in Strict mode. The supplied
README/architecture state that network rules and top-frame CSS work but scriptlet,
extended-selector and iframe-cosmetic execution is disabled. This points to a
capability gap worth measuring; it does not prove which missing rule would block
that particular ad.

Electron's [extension documentation](https://www.electronjs.org/docs/latest/api/extensions)
describes partial Chrome API support and persistent-session-only extension loading.
Ghostery's [engine documentation](https://github.com/ghostery/adblocker/blob/master/packages/adblocker/README.md)
describes network filters, cosmetic styles and scriptlets as separate outputs.
Check the actual installed versions and repo code before implementing.
