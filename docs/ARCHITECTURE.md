# VOID HORIZON — Architecture

> Status: **Phase 4a unsigned Windows x64 packaging** (2026-10-11). This document records only what
> was verified, and lists what was not. It is not a security certification and
> not a claim of Brave-level blocking.

## Window placement (Claude Code, 2026-12-07, BUG-146)

`src/main/window-placement.ts` decides where a window opens; `BrowserWindows` reads the displays'
work areas from Electron's `screen` and passes `{ initial, remember }` to `BrowserShell`.

- First run: centred, `min(1280, work width)` × `min(1080, work height)`. A fixed 1280×800 left 633 px
  of page under the 132 px header on a 1440×900 screen; YouTube's Shorts player needs ≥ 632 px
  (315×576 minimum, 56 px from the top), so any smaller window cut it off.
- The normal window samples `getNormalBounds()` and `isMaximized()` on resize, move, (un)maximize,
  restore and leaving fullscreen, never while minimized or fullscreen, and hands the last sample to
  `WindowPlacementStore.remember` in its `close` handler. The store writes `<userData>/window.json`
  (schema 1, exact shape, 4 KiB cap) only when the value changed; damage is ignored, not set aside;
  a newer schema is neither parsed nor replaced.
- Next launch: the saved bounds are fitted fully inside the work area they overlap most (shrunk to it,
  grown to 640×400, moved inside). No overlap with any display → default on the primary display.
  A maximized window is created hidden at its restored bounds and then maximized (which shows it).
- Private windows cascade 24 px from the normal window (or use the saved/default placement when none
  is open), copy its Maximize state and never write.
- Not covered: a header compact enough for Shorts on work areas under ~800 px tall; per-monitor DPI
  changes while the app is closed are handled only by the fit-to-work-area step.

## Tab rearrangement (Claude Code, 2026-12-07)

Owner request: "right now each tab is static". The window's order is the insertion order of
`TabManager`'s `Map`; `TabManager.move(id, index)` rebuilds it with the tab at its new place. It loads
nothing, focuses nothing, keeps the active tab and leaves the views' stacking alone (only the active view is
visible). Everything that reads `tabs.all` follows the new order: the state's `tabs`, saved tabs and
`activeIndex` (`saveTabs` on the next publish), Ctrl+1…9 and Ctrl+Tab. The close successor is unchanged
(the last tab in the order).

- **IPC.** `{ action: 'move-tab', id, index }`, exact keys, `id` a positive safe integer, `index` a
  non-negative safe integer. The shell refuses a tab that is not this window's and `TabManager.move` refuses an
  index outside `0…length-1`. Panels stay open: a reorder changes no view stacking.
- **Keyboard.** Ctrl+Shift+PageUp / PageDown in `BrowserShell.shortcut` (website and trusted-UI
  `before-input-event`) move the active tab one place; at an end the key is consumed and nothing moves.
- **Mouse.** `src/ui/tab-drag.ts`, served as `/tab-drag.js` through the `void://` allowlist. Pointer events, not
  HTML drag and drop: no `DataTransfer`, drag image or external drop reaches the trusted UI, and a hostile title
  never becomes drag data. A left press on a tab (not its close button) becomes a drag after 6 px sideways;
  pointer capture is on the strip, which never moves (the dragged node does). The UI previews the order
  locally (`TabDrag.order`), the main process's order is unchanged until the drop sends one `move-tab`, and the
  preview holds until that answer renders. The release's click is swallowed, so a drag never selects (or loads)
  a tab; Escape, window blur, `pointercancel` or a lost capture put the tab back, and the release after Escape
  clicks nothing either. Near either end of an overflowing strip the drag scrolls it each frame. No animation
  (reduced motion needs nothing extra). Touch presses are ignored, so a finger still scrolls the strip.
- **Rendering.** The strip's DOM now follows the state order (`arrangeTabs`: minimal moves, focus restored
  without scrolling), so a move from any source shows. BUG-093's reveal also fires when the selected tab's
  index changes, except during a drag.

Not implemented: moving tabs between windows or tearing one out into a new window; touch dragging; a
screen-reader announcement of the new position. Verified by `test:shell` (real mouse input sent to the trusted
UI: preview before the drop, refusals, Escape, jitter still clicks, keys from the UI and from a website, a
playing tab and a dormant saved tab), `test:restore` (order and selection survive restart, nothing requested)
and units. Injected input goes straight to the UI's renderer, so a real cursor leaving the strip over the page
view during a drag is an owner check.

## BUG-160 regex rules the engine misreads (Claude Code, 2026-12-22)

Ghostery 2.20.1 splits a network rule at the last unescaped `$`. When an option's value is a regex containing `$/`
(`ipaddress=/…$/`, `header=x:/…$/`), it finds no options and compiles the whole line as one regex, where `|` in
`to=`/`from=` separates alternatives. `regex-rules.ts` removes such lines from the text of both engine paths. The engine does
not support those two options, so correctly read rules of this kind are dropped as well. Recheck after an engine upgrade.

## Overblocking guard for list sets (Claude Code, 2026-12-22)

`ordinary-traffic.ts` holds 70 everyday addresses (own files, other sites, country domains, widely used services). A new
engine is asked about each as script, XHR, image and stylesheet from `news.example`; nothing is fetched. Three or more
blocked samples (`OVERBLOCKING_LIMIT`) refuse the set; one or two can be a legitimate rule, and refusing good lists
would leave protection stale. It runs in `compatibilityProblem` (update, list on/off, rollback) and in `initializeShield`
for downloaded sets: saved, then previous, then bundled lists. Bundled lists are the floor and are checked by the unit
tests instead. A startup fallback changes no saved file; the next successful update replaces them.
Cost: 2–7 ms per engine measured in Node (54 ms for the first one in a cold process). Limits: it cannot see a rule that
breaks one site, or cosmetic rules that hide ordinary content.

## BUG-143 filter-list scriptlets (Claude Code, 2026-11-28)

**Owner decisions:** scriptlets on, in Balanced and Strict; rule source uBlock Origin's "uBlock
filters" (GPL-3.0, shipped unmodified as a separate list file; part 2). Bundled lists alone carry
almost none (EasyList 0, EasyPrivacy ~34, Fanboy 1 ABP snippet).

**Trust model.** A list chooses a scriptlet *name* and passes *strings*. The code that runs is a
fixed set authored for VOID HORIZON from uBlock Origin's documented behaviour (no uBO code copied),
compiled into the app: `aopr`, `aopw`, `acs`, `set`, `nowoif`, `nostif`, `nosiif`, `aeld`, `rmnt`
(+ uBO aliases, `.js` optional). Nothing is downloaded, evaluated or assembled from list text; no
Ghostery resources are loaded, and `cosmeticsFor` still drops any engine script body. `set` only
accepts constants from a fixed table (no arbitrary values). Scriptlets run in the page's main world,
so they have exactly the page's privileges: no Node, no IPC, no file access.

**Flow.**

- `HorizonShield.scriptletsFor(url)` uses Ghostery's `matchCosmeticFilters` (hostname rules,
  injection rules on). The engine applies `#@#+js(...)` and `#@#+js()` exceptions; non-excepted
  script rules go through `planScriptlets`: implemented names only, ≤ 10 args of ≤ 2,048 chars,
  ≤ 128 calls, de-duplicated; the rest are counted as unsupported.
- `cosmetics.ts` answers `horizon:scriptlets` **synchronously** (`ipcMain.on` + `returnValue`,
  always set in `finally`) with the cosmetic trust checks: registered website tab, top frame, real
  frame URL, Shield not unprotected, "Off for this site" honoured. Never on YouTube player origins:
  ad handling there stays the separate "Remove YouTube video ads" setting (BUG-128; on by default since
  2026-12-16); uBO's YouTube
  scriptlets would otherwise re-enable it silently. Part 2 widened this: `scriptletsFor` itself
  returns nothing for the whole YouTube family (`SCRIPTLET_EXCLUDED_SITES`: `youtube.com` and
  subdomains such as `music.`/`tv.`, `youtube-nocookie.com`, `youtubekids.com`), because uBO
  carries scriptlet rules for those hosts too.
- `shield/scriptlet-preload.ts` (sandboxed frame preload, top frame, HTTP(S)) calls
  `contextBridge.executeInMainWorld({ func: runScriptlets, args: [calls] })` before page scripts.
  `runScriptlets` is self-contained (unit test recompiles it from source in a fresh `vm`). Each
  call runs in its own `try`; non-configurable properties are left alone. Wrappers are `Proxy`s,
  so `Function.prototype.toString` still reports native code.

**Cost.** `scriptletsFor` ≈ 11 µs per page on EasyList+EasyPrivacy, 18 µs with uBlock filters
added (2,000 calls, Node 24.19.0, this PC). One synchronous IPC per top-level document.

**Not covered.** Other scriptlets (`no-fetch-if`, `no-xhr-if`, `json-prune`, `rpnt`, `nano-*`,
`noeval-if`, `trusted-*`, …; ~26% of uBO's rules) are ignored, not approximated. Subframes (frame
preloads run only in top frames here). ABP `#$#` snippets and AdGuard `#%#` scriptlets. `acs` sees
`document.currentScript` only (inline or `src`), so callbacks from timers/events never match.

### Part 2: the bundled, updatable uBlock filters list

- **Source:** `https://ublockorigin.github.io/uAssets/filters/filters.min.txt`, the published,
  already merged `filters.txt` (no `!#include` left to follow). GPL-3.0; shipped unmodified as
  `assets/filters/ublock-filters.txt` with the licence text `ublock-filters-LICENSE.txt` (its
  SHA-256 in `PROVENANCE.json` as `licenseSha256`, `licenseFile` naming it). Packaging copies the
  licence into the asar and `resources/filter-notices/`; the freshness and package gates require it.
- **Modes:** not `strict`-only, so Balanced and Strict both load it. It counts as an ads/tracker
  list for the "at least one must stay on" guard. The owner can turn it off in Filter lists.
- **Header format (`list-format.ts`):** `adblock-plus` (`[Adblock Plus` first, `! Version:`
  required) or `ublock` (`! Title:` first; `! Version:` if present, else `! Last modified:` in UTC
  as `YYYYMMDDHHMM`). A download or cached copy must keep the format of the copy it replaces
  (`formatProblem`), so an EasyList file without `! Version:` is still refused instead of being
  dated by its header. `tools/update_baseline.py` uses the same rule (a unit test checks both
  agree on every bundled list).
- **Updater:** `APPROVED_HOSTS` = `easylist.to`, `ublockorigin.github.io`; every redirect hop must
  stay on the starting list's own host. The test list server maps both hosts to loopback and
  throws for anything else, so tests cannot reach the internet. uBlock filters has no
  compatibility probe yet (EasyList/EasyPrivacy keep theirs).
- **`!#if`:** `loadPreprocessors: true` on the main and pop-up engines; `SHIELD_ENV` (`env_chromium`
  true; `env_firefox`, `env_safari`, `env_mobile`, `cap_html_filtering`, `cap_ipaddress`,
  `ext_ubol` false; unknown names false) is applied in the `HorizonShield` constructor, since the
  environment is not serialized with the engine. `popupFilterText` keeps the directive lines so a
  conditional `$popup` rule keeps its condition. The EasyList family has no `!#if` lines.
- **Cost (this PC, Node 24.19.0, main + pop-up engine parse):** Balanced 225 → 367 ms, Strict
  314 → 402 ms; serialized main engine 5.0 → 6.6 MiB (Balanced), 7.1 → 8.8 MiB (Strict).
  Startup builds both on the main thread, so first launch is about 0.23 s slower; updates parse
  off-thread as before.
- **Effect:** 9,657 `##+js` rules, 7,175 (74%) use an implemented scriptlet. Adult-site samples:
  pornhub 6 calls, spankbang 4, xvideos 7, xhamster 3 (6 unsupported). YouTube family: 0 by design.
  uBO's YouTube *network* and *cosmetic* rules do apply (as EasyList's do); the YouTube canary is
  the check for BUG-128's refusal.

## Engine choice review and BUG-142 procedural cosmetics (Claude Code, 2026-11-28)

**Owner question:** add Brave's engine (`adblock-rs`), AdGuard's `@adguard/tsurlfilter` or
uBlock Origin Lite next to Ghostery? Checked 2026-11-28 with `npm view` and the Electron docs:

| Candidate | Facts | Verdict |
| --- | --- | --- |
| `adblock-rs` 0.13.6 (Brave) | MPL-2.0. No prebuilt binary: `postinstall` compiles Rust (`cargo build --release`), and this PC has no Rust toolchain. Native `.node` module: needs asar unpacking and new package gates. Same EasyList data as Ghostery; Brave's edge comes from its lists, scriptlet injection and browser integration, not the matcher. | Not now: build toolchain on every build machine plus a second engine, for little gain |
| `@adguard/tsurlfilter` 6.1.0 | **GPL-3.0-only** (its `@adguard/scriptlets` dependency too); VOID HORIZON was `UNLICENSED` then (GPL-3.0-or-later since 2026-12-21). Pure TypeScript, Node ≥22; built around AdGuard's extension runtime. | Owner licensing decision first; not added |
| uBlock Origin Lite | MV3 extension built on `declarativeNetRequest`. Electron's extension docs do not list that API ("not a goal… to be perfectly compatible"), extensions cannot load into in-memory sessions (private windows), and an extension's `chrome.webRequest` loses to Electron's own `webRequest` (our single pipeline). | Not feasible in Electron |

Electron itself ships no ad-block engine; any of these would be a library or extension wired
in by us, like Ghostery. **Decision:** keep Ghostery as the single engine and close the gaps
it already supports. Ghostery 2.20.3 (2026-10-28) only optimizes regex matching; not needed
for this work.

**BUG-142 gap.** EasyList (289 lines) and Fanboy's Annoyance list (401 lines) write procedural
rules in ABP's `#?#` form (`site#?#.card:has-text(Sponsored)`, `:upward`, `:xpath`). Ghostery's
`detectFilterType` returns `NOT_SUPPORTED` for every `#?#` line, and `loadExtendedSelectors`
defaults to `false`, so all of them were dropped. The previous handoff's note that "Ghostery's
preload can evaluate them" was wrong: `@ghostery/adblocker-electron-preload` ignores the
reply and has no matcher.

**Design.**

- `shield/procedural.ts`: `proceduralFilterText` rewrites `#?#` → `##` and `#@?#` → `#@#`
  only when the prefix is a plain domain list (network rules and AdGuard `[$…]` modifiers are
  untouched). Used by `HorizonShield.fromLists` and the parse worker. `ENGINE_OPTIONS` gains
  `loadExtendedSelectors: true` (shared, so both engine paths agree; unit-tested).
- Ghostery turns each hiding rule into a marker attribute plus `[marker] { display: none
  !important }`. `cosmeticsFor` now asks for extended rules on the first (hostname) run, so
  that CSS rides with the normal cosmetic stylesheet (`insertCSS`, user origin).
- `HorizonShield.proceduralRulesFor(url)` returns hide-only `{ ast, attribute }` rules for the
  page. `boundProceduralRules` drops action rules (`:remove()`, `:style()`, …), refuses
  markers that are not `^[a-z][a-z0-9-]{0,63}$`, and caps a reply at 512 rules / 256 KB.
- `cosmetics.ts` answers `horizon:procedural-cosmetics` with the same trust checks as the
  cosmetic channel: registered website tab, top frame, its real URL, "Off for this site"
  honoured, engine `active`.
- `shield/procedural-preload.ts` (frame preload, sandboxed, isolated world, top frame and
  HTTP(S) only) asks once, then marks matches with Ghostery's own matcher
  (`@ghostery/adblocker-extended-selectors`, MPL-2.0, zero dependencies, no `eval`). A
  `MutationObserver` (childList/subtree/characterData, not attributes, so marking never
  re-triggers it) schedules re-scans at least 100 ms apart and at most every 20× the last
  pass's cost (≈5% CPU ceiling, up to 2 s).
- Sandboxed preloads can only `require` `electron`, so `scripts/bundle-preloads.mjs` (run by
  `npm run build`) inlines the matcher's five unmodified CommonJS files into the compiled
  preload. It refuses a licence change or any non-relative dependency. Its MPL source link is
  already in `assets/licenses/MPL-SOURCES.json` (the package was a shipped transitive dependency;
  now pinned directly at 2.20.1). Packaging copies it with the rest of `out/src/main`.

**Cost.** Engine parse on the bundled lists (median of 7, Node 24.19.0, this PC, measured while
native suites ran, so noisy): Balanced 195 → 200 ms, Strict 427 → 442 ms; the rewrite alone
5.5 / 14.7 ms. Serialized engine +26 KB / +54 KB. Per page: one extra IPC round trip and a
hostname lookup; matching runs only on sites that have procedural rules.

**Not covered.** Action rules (`:remove()`, `:style()`, `:remove-attr()`): skipped, Shield hides
only. Generic procedural rules (none in the bundled lists) and subframes (Ghostery's DOM
discovery is top-frame only too). `:-abp-has` / `:-abp-contains` (Ghostery has no support; not
in the bundled lists' `#?#` lines). Scriptlets stay disabled. Hiding happens after the matcher
runs, so a matching element can show briefly; it was downloaded anyway (cosmetic, not network).

## BUG-141 pop-up rules (Claude Code, 2026-11-27)

**Gap found.** Ghostery 2.20.1's network option parser has no `popup` content type; an unknown
type makes `NetworkFilter.parse` return `null`, so the whole line is dropped. EasyList's
`*_popup.txt` sections (general, third-party, specific and adult pop-up ad servers) never ran:
2,978 rules in the 2026-11-23 bundled lists (2,977 EasyList, 1 Fanboy). The pop-up gate was gesture
plus scheme only, so any click let a page open one pop-up to any web address, and pop-up documents
are main frames, which the engine never blocks.

**Design.**

- `shield/popup-filters.ts` (pure text) extracts `$popup` lines and rewrites each as a
  `$subdocument` rule: the rule's own content types are dropped, other options (`third-party`,
  `domain=`, `match-case`, `important`, `badfilter`, …) are kept, and lines with
  `csp`/`redirect`/`removeparam`/… are skipped. A rule with no address pattern
  (`$popup,third-party,domain=a|b`, "every third-party pop-up from these sites") is kept only
  when it names a positive opener site. Why `subdocument`: Ghostery's `isThirdParty` returns
  false for every `main_frame` request, which would disable `$popup,third-party`; `sub_frame`
  has no special case. Probed: block, `3p`, `domain=`, `@@` exceptions, pattern-less rules and
  serialization all behave as the lists intend.
- Each `HorizonShield` holds a second, network-only engine (`POPUP_ENGINE_OPTIONS`) built from
  the same list text: on the main thread at startup (`fromLists`) and in the parse worker for
  list updates (`ParsedEngine { main, popups }`, both serialized and transferred). The rewritten
  rules exist only there, so they can never block a real subframe (unit + native test).
- `PolicyPipeline.decidePopup(openerId, openerUrl, url)` judges the target against the opener
  tab's top-level page (as uBlock Origin does), honours "Off for this site" on the opener's site,
  notifies observers with `resourceType: 'popup'` and a negative synthetic request id, and fails
  closed on an engine error. No `webRequest` listener is added (hook-ownership unit test).
- `TabManager.handleWindowOpen` asks it after the gesture and scheme checks: a match denies the
  open (reason `shield`), so no contents are created and nothing is sent. The gesture is not
  consumed, so a real `window.open`/link the same click performs is judged on its own.
- An admitted non-blob pop-up carries `popupGuard` until it commits its first web page. Each
  main-frame `will-frame-navigate` and `will-redirect` in that window is judged too (the target
  already judged at open is skipped once). A match cancels the navigation before its request, the
  pop-up closes after the event returns, and the opener tab is activated again. This covers
  `window.open('about:blank')` followed by `w.location = ad`, and unlisted redirectors whose
  302 lands on a listed ad server.
- Counting: the Shield counter adds a refused pop-up once to the opener tab. The inspector shows
  `popup` entries; the rule is shown with `popup` again instead of the internal type.

**Cost.** Extracting and parsing the pop-up engine from all three bundled lists: median 30 ms
(min 22, max 54, 7 runs, Node 24.19.0, this PC), about 106 KB serialized. Startup builds Balanced
and Strict, so roughly twice that on the main thread before the first window.

**Not covered.** Ad domains the lists do not name. Tab-unders (the page sends itself to an ad when
its pop-up is refused). Pop-unders only a scriptlet stops (`##+js(nowoif)` style; scriptlets stay
disabled and are not in EasyList anyway). `$popunder` (uBO-only, not in the bundled lists).
Pop-ups from blob documents keep the BUG-087 policy and no guard. Keyboard-activated pop-ups go
through the same handler but have no native test.

**Verification (2026-11-27, this PC, Electron 45.5.0).** Units 381/381 (new
`popup-filters.test.ts`: rewrite rules, bundled EasyList blocks ExoClick/ExoSrv/JuicyAds/HilltopAds
pop-ups and third-party pop-ups from a pattern-less-listed adult site, allows ordinary targets, the
worker-built engine agrees). Native `npm run test:popups` 11/11, three runs before the last case
was added, one after: server-observed absence of the ad request for click-anywhere, `target=_blank`,
blank-then-assigned and redirect-hop pop-ups; the "Off for this site" case is the negative control
(same page and click, the fixture ad server receives the request). Spike 87/0/0.

## Appearance: theme and force dark (2026-11-14)

- **Module:** `src/main/appearance.ts`. Preferences schema 8 adds `theme` (`dark` default, `light`, `system`) and
  `forceDarkPages` (off). `main.ts` applies both before any window or dialog. Commands `appearance-theme` and
  `force-dark-pages` have exact shapes (`src/shared/browser.ts`) and are accepted only from the normal window while
  About is open. Private windows follow the current choice and save nothing.
- **Theme** sets `nativeTheme.themeSource`. That changes `prefers-color-scheme` for the trusted UI and every website
  live (no reload). The trusted UI's light palette is one block at the end of `browser.css`, gated on
  `(prefers-color-scheme: light) and (forced-colors: none)`, so Windows high-contrast keeps `accessibility.css`. The
  native window backdrop follows `nativeTheme` `updated`. No new UI asset or CSP change.
- **Force dark mechanism (probe 2026-11-14, Electron 45.3.2 / Chromium 156.0.8078.100, hidden windows, loopback
  pages):** Electron 45 has no API. Chromium's `--enable-features=WebContentsForceDark` had **no effect** (white
  stayed white under either theme); the Chrome-layer code that reads it is not in Electron. DevTools-protocol
  `Emulation.setAutoDarkModeOverride({ enabled: true })` through `webContents.debugger` **works**: white became
  #121212, it persisted across a cross-origin navigation (renderer swap), clearing it (`{}`) restored white at once,
  and a page declaring `color-scheme: light dark` kept its own dark design under the Dark theme.
- **Boundaries:** attached only from `TabManager.adopt` (website tabs and popups, before their first navigation),
  never to the UI view. Only that one command is sent. The session is attached only while the setting is on and is
  detached when it is turned off, unless something else attached first (test focus emulation), which is left in place.
  A main-frame navigation re-applies if the session was lost (for example, detached by DevTools). Failures are shown
  in About, never thrown at the page. Pages have no access to the session.
- **Costs and limits:** an attached DevTools session per tab while on (light overhead; not measured). Chromium's
  algorithm may recolour images/logos; that is upstream behaviour. Not verified: PDF viewer and document-viewer tabs
  under force dark, back/forward-cache behaviour with an attached session, real-world sites.
- **Runtime upgrades:** rerun `npm run test:appearance`. It reads painted pixels and fails if a light page stops
  turning dark, or a dark-aware page loses its own design. RED check: with the compiled override changed to
  `{ enabled: false }` it failed at "an open light page turns dark live" (painted rgb(255,255,255)).

## Cached document save records (BUG-122, 2026-10-28)

`BrowserShell.saveViewerCopy()` now registers each successfully placed local copy
through the main-only `DownloadManager.recordSavedCopy()`. Owner/liveness and a
regular saved file are checked; filename and actual byte count come from that
file. The entry is terminal/Completed, has no retry URL or live DownloadItem, and
uses the original redacted source/initiating origin retained by DocumentViewer.
It follows the existing bounded normal history writer and private in-memory list.
This adds no IPC, webRequest listener, remote request or extra file-content read.
Zone marking, owner-bound Save As consent, fetch-once and explicit Open in app
remain in the original path. A successfully saved file is recorded even if its
external application refuses to open. Cancel/failure/late closed-tab answers do
not create Completed rows. Previews remain cache-only. The PDF viewer's cached
Save intercept calls this same path; original-byte embedded-PDF exports already
go through the regular manager and do not get a second record.

## Download controls and history (2026-10-28)

The session's existing DownloadManager remains the only `will-download` owner.
Pause/Resume use actual DownloadItem capabilities and preserve owner checks,
destinations, Ask staging, active admission limits and terminal cleanup. There are
no new webRequest hooks or transfer implementations. Electron's range/validator
requirements can cause a resumed download to restart from zero; native tests cover
both capable and non-range fixture servers with byte-exact completion.

Only normal app startup attaches DownloadHistoryStore, before any window exists.
Private managers reject attachment. Coalesced atomic `downloads.json` writes retain
100 records for 90 days, with redacted labels, times/bytes and validated local
completed-file paths. Full retry URLs, authentication, resume metadata and original
DownloadItems never persist. Restart imports inert records with new runtime IDs
and no retry/resume capabilities; unfinished or unplaced bytes are Interrupted.
Nothing is automatically fetched or opened. Completed Reveal checks a regular file
again. Clear finished records retains files, active items and pending save recovery;
no backup preserves cleared records. Corrupt input is copied aside, future schemas
remain untouched and save-error transitions republish status. A fresh Electron
process test establishes history restoration and zero restart requests.

Since 0.1.9 (source): `flush()` skips the write when the normalized rows equal what
this run last wrote, and progressing/paused rows persist `received: 0`, so progress
ticks never rewrite the file; the first flush of a run always writes (BUG-125).
Recorded paths may be drive-letter or `\\server\share\` files; device namespaces,
dot segments, streams and folder-shaped paths are dropped on load (BUG-127). Reveal
is asynchronous: a missing file whose root still answers clears the row's path
(persisted) with an explanation; an unreachable root keeps the path and reports it
unavailable; a retained save-failed file follows `retainedAvailable()`; a row that
changed owner or path during the check is refused (BUG-126). No path is checked
until the owner clicks.

### Downloads → Open (2026-11-29, owner request)

A completed row (status `completed`, not choosing, path recorded) shows **Open**
before Show in folder. `save-failed` retained bytes are not offered: they are not
placed yet. The trusted UI sends `{ action: 'download-open', id }` (same id-only
validator as the other download actions; no path ever comes from the renderer).
BrowserShell refuses it unless that window's Downloads panel is open, then calls
`DownloadManager.open(owner, id)`:

1. `owned()` binds the row to the window; the row must still be completed with the
   same path before and after the asynchronous file check, as for Reveal (BUG-126).
   Missing → path cleared with the moved explanation; unreachable root → path kept,
   "not available right now".
2. `opensAsProgram(file)` (`src/main/download-open.ts`, pure, unit-tested) matches
   the extension after the last dot, case-insensitive, ignoring trailing dots and
   spaces as Windows does, against a fixed list built from Windows' high-risk
   attachment types and Chromium's dangerous Windows download types, plus Python,
   `.rdp`, `.wsb` and disk images (`.iso`/`.img`/`.vhd`/`.vhdx` can carry programs
   past the Internet marking). A match shows `dialog.showMessageBox`, modal to the
   window, buttons Cancel/Open with Cancel as default and cancel id, naming the file
   (control/format characters stripped) and its redacted source. While it is open the
   window's `dialogs` slot is taken, so Save As and folder pickers queue behind it
   (`pump()` runs after). Only response 1 continues, and the row is checked again.
3. `shell.openPath(file)`: Windows' default verb. Windows' own checks for
   `ZoneId=3` files (SmartScreen / security warning) are expected to apply but are
   not verified by any test here; the owner's manual check covers that. A returned
   error string goes to the row's detail.

`openPath` is now called from two files: `browser-shell.ts` (viewer Open in app) and
`downloads.ts`. `hook-ownership.test.ts` pins both, pins the single
`shell.openPath(file)` call in `downloads.ts`, and checks the program test comes
before it. Gaps: the list is a list (an unlisted runnable type opens without the
question); a file swapped on disk between the click and Windows opening it is
opened as found (local, same-user race); the packaged gate does not exercise Open
(the native suite does, with `openPath` and the dialog stubbed).

## Local bookmark address completion (2026-10-25)

October 28: normal-profile folders use bookmark schema 2 only after an edit; schema
1 loads without migration writes. The replaced valid file is backed up before the
first migration. Folder IDs survive restart; deleting a folder moves members to
Unfiled. Folder names/IDs and every new IPC payload are bounded/validated. Private
windows have neither library nor export. HTML export escapes all stored text and
uses an owner-bound native Save As, with local-path/regular-file checks and late
owner-destruction refusal. Import remains flat. Native folder/export coverage 5/5;
standard parser round-trip passes; other-browser import is not inferred from it.

The trusted renderer requests one inline URL prediction through
`horizon:complete-address`. `ui-ipc.ts` uses the same registered owner, exact main
frame and `void://browser/index.html` checks as browser commands, validates the
bounded string, and calls the window's bookmark store. Private windows have no
store and return null. Titles never participate. If no bookmark matches, history
is tried locally: while the input has no path character after the host, only site
roots (`origin/`) of eligible visits are candidates, most recent first, and an
input equal to a visited site returns null rather than a deeper page (BUG-123).
With a path character, the most recent eligible full URL prefix wins.
Deleted/cleared/expired visits cannot complete. Full bookmark lists
are still sent only while their panel is open. Lookup performs no navigation,
network, logging or disk writes. Saved HTTP(S) addresses without credentials or
separate-network names are matched by URL prefix, with case-sensitive paths.

`address-completion.ts` displays a selected suffix after ordinary text insertion
at the end of the focused address field. Per-edit generations plus current text,
caret and focus checks reject stale replies. Delete/paste/undo/composition inputs
do not request predictions. Tab changes and submit/Escape invalidate pending
replies; only typed draft text survives a tab change until explicitly accepted.
Acceptance retains the canonical saved URL for the existing navigation policy,
including a stored `www.`, scheme, port and query. The extra renderer module is
explicitly allowlisted; CSP and website preferences are unchanged.

## Native text editing (2026-10-18, BUG-089)

BUG-090 follow-up scopes `user-select: none` to trusted UI header/fullscreen
controls, buttons and selects; input/textarea/contenteditable selection remains
enabled. Welcome/panel text remains selectable. This stylesheet is served only to
the trusted interface, so website/document selection is unaffected. Current URL
copying uses the address bar. Source **765/765** and selection Windows package
**71/71** PASS, including native editing 10/10 and accessibility 85/85. The original
editing milestone counts below retain their scope.
[Selection evidence](VERIFY-SELECTION-2026-10-18.md).

`text-edit-policy.ts` maps static context-menu labels to supported native edit
actions. Keyboard shortcuts are not hooked: since BUG-092 the page receives
Ctrl+C/X/V/A/Z/Y, Ctrl+Shift+V/Z and the Insert/Delete alternatives first and
Chromium's own Windows editing key bindings run afterwards, as in Chrome (the
earlier `before-input-event` hook canceled the page's keydown). `text-editing.ts` owns one per-window controller,
attached to trusted UI and every adopted website/document/popup contents. It checks
active target and native focus, respects Chromium's context edit flags and binds
queued menu commands to live focused frame/root identity and URL. Navigation,
tab/focus changes, crashes and destruction invalidate pending actions; detach is
idempotent. The application menu remains absent and unrelated shell shortcuts stay
owned by BrowserShell. Native menus use default runtime cursor positioning.

Production dispatches WebContents Copy/Cut/Paste/Plain text/Select all/Undo/Redo;
no clipboard strings pass through UI IPC and no clipboard read/poll/storage is
added (2026-11-29 exception: the address bar's Paste and go, below). Private context menus and the indicator disclose the shared Windows
clipboard. Website clipboard-read origin controls remain independent and deny by
default. Explicit native Paste does not grant a site persistent API read access.

Main-only constructor seams replace clipboard/edit and menu actions in shared
source/ASAR tests. Additional fixture guards cancel clipboard keys and throw on
real native clipboard methods. Tests exercise native context flags, exact dispatch,
real Select all/Undo/Redo, selection/field text via an in-memory seam, cross-origin
right-clicks, stale targets, private cleanup and advancing audio. OS clipboard
format/round-trip and physical menu acceptance remain manual, not inferred from
the seam. Full source **764/764** and fresh Windows package **70/70** PASS. A separate
production-menu probe verifies real popup lifetime/native binding with clipboard
method spies. [Verification](VERIFY-TEXT-EDITING-2026-10-18.md).

**Link entries (2026-11-14).** `linkItems` in `text-edit-policy.ts` adds Open link in new tab
and a "More link options" submenu (Open link in private window, Copy link address) for links
on website pages. The menu controller gets a `LinkOpener` from BrowserShell, so pages never reach
it, and checks the same queued-target rules as the edit entries. A new tab is
`createTab({ activate: false, quiet: true })` in the same profile, then `navigate`. `quiet`
applies the restored tabs' `document-user-activation-required` autoplay policy. The private window
route is `BrowserWindows.openPrivate(input)` → `BrowserShell.open(input)`, the same as a
launch address. Copy link address is the backend's `copyText` (`clipboard.writeText`). It is
the second clipboard writer pinned by `hook-ownership.test.ts`. Measured on Electron 45.3.2:
Chromium focuses a hidden tab's new page widget about 4 ms after `loadURL`. A `focus()` call
made inside that `focus` event does not take, so BrowserShell gives focus back to the
source page one `setImmediate` later, until the user activates the new tab. The native
text-editing suite asserts this. Top-level documents are not blocked by plain network rules
(no `$document`), on this route as on any other. The suite instead asserts that an ad image
in the background tab never reaches the fixture server.

**Save link as (2026-12-17, owner request).** `linkItems` adds "Save link as..." to the submenu,
before Copy link address (Chromium's order), enabled by `isSaveableLink` (the download manager's
sources: openable web links up to 8 KiB, or `data:`/`blob:` files made by the page). The
`LinkOpener.saveLink` seam passes the menu's own tab to `BrowserShell.saveLinkAs` →
`DownloadManager.saveLinkAs`, which records a request (tab id + address, at most 16, each lapsing
after a minute) and calls `downloadURL` from that tab, so Shield sees the request. The
`will-download` handler claims the request by the item's first URL-chain address: that one
transfer takes the Ask path (staging file, owner-bound Save As titled "Save link as") whatever
the profile's Ask setting, skips the document viewer, and Retry records a new request. No new
session or `webRequest` listener. **BUG-153:** measured on Electron 45.8.0, a Shield-refused
download reaches `will-download` as `progressing` with an empty MIME type and 0 bytes, then ends
`interrupted` about 2 ms later. Such an Ask-path entry is marked `unanswered`; its Save As waits
for the first non-interrupted `updated` or for `done`, so a refused request never opens a dialog.

**Paste and go (2026-11-29, owner request).** The address bar's menu adds "Paste and go" right
after Paste. BrowserShell gives `TextEditing` an `AddressBar` (`contents` = the trusted UI,
`focused()`, `go(text)`). Chromium's context-menu parameters do not say which field was
right-clicked, so for an editable menu in the trusted UI the controller asks the UI with a fixed
script (`document.activeElement?.id === 'address'`) and shows the menu when the answer arrives.
The waiting ticket is dropped by a newer menu, a navigation, a renderer crash or a close. A
failed answer shows the plain menu. Website contents and non-editable selections never ask.
Clicking runs the backend's `readText` (`clipboard.readText`, the only clipboard reader, pinned by
`hook-ownership.test.ts`) only after the usual ticket checks. `addressPasteText` cleans the text
as Chromium's omnibox does: whitespace runs holding a line break vanish, other runs become one
space, ends are trimmed. Text over `ADDRESS_INPUT_LIMIT` (4,096, the same bound `parseCommand`
puts on `navigate`) becomes a tab message. Otherwise main sends the text to the trusted UI on the
one-way `horizon:paste-and-go` channel (the preload checks type and length). The UI puts it in the
field and runs the same `go()` as Enter, so the typed draft is dropped and `resolveAddress` applies
(HTTPS, search, `.onion`/`.i2p` refusal, control characters). Pages get no new bridge, and the text
is never logged or used as a label. The label is static. Clipboard availability comes from
Chromium's `canPaste`, so the entry can be enabled with non-text formats and then do nothing.

**Print selection (2026-12-05, owner request; plain text chosen by the owner).** Electron's
`webContents.print()` has no selection-only option, and Chromium's own selection printing needs the
user to pick "Selection" in the Windows dialog. So `printSelectionItem` (`text-edit-policy.ts`) adds a
last menu group "Print selection" for a non-editable, non-blank selection whose top frame is a web
page (trusted UI and viewer pages get none). Chromium's `selectionText` is the whole selection
(293,409 characters measured on 45.6.0); our cap `SELECTION_PRINT_LIMIT` is 262,144 UTF-16 units,
above which the entry reads "Print selection (too long)", disabled. Clicking (after the usual ticket
checks) calls the backend's `printText(owner, text)`; the native backend runs `printSelection`
(`selection-print.ts`). It escapes `& < >`, wraps the text in a fixed document (`<meta>` CSP
`default-src 'none'; style-src 'unsafe-inline'`, `white-space: pre-wrap`, title "Selection") and
loads it as a base64 `data:` URL (worst case under Chromium's 2 MiB URL limit, unit-tested) into a
`WebContentsView` in the in-memory partition `horizon-selection-print` (permissions denied;
JavaScript, images, WebGL and spellcheck off; navigation and popups refused; no preload). The view is
0×0 inside the owner window so Windows parents the print dialog to that window; it then calls
`print({ silent: false })`, removes the view and closes its contents. One selection print per window
at a time. Nothing reaches disk or logs. The Windows 11 dialog shows "This app doesn't support print
preview" (as for page Print). Native tests stub only the dialog: they print the real page to PDF and
assert isolation, inertness of hostile markup (RED: without escaping and CSP a stylesheet request
reaches the fixture) and cleanup.

## Embedded-frame blob popup admission (BUG-087, 2026-10-18)

`blob-popup.ts` separates candidate syntax from actual admission. The early
window-open handler can see a target but no initiating frame. A web-origin blob
candidate therefore stays unshown/unadopted until its first cancellable native
frame navigation. Its exact URL/session and the live initiator's top-frame identity
and web origin must match the original owned opener. Only then is a hardened
WebContentsView adopted before loading. Missing/canceled/foreign/opaque/stale
evidence is denied; no referrer, focused-frame guess, website bridge or production
internal Electron hook is used. Chromium's suppressed/noopener relationship stays
suppressed; returning null to page script does not mean the protected tab was denied.

Pending candidates consume one existing tab gesture, cap at eight per manager and
expire after five seconds. Owner/opener destruction, first-load failure or rejection
cleans temporary listeners/timers; rejected contents close outside the navigation
observer. The native/source ASAR suite shares eight checks: actual top/child/noopener,
isolation and first-request blocking, Chromium foreign-blob refusal plus native app
cancellation of an unowned frame, opaque/gesture refusal, repeated teardown, private
disposal and continuously advancing started audio. Five policy/lifecycle units pass.
Full source/package evidence and boundaries:
[BUG-087 verification](VERIFY-BLOB-POPUPS-2026-10-18.md).

Next planned feature: [text copy/cut/paste](PLAN-TEXT-EDITING.md), including standard
shortcuts, native editing menus and focused owned fields/frames. It is not delivered
by the popup repair and must not silently grant website clipboard-read permission.

## Runtime/dependency maintenance (2026-10-17)

**November 4 patch upgrade:** source pins Electron **45.2.2** (Chromium 156.0.8078.80) as app **0.1.12**, with no other
dependency or product change. The internal beforeunload emitter was rechecked against the v45.2.2 tag.
[Review and evidence](RC-0-1-12-2026-11-04.md).

**October 26 superseding migration:** source now pins Electron **45.0.0** and
prepares app **0.1.1**, authorized by the owner in place of the point-release wait.
Preload removals, screen-capture denial, ASAR I/O, popup sandbox inheritance and
the internal beforeunload emitter were reviewed against exact upstream tags.
The event remains, with the interactive veto moved to C++. Fresh source 853/853,
native/package 20/20 groups, package 75/75 and TEMP update/rollback 6/6 PASS.
BUG-110 now derives main-frame load errors from native failure events because
the observed 45.0.0 navigation promise resolved before certificate failure; TLS
refusal is unchanged. [Review and evidence](ELECTRON45-2026-10-26.md).
The 44.x and source-audit statements below describe their historical milestones.

Finalized October 18: clean install/typecheck/lint/build PASS, full source 734/734,
fresh maintenance package 52/52 with all 65 modules and 12 assets matching.

Source pinned Electron 44.9.0 (Chromium 152.0.7977.167, Node 24.22.0) and
markdown-it 15.0.3 at that milestone; since 2026-10-21 it pins the **44.9.3** security
release (same Chromium version string with backported fixes, identical beforeunload
emitter) and tldts 7.4.19 ([pre-release review](PRERELEASE-2026-10-21.md)). Tabs now
observe `render-process-gone` and show Crashed/Reload guidance (BUG-094); no automatic
reload. Runtime preferences, trusted protocols/IPC, filter hooks,
permissions and profile schemas stay unchanged. The beforeunload emitter body is
unchanged in the two inspected Electron tags; native PDF and lifecycle gates,
not that comparison alone, establish compatibility. The packaged verifier now
checks the executed companion's actual runtime version against the manifest pin.

`scripts/production-dependencies.mjs` is a packaging-only policy. It excludes
Mammoth 1.13.0's unused CLI-to-argparse edge, whose installed closure brings in the
unpatched sprintf-js advisory. Needed nested packages are copied separately rather
than recursively riding along with a parent. Staged Mammoth metadata drops its
unused CLI declaration/dependency and its CLI entry is absent; library code is
unmodified. Version/library/CLI metadata changes fail closed for review. Full
license/source notices disclose the packaging adjustment, and archive checks deny
sprintf-js/argparse 1.x and require working DOCX conversion.

No installed upstream source/metadata or lockfile dependency claim is silently
rewritten. Source `npm audit` still reports three moderate affected nodes for the
single unpatched advisory. This is an explicit release-artifact mitigation,
not an upstream fix or zero-advisory source install. Exact verification, candidate
and residual limits: [maintenance ledger](MAINTENANCE-2026-10-17.md).

## Embedded original-PDF saving (BUG-076, 2026-10-15)

Owner acceptance of the previous candidate closes BUG-072/073/075 for PDF viewing
and printing. No printer model or private-mode result was specified. BUG-076 is a
separate reproduced save problem: a no-store one-time embedded PDF produces a second
request on Save and fails when the URL has expired (`bug076-red.log`: 2 instead of 1).

`pdf-export.ts` adds fixed, checked-in behavior only to a discovered browser-created
PDF component under an owned tab. Its `ORIGINAL` save uses PDFium's `getSaveDataBlock`
API, which returns original received bytes; it never invokes the URL-saving path.
The first call uses size zero as required by Chromium's native bounds checks and
returns at most its 16,000,000-byte block limit. Further blocks are at most 4 MiB.
Total is capped at 100 MiB with stable size/nonempty/header checks, 5-second request
deadlines and a 30-second overall export limit. Main-process installation also has
a five-second deadline. Timeouts cannot accumulate repeated requests in that document;
reopen it to retry. Page departure discards late replies and revokes the local blob.

The completed PDF becomes one local capability blob inside the isolated component.
Only its exact pinned extension origin plus UUID URL, an installed live component
in those owned contents, and recorded redacted source can classify that blob as a
supported download. Website-origin policy is unchanged; no app IPC, privileged bridge,
preload or new `webRequest` listener is added. The existing download manager handles
Ask/cancel, queue/active limits, filename sanitizing, placement, NTFS marking and private
records. It skips automatic document-viewer claiming for this local save and offers no
network Retry. The normal source label identifies the original PDF with credentials,
query and fragment removed; generated documents retain their page-origin label.

The component's original `save_` operation and the trusted Download PDF action share
this behavior. Edited/annotation saves retain upstream behavior; original-copy export
does not promise annotation saving. The first PDF component in a tab is the supported
target, consistent with the existing controls. Cached viewer Save still copies its
existing file and uses its earlier interception. There is no original-URL fallback.
Temporary blocks/blob references stay in the component: at most 100 MiB of bytes plus
Blob-construction overhead, one live object URL per component, revoked after 30 seconds,
on replacement by a new save, or on departure. No app-data export cache was added.

Reviewed primary implementation: [Chromium controller](https://github.com/chromium/chromium/blob/main/chrome/browser/resources/pdf/controller.ts)
and [PDF plugin original block handling](https://github.com/chromium/chromium/blob/main/pdf/pdf_view_web_plugin.cc).
The pinned Electron 44.7.2 component's actual API shape and original bytes are verified
by native fixtures; upstream main alone is not runtime proof. Revalidate on upgrades.
Native PDF suite **22/22 PASS** covers the toolbar's own Save, trusted Download, owned
Ask/cancel, exact HTTP/POST server counts, iframe replacement, 17 MiB multi-block byte
identity, ZoneId=3, private cleanup and advancing audio. Boundary/lifetime units cover
oversize/malformed replies, concurrent work, timeout, late departure, capability
revocation and installation authority. Full source **729/729 PASS** and fresh Windows
package **52/52 PASS**, exit 0; all 65 app modules and 12 assets match. BUG-076 closed
in `ad332a6`. [Exact commands/limits](VERIFY-PDF-ORIGINAL-2026-10-15.md).

## PDF popup follow-up (Codex, 2026-10-15; native fixtures verified)

The latest source extends the original cached-document path with contextual same-origin
blob navigation and a narrow embedded PDF stream allowance. Only a UUID child whose
real parent/initiator is the exact built-in PDF component document is admitted; web
pages cannot load arbitrary extension documents. Initial blank-popup commits preserve
their existing single, time-bounded navigation grant and bind it to the first allowed
navigation. The address bar/restore policy and remote isolation flags are unchanged.

`pdf-controls.ts` discovers live browser-created component children, never page-created
controls, and executes fixed Save / loaded-controller Print actions there. Electron
hides the cached PDF's Chrome print-preview button, so clicking it was a native test
failure; dispatch now uses the component controller after 100% load. Chrome exposes native PDF
Download/Print, page Print and Ctrl+P. The initial five-second original-URL Save
reservation is superseded by BUG-076's component-byte export described above.
Cached PDF Download still copies its cached original bytes. Multi-PDF tabs address
the first component.

`DocumentViewer.claim()` now cancels observed/updated-total overflow beyond 100 MiB,
checks the done event again, deletes partial bytes and settles the waiting response with
a safe failure message (BUG-077). BUG-079 defers one cancellation to the next event-loop
turn while checking item ownership; cancelling in Chromium's progress observer caused
a native disallowed-reentrancy fatal. The real chunked-transfer rerun is clean.
BUG-078 hides Markdown-only View source for native PDFs. No request hook, downloaded scriptlet, privileged
website bridge, reload or media resume action was added.

Policy/control/lifecycle units and static ownership guards pass. The new native
`test:pdf-popups` suite passes **16/16** with approved process access: four popup
routes, rendering, original saves, print-controller dispatch, real overflow, private
disposal and background audio. Printer dispatch is stubbed; physical printing and the
owner's original site remain manual gates. The full source/package catch-up runs have
their own evidence in the latest handoff; previous blocked runs remain historical.
See [audit](AUDIT-2026-10-15.md) and [HANDOFF](../HANDOFF.md) for actual commands, packages,
new bugs and the concurrent BUG-063 changes. Historical PDF evidence below applies only
to its named builds; an embedded-frame presence check never proved page rendering.

## Page sharing (Claude Code, 2026-10-15)

Owner scope: share the current page's link (Amazon products, YouTube videos). Electron 44's
`ShareMenu` is macOS-only, so this is a trusted-UI panel.

- `page-share.ts` (pure): `shareableUrl` (http(s), no credentials, ≤8192), `shareTitle`
  (control/format characters removed, 200 chars), `cleanShareUrl` (Amazon `/dp|/gp/product/
  <ASIN>` → `/dp/<ASIN>` on an explicit list of Amazon domains; YouTube/youtu.be remove
  only reviewed `si,pp,feature` keys, preserving search/destination/embed/unknown parameters;
  all sites remove `utm_*` + a reviewed click-ID list), `mailtoLink`
  (`mailto:?subject=…&body=…`, both `encodeURIComponent`), `qrPath` (qrcode-generator 2.0.4,
  level M, byte mode, SVG path with a 4-module quiet zone; undefined when too long).
- `BrowserShell`: panel kind `share`; `ShareState` computed only while open (QR cached per
  URL). The address is always recomputed in main from the active tab (document tabs → web
  source, unloaded saved tabs → saved URL). `share-copy` requires the active owned tab and the
  open panel; variants `link|clean|title|email`; no address field is accepted from the UI.
  Clipboard: `clipboard.writeText` (Promise-based in Electron 44) in main only.
- `shell.openExternal` stays lint-banned. One reviewed exception with an inline disable:
  `openExternal(mailtoLink(target.title, target.url))`, pinned by `hook-ownership.test.ts`
  as the only call in `src/`.
- UI: Share button beside the star (the status row is at its minimum-width budget); QR drawn
  with `createElementNS` rect/path, all text via `textContent`.

Evidence: unit `page-share.test.ts` 6/6; `npm run test:share` 7/7 after BUG-085 with the clipboard and mail
handler replaced before any window exists (the suite aborts if the stub is not installed).
The added native cases share saved-but-unloaded YouTube search/redirect/embed/unknown
URLs through the actual UI/IPC; they do not contact YouTube. The shipped ASAR has
matching pure helper controls. Original pre-fix audit red and post-fix evidence stay distinct.
Final source 737/737 and clean-links package 53/53 PASS; commands/hash and boundaries:
[BUG-085 verification](VERIFY-CLEAN-LINKS-2026-10-18.md).
Manual NOT RUN: real clipboard paste, real mail client, scanning the QR with a phone.

## Document viewer parts 3–4: Markdown and DOCX (Claude Code, 2026-10-15)

New pinned dependencies (registry-checked 2026-10-15): `markdown-it` 15.0.2 (MIT, ships its
types), `mammoth` 1.13.0 (BSD-2-Clause), `dompurify` 3.4.17 ("MPL-2.0 OR Apache-2.0", used
under Apache-2.0). DOMPurify 3.4.17 was three days old; chosen over 3.4.16 for its namespace/
literal-text/`isValidAttribute` hardening (release notes reviewed; `IN_PLACE` is not used).
`jsdom` was rejected: ~20 dependencies including an HTTP client, and DOMPurify's own guidance
favours a real browser DOM. **2026-12-05 (BUG-145):** moved to DOMPurify 3.5.1 after two
`SAFE_FOR_TEMPLATES` advisories against ≤3.4.18; the sanitizer never sets that option and has no
template engine, and the 3.5 behaviour changes (`IN_PLACE`, DOM-node input, `WHOLE_DOCUMENT`,
`RETURN_DOM`, custom elements) are not used here.

- **Routing**: `.md`/`.markdown` (`text/markdown`) and `.docx` (WordprocessingML MIME).
- **Conversion** (`document-convert.ts`, only inside `document-convert-worker.ts`): a worker
  thread per document, `maxOldGenerationSizeMb` 256 / young 32, 20 s deadline, terminate on
  any outcome. Markdown: `html: false`, core rule keeps only http(s) link/image targets,
  resolving relative ones against the document's web source (none for page-generated files);
  >2 MiB is shown as text. DOCX: ≤25 MiB; `inspectZip` reads the central directory before
  any inflate (≤2000 entries, ≤128 MiB declared, ≤200× per entry >1 MiB, no ZIP64/encryption);
  mammoth with `externalFileAccess: false`. Lying declarations are bounded by the worker limits.
- **Sanitizer** (`document-sanitizer.ts`): hidden `WebContentsView`, in-memory
  `horizon-sanitizer` session with all permissions denied, `data:` page whose only content is
  `default-src 'none'`, `images: false`, navigation/window-open refused, no preload. DOMPurify
  is injected; main sends HTML via `executeJavaScript` and gets `{ html, remoteImages }`;
  counting uses an inert `<template>`. Config: HTML profile; forbids style/form controls/
  frames/object/embed/link/meta/base/SVG/MathML/template/media/dialog, the `style`, `srcset`,
  `ping`, `formaction`, `target`, `id`, `name`, `background` attributes; URIs must be http(s)
  (DOMPurify's own rule keeps `data:` only for `img`). 32 M-character input cap, 15 s deadline,
  recreated after any failure, closed at `will-quit`. It is shared by normal and private
  profiles but holds no storage or network state.
- **Display**: `renderRich` wraps the sanitized output in a reading layout; per-document CSP
  `default-src 'none'`, hashed style, `img-src data:` until **Load images**, then
  `data: https: http:` for that document only. Image requests go through the tab's session
  (Shield, private isolation). Prepared output is cached in memory per document, so reload,
  View source / View rendered and Load images never re-convert or re-request.
- Commands `viewer-source` (Markdown only) and `viewer-images` (only while images are held)
  are owner-bound like the other viewer commands.

Evidence: unit `document-convert.test.ts` (links, images, ZIP checks, DOCX, CSP) and viewer
suite 25/25 (`test-results/rich-native.log`): direct DOMPurify check against handler/
`javascript:`/SVG/MathML/frame/form/style/`noscript` mXSS payloads; Markdown raw HTML as text,
web-only resolved links, 2 images held → Load images → badge requested once, ad-host image
blocked by Shield; source toggle without requests; rendered link navigates normally; DOCX
renders read-only with the `javascript:` hyperlink dropped; zip-bomb DOCX refused; audio
continues throughout.

Packaging fix in the same milestone: `scripts/package-windows.mjs` resolved every dependency at
the top level, so nested production dependencies (now `mammoth/node_modules/@xmldom/xmldom`,
`mammoth/node_modules/xmlbuilder`, `markdown-it/node_modules/argparse`) would have been noticed
and inventoried with dev-hoisted versions. It now resolves nested-before-hoisted from each
dependent, accepts one nesting level and notices/inventories the version actually shipped
(`tools/patches/packaging-nested-deps.py`).

## Document viewer part 2: PDF (Claude Code, 2026-10-15, BUG-072)

Measured on Electron 44.7.2 / Chromium 152.0.7977.149 with throwaway probes (temp
profile, loopback, outside the repository):

| Probe | Result |
| --- | --- |
| Inline `application/pdf`, `plugins: false` | Built-in viewer renders. Electron's OOPIF PDF viewer does not depend on `plugins` |
| Same, with a copy of our subframe policy | Empty viewer: policy cancels the internal `chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/<uuid>` stream frame (BUG-072) |
| `index.html` extension frame | Created by the browser without `will-frame-navigate`; only the stream frame passes through it |
| `Content-Disposition: attachment` | `will-download`, no viewer |
| PDF from `session.protocol.handle` (plain or privileged scheme) | Renders; handler called once |
| Viewer's own Save button | Re-requests the document URL → `will-download` for that URL |

Design, keeping the owner's preferred PDFium viewer and the fetch-once/trusted-toolbar rules:

- `pdfAsDownload` (pure, `viewer-format.ts`) runs inside the pipeline's existing single
  `onHeadersReceived` listener, after Ghostery's CSP decision: a 2xx top-level http(s)
  `application/pdf` response without `attachment` gets `Content-Disposition: attachment`
  (filename parameters kept). Frames, errors and other types are untouched. Chromium then
  hands it to the download path → viewer claim → cache, exactly like part 1.
- `horizon-viewer:` serves the cached PDF as `application/pdf` (no CSP on that response; the
  viewer is Chromium's own sandboxed extension). The linking page keeps its tab.
- `isPdfViewerFrame` recognises only `chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai`;
  `TabManager` allows it only when `allowPdfViewer(tab)` — the tab's committed URL is its
  own viewer document and that document is a PDF. Every other tab keeps refusing extension
  frames (unit + native evidence).
- A download whose URL is a viewer document (the PDF viewer's Save) is offered first to
  the owner's `viewerSave`, which prevents the transfer and runs the trusted cached-copy
  save. Since BUG-122, a successful copy creates one Completed download row;
  it still makes no new request. The earlier no-row behavior was the integration gap.

Known limits: PDFs in page subframes stay blank (no grant model for embedded documents);
the PDF viewer's own Print button and our Print on a PDF tab are NOT RUN manually; the
built-in viewer's annotation/"Save with changes" path is not supported (saves the original).

Evidence: red `npm run test:viewer` on `a6d6c95` timed out waiting for a PDF document tab
(`test-results/pdf-red.log`, exit 1); green 18/18 (`pdf-green.log`) with one server request,
extension + stream frames present, Save via the viewer's own button → `doc.pdf` with
`%PDF-` and ZoneId=3, no new row/request, embedded PDF neither downloaded nor opened.

## Document viewer part 1 (Claude Code, 2026-10-15)

Plan and owner requirements: [`PLAN-DOCUMENT-VIEWER.md`](PLAN-DOCUMENT-VIEWER.md). Part 1
delivers the backbone plus plain text and "Can't preview this file"; no new dependencies.

- **Routing** (`viewer-format.ts`, pure): `viewerChoice(name, mime, total)` — extension
  first, MIME only for extension-less names, ≤100 MiB known size. PDF/DOCX/MD return
  `undefined` until their parts land, so they keep the download path.
- **Claim point**: `DownloadManager`'s single `will-download` handler validates the URL
  chain as before, then offers the item to the owner window's `viewer` callback. A
  declined claim continues unchanged into the download path (Ask mode, panel, retry).
- **Intent bound** (`tabs.ts`): one grant opens one view — a page gesture
  (`lastUserActivation`, 30 s) or `viewerGrant` set by browser-initiated navigation and
  gesture-admitted popups. Only web addresses grant (`isWebUrl`), and a navigation grant
  is spent only by a download whose URL chain starts at that navigation's URL (popups:
  their target URL). `did-navigate` clears it, so a committed page cannot later open
  views without a gesture. Per-profile cap: 16 live documents. Development findings
  (never committed, red controls kept): granting on the startup `about:blank` load let the
  download-folder suite's `fixture.txt` be claimed (`viewer1-full.log`, exit 1); a grant
  without the URL match was spent by an unrelated `downloadURL` during a pending typed
  navigation in Save As (`viewer1-full2.log`, exit 1). The viewer suite covers both.
- **Store** (`document-viewer.ts`): one `DocumentViewer` per protected profile/session.
  `claim()` reserves `<userData>/Viewer Cache/<partition>/<48-hex token><ext>` with
  exclusive creation and `setSavePath` before Chromium writes. `horizon-viewer://document/<token>`
  is served by `session.protocol.handle` in the profile's own session: Shield, permissions
  and private isolation are inherited; no webRequest hook is added (static guard in
  `hook-ownership.test.ts`). A request for a receiving document awaits completion, so the
  tab shows Chromium's loading state while the trusted toolbar shows received bytes.
- **Rendering**: escaped text in `<pre>`, at most 2 MiB read from disk; JSON ≤1 MiB
  pretty-printed. CSP header and meta: `default-src 'none'`, one hashed style, `base-uri`,
  `form-action`, `frame-ancestors` `'none'`; plus `nosniff`, `no-store`, `no-referrer`.
  Page-initiated navigations to the scheme are still refused by `isAllowedTopLevelNavigation`
  and subframe policy; only main-process `loadURL` reaches it. Tokens are 192-bit random.
- **Trusted actions** (`browser-shell.ts`): `viewer-download` / `viewer-open` / `viewer-print`
  are owner-bound tab commands. Download uses `copyDownload` (same exclusive-name and
  replace-consent rules as `placeDownload`, never removes the cache copy) into the default
  folder or an owner-bound Save As answer; `ensureInternetZone` keeps or adds `ZoneId=3`.
  Open in app saves first, then `shell.openPath` on that copy only.
- **Lifetime**: tab close/window close → `remove()` (cancel + delete); private disposal →
  `dispose()` deletes the folder and unhandles the scheme; `main.ts` clears the whole
  cache at startup and `will-quit`. Session restore saves a document tab as its web
  source (re-fetched only if the owner opens it); page-generated sources restore blank.

Known limits: inline `text/plain` responses Chromium renders itself are not routed
(no download event); CSV is shown as text, not a table; the viewer has no Find-in-JSON
tree; print uses the native dialog (automated test stubs it — manual check NOT RUN).

Evidence: `npm run test:viewer` 15/15 (`test-results/viewer1-native.log`): one server
request for a one-time CSV across view/reload/zoom/save/open/print, POST result never
resubmitted, injected script/image refused by CSP with zero beacon requests, XLSX
"Can't preview" + Download, normal path for `.exe`, gesture-less page downloads and a new
window's startup `about:blank`,
cache deletion on tab close/private disposal/exit, audible media throughout.

## Runtime upgrade to Electron 44.7.2 (Claude Code, 2026-10-15)

`electron` pinned 44.7.0 → **44.7.2** (Chromium 152.0.7977.149, Node 24.21.0); lockfile
integrity from the npm registry, binary fetched by `npm run setup:electron`. Upstream
review of `v44.7.0...v44.7.2`: v44.7.1 Linux/mouse-forwarding fixes and the Chromium
bump; v44.7.2 macOS fixes plus ANGLE/Chromium/PDFium/V8/Skia cherry-picks. Checked
against our integrations:

- Internal `-before-unload-fired` (BUG-004 close ordering): `lib/browser/api/web-contents.ts`
  and `shell/browser/api/electron_api_web_contents.cc` are byte-identical between tags.
- `utilityProcess` `login` now passes an `event` first and cancels by default;
  `session.setSSLConfig` no longer accepts TLS 1.0/1.1. VOID HORIZON uses neither.
- The removed fake geolocation provider was a test-only build flag; not used here.
- Window-creation patches changed (`can_create_window.patch`); popup admission, opener
  retention and first-request blocking pass in the spike and shell suites.

Evidence: `npm test` **631/631 PASS**, exit 0 (`test-results/upgrade-44.7.2-full.log`),
87 spike / 0 INCONCLUSIVE, beforeunload 5/5, media, HTTPS 14/14, Save As 21/21.

## Save retry after destination refusal (Codex, 2026-10-13/14, BUG-064/067)

A Windows sharing-lock fixture reproduces the owner's EPERM/default-folder completion.
The underlying owner's lock/readonly/ACL cause remains unknown. Normal writable
replacement is retained; the app does not bypass file sharing or alter ACL/attributes.
`DownloadManager.place()` now retains completed staging after a selected-destination
refusal, reports `save-failed` and relinquishes disposable staging ownership so window/
private disposal cannot delete completed retained bytes. The row displays **Save failed**,
**Save again…** and **Show retained file**, while network Retry is hidden/refused.

`download-save-again` accepts only an owned positive ID from a validated trusted main
frame and requires an open Downloads panel/live owner. A fresh owner-bound dialog
obtains destination and replacement consent. Per-window dialogs remain serialized.
Cancel/refusal preserves the file; late closed-window answers do nothing. The retained
regular-file identity is validated both before the dialog and at placement/refusal,
so a substitute is never adopted or moved. Success updates the same record and moves
the bytes/marking through existing placement, with no new network request. Private
dialogs keep `dontAddToRecent`; no private data or retry path reaches persisted storage.

Source tests cover actual server and page-generated files, native target locking,
repeated refusal, cancel/unlock/replacement, ownership, private late close, substitution
and advancing audio/document sentinel. The ASAR companion tests the same locked blob
path and marking; neither test uses owner files. Native picker answers remain stubbed.
Retained files remain on disk, but controls/records are not restored after exit. Normal
first-time invalid-answer fallback is unchanged; a retry invalid answer stays failed.

BUG-067's actual-Chromium 100-record boundary regression fails on the incoming
pruning predicate: a retained row has no disposable staging, so an open retry
dialog lost its owning entry. Pruning now excludes choosing rows and removes an
idle record instead; the original answer saves the same single transfer with its
NTFS marking and exactly 100 rows. Source Save As is 21/21 PASS. Optional hidden-
window screenshots have a three-second deadline (BUG-069); NOT CAPTURED is never
visual evidence. Folder-media continuity uses real timeupdate events across loops
and fresh audible/unpaused updates at the final check (BUG-068).

Final evidence: product `66d7b34`, harness `6994c7d`/`be16a41`; full source 631/631
PASS (192 unit + 439 native), followed by test-only remaining loop-comparison repairs
and final affected Save As 21/21 + rebuilt Windows package 50/50 PASS. All 57 shipped
app modules and 12 assets match the build. Native picker answers are stubbed;
original owner refusal/Save again acceptance remains pending. BUG-070 records the
separate existing all-pending admission gap: 100-row pruning is a soft history
target, not a hard pending-dialog limit. No production module changed after the full
source pass. Runtime remains 44.7.0; verified registry latest is now 44.7.2, requiring
the next maintenance/revalidation slice rather than claiming current pins latest.

## Default download folder and audit recovery (Codex, 2026-10-12/13)

Downloads now expose native **Change folder…** and **Reset to default**. Privileged
commands carry no path; main requires an open owned Downloads panel, obtains the
path from an owner-bound [Electron directory dialog](https://www.electronjs.org/docs/latest/api/dialog#dialogshowopendialogwindow-options),
then validates an existing writable drive-letter directory. UNC/device paths,
files and directory links are refused. Each transfer captures its original folder;
changing the preference never moves running files or changes their Save As fallback.
The picker and Save As serialize per owner; destruction invalidates late answers.

Schema 6 adds `downloadFolder: string | null`; `null` uses Windows Downloads/VOID HORIZON.
Schemas 1–5 load unchanged and are backed up before the first schema-6 write. The
512 KiB reader/writer cap includes folder/Unicode overhead, enforced before writes.
Normal startup applies the saved folder before any transfer. Valid unavailable paths
stay saved and fail visibly, without silently falling back or recreating the selected
folder. Private windows have independent unsaved choices, suppress recent-document
records and clear path/choice state on disposal; completed files remain on disk.

Audit fixes `3ddad57`: BUG-060 preserves pending confirmed history deletion and retries
all saved/corrupt copies before saving later visits. BUG-061 bounds regular UTF-8 filter
manifests at 64 KiB before reading; current/previous/rollback recovery preserves Shield.
BUG-063 was reproduced by `tools/audit-cache-reuse.mjs`. The 2026-10-15 source fix
checks existing reuse candidates with `lstat`: regular file, at most 16 MiB, and exact
incoming byte length before reading/hashing. Oversized files skip reuse and are replaced
through the existing temp/fsync/rename path. Links are never read for reuse; Windows may
refuse replacing a directory junction, in which case the update fails and current rules
remain active. No linked target is removed. This is a pre-read metadata check, consistent
with startup verification, not a defense against concurrent local filesystem mutation.
Five cache controls cover no-read rejection, valid reuse, corruption repair, real junctions
and failed atomic writes. The update/restart/rollback unit gate passes; an oversized-cache
fixture now also runs through the native panel/media flow, but execution is BLOCKED here
by the Electron sandbox ACL error. No new package or native playback result is claimed.

Catch-up supersedes that blocked BUG-063 run: `b8ab811`, all 224 units and the native
update suite 6/6 pass with approved access, including oversized-cache repair while
audio continues, restart and rollback. No ACL or sandbox flag was changed.

BUG-070 (`ab4ae0d`) separately bounds unanswered initial Save As choices to eight per
window. Admission counts completed transfers still waiting for a destination and
refuses additional items before staging/dialog allocation. Existing choices and bytes
survive. Idle refusal rows are pruned at 100 rows, while other normal/private owners
retain independent capacity. Native Save As 22/22 passes, with 105 excess requests,
intact bytes, visible refusal, recovery and continuing audio. The initial server request
may already have occurred before the download admission callback. No hot-path hook added.

The shared source/ASAR `test/download-folder/checks.ts` verifies actual bytes, NTFS
marking, file preservation, in-flight destinations, Save As ordering, migration/reopen,
failed saves, private disposal, late answers, minimum geometry and media continuity.
Picker answers are stubbed; actual native picker appearance remains NOT RUN. The
production archive still includes no fixture/test bridge. Dated audit and final gate
results are in [AUDIT-2026-10-12.md](AUDIT-2026-10-12.md) and HANDOFF.

## Listening sockets and WebRTC (Claude Code, 2026-10-12, BUG-058)

Measured with `test/sockets/run.ts` on the production source entry (Electron 44.7.0,
Windows 11 Pro 10.0.26300, fresh TEMP profile), reading TCP listeners and UDP
endpoints of the browser's own process tree (`test/sockets/endpoints.ps1`):

- **Idle** (one page loaded, 3 s settle): **0 endpoints** of any kind. The browser
  opens no listener, mDNS responder or discovery socket by itself. `npm run test:sockets`
  gates this in `npm test`.
- **A page creating an `RTCPeerConnection`** (data channel only, no camera/microphone
  request): Chromium binds **two ephemeral UDP sockets on `0.0.0.0` and `::`** for ICE
  and, in 1 of 3 snapshots, its **mDNS responder on UDP 5353 (`0.0.0.0`)**, which
  publishes the `.local` name it gave the page (the other snapshots were taken before
  the responder started). No TCP listener appears. The page receives **only an mDNS-named host candidate**
  (`<uuid>.local`), not a raw local IP address. This is Chromium's default WebRTC
  behavior, the same as Chrome/Brave defaults; VOID HORIZON sets no WebRTC IP-handling
  policy. `npm run probe:sockets` reproduces it; it is not in `npm test` because a
  wildcard UDP bind can raise the Windows Defender Firewall prompt for an executable
  path that has no rule.
- Consequence: a website using WebRTC (calls, some chat/meeting apps, or scripts
  probing WebRTC) can trigger the firewall prompt for a newly built VOID HORIZON
  executable. Denying it keeps normal browsing working; direct peer-to-peer media
  then needs a relay. This was **not** observed for the owner's production builds,
  which have no firewall rule; the owner's prompts came from test fixtures (below).
- Not established: Cast/DIAL-style discovery, media-router, WebTransport/QUIC listen
  paths and any socket a specific real site provokes. A WebRTC IP-handling setting
  (Electron `webContents.setWebRTCIPHandlingPolicy`) is an owner product decision, not
  implemented: stricter policies reduce exposure but can break calls.

**Test fixtures (BUG-058):** eight fixture servers listened on `::` (all interfaces),
raising firewall prompts for `electron.exe` and each `-fixture` package and exposing
fixtures to the network during tests. `test/fixtures/loopback.ts` now binds `127.0.0.1`
and the same port on `::1`, handing `::1` sockets to the same server. Both are
needed: Chromium tries `::1` first for `*.localhost`, and an IPv4-only fixture measured
~300 ms extra per new connection (page→subresource 674 ms vs 56 ms on `::1`), which
broke a fixed-delay private-window check in the first attempt. The TLS `FixtureServer`
keeps its original `127.0.0.1`-only bind (never a wildcard): adding `::1` made the HTTPS
suite stall in 3 of ~20 runs versus 0 of 10 IPv4-only; the cause was not isolated (BUG-059).
`test/unit/fixture-loopback.test.ts` fails on any test/script `listen` that names a
wildcard or no loopback address, and proves the helper serves and closes both addresses.

## Complete package freshness gate — 2026-10-11

Startup lifecycle follow-up (2026-10-12, BUG-056): a lock-losing secondary formerly
called `app.quit()` before readiness, which let native shared GPU cache initialization
continue during deferred shutdown. The disposable production probe reproduces this
in both source and the prior package. Only that windowless secondary now calls
supported `app.exit(0)` after forwarding. Primary close/unsaved/private/store handlers
remain in place. No storage path, GPU option, isolation flag or request hook changes.
The seven-case production startup regression checks persistent fixture storage,
server-observed blocking and complete error-free output in source/package gates.
[Method, pinned upstream evidence and limits](STARTUP-CACHE.md).

The plain Node package verifier now independently inventories all application
modules and curated assets instead of comparing 15 selected files. Actual production
ASAR matches all 56 compiled main/shared/UI JavaScript modules and 12 UI/icon/filter/
license assets. Missing/stale files or unexpected entries in app-owned roots fail
before native launch. No helper is shipped, and no browser IPC, profile, network
listener, dependency or runtime changed. Four negative-control units and actual
31/31 packaged checks PASS; full unit suite 175/175. Last full production-source
suite 586/586 remains historical for this test-only slice. Details and fresh
dependency evidence: [release audit](RELEASE-AUDIT-2026-10-11.md).

## YouTube first slice — 2026-10-11

Continuation: a fixed early top-frame player-data behavior is now implemented in
`youtube-preload.ts`. Main validates actual origin/ownership and returns one boolean
or null; the isolated preload installs a self-contained unprivileged page function
before inline scripts, with no persistent page app API. Initial global, JSON.parse
and exact same-origin Response.json/native JSON-XHR player/next paths remove only bounded recognized
ad arrays. Mode/list/exception observers update future decisions without reload;
subscriptions dispose with contents. General downloaded scriptlets remain disabled.
Timing and fixture ad-selection prevention are verified. The owner confirmed a
successful signed-in Strict attempt at 15:54 and long normal/private playback at
16:29. BUG-053 is Verified/Closed for the reported watch-page behavior. The
intermediate sync-reply timing defect is BUG-054. See the detailed
behavior limits, licensing and current validation in [YOUTUBE-ADS.md](YOUTUBE-ADS.md).
JSON-XHR continuation: typecheck/lint/build and full source **586/586** PASS.
Twelve native player cases and three additional units verify request prevention,
native getters/errors/nulls, reuse and site policy; the independent unowned native
control confirms Chromium's asynchronous response-identity behavior.
Side-by-side Windows package checks **31/31** PASS, with actual ASAR native
JSON-XHR server absence/Off controls and fifteen production-module byte comparisons.
Prior continuation results: typecheck/lint/build, full source **582/582** and rebuilt
Windows packages **31/31** PASS, including actual ASAR early-hook execution and
production module readback. BUG-054 is closed; real YouTube acceptance remains open.

See [YOUTUBE-ADS.md](YOUTUBE-ADS.md) for the actual rule audit, owner's screenshot
findings, implementation/extension/scriptlet tradeoffs, licensing and verification.
The initial investigation established that supported network/sponsored CSS exist,
but ordinary player responses can carry ads and no approved list has YouTube scriptlets.
`TabManager.adopt()` now attaches bounded HTTP(S) hostname/base frame CSS through
a fixed unprivileged CSSOM operation, with real frame/top URLs and top-site exceptions.
No changed preload, IPC, isolation flag or network-hook ownership. Frame author-origin
styles may be overridden by pages; generic frame DOM discovery remains unavailable.
Full in-player prevention and real-site manual media acceptance remain open.
Implementation `2a12004`: typecheck/lint/build PASS, full source 564/564,
rebuilt Windows package 30/30. Signed-out structural probes were INCONCLUSIVE
for real player-ad prevention. The final probe loaded a paused readyState 4 video;
neither probe started playback or establishes manual sound/picture acceptance.

## Phase 4a packaging

Current follow-up: BUG-049 history source fix (`d6c19b2`) marks startup pruning dirty
and saves it atomically, without navigation. Failed writes retain pending changes for
flush/close retry and explain possible retained disk entries. Five retention tests
and actual production-entry idle restart pass. BUG-051 fixture-only launcher isolation
passes preflight and real launch/normal close; no production launcher change. Exact
shortcut metadata/arguments are guarded before launch, and a test-only PID-bound
probe supports hidden window verification (`bbb1c64`). Full repeat **545/545** and
rebuilt-package **29/29** PASS, including actual production ASAR idle history pruning.
First full attempt failed Site permissions focus visibility at 100% (BUG-052). Cause
proven as a harness dependency on OS window activation (see "Test harness note");
fixed with test-only CDP focus emulation and a red/green regression. Full `npm test`
550/550 PASS. No product module changed.

Audit follow-up: BUG-048 source fix (`784f8e2`) binds replacement to unchanged
selected filenames; transformed collisions use exclusive numbered placement.
BUG-050 aligns bookmark/history readers and writers at 32 MiB. This covers the
5000-entry contract even at maximum URL/title lengths; the writer measures actual
serialized UTF-8 before modifying files/backups. Valid files over the former caps
now load, without interpreting arbitrary set-aside files as automatic imports.
Full source 533/533 and rebuilt-package 28/28 PASS, including Unicode library
restart and actual normalized download collisions. Production modules byte-match
compiled source. Picker answers are stubbed; native presentation NOT RUN. BUG-049
startup disk retention and BUG-051 launcher-test isolation were the next findings;
their current repairs and verification are described above.

2026-10-11 full audit of incoming `4601e9c`: current source suite 527/527 and
packaged suite 26/26 PASS again; production code/runtime unchanged. Newly reproduced
BUG-048/049/050 invalidate the earlier universal Save As consent, disk-retention and
library-write/read compatibility claims. BUG-051 is a launcher-test isolation gap.
These findings and prioritized next work are in [`AUDIT-2026-10-11.md`](AUDIT-2026-10-11.md).

Packaged privacy follow-up (2026-10-11): `test/packaged/private-storage.ts` seeds and
reads real cookie/local-storage values, IndexedDB records, Cache Storage responses
and a service worker. The same origin is isolated across normal and two private
sessions. Closing/destroying each private window precedes the production
`disposePrivateProfile()` call; a sandboxed companion-only probe then reads the
retired session and confirms those five backends are empty. Normal and other-private
data, advancing normal audio/document identity and saved private files remain intact;
session pipeline/download handlers and private download records are removed.
This applies the [Electron storage-clearing API](https://www.electronjs.org/docs/latest/api/session#sesclearstoragedataoptions)
through the existing production helper; no disposal implementation changed.
Production profile/pipeline/download modules byte-match compiled fixture counterparts.
The explicit fixture staging allowlist includes this test helper; the production ASAR
continues to reject test files. Packaged checks PASS 26/26; development private 12/12.

The packaged runtime preserves the same production `main.ts`, trusted protocol,
preloads, view isolation and coordinated Shield pipeline. An explicit staging
allowlist includes compiled app code, local UI/assets and the locked runtime module
closure. Electron's npm installer is excluded: the packaged executable supplies
the builtin Electron module. The ASAR contains no test entry or general test bridge.
Filter and bookmark workers run from ASAR without unpacking privileged code.

Pinned Electron Packager/ASAR/fuse tools produce an unsigned Windows x64 folder,
embed the supplied icon and set `asInvoker`. Archive-only loading and embedded ASAR
integrity fuses are on; RunAsNode, Node options/inspect and extra file-protocol
privileges are off. Archive contents, fuse readback and full dependency/runtime
notices are checked before launch. Versions and full validation boundaries,
including the separate native test companion, are in [`RELEASE.md`](RELEASE.md).

BUG-042 exposed concurrent Electron npm binary extraction after `npm ci`; unit
tests now install the runtime serially before starting parallel subprocesses.
Packaging tools remain dev dependencies, pinned in the lockfile. No signing,
installer, publishing, automatic binary updater or new networking service is added.

## Third-party cookie opt-in (Claude Code, 2026-10-11)

**Probe (Electron 44.7.0 / Chromium 152.0.7977.130).** A throwaway Electron script ran
against a loopback server that records received `Cookie` headers. `site.localhost` and
`embed.localhost` are cross-site: a `SameSite=Lax` cookie is never sent to the embed.

| Configuration | Frame/pixel `Cookie` | Frame sets cookie | Storage-access grant | Top-level cross-site |
| --- | --- | --- | --- | --- |
| default | `none=1` sent | yes | (already sent) | sent |
| `--enable-features=ForceThirdPartyCookieBlocking` | sent | yes | — | — |
| `--test-third-party-cookie-phaseout` | **empty** | **no** | granted, still empty | sent |

The same blocking held in an in-memory partition, and storage in the embed (local
storage) was already partitioned by default. Electron 44 exposes no session API for
third-party cookies. `storage-access`/`top-level-storage-access` exist only as
permission names, and a grant does not restore cookies under the switch.

**Decision (owner, 2026-10-11).** An opt-in, off-by-default, experimental toggle using
the switch. No per-site exceptions are claimed, and no header stripping is done.

**Implementation.**

- **Preferences:** schema 5 adds `blockThirdPartyCookies`; schema 1–4 files load it as
  off without a rewrite.
- **Launch order:** `main.ts` opens `PreferenceStore` before app ready and calls
  `applyThirdPartyCookiePolicy()` (`src/main/cookie-policy.ts`). That function refuses
  to run after ready and appends the switch when the choice is on.
- **State:** `thirdPartyCookiesBlocked()` reports this launch's real state from
  `app.commandLine.hasSwitch`.
- **IPC:** `block-third-party-cookies {enabled}` uses exact boolean parsing and needs the
  normal profile, preferences and an open Shield panel. It saves only; nothing reloads.
- **UI:** `BrowserState.cookies = {available, saved, active}`. The UI derives four honest
  statuses; private windows are read-only.
- **Maintenance:** like BUG-004's internal completion marker, the switch is a runtime
  maintenance item. `npm run test:cookies` must pass after every Electron upgrade.

**Verification.**

- Unit `test/unit/cookie-preference.test.ts`, 3 cases.
- Native `npm run test:cookies`: two launches sharing one fixture profile, off 2/2
  then on 4/4, using server-observed headers. The keyboard opt-in and opt-out never
  reload a page. The off launch proves the fixture sends cookies without the switch.
- `npm run test:instance` 6/6 covers the production launch with preferences loaded
  before ready.
- The capture `cookies-panel.png` was visually inspected.

## BUG-040 saved-permission review (Claude Code, 2026-10-11)

Granting stays bound to the live, active page (`permission-set` revalidates the owned
tab, top origin and live frames). Revoking does not need that binding. It can only
remove an existing exact `[top, origin, kind]` Allow, so it cannot widen access.

**Change path.**

- The new IPC `permission-revoke` takes exactly `{top, origin, kind}`:
  canonical-origin and kind checks, no tab ID, and extra keys are refused.
- Main requires an open Shield panel.
- `PermissionController.revoke()` refuses when the controller is disposed or the choice
  doesn't exist, then saves through the existing atomic store and notifies observers.

**UI.** Site permissions renders the sorted grant list (≤500, the store cap) with
`textContent` only. It rebuilds only when the set changes, so focus survives unrelated
publications. When a row's button disappears, the existing `PanelFocus` index recovery
moves focus to the next visible control.

**Verification.**

- Red: a native regression timed out with no list.
- Green: `test:permissions` 12/12. A keyboard Enter on Block revokes an embedded grant
  from a page that no longer embeds it; a later real camera request denies; the other
  grant stays; raw IPC with an extra field, a non-origin or a closed panel is refused.
- Unit: the IPC shape check is added to the existing permission unit test.
- Accessibility: keyboard Block with visible focus recovery at 100–200%.

## BUG-139 Web Serial chooser (Claude Code, 2026-11-24)

**Why.** Electron has no serial chooser: without a `select-serial-port` handler every
`navigator.serial.requestPort()` ends as "No port selected by the user". A probe on Electron 45.4.1 /
Chromium 156.0.8078.100 with the owner's CH340 cable (COM3) also showed that after a chooser grant,
`port.open()` asks the session's **device permission handler**. The handler is called with
`{deviceType:'serial', origin:'https://x' (no slash), device:{device_instance_id, name}}`. With
`() => false`, open fails with `NetworkError`. A permission **check** `'serial'` (with `isMainFrame`,
`securityOrigin`) comes before `select-serial-port`. No permission **request** is made.

**Design.** `src/main/serial.ts` `SerialChooser`, one per website session, owned by `PermissionController`:

- Check `'serial'`: allowed only for a tracked tab's main frame whose origin is the page origin
  (HTTPS or loopback). Embedded frames are denied even with `allow="serial"`. It does not map to a
  saved `PermissionKind`; the chooser is the consent.
- `select-serial-port`: `preventDefault()`, then route to the window that owns the contents
  (`SerialOwner`). The window refuses unless the contents is its active tab and no chooser is open.
  The request settles exactly once: Connect with a listed id, Cancel, main-frame cross-document
  navigation, `render-process-gone` or `destroyed`. The window that showed it is remembered, because a
  closing tab leaves `TabManager` before `destroyed` fires. `serial-port-added/removed` update only that
  request's list (≤64 ports).
- Grants: in memory, origin → `device:<DEVICE_INSTANCE_ID>` (or `token:<portId>` when Windows
  gives no instance id). Capped at 64 origins × 16 ports, oldest dropped. Cleared by **Block all**
  (`PermissionController.clear`), private-profile disposal and `serial-port-revoked`
  (`port.forget()`). HID and USB keep the deny-all device handler.
- The window shows it as panel kind `serial` (trusted UI raised over the page). Any other panel, tab
  change or window close cancels it. IPC: `serial-choose {request, port}` / `serial-cancel {request}`.
  Exact key sets; the port id must be listed in the live request, or the command throws and the chooser
  stays open.
- Labels are device text: control and format characters removed, bounded, rendered with `textContent`
  only. The UI lives in the existing `permissions.ts` / `permissions.css` assets, so no protocol
  route was added.

**Limits.** A grant lasts for the run and covers the origin in every tab of that profile (Chromium
persists it per origin; we don't). Open ports survive **Block all** until the page closes them.
There is no per-site "always block serial" choice; Cancel is the refusal. Bluetooth-serial and
virtual ports appear only if Windows lists them.

**Verification.** Unit `test/unit/serial.test.ts` (8, fake session). Native `test:serial`: 7 PASS
plus one hardware stage. With `--port=COM3` on the owner's cable: 8/8
(connect, open/close, origin-scoped `getPorts`, private isolation, Block all → `NetworkError`).
Since 2026-12-18 the hardware stage runs by default on **COM4** (the owner's radio, USB-C) when
Windows lists it, so every `npm test` checks it; it is NOT RUN when COM4 is absent.
`--port=COMn` must find that port; `--port=none` skips the stage.

## Phase 3l per-list Shield choices (Claude Code, 2026-10-11)

**Model.** `FilterUpdater` keeps every approved `ListRecord` (bundled or verified
download). Each record now carries the license and attribution from `PROVENANCE.json`.
A separate `disabled` name list is the owner's choice. `selectLists()`
(`src/main/shield/list-selection.ts`) is the one rule for turning records plus choices
into the records to parse:

- Unknown names are ignored.
- A choice that would leave no ads/tracker (non-Strict) list keeps all of them on,
  with a notice.
- When every Strict-only list is off, Strict is unavailable with that reason, rather
  than reported as a load failure.

`updater.catalog` exposes name, title, purpose, Strict-only, on/off, version, origin,
source URL, license and attribution to the normal window only. Private windows receive
`listCatalog: null`.

**Startup.** `main.ts` now opens `PreferenceStore` before `initializeShield`, so a list
that is off is never parsed. Startup builds Balanced/Strict from the selected records,
while `records` still returns every approved list for the updater. The cache fallback
path (damaged downloads → bundled) applies the same selection.

**Change path.** IPC `shield-list-enabled` takes an exact `{name, enabled}`: the name
must match `^[a-z0-9][a-z0-9-]{0,63}$`, and `parseCommand` rejects extra keys. Main
requires the normal profile, the updater and an open Shield panel.

`setListEnabled()` refuses synchronously, before any state change: unknown list, an
operation in progress (shared `checking` gate with checks and rollback), or turning off
the last ads/tracker list. The UI re-renders the real state after a refusal (BUG-039).

An accepted change runs the existing off-thread parse and compatibility check, applies
the set by reference (`applyEngineSet`: `replaceEngines`, then a saved Strict choice is
restored when available), then saves preferences. It reports `applied` with operation
`select`. No `webRequest` hook, session, tab or page is touched. `FilterSchedule`
ignores `select` operations, so a choice never counts as a check or failure.

**Compatibility probes.** These are now per list. EasyList must block the known ad
script (doubleclick `gpt.js`, unchanged), and EasyPrivacy must block
`google-analytics.com/analytics.js`. Both were checked against the bundled lists: each
blocks only its own probe. Fanboy has no network probe (mostly cosmetic). First-party
content must stay allowed in every engine. An EasyPrivacy update that stops blocking its
probe is refused (unit regression).

**Updates and storage.** Checks skip lists that are off. Their stored records and
manifest entries stay unchanged and are used again when the list is turned back on.
Preferences schema 4 adds `disabledLists`: at most 8 sorted, validated names. Schema 1–3
files load with every list on and are not rewritten until the next change; schema 5+
stays readonly. `baseline.ts` now also enforces the list-name pattern on
`PROVENANCE.json` names.

**Gaps and limits.**

- Lists cannot be added, and sources cannot be changed. The approved catalog is the
  bundled `PROVENANCE.json` (`easylist.to` only), and this slice adds no custom
  subscriptions.
- Cosmetic CSS already injected into open pages remains until reload, as with mode
  changes.
- Private windows snapshot the choice when they open.

**Verification.**

- Unit: `test/unit/list-selection.test.ts`, 9 cases.
- Native: `test/lists/run.ts`, 8 checks with real Electron windows, the production
  `net.request` transport against a loopback list server, and server-observed fixture
  requests. Keyboard Space toggles a list. PCM audio advances on an unchanged document.
  The suite also covers refusals, private snapshots, restart-before-first-request and
  the 640×400 minimum window.
- Packaged Windows and manual screen readers: NOT RUN.

## Phase 3k permission controls (Codex, 2026-10-11)

Each protected profile owns a `PermissionController` before any navigation. Tabs and
adopted popups register contents before loading; destruction detaches frame/crash
listeners and removes ownership. Both [Electron Session request/check handlers](https://www.electronjs.org/docs/latest/api/session)
consult the same store. Unknown capabilities/media types deny. Combined media requests
need distinct Camera and Microphone grants; approximate/precise location share Location.
There are no pending page callbacks, automatic prompts, general page bridges, request
pipeline changes, tab reloads or forced capture stops.

Grants key exact canonical `[top origin, requesting origin, capability]`, retaining
ports and denying credentials and non-HTTPS/non-loopback HTTP. The trusted boolean-only
IPC binds the active owned tab and current top origin, then checks the live frame set
again. [WebFrameMain.origin](https://www.electronjs.org/docs/latest/api/web-frame-main)
is checked against URL origin to exclude opaque/sandboxed and inherited blank/blob
contexts. Request callbacks lack a frame ID: if an opaque frame shares a URL origin
with a non-opaque frame, requests for that origin fail closed. Enumeration is capped at
64 origins; the store caps 500 explicit Allows. The UI renders origins as text.

Normal schema-1 `permissions.json` is separate from general preferences: bounded 4 MiB
strict JSON, exact keys/types, no paths/query strings/capability payloads, atomic saves
and prior-valid backup. Invalid data is retained and starts deny-only. Backup Allows
are never automatically restored, avoiding reversal of a prior revoke. Future schemas
remain readonly/deny-only. Failed saves keep run-only decisions with an explicit warning
that old choices may return after restart. Private controllers use no directory and
clear grants after every contents destruction, retaining deny handlers on Electron's
empty session. Shell observer disposal prevents dead-window publications.

Notifications with null contents cannot be attributed to an embedding page. Embedded
notification grants are refused in UI and main; null checks admit only self grants
while an owned matching top frame remains open (this can include worker checks).
Non-notification null checks deny. Device handlers and display-media callbacks remain
deny-only. Bluetooth has no selection listener; Electron's documented
[default cancels Bluetooth requests](https://www.electronjs.org/docs/latest/api/web-contents#event-select-bluetooth-device).
Active top-frame fullscreen ownership and sanitized clipboard-write policy
are preserved. Blocking revokes future requests; active capture can continue until its
tracks stop or its tab closes. This limitation is explicit in the product.

Eight unit cases cover canonical/hostile origins, exact IPC, media splitting, storage
restart/revoke/corruption/future/oversize/write failures, caps/private memory and BUG-034
asset registration and BUG-035 full-set read/write bounds. Ten native checks use actual Chromium checks/requests, synthetic
camera/microphone devices without fake consent UI, multiple real loopback origins,
embedded scoping, opaque ambiguity, display denial, popup ownership, repeated private
cleanup, normal pre-navigation load, foreign/stale/unknown owners, first-request Shield,
advancing unchanged PCM, native keyboard and minimum-size controls. Clipboard reads,
OS geolocation and notification display never run. Capture was visually inspected at
200% Windows scale. Physical devices/provider/OS privacy, manual accessibility and
packaged Windows remain NOT RUN. BUG-034's missing trusted asset map initially broke
renderer initialization; explicit module/CSS entries preserve the restricted CSP and
asset path boundary. BUG-036 disposed-frame access failed the first full media run;
guarded origin/frame reads now publish empty deny-only context during crashes. Forced
crash/navigation recovery and media fullscreen cleanup pass. Accessibility inventory
includes native summaries and adds expanded permission keyboard/focus coverage at five
scales. BUG-037 closed native details exposed child rectangles to that inventory;
explicitly hiding non-summary children while closed makes focus restoration and
geometry honest. Automated PASS: typecheck/lint/build, permission unit 8/8, native
permissions 10/10, media 13/13 and accessibility 75/75. Final full `npm test` PASS,
exit 0, 489 checks (135 unit, 87 spike / zero inconclusive, 267 other native checks).
BUG-034/035/036/037 are Verified/Closed; physical/provider/manual/packaged limits above remain.

## Phase 3j scheduled Shield updates (Codex, 2026-10-11)

`FilterSchedule` wraps the existing `FilterUpdater`; transport, approved sources,
off-thread parsing, compatibility checks, atomic cache commit and rollback are shared.
It adds no webRequest listener, tab reload, media control or downloaded-code execution.
One application timer starts only after the normal profile explicitly opts in. Default
and migrated preferences stay off; no schedule metadata is written on a fresh idle run.
Private shells receive neither the scheduler nor its saved choices/history. The normal
opt-in remains application-wide while private windows keep the application alive;
updates affect normal rules and the catalog used by newly opened private windows.
Existing private snapshots remain unchanged.

Daily success (including unchanged versions) sets the next check 24 hours later.
Failures keep working protection and retry at 1/2/4/8/16/24 hours, capped at 24 hours.
Manual checks share the same busy gate and observer-driven rescheduling. Rollback,
including a failed rollback, postpones automatic checks for a day without claiming
a successful network check. Turning off cancels future work; a check in progress finishes.
Opt-out remains usable when automatic checks are unavailable.

`ScheduleStore` uses bounded 4 KiB versioned JSON, atomic writes and a last-good backup
in `filters/schedule.json` and `schedule.backup.json`. Only last attempt/success/next
timestamps, a capped failure count and result enum are stored. Invalid/oversized fields
are copied aside before replacement and recover from backup/default timing; higher
schemas remain untouched and disable automatic work. Save errors are visible and
timing continues for that run only. Known-good filter cache recovery is independent.

Preferences schema 3 adds `autoUpdateLists`, default false. Schema 1/2 loads do not
rewrite files; first save backs up the original then writes schema 3. Schema 2 Ask/search/
mode/exceptions are preserved. Invalid opt-ins reset off with a retained original;
future preference schemas remain readonly. Exact boolean-only `shield-auto-update`
IPC is sender/frame bound and unavailable to private shells; it accepts no URL,
subscription, interval, clock or partition. Shield exposes the saved checkbox, actual
operation state, next check and last successful check; unchanged success is not a release.

The timer uses [Node setTimeout/unref](https://nodejs.org/api/timers.html); disposal
cancels it and detaches its updater observer. [Electron powerMonitor](https://www.electronjs.org/docs/latest/api/power-monitor)
suspend cancels pending work; resume/overdue startup waits a minute then checks once.
Wall-clock shifts cap future delay at a day and never enqueue missed intervals.
`will-quit` removes timer and power listeners only when quitting proceeds, preserving
the schedule if beforeunload Stay cancels an earlier quit attempt. No OS task/service
or process remains after exit. Physical suspend/resume is NOT RUN.

BUG-033 corrected `checkedAt` from download-start time to completion time, and saved-set
time is captured after validation/parsing. The regression advances an injected clock
through real loopback downloads/worker parsing and checks unchanged/updated results.
Seven new unit schedule/storage/migration/IPC cases cover opt-in silence, single timer,
busy sharing, retry cap, restart, manual/rollback, suspend/clock changes, corrupt/future
metadata, failed writes and disposal. `test/scheduled/run.ts` uses native controls and
real Electron transport, bundled rules and server-observed requests: opt-in/update,
actual blocking, unchanged playing documents/audio, malformed/503/offline recovery,
simulated power events, private snapshots, normal reopening and 640×400 controls.
Only time/power events are simulated; production IPC exposes neither override.
Minimum-window UI capture was visually inspected at 200% scaling. All fixture profiles,
cache and output stay disposable; no owner profile, browsing data or OS settings are used.
Final full-suite results are recorded in README/HANDOFF; packaging, actual power transitions,
screen readers/mixed-monitor DPI and real-service DRM remain NOT RUN.

Automated PASS: typecheck/lint/build, targeted unit 23/23, native schedule 7/7 and
full `npm test` exit 0, 466 checks (127 unit, 87 spike / zero inconclusive, 252 other
native/integration checks). BUG-033 is Verified/Closed; timing/power simulation and
manual/environment limits above remain explicit.

## Phase 3i private-window controls (Codex, 2026-10-11)

`BrowserWindows` owns one normal shell and independent private shells, each with a
new nonpersistent partition. The production toolbar and Ctrl+Shift+N invoke a strict,
sender-bound command with no partition/path/URL payload. Private shells receive no
preference, library, session-restore or list-updater store. Each starts blank with
Balanced protection, empty exceptions and default search/download choices. A private
badge/native title and fullscreen origin strip identify the context. Normal forwarded
launches reopen/reveal normal browsing, even while private windows keep running.

Protection attaches before any navigation. The current validated Balanced/Strict
engine catalog seeds each private pipeline without copying mode, exceptions, counters
or observers. Engine assets contain public rules; personal state stays scoped. Existing
private windows keep their initial catalog; updates/rollback are normal-window controls
and newly opened private windows get the new catalog. Sixteen open/closing private
windows is the admission limit. There is no private-session restore.

Private close uses the existing beforeunload path. On window closure the manager waits
for all session webContents (including popups) to be destroyed before clearing storage.
Final window-all-closed waits for cleanup and rechecks live windows before quitting.
This follows [Electron BaseWindow ownership](https://github.com/electron/electron/blob/main/docs/api/base-window.md):
window closure alone does not establish view destruction. [Session APIs](https://www.electronjs.org/docs/latest/api/session)
provide in-memory partitions and explicit storage/cache/auth/resolver clearing; Electron
retains session objects until exit. Cleanup errors show a static local error explaining
that app exit discards the in-memory session; saved downloads remain.

BUG-031 previously retained one download handler, the request pipeline and a site
exception after disposal. The failing native baseline reported `1 / true / 1` and
exited 1. Disposal now unregisters private download ownership/handlers and request hooks,
clears retained download records/folder and exceptions/observers after clearing storage.
Shield remains attached throughout asynchronous storage/service-worker/cache cleanup;
the regression issues a real blocked fixture request during cache clearing to prove it.
The same baseline reports `0 / false / 0`. Live-content disposal remains refused.

`test/private/run.ts` exercises native controls and production window ownership with
server-observed cold/popup blocks and cosmetics, cookies/local storage/IndexedDB/Cache
Storage/service-worker isolation and removal, private defaults, owner-bound IPC,
normal-file immutability, saved downloads, Stay/Leave and advancing unchanged audio,
normal reopening and six repeated force-destroy cycles. Minimum-size UI at the current
200% Windows scale is captured and inspected. Beforeunload choices are stubbed. The
test reuses a retired session only to prove storage removal; production never reuses it.
No owner profile, downloads, OS settings or credentials are used. Manual prompt appearance,
screen readers, mixed-monitor DPI, packaging, suspend/resume and DRM remain NOT RUN.
Private mode does not hide network traffic or remove saved files/origin metadata.

BUG-032 surfaced in the full-suite overlapping tab/window Stay→Leave test: tab
cancellation completed before the window's `closeAll()` continuation. The next
window-close event could be dropped as still in-flight, leaving a window alive after
Leave. Shell close commands now join the window-close completion before returning.
The regression retries immediately without an intervening renderer round-trip; concurrent
requests still share a prompt and no forced close/reload or production timeout is added.

Automated PASS: typecheck/lint/build; private suite 12/12; strengthened beforeunload
5/5 plus ten consecutive stress launches. Final full `npm test` PASS, exit 0,
451 checks (119 unit, 87 spike with zero inconclusive, 245 other native checks).
BUG-031 and BUG-032 are Verified/Closed; manual/environment gaps above remain NOT RUN.

## BUG-004 tab-close completion (Codex, 2026-10-11)

`TabManager.closeTab()` now shares one in-flight promise per tab, including overlapping
tab/window requests. The previous promise resolved inside `will-prevent-unload` on Stay,
while the renderer's dialog reply was still pending. An immediate new close joined that
pending cancellation and received no second prompt/destruction. Native fixture traces
reproduce this on cycle 0 with the original implementation; deferring that public event
one `setImmediate` still fails on cycle 2. A delay is not a completion signal.

The pinned [Electron C++ implementation](https://github.com/electron/electron/blob/v44.7.0/shell/browser/api/electron_api_web_contents.cc)
emits `will-prevent-unload` before running the dialog callback. Its
`BeforeUnloadFired` delegate emits internal `-before-unload-fired` after Chromium has
the response, only for closes (not navigations). Electron's
[JavaScript listener](https://github.com/electron/electron/blob/v44.7.0/lib/browser/api/web-contents.ts)
(both files byte-identical at [v44.7.2](https://github.com/electron/electron/blob/v44.7.2/lib/browser/api/web-contents.ts), rechecked 2026-10-15)
uses that event's `proceed` boolean to veto cancelled unloads for interactive contents.
The app observes only strict `false`, then yields out of the native callback stack
before settling Stay. Leave still settles only on `destroyed`. Cleanup removes both
transient listeners, the pending entry and any queued immediate, including owner
destruction and synchronous native-close failure. No page script, IPC privilege,
network hook, reload, play/pause/seek, production close timeout or forced close is added.

**Runtime integration limit:** the reviewed public API has no cancellation-complete
event. This internal marker is deliberately confined to `closeTab()`; it is not a
supported Electron API guarantee. Every Electron upgrade must review both upstream
sites and run `npm run test:beforeunload`, shell/media/restore and the full suite before
acceptance. There is no fallback that discards unsaved data if the marker changes.

`test/beforeunload/run.ts` exercises production tabs and trusted IPC with disposable
profiles, real loopback documents and started PCM audio. It covers 24 immediate
Stay→Leave cycles (half main, half IPC), shared concurrent closes, repeated Stay with
unchanged form/document and advancing audio, overlapping tab/window Stay and Leave,
owner destruction during close and transient listener removal. Native prompt choices
are stubbed; manual prompt appearance, packaged Windows and suspend/resume remain
NOT RUN. Typecheck/lint/build PASS; targeted suite 5/5 and ten fresh-profile stress
runs PASS (240 rapid cycles). Full `npm test` PASS, exit 0, 438 checks with zero
spike INCONCLUSIVE. BUG-004 is Verified/Closed. Exact commands are in HANDOFF.

## Phase 3h trusted HTTPS fixtures (Codex)

`test/fixtures/server.ts` accepts optional TLS material, using Node HTTPS only for
the new suite. Its HTTPS listener binds IPv4 loopback; original HTTP behavior is
unchanged. Website builders derive HTTPS/WSS URLs from the fixture, so allowed and
blocked requests use the same encrypted transport. Received requests and upgrades
are still the evidence; counters alone do not pass a check. WSS upgrades end with
403, so conversation/frame handling is not claimed.

`test/fixtures/tls.ts` generates a fresh RSA/SHA-256 CA and server leaf via Git for
Windows' OpenSSL (or `openssl` on PATH), in the suite's temporary directory. Both
expire in two days; SANs contain only site/cdn/ads/tracker.localhost. No keys/assets
are committed and no system trust store is changed. Only disposable website sessions
receive [Electron's session-scoped certificate verification procedure](https://www.electronjs.org/docs/latest/api/session#sessetcertificateverifyprocproc).
It accepts the exact generated leaf after hostname, issuer signature, CA constraints
and lifetime checks. Everything else returns -3 to retain Chromium's verification.
No app certificate-error callback, launch bypass, production import or trusted-UI
session override is added. Removing the callback resets the procedure, but Chromium
can cache verification results; the process/session lifetime is the trust boundary.

The suite first proves an ordinary session refuses this CA. It then exercises actual
BrowserShell/profiles/pipeline/cosmetics: first-request blocking, cross-origin frames,
redirect targets, secure WebSockets, source context without a referrer, HTTPS service
worker install/fetch, protected new/dormant/persisted/private/popup tabs and scoped
exceptions. Default/wrong-leaf/wrong-host refusals arrive at the existing generic
load-error UI without fallback or bypass. The unit test also refuses expired/not-yet-valid
material, wrong issuer/root, malformed PEM and deceptive hostname suffixes. Public-root
chain building/revocation are left to Chromium and not proven by this pinned fixture.

Bundled Balanced/Strict lists are tested separately from deterministic fixture rules:
an ad request never arrives, annoyance content arrives only in Balanced, Strict CSS
hides the prompt without consent clicks, and user-started PCM audio stays on the same
document during mode selection and background navigation. Private cookies are isolated
and gone after destruction/disposal. Normal session restore stays dormant until explicit
opening. HTTPS page/frame sandbox metrics and missing Node/UI globals are verified.

Targeted `npm run test:https`: 14 PASS; typecheck/lint/build PASS. Final full `npm test`
rerun PASS, exit 0, 433 checks (118 unit plus 14 HTTPS and all previous suites).
The first post-change full run recurred at BUG-004's second beforeunload close,
before reaching HTTPS; that historical milestone did not repair it. The subsequent
dedicated BUG-004 fix is documented above.
Dependencies, lockfile, production
source, runtime security preferences, engine/filter assets and request-hook ownership
are unchanged. HTTPS performance, HTTP/2/3, real-world certificate chains/revocation,
external media/DRM, manual certificate-error appearance and packaging remain NOT RUN.

## Phase 3g measured performance baseline (Claude Code)

`npm run bench` builds, then runs two harnesses. Both live under `test/perf/`. No production
source, dependency, list, hook or schema changes. Methodology, the recorded baseline and its
limits are in [`docs/PERFORMANCE.md`](PERFORMANCE.md).

- `test/perf/startup.ts` (plain Node) launches the **production entry point** with isolated
  `%TEMP%` `--user-data-dir` profiles. It times spawn → first website request and spawn →
  the page's `load` signal, both as observed by the loopback server. `BrowserShell.open`
  awaits the trusted UI document before navigating, so the first request implies Shield
  initialized, the UI loaded and protected navigation began. Two seconds after load it reads
  the production process tree's working set and private bytes through CIM
  (`scripts/process-tree-memory.ps1`). A refused query is reported as unavailable.
- `test/perf/run.ts` (Electron) uses the production `initializeShield` with bundled lists,
  a real `BrowserShell` with normal-profile stores, and measures: engine initialization;
  `HorizonShield.decide` per request; protected page loads for Balanced/Strict × inspector
  closed/capturing/paused; trusted-UI tab-activation round trips; `app.getAppMetrics()`
  memory by process type.

Every timed load is also a protection check judged at the server
(`test/perf/checks.ts`). Bundled-list-blocked requests never arrive, the Strict-only
annoyance request arrives only in Balanced, all allowed resources arrive exactly once, and
the per-tab blocked counter equals the blocked count. The page (`test/fixtures/perf-page.ts`)
uses paths probed against the real bundled lists, not the fixture-only `ads.localhost` rules.
A PCM audio tab started first must still be audible, unpaused and the same document at the
end. Measuring loads with the inspector open uses `TabManager.navigate`, since the
`navigate` command closes the Shield panel (and so the inspector).

The fixture server now records `performance.now()` arrival times (`ObservedRequest.time`);
existing suites ignore the field. Results go to ignored `test-results\perf-results.json` /
`perf-startup-results.json` with summaries plus bounded raw samples. The environment record
holds OS/CPU/memory/runtime/commit only; a unit test rejects host name, user name, home and
temp paths. Numbers are local measurements, not pass/fail budgets, so `npm test` does not
run the benchmark (its four statistics/privacy unit tests are in `npm test`).

Findings worth carrying forward: the production one-tab process tree is about 864 MiB
working set / 556 MiB private. The main process keeps Balanced and Strict engines plus the
bundled list texts for rollback, and the GPU process is 250–530 MiB private at 200% scale.
Neither was optimized in this slice. Inspector capture and Strict showed no load-time cost
beyond run-to-run spread at this page size.

Verification: typecheck/lint/build PASS; final full `npm test` PASS, exit 0, **418 checks**
(117 unit, every other suite unchanged). `npm run bench` PASS at `f12dcb1`, with every timed
load server-verified and audio continuity held. Six runtime and three startup full-count
runs were compared for variance.

## Phase 3f bounded Horizon Shield request inspector (Codex)

`shield/inspector.ts` provides one opt-in memory buffer per `BrowserShell`. The shell's
existing pipeline observer first validates window/tab ownership, then records a redacted
decision while Shield and its inspector are actually visible. The existing 200 ms
publish batching also batches capture updates. No observer, timer, storage schema,
engine option or request hook is added. Disposal unsubscribes the original shell observer
and clears the buffer. Normal/private instances share no inspector data.

Electron's [single-listener behavior](https://www.electronjs.org/docs/latest/api/web-request)
is unchanged: only `PolicyPipeline` registers hooks. Observer exceptions remain caught
after the protection decision. The new native fixture deliberately throws an observer
while verifying allowed traffic reaches the server and blocked traffic never does.
Inspector decisions are observations before transmission, not delivery/status evidence.
Redirects may yield more than one decision per request; blocked counters retain their
existing once-per-request/navigation and per-window definitions.

Capture defaults off; Pause stops additions without changing Shield, and Clear resets
records/discarded count without changing pause/counters. Oldest entries are evicted at
200. Close, panel/tab changes, hidden-panel popup and destruction stop/purge capture;
closed tabs are pruned before snapshots. Copies detach snapshots from main memory.
Entries have only numeric sequence/tab/time, enumerated action/type, and bounded target
and rule strings. They never contain a raw URL, body, headers, referrer, redirect URL,
exception site or page title. Parsing is skipped until capture is active. URL input is
capped at 8192 characters; displayed targets are scheme plus registrable domain using
tldts with private suffixes. All path/query/fragment/userinfo/port/additional-subdomain
details are omitted; IPs/local names are generic. Rules are limited to 256 characters
and a registrable-hostname-only syntax; other engine strings are withheld.

The [Ghostery network-filter representation](https://github.com/ghostery/adblocker/blob/master/packages/adblocker/src/filters/network.ts)
was checked against installed 2.20.1: `toString()` reconstructs optimized rules, and
some original information cannot be recovered. No engine/list parsing change is made.
UI labels distinguish supplied safe rules, withheld representations, missing rules and
decisions with no supplied rule. Per-request list provenance is unavailable, stated
explicitly rather than inferred from active lists. No diagnostics are persisted or
exported; future exports require a redacted preview. Missing tab attribution (including
some session/worker requests), cosmetics and response-level events are outside coverage.

The nested Shield section uses plain-text DOM nodes and existing panel focus/scroll
handling. `inspector.ts`/`.css` add exactly two local UI protocol assets (seven total),
with unchanged GET-only paths, CSP and ephemeral trusted-UI session. Exact IPC commands
accept only open/pause booleans or Clear, through existing sender/main-frame guards;
there are no supplied tab IDs, URL/path/script or export controls. Website privileges,
media lifecycle, dependencies/lockfile/runtime/filter assets/icon are unchanged.

Unit coverage exercises hostile URL/rule omissions, limits, snapshots, pause/clear,
closed-tab pruning, independent normal/private buffers, disposal and exact payloads.
`test/inspector/run.ts` uses actual multi-origin HTTP fixture traffic: opt-in state,
throwing observer, 215 allowed requests with exactly 15 evictions, independent windows,
site exceptions, private disposal, popup closure, native keys/640×400 scrolling,
document/frame/image/script/WebSocket observations, redirects and PCM audio continuity.
Test results/captures are ignored, with only isolated temporary profiles. HTTP fixtures
do not prove trusted HTTPS coverage; screen readers/manual DPI and packaging remain
NOT RUN. This is a diagnostic slice, not a daily-driver certification.

Verification: typecheck/lint/build PASS; final full `npm test` PASS, exit 0,
**414 checks** (113 unit, all prior suites, 10 inspector). The inspector runs at the
environment's actual 200% scale, with a separate verified 100% test-scale run PASS 10.
Native keys and 640×400 scrolling are tested in both runs. UI-only minimum captures
are review artifacts, not evidence of composed website views or full screen-reader support.

## Phase 3e keyboard accessibility and display scaling (Codex)

`src/ui/accessibility.ts` owns the trusted renderer's panel focus lifecycle, manual tab
arrow keys and Shield positioning. `PanelFocus.capture()` records focus and ancestry
**before** a snapshot render removes/hides rows. Its update moves focus into the newly
opened panel, recovers an available control after row removal or import/history changes,
and returns to the panel's toolbar button on closure. Tab/Shift+Tab wrap over enabled,
visible controls; Escape closes through the existing exact command. Shield gains a
named close button. Main F6/Ctrl+L/Alt+D close the panel before selecting the address.
Find closure now uses the same toolbar focus return instead of focusing remote content.
Tab changes/fullscreen keep their own focus rather than having panel return steal it.

The dialogs remain **nonmodal**: toolbar pointer controls remain usable, and F6/Escape
provide explicit exits from the panel's tab sequence. They are not labeled `aria-modal`.
Focus placement/return and visible close controls were reviewed against the
[WAI dialog guidance](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/), without
claiming the app implements a modal dialog. Focusable tab buttons carry `role=tab`,
selected state and roving tabindex; wrappers are presentational and close names include
the plain-text title. Left/Right/Home/End only move focus; Enter/Space explicitly select.
This manual activation follows the
[WAI tab keyboard pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) and avoids
opening saved websites merely while exploring the strip. Native website views are
outside the trusted renderer DOM; screen-reader integration across views is not certified.

`accessibility.css` adds inset tab focus rings, panel wrapping/scroll padding and readable
system-color foreground/background pairs in `forced-colors`, with explicit borders and
disabled colors. Reduced-motion rules remove transitions/animations and smooth scrolling.
Forced-color behavior was reviewed against the
[CSS Color Adjustment specification](https://www.w3.org/TR/css-color-adjust-1/).
Visual QA caught selected button text backing mismatch (BUG-029); the foreground and
background now change together. Selected tab buttons alone preserve that explicit
system-color pair with `forced-color-adjust: none`, avoiding Chromium's conflicting
native text backing; all other UI retains automatic forced-color adjustment. Actual
rendered pixels supplement computed-style checks. `positionShield()` reclamps an already-open panel after
resize (BUG-028). No UI preference, website preload, filter hook or lifecycle timer is added.
At that milestone the UI protocol allowed five assets, including the new local JS/CSS
(Phase 3f adds two); its session,
GET-only bounds and CSP are unchanged. No dependencies/lockfile/runtime/icon changes.

The new `test/accessibility/run.ts` and `scripts/test-accessibility.mjs` run isolated
native windows at test-only device scales 1/1.25/1.5/1.75/2. Assertions check the actual
`devicePixelRatio`, complete native focus order/boundaries/rings/scrolling, Escape/close/
F6/address operations, checkbox toggles, tab keys, import/cancel/removal/history recovery,
640×400 content **and outer** bounds, and live large-to-small Shield resize. Test-only
renderer [DevTools commands](https://www.electronjs.org/docs/latest/api/debugger)
emulate forced colors/reduced motion and inspect actual accessibility-tree tab/dialog
names. Captures are UI-only, never evidence of composed native views. Real loopback
requests and started PCM audio/document identity verify Shield and media continuity.
Native bookmark-picker answers are stubbed; all files/profiles are under
`%TEMP%\void-horizon-accessibility-*`, outside owner data. Results/captures are ignored.

BUG-026 panel focus, BUG-027 tab semantics and BUG-028 resize reproduced failing on
`b5bbbfa` before fixes. Final typecheck/lint/build and full `npm test` PASS: 398 checks,
including 70 accessibility checks (14 at each scale), 107 unit and all existing browser
suites. BUG-029 has actual rendered-pixel checks and inspected 100%/200% captures.
Exact verification is recorded in HANDOFF. Manual Windows contrast themes, screen readers,
actual OS DPI changes/mixed-monitor transitions and native dialog appearance remain
**NOT RUN**; emulation and geometry do not replace those gates. No daily-driver claim.

## Stack (pinned in `package-lock.json`)

| Package | Version | Role |
| --- | --- | --- |
| electron | 44.7.2 | Runtime: Chromium 152.0.7977.149, Node 24.21.0 (44.7.0 / Chromium 152.0.7977.130 before 2026-10-15) |
| @ghostery/adblocker-electron | 2.20.1 | Filter engine (MPL-2.0) |
| @ghostery/adblocker-electron-preload | 2.20.1 | Cosmetic-filter preload (MPL-2.0) |
| @ghostery/adblocker | 2.20.1 | Core engine, used only by the off-thread list-update parser (MPL-2.0) |
| tldts | 7.4.18 | Public-suffix-aware hostname/domain parsing |
| htmlparser2 | 12.0.0 | Inert bookmark-export tokenizer/entity decoding (MIT); Node ≥20.19 |
| typescript | 6.0.3 | Typecheck/build (see TS 7 note below) |
| eslint / typescript-eslint | 10.12.0 / 8.71.1 | Lint |

**Why not TypeScript 7:** `typescript-eslint` 8.71.1 declares `typescript >=4.8.4 <6.1.0`.
TS 7.0.2 is current, but one compiler should serve both typecheck and lint, so TS stays
on 6.0.x until typescript-eslint supports 7.

**Electron 44 install behavior:** the `electron` package no longer downloads its binary in
`postinstall`. It downloads on first launch (verified after a clean `npm ci`) or
explicitly with `npm run setup:electron` (`install-electron --no`).

## Process boundaries

| Area | Responsibility | Spike module |
| --- | --- | --- |
| Main process | Tab/session lifecycle, navigation policy, permissions, downloads | `src/main/tabs.ts`, `profiles.ts`, `navigation-policy.ts`, `permissions.ts`, `hardening.ts`, `downloads.ts`, `download-path.ts` |
| Trusted UI | Address/search bar, tabs, navigation/shortcuts | `browser-shell.ts`, `ui-protocol.ts`, `ui-ipc.ts`, `ui-preload.ts`, `src/ui/` (incl. Shield panel) |
| Website views | Untrusted content in `WebContentsView` | `WEBSITE_WEB_PREFERENCES` in `tabs.ts` |
| Horizon Shield | Engine, policy pipeline, cosmetics | `src/main/shield/*` |
| Profile storage | Settings/bookmarks/history/restore | `json-file.ts` (shared crash-safe versioned JSON), `preferences.ts`, `bookmarks.ts`, `history.ts`, `session-restore.ts`, `shield/filter-cache.ts` |
| Diagnostics | Opt-in redacted 200-entry window-owned memory buffer | Existing pipeline observer → `shield/inspector.ts`; nested Shield UI; no export |

## Horizon Shield integration

### Why `ElectronBlocker.enableBlockingInSession` is not used

Reading the installed 2.20.1 source (`dist/commonjs/index.js`) showed:

1. Importing the package sets `process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = 'true'`.
   `shield/ghostery.ts` is the only import point and deletes it afterwards (tested).
2. `enableBlockingInSession` calls `session.webRequest.onBeforeRequest/onHeadersReceived`
   directly. Electron keeps one listener per event ("Only the last attached `listener`
   will be used"), so any later registration silently replaces the blocker, and
   `disable()` removes *all* listeners.
3. It registers **global** `ipcMain.handle` channels. Any renderer may call them, and
   the handler trusts the URL the renderer sends. A second session (such as a private
   window) would register the same channel again, which Electron rejects.
4. Its cosmetic handler runs engine scriptlets with `executeJavaScript` in the page.

### What VOID HORIZON does instead

- **`PolicyPipeline` (`shield/pipeline.ts`)** is installed once per session and owns
  every `webRequest` hook. Shield decides; diagnostics observers only watch. If an
  observer throws, blocking is unaffected (tested). If the engine throws, the request
  fails closed for subresources. A static unit test (`test/unit/hook-ownership.test.ts`)
  fails if unapproved files register `webRequest`, `ipcMain` handlers, preloads, or
  imports Ghostery directly.
- **Cosmetics (`shield/cosmetics.ts`)** has one global handler pair for the channels
  Ghostery's preload uses. It answers only registered website tabs and only their
  top-level frame, and it uses the frame's **real** URL. It bounds the DOM-feature
  payload and injects **CSS only**. Scriptlets are not executed, and no scriptlet
  resources are loaded.
- **`profiles.ts`** creates every website session. Default-deny permissions, the
  pipeline and the cosmetic preload are all attached *before* the session is returned.
  `TabManager` refuses any profile not created there.

### Network blocking vs. cosmetic hiding

Network blocking cancels a matching request in `onBeforeRequest`, before it is sent;
the server never sees it. Cosmetic filtering only **hides** elements with injected
CSS, and the content was still downloaded. Top-level documents are never
network-blocked by the engine.

## Website view security

- `app.enableSandbox()` for all renderers. For each tab: `sandbox`, `contextIsolation`,
  `webSecurity` on; `nodeIntegration` (including subframes/workers) and `webviewTag`
  off; `allowRunningInsecureContent` off.
- Every new webContents defaults to `window.open` denied and `<webview>` blocked.
- **User agent (BUG-120):** `app.userAgentFallback` is the plain Chromium string
  (`src/main/user-agent.ts`), with no app token, no `Electron/` token and a reduced
  `Chrome/<major>.0.0.0`. It is set in `applyAppHardening()` before any session exists, and no
  code sets a per-session UA. Client hints are Chromium's own. This is for
  compatibility only; there is no fingerprint-resistance claim and no further disguise.
- **Google sign-in identity (BUG-129):** Google's sign-in refuses a Chrome-shaped UA on an
  Electron engine (measured by stablyai/orca#11518 and aurigax-ai/ostia#626). While a tab's
  main-frame document is on `accounts.google.com` or `accounts.youtube.com` (exact hosts,
  `GOOGLE_SIGN_IN_HOSTS`), the tab presents Electron's own unmodified UA, recorded before the
  BUG-120 rewrite. Two places switch together: the main-frame request header, through the
  policy pipeline's single `onBeforeSendHeaders` listener (filtered to `mainFrame`), and
  `navigator.userAgent`, through `webContents.setUserAgent` in `did-start-navigation`.
  Subresources and dedicated workers follow the tab. Service workers and the session default
  stay plain.
  Chromium constraint: a UA override changed while a load is in flight reloads the last
  committed page; inside `did-redirect-navigation` that crashed Electron 45.2.2. So a
  main-frame redirect crossing the boundary is cancelled at `will-redirect` and restarted as a
  new navigation to the same http(s) URL (at most 5 per tab before a commit). Automated
  coverage: `npm run test:sign-in`, which stands in a loopback host for Google through
  `useSignInHostsForTests`, plus `test/unit/sign-in-identity.test.ts` for the real host list.
  Recheck on every Electron upgrade.
- **Navigation:** top-level http(s) and `about:blank` only. Subframes may also use
  `about:`, `data:`, `blob:`. `file:`, `chrome:` and other schemes are blocked for page-
  and browser-initiated navigations and for main-frame redirects.
  Parsed `.onion`/`.i2p` hostnames are rejected for web navigation/popups; address-bar
  submissions explain the separate-network requirement before any search dispatch.
- **Popups:** allowed only within 5 s of real input (mouse/key/touch) that the main
  process observed on the opener (`input-event`). Each input allows one popup, and
  the target must be http(s) or `about:blank`. Allowed popups become tabs via
  `createWindow`, keeping `window.opener` (for OAuth-style flows) and the opener's
  protected session.
- **Permissions:** default deny plus Phase 3k explicit exact-origin Camera/Microphone/
  Location/Notifications/Clipboard-read controls above. Active/visible/nonminimized
  owned HTTP(S) top-frame fullscreen and sanitized clipboard writes retain their policy.
  Embedded/trusted UI fullscreen, automatic-fullscreen, keyboard/pointer lock, device
  and display-media remain denied. Synchronous request/check handlers share one policy.
- **Private profiles:** in-memory partition with a unique name per profile, never
  reused. On dispose, storage, cache, auth cache and host cache are cleared.

## Spike results — 2026-10-10

Environment: Windows 11 Pro 10.0.26300, Electron 44.7.0, Chromium 152.0.7977.130,
Node 24.21.0. Command: `npm test` (build + unit + Electron spike). Results are also
written to `test-results/spike-results.json` (git-ignored).

Fixture: one local HTTP server (`test/fixtures/server.ts`) on random ports, routed by
Host across `site.localhost`, `cdn.localhost`, `ads.localhost`, `tracker.localhost`.
Chromium resolves `*.localhost` to loopback, so no browser flags are needed. The server
records every request and WebSocket upgrade it **receives**.

**Unit: 9/9 PASS. Spike: 77 PASS, 0 FAIL, 0 INCONCLUSIVE** (three consecutive runs,
including one after a clean `npm ci`).

| Capability | Result | Evidence |
| --- | --- | --- |
| First-request blocking on cold load | PASS | Fresh profile, first navigation: server never received ads/tracker script, image, `fetch` beacon |
| Subframe requests | PASS | Ad script inside cross-origin iframe never reached server; allowed frame image did |
| Redirects | PASS | Allowed `cdn/redirect` reached server; its 302 target on `ads.localhost` did not |
| WebSockets | PASS | Upgrade to `ads.localhost` never received; allowed `cdn` upgrade received |
| Service workers | PASS | SW ran (control fetch received); its `ads.localhost` fetch was not |
| Negative control | PASS | Same page in an unprotected session: server received all ad/tracker requests, banner visible |
| Cosmetics | PASS | Hostname rule, generic rule, and element inserted after load all hidden; unmatched content visible |
| Cosmetic IPC guard | PASS | Unregistered view in a protected session got network blocking but no cosmetic CSS |
| Isolation | PASS | Renderer OS-sandboxed (`app.getAppMetrics`); no `require/process/module/Buffer/electron/ipcRenderer/global` in page or cross-origin subframe |
| Navigation policy | PASS | Page cannot navigate to `file://` or `chrome://`; `navigate()` rejects `file://` |
| Multiple tabs | PASS | Three concurrent tabs blocked independently; one visible view; all webContents destroyed on close |
| Lifecycle leaks | PASS | 10× create/close: no leaked webContents or window listeners |
| Private session | PASS | In-memory; blocking + cosmetics active; cookie isolated from normal; gone after dispose; next private profile empty |
| Popups | PASS | Unsolicited `window.open` denied and never sent; clicked popup becomes tab, keeps opener, same session, sandboxed, first ad blocked |
| Media | PASS | Audio plays, tab audible, playback continues after tab switch and back; no audible contents after close |
| Permissions | PASS | Notifications, geolocation, microphone denied |
| Security-warning side effect | PASS | `ELECTRON_DISABLE_SECURITY_WARNINGS` unset after import |
| App launch (`electron .`) | PASS (smoke) | Window titled "VOID HORIZON" opened; taskbar icon not visually verified |

## Known gaps and limits (not verified or not implemented)

- **Local HTTPS fixtures: verified in Phase 3h above.** The original spike remains
  HTTP; the additional HTTPS/WSS suite proves encrypted fixture paths with session-scoped
  certificate trust. Real-world certificate chains/revocation, HTTP/2/3 and packaged
  TLS are not established by it.
- **Cosmetics in subframes:** the YouTube first slice adds hostname/base CSS through
  `shield/frame-cosmetics.ts` on owned HTTP(S) frame loads. Ghostery DOM discovery
  still runs only in the top frame. Frame CSS is author-origin, may be overridden,
  and is applied after load. Network blocking still precedes matching requests.
- **Rule source context: fixed in Session 3 (BUG-008).** Ghostery's `fromElectronDetails`
  used the `referrer`, which is empty for WebSockets and for `no-referrer` pages.
  `shield/source-context.ts` now uses the requesting frame's origin (the parent frame's
  for subframe documents; on Electron 44 `details.frame` is the navigating child), then
  `initiatorOrigin`, then the referrer. Verified by the `source-context` spike scenario.
  Remaining: `$csp` injection still goes through Ghostery's referrer-based
  `onHeadersReceived` (document responses only).
- **Downloaded scriptlets:** never run. Since BUG-143, list rules select VOID HORIZON's own fixed
  scriptlets by name (see "BUG-143 filter-list scriptlets"). **Extended (procedural) selectors:** hide-only, top
  frame, since BUG-142 (see "Engine choice review and BUG-142 procedural cosmetics"). The local YouTube
  continuation supports a fixed, reviewed player-data behavior independently; it
  does not execute engine/downloaded script bodies or arbitrary path expressions.
- **`contextIsolation`** is set in configuration. Its effect is verified only indirectly
  (no Node/Electron globals). Electron 44 has no public API to read effective
  webPreferences.
- **Filter lists:** the EasyList/EasyPrivacy baseline is bundled and verified (see
  "Phase 1b Shield baseline" below). Manual in-app updates with last-known-good
  rollback arrived in Phase 2b (below); opt-in scheduled checks arrived in Phase 3j above.
- **`$redirect` rules block, they don't substitute.** Electron 44 refuses `webRequest`
  redirects of subresources to Ghostery's empty `data:` resource (spike
  `redirect-surrogate`: the script fires `onerror`). Shield reports these as blocks.
  Named surrogates (e.g. `chartbeat.js`) are not bundled. Serving stubs through a
  restricted protocol would need its own review.
- **Rule attribution:** Ghostery reports optimized or fused filters (for example, a
  combined regex for several Google Analytics rules), not always the original list line.
  Phase 3f labels unavailable/withheld information explicitly.
- **Not implemented:**
  per-site third-party cookie exceptions (opt-in global blocking exists, see "Third-party
  cookie opt-in"), automatic permission prompts/device choosers,
  remaining manual packaged acceptance (automated package verification is implemented).
  Private-window controls are implemented in Phase 3i;
  history/bookmarks and dormant
  session restore are implemented (Phase 2c/2d below).
- **Popup gesture model:** keyboard-activated popups and `noopener` links are not
  covered by tests. Popups open as foreground tabs whatever the disposition. Since BUG-141
  the lists' `$popup` rules also apply (see "BUG-141 pop-up rules" above).
- **Private profile storage:** cookies, local storage, IndexedDB, Cache Storage and
  service workers individually verified gone by Phase 3i. Electron keeps the in-memory
  session object until app exit.
- **Media:** Phase 3b verifies native/window and top-frame fullscreen, VP8/Opus decoding,
  audio/background/minimize/restore/teardown. Other codecs, DRM, physical suspend/resume
  and manual native fullscreen appearance remain NOT RUN.
- **Manual Windows checks:** owner evidence includes Explorer/title/taskbar icons,
  YouTube audio/tab continuity and paused-media sleep/wake on a prior candidate.
  Current-candidate remaining checks, mixed-monitor scaling and Narrator are tracked
  in `RC-CHECKLIST.md`; historical NOT RUN notes below are not the current aggregate.

## Phase 1a trusted shell

The `BaseWindow` hosts a separate sandboxed UI `WebContentsView` underneath website
views; tabs reserve 132 device-independent pixels for chrome. The empty tab shows the
local welcome surface. Live URL, title, load, audio and navigation-history state come
from Electron events; no polling or website DOM inspection drives browser state.
Address drafts are held in the UI per tab; navigation events update a separate actual
URL display without overwriting edits. Titles use `textContent`; favicons are not loaded.

`void:` is registered before ready as standard/secure, without CSP bypass or service
workers. Its handler exists only in an ephemeral UI session, serves five allowlisted
assets, accepts GET only and supplies a restrictive CSP including `connect-src 'none'`
and `frame-src 'none'`. There are no remote UI assets. Website sessions cannot serve
the UI protocol, and website navigation policy denies it. Main/preloads compile as
CommonJS; the renderer is a browser ES module in `out/ui/` with erased type imports.
This follows [Electron protocol session scoping](https://www.electronjs.org/docs/latest/api/protocol)
and [IPC sender validation guidance](https://www.electronjs.org/docs/latest/tutorial/security).

`ui-ipc.ts` owns one command handler. It requires an explicitly registered UI contents,
that contents' own top-level frame and the exact trusted document URL. Payloads have
bounded fields and exact keys. Tab IDs must belong to the owning shell. The preload
exposes only command/subscribe, never arbitrary IPC channels or filesystem access.
The hook-ownership guard now explicitly permits this handler and the existing cosmetic
handlers; policy pipeline ownership remains unchanged.

Tab switching changes visibility/focus without reload. Tab/window closing waits for
beforeunload; Stay keeps the view alive, Leave permits destruction. Entries are removed
only on `destroyed`, and temporary close listeners are removed. Window destruction
disposes all website/UI contents and the UI protocol. Search-provider choice is
session-only (DuckDuckGo/Bing); suggestions, persistence and private-window UI are pending.
At the time, Phase 1a shipped without real lists, and the shell explicitly reported zero
lists. Phase 1b replaced this; see below.

The Windows development launcher uses WScript's shortcut API to target the local
Electron executable, quote the repository argument, set working directory and use the
supplied `.ico`. It refuses overwrites and reads back target/arguments/icon. It does not
package the application or change the default browser. Packaging remains a later gate.

Verification: `npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:unit`
and `npm run test:shell` automated PASS on Windows: 12 unit tests, 77 spike checks
(0 INCONCLUSIVE), and 17 shell checks (19 after the Session 3 review fixes BUG-005..007;
status messages are per tab). The launcher verification command documented in
README also passes shortcut readback, overwrite refusal, actual
Windows launch and close/exit. Shell results and a visually
inspected capture are in ignored `test-results/`. Beforeunload uses real renderer
events with simulated native choices; manual prompt appearance is NOT RUN. HTTPS
fixtures and packaged Windows verification remain pending.

## Phase 1b Shield baseline (Session 3)

**Data.** `assets/filters/easylist.txt` and `easyprivacy.txt` are the unmodified upstream
files (LF line endings; `.gitattributes` `-text` keeps them byte-exact even in clones
with `core.autocrlf=true`). `PROVENANCE.json` records each
list's source URL, version, upstream commit, SHA-256, size, filter-line count, licence and
attribution. Only `tools/update_baseline.py` writes them. It is a maintainer tool: HTTPS
only, same-host HTTPS redirects only, 60 s timeout, 16 MiB cap, two attempts. It
validates the header, title, version and a minimum filter-line count, writes nothing
unless every list validates, and swaps files atomically.

**Load.** `shield/baseline.ts` reads `PROVENANCE.json`, accepts only bare
`[a-z0-9-].txt` file names inside `assets/filters/`, caps size, checks SHA-256 and
strict UTF-8, and requires an Adblock Plus header. Each failure is an explicit error
string. `shield/startup.ts` (`initializeShield`) builds the engine from the verified
lists. If loading or parsing fails, it calls the injected `confirmUnprotected(error)`.
`main.ts` implements that as a native dialog defaulting to **Quit**. Only an explicit
**Browse without protection** starts a session with an empty engine, and its
`ShieldStatus` is then `unprotected`.

**Status.** `ShieldStatus` (`state`, list titles/versions, `detail`) is passed into
`BrowserShell` and published in every `BrowserState`. The UI renders it with
`textContent`: "Horizon Shield · On · EasyList + EasyPrivacy", or a red
"Horizon Shield · OFF · filter lists failed to load" plus the error on the new-tab
surface. Nothing in the UI is static protection copy.

**Measured (Windows 11 Pro 10.0.26300, Node 24.19.0 / Electron 44.7.0):** parsing both
lists takes ~290 ms in Node, with heap ~138 MB after load. The production app's UI was
ready ~750 ms after process start, including verification and parsing. Sample
decisions with the real lists: GA, GTM and doubleclick scripts/frames blocked;
first-party script and image and Google Fonts CSS allowed. Single runs, not a benchmark.

**Not loaded from the lists:** 284 extended selectors (`#?#`, `getExtendedRules: false`),
28 scriptlets (`##+js`, never executed), and named redirect resources (see "Known gaps").

**Verification:** unit 24/24, including real-baseline offline initialization and
decisions, tampering, path escape, size limit, non-list, and declined/accepted failure
paths. Spike 87/87 (`source-context`, `redirect-surrogate`). Shell 20/20 (On and OFF
rendering). The launcher test passed. The production toolbar was read back over a
test-only DevTools port. The failure dialog's native appearance is NOT RUN manually.

## Phase 1b Shield controls (Session 3)

**Site key.** `shield/site.ts` `siteOf()` returns the registrable domain via tldts with
`allowPrivateDomains: true`, so `alice.github.io` ≠ `bob.github.io` and
`example.com.attacker.test` is `attacker.test`. IPs are their own site, and non-web
URLs have no site.

**Exceptions.** `shield/exceptions.ts` `SiteExceptions` (bounded to 1000) lives on each
`PolicyPipeline`, so the scope is per profile/session and private profiles start
empty. A request belongs to the site of its **top-level document**
(`requestTopUrl()`: `details.frame.top.url`, else `initiatorOrigin`; unknown means no
exception, which fails protected). Documents use their own URL. When it matches, the
pipeline skips the engine (`decision.action: 'exception'`) and `$csp` injection, and
`cosmetics.ts` injects no CSS. The pipeline still owns the only `webRequest` hooks.

**Command.** `shield-site {id, enabled}` is validated by `parseCommand`. The main
process derives the site from the tab's actual URL; the UI never supplies a site
string. It refuses when Shield is unprotected or the tab has no website. It never
reloads (Audio is King): the panel says changes apply to new requests and offers an
explicit Reload. Already-injected CSS stays until the page reloads.

**Counters.** `BrowserShell` subscribes one `PolicyPipeline` observer (removed when the
window closes). It counts `block` decisions only, once per request ID (bounded ID set),
attributed by `webContentsId` to its own tabs. A tab's count resets at that tab's next
`mainFrame` request, i.e. "since this tab last started loading a page". The window total
covers this window's tabs since launch. Updates are batched into one publish per
200 ms. Engine-error fail-closed blocks and exceptions are not counted.

**Panel and z-order.** Website views stack above the UI view. To draw the panel, the
`shield-panel {open}` command raises the UI view to the top (`addChildView`). The UI
view background is transparent, and `html.overlay` makes the area below the toolbar
transparent, so the live page stays visible and running under the floating panel.
Clicking the backdrop, pressing Escape, and tab/navigation commands close it (the UI
view returns to index 0). `panelIsOpen()` reports the panel closed if any view (e.g. a
popup tab) is stacked above the UI.

**New-tab surface (BUG-009).** Idle, never-navigated, non-popup tabs keep their view
hidden, so the UI's dark new-tab surface shows instead of a white `about:blank`.

**Verification:** unit 29/29 (site keys, look-alikes, private suffixes, exception bounds,
top-document attribution, command validation). Shell 26/26: the count equals the
ad/tracker requests an unprotected session sent to the server (6 for `basic.html`);
the exception via real panel clicks causes no reload, background audio keeps
advancing, an explicit reload then loads blocked requests and shows hidden elements,
`cdn.localhost` stays blocked, the private profile is unaffected, and restore plus
Escape work. Real-window screenshots of the panel (On and Off states) over a live
fixture page are not checked in. NOT RUN: keyboard-only panel navigation with a
screen reader, high-contrast mode.

## Phase 1c managed downloads (Session 4)

`profiles.ts` installs one `DownloadManager` per website session before navigation.
Its `will-download` handler looks up a registered shell owning the initiating
WebContents. Unowned contents are denied. Each shell registers its tab ownership and
an event callback; downloaded URL/path strings cannot be supplied through IPC. Records
and numeric commands are scoped to that shell's captured owner ID. Private sessions
use separate managers and forget records at window close; downloaded files remain.

Chromium performs transfers through the protected session. The manager adds no
`webRequest` hooks and does not fetch download bytes through Node. The current
[DownloadItem API](https://www.electronjs.org/docs/latest/api/download-item) and
[session event documentation](https://www.electronjs.org/docs/latest/api/session#event-will-download)
were checked, along with pinned Electron 44.7.0 type definitions.
`getInitiatorOrigin()` labels the initiator separately from the source URL. Source
labels redact credentials/query/fragment; full retry URLs live only in main memory.

`download-path.ts` normalizes/sanitizes filenames and reserves paths with exclusive
`wx` creation in Windows Downloads/VOID HORIZON. Existing files/links are skipped;
collision suffixes preserve extensions. The destination subfolder must be a regular
directory. No remote input chooses a folder or alternate data stream. `setSavePath`
keeps Chromium's native download handling and security metadata. Code neither copies
completed files elsewhere nor edits/removes `Zone.Identifier`.

The manager retains at most eight active transfers and 100 records per window. Progress
is read from DownloadItem events, batched through the shell's existing publish timer.
Cancel stops the native transfer; Retry submits a new request through an owned tab,
with a 15-second pending-state bound. It cannot replay a POST body. Show in folder
requires an explicit trusted-UI click and a completed regular file; nothing auto-opens.
Both panels use the same UI z-order mechanism and cannot be open together. Closing a
window cancels transfers, removes item listeners, clears retry timers and forgets rows.

**Lifecycle fixes:** BUG-011 rejects private storage disposal while profile website
contents are still live. Callers await `closeAll()`/destruction before disposal.
BUG-012 stops late loading/destroyed callbacks from publishing/layouting against a
destroyed native window, and keeps the numeric download owner ID independent of that
window's native lifetime. Native uncaught-error dialogs initially masked these test
failures; the download harness now fails on any uncaught exception.

**Verification (Windows 11 Pro 10.0.26300, Electron 44.7.0):** typecheck, lint, build and
`npm test` PASS: 32 unit, 87 spike (0 INCONCLUSIVE), 26 shell, 13 download checks.
Real HTTP fixtures prove completed byte contents, collision preservation, cancel at
the server, explicit retry, Shield-protected redirect rejection, filesystem failure,
private record isolation/disposal and uninterrupted background audio. Completed inert
`.exe`/text fixtures retain NTFS `Zone.Identifier` containing `ZoneId=3`; the test reads
it without changing it. Show in folder is stubbed, not a manual Explorer verification.
The UI-only panel screenshot was inspected for layout; it does not prove composed
native-window appearance. The development shortcut launches/closes normally.

**Limits:** no Save As (added in Phase 3d, below), pause/resume, blob/data downloads (added by BUG-046:
`downloadKind()` accepts `blob:` from a web origin and `data:`; Chromium transfers them
locally, so there is no network request for Shield to decide; they are unretryable), restored download records,
file-opening UI or packaged metadata verification. Cancelled/failed transfers can
leave an empty reservation/partial file. HTTPS fixtures, alternative filesystems,
keyboard/screen-reader/DPI checks and packaged Windows verification are NOT RUN.

## Phase 1d Balanced/Strict Shield (Session 5)

**Reviewed data.** Strict adds the unmodified, bundled Fanboy's Annoyance List from
[its approved EasyList HTTPS source](https://easylist.to/easylist/fanboy-annoyance.txt).
The [EasyList homepage](https://easylist.to/) describes included cookie/social lists;
the list header links the [EasyList licence](https://easylist.to/pages/licence.html).
Version `202610101929`, upstream commit `57a1db22881dfc3b184b0bc4a19c681c1cffc8c5`,
49,308 filter lines and SHA-256 are recorded in PROVENANCE. Existing EasyList and
EasyPrivacy bytes/hashes remain unchanged. The maintainer tool supports a single
approved-list refresh (`--list fanboy-annoyance`) and records per-list fetch times.
The browser neither fetches lists nor follows their subscription metadata.

**Startup and scope.** `loadBaseline` excludes `mode: strict` assets from Balanced.
`initializeShield` verifies and parses Balanced, then the combined Strict set before
any navigation. A missing/corrupt optional list only disables Strict and reports its
error; working Balanced protection stays active. Required-base failure still needs
the explicit Quit/Browse without protection decision. Two prebuilt engines use extra
startup work/memory rather than parsing during a user's live mode change. A single
final Windows fixture run measured both-engine initialization at 562.4 ms; heap at
the end of that fixture was 86.4 MiB, affected by GC and workload. These are not
startup/UI-readiness or comparative memory benchmarks; older baseline timings above
describe the earlier two-list build.

**Pipeline.** `PolicyPipeline.configureModes` installs a catalog once per profile;
`setMode` atomically changes the selected engine/status references without touching
the registered `webRequest` listeners, sessions, tabs, media or explicit exceptions.
Network/CSP/cosmetic decisions use that current engine. Mode observers update all
shells sharing the profile and unsubscribe at window destruction. Private profiles
have independent selection/exception state, even when they share immutable prebuilt
engines. Mode resets to Balanced on restart; persistence remains Phase 2.

**UI and limitations.** The validated `shield-mode` IPC accepts Balanced/Strict only,
never Off or arbitrary filter sources. The panel disables unavailable Strict, shows
the error and lists the actual active set. The compact Strict toolbar label leaves
list detail in the panel. Mode changes affect new requests immediately; existing
injected CSS is not removed and documents are never reloaded automatically. Explicit
Reload applies the new mode to already loaded content. The existing CSS-only,
top-level-only, no-scriptlet/extended-selector limits apply equally to Strict. Cookie
banner hiding is not consent rejection, and no consent buttons are clicked. Useful
widgets can be hidden by annoyance rules; Balanced/site Off are explicit alternatives.

**BUG-013.** Real geometry reproduced clipping: panel bottom 561.83px in a 401px
viewport, no scrolling. A viewport height limit and `overflow: auto` now make the
lower content reachable in the supported minimum-size window.

**Verification.** `npm run typecheck`, `npm run lint`, `npm run build` and `npm test`
automated PASS on Windows 11 Pro 10.0.26300 / Electron 44.7.0: 33 unit, 87 spike
(0 INCONCLUSIVE), 26 shell, 13 downloads, 12 Strict checks. `test/strict/run.ts` uses
the production lists with real server-observed HTTP requests: Balanced allows
`newsletterpopup.js`, Strict prevents it, both block EasyList's `ad_header.js`, and
ordinary content loads. Actual CSS hides `.js-cookie-light`/`#oneSignalBell` only in
Strict; the consent click count remains zero. Tests prove media/page-state continuity,
same-profile UI updates, scoped Off through mode changes, private selection isolation,
new/popups protected before requests, returning to Balanced and explicit unavailable
mode rejection retaining baseline protection. Unit tamper/missing-optional tests and
existing IPC/hook/isolation suites remain green. Short-window geometry and scrolling
pass; the UI-only screenshot was inspected. Manual native composition, keyboard/screen
reader/DPI, HTTPS fixtures and packaged Windows verification remain NOT RUN.

## Phase 2a saved preferences (Session 6)

**Scope.** `preferences.ts` stores three explicit normal-profile choices: search provider,
Shield mode and site exceptions. It is plain Node with no Electron import, so it is
unit-tested directly. The file is `<userData>/preferences.json`
(`%APPDATA%\VOID HORIZON` in production), `{"schema": 1, ...}`, at most 256 KiB.
Bookmarks, history, session restore and filter-update state are separate later slices.

**Startup ordering (`main.ts`).** Shield initializes. Then `PreferenceStore.open()` loads
the file, the normal profile is created (pipeline and hooks attached), `configureModes`
installs the engines, and `applyShieldPreferences` sets saved exceptions and Strict.
Only then is the first window created and navigated, so restored choices cover the first
request. Applying them changes engine references and the exception set only. It never
touches hooks, tabs or media. While Shield is unprotected, saved Shield choices are kept
but not applied.

**Validation.** Exact key set. Provider and mode come from closed enumerations; an
invalid mode falls back to Balanced. Each site must equal `siteOf()` of itself
(`isSiteKey`; IPv6 is bracketed for the check). Look-alikes such as
`example.com.attacker.test`, ports, paths, user info, uppercase and non-punycode text are
dropped, duplicates removed, at most 1000 kept (the `SiteExceptions` bound). UTF-8 is
strict (`TextDecoder` fatal). The UI never supplies a site string: `shield-site` still
derives it in the main process from the tab's real URL.

**Writes and recovery.** Each change is written to a per-process temp file, fsynced and
renamed over the file. If the replaced file was valid, it is first copied to
`preferences.backup.json`. Outcomes on open:

| On disk | Outcome | Values | Writes |
| --- | --- | --- | --- |
| Missing | `defaults` | Defaults | None until a choice is made |
| Valid v1 | `loaded` | As saved | On change |
| v1 with invalid fields | `repaired` | Valid fields; others default | Original copied aside, clean file written |
| Unreadable, valid backup | `restored-backup` | Backup | Damaged file copied aside, backup values written |
| Unreadable, no usable backup | `reset` | Balanced, no exceptions, DuckDuckGo | Damaged file copied aside, defaults written |
| Newer schema | `newer` | Defaults | None this run; file untouched |

A damaged file is replaced only after a copy exists
(`preferences.{unreadable,repaired}-<UTC time>.json`, newest five kept). If copying fails,
nothing is written in that run. Recovery never yields an unprotected state. A failed
write keeps the in-memory choice and reports it.

**Truthful UI.** `BrowserState.preferences` = `{saved, notice}`. `saved` is true only while
a store exists and writes succeed. The Shield panel then says "Saved for this profile" or
"Applies to this profile for this run; not saved" (private windows, newer schema, write
failure). Notices appear on the new-tab surface and in the panel, rendered as text.
Saved Strict that is unavailable keeps working Balanced, is explained and stays saved.

**Private isolation.** `BrowserShell` and `applyShieldPreferences` throw if given a store
for a private profile. Private shells get no store, so their choices never reach disk.

**Known limits.** Phase 2b added the single-instance lock (below), so two processes no
longer share one profile. The provider is per window at
runtime and saved globally; production opens one window. There is no Settings page yet;
choices are made in the existing toolbar/panel controls.

**Verification (Windows 11 Pro 10.0.26300, Electron 44.7.0).** Typecheck, lint, build and
`npm test`: 49 unit (14 preferences), 87 spike, 26 shell, 13 downloads, 12 Strict,
5 preferences. The preferences suite uses real windows, fixture engines and
server-observed requests (restart restore before the first request, audio continuity,
unavailable Strict, corrupt recovery, private isolation; 3 standalone runs). The
production `main.ts` was smoke-tested against an isolated `--user-data-dir` seeded with a
corrupt file. The launcher test passed, and no owner `preferences.json` was created.
`test-results/preferences-notice.png` (UI-only capture) was inspected for legibility.
Keyboard/screen-reader/DPI checks of the notices are NOT RUN.

## Phase 2b single-instance lock (Session 6)

`main.ts` calls `app.requestSingleInstanceLock()` first, before hardening, Shield,
preferences or any session. The lock is keyed by the user-data folder, so an isolated
`--user-data-dir` is a separate instance (used by tests). A second launch passes only
`{target}` through `additionalData`. The typings warn that `argv` can be reordered and
gain Chromium switches. The second process then quits. The primary validates the data in
`launch.ts` (`parseForwardedLaunch`: exact single key, non-empty string ≤ 4096
characters, not a switch); anything else only brings the window forward.
`BrowserShell.reveal()` restores and focuses the window. It reuses an untouched new tab
(`isFreshTab`) or opens a new one, then runs the existing `navigate` command, so
`resolveAddress` and navigation policy apply unchanged. Launches during startup are
queued (at most 8) and handled after the first window opens.

Verification: unit tests for argument selection and hostile forwarded data.
`npm run test:instance` (plain Node) launches the production app with an isolated
`--user-data-dir` and observes requests at the fixture server. The first launch blocks
EasyList's fixture ad request. A second launch exits with code 0, and its address opens
protected in the running window. A launch without an address reloads nothing. A normal
close releases the lock. Red check: with the pre-lock `main.ts`, the suite fails at the
second launch, whose process never exits. The launcher test passes. Window focus/restore
is not visually verified (NOT RUN).

## Phase 2b manual list updates (Session 6)

**Modules.** `filter-updates.ts` holds the policy and `FilterUpdater`. `filter-cache.ts`
holds storage and startup selection. `update-transport.ts` is the production transport.
`parse-worker.ts` and `parse-off-thread.ts` parse off the main thread. `engine-options.ts`
is the configuration shared by both engines. `startup.ts` now loads through the cache;
`PolicyPipeline.replaceEngines` swaps engines.

**Policy (one place, transport-independent).** Sources are only the approved lists in the
bundled `PROVENANCE.json`, and every URL must be `https://easylist.to` on the default port
with no credentials (`approvedListUrl`). The transport performs one hop and reports
redirects. The policy follows at most 3, each re-checked as an approved URL, so
cross-host and HTTP targets are refused. Bodies are streamed and cancelled past
16 MiB. Each attempt has a 60 s timeout; 2 attempts with backoff, for network errors and
5xx only. Validation: strict UTF-8, `[Adblock Plus` header, exact `! Title:`, 12-digit
`! Version:` (UTC minute stamp) not older than the list in use, ≥ 10,000 filter lines,
the same rules as `tools/update_baseline.py`. The set is all-or-nothing. Lists are parsed
as filters only; scriptlets stay disabled and no list content runs.

**Off the main thread.** Electron's `webRequest` callbacks run on the main thread, so a
~550 ms parse there would stall every request. The worker parses with Ghostery's core
`FiltersEngine` and `ENGINE_OPTIONS` and transfers `serialize()` bytes. The main thread
calls `ElectronBlocker.deserialize` (~10 ms). Core and Electron serializations were
measured byte-identical, and a unit test asserts this. The Electron suite measured a
12–35 ms longest main-thread stall during a real three-list update. Before applying,
`compatibilityProblem` requires each new engine to block a known ad script
(`securepubads.g.doubleclick.net/tag/js/gpt.js`) and allow first-party content.

**Storage and rollback.** `<userData>/filters/<sha256>.txt` (immutable), `manifest.json`
(downloaded entries only; others are bundled) and `manifest.previous.json`. Order: list
files written atomically, then previous manifest, then manifest (temp, fsync, rename),
then engines applied, then files referenced by neither manifest are removed. Rollback
is a commit of the previous manifest, so the two swap. Startup (`FilterCache.load`)
re-verifies hash, size, regular file, UTF-8, title and version against bundled metadata
and accepts only list names from `PROVENANCE.json`. A downloaded list older than the
bundled one is ignored. A damaged current set falls back to the previous one, then to
bundled, with a notice. A parse failure of downloaded lists falls back to bundled.
Bundled base-list failure keeps the existing explicit Quit/Browse-unprotected dialog.

**Transport.** `net.request` in the in-memory `horizon-list-updates` session with
`redirect: 'manual'`, `credentials: 'omit'`, `useSessionCookies: false`, `cache: 'no-store'`,
`referrerPolicy: 'no-referrer'`. It uses Chromium's network stack (Windows certificate
store and proxy). Probed on Electron 44: `session.fetch` with `redirect: 'manual'`
throws, and `'follow'` hides the final URL, so fetch cannot validate redirects. The
static guard allows `net.request`/`net.fetch` only in `update-transport.ts`, and
Ghostery's core package only in the worker.

**Applying.** `replaceEngines` swaps the balanced/strict references and status. The
selected mode is kept if still offered. Registered `webRequest` listeners, sessions,
exceptions and pages are untouched; nothing reloads, and existing injected CSS stays.
Status lists carry `origin` (`bundled`/`downloaded`), and the panel shows UTC version
times. Commands `shield-lists-check`/`shield-lists-revert` start the work and return at
once; progress is published through `BrowserShell.refresh()`.

**Limits.** Phase 2b originally shipped manual checks; Phase 3j adds opt-in scheduling.
Updates are unavailable when Shield is
unprotected. If the bundled Strict list fails its hash, Fanboy is not updatable that run.
Per-list `fetchedAt` is approximate for lists carried over from an earlier set. No
conditional requests (ETag), so each check downloads the full lists (~5 MiB).

**Verification.** 24 unit tests (`test/unit/filter-updates.test.ts`) use the real bundled
lists, the real worker and a loopback list server behind a test-only transport; the policy
is unchanged. 5 Electron checks (`test/updates/run.ts`) use the real `electronTransport`
over loopback: panel button update, no reload and audio continuing, Strict kept, new
requests blocked, cross-host redirect refused through the real transport, restart before
the first request, and panel rollback. Live check against `https://easylist.to` (scratch
script, isolated cache): all three lists updated in 1.1 s and were used on restart. Hook
guards were extended. Keyboard/screen reader/DPI checks of the panel are NOT RUN.

## Phase 2c bookmarks and history (Session 6)

**Shared storage.** `json-file.ts` now holds the file safety rules once:
- bounded, regular-file-only, strict UTF-8, schema-checked reads (`readVersionedJson`);
- atomic writes with an optional backup of the replaced file (`writeJsonAtomic`);
- damaged-file copy-aside with bounded retention (`setAside`/`asideCopies`).
`preferences.ts` was ported onto it with identical messages and behavior; its 14 unit
tests and 5 Electron checks passed unchanged.

**Bookmarks (`bookmarks.ts`).** `bookmarks.json` schema 1 remains readable; schema 2
adds one-level named folders after the first folder edit (see October 28 above).
At most 5000 bookmarks and 200 folders.
Entries must be `libraryUrl` (HTTP/HTTPS, no credentials, ≤ 2048 characters) with a
`libraryTitle` (control/format characters removed, ≤ 300). Invalid entries are dropped,
the original is copied aside and the cleaned file is written. Writes are immediate,
backing up the replaced valid file. An unreadable file restores the backup or starts
empty. A newer schema is read-only.

**History (`history.ts`).** `history.json` schema 1, at most 5000 visits within 90 days.
`TabManager` reports `did-navigate` (main frame, `httpResponseCode > 0`) and
`did-navigate-in-page` (main frame) through `onVisit`, and `page-title-updated` through
`onTitle`. Subframes and failed loads are not visits. Per-tab bookkeeping merges a
reload of the same URL into one entry and is trimmed to open tabs on each publish.
Writes are coalesced (1 s) with `flush()` on window close and `before-quit`, and only
when something changed. **No backup file**, by design: a backup would retain removed or
cleared visits. `clear()` deletes the file and every `history.*` copy set aside.

**Shell and UI.** One `panel` (`shield | downloads | bookmarks | history`) replaces the
two booleans; the same z-order mechanism and visibility check apply. Panel lists are
sent only while their panel is open: all bookmarks, or the newest 200 history rows
matching `historyQuery`. The star state is always sent. Commands carry IDs only:
`bookmark-toggle` (tab ID; URL/title read from the tab), `bookmark-open|remove`,
`history-open|remove`, `history-clear`, `history-search` (≤ 200 characters). Opening
an entry runs the existing `navigate` command. Rows are built with `textContent`.
Clear needs a second, explicit confirmation click. `BrowserShell` and its library
throw for private profiles; private windows hide the controls.

**Limits at Phase 2c.** No folders, editing, import/export or suggestions; Phase 3c adds
explicit HTML import, documented below. History stores full URLs
including query strings (it is local history; Clear deletes it). Invalid history
entries found on load are dropped without a copy (no recovery value; privacy). The
history panel shows at most 200 rows per query.

**Verification.** Unit tests: 9 library tests plus the unchanged preferences tests.
Electron: `test/library/run.ts`, 7 checks (see README "Current verification"). The
UI-only screenshot `test-results/library-bookmarks.png` was inspected: a hostile title
rendered as literal text with the direction override removed. Keyboard/screen
reader/DPI checks of the new panels are NOT RUN.

## Test harness note (Session 6, BUG-014..016)

Electron suites call `disableNativeOcclusionForTests()` (`test/harness.ts`). On the
owner's live desktop, Chromium's native occlusion calculation marked a visible, focused
suite window hidden. Every view reported `visibilityState: "hidden"`, input was dropped
and `capturePage` had no frame. Production keeps the Chromium default. Screenshots go
through `captureArtifact` and never decide a behavior result.

BUG-052 (2026-10-11): Chromium matches `:focus`/`:focus-visible` only while the window is
OS-active, so the accessibility suite's ring assertions failed whenever Windows activated
another window mid-run. The suite now calls `emulateFocusedPageForTests(ui)` (CDP
`Emulation.setFocusEmulationEnabled`) and keeps that one DevTools session attached; the
forced-colors check reuses it. To keep website-view focus theft detectable despite
emulation, ring checks also assert `tab.contents.isFocused() === false`. A regression
activates a second window and requires the panel ring to remain measurable.

## Phase 3d download Save As (Claude Code, Session 11)

**Upstream constraint (verified).** Electron's `DownloadItem.setSavePath` is honored only
synchronously inside `will-download`. Without it, Electron shows its own dialog. That
dialog is unmanaged: it cannot be stubbed or validated, and it bypasses
`download-path.ts`. Electron's Windows save dialog (`file_dialog_win.cc`) always sets
`FOS_OVERWRITEPROMPT | FOS_PATHMUSTEXIST | FOS_FORCEFILESYSTEM`, and `dontAddToRecent`
maps to `FOS_DONTADDTORECENT`.

**Design (Chromium-like).** With **Ask where to save each file** on, `will-download` still
synchronously reserves a path, but a staging one: `Unconfirmed <id>.vhpart` in the default
folder, created exclusively. The transfer starts there, so Shield, redirects, collision
safety and Chromium's quarantine annotation are unchanged. `DownloadManager.pump`
then opens `dialog.showSaveDialog(ownerWindow, …)` asynchronously, with at most one dialog
per owner window, in download order. The answer and the transfer finish in either order:

| Transfer | Answer | Result |
| --- | --- | --- |
| progressing | chosen | detail "Will be saved in…"; placed on `done: completed` |
| completed | pending | row "transfer finished · destination not chosen"; `path` empty, so reveal is refused |
| either | Cancel | `item.cancel()` or staging removed; status cancelled, "No file was kept" |
| cancelled/failed | open/late | staging removed; later answer ignored (`choice.phase` is no longer `choosing`) |
| owner window closed | open/late | transfer cancelled, staging removed, entry dropped; late answer ignored |

**Validation of the answer (main process).** `chosenDestination` accepts only a
drive-letter absolute path (≤ 4096, no control characters). UNC, `\\?\` and `\\.\` are
refused. The folder must exist (`realpath`, still a drive path, `stat` directory). The
name goes through `safeDownloadName`, so `a.txt:stream` and reserved names are rewritten
and reported. `destinationKind` refuses a folder/link/non-regular target. `decide` also
refuses any live entry's staging or reserved path. Refusals and a thrown dialog fall back
to the default folder with the reason in the row. No path ever crosses IPC: the only
new command is `download-ask {enabled: boolean}`, parsed by exact key set.

**Placement (`placeDownload`).** A replace happens only when the target was a regular file
at answer time. That consent comes from Windows' overwrite prompt, and the target must
still be a regular file at placement. Same volume: `rename`, which replaces. Otherwise:
copy. A non-consented name uses exclusive `link` (same NTFS volume; the file and its
`Zone.Identifier` stream move together) or `copyFile(COPYFILE_EXCL)` across volumes,
trying ` (1)`… on `EEXIST`. A name that appears after the answer is therefore never
overwritten. After any copy, `finishCopy` checks the stream and writes it if missing, and
reports `zoneKept: false` if it cannot (for example on a non-NTFS drive). If placement in
the chosen folder fails, the file is placed in the default folder instead. Staging deletion
checks the 64-bit file ID recorded at reservation/completion, so only the manager's own
file is removed.

**State/persistence.** `askWhereToSave` lives on the per-session `DownloadManager`. All
windows of a profile are notified, and downloads already started keep their mode. The
last chosen folder is kept in memory for the run. Private managers (`install(session,
'private')`) start off, pass `dontAddToRecent` and are never saved. The normal profile
saves the choice in preferences **schema 2** (`askDownloadDestination`). A schema-1 file
is read with Ask off and is not rewritten on load; the first save writes schema 2 and the
existing backup step keeps the schema-1 file. A restored schema-1 backup is accepted. An
older build sees schema 2 as newer and leaves it untouched. `main.ts` applies the saved
choice before the first window opens.

**Verification.** Unit tests cover answer validation (UNC/device/relative/missing/control/
length/stream/reserved names), placement (link/copy/replace/refusal/vanished target,
Zone.Identifier kept on both paths), schema-2 migration/backup/repair and exact
command parsing. `npm run test:save-as` (15 real-window checks, dialog stubbed) covers
the toggle via the real checkbox and its saved file, the owner window and options of the
dialog, a single server request per download, chosen/late/cancelled answers, the server
seeing a cancelled transfer close, confirmed replace versus a later-appearing name,
refused answers, serialized dialogs, window close with an open dialog, private
isolation, Ask off and audio/page-state continuity.
**NOT RUN:** the real dialog's appearance and overwrite prompt, true cross-volume and
non-NTFS destinations (the copy path is forced on one NTFS volume), mapped network drives
and packaged builds.

## Phase 3c explicit bookmark HTML import (Codex)

`BookmarkImporter` belongs to one normal `BrowserShell` and its bookmark store.
Choose opens Electron's asynchronous owner-bound `showOpenDialog` with single-file
HTML filters and `dontAddToRecent`; the renderer supplies no paths or candidate data.
Private windows never construct an importer and reject all three import commands.
The pinned htmlparser2 12.0.0 tokenizer was verified against its upstream API/license
and npm metadata before installation. Its six-package closure and resolved versions
are in the lockfile; notices are in `BOOKMARK_IMPORT_NOTICES.md`.

`bookmark-import-worker.ts` reads only the selected local regular `.html`/`.htm`
file. Reads are capped at 2 MiB plus one overflow byte and use strict UTF-8 decoding.
UNC paths and nonregular files (including symbolic links) are refused. The worker
operation times out at 10s with 64 MiB old-generation limits; completion/error/cancel/disposal
remove listeners, clear the timer and terminate the worker. Reading and tokenization
stay off the browsing thread. Imported data is never executed and no browser DOM,
resource fetch, subscription, favicon, password or source-profile read is used.

`bookmark-html.ts` requires the Netscape bookmark doctype and a DL list, flattens
folders, decodes entities and sanitizes titles via the existing 300-character policy.
At most 10,000 anchor entries and 5000 valid unique URLs are accepted per export.
Credential/control-bearing, malformed, non-HTTP(S) and `.onion`/`.i2p` destinations
are counted as skipped; they never enter search/address submission. First canonical
URL wins in the export; existing profile URLs retain their titles. Import times
replace source dates. The live store revalidates candidates again before merging.

Preview is in-memory only: filename (never full path), actual counts and at most 100
plain-text title/URL rows. It opens nothing and writes nothing. A window-scoped UUID
must match the current preview before explicit confirmation; old/cancelled/foreign/
consumed tokens cannot save. Closing/changing panels, tab actions and destruction
discard staging; revision checks ignore late native-picker/worker results. Duplicate
and capacity counts are recomputed from the current bookmark store in linear time.
`canChoose` depends only on bookmark persistence (BUG-023), independently of history.
Panel saving notices also use independent bookmark/history persistence (BUG-024).
BrowserState snapshots carry monotonically increasing per-window revisions. The
renderer drops older command responses/events so a delayed choose acknowledgement
cannot undo a newer cancelled/ready state (BUG-025). Equal revisions still permit
local redraws such as the history Clear confirmation; no counter is persisted.

`BookmarkStore.importEntries` builds a prospective list and IDs, validates it against
5000 bookmarks and the 32 MiB serialized-file cap (raised by BUG-050), then uses existing backup/fsync/atomic
rename handling. Only successful writes publish the new memory list and IDs. A failed
save/import leaves the old disk/live list intact, reports the failure and consumes
the preview. Nothing changes tab/view/session/Shield lifecycle or user playback.
Opening an imported row uses the existing protected address/navigation path.

**Evidence and limits.** Nine new unit tests cover entities/nesting, hostile schemes,
credentials/networks/controls, strict decoding/BOM, malformed anchors, byte/link/count
limits, selected-file reads, duplicate merge, atomic failure/backup/recovery/newer
schema/ID preservation and exact IPC shapes. Native-window tests use the real worker,
trusted UI/IPC, isolated profiles and local server requests; the picker response is
stubbed. They exercise cancellation, preview injection/resource refusal, minimum
640×400 geometry/focus/scroll, independent read-only history, ownership/stale tokens,
confirmed/failed saves, restart reads, protected opening, audio/document continuity,
malformed/oversized/empty/duplicate exports, a 100-row payload cap, current-state
duplicate changes, private refusal and late picker completion/cancel/destruction.
The inspected UI-only capture is `test-results/import-preview.png`; it does not capture
website views. Manual native picker appearance, real exported files from each named
browser, screen readers/DPI/high contrast and packaging are NOT RUN. No folders,
editing/export/sync/password imports or daily-driver claim.

Final Windows 11 Pro 10.0.26300 / Electron 44.7.0 verification: `npm ci`,
`npm run setup:electron`, typecheck/lint/build and full `npm test` PASS: 104 unit,
87 spike / 0 INCONCLUSIVE, 26 shell, 13 downloads, 12 Strict, 5 preferences,
5 updates, 7 library, 9 restore, 8 page tools, 13 media, 15 import and 6 production
instance/restart. BUG-023/024/025 are Verified/Closed. Initial full/standalone timing failures
led to bounded rendered-availability diagnostics. Main idle versus a persistently
disabled choosing UI established BUG-025; it required a product fix, not just harness
waits. The new deterministic delayed-response regression passes with ordered snapshots.
The final source/docs replay uses complete-file anchors against `0741643` and no-ops
on the reviewed tree.

## Phase 3b fullscreen and media lifecycle (Codex)

`fullscreen.ts` owns window events, a per-controller page owner and weak permission
gates. `TabManager` registers each view before navigation, after its destruction-removal
listener (BUG-022), and disposes controller/window handlers on close. Activation,
navigation, close and renderer crash clear ownership without reloading or changing
media. Entry requires an active visible nonminimized HTTP(S) top-frame tab. Unknown
contents/UI/frames deny in both synchronous permission request and check handlers;
no asynchronous stored permission callbacks or extra webRequest hooks were introduced.
Embedded-origin attribution/permissions are a separate outstanding capability.

Website preferences set `disableHtmlFullscreenWindowResize: true`, as supported by
[Electron WebPreferences](https://www.electronjs.org/docs/latest/api/structures/web-preferences).
The controller handles `enter/leave-html-full-screen` and native `enter/leave-full-screen`
events, calls BaseWindow.setFullScreen and preserves pre-existing F11 state. Browser
F11 keeps 132px chrome; page fullscreen reserves a 40px trusted origin/exit strip.
UI view bounds clip to that strip; the website fills the remaining native content bounds.
Browser events supply state, not DOM polling. The native window restores bounds and
maximization. Trusted IPC accepts exact fullscreen-toggle/exit actions, with no remote
tab, origin or script payload. Escape prioritizes fullscreen before address editing.

Exit reclaims browser control synchronously and uses one fixed DOM exit script in
isolated world 1004, separate from page and preload (999). It carries no page input,
IPC/Node bridge, gesture or downloaded code. A weak operation token blocks re-entry
while exit is outstanding; native HTML-leave events clear it, and stale completions
cannot clear a newer operation. Page main-world overrides cannot replace the isolated
Document.prototype.exitFullscreen. No media DOM modifications or autoplay injection.

`test/media/run.ts` uses real clicks and native window APIs, the existing loopback
server and isolated `%TEMP%\void-horizon-media-*` profiles. Fixture preparation captures
canvas frames and a synthetic oscillator to a **VP8/Opus WebM blob** with MediaRecorder;
tracks/context/timer stop after encoding. Play decodes the blob and a separate PCM WAV.
No microphone/camera/display access, real site, external binary or codec download.
Thirteen checks cover gestures, exact native bounds/maximization, page strip/exit,
nested F11, hostile overrides, tab ownership/refusal, find/zoom/panels/Stop, normal and
fullscreen minimize/restore, Pause/Play, navigation, protected popup closure, embedded
denial, private cleanup, beforeunload Stay, direct destruction, deliberate renderer crash
and ten tab teardown cycles. Beforeunload choice is stubbed; its native appearance is
not a manual pass. Renderer waits are bounded to 8s and predicates to 15s. DOM exit is
awaited in the harness before clicking newly revealed page controls.

Final verification on Windows 11 Pro 10.0.26300 / Electron 44.7.0: typecheck/lint/build
and full `npm test` PASS (95 unit, 87 spike / 0 INCONCLUSIVE, 26 shell, 13 downloads,
12 Strict, 5 preferences, 5 updates, 7 library, 9 restore, 8 page tools, 13 media,
6 production instance/restart). BUG-020 layout and BUG-022 destruction order are
Verified/Closed with real Electron regressions. Source replay
`python tools/patches/phase3b_media.py` no-ops on the final reviewed tree.

**Known limits.** BUG-021 is an upstream pending-promise bug matching
[Electron #37719](https://github.com/electron/electron/issues/37719). Denied requests do
not take native fullscreen, but may leave the page waiting or stall later requests.
Negative probes observe native/DOM state and permission gates, never await that promise;
they are isolated from the playing owner. No unsafe permission/API workaround is used.
An earlier video-only fixture paused while hidden with separate audio still playing;
combined audible VP8/Opus passes. No background-throttling flags/preferences changed
in production and no forced media resume. Separate strip/video captures were inspected,
not represented as a composed native screenshot. DRM/other codecs, physical suspend,
manual native fullscreen/DPI/high contrast/screen readers, HTTPS and packaging remain
NOT RUN. The Phase 2 missing controls and remaining Phase 3 gates remain outstanding.

## Phase 3a native page tools (Codex)

`page-tools.ts` owns bounded in-memory per-tab find state and native event listeners.
The trusted panel sends exact payloads: a positive tab ID, query ≤512 characters and
case option, next direction, or a fixed zoom action. Main requires the active owned
tab; the existing sender/main-frame checks apply. Dormant/fresh views remain unloaded.
There is no remote preload, page script injection or downloaded search code.

Chromium's `found-in-page` supplies real match ordinals/counts. Only the latest request
ID can update state; cancelled or superseded events are ignored. Initial calls use
`findNext: true`, subsequent matches `false`, per the
[Electron WebContents API](https://www.electronjs.org/docs/latest/api/web-contents).
Close/switch/clear uses `stopFindInPage('clearSelection')`, never activateSelection.
Real main-frame navigation and renderer crash reset queries; fragment navigation does
not. A bounded query survives panel close/tab switching in memory only. Closing tabs
and shells disposes listeners and drops state; nothing is written to normal/private
profiles or sent to search providers.

Website preferences use Electron 44's `zoomMode: 'isolated'` from creation, including
popup views, avoiding the default per-origin zoom shared by tabs. Native factors are
read back, stepped/clamped to 25–500% and reset to 100%. The mode keeps zoom across
navigation, but no app zoom persistence is implemented. New tabs/popup/private views
start at 100%; the trusted UI stays at 100%. Ctrl+F/F3/Shift+F3/Ctrl+G and standard zoom
shortcuts route through the shell from UI and website contents. All operations preserve
the live document and playing media. The panel raises the transparent trusted view,
uses text/value properties for hostile text, retains readable focus outlines and scrolls
at minimum size. Compact labels keep all toolbar panel controls reachable.

Verification: one exact/bounded IPC unit test and eight real Electron checks cover
native frame-inclusive matches, case/no-result/literal queries, wrapping, input events,
refocus/escape, late events, tab ownership, dormant views, same-origin/popup/private
zoom, bounds/navigation, Shield/media continuity and twelve create/close cycles.
BUG-018 (refocus advances match) and BUG-019 (minimum-width overflow) reproduced red
and now pass. A UI-only minimum-window screenshot was inspected, not used as proof of
composed native rendering. Native document viewers/canvas, full screen, DPI, screen
readers, high contrast, real video/DRM and suspend/resume remain unverified.

## Phase 2d dormant normal-session restore (Codex)

`session-restore.ts` stores schema 1 at `<userData>/session.json`, through `json-file.ts`.
Shape: `tabs: [{url, title}], activeIndex`. Reads are bounded to 2 MiB, 100 tabs,
4096-character URLs and sanitized library titles. Validation is strict and all-or-nothing;
credentials, non-web protocols and `.onion`/`.i2p` targets cannot restore or become search.
Duplicate URLs and blank tabs retain their positions. Writes debounce for 250 ms and
replace atomically without a backup. Over-cap snapshots retain a contiguous group
containing the active tab. A damaged file is copied aside before a blank-tab fallback;
future schemas, nonregular paths or failed copy-aside are read-only for this run.
Observers publish asynchronous write errors to the trusted UI and are disposed on close.

`TabManager` creates empty sandboxed website views with saved metadata. Restore state
is explicit (`restore`/`restorePending`), not inferred from `getURL()`. Dormant tabs are
not fresh tabs, so forwarded launches cannot overwrite them. Startup selects the saved
index without navigating. **Open saved tab**, tab selection, or Reload calls the same
policy-checked `navigate()` path as normal browsing. A supplied launch address opens
alongside all dormant tabs. Committed navigation replaces saved metadata with browser
events; failed loads report a tab-specific error and can be retried.

**BUG-017 and the deliberate opening step.** The planned automatic active-tab load was
rejected by measured runtime behavior: `document-user-activation-required` rejects
audio/unmuted-video `play()` but allows muted video. This matches upstream
[Electron autoplay preferences](https://www.electronjs.org/docs/latest/api/structures/web-preferences)
and [Chromium's autoplay policy](https://github.com/chromium/chromium/blob/main/third_party/blink/renderer/core/html/media/autoplay_policy.cc).
Every restored tab therefore stays unrequested until explicit opening. Native activation
policy remains on restored views as an audible-playback safeguard; muted video may play
once the owner explicitly opens the website. No remote preload, media injection,
certificate bypass, global runtime flag or permission bridge was added.

`BrowserShell` snapshots on live-state changes, flushes before window `closeAll()`, and
freezes capture during teardown so progressively destroyed tabs do not erase recovery.
`TabManager.closeAll()` suppresses successor loading during bulk closure. An individual
close selects its successor without opening it if dormant. If Stay retains a page,
surviving tabs are saved after the close attempt. Forced destruction flushes the last observed state.
Crash recovery uses the last atomic snapshot (up to 250 ms of changes can be lost),
with the same dormant startup; no media/form/navigation-stack state is persisted.
Private shells reject a SessionStore before creating a window; normal history Clear
does not erase open-tab recovery. Dormant views still cost memory; these are not sleeping
tabs. No scheduled updates, permission grant UI or private-window controls are implied
by this milestone; those Phase 2 gates remain outstanding alongside trusted HTTPS tests.

**Verification.** Six storage unit tests; `test/restore/run.ts` nine real-window checks;
`test/instance/run.ts` six production-process checks including normal restart and forced
process termination. Server-observed requests prove no restore navigation at startup,
then Shield/cosmetics before explicit load. Tests prove background started audio,
native policy limits, corrupt-file notice, asynchronous save errors, private isolation,
Stay and teardown without waking deferred pages. WAV audio/video elements exercise
activation, not real video codecs. Manual native dialogs/DPI, fullscreen, suspend/resume,
trusted HTTPS fixtures and packaging are NOT RUN.
