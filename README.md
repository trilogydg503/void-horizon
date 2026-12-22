# VOID HORIZON

**Own your horizon.** A Windows 11 web browser with ad and tracker blocking built in, made for everyday
browsing. It is built with TypeScript and Electron (Chromium), and its blocker is called **Horizon Shield**.

![VOID HORIZON showing this project's GitHub page, with the Horizon Shield panel open and 8 requests blocked on the page](docs/images/void-horizon.png)

> **Status: personal project, early version (0.1.36).** Its author uses it daily, but it has not had an outside
> security review and is not presented as a replacement for Brave or Chrome. There is no ready-made download yet:
> you build it from source.

## What it does

- **Blocks ads and trackers** before the request is sent, using EasyList, EasyPrivacy and uBlock filters. **Strict**
  mode adds Fanboy's Annoyance List. You can turn blocking off for one site and back on again.
- **Shows what it blocked**: a counter for each page and a local request inspector.
- **Removes YouTube video ads** (on by default). YouTube changes often, so this can stop working at any time.
- **Private windows** keep cookies, history and site data in memory only and clear them on close.
- **Site permissions** such as camera, microphone and location are blocked until you allow them.
- **Everyday browsing:** tabs you can rearrange, bookmarks, history, session restore, find, zoom, downloads, dark and
  light themes, and a viewer for PDF, Markdown and Word (DOCX) files.
- **No account, telemetry, cloud sync or paid service.**

## What to know first

- Windows 11 (x64) only.
- Builds are not signed with a Windows certificate. A PC with **Smart App Control** on blocks them from starting.
- No blocker catches every ad, and some sites may need Shield turned off to work.
- Chrome extensions are not supported, and playback of protected (DRM) video has not been verified.
- It does not make you anonymous. Websites, your network and your internet provider can still see your traffic.

## Try it

You need Windows 11, [Git](https://git-scm.com/) and [Node.js 24](https://nodejs.org/). In PowerShell:

```powershell
git clone https://github.com/trilogydg503/void-horizon.git
cd void-horizon
npm ci
npm run setup:electron
npm start
```

## Find your way around

- [Setup and all commands](#setup-and-commands-powershell-from-the-repository-folder) and
  [launch and controls](#launch-and-controls)
- [How Horizon Shield works](#horizon-shield-current-state) and [private windows](#private-windows)
- [Troubleshooting](#troubleshooting) and the [Bug Tracker](Bug%20Tracker.md)
- [Installing on another PC](INSTALL.md) and [architecture](docs/ARCHITECTURE.md)
- [Status notes](#status-notes): dated release and test history
- [License](#license): GPL-3.0-or-later

In these docs `DESKTOP-HOME` stands for the PC that holds the update share; use your own PC name. "The owner" is
the project's author. Commit IDs quoted before December 21, 2026 are from before the history was cleaned for
publishing; [docs/COMMIT-MAP.txt](docs/COMMIT-MAP.txt) lists the old and new IDs.

## Implemented (spike level, verified by automated tests)

2026-10-15 BUG-063 fix (`b8ab811`): filter updates check an existing cache entry's
regular-file type, 16 MiB limit and incoming byte length before reading it for reuse.
Oversized/corrupt files are atomically replaced; links are not read for reuse. A
directory-link replacement can be refused by Windows, leaving current protection
active. All five cache controls and native panel/update/restart/rollback checks pass,
including uninterrupted started audio. BUG-070 (`ab4ae0d`) limits unanswered Save As
choices to eight per window, preserving existing bytes and showing a refusal when
full; the native Save As suite passes **22/22**. New packages/full-suite results are
recorded separately below and in [HANDOFF.md](HANDOFF.md).

2026-10-14 overwrite-recovery milestone: **Save failed / Save again…** retains
downloaded bytes when Windows refuses a selected destination and retries saving
without another download. Cancel, private/window closure and substituted files are
handled; started audio/document identity is preserved. BUG-067/068/069 are fixed;
BUG-064 awaits original owner acceptance. Full source **631/631** and final Windows
package **50/50** PASS, exit 0, with final affected Save As **21/21** after a test-only
loop-evidence correction. New candidate: `save-retry-final-2026-10-14`.

2026-10-13 audit/download-folder milestone: **Downloads → Change folder…** and
**Reset to default** are implemented, with normal-profile persistence and independent
private choices. Source **626/626** and fresh Windows package **49/49** PASS, exit 0;
typecheck/lint/build PASS. BUG-060 history-deletion recovery and BUG-061 manifest bounds
are fixed in `3ddad57`; BUG-063 was left open then (source fix above). The new
folder-picker answers are automated stubs; its native presentation still needs a manual
check. [Audit](docs/AUDIT-2026-10-12.md). Runtime and dependency pins are unchanged.

2026-10-12 startup follow-up: BUG-056's disk/GPU cache collision reproduces in
lock-losing secondary launches. Those windowless processes now exit immediately
after forwarding; primary windows retain normal shutdown and storage cleanup.
The new startup regression covers cold/immediate/reused/overlapping/simultaneous
launches, persistent fixture cookie/local storage and first-request blocking.
[Evidence and commands](docs/STARTUP-CACHE.md). The original owner-profile reopen
still needs confirmation; no profile repair or cache wipe is performed.

Historical 2026-10-11 full verification (Claude catch-up): typecheck/lint/build PASS, **590/590 source checks**
and **31/31 rebuilt Windows package checks** PASS. YouTube support now includes
frame CSS and a fixed early player-data behavior with server-observed fixture ad
selection prevention. The owner confirmed ad-free signed-in Strict playback on
2026-10-11 at 15:54; normal video/audio and no visible sponsored card are shown.
The owner then confirmed long ad-free playback in both normal and signed-out private
windows at 16:29; **BUG-053 is Verified/Closed** for the reported watch-page behavior.
[Evidence, supported paths and limits](docs/YOUTUBE-ADS.md).
The development sync-policy timing defect **BUG-054** is Verified/Closed.
BUG-048/049/050/051 are Verified/Closed.
Launch the current [VOID HORIZON executable](release/rekey-2026-10-24/VOID%20HORIZON-win32-x64/VOID%20HORIZON.exe)
(October 24 replacement key: authenticated installation and BUG-101/102 path fixes, prior PDF/Save/toolbar fixes,
Electron 44.9.3, Markdown 15.0.3,
library-only DOCX packaging, clean-link/popup repairs, native text editing, selection polish,
page-owned editing shortcuts, bookmarks in new tabs, a reachable tab strip and crashed-tab
guidance; prior source 834/834 before key replacement with real clipboard NOT RUN,
fresh package 74/74 PASS) after
closing any older build at a playback stop; keep its whole folder. Manual release
gates remain open. `share-2026-10-15`, `viewer-2026-10-15`, `electron-4472-2026-10-15`
and `save-retry-final-2026-10-14` are retained unchanged for rollback.
The older `release\0.0.1` package remains available and unchanged.

Audit of `4601e9c` (2026-10-11) found three product defects despite passing tests.
The follow-up fixes preserve files when Save As sanitization changes the selected
name (**BUG-048**) and let valid 5,000-entry libraries survive restart (**BUG-050**).
The BUG-049 fix now saves startup history pruning and retries failed writes.
BUG-051 is fixed: launcher verification uses a guarded disposable profile and no
longer opens the owner's profile; it is included in the full test chain.
**BUG-052** (a Site permissions focus-visibility failure at 100% scale) is closed as a
test-harness defect: the check needed the suite window to be the OS-active window, and
Chromium hides focus rings in an inactive window. The accessibility suite now uses
test-only focus emulation, with a red/green regression; full `npm test` PASS
**550/550** (accessibility 85/85). No product code changed. BUG-041 shares that
mechanism and is Fixed — awaiting verification. BUG-021 is the remaining upstream
fullscreen limitation.
Release acceptance also requires the remaining manual gates. Evidence is in
[`docs/AUDIT-2026-10-11.md`](docs/AUDIT-2026-10-11.md) and
[`Bug Tracker.md`](Bug%20Tracker.md).

- Separate trusted local UI with a restricted `void://browser/` protocol, CSP,
  sandboxed preload and sender/frame/payload/ownership-validated IPC
- Tab strip, new/close/switch tabs, live titles/loading/audio state; hostile titles
  rendered as text, with the actual URL displayed separately from editable input
- HTTPS-preferred address parsing, explicit HTTP, submission-only search using
  DuckDuckGo or Bing (selectable; saved for the normal profile); bare words such as
  `3.14` or `node.js` are searched, not opened as hosts (public-suffix aware)
- `.onion`/`.i2p` address explanation; never submitted to clear-web search
- Back, forward, reload, stop and keyboard shortcuts; unsaved-page Stay/Leave prompt
- Icon-backed development desktop launcher, without an installer or admin rights
- New tabs show the dark VOID new-tab surface; no generic application menu. A popup
  whose content a site wrote into `about:blank` shows `about:blank` and **Blank page ·
  no web address**, never the browser's "New tab" label (BUG-071)
- Horizon Shield panel (toolbar button): per-page and per-window blocked counts and
  "Turn off for <site>" / "Turn back on", with an explicit Reload button
- Opt-in request inspector within Shield: observed network decisions for this window,
  redacted targets, safe engine-rule representations, pause/clear and automatic clearing on close
- Balanced/Strict selection in the Shield panel: default Balanced uses EasyList +
  EasyPrivacy; Strict adds Fanboy's Annoyance List. It applies to every window of the
  profile, preserves explicit site exceptions and never automatically reloads media.
- Filter lists in the Shield panel: per-list on/off with purpose, version, bundled/downloaded
  origin, approved source, license and attribution; at least one ads/tracker list stays on
- Saved preferences for the normal profile: search provider, Shield mode and site
  exceptions are restored before the first page loads (see "Saved preferences")
- Normal-profile bookmarks/history and recoverable tab order, titles and selection.
  Saved tabs stay dormant after restart; **Open saved tab**, selecting a tab or Reload
  opens it through the protected navigation path (see "Session restore").
- Explicit local bookmark HTML import: bounded off-thread parsing, plain-text preview,
  duplicate counts, confirmed atomic merge and safe cancellation (normal profile only)
- F11 native window fullscreen and top-frame page fullscreen: persistent origin/Exit strip,
  Escape, safe tab/navigation/close/crash handling and tested media continuity
- Find / Zoom panel (Ctrl+F): native page/frame matches, case sensitivity, next/previous,
  clear and close; per-tab zoom persists across navigation for this run only.
- Downloads panel (toolbar button / Ctrl+J): actual received bytes, source and initiating
  origin, cancel, retry, explicit Open and Show in folder; no automatic file opening.
  Optional **Ask where to save each file** opens an owner-bound native Save As per
  download; nothing is overwritten without Windows' own confirmation (see "Downloads").

- Website tabs as sandboxed, context-isolated `WebContentsView`s with no Node access
- Horizon Shield network blocking (Ghostery engine) attached to every session before
  its first navigation. Covers subresources, subframes, redirects, WebSockets and
  service-worker fetches. `$third-party`/`domain=` rules are judged against the
  requesting document's origin, not the page-controlled referrer.
- Cosmetic element hiding: top-frame CSS plus hostname CSS in owned HTTP(S) frames;
  general downloaded scriptlets remain disabled. A fixed, locally authored early
  YouTube player-data behavior removes supported ad arrays while
  **Remove YouTube video ads** is on (the default since December 16; off by default from
  BUG-128 until then) and site protection is on. Owner watch-page acceptance is recorded; unsupported paths remain.
  See [details](docs/YOUTUBE-ADS.md).
- A single policy pipeline owning all `webRequest` hooks, so diagnostics cannot replace
  blocking
- Private windows: toolbar / Ctrl+Shift+N, visible private badge/title, independent
  in-memory sessions and choices, protected popups, storage cleared after contents close
- Popups: unsolicited ones denied; user-initiated ones open as tabs with `window.opener`
  kept, unless the active lists' `$popup` rules name the target (BUG-141; see "Horizon Shield")
- Navigation policy: website tabs cannot navigate to `file:`, `chrome:` and similar
- Optional third-party cookie blocking (experimental, off by default, applies at next
  launch, no per-site exceptions; see "Third-party cookies")
- Default-deny permissions with explicit, origin-scoped controls in the Shield panel;
  active top-frame fullscreen and Chromium gesture-gated clipboard writes retain their policy.

Details, evidence and gaps: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Planned (not implemented)

Remote address-bar suggestions, automatic permission prompts/device choosers,
further media/DRM/suspend verification, manual screen-reader/DPI checks, a documented Brave comparison,
installer/signing and further packaged Windows acceptance.
Reopen, history URL completion, named bookmark folders/export and download
pause/resume with persistent records are implemented in source. Phases are defined
in `AGENTS.md`.

Next feature slices (owner-requested 2026-10-15):

- **Text editing, remaining acceptance (owner-requested 2026-10-18)** — the first
  native shortcut/context-menu slice is implemented (see "Text copy, cut and paste").
  Owner-confirmed copying/pasting into LibreOffice Writer has a scoped PASS;
  reverse transfers, OS formats, native menu selection/DPI/Narrator,
  PDF-plugin text and image/file/custom-editor compatibility remain unverified.
  Plan: [`docs/PLAN-TEXT-EDITING.md`](docs/PLAN-TEXT-EDITING.md).
- **Document viewer, remaining gaps** — rendering XLSX,
  PPTX and other office formats (they show "Can't preview this file" with Download).
  Text, PDF, Markdown and DOCX are implemented (see "Document viewer").
  Plan: [`docs/PLAN-DOCUMENT-VIEWER.md`](docs/PLAN-DOCUMENT-VIEWER.md).
- **Page sharing, later options** — the Windows 11 share sheet (not available through
  Electron; needs reviewed native interop) and sharing a YouTube video at its current
  time. The Share panel itself is implemented (see "Sharing a page").


## Windows prerequisites

- Windows 11
- Node.js 24 and npm (developed on Node 24.19.0, npm 11.17.0)
- Building the first-install bootstrap requires the exact reviewed Node 24.19.0 win-x64
  binary; the builder verifies its official SHA-256 and includes a portable copy and full
  license. See [bootstrap maintenance](docs/INSTALL-BOOTSTRAP.md). Destination devices
  do not need Node installed.
- Git for Windows (its bundled OpenSSL generates disposable test certificates), or Git
  plus an `openssl` executable on PATH; no certificate-store installation is needed
- Python 3 (only for checked-in source patch scripts and `tools\update_baseline.py`; not
  needed to launch). Patch replay verified identical on Python 3.15.1 and 3.14.7. Replay
  only the script for the change at hand: older scripts either report "already present"
  or abort with "nothing written" because later patches rewrote their anchors.

No administrator rights, WSL, paid API keys, or accounts are needed.

## Setup and commands (PowerShell, from the repository folder)

```powershell
cd "C:\Void Horizon"
npm ci
npm run setup:electron   # required for direct Desktop shortcuts after npm ci
```

To install a **missing Desktop shortcut**, run this from PowerShell in
`C:\Void Horizon` after `npm ci`:

```powershell
npm run launcher:desktop
```

This installs the pinned Electron runtime, builds the app and creates
`VOID HORIZON.lnk` on your Windows Desktop with the project icon. Double-click
**VOID HORIZON** to browse; no terminal is needed afterward. Keep the project
folder and `node_modules` in place. A correct existing shortcut can be kept: after
running `npm ci`, run `npm run setup:electron` and `npm run build` to repair its
target. The creation command refuses to overwrite an existing shortcut.

`npm ci` reinstalls the locked dependencies; it can remove the previously
downloaded Electron binary. Electron's command-line launcher can download it on
demand, but a Desktop shortcut directly targeting the executable cannot. The
packaged app under `release\prerelease-2026-10-21` is independent of `node_modules`.

**Dependency recovery:** do not use `npm audit fix --force` for the known BUG-083
warning. It cycles Mammoth between a reviewed modern version and an incompatible
old release with additional advisories. Keep the exact reviewed manifest/lockfile
pins. `npm audit` still reports three moderate dependency nodes for one upstream
sprintf-js advisory; Windows packages exclude the unused Mammoth CLI dependency
chain. This is not a zero-advisory source install. `npm fund` only lists optional
sponsor links; no payment is needed. See [maintenance evidence](docs/MAINTENANCE-2026-10-17.md).
The [npm audit documentation](https://docs.npmjs.com/cli/v11/commands/npm-audit/)
explains that `--force` permits breaking dependency changes; the
[sprintf-js advisory](https://github.com/advisories/GHSA-hp3w-g68c-fv3c) currently
lists no patched release.

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript check (no output files) |
| `npm run lint` | ESLint with type-aware rules |
| `npm run build` | Clean `out\`, compile main/preloads and browser renderer |
| `npm run test:unit` | Serial Electron binary setup, then address/command/navigation policy and hook-ownership tests, after a build |
| `npm run test:spike` | Electron end-to-end spike against the local fixture server, after a build. Opens a window for about a minute. |
| `npm run test:shell` | Real Electron shell regressions against local fixtures, after a build |
| `npm run test:beforeunload` | Native rapid Stay→Leave via main/IPC, concurrent closes, unsaved form/audio continuity, window-close races and listener disposal, after a build |
| `npm run test:private` | Native private launcher/shortcut, first-request/popup protection, separate storage/choices/downloads, Stay/Leave/audio, handler cleanup, normal-window reopening and minimum-size identity, after a build |
| `npm run test:downloads` | Real Electron download, Windows metadata, private cleanup and media regressions, after a build. Also Open: panel and window checks, program question (Cancel default), ordinary files, Windows refusal, moved file. Windows' open and the question are stubbed, so nothing actually opens |
| `npm run test:download-folder` | Native folder Change/Reset controls, saved migration/reopen, real downloads/ZoneId, active destinations, Save As serialization, invalid/unavailable paths, failed saves, private/late-answer and audio checks; picker answers are stubbed, after a build |
| `npm run test:strict` | Actual bundled-list network/cosmetic, mode/exception/private/popup/audio and short-window regressions, after a build |
| `npm run test:youtube` | Real YouTube rule checks plus loopback page/frame CSS, ad-break server evidence, normal/private/restore/SPA/exception/list/audio regressions; does not prove live player-ad prevention |
| `npm run test:youtube-player` | Document-start player-data pruning with actual server ad-selection absence, private/Off/list/restore/popup/SPA/native-response/audio checks; does not prove all real YouTube ads are prevented |
| `node --test out/test/unit/youtube-coverage.test.js` | Offline YouTube rule check (also part of `npm run test:unit`): asks the Shield engine for cited ad/tracking endpoints (blocked), normal playback requests (allowed) and watch-page ad-slot CSS, against the bundled lists **and** the installed browser's downloaded lists (read-only; NOT RUN/skipped when none). Names any case a list update lost. Also proves player-data pruning on a sanitized fixture. See [YouTube canary](docs/YOUTUBE-CANARY.md) |
| `powershell -NoProfile -ExecutionPolicy Bypass -File ".\tools\canary\Invoke-YouTubeCanary.ps1"` | **Live YouTube canary, on demand only (not in `npm test`).** Plays each owner-approved video in `tools\canary\youtube-videos.txt` once for about 60 s: muted, signed out, in a throwaway TEMP profile that is deleted afterwards. It never touches your profile or running browser. PASS = played with **no ad seen during this run** (never "all ads blocked"); FAIL = ad observed; INCONCLUSIVE (consent/bot check/unavailable/didn't play) never counts as PASS. Appends a row to [docs/YOUTUBE-CANARY.md](docs/YOUTUBE-CANARY.md). Run before releases, after list updates and after Electron upgrades. Opens a visible muted test window |
| `npm run test:preferences` | Real Electron saved-preference regressions: restart restore before the first request, audio continuity, recovery and private isolation, after a build |
| `npm run test:instance` | Launches the production app with an isolated `--user-data-dir` (plain Node harness): one process per profile, forwarded addresses, lock release, normal restart and crash recovery, after a build |
| `npm run probe:startup-cache` | BUG-056 diagnostic mode: cold/immediate/reused/overlapping production launches with a fresh TEMP profile, bounded process output, server-observed persistent cookie/local-storage and Shield checks; records observed cache errors. Optional `-- --packaged-exe=<absolute executable path>` |
| `npm run test:startup-cache` | The same probe with required complete output and zero disk/GPU cache errors; part of `npm test` and the packaged gate, after a build |
| `npm run test:sockets` | BUG-058 gate: the idle browser (fresh TEMP profile) owns no TCP listener or UDP endpoint beyond loopback; part of `npm test`. Optional `-- --packaged-exe=<absolute executable path>` |
| `npm run probe:sockets` | Adds a WebRTC ICE page: records Chromium's wildcard UDP binds, requires no non-loopback TCP listener and only mDNS-named candidates. Not in `npm test`: it may raise the Windows Firewall prompt for an executable with no rule |
| `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\firewall-rules.ps1` | Read-only list of Windows Firewall rules for VOID HORIZON / Electron executables |
| `npm run test:launcher` | Guarded Windows fixture shortcut with a fresh TEMP profile; rejects unsafe arguments before launch, verifies real launch, idle history pruning, normal window close after startup with exit code 0, and (BUG-112) that closing the window while it is still starting quits normally with exit 0; never changes the real desktop shortcut |
| `npm run test:updates` | Real Electron list updates from the Shield panel with the production transport against a loopback list server: off-thread swap, no reload, refusal, restart, rollback, after a build |
| `npm run test:scheduled` | Opt-in native controls, real scheduled downloads and server-observed rules, failure/backoff, simulated power resume, private snapshots, normal reopening, media and minimum-size status, after a build |
| `npm run test:lists` | Native Filter lists choices: provenance text, keyboard off/on, server-observed effect, refusals (last ads/tracker list, unknown names, closed panel, private windows), no download of lists that are off, Strict follow-up, audio continuity, restart before the first request and minimum-size controls, after a build |
| `npm run test:cookies` | Two native launches over one fixture profile: default cookies reach a cross-site embed; the keyboard opt-in saves and says "after restart"; the next launch blocks embedded frame/subresource cookies at the server in normal and private sessions, keeps top-level cookies and truthfully reports opt-out until restart, after a build |
| `npm run test:permissions` | Native camera/microphone requests with synthetic devices, checks/notification requests, embedded/popup scopes, revocation, normal storage, private cleanup, IPC refusals, Shield/audio and minimum-size keyboard controls; no owner clipboard/location/device access, after a build |
| `npm run test:serial` | Native Web Serial chooser (BUG-139): real `requestPort()` with Cancel/Escape/panel/tab-switch/navigation/close/crash cancellation, refused stale/forged IPC, embedded and gesture-less requests, private windows and background audio. Also connects the owner's radio on **COM4** whenever Windows lists it: opens and closes it at 38400 baud, writes nothing, then checks that Block all forgets it. NOT RUN (never FAIL) when COM4 is not listed. `npm run test:serial -- --port=COM3` names another port, which must be listed; `--port=none` skips the hardware stage. After a build |
| `npm run test:library` | Real Electron bookmarks/history: recorded visits, hostile titles, panels, Shield on opened entries, clear, restart, damaged file, private isolation, after a build |
| `npm run test:bookmark-folders` | Native create/rename/move/delete and escaped HTML export, save/cancel/late dialog answers, private refusal and media; dialog answers stubbed |
| `npm run test:reopen` | Native successful/Stay/Leave close, shortcut/menu reopen, private exclusion, Shield and audio continuity |
| `npm run test:download-resume` | Native pause/resume, exact bytes/Internet marking, no-range server, owner/private isolation, clear, and fresh-process history restoration |
| `npm run test:autocomplete` | Inline bookmark matching, native typing/selection/delete/Escape/accept/submit, stale replies, tab drafts, local-only lookup/IPC refusal, private isolation and advancing audio, after a build; no owner profile or clipboard |
| `npm run test:restore` | Real Electron dormant restore, explicit opening with Shield/cosmetics, media activation, close/Stay, damaged-file and failed-save notices, private isolation, after a build |
| `npm run test:page-tools` | Native find/frame counts, shortcuts, same-origin/popup/private zoom isolation, media continuity, cleanup and minimum-window controls, after a build |
| `npm run test:media` | Native fullscreen, local VP8/Opus and PCM playback, minimize/restore, ownership/refusal, popup/private/Stay/crash/destruction checks, after a build |
| `npm run test:live-mp3` | **BUG-159 Electron-upgrade blocker.** Runs the Electron Fiddle in `test\live-mp3\fiddle` (the test case filed as [electron/electron#56431](https://github.com/electron/electron/issues/56431)) on the pinned runtime: a live MP3 radio-style stream on 127.0.0.1 must reach `loadedmetadata` within 10 s of audio and play. Hidden muted window, throwaway TEMP profile, about 6 s. A runtime with the upstream Chromium 161 delay fails in about 30 s: do not upgrade to it. Try a candidate before bumping with `npm run test:live-mp3 -- --electron="C:\path\to\electron.exe"`. Also in `npm test` and the open-bug gates, after a build |
| `npm run test:appearance` | Native Theme (Dark/Light/Match Windows) and Force dark mode on light websites: painted pixels of loopback light and dark-aware pages, live switching without reload, new tabs/cross-origin/popups, playing audio/video kept, private windows follow but cannot change, sessions detached when off, saved schema 8; fails if a runtime upgrade stops turning light pages dark, after a build |
| `npm run test:import` | Isolated native-window import controls, actual worker parsing, hostile preview, confirmed/failed saves, Shield navigation, media continuity and private/owner isolation; file picker response is stubbed, after a build |
| `npm run test:save-as` | Real Electron "Ask where to save": owner-bound dialog, chosen/cancelled/late answers, confirmed replace vs. numbered names, refused network/folder/missing paths, serialized dialogs, window close, private isolation, saved choice and audio continuity; the Save As response is stubbed, after a build |
| `npm run test:viewer` | Document viewer: real transfers into the viewer cache with server-counted fetch-once (one-time link, POST), inert text/CSP, "Can't preview", Download/Open in app/Print/Ask mode with ZoneId=3, normal path for other types and gesture-less downloads, cache deletion, private isolation and audio continuity, plus document-toolbar geometry at 640–1280 px and PDF tab names (BUG-081/082); Save As, print and Windows open are stubbed, after a build |
| `npm run test:viewer-save-history` | BUG-122: cached PDF/DOC/DOCX/Markdown/text/JSON saves create Completed rows; Save As/cancel/failure, explicit Reveal/Open in app, POST fetch-once, persistence/Clear, private exclusion, late answers and advancing audio; dialogs/apps/Explorer stubbed |
| `npm run test:pdf-popups` | Native PDFium rendering for delayed HTTP/blob popups and embedded PDFs, original-byte saves, Print/Ctrl+P controller dispatch (printer stubbed), unknown-length 100 MiB cap, private cleanup and audible media, after a build |
| `npm run test:share` | Share panel with the clipboard and mail handler replaced before any window opens (never the real clipboard): real addresses, clean links, hostile titles, QR, refusals, document/private tabs and audio continuity, after a build |
| `npm run test:text-editing` | Native keyboard/focus/editability and focused-frame editing with simulated clipboard contents/availability: Unicode, rich/plain dispatch, unavailable-format/read-only denial, stale targets, documents/private and audio, plus Print selection (menu rule, exact text, and the real print page rendered to PDF with the Windows dialog stubbed); shared with ASAR, no OS clipboard contents read or written, nothing printed |
| `npm run test:clipboard` | **Uses the real Windows clipboard (owner-approved).** Backs it up first, refuses to run if it holds copied files or other formats it cannot restore (reported NOT RUN; later suites still run; Chromium "copied from" metadata is simply dropped), and restores and verifies it afterwards (text exactly, images by pixels). Covers Ctrl+C/X/V, Ctrl+Shift+V, Insert/Delete alternatives, rich HTML, menu Copy/Paste, a site's own copy handler, cross-origin frames, the address bar (including Paste and go), private windows and round trips with a separate PowerShell process. Set `$env:VOID_HORIZON_SKIP_CLIPBOARD = "1"` to skip it (reported NOT RUN). Avoid copying while it runs; its test strings may appear in Win+V history |
| `npm run test:blob-popups` | Native owned-frame blob admission, noopener, exact origin/isolation, foreign/opaque/gesture refusal, teardown, private disposal and audio, after a build; shared with the ASAR gate |
| `npm run test:scriptlets` | Native filter scripts (BUG-143) on loopback fixtures: each built-in script acts before the page's first script; a refused `nowoif` pop-up never reaches the fixture server; other host, YouTube player origin, site Off and private windows; opens a visible test window, after a build |
| `npm run test:procedural` | Native procedural cosmetics (BUG-142) on loopback fixtures: `:has-text`, regex text, nested `:has`, `:upward` hide their elements, late DOM/text changes are caught, `:remove()` is not applied, no page-world leaks, other hosts/site Off/private windows; opens a visible test window, after a build |
| `npm run test:popups` | Native `$popup` rules (BUG-141) against real clicks on loopback fixtures: click-anywhere pop-unders, `target=_blank` ad links, blank-then-redirected and redirect-hop pop-ups never reach the fixture ad server; `third-party`/`domain=`/`@@` exceptions, real pop-ups still open with `window.opener`, subframes unaffected, site Off, private windows, counter; opens a visible test window, after a build |
| `npm run test:accessibility` | Isolated native keyboard, panel/tab focus, minimum-window geometry, accessibility-tree names and emulated contrast/reduced motion at 100/125/150/175/200% device scales, after a build |
| `npm run test:inspector` | Real network decisions, redaction/caps, pause/clear, ownership/private/disposal, native controls/geometry and audio continuity, after a build |
| `npm run test:https` | HTTPS/WSS multi-origin fixtures: cold/new/restored/private/popup blocking, source context, service workers, cosmetics/exceptions, isolation, certificate refusal, bundled lists and audio continuity, after a build. Keeps a Chromium network log (deleted on pass); if a failure coincides with a proven Windows network change (Wi-Fi/IP change → `ERR_NETWORK_CHANGED`, BUG-066) it says so and reruns once |
| `npm run test:router-login` | BUG-136, in `npm test` after HTTPS: a loopback HTTP-only "router" with a login form. A typed address fails over HTTPS, **Open over HTTP** appears with nothing sent in plaintext, the offer is bound to its tab, one click loads the page marked Not encrypted with Shield still blocking, the login form posts, a refused port gets the offer and a failed HTTP attempt ends with the plain error, and a non-local address gets none. Never contacts a real router |
| `node node_modules/electron/cli.js tools/soak-lifecycle.mjs <label> 300` | Not in `npm test` (several minutes): 300 tab open/load/close cycles plus 20 renderer crash recoveries with audio playing; checks contents/listeners/processes return to baseline, Shield still blocks, crashed tabs explain themselves; writes `test-results/soak-<label>.json` |
| `powershell -NoProfile -ExecutionPolicy Bypass -File tools\repeat-suite.ps1 -Suite test:https -Runs 25 -Label <label>` | Repeats one native suite to hunt intermittent failures; keeps logs of failing runs only |
| `npm test` | Build, unit tests, all local native browser suites, production instance/restart tests and guarded Windows launcher verification |
| `npm run bench` | Build, then the runtime and startup benchmarks below (about 3 minutes; opens windows and plays the low test tone). Not part of `npm test`. See [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md) |
| `npm run bench:runtime` | After a build: Shield init, per-request decision cost, protected page loads (Balanced/Strict × inspector closed/capturing/paused), tab activation, memory by process type. Optional `-- --rounds=N --decision-passes=N --init-samples=N` |
| `npm run bench:startup` | After a build: production launches with isolated profiles; spawn → first request / page loaded and process-tree memory. Optional `-- --samples=N` |
| `npm start` | Build and open the browser shell. Pass a URL: `npm start -- https://example.com` |
| `npm run launcher:desktop` | Install pinned Electron, build and create a missing `VOID HORIZON.lnk` on the Windows Desktop |
| `npm run package:windows` | Build an unsigned Windows x64 folder with ASAR, the icon, bundled lists and dependency notices; refuses existing output |
| `npm run licenses:refresh` | Maintainer-only network check: record exact published upstream source revisions for shipped MPL dependencies; review/commit after dependency changes |
| `npm run package:fixture` | After a build, package a separate native test companion; never distribute it |
| `npm run test:packaged` | Archive/fuse/license readback, actual production launches/cookie choices and companion worker/media/download checks, plus positively populated private cookies/local storage/IndexedDB/cache/service-worker isolation and post-close inspection; requires both packages |
| `powershell -NoProfile -ExecutionPolicy Bypass -File test/launcher/run.ps1 -IsolationOnly` | Shortcut creation, overwrite refusal and isolation checks without starting the app; the full launcher test runs in `npm test` |

To verify a new build while keeping an existing package available, use a fresh
build label after `npm run build`:

```powershell
node scripts/package-windows.mjs --build-label=my-preview
node scripts/package-windows.mjs --fixture --build-label=my-preview
npm run test:packaged -- --build-label=my-preview
```

These outputs live in `release\my-preview` and `release\my-preview-fixture`.
Labels contain 1–48 lowercase letters/digits/hyphens, starting with a letter;
existing outputs are refused. Keep each complete package folder. This does not
move or replace older packages or restart playing pages.

After `npm ci`, `npm run test:unit` installs Electron once before parallel Node test
processes start. The same step runs in `npm test`; it prevents concurrent lazy binary
extraction failures (BUG-042). A first setup needs the Electron download or its local cache.

Spike results are written to `test-results\spike-results.json` (git-ignored). The spike
uses a temporary profile under `%TEMP%\void-horizon-spike-*`; the next run deletes it.
Shell tests use their own fresh `%TEMP%\void-horizon-shell-*` profiles and leave them
for inspection; they do not touch the normal profile. Results and the rendered shell
preview are in `test-results\` (ignored). The original suites use HTTP on `*.localhost`;
the HTTPS suite also uses four loopback HTTPS origins and secure WebSocket upgrades.
It generates a two-day local CA and server certificate under fresh
`%TEMP%\void-horizon-https-*` (unit checks use `void-horizon-tls-unit-*`). Only its
disposable website sessions trust that exact signed certificate, for those four exact
hostnames and valid dates. Other certificates/hosts use Chromium's normal verification;
an ordinary session still refuses the fixture CA. No global bypass, production TLS
change or Windows certificate-store write occurs. Profiles and test keys remain under
the temporary folder for inspection; none are committed. Results:
`test-results\https-results.json`. The test WSS endpoint records upgrades then returns
403; this proves interception/delivery of the handshake, not a full WebSocket conversation.
Certificate generation checks `%ProgramFiles%\Git\usr\bin\openssl.exe` first, then
`openssl` on PATH; add OpenSSL to PATH for a custom Git installation.
Download tests use fresh `%TEMP%\void-horizon-downloads-*` profiles and file destinations;
they leave only fixture files there, never use the owner's Downloads folder or clipboard,
and stub Show in folder to avoid opening Explorer. Unit filename tests use their own
`%TEMP%\void-horizon-download-path-*` folders. Results: `test-results\download-results.json`.
Save As tests use fresh `%TEMP%\void-horizon-save-as-*` profiles, default and "chosen"
folders and a loopback server; the native dialog is replaced by a recorded stub, so its
appearance is not tested. Placement unit tests use `%TEMP%\void-horizon-place-*`.
Results: `test-results\save-as-results.json`; UI-only capture `save-as-panel.png`.

Electron suites open real windows and may run while other windows cover them. They turn
off Chromium's native window-occlusion calculation (test-only switches in
`test\harness.ts`), so a covered window is not treated as hidden. The accessibility
suite also enables test-only DevTools focus emulation on the browser UI, so a focus
ring check is not hidden when Windows activates another window mid-run (BUG-052).
Production keeps Chromium's default. Screenshots in `test-results\` are inspection artifacts. A refused
capture prints `NOT CAPTURED` and removes any stale image. It never fails or passes a
behavior check.

Preference tests use fresh `%TEMP%\void-horizon-preferences-*` folders for both the
profile and the preferences file; they never read or write `%APPDATA%\VOID HORIZON`.
Results: `test-results\preferences-results.json`.

Strict tests use `%TEMP%\void-horizon-strict-*` profiles and actual bundled lists with
HTTP loopback fixtures. No owner profile, Downloads folder or clipboard is used.
Results: `test-results\strict-results.json`; `strict-panel.png` captures only the UI,
not the composed native window. Fixture profiles remain for inspection.

### Back up the repository

Commit first, then run from the repository folder:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ".\tools\backup\Backup-Repo.ps1"
```

It makes a new dated folder under `D:\Void Horizon Backup` (another place: add
`-Destination "<folder>"`) with `void-horizon.bundle` (every branch and tag), `repo\` (a clone
with the source files, line endings exactly as committed) and `RESTORE.txt` (how to restore,
what is left out). It checks the bundle, the clone and a byte-for-byte sample before it names the
folder, and stops with `BACKUP FAILED` otherwise. It never changes the repository and never
replaces or deletes an older backup. With uncommitted changes it stops; `-AllowDirty` backs up only
what is committed. **Not included:** the release signing key (`%APPDATA%\VOID HORIZON Release
Signing`; back it up separately with its passphrase), browser profiles, `node_modules`, `out`,
`release`, `test-results`, and anything uncommitted. Backups made by hand before December 18 have
correct bundles, but their `repo\` folders were checked out with Windows line endings; restore those
from the bundle.

## Launch and controls

Launcher tests create a new `.lnk` under ignored `test-results\launcher-<id>` and a
fresh `%TEMP%\void-horizon-launcher <id>` profile. Only that fixture shortcut receives
`--user-data-dir`; its exact arguments, runtime, working directory and icon must pass
readback before launch. Missing isolation or added navigation arguments are refused.
The test launches hidden and finds/closes its own titled native window by process ID;
normal close is required for PASS. Results: `test-results\launcher-results.json`.
This verifies launch and cleanup, not the owner's visible icon/taskbar appearance.

Use `npm start`, or double-click **VOID HORIZON** on your Desktop after creating the
launcher. The shortcut runs the compiled local build directly, uses the supplied `.ico`,
and handles `C:\Void Horizon` with spaces. Run `npm run build` after source changes.
After `npm ci`, run `npm run setup:electron` before using an existing shortcut.
For first installation, `npm run launcher:desktop` performs runtime setup and build.
It depends on this repository and `node_modules`; it is not a packaged app. The script
refuses to overwrite an existing shortcut. To move the repository, explicitly remove
the old shortcut and recreate it from the new location. No terminal appears on launch.
Launch the current unsigned packaged preview directly:

```powershell
& ".\release\rekey-2026-10-24\VOID HORIZON-win32-x64\VOID HORIZON.exe"
```

Keep the entire folder together; it runs without this repository or Node/npm on
the destination Windows x64 machine. It shares `%APPDATA%\VOID HORIZON` with the
development launcher. Build output is preserved: move an existing version folder
aside before rebuilding. The optional home-share installer and signed app updater are
described in [INSTALL.md](INSTALL.md) and [docs/UPDATES.md](docs/UPDATES.md); Windows Authenticode signing remains unavailable. See BUG-098 for the
first-install trust limitation. Existing package folders retain their original code.
See [`docs/RELEASE.md`](docs/RELEASE.md) for packaged verification, full notices,
maintenance/rollback and remaining release gates.
The October 21 automated candidate is `release\prerelease-2026-10-21\VOID HORIZON-win32-x64`:
Electron 44.9.3, source 785/785 and package 72/72 PASS; owner/manual acceptance of this candidate is pending.
Earlier candidates (`tab-strip-2026-10-19`, `bookmark-tabs-2026-10-19`, `page-shortcuts-2026-10-19`, `selection-2026-10-18`) are preserved.
The previous owner-accepted candidate remains under
`release\doc-toolbar-2026-10-15\VOID HORIZON-win32-x64`; earlier packages are preserved.
Its prior source 730/730 and package 52/52 results, fresh audit verification and
remaining release gates are distinguished in [the October 17 audit](docs/AUDIT-2026-10-17.md).
To build another candidate, follow the labeled build commands in `docs/RELEASE.md`;
existing output folders are never overwritten.
Folders named `fixture` or ending in `-fixture` contain test companions, not the
browser. After replacing a build, close existing VOID HORIZON windows before
launching the new executable; otherwise the per-profile lock forwards to the old
running process. Download fixes BUG-046/047 require the rebuilt candidate linked below.
[`docs/RC-CHECKLIST.md`](docs/RC-CHECKLIST.md) lists the release-candidate gates and
the owner's manual checks (icon, SmartScreen, Save As, media, sleep/wake, DPI,
Narrator, ordinary profile). Manual checks use a throwaway `--user-data-dir`
profile; the ordinary-profile check starts with a copy-only backup.

VOID HORIZON runs **one process per profile**. If it is already running, launching it
again (shortcut, `npm start`, or `electron . <address>`) brings the existing window to
the front and exits the new process before it loads lists, preferences or any profile
data. An address given to that launch opens in the running window. It reuses an
untouched new tab or opens a new one, and it is parsed exactly like address-bar input,
so HTTPS preference, search and the `.onion`/`.i2p` explanation all apply. Nothing
replaces a page you already have open. Launches always target normal browsing. If only
private windows remain, the launch opens a normal window with dormant normal saved tabs.

| Shortcut | Control |
| --- | --- |
| Ctrl+L / Alt+D / F6 | Close any panel, focus and select address |
| Ctrl+T / Ctrl+W | New / close current tab |
| Ctrl+Shift+T | Reopen the most recently closed normal-window web tab |
| Middle-click a tab | Close that tab (any tab, not just the current one) |
| Mouse wheel over the tab strip | Scroll the tabs sideways when more are open than fit |
| Drag a tab along the tab strip | Move it to a new place (the strip scrolls near its ends); Escape while dragging puts it back. Dragging never selects or loads a tab |
| Ctrl+Shift+PageUp / Ctrl+Shift+PageDown | Move the current tab one place left / right; at either end it stays |
| Ctrl+Shift+N / Private + | Open a new private window from either kind of window |
| Ctrl+Tab / Ctrl+Shift+Tab | Next / previous tab |
| Ctrl+1…8 / Ctrl+9 | Numbered tab / last tab |
| Alt+Left / Alt+Right | Back / forward |
| Ctrl+R / F5 | Reload |
| Ctrl+J | Open / close Downloads |
| Ctrl+P / Print | Print current page; PDF tabs target the loaded PDF component's print controller (physical printing remains a manual gate) |
| Ctrl+C / Ctrl+X / Ctrl+V | Copy / Cut / Paste in the focused owned field or selection |
| Ctrl+Shift+V | Paste as plain text |
| Ctrl+A / Ctrl+Z / Ctrl+Y (or Ctrl+Shift+Z) | Select all / Undo / Redo |
| Ctrl+Insert / Shift+Insert / Shift+Delete | Copy / Paste / Cut alternatives |
| Shift+F10 / context-menu key / right-click | Native text editing menu for the focused field/selection; in the address bar also Paste and go; on selected website text also Print selection; on a website image also Download image / Copy image; on a website link also Open link in new tab and More link options (Open link in private window, Save link as..., Copy link address) |
| Ctrl+D | Bookmark the current page / remove its bookmark |
| Ctrl+Shift+O / Ctrl+H | Open / close Bookmarks / History |
| F11 | Toggle native window fullscreen; browser toolbar stays available |
| Ctrl+F | Open Find / Zoom and focus/select the query |
| F3 / Ctrl+G, Shift+F3 / Ctrl+Shift+G | Next / previous match; reopen the remembered query |
| Ctrl+plus (or Ctrl+=) / Ctrl+minus / Ctrl+0 | Zoom in / out / reset the active page |
| Escape | Exit page fullscreen first, or native window fullscreen; otherwise close an open panel and return to its toolbar button (Find also clears highlights); in the address bar dismiss a selected completion first, then discard the edit; otherwise stop a loading page |

Enter submits an address/search. Saved bookmarks and history supply local inline URL completion
as described above. Remote search suggestions remain off; no typed text is sent
to a website/provider before submission. Bare domains use HTTPS; HTTP requires typing
`http://`. A bare name opens as a website only when it is an IP address, `localhost`,
or ends in a known public suffix (`example.com`, `user.github.io`). Anything else,
such as `3.14`, `node.js` or `router.lan`, is searched; add a port, a trailing `/`
or `https://` to open such a name (`router.lan/`, `nas.local:5000`).
There is no automatic insecure fallback or certificate bypass. HTTP is
marked “Not encrypted”. **Routers and other local devices (BUG-136):** many serve HTTP only,
such as a home router at `192.168.88.1`. When HTTPS to a local-network address (a private IP such
as `192.168.x.x`/`10.x.x.x`, loopback, link-local, or a name like `router`, `*.lan`, `*.local`,
`*.home.arpa`) fails because nothing answers over TLS (refused, reset, timed out, broken
handshake), the toolbar shows **Open over HTTP** next to the message. Nothing is sent in
plaintext until you click it; the page then shows “HTTP · Not encrypted” and Horizon Shield
stays on. Certificate errors never get this button, even on a local device, and public sites
never do. Typing `http://192.168.88.1` directly still works. After one click the choice is remembered
(owner decision, November 7): the saved tab and address-bar completion from history open `http://192.168.88.1/`
directly, so HTTPS is not tried and no button appears. To see the button again, use a Private window (no history or
saved tabs) or remove the router's entries from History. Search-provider changes and tab switching do not reload media.
Closing a playing tab stops its contents. No sleeping tabs; saved tabs stay unloaded
until you open them. Media state is never restored.

When a page asks about unsaved changes, **Stay** retains its form, document and started
audio. A subsequent close can ask again; **Leave** waits for the contents to be destroyed.
Overlapping tab/window closes share the pending choice. BUG-004's rapid second-close
hang is addressed by waiting for Chromium's completed cancellation instead of the
initial prompt event. This uses Electron's internal `-before-unload-fired` marker
(upstream emitter unchanged between 44.7.0 and the pinned 44.7.2),
isolated in `TabManager.closeTab`; rerun the native regression and review upstream source
on every runtime upgrade. No automatic timeout, forced close or reload handles a stalled page.

## Fullscreen and media

**F11** toggles native window fullscreen from either the page or browser controls.
The normal browser toolbar stays visible. Find / Zoom also offers **Window fullscreen**.
Exiting restores the prior native bounds/maximized state; this mode is not saved.

A user-initiated top-frame website/video fullscreen request replaces the toolbar with
a permanent **40px trusted strip** showing the real web origin and **Exit fullscreen**.
Page content fills the remaining area. Press **Escape** or click Exit. If page fullscreen
started inside an existing F11 window, Escape returns to that window mode; F11 exits it.
No page title/path/query is used as the origin label. The fixed exit operation runs in
a separate unprivileged context, so website overrides of DOM exit/keyboard handlers
cannot trap the browser controls. No page gains access to app IPC, Node or local files.

Switching to another tab, navigating, closing the owner or a renderer crash clears
page fullscreen. Opening browser panels or focusing the address bar also exits page
fullscreen. No automatic reload, play, pause or seek is introduced by these actions.
Stay on an unsaved-page prompt keeps the playing document with normal controls.
Tests preserve started PCM audio and decoded **VP8/Opus** video through background
tabs, fullscreen, native minimization/restoration, find, zoom and panels; explicit page
Pause/Play and popup closure are checked separately. No sleeping tabs or forced media
resume are implemented. A video-only fixture paused when hidden while separate audio
continued; background silent-video behavior follows Chromium and is not promised.

**Limits:** fullscreen is granted only to the active, visible, nonminimized web tab's
top frame. Embedded players/frames and trusted UI fullscreen are denied; use F11 for
those pages. Automatic fullscreen, keyboard lock and pointer lock stay denied.
Electron can leave denied Fullscreen API promises pending rather than rejecting them
([upstream issue #37719](https://github.com/electron/electron/issues/37719), BUG-021).
Further fullscreen requests in that document may also stall; explicitly Reload if
needed. Protection/permissions are never relaxed, and no automatic reload repairs this.
DRM, H.264/HEVC and other codecs, external media sites, hardware acceleration variations,
actual suspend/resume, screen readers and manual Windows DPI/fullscreen appearance are
**NOT RUN**. This is a tested development slice, not a daily-driver recommendation.

## Find and zoom

Use **Find / Zoom** in the toolbar or **Ctrl+F**. Type up to 512 characters to search
the active loaded page using Chromium's native find. **Match case**, **Next** and
**Previous** operate on actual matches, including searchable cross-origin frames in
the fixture. **Enter / Shift+Enter** in the query field selects the next/previous match.
The panel shows the current ordinal and total, or No matches. Native search may not
find text drawn into images/canvas, media or a page's custom document viewer.

Clearing the query or closing the panel clears selection without clicking/activating
page content. Escape returns focus to the Find / Zoom toolbar button. Each tab remembers its query in memory;
tab switches close the panel and clear highlights, and real navigation clears the query.
F3 resumes a remembered query. Repeated Ctrl+F retains the current match. Queries are
never sent to a search engine or saved to the profile, in normal or private sessions.
Tools are disabled on new and dormant saved tabs; opening the panel never loads them.

Zoom uses bounded steps from **25% to 500%**, independently for each tab. It persists
across navigation within that tab; a new tab/popup starts at 100%. Browser controls
stay at 100%. Zoom is not saved on restart. Neither search nor zoom reloads the page.
The panel scrolls at the 640×400 minimum content size, and toolbar labels shorten
below 800px while all panel buttons stay reachable; hover Shield for its full state.
Manual Windows DPI, screen-reader and high-contrast checks remain outstanding.

## Keyboard accessibility and display scaling

Open Shield, Downloads, Bookmarks, History or Find / Zoom from the toolbar or their
shortcuts. **Tab / Shift+Tab** follow the enabled, visible controls in that panel and
wrap at its ends. **Escape**, its close button, or a click outside closes it and
returns focus to its toolbar button. **F6 / Ctrl+L / Alt+D** close it and select the
address bar. Toolbar buttons remain usable by pointer; these are nonmodal dialogs,
with no `aria-modal` claim. Tab switching, page navigation and fullscreen retain their
own focus behavior. History cancellation, import completion/cancellation and removing
a focused bookmark row recover focus to an available control.

In the browser tab strip, **Left / Right / Home / End** move keyboard focus.
**Enter / Space** explicitly select that tab; arrow focus alone never loads a saved
website. The selected tab's close button has a descriptive name. Standard Ctrl+Tab,
Ctrl+1…9 and Ctrl+W shortcuts remain available. **Ctrl+Shift+PageUp / PageDown** move
the selected tab (select a focused tab with Enter first); keyboard focus stays on it.

Focus rings remain visible, overflowing panels scroll to focused controls, and an
already-open Shield panel follows window resizing. Local browser styles respect
`prefers-reduced-motion` and Windows `forced-colors` palettes, including selected tabs,
disabled controls and panel borders. Website styling and page zoom are independent.

`npm run test:accessibility` uses fresh `%TEMP%\void-horizon-accessibility-*` profiles
and loopback fixtures. Each of five isolated Electron processes sets a **test-only**
100/125/150/175/200% device scale, verifies `devicePixelRatio` and tests 640×400 content
and 640×400 outer-window sizes. Renderer-only DevTools emulates forced colors/reduced
motion and inspects Chromium's accessibility tree. DevTools focus emulation keeps the
browser UI reporting focus if another window takes activation, and each ring check also
asserts the website view never took focus. Like any Chromium window, the real browser
hides focus rings while it is inactive and restores them on return. This does not change Windows display
or contrast settings and does not prove screen-reader behavior or mixed-DPI monitor
transitions. Those manual checks remain **NOT RUN**. Results and UI-only captures:
`test-results\accessibility-<scale>.json`, `accessibility-<scale>.png` and
`accessibility-<scale>-<panel>-contrast.png`. A native import picker response is stubbed;
only test-generated bookmarks are used. Started audio/document identity and server-observed
first-request blocking are checked throughout.

## Profile location

For a plain-language, copy-and-paste backup procedure before the ordinary-profile
check, see [Back up your profile — M12](docs/PROFILE-BACKUP.md). Close the browser,
copy the normal profile to a new dated folder, then reopen the original profile.
The guide explains every command; no backup or restore runs automatically.

`npm start` uses Electron's default user-data folder, named after `productName`:
`%APPDATA%\VOID HORIZON` (verified), outside the repository. The normal profile is the
`persist:horizon` partition. Private profiles are in-memory only.
Use **Private +** or **Ctrl+Shift+N** (see below). Normal profile files: `preferences.json` (see "Saved preferences"),
`permissions.json` (see "Site permissions"), `bookmarks.json` and `history.json`
(see "Bookmarks and history"), and `filters\` (see
"List updates"), plus `session.json` (see "Session restore"). Saved downloads
remain on disk; private mode cannot hide traffic from websites, networks or ISPs.

## Private windows

Each **Private + / Ctrl+Shift+N** opens a blank window with a **Private** badge and
native title. Its tabs and user-clicked popups share that window's own in-memory
session; separate private windows do not share cookies or site storage. Up to sixteen
private windows may be open or completing cleanup at once.

- New private windows start with Balanced Shield, no site exceptions, DuckDuckGo and
  Ask where to save off. They do not read normal saved choices, bookmarks, history or
  restored tabs. Choices and request-inspector entries stay within that private window.
- Shield is attached before navigation, using the current validated Balanced/Strict
  list set. List checks/rollback are available in the normal window only. Existing
  private windows keep the list set they opened with; a new private window gets updates.
- Closing a private window honors unsaved-page **Stay / Leave**. Stay keeps its document,
  data and started audio. Leave destroys contents, cancels active downloads, clears
  cookies, local storage, IndexedDB, Cache Storage, service workers and browser caches,
  and removes app request/download handlers and site exceptions before final app exit.
  Electron retains the empty in-memory session object until process exit. Private tabs
  never restore. Closing the normal window leaves private windows running.
- **Saved downloads remain on disk**, including Windows origin metadata. Private mode
  does not hide traffic from websites, your network or ISP. Permissions remain default
  deny until explicitly allowed in that window's Site permissions; grants are cleared
  with its session. The existing fullscreen/clipboard-write exceptions remain. Optional
  third-party cookie blocking (see "Third-party cookies") follows the normal window's
  choice at launch; private windows cannot change it. No anonymity claim is provided.

`npm run test:private` uses disposable `%TEMP%\void-horizon-private-*` profiles and
download folders, never the owner profile or Downloads. It checks actual server requests,
stored data, cleanup, ownership and advancing audio. Beforeunload choices are stubbed;
manual dialog appearance, packaged Windows, suspend/resume and mixed-monitor DPI remain
NOT RUN. Results: `test-results\private-results.json`; UI capture: `private-preview.png`.

## Session restore

Normal-profile tabs are saved automatically in `%APPDATA%\VOID HORIZON\session.json`:
their URLs, sanitized titles, order and selected tab. Duplicate URLs and new tabs are
preserved. **All saved tabs stay unloaded after restart**, including the selected one.
Click **Open saved tab**, select a saved tab, or use Reload to open it. A saved new
(blank) tab has nothing to load, so it returns as an ordinary new tab. Shield and saved
site choices are attached before that first request. An address supplied at launch opens
a new tab alongside the saved tabs, without loading them.

- This deliberate opening step prevents restart playback. Electron's native activation
  policy blocks audible playback but **permits muted video** (BUG-017). Once you explicitly
  open a saved website, muted video may play; audible audio/video needs activation in
  that page. This policy stays on restored tabs for their lifetime. Playback position,
  forms, navigation stacks and credentials are never saved.
- Saving is atomic and coalesced over 250 ms; normal window close flushes the pre-close
  snapshot. Closing an individual tab updates the saved set and leaves a dormant
  successor unloaded; closing the whole window
  keeps that set for next time and never opens dormant tabs during shutdown. Stay on an
  unsaved-page prompt retains the surviving tabs and their snapshot.
- After an abrupt process termination, the last completed atomic snapshot returns.
  The most recent 250 ms of changes may be absent. Recovery behaves the same as normal
  exit: no automatic website requests and no separate crash prompt.
- At most 100 tabs are saved, in a contiguous ordered group containing the selected
  tab. URL limit: 4096 characters; file limit: 2 MiB. Only clear-web HTTP(S) without
  credentials and `about:blank` are eligible. Ineligible live URLs become new tabs.
- A damaged or invalid file starts with one new tab and a visible notice. The original
  is copied aside first (`session.unreadable-<time>.json`, newest five retained). No
  backup is used to resurrect previously closed tabs. Higher schemas, nonregular paths
  or failed copy-aside leave the original untouched and disable saving for that run.
  Failed saves are shown in the toolbar; the previous saved snapshot remains.
- Private windows never receive a session store and cannot restore or save normal tabs.
  Saved URLs may include query strings/fragments, like local history. **Clear history
  does not clear open-tab recovery.** To remove saved tabs, close the browser, then
  remove `session.json` and any `session.unreadable-*.json` files from this profile.
- Dormant tabs have empty isolated WebContentsViews; this is deferred navigation,
  not a suspended-tab system or zero-memory placeholder.

## Bookmarks and history

Normal-profile windows only. Private windows have no bookmark or history controls and
never read or write these files.

- **Bookmark the current page:** click **☆** next to **Go**, or press **Ctrl+D**. **★**
  means the page is bookmarked; click it again to remove it. The URL and title come from
  the tab itself. Only HTTP/HTTPS pages without credentials can be bookmarked (at most
  5000). **Bookmarks** (Ctrl+Shift+O) lists them newest first, with **Open** and **Remove**.
  **Open** loads the bookmark in a **new tab** and switches to it; the page you were on
  (and anything playing there) is left as it was. From an untouched new tab, the
  bookmark loads in that tab instead of adding another.
- **History** (Ctrl+H) lists visits newest first, with a search box (title or address)
  and **Open** and **Remove** for each row. History **Open** still loads in the current tab. A visit is a committed top-level HTTP/HTTPS
  page load in a normal tab, including in-page address changes. Frames inside a page,
  failed loads, `about:` pages and addresses with credentials are not recorded. Reloading
  the same address in the same tab updates its time instead of adding a row. History
  keeps at most 5000 visits for 90 days. Writable startup pruning now saves expired
  and excess visits out of `history.json`, including a run without new browsing
  (BUG-049). A failed save leaves the original intact, reports that pruned/removed
  visits may remain on disk, and retries at flush/close. Newer-schema files remain
  untouched. The browser must run for retention to be applied; there is no background
  deletion service while it is closed.
- **Clear history…** asks for confirmation, then deletes `history.json` and any damaged
  copies set aside earlier. Failed deletion is reported and retried on the next history
  save or window close (BUG-060); old visits may return after restart if access still
  fails. History keeps no backup copy. Later visits are retained separately from the
  confirmed deletion.
- **Open** goes through the address bar's own handling, in the current tab. Horizon
  Shield, HTTPS preference and navigation policy apply as usual.
- Titles and addresses are shown as plain text; page-supplied markup is never rendered.
  Control and direction-override characters are removed from titles (at most 300
  characters).
- Recording and saving never reload or pause a page. History is written at most once a
  second and when the window closes. Bookmarks are written immediately, and the previous
  valid file is kept as `bookmarks.backup.json`.
- Bookmark/history reads and writes share a **32 MiB** serialized-file limit,
  sufficient for all 5,000 supported entries at maximum URL/title lengths, including
  Unicode and JSON escaping. Every write checks actual UTF-8 bytes before touching
  the saved file or backup. Valid files above the former 4/8 MiB limits now reopen
  intact; imports use the same saved-library limit (BUG-050).
- If an older build already reset an oversized library, close every browser window
  and copy the entire profile folder somewhere safe first. To recover, explicitly
  copy the relevant `bookmarks.unreadable-<time>.json` or `history.unreadable-<time>.json`
  back to `bookmarks.json` or `history.json`, then launch this build. This replaces
  the current library rather than merging it. Originals are preserved; there is no
  silent import of files set aside earlier. History still applies its retention limits.
- **Damaged files:** an unreadable file is copied aside (`bookmarks.unreadable-<time>.json`
  or `history.unreadable-<time>.json`). Bookmarks then restore the backup or start
  empty; history starts empty. A notice on the new-tab page and in the panel explains
  what happened. A file from a newer VOID HORIZON is left untouched and nothing is saved
  to that store in that run. If a copy cannot be made, the damaged store stays untouched.
  Bookmarks and history report their saving status independently.
- **Import bookmark HTML…:** in **Bookmarks** (Ctrl+Shift+O), select a local `.html` or
  `.htm` Netscape bookmark export. Brave/Chrome/Edge/Firefox use this format; export
  it yourself in the source browser. VOID HORIZON never reads their profiles or passwords.
  The file picker says **Preview bookmarks**. Choosing a file does not save or open any
  bookmark: review counts and up to 100 plain-text rows, then click **Import and save**.
  Existing exact canonical URLs keep their titles; repeated URLs in the file keep the
  first occurrence. Folders are flattened, and imported dates are the time of import.
  There is no background fetching, HTML execution or automatic page reload.
  **Cancel import**, closing the panel, changing panels/tabs or closing the window
  discards the pending preview. Private windows have no import capability.
- **Import limits:** UTF-8 (optional BOM), at most 2 MiB and 10,000 bookmark links,
  no more than 5000 valid unique entries in the export or 5000 total saved bookmarks.
  At most 32 MiB of serialized bookmark data is saved. Read/parsing happens in a bounded
  worker with a 10s timeout; directories, symbolic links, UNC paths and other extensions
  are refused. HTTP/HTTPS URLs without credentials are accepted; malformed/control-
  bearing URLs, other schemes and `.onion`/`.i2p` destinations are skipped and never
  searched. Empty/duplicate-only exports cannot be confirmed. An oversized or unrecognized
  file fails without importing. Capacity/read-only/save failures are explained; imported
  entries publish to the live list only after a complete atomic save. No partial merge.
  Import uses only bookmark-store availability; read-only history does not disable it.
- History URL suggestions are local and implemented in source; remote suggestions,
  sync and editing bookmark titles remain unimplemented. Named folders and HTML
  export are available in source as described above; imports flatten to Unfiled.

## Appearance

Click **VOID HORIZON** (top left) → **About VOID HORIZON** → **Appearance**.

- **Theme: Dark** (default), **Light** or **Match Windows**. It sets the browser's own colours
  (tabs, toolbar, panels, new-tab page) and tells websites which design you prefer
  (`prefers-color-scheme`). Sites that offer both designs switch at once, without reloading.
  **Match Windows** follows Settings → Personalization → Colors → *Choose your app mode* and
  changes when Windows does. Windows high-contrast themes still take priority over both.
- **Force dark mode on light websites** (off by default). Websites that have no dark design are
  shown dark by Chromium's own automatic dark mode. Sites with their own dark design keep it.
  Open tabs change without reloading; new tabs, popups and private windows follow. Some images,
  logos or colours can look different. If a site becomes hard to read, turn it off; the page
  returns to its own colours at once.
- Both choices are saved in the normal window and apply in every window. Private windows follow
  them but cannot change them.
- Neither changes Horizon Shield, any page's content or what is sent to websites, beyond the
  colour-scheme preference that every browser reports.
- The **VOID HORIZON** label (top left) is 15 px with a soft emerald glow in both themes (12 px
  in windows 800 px wide or narrower). Windows high-contrast themes show it without the glow.
  Released in 0.1.19 (November 16).

How force dark works: Electron has no setting for it, and Chromium's `WebContentsForceDark`
switch has no effect in Electron (probe on 45.3.2). VOID HORIZON turns on Chromium's auto dark mode
for each website tab through a main-process DevTools session (`Emulation.setAutoDarkModeOverride`).
Pages cannot see or use that session. It is attached only while the setting is on, never to the
browser's own interface, and detached when you turn it off. Details:
[docs/ARCHITECTURE.md → Appearance](docs/ARCHITECTURE.md#appearance-theme-and-force-dark-2026-11-14).

## Saved preferences

The normal profile saves eleven explicit choices in `%APPDATA%\VOID HORIZON\preferences.json`:
the search provider, the Shield mode (Balanced or Strict), the sites you turned Shield
off for, **Ask where to save each file**, **Check lists automatically (daily)**, the
**Filter lists** you turned off, **Block third-party cookies (experimental)**, the
**default download folder**, **Remove YouTube video ads** (on unless you turn it off), the **Theme** and
**Force dark mode on light websites**.
Nothing is written until you change one of them. They are loaded at startup **before the
first page loads**, so a restored site exception, Strict mode or list choice covers the
very first request. The cookie choice applies at the next launch. Changing a choice never
reloads a page.

- The file is versioned (`"schema": 8`), at most 512 KiB and validated field by field.
  - Schema 8 adds `theme` (`dark`, `light` or `system`) and `forceDarkPages`. Schema 1–7 files
    load as Dark with force dark off and are not rewritten until you change a choice. Schema 7
    added `removeYouTubeVideoAds` (off for older files).
  - Schema 1–5 keep the Windows default download folder. `downloadFolder` is a bounded
    absolute drive-letter path or `null` for the default; a valid unavailable drive
    stays saved and produces a visible download failure until you Change/Reset it.
  - Older files load unchanged: schema 1–4 keep third-party cookie blocking off, and
    schema 1–3 keep every filter list on.
  - Schema 1/2 also start automatic checks off; schema 1 starts Ask off, and schema 2
    preserves its Ask choice.
  - Your next change writes schema 8 and keeps the original as the backup. Older builds
    (0.1.17 and earlier) treat schema 8 as newer and leave it untouched, using defaults for that run. Avoid
    reopening an older candidate after changing preferences in this build.
  - `disabledLists` holds at most eight list names such as `easyprivacy`; anything else
    is dropped and explained.
  Site entries must be exact registrable-domain keys, such as `bbc.co.uk`; look-alikes,
  paths and other text are dropped. At most 1000 site exceptions are kept.
- Writes are atomic (temporary file, flush, rename). The previous valid file is kept as
  `preferences.backup.json`.
- If the file is damaged, it is first copied aside as `preferences.unreadable-<time>.json`
  or `preferences.repaired-<time>.json` (newest five kept). VOID HORIZON then restores the
  backup, or falls back to defaults: **Balanced protection, no site exceptions,
  DuckDuckGo**. Recovery never turns protection off. A notice on the new-tab page and
  in the Shield panel explains what happened. If the damaged file cannot be copied aside,
  it is left unchanged and nothing is saved in that run.
- A file written by a newer VOID HORIZON (higher schema) is left untouched. Defaults are
  used and nothing is saved in that run; the notice says so.
- If saved Strict is unavailable (for example, the optional list failed its hash check),
  working Balanced protection is used and explained. Your saved Strict choice is kept for
  when the list is available again.
- If a save fails, the change still applies for this run and the panel says it was not saved.
- Private windows never read or write this file. Their panel says choices are not saved.
- To reset these preferences, close VOID HORIZON and delete `preferences.json` and
  `preferences.backup.json`. The defaults return on the next start.
- Only one VOID HORIZON process uses the profile (see "Launch and controls").
Permissions use the separate controls below.
Downloads are managed as described below; private windows have independent records.

## Third-party cookies

By default, embedded sites on other domains (frames, images, scripts) receive and can set
their cookies, as in Chromium. Their other site storage, such as local storage, is
already kept separate per site you visit. Same-site (`SameSite=Lax`) cookies are never
sent to embeds.

**Block third-party cookies (experimental)** in the Horizon Shield panel (normal window,
keyboard operable, off by default) changes that:

- **On:** embedded content on another site sends no cookies and cannot set any, in every
  window, including private ones.
- **Unchanged:** opening a site itself, by link, address bar or sign-in redirect, is
  first-party and keeps its cookies.
- **Next launch:** the choice is saved now and takes effect the next time VOID HORIZON
  starts. The panel always says whether this launch is actually blocking:
  - **On in every window since this launch**
  - **Takes effect after you restart**
  - **Still on until you restart**
- **No per-site exceptions:** embedded sign-ins, comments or payment frames can break.
  Turn the option off and restart if a site you need breaks.
- **Private windows:** they show the launch state read-only.

Why experimental: Electron 44 has no supported API for this. VOID HORIZON uses Chromium's
process-wide `--test-third-party-cookie-phaseout` switch, the only mechanism verified to
block at the server on this runtime. The feature flag `ForceThirdPartyCookieBlocking`
had no effect, and Storage Access grants do not restore cookies. Chromium may change or
remove the switch. Every runtime upgrade must rerun `npm run test:cookies`, which fails
if cookies reach the fixture server again. Cookie headers are never stripped by
VOID HORIZON itself.

## Site permissions

Open **Horizon Shield → Site permissions** on a loaded page. Select its requesting
origin, including a live embedded page, and choose **Allow** or **Block (default)**
for Camera, Microphone, Location, Notifications or Read clipboard. Requests without
an existing Allow are denied immediately; no automatic prompt opens. Retry the website
action after changing a choice. An Allow does not start capture or reload any page.

Choices use the exact scheme/host/port pair: the top page and requesting origin must
both match. Granting an embedded camera does not grant it on another top page or when
opened directly. HTTPS and trustworthy loopback HTTP are eligible; ordinary HTTP,
credentials, opaque/sandboxed origins and unsupported capabilities are blocked. Browser
ownership and committed frames are checked again when a choice is submitted. At most
64 live origins are shown and 500 Allow choices retained per profile; remaining requests
deny. Camera and Microphone are independent; combined capture needs both. Chromium's
Permissions Policy, secure-context and user-activation requirements still apply.

**Block** prevents future requests. Existing capture may continue until the website
stops it or you close the affected tab; controls do not reload or pause your pages.

**Allowed in this profile** lists every saved Allow as plain text, for example
`https://cdn.example embedded on https://news.example · Camera`. This includes sites
that are not open. Each entry has its own **Block** button, which needs no live page.
Granting still requires the page to be open and active. **Block all permissions in this
profile** clears every Allow choice at once. Private windows list only their own
in-memory choices. Normal choices live in app-data `permissions.json`, schema 1, with
atomic writes and a previous-file backup. They load before tab navigation. Invalid or
oversized files are retained and default to Block; older backup grants are never
automatically restored because they could include revoked choices. A newer schema is
left unchanged and disables Allow. Save failures are visible: choices apply to this
run, and older disk choices may return after restart. Private windows never read or
write these files; each has its own grants, cleared after its contents are destroyed.

Embedded notifications are unsupported and remain blocked. Electron sometimes reports
notification checks without document identity; a self grant is honored only while an
owned top-level page of that exact origin is open, including checks originating from
workers. Background notifications after its last top-level page closes are denied.
USB/HID/Bluetooth/MIDI device choosers and screen capture remain unavailable and
denied; serial ports have their own chooser (below). Fullscreen retains active top-frame ownership; sanitized clipboard writes
retain Chromium's gesture policy. Granting clipboard reads lets a website access its
contents; no test reads or changes the owner's clipboard. Real devices, Windows privacy
settings, notification delivery and the OS/network location provider remain unverified;
Allow does not guarantee those services work.

### Serial ports (Web Serial)

Websites that talk to a USB serial cable, such as radio programmers and firmware
flashers (for example UV Studio's **Connect** and **Flash Firmware**), call
`navigator.serial.requestPort()`. VOID HORIZON then shows **Connect a serial port** over
the page. It names the requesting origin and lists the ports Windows reports, for example
`USB Serial (COM3) · USB 1A86:7523`. The list updates when you plug a cable in or out.
Pick one and choose **Connect**, or **Cancel** / Escape / × to refuse. Connect stays off
until you pick a port. (BUG-139: in 0.1.22 and earlier every request failed with "No port
selected by the user"; the fix reaches installed copies with the next release.)

- Only a top-level HTTPS page (or loopback) can ask. Embedded frames and pages without
  a click or key press get no chooser.
- The chooser closes and the request is refused if the tab navigates, closes or crashes,
  or you switch tabs or open another panel.
- A connected port can be reopened by that site until VOID HORIZON closes, or until a
  private window closes. Other sites get nothing. Nothing is written to your profile.
- **Horizon Shield → Site permissions → Block all permissions in this profile** forgets
  chosen ports at once. A port that is already open stays open until the page closes it
  or you close the tab.
- Make sure no other program (another browser tab, CHIRP, a terminal) holds the port.
  Windows lets only one program open a COM port at a time.

## Downloads

Click **Downloads** or press **Ctrl+J**. HTTP/HTTPS attachments from website tabs and
their popups save to a **VOID HORIZON** subfolder inside Windows' configured Downloads
folder by default. You can change that folder below; the exact current path appears
in the panel. Filenames are sanitized for Windows:
path separators, alternate-stream syntax, reserved device names, control/bidi characters
and invalid filename characters cannot select a destination. Existing files are preserved;
duplicate downloads get numbered names. Shield still handles network requests and redirects.

**Images:** right-click an image on a website and choose **Download image** (or **Copy image**
for the Windows clipboard). The image is requested again from its own tab and saved like any
other download, so a Shield-blocked image is not fetched. Web image URLs up to 8 KiB and
page-made images (`data:`/`blob:`) are supported; the browser's own pages and the document
viewer show no image entries. There is no Open image in new tab or Copy image address yet.
Limitation: no Referer is sent, so a site that refuses image
requests without one fails visibly in the panel (Retry available).

**Links:** right-click a link on a website.

- **Open link in new tab** opens it in a new tab **behind** the current page, at the end of
  the tab strip. The page you are on stays in front and keeps keyboard focus. The new tab uses
  the same window and profile, so Horizon Shield is attached before its first request (a
  private window's new tab stays private). Audio is King: like a restored tab, it does not
  start sound by itself. Click play when you switch to it.
- **More link options** → **Open link in private window** opens the link in a new private
  window (not offered inside a private window).
- **More link options** → **Save link as...** downloads the link from its own tab and always opens Windows'
  **Save As** dialog, whatever **Ask where to save each file** says (that setting is unchanged). The dialog suggests
  the name the site gives (a web page usually ends in `.htm`), in the last folder you chose this run or the
  download folder. The file then follows the **Ask where to save each file** rules below: the transfer starts while
  the dialog is open, **Cancel** keeps nothing, and Downloads shows it like any other download (Retry asks again). A
  PDF or other document link saves the file itself instead of opening the document viewer. Horizon Shield checks
  the request first, so a blocked address is not fetched and shows as failed in Downloads, with no dialog. It works
  in private windows too. Web addresses up to 8 KiB and files made by the page (`data:`/`blob:` links) can be saved;
  others show the entry greyed out. As with Download image, no Referer is sent, so a site that refuses requests
  without one fails visibly in Downloads.
- **More link options** → **Copy link address** puts the link's address on the Windows
  clipboard as plain text (also for `mailto:` links). In private windows the clipboard is
  shared with Windows, as the menu says.

Only `http`/`https` links open. `mailto:`, `javascript:`, `file:`, `.onion`/`.i2p` links and
addresses with a user name or password show the open entries greyed out. The address
never appears in the menu text. No Referer is sent, the same as typing the address.
A plain filter rule such as `||ads.example^` does not block the page you open, only what that
page loads, the same as clicking the link or typing the address. The browser's own pages and
the document viewer show no link entries. Not yet: Open link in new window,
placing the new tab next to the current one.

**Address bar:** right-click the address bar (or press Shift+F10 or the context-menu key in it) and
choose **Paste and go**, just below **Paste**. It reads the clipboard as plain text, puts it in the
address bar and submits it, exactly as if you pasted and pressed Enter, in the current tab: a web
address opens (HTTPS first, as typed), other text searches with your search provider, and `.onion`/
`.i2p` text is refused with the usual message. A link that wrapped across lines (for example from an
email) joins back up, as in Chrome. Anything you had typed in the address bar is replaced. The entry is
greyed out when the clipboard has nothing to paste, and only the address bar offers it (not website
fields or Find). Text longer than 4,096 characters is refused with a message. The clipboard text never
appears in the menu and is not logged. No keyboard shortcut: Ctrl+Shift+V stays "paste as plain text".

**Print selection:** highlight text on a website, right-click it (or press Shift+F10 or the
context-menu key) and choose **Print selection**, the last entry in the menu. The Windows print
dialog opens over the browser window; choose a printer (or Microsoft Print to PDF) and Print, or
Cancel. Only the highlighted text is printed, as plain text in black on white with line breaks kept:
bold, colours, images and links are not kept (the owner's choice, 2026-12-05). The Windows dialog
shows "This app doesn't support print preview", the same as for page Print. Text highlighted inside a
website field (a search box, a text area) does not offer it, nor do the browser's own pages and the
document viewer (the viewer has its own **Print** for the whole document). A selection longer than
262,144 characters (roughly 150 pages) shows **Print selection (too long)** greyed out; print the page
with Ctrl+P instead. The text is never written to disk, logged or shown in the menu; it is printed
from a throwaway page that runs no script and loads nothing, in private windows too.

The panel shows the saved filename, source URL and initiating origin, received bytes,
total size when supplied by the server, completion/cancellation/error state and controls:

- **Cancel** stops an active transfer. **Retry** starts a new Chromium request with a
  new filename; it may repeat a server action and cannot replay a POST body.
- **Save failed / Save again…** means the bytes arrived but the selected destination
  refused them. Close an app using the destination file, or choose another name/folder,
  then Save again. It retries saving the retained bytes without another download,
  including files generated by the page. **Show retained file** locates those bytes.
- **Files made by the page** (`blob:` from a website, or `data:` addresses, used by
  claude.ai file downloads, export buttons and editors) save the same way, including
  Ask where to save and the Windows `ZoneId=3` marking. The source reads
  "Generated by the page at <origin>". They exist only inside that page, so Retry is not
  offered; download them again from the page.
- **Open** (next to Show in folder, on finished downloads only) asks Windows to open the
  file with its default app, only after your click. Programs, installers, scripts, shortcuts
  and disk images (for example `.exe`, `.msi`, `.bat`, `.ps1`, `.py`, `.lnk`, `.url`, `.iso`,
  `.vhdx`) first show a VOID HORIZON question naming the file and its source; **Cancel** is
  the default. Windows' own checks for files marked as downloaded from the Internet are
  expected to follow (not yet confirmed on a real program). The list of types that ask is fixed (`src/main/download-open.ts`); a type
  Windows can run that is not on it opens without the question. If the file was moved or
  deleted, Open says so and is withdrawn, as Show in folder is. If Windows has no app for
  it or refuses, the row shows Windows' message. Open needs the Downloads panel open.
- **Show in folder** selects a completed file in Explorer only after your click.
  The browser never opens a downloaded file or runs an executable by itself.
- Escape, the close button or a click outside closes the panel. Playing media and page
  state continue while it is open. Closing its window cancels active transfers.

Up to eight transfers run at once per window. Up to eight initial Save As choices
can wait unanswered, including transfers whose bytes have already arrived. Further
downloads show a refusal before staging or opening another dialog; answer an existing
choice and request the file again. The initial server request can already have occurred.
Existing files and choices stay intact. Each window keeps at most 100 rows; the
normal profile also saves the last 100 records across its windows for up to 90 days.
Private records are forgotten when the window closes; saved files remain on disk.
Source labels omit credentials, query strings
and fragments; Chromium's Windows origin metadata may retain the original download URL.
The original `Zone.Identifier` is preserved unchanged and verified as `ZoneId=3` for
completed NTFS fixture downloads in development and the separate packaged native
companion. Actual production Save As dialogs and other filesystem types are **NOT RUN**.
The owner confirmed a ChatGPT generated attachment completes with Ask enabled on
the rebuilt package (2026-10-11); BUG-046/047 are closed. The screenshot does not
verify overwrite confirmation, dialog appearance, Ask off or other filesystems.

### Default download folder

In **Downloads** (Ctrl+J), click **Change folder…**, choose a folder in the native
Windows picker and click **Use this folder**. Files go directly into that folder;
the browser does not append another `VOID HORIZON` directory. **Reset to default**
returns to Windows' configured `Downloads\VOID HORIZON`.

- The normal profile saves the choice before the next launch's first transfer. Private
  windows start with the Windows default and keep their own choice only until they close;
  the private picker avoids Windows' recent documents. Saved private files remain.
- Changes affect future downloads. Existing files and running transfers stay where they
  started, including Save As staging/fallback. Changing/resetting the default clears
  this run's remembered Save As suggestion folder.
- Cancel or a refused picker answer keeps the previous choice. Files, directory links,
  missing folders, UNC shares and device paths are refused; drive letters (including
  mapped drives) are supported. The panel reports failures and unsaved preferences.
- If a saved custom folder is removed/disconnected or unwritable, new downloads report
  failure. The browser does not silently choose somewhere else or recreate that custom
  folder. Change/Reset it, then Retry a web download or request a page-generated file again.
- Folder selection and Save As are serialized within the owning window. Closing it
  invalidates late answers. Media keeps playing and no page reload occurs.

`npm run test:download-folder` verifies actual Chromium transfers and NTFS marking,
with native picker answers stubbed. The real Windows folder-picker appearance and
selection on the owner's machine remain **NOT RUN** for this new control.

### Ask where to save each file

Turn on **Ask where to save each file** in the Downloads panel (off by default). It is
saved for the normal profile. A private window has its own choice for that window's run,
and its dialog keeps the file out of Windows' recent documents.

- Each new download opens a native Windows **Save As** dialog attached to its window.
  It suggests the sanitized name in the last folder you chose this run, or the default folder.
  Dialogs never stack: a second download waits until the first answer.
- **BUG-153:** a download that Horizon Shield (or the network) refuses before anything arrives
  shows as failed in Downloads (Retry where possible) and opens no dialog.
- **Save link as...** on a right-clicked link uses this same dialog for that one download even
  when this setting is off (see **Links** above).
- As in Chromium, the transfer starts while the dialog is open. It goes into a reserved
  `Unconfirmed <n>.vhpart` file in the default folder. When both the transfer and your
  choice are done, the file moves to the chosen folder. On the same drive it moves as the
  same file; to another drive it is copied, and its Windows "downloaded from the Internet"
  marking is copied too. The panel says if that marking could not be kept.
- **Cancel** in the dialog stops the transfer or deletes the received data. No file is kept.
  The panel shows "destination not chosen" until you answer, and Show in folder stays hidden.
- Windows shows its "replace?" prompt for the selected filename. **BUG-048:** if
  sanitization changes that filename (for example fullwidth letters to ASCII), the
  application previously could replace a different existing target. The source fix
  now preserves that target and saves a numbered copy. Unchanged names retain native
  replacement confirmation; files appearing later during transfer are also numbered.
  Closed, writable same-name targets are replaced after confirmation. Windows may
  refuse replacement of an open/read-only file or an inaccessible folder; confirmation
  does not override Windows sharing/permissions. The refusal mechanism is reproduced
  with a native sharing lock ([Microsoft sharing rules](https://learn.microsoft.com/en-us/windows/win32/api/fileapi/nf-fileapi-createfilew)).
- **BUG-064:** a valid selected destination that fails at placement now reports **Save
  failed**, rather than Completed in the default folder. Downloaded bytes and origin
  marking remain in the original `Unconfirmed <n>.vhpart` staging file; its exact path
  appears in the panel. **Save again…** opens a fresh owned Save As dialog with fresh
  replacement confirmation. No new request is made. Repeated failure retains the same
  bytes; Cancel or closing its window also keeps them. Retained files keep their
  temporary `.vhpart` name until saved successfully. Save retry controls are
  in memory only; retained files remain after exit but the row is not restored.
  A moved/replaced retained file is refused, including changes made while the retry
  dialog is open. The browser does not change file permissions or force another app closed.
- The answer is checked again in the main process. Network shares (`\\server\…`), device
  paths, folders, links, missing folders and another download's reserved file are refused.
  A failed dialog is also handled. In these cases the file is saved in the default folder,
  and the panel says why. A name with stream or reserved syntax is made safe and reported.
  A mapped network drive letter is treated like any other drive.
  During **Save again**, a refused answer or failed dialog keeps the retained file and
  Save failed state; it does not declare a new default-folder save.
- Closing the window during the initial transfer/Save As cancels it and discards its
  unanswered staging. Closing during **Save again** preserves the retained bytes. Late
  answers are ignored. Changing Ask affects downloads that start afterwards.

Limits: web and page-generated (`blob:`/`data:`) downloads only,
no automatic executable opening or automatic continuation of transfers after restart.
Live pause/resume and bounded normal-profile download history are implemented in
source as described above.
Idle record pruning keeps at most 100 rows; unanswered initial Save As decisions
have a separate eight-choice admission bound per window (BUG-070).
Failed/cancelled transfers in the default mode can leave a reserved empty or partial file.
An unavailable default folder reports failure; there is no silent fallback to an unmanaged
save dialog. The real Windows dialog appearance, cross-drive moves and non-NTFS
destinations are **NOT RUN** (tests stub the dialog's answer and force the copy path
on one NTFS volume).

## Document viewer

Viewable documents open in a VOID HORIZON tab instead of going to the download folder;
downloading is an option in the toolbar. Part 1 (2026-10-15) covers:

- **Plain text** — `.txt .log .json .csv .xml` in a monospace view; JSON up to 1 MiB is
  pretty-printed, the first 2 MiB of larger files is shown with a note. Nothing in the
  file is executed.
- **PDF** (part 2) — opened PDFs show in Chromium's own sandboxed PDF viewer inside a
  document tab, rendered from the cached copy. The viewer's own save button saves that
  cached copy too (same as **Download**). The older `share-2026-10-15` package has
  an embedded-PDF gap. The current source permits a PDF stream only beneath the built-in
  component and shows **Download PDF / Print PDF** in trusted chrome; native rendering,
  saves and print dispatch pass. Real Windows/physical printing remains unverified.
  With several PDFs, those controls address the first component in the tab.
  Generated blob documents retain their creating origin. Original-byte embedded PDF
  saving (BUG-076 follow-up) uses the component's received bytes instead of requesting
  an expiring HTTP URL again. It follows Downloads/Ask, cancellation, safe filenames,
  source labels and Windows marking. The PDFium original Save button uses that path
  too. Up to 100 MiB can be saved this way; an unsupported, stalled or oversized export
  reports failure without refetching. A timeout requires reopening the document before
  retrying. The first component in a multi-PDF tab is supported by these controls.
  The cached document path still copies its original file. Annotation/edited-copy saving is not
  supported by the cached original-copy action.
- **Markdown** (part 3) — `.md`/`.markdown` rendered as a reading page. Raw HTML in the
  file is shown as text; only web links remain (relative links resolve to the file's
  web address) and `javascript:` and other non-web links are dropped. **View source**
  switches to the plain text and back. Files over 2 MB are shown as text.
- **Word documents** (part 4) — `.docx` rendered read-only (up to 25 MB). Embedded
  pictures show; files linked outside the document are never read. Encrypted, ZIP64
  and over-expanding ("zip bomb") documents get "Can't preview this document".
- **Images in Markdown/Word documents** stay blocked until you click **Load images (N)**
  for that document; the requests still go through Horizon Shield.
- **"Can't preview this file"** — `.xlsx .xls .pptx .ppt .doc .odt .ods .odp .rtf`, with
  Download.

How it works:

- **Fetched once.** The transfer lands in a viewer cache inside the profile's app data
  (`%APPDATA%\VOID HORIZON\Viewer Cache`), and every view, reload, zoom, print and save
  uses that file. One-time links, POST results and signed-in downloads are never
  requested again. The cache is deleted when the tab closes, at exit, and at the next
  start after a crash; a private window's files are deleted when that window closes.
- **Which downloads open here.** The file extension decides (the server's type only for
  names without one), so an installer is never shown as text. It needs your intent: a
  click on the page, or an address you typed / a popup you allowed that itself turns
  into the download. A page that starts a download on its own still uses the normal
  download path. Documents over 100 MB
  and more than 16 open documents per window profile also use the normal path. Unknown-
  length previews now stop past 100 MiB with an explanation and no automatic retry.
- **Untrusted page, trusted toolbar.** The document tab has no scripts (strict CSP), no
  app bridge, no Node, and loads nothing remote (until Load images). Markdown and Word
  files are converted off the UI thread with memory and time limits, then cleaned with
  DOMPurify in a separate hidden page that cannot connect anywhere. The toolbar's **Download** (follows
  **Ask where to save each file**), **Open in app** and **Print** belong to the browser.
  The address field shows the document's source; the URL strip says "Local copy of …".
  A PDF tab is labelled with the file name (e.g. `report.pdf`), never the viewer's
  internal cache ID (BUG-082).
- **Toolbar layout.** Download, Open in app and Print come first and always stay on the
  status row, beside Find / Zoom (BUG-081). Narrower windows drop the Shield list
  names (the On/Off state stays; hover for the full text) and tighten spacing. At the
  narrowest sizes, a Markdown document's extra **View source / Load images** buttons
  slide sideways: use the mouse wheel over the buttons, or Tab to them.
- **Download / Open in app** copy the cached file into your download folder (or the
  Save As choice) and keep Windows' downloaded-from-the-internet marking (Zone 3).
  Each successfully saved copy appears once as Completed in Downloads, including
  a cached PDF's own Save button. Its actual chosen/numbered filename and byte
  count are recorded. Normal download history retains it after restart; private
  copies have window-only records. Merely previewing a document creates no saved
  download entry. Cancelled/failed saves do not create Completed records.
  Check a saved copy with:

  ```powershell
  Get-Item -LiteralPath "$env:USERPROFILE\Downloads\VOID HORIZON\report.csv" -Stream Zone.Identifier
  ```

  **Open in app** saves that copy first, then asks Windows to open it — only when you
  click it, never automatically.
- **Audio is King:** opening, saving, closing and private disposal never touch playback
  in other tabs (covered by `npm run test:viewer`).

## Sharing a page

**⤴ Share** (beside the bookmark star) opens a panel for the active tab — for example an
Amazon product or a YouTube video:

- **Copy link** — the tab's actual address (a document tab shares its web source; a
  saved, unloaded tab shares its saved address). New tabs and local pages have nothing
  to share.
- **Copy clean link** — shown only when it would change something, with the exact result
  displayed first. Amazon product pages become `https://www.amazon.…/dp/<ASIN>`; YouTube
  links remove `si`, `pp`, `feature` while keeping search terms, redirect destinations,
  playback/embed controls, playlists and unknown functional parameters. All sites
  also remove `utm_*` and a reviewed list of click IDs (`fbclid`, `gclid`, `msclkid`, …).
  It is not a privacy guarantee; the page itself is unchanged.
- **Copy title and link** — the page title as plain text, then the link.
- **Email link** — opens your default email app with the link; nothing is sent by VOID
  HORIZON.
- **QR code** — generated on this PC (no online service) to open the page on a phone.

Copying writes to the Windows clipboard only when you click. Private windows say that a
shared link leaves the window. Sharing never reloads or pauses a page.

## Text copy, cut and paste

Select page text or focus a field, then use **Ctrl+C / Ctrl+X / Ctrl+V**. Right-click
or use **Shift+F10 / the context-menu key** for native Copy, Cut, Paste and Select all
controls. Read-only or unavailable actions follow Chromium's edit flags. The same
menu handles address/Find/settings inputs, website fields and selectable text/
Markdown documents, including focused cross-origin fields.

- **Ctrl+Shift+V / Paste as plain text** explicitly requests plain text. Ordinary
  Paste keeps native rich-content behavior where the field supports it.
- **Ctrl+A** selects all; **Ctrl+Z** undoes; **Ctrl+Y / Ctrl+Shift+Z** redo.
- **Ctrl+Insert** copies, **Shift+Insert** pastes and **Shift+Delete** cuts.

Keyboard shortcuts work as in Chrome: the website sees the key first and may use it
itself (Google Docs undo, a web terminal's Ctrl+C, an editor's own Select all), then
Chromium runs the native edit. VOID HORIZON only adds the context menu; it never
intercepts these keys (BUG-092).

Browser toolbar labels and button text stay out of new-tab Select all/copy.
Welcome text and panel information remain selectable; address/Find/settings
fields retain normal selection and editing. Use the address bar to copy the URL.
This only styles the trusted browser interface; website/document selection is unchanged.

Queued menu actions are canceled when their tab/frame navigates, loses the active
target or closes. No page reload or media pause is needed. Private menus and the
Private indicator tooltip explain that copied text uses the shared **Windows
clipboard**, outside the private window. Native editing does not silently grant
websites permission to read the clipboard through their own API.

The native controls are implemented; verification/candidate status and remaining
manual checks are in [the editing ledger](docs/VERIFY-TEXT-EDITING-2026-10-18.md).
Automated clipboard round trips use an in-memory seam and leave the owner's real
clipboard untouched. Real OS/external-editor round trips, native menu selection/
DPI/Narrator, PDF-plugin text and image/file clipboard support remain unverified.

## Horizon Shield (current state)

- Engine: `@ghostery/adblocker-electron` 2.20.1 (MPL-2.0).
- Lists: **Balanced (default): EasyList + EasyPrivacy. Strict: those two plus
  Fanboy's Annoyance List**, bundled unmodified in `assets\filters\`. Exact
  versions, upstream commits and SHA-256 hashes are in `assets\filters\PROVENANCE.json`;
  attribution and licence are in `assets\filters\NOTICE.md`. Loading is local only:
  no network request is made at startup. Lists you downloaded with **Check for list
  updates** are used instead of a bundled list only when they are newer and pass
  verification (see "List updates"). Automated tests use a small test-only fixture
  list in spike/shell/download tests; the Strict suite uses the actual bundled lists.
- Startup verifies each enabled list's SHA-256 before use and prebuilds both engines.
  If the optional annoyance list fails, Balanced remains active and the panel disables
  Strict with the actual error. If a required Balanced list is missing, modified or
  unparsable, VOID HORIZON shows an error with **Quit** (default) or **Browse without
  protection**. In the second case, the toolbar shows **Horizon Shield · OFF** in red
  for the whole session. Protection is never silently dropped.
- Toolbar button: **Horizon Shield · On · EasyList + EasyPrivacy**. In windows 800 px
  wide or less it shortens to the state alone (**On**, **Strict**, **Off** for a site,
  **OFF**); the state itself is never cut off. Click it (Escape or
  a click outside closes it) to open the **Shield panel**:
  - **Mode for this profile:** Balanced or Strict. Strict adds supported social-widget,
    popup, notification and cookie-banner rules and shows **Horizon Shield · Strict**
    in the toolbar. The panel lists the active lists and their dates. Cookie-banner
    hiding does **not** reject consent; no consent buttons are clicked. Strict can
    hide useful widgets or break a site; use Balanced or the explicit site exception.
    Mode applies to all windows of the same profile; private profiles are independent.
    The normal profile saves it (see "Saved preferences"); the panel says
    **Saved for this profile** only while saving works. There is no global Off mode selector.
  - **Blocked on this page:** network requests and pop-ups stopped by a filter rule since this tab
    last started loading a page, each counted once (a refused pop-up counts on the page that tried
    to open it). **Blocked in this window:**
    the same, for all of this window's tabs since launch. Hidden page elements and bytes
    are not counted, and nothing is estimated.
  - **Turn off for `<site>`** adds an explicit exception for the site (registrable
    domain, e.g. `bbc.co.uk`; `alice.github.io` and `bob.github.io` are separate). On
    that site's pages, network rules, `$csp` rules and element hiding are skipped. Every
    other site stays protected, and the toolbar shows **Horizon Shield · Off for
    `<site>`** in amber. **Turn back on** restores protection.
  - Changes apply to new requests immediately. The page is **never reloaded
    automatically**, so playing audio/video continues; use **Reload page** to apply
    the change to what the page already loaded.
    Existing injected CSS stays until reload; switching to Balanced does not unhide
    already hidden content by itself. Mode changes also leave playing pages running.
  - The normal profile saves exceptions and restores them before the first request
    after a restart. Private profiles have their own, empty exception set that is
    never saved.
- The new-tab page names each active list with its date and whether it is bundled or
  downloaded. Private windows say they keep the lists active when they opened.
- What it does: network blocking cancels matching requests before they are sent
  (including subframes, redirects, WebSockets and service-worker fetches). Cosmetic
  rules hide matching elements in the top-level page and hostname-matching HTTP(S)
  frames with CSS. Frame hiding happens after load; generic DOM-feature discovery
  stays top-frame only, and websites can override the frame's author-origin CSS.
  `$third-party`/`domain=`
  rules use the requesting document's origin.
- **Pop-up rules (BUG-141):** the active lists' `$popup` rules (EasyList's pop-up sections,
  ~2,978 rules on the 2026-11-23 lists, including the adult pop-up ad servers and "every
  third-party pop-up from these sites" rules) are judged against the page that opens the pop-up.
  A matching pop-up, `target=_blank` link or new tab is refused before anything opens or is sent.
  A pop-up that opens blank and is then sent to a matching address, or that redirects into one
  before showing its first page, is cancelled before that request and closed, and the opening tab
  comes back. Refusing an ad pop-up does not use up the click, so a real link the same click opens
  still opens. **Turn off for `<site>`** also lets that site's pop-ups through. Pop-up rules never
  block ordinary page content. The request inspector lists these as `popup` entries.
- What pop-up rules do not cover: ad domains the lists do not name yet; a page that sends
  *itself* to an ad when its pop-up is refused ("tab-under"); pop-unders that only a site-specific
  script stops, unless the lists carry one VOID HORIZON runs (filter scripts, below). Unsolicited pop-ups (no click) were and
  stay refused.
- What it does not do (yet): `$redirect` rules block instead of substituting a
  harmless stub (Electron refuses the stub), so a few sites may break where a stub
  was intended. Downloaded scriptlet code is never run; see filter scripts below. The
  fixed local player-data support below is separate.
- **Filter scripts (BUG-143):** a list's `site##+js(name, …)` rule can switch on one of
  VOID HORIZON's own built-in scripts on that site, before the page's own scripts run:
  refuse matching pop-ups (`nowoif`), stop a named script or timer (`aopr`, `aopw`, `acs`,
  `nostif`, `nosiif`), skip a click listener (`aeld`), fix a value (`set`, fixed values only),
  or remove matching text (`rmnt`). The list picks the script and gives it text; the code
  itself ships in the app and is never downloaded. Other script names in the lists are
  ignored. Top-level page only; never on any YouTube site (`youtube.com` and its subdomains,
  `youtube-nocookie.com`, `youtubekids.com`: **Remove YouTube video ads** stays the only
  switch there). **Turn off for `<site>`** turns them off too.
- **uBlock filters list (BUG-143):** bundled and on in Balanced and Strict, next to EasyList
  and EasyPrivacy. It supplies most of the filter-script rules (about 9,700; VOID HORIZON
  runs the ~74% that use its nine scripts) plus its own blocking and hiding rules. Shown in
  **Filter lists** as "Ads, pop-ups and site scripts (uBlock Origin)"; it can be turned off
  there, and it updates with the others. Its `!#if` sections are read as desktop Chromium.
  Starting VOID HORIZON takes about 0.2 s longer with it (measured: both engines, this PC).
- **Procedural hiding rules (BUG-142):** the lists' `#?#` rules that hide by text or
  structure (`:has-text(Sponsored)`, `:upward`, `:xpath`; ~289 in EasyList, ~401 in Fanboy's
  Annoyance list for Strict, all site-specific) now hide their elements, including ones a page
  adds or rewrites later. Matching uses Ghostery's own selector matcher in the page's isolated
  preload; list text is never run as code. Hide only: rules that would remove page parts or
  restyle them (`:remove()`, `:style()`) are skipped. Top-level page only. **Turn off for
  `<site>`** turns them off too. Not a fix for every fake download button: only the ones the
  lists describe.
  Frame CSS does not prevent player ad decisions. The owner's YouTube player ad and
  sponsored-card report has an owner-confirmed successful signed-in attempt;
  **BUG-053 Verified/Closed** follows owner-confirmed long normal/private playback.
  No universal YouTube pre-roll/mid-roll claim is made.
  [Diagnosis, implementation and manual test](docs/YOUTUBE-ADS.md).
- **YouTube player data:** when **Remove YouTube video ads** is on
  (on by default since December 16; independent of EasyList) and Shield is on for the
  site, exact HTTPS www/m.youtube.com top frames get a fixed early behavior that removes
  the `adSlots` ad array (only that field since 0.1.13) from recognized initial/parsed player data and exact same-origin
  player/next JSON responses, including native JSON-mode XHR. This works in
  normal/private/restored/popup tabs and
  follows site Off and the setting for future data without reloading playing pages.
  Private windows copy the setting when they open.
  Data pruning does not increment the network-block count. Embedded players,
  unsupported shapes and server-inserted/creator-integrated advertising
  remain gaps. No Skip clicking, speed/seek trick or media endpoint blanket block.
  Existing consumed data needs an explicit reload after a policy change. **BUG-053
  is closed with owner long-play acceptance; unsupported paths remain documented.**
- **List updates:** open the Shield panel and click **Check for list updates**, or
  explicitly enable **Check lists automatically (daily)** (off by default; see below).
  - The browser downloads the approved lists named in `assets\filters\PROVENANCE.json`
    (EasyList, EasyPrivacy, Fanboy's Annoyance List) from `https://easylist.to`, and
    uBlock filters (BUG-143) from `https://ublockorigin.github.io`. It uses
    Windows' certificates and proxy settings in a separate in-memory session with no
    cookies. No browsing data is sent; the server sees an ordinary download from your
    IP address. Background checks run only after you opt in. Startup uses local rules;
    the scheduler waits at least one minute before a due check.
  - Each list must be valid UTF-8 and at most 16 MiB. It needs the same header format as
    the copy it replaces (EasyList family: the Adblock Plus header and its `! Version:`;
    uBlock filters: `! Title:` first, versioned by its `! Last modified:` time in UTC), the
    expected title and a version no older than the one in use, plus at least 10,000
    filter lines. Redirects are allowed only to HTTPS on the list's own host. Each try times out
    after 60 s, with one retry for network errors and server errors. Subscriptions
    named inside a list are never followed, and list content is never run as code.
  - All lists must pass, or nothing changes. New engines are built in a background
    thread (a measured 12–35 ms longest pause on the main thread, against about 550 ms
    for a foreground parse). They must leave ordinary web addresses alone (a fixed
    sample of 70, never fetched; three or more blocked samples refuse the update) and, for each list
    that is on, block a known request (EasyList: an ad script; EasyPrivacy: a tracking
    script) before they replace anything. Lists you turned off are not downloaded.
  - The lists are then saved to `%APPDATA%\VOID HORIZON\filters\`
    (`manifest.json` plus hash-named files) and take effect for new requests at once.
    Open pages are **not reloaded**, so playing audio/video continues. Your mode and
    site exceptions stay as they were.
  - The panel shows each list's version time (UTC) and whether it is **bundled** or
    **downloaded**, the result of the last check, and when it ran.
  - **Use previous lists** restores the set that was active before the last change
    (the first time, that is the bundled lists). Click it again to switch back.
  - At startup, downloaded lists are verified again (hash, size, header). If they are
    damaged, or would block ordinary web addresses, the previous set is used, otherwise the bundled lists, and the panel
    explains why. A failed check keeps the current lists. Protection never turns off
    because of an update. A bundled list newer than a downloaded one wins.
    Current and previous cache manifests must be regular UTF-8 files within 64 KiB;
    oversized or invalid metadata uses the same protected recovery path (BUG-061).
    During updates, existing hash-named list files are checked with `lstat` before
    reuse hashing: only regular files within 16 MiB and of the incoming byte length
    are read. Oversized entries and links skip reuse; atomic replacement failures
    retain the active rules and report the failed update (BUG-063).
  - To discard downloaded lists, close VOID HORIZON and delete the `filters` folder.
  - Updates are unavailable while Shield is off for the session (failed bundled lists).
- **Updating the bundled baseline** (maintainer step, for the repository):

  ```powershell
  python tools\update_baseline.py
  git diff --stat -- assets/filters
  npm test
  ```

  Then commit `assets\filters\*` together. Never hand-edit a list; its hash check
  would fail and Shield would refuse to start protected.
  The maintainer tool refreshes all four approved sources by default. To refresh
  one list while preserving the others byte-for-byte, use
  `python tools\update_baseline.py --list fanboy-annoyance` (or `--list ublock-filters`).
  Per-list fetch times, hashes and upstream commits are recorded. For uBlock filters it
  also fetches the GPL-3.0 text to `assets\filters\ublock-filters-LICENSE.txt` and records
  its hash. No subscriptions from list metadata are fetched.
  Last refreshed **2026-11-23** (EasyList family `202611232117`, upstream commit `6c1b7f58…`);
  uBlock filters added **2026-11-28** (`202611281629`).
  After a refresh, also run the YouTube canary on the bundled lists
  (`-Lists Bundled`, Balanced and Strict), as CLAUDE.md requires after list updates.
  A newer bundled list wins over an older download (`filter-cache.ts`), so the
  "current cached lists" unit case reports NOT RUN until the PC downloads lists newer
  than the bundled ones. That is expected, not a failure.

### Filter lists

**YouTube compatibility — BUG-128 (Verified/Closed November 11 on owner multi-day acceptance):**
since 0.1.13 the setting removes `adSlots` only. With it ticked and signed in on both PCs, the owner saw no video ads
and no ad-blocker warning from November 4 to 11. A few seconds of spinner and YouTube's "Experiencing
interruptions?" popup at the start of a video remain. The history below is kept as it was.

November 1 owner comparison: with EasyList reported on, experimental removal Off
shows a playing sponsored pre-roll; On shows YouTube's ad-blocker refusal. Strict
and third-party cookie blocking are visibly on in both captures. The owner confirms
normal `npm start` without an override and a reload after each change; exact binary
and list hashes were not captured. The October 31
successful attempts below remain historical; signed-in ad removal is unresolved.

with EasyList on, YouTube refused playback for the owner's signed-in account. The
owner's earlier checks pointed at our YouTube player-data filtering. However, an
October 31 12:02 source control with pruning forced on also played without ads
observed. The refusal is intermittent or depends on additional conditions; its
precise cause is still unresolved.
The owner's normal-start follow-up at 12:06 showed an immediate video ad with
the experimental-off configuration requested, consistent with the trade-off below.
At 12:08 the owner confirmed normal startup with the experimental checkbox on:
content played and no startup ad was observed. This is a scoped manual PASS;
later ads or YouTube's earlier refusal remain possible.
At 12:11, turning it off in the same window and reloading brought the startup ad
back. The source on/off comparison is owner-confirmed; 0.1.9 delivery gates follow.
With that filtering forced off (developer switch), YouTube played with EasyList on,
and video ads came back.

So the filtering is now its own setting: **Horizon Shield → Remove YouTube video ads**
(labeled experimental and **off by default** until December 16; now on by default). Keep **EasyList · Ads** on everywhere; it no
longer controls this. With the setting off, YouTube video ads may play, while your
lists still block the ad requests and hide the sponsored slots they cover. With it
on, `adSlots` entries are removed from YouTube's player data for videos loaded from then on
(before 0.1.13, `adPlacements` and `playerAds` too).
While you are signed in, YouTube may then refuse playback with its ad-blocker
warning. Turn it off if that happens, then explicitly reload the affected page
when ready to interrupt playback; already-consumed player data cannot be restored
by the toggle. The toggle itself never reloads pages, and playing
audio is not interrupted. [Diagnosis and fix](docs/YOUTUBE-ADS.md#october-31-playback-refusal-with-easylist-enabled-bug-128).

**Developer diagnostic (source runs only, BUG-128):** `npm start -- --bug128-variant=<arm>`
narrows what the setting removes to one fixed arm: `full`, `field-placements`,
`field-player-ads`, `field-ad-slots`, `surface-initial`, `surface-parse` or
`surface-response`. The checkbox still decides whether anything is removed, so
unchecked remains the Off control. The terminal shows the arm, the checkbox state
at each YouTube page load and how many ad fields were removed per surface. It never
shows addresses, video identifiers, account data or player data. An unrecognized
or repeated flag selects no arm and prints no `page load` line. Packaged and
installed builds ignore the flag. This is an investigation tool, not a fix:
[procedure](docs/PLAN-YOUTUBE-PARITY.md#yt-2a-refusal-isolation).
The same runs also print a `data:` line with fixed player-data status labels, whether YouTube's
warning is on screen and the player's own status, to help separate a refusal in player data from a
later player decision:
[how to read it](docs/PLAN-YOUTUBE-PARITY.md#player-data-report-source-runs-with-a-test-mode).

November 1 long-play follow-up: the owner confirms one 20-minute source session
per arm (`field-ad-slots`, `full`), removal checked, no observed pre-roll/mid-roll
ads or refusal warning, and smooth playback. Effective mode/list bytes were not
reconfirmed. This is bounded owner evidence; BUG-128 remains Investigating and
defaults are unchanged.

At 15:30 the owner clarified that the startup spinner/"Experiencing interruptions?"
notice clears and content plays, with similar behavior reported in Brave and no
ads reported since the morning's YT slices. The capture shows Strict; it does not
show the checkbox or diagnostic arm. This is a temporary startup wait with
successful playback; the cause of the delay is unverified. Later long-play sessions with
both diagnostic settings saw the same wait for a few seconds, not on every reload, and no
full refusal was reported. The owner reports no ads in those sessions.

November 2, 05:12–05:14: the full refusal came back. On one video, the checkbox off showed
a sponsored ad and on showed YouTube's warning. Within minutes, runs with the checkbox on had
ads blocked and no warning. The owner has seen this on first use after hours away, two mornings
in a row. If it appears, turn **Remove YouTube video ads** off and reload; ads may
play. The cause is still unknown: [evidence](docs/PLAN-YOUTUBE-PARITY.md#owner-results).
A later source-only comparison on one video avoided the warning by removing only `adSlots`; that is
a candidate at that point. November 4 evidence moved the setting to `adSlots` only in 0.1.13: about 42
minutes on three videos with no warning and no ads seen, while the old behavior refused straight after,
in source test modes. It may stop working if YouTube changes, and the warning's cause is still not established.

`npm run test:youtube-regression` builds and runs a focused offline unit/native
gate, including cold loads, repeated reloads, same-document transitions and audio
continuity for default, `full` and `field-ad-slots`. It uses loopback servers and
fresh temporary profiles, without live YouTube or the owner's profile. Logs and
reports: `test-results/youtube-regression/<UTC timestamp>/`. This command is
separate from `npm test`; live refusal, mid-roll and packaged acceptance remain
separate checks. [Scope](docs/PLAN-YOUTUBE-PARITY.md#focused-offline-regression-command).

In a normal window, open **Horizon Shield → Filter lists** (a collapsed section). Each
approved list has a keyboard-operable checkbox and a plain-text line with its purpose,
version time (UTC), **bundled** or **downloaded**, approved source URL, license and
attribution. All lists are on by default.

- **EasyList** (ads) and **EasyPrivacy** (trackers) apply in Balanced and Strict.
  **Fanboy's Annoyance List** applies only in Strict.
- At least one ads/tracker list always stays on: the last one's checkbox is disabled
  and main refuses the change. To browse one site without Shield, use **Turn off for
  `<site>`** instead.
- Turning a list off or on rebuilds the engines in a background thread, checks them like
  an update, then swaps them in. New requests use the change immediately; open pages are
  **not reloaded**, so playing audio/video continues. The panel shows **Applying list
  choice…** meanwhile; list checks and choices never overlap.
- A list that is off is neither used nor downloaded by manual or automatic checks; its
  stored version is used again when you turn it back on, until the next check.
- Turning off the annoyance list makes Strict unavailable, with that reason; the
  profile falls back to Balanced. A saved Strict choice returns when the list is on again.
- The choice is saved with the normal profile's preferences and applied at startup before
  the first request; only lists that are on are parsed. A hand-edited file that would turn
  off every ads/tracker list keeps those lists on and says so.
- Private windows use the normal profile's list choice as it was when they opened. They
  show no list controls and cannot change it.

`npm run test:lists` verifies this against a loopback list server and local fixture
pages: actual server-observed requests before/after each choice, saved choices across a
restart, refused changes, advancing audio and minimum-size controls. Results:
`test-results\lists-results.json`; UI capture: `lists-panel.png`.

### Automatic list checks

In a normal window, open **Horizon Shield** and enable **Check lists automatically
(daily)**. The checkbox is keyboard operable and saved with the normal profile's
preferences. It schedules the same approved-source, validated, off-thread, atomic
update path as a manual check. Default installations and older preference files keep
automatic checks **off** and make no scheduled requests.

- Success, including an unchanged list set, schedules the next check 24 hours later.
  Failures keep the current rules and last-success time, retrying after 1, 2, 4, 8, 16,
  then at most every 24 hours. Each download still has the existing size/time/retry limits.
  Restart preserves check history and retry timing. Overdue startup/resume waits one
  minute and checks once; clock changes are bounded rather than causing a catch-up burst.
- The panel shows the next check, last successful check, and actual current update/error
  status. An unchanged check is a success, not a new list release. Manual checks share
  the updater and reschedule automatic work; operations never overlap. **Use previous
  lists** postpones automatic work for a day so rollback is not immediately undone.
- Turning the checkbox off cancels future checks. A check already running finishes.
  Opt-out remains available if automatic checks cannot currently run. Updates never
  reload pages, change your mode/exceptions or pause started audio/video.
- The opt-in is **application-wide**, including while only private windows remain open.
  Private windows have no schedule controls or saved timing/history of their own. Existing
  private windows retain their opening list set; new ones get the latest validated rules.
  Requests send no browsing data/cookies; the list host still sees your IP/download request.
  No background task runs after the application exits.
- Timing history is bounded versioned JSON in `filters\schedule.json`, with
  `schedule.backup.json`; only timestamps, failure count and result are stored. Writes
  are atomic. Invalid files are copied aside and recovered from backup or reset; working
  rules remain active. A newer schema is left untouched and automatic checks are unavailable.
  A write failure is reported and timing applies to that run only.

`npm run test:scheduled` uses fresh `%TEMP%\void-horizon-scheduled-*` profiles, real
Electron transport/rules and loopback servers. Only time and power events are simulated;
physical suspend/resume and packaged Windows remain NOT RUN. It verifies actual blocked
server requests, independent private snapshots, saved controls, failure recovery and
unchanged playing documents. Unit cases cover daily/retry/restart/clock/corrupt-file
boundaries and preference migration. Results: `test-results\scheduled-results.json`;
UI-only minimum-window capture: `scheduled-panel.png`.

### Request inspector

Open **Horizon Shield → Open request inspector**. Capture starts with subsequent network
decisions in this window's owned tabs, including background tabs; it never reloads a page.
For initial-load diagnosis, explicitly choose the existing **Reload page** button.
Capture defaults off and stays in memory. **Pause capture** stops adding records while
Shield continues protecting requests. **Clear captured requests** empties records and
the discarded count, preserves pause state and leaves the normal blocked counters alone.

The newest **200 decisions** are retained, newest first, with an explicit count of older
decisions discarded. Each row shows time, tab identifier, observed policy action and
resource type. `allow` means Shield permitted a request, not proof the server received it.
`exception` is an explicit site override; `error-blocked`/`error-allowed` report the
pipeline's error decision. Redirect chains may produce multiple decisions for one request;
this is not a second blocked-request counter. Cosmetics, responses/bodies/headers and
requests with no owned tab identifier are absent, so this is not a complete network log.

Targets retain only scheme and public-suffix-aware registrable site (including private
suffixes). Credentials, additional subdomains, port, complete path, query and fragment
are omitted before storage or IPC. IPs, single-label/localhost names and unsupported
schemes have generic labels. Safe, short registrable-hostname engine rules are displayed;
other rule representations are withheld, and missing rules are labeled unavailable.
Engine representations can be optimized rather than original list lines. **Matching list
attribution is unavailable**; active lists shown above are not inferred per-request matches.

**Close request inspector**, closing Shield, changing panels/tabs, a popup covering the
panel, or window destruction stops capture and clears all records. Closed-tab records
are removed. Reopening begins empty and unpaused. Private windows have their own labeled
memory buffer, erased on close; private records never enter normal-window diagnostics.
There is no diagnostic file, clipboard action, export, remote service or saved setting.
Any future export needs a separate redacted-preview workflow.

After `npm run build`, run `npm run test:inspector`. It uses only fresh
`%TEMP%\void-horizon-inspector-*` profiles and multi-origin loopback fixtures, leaving
test files for inspection. Results: `test-results\inspector-results.json`; UI-only
captures: `inspector-<scale>-entries.png` and `inspector-<scale>-minimum.png`.
It checks server-observed traffic, observer failures, caps, ownership/private cleanup,
native keyboard controls, minimum geometry and started audio/document continuity.

The import tokenizer is **htmlparser2 12.0.0 (MIT)**, pinned with its resolved
dependencies in the lockfile. It handles HTML tokens/entities without a browser DOM.
Source/license attribution and the six added package notices are in
[`docs/BOOKMARK_IMPORT_NOTICES.md`](docs/BOOKMARK_IMPORT_NOTICES.md). Review tokenizer
updates with the import security/persistence tests and keep the notices current.

## Project icon

`assets\icons\void-horizon.ico` is multi-resolution (16, 20, 24, 32, 40, 48, 64, 96,
128, 256 px; verified). It is used by:

- the main window icon (`src\main\browser-shell.ts`, also the spike window) — **in use now**,
- the Windows packager `icon` setting — **in use now** (`scripts\package-windows.mjs`),
- the desktop shortcut — **in use now** (`scripts\create-desktop-launcher.ps1`).

The `.ico` is the only icon asset; its former generator script and preview image were
removed by the owner. Do not replace or regenerate the icon without approval.

## Troubleshooting

- **A radio/firmware site says "No port selected by the user"**: you pressed Cancel, or
  the chooser closed because the tab navigated or lost focus to another panel. Press the
  site's Connect button again. If the list is empty, check that the cable shows up in
  Device Manager → Ports (COM & LPT). If **Connect** works but the site then says it
  cannot open the port, another program has it open; close that program.
- **"Electron failed to install correctly"**: delete `node_modules\electron` and run
  `npm ci`, then `npm run setup:electron`.
- **Spike shows FAIL or INCONCLUSIVE**: read the detail line under each check and
  `test-results\spike-results.json`. Don't treat INCONCLUSIVE as a pass.
- **Tests report `spawn EPERM`**: child-process execution was blocked by the execution
  environment. Run the same commands in a normal PowerShell terminal; this is not a
  passing test result. Electron suites open real Windows windows.
- **Window is blank below the title bar after being minimized** (BUG-132): fixed in 0.1.11. On 0.1.10 and
  earlier, resize the window and the content returns, with the page still loaded.
- **Terminal shows `Message 0 rejected by interface blink.mojom.WidgetHost`** (BUG-131):
  stock Electron 45 logs the same line on YouTube without any VOID HORIZON code. No symptom
  has been tied to it, so it needs no action.
- **Page fails to load**: check the actual URL and connection. HTTPS failures have no
  bypass; no automatic switch to HTTP occurs. Browsing-error UX remains limited.
- **A site's button does nothing, even with Shield off** (BUG-120): some sites swallow
  failed requests silently. VOID HORIZON sends a standard Chromium user agent; it does not
  disguise itself further to get past a site's fraud or bot checks. Compare with Brave and
  report the site and step in `Bug Tracker.md`.
- **Google says "This browser or app may not be secure"** (BUG-129): fixed in 0.1.14, not in
  0.1.13. Google's sign-in pages (`accounts.google.com`, `accounts.youtube.com`) now see VOID
  HORIZON's own Electron user agent instead of the Chrome-shaped one; other sites are unchanged.
  If it still appears on a build with the fix, note the PC, window type (normal or Private)
  and the page you started from, and report it.
- **Saved tabs show no website yet**: after restart this is expected. Close any open
  panel and use **Open saved tab**, select the saved tab, or Reload to load it. This
  keeps websites and media dormant until you choose to open them.
- **`Gpu Cache Creation failed` / cache access denied on startup**: BUG-056 is
  fixed in source and the new candidate for reproduced secondary launches (BUG-056); those
  processes exit before native shared-cache initialization. The owner's normal-profile
  reopen passed on October 23. Preserve the profile/backup and report recurrence
  or visible page/playback failure. See [startup investigation](docs/STARTUP-CACHE.md).
- **"Windows Defender Firewall has blocked some features of this app"**: before
  BUG-058, test fixtures listened on all network interfaces, so this prompt appeared
  for `electron.exe` and each new `-fixture` package while tests ran. Fixtures now
  listen on loopback only (`127.0.0.1` and `::1`). The browser itself opens no listening socket when
  idle; a website that uses WebRTC (calls, meetings) makes Chromium open UDP sockets
  and can show this prompt for a newly built executable. **Cancel is safe**: normal
  browsing keeps working. To review rules from earlier "Allow" clicks, run
  `scripts\firewall-rules.ps1` (read-only). To remove rules for programs inside this
  project folder only, preview with
  `powershell -NoProfile -ExecutionPolicy Bypass -File scripts\remove-old-firewall-rules.ps1`,
  then rerun with `-Remove` from an administrator Terminal (it refuses otherwise and
  never touches other programs' rules). Windows Security → Firewall & network
  protection → Allow an app through firewall is the manual alternative. VOID HORIZON
  never changes firewall settings itself.

## Current verification

2026-10-18 BUG-090: typecheck/lint/build PASS; full source **765/765** (250 unit +
515 native), fresh `selection-2026-10-18` package **71/71**, all 68 app modules and
12 assets match. Native selection regression fails before the fix and passes after;
shared source/ASAR editing 10/10 covers control-free new-tab selection and preserved
address editing, website/document/private/audio behavior. Accessibility 85/85 PASS.
Owner clipboard transfer PASS is separately scoped to the LibreOffice screenshot;
new-build physical menu/clipboard formats and original RC gates remain manual.
[Evidence and hash](docs/VERIFY-SELECTION-2026-10-18.md).

2026-10-18 BUG-089: typecheck/lint/build PASS; full source **764/764** (250 unit +
514 native), fresh `text-editing-2026-10-18` Windows package **70/70**, all 68 modules
and 12 assets match. Five policy/lifecycle units and nine shared source/ASAR checks
verify focus/frame ownership, native context flags, shortcuts, stale commands,
private disclosure and advancing audio. Clipboard/edit operations use an in-memory
seam with native clipboard guards. A separate production-menu probe verifies real
popup lifecycle and native method binding with clipboard method spies. External
Windows-editor copying/pasting has a scoped owner PASS (October 18, LibreOffice
Writer screenshot); reverse transfers, OS formats and physical menu acceptance
remain manual. [Commands, hash and limits](docs/VERIFY-TEXT-EDITING-2026-10-18.md).

2026-10-18 BUG-087: typecheck/lint/build PASS; full source **750/750** (245 unit +
505 native), fresh `blob-popups-2026-10-18` Windows package **61/61**, all 66 modules
and 12 assets match. Shared source/ASAR blob controls pass 8/8, plus five policy/
lifecycle units. Native cancellation, exact frame ownership, noopener, isolation,
first-request blocking, private disposal, repeated teardown and audio are tested.
No owner-site/physical/manual acceptance is inferred.
[Commands, candidate hash and boundaries](docs/VERIFY-BLOB-POPUPS-2026-10-18.md).

2026-10-18 BUG-085: typecheck/lint/build PASS; full source **737/737** (240 unit +
497 native), fresh `clean-links-2026-10-18` Windows package **53/53**, all 65 modules
and 12 assets match. Two new unit regressions have red-to-green evidence; native
Share 7/7 preserves search/redirect/embed/unknown queries through stubbed clipboard
and the real UI/IPC while audio advances. ASAR controls verify the shipped cleaner.
No external YouTube navigation or manual clipboard/mail acceptance is claimed.
[Commands, candidate hash and remaining limits](docs/VERIFY-CLEAN-LINKS-2026-10-18.md).

2026-10-18 maintenance: clean `npm ci`/Electron setup, typecheck/lint/build PASS;
full source **734/734** (238 unit + 496 native), fresh `maintenance-2026-10-17`
Windows package **52/52**, all 65 modules and 12 assets match. Actual upgraded
runtime and excluded CLI dependency closure are verified alongside DOCX/Markdown,
PDF, media, privacy, downloads and production startup. BUG-084/088 closed;
BUG-083 retains the upstream source-install advisory with verified shipped
mitigation. No new owner/manual acceptance or performance benchmarks claimed.
[Maintenance commands, logs and hash](docs/MAINTENANCE-2026-10-17.md).

2026-10-17 audit: typecheck/lint and complete `npm test` **730/730 PASS**, exit 0
(234 unit + 496 native), using approved native process access after sandbox TEMP
failures. Startup captures no cache errors; idle source browser binds zero sockets.
Existing `doc-toolbar-2026-10-15` package **52/52 PASS** freshly; all 65 modules
and 12 assets match. Default runtime/startup benchmarks also pass protection/audio
checks; production fixture startup p50 is about one second (warm OS cache), with
about 865–866 MiB process-tree working set after load. No Brave comparison is claimed.
New findings, exact performance methods and remaining manual gates are in
[the October 17 audit](docs/AUDIT-2026-10-17.md). Earlier dated evidence follows.

2026-10-15 embedded PDF original-save milestone: **`npm test` 729/729 PASS**, exit 0
(**234 unit + 495 native**), `test-results/bug076-full.log`; typecheck/lint/build PASS.
Native PDF **22/22** includes one-time HTTP/POST, native Save, Ask/cancel, component
replacement, 17 MiB multi-block bytes/ZoneId, private cleanup and uninterrupted audio.
Fresh `pdf-original-save-2026-10-15` package **52/52 PASS**, exit 0; all **65 app modules
and 12 assets** byte-match (`bug076-packaged.log`). All 28 related patch scripts replay
unchanged. BUG-076 fixed in `ad332a6`; owner PDF viewing/printing PASS recorded in
`c8cdd3c`. Original-site Save and native dialog presentation remain NOT RUN. No new
clean install, advisory/currentness audit or performance/Brave comparison was run.
[Exact commands and limits](docs/VERIFY-PDF-ORIGINAL-2026-10-15.md).

2026-10-15 catch-up: **`npm test` 713/713 PASS**, exit 0 (**224 unit + 489 native**),
`test-results/catchup-final-verified-full.log`; typecheck/lint/build PASS. Fresh
`pdf-queue-2026-10-15` Windows package gate **51/51 PASS**, exit 0, all **64 app modules +
12 assets** byte-match. Implementation commits: `b8ab811` (BUG-063), `ab4ae0d` (BUG-070),
`3c1df56` (PDF follow-up, BUG-073/074/075/077/078/079/080). All 18 related patch scripts
replay unchanged. Source includes native Save As 22/22, viewer 25/25, PDF popup 16/16,
update/media 6/6, accessibility 85/85 and HTTPS 14/14. Original owner-site/physical-print
acceptance was NOT RUN at that milestone; BUG-076 was still Open then. The owner's
later viewing/printing PASS and verified save fix are recorded above. Earlier dated evidence follows.

2026-10-14 catch-up: overwrite retry is delivered in `66d7b34`; harness repairs are
`6994c7d` and `be16a41`. Final candidate `save-retry-final-2026-10-14` is verified.
New BUG-067 reproduces download-history pruning losing an open Save again row; its
fix passes actual Chromium's 100-record boundary. Source Save As **21/21** and
folder **11/11** PASS. Two verification defects are fixed: BUG-068 now observes real
audio updates across the looping clip and requires fresh, audible final playback;
BUG-069 bounds optional captures to three seconds, reports NOT CAPTURED and removes
stale images if the compositor never answers. Capture controls **3/3** PASS.
Typecheck/lint/build PASS; full source **631/631** and final fresh package **50/50**
PASS, exit 0. The first package exposed the same loop comparison in another media
probe; its test-only correction is verified by the final Save As 21/21 rerun and
fresh ASAR tests. No production module changed after the full source pass. Earlier
BUG-065/066 remain investigating; a subsequent passing run alone will not close them.
Fresh `npm audit --json`: **0 advisories / 157 packages**. Runtime/dependencies,
lockfile and profile schemas are unchanged; clean install/benchmark not repeated.
That candidate runs Electron 44.7.0. **Update 2026-10-15:** the source now pins
**Electron 44.7.2** (Chromium 152.0.7977.149, Node 24.21.0;
[upstream release](https://github.com/electron/electron/releases/tag/v44.7.2) with
ANGLE/Chromium/PDFium/V8 backports). Full source `npm test` **631/631 PASS**, exit 0, on
44.7.2. Subsequent catch-up closes BUG-063 with native update/media evidence and
BUG-070 with the bounded unanswered-save queue. Native Save again picker/owner
refusal acceptance, cross-volume/non-NTFS behavior and remaining manual gates NOT RUN.

2026-10-13 owner overwrite follow-up: the native replacement prompt is visible, but
the selected save reports `EPERM` and falls back to Downloads (BUG-064). A native
TEMP-file sharing lock reproduces this despite the existing closed-file overwrite
tests passing. The exact owner file lock/readonly/ACL state is unconfirmed. A repair
is in progress to retain bytes as **Save failed** and offer a fresh **Save again**
without another download; package/manual acceptance of that repair is pending.

2026-10-13 audit and default-folder feature: final `npm test` **626/626 PASS**
(191 unit + 435 native), exit 0, `test-results/download-folder-full-final.log`.
Final `npm run typecheck`, `npm run lint` and build PASS. New production/fixture label
`download-folder-2026-10-12`: actual package **49/49 PASS**, exit 0, all **57 app modules
and 12 assets** byte-match; NTFS marking, folder choices, media, private cleanup,
startup/cache protection and dormant restore pass. Native folder checks 11/11;
five folder units cover IPC, path rejection/junctions, migration and recovery. Baseline
606/606 reported all suites passing. First expanded full attempt stopped on an existing
scheduled test's stale schema-5 expectation; corrected for schema 6, final full rerun
passes. The earlier new harness destruction error is BUG-062, fixed and closed.
All failures remain in ignored logs. New independent open finding BUG-063 is reproduced
by `node tools/audit-cache-reuse.mjs`; current/previous manifest bounds are already fixed.
Advisory audit: 0/157 packages; clean install/performance not repeated (pins unchanged).
Actual new folder-picker presentation, owner-profile acceptance and remaining manual
release gates are NOT RUN in this session. No owner data/process/Windows settings changed.

2026-10-12 BUG-058/059 test-harness milestone (Claude Code): the owner's "Allow"
prompt (RC gate M2) was the Windows Defender Firewall prompt, raised by test fixtures
that listened on all interfaces; fixtures are now loopback-only. New `test:sockets`
proves the idle browser opens no socket; `probe:sockets` records Chromium's WebRTC
wildcard UDP/mDNS binds (see Troubleshooting). Typecheck/lint/build PASS, full
`npm test` **606/606 PASS** (182 unit + 424 native). No product code, dependency or
package changed; a freshly labeled fixture package run is NOT RUN. The candidate
remains `release/startup-cache-2026-10-12`.

2026-10-12 BUG-056 source milestone: typecheck/lint/build PASS, full `npm test`
**600/600 PASS** (178 unit + 87 spike + 335 other native), including seven startup
checks with complete captured output and zero cache errors. A follow-up exposed
probe closure defect BUG-057; the repaired PID-bound window-close control passes
2/2 and final source startup 7/7. The new Windows package gate passes **38/38**, all
56 app modules/12 assets matching current build, including actual production
startup/storage and companion media/download/private cleanup. Full source 600/600
preceded that test-only close repair; the affected final source/package gates were
rerun afterward. Fresh audit: **0 advisories / 157 packages**. Candidate:
`release/startup-cache-2026-10-12`; older packages preserved. BUG-057 closed; BUG-056
awaits the original owner reopen confirmation. The earlier evidence remains historical.

Owner manual update (2026-10-11, 16:52–17:10): icon, Narrator, sleep/wake with
paused video, display scaling and fullscreen exit routes reported working. Shield
and address behavior have supporting screenshots; VOID HORIZON ZIP download with
Ask on completed at 5,216,156/5,216,156 bytes and appeared in Explorer. Remaining
steps are recorded individually in [manual acceptance notes](docs/MANUAL-ACCEPTANCE-2026-10-11.md)
and are now reconciled into the [RC checklist](docs/RC-CHECKLIST.md). The 21:47
follow-up establishes saved tabs after the guarded backup/reopen, alongside the
owner's bookmarks/history report: **11 PASS, 2 partial** (M2 prompt type and M5
Ask off/ZoneId/claude.ai). Website login/cookie survival is not inferred from dormant
tabs. Save As overwrite asks before replacing (17:48). The corrected backup block's
interactive paste is now owner-verified; **BUG-055 closed**. Startup cache access
errors are separately tracked as **BUG-056 Investigating**.

Catch-up verification: fresh typecheck/lint/build PASS, **175/175 units**, **9/9
restore** and **7/7 production packaged instance/restart checks** PASS on disposable
profiles. No browser code, dependency, package or owner-profile changes. Claude's
preceding full `npm test` is **590/590** (`claude-catchup-full.log`); the earlier
586 count below describes the production implementation slice before four verifier units.

Release-verifier follow-up (2026-10-11): typecheck/lint/build, **175/175 unit tests**
and **31/31 package checks** PASS. Package readback now compares **all 56 compiled
app modules and 12 curated assets**, including UI HTML/CSS, icon and bundled filters;
missing, stale and unexpected app files fail before launch. Fresh npm audit reports
0 advisories/157 packages. Runtime/production/package-tool pins match registry latest;
two newer dev major versions remain deferred. Browser/package bytes unchanged; the
last full production-source suite is **586/586**. [Audit](docs/RELEASE-AUDIT-2026-10-11.md)
and [current RC checklist](docs/RC-CHECKLIST.md). BUG-053 has owner long-play acceptance.

BUG-052 harness fix (Claude Code, 2026-10-11): typecheck/lint/build PASS; full
`npm test` PASS, exit 0, **550/550** (159 unit, 87 spike / 0 inconclusive, 304 native,
accessibility 85/85, launcher 6/6). New regression red 16/1 before the fix, then 17/17.
Test files only changed; the packaged build and its 29/29 evidence are unchanged and
were not rerun. Log `test-results\bug052-full.log`.

Full audit (Codex, 2026-10-11, incoming `4601e9c`): typecheck/lint/build PASS;
full `npm test` PASS **527/527**, including accessibility **80/80** and no BUG-041
recurrence; existing `npm run test:packaged` PASS **26/26**. Online `npm audit --json`
reports zero advisories in 157 packages. Registry versions match pinned Electron
44.7.0, Ghostery 2.20.1, tldts 7.4.18 and htmlparser2 12.0.0. New probes reproduce
BUG-048/049/050; a successful reproduction is not a fixed-behavior PASS.
BUG-051 records that the legacy launcher regression is not profile-isolated, so
it was NOT RUN. No production code, lockfile or packages changed. Clean install,
performance remeasurement and new manual checks were not run; prior evidence stays
historical. The audit report prioritizes the remaining fixes and RC gates.

Latest packaged privacy gate (Codex, 2026-10-11): **26/26 PASS**, plus development
`test:private` **12/12**, typecheck/lint/build and patch replay PASS. The companion
stores actual cookie/local-storage values, IndexedDB records, Cache Storage bytes
and service workers in two private windows and a normal session on the same origin.
After close and production disposal, a sandboxed test-only probe reads the retired
private session and finds all five backends empty. Download rows/handlers are gone;
saved files remain, the other windows' data stays intact and normal audio advances.
Production profile/pipeline modules byte-match the tested compiled modules; the
production executable and owner profile were not replaced or opened for this slice.
The full source baseline remains the preceding **527/527 PASS**; it was not rerun
for changes confined to packaged tests and companion staging.

Owner download confirmation at 11:50 closes BUG-046/047. Current remaining release
checks are listed in [`docs/RC-CHECKLIST.md`](docs/RC-CHECKLIST.md); M5 is partial PASS.
The earlier records below describe their own builds.

Phase 4a (Codex, 2026-10-11): incoming baseline and final full `npm test` both PASS,
exit 0, **517 checks** (147 unit, 87 spike / zero inconclusive, 283 other native
checks). Typecheck/lint/build PASS; `npm ci` reproducibility verified. BUG-042 fixes
concurrent lazy Electron extraction after clean install; unit setup is now serialized.
An intermediate full run later hit private HTTPS `ERR_NETWORK_CHANGED`; the final
run passed HTTPS 14/14 and the full chain without a production TLS change.
Packaged Windows x64 smoke checks PASS **19/19**, with actual production launches,
cookie choices, archive/fuse/notices checks and the separate native companion's
workers, cosmetics, isolation, audio, NTFS download marking and private cleanup.
The online `npm audit --json` reports **0 advisories**; Electron 44.7.0 remains the
registry's current stable runtime. Source and packaged evidence are distinct; see
[`docs/RELEASE.md`](docs/RELEASE.md). BUG-021 remains upstream/Blocked and BUG-041
Investigating with no recurrence in this session's full accessibility runs.
Manual packaged Windows acceptance, signing/installer, public licensing review,
real services/DRM/suspend and screen readers remain NOT RUN. Earlier records below
describe their own builds and retain their original limitations.

Opt-in third-party cookie blocking (Claude Code, 2026-10-11):

- **Automated PASS:** typecheck, lint and build.
  - Unit: cookie preference/IPC cases **3/3**, all unit tests 147/147.
  - Native: `npm run test:cookies`, off **2/2** then on **4/4**, using server-observed
    Cookie headers.
  - `npm run test:instance` 6/6 covers the production launch, which now loads
    preferences before app ready.
  - The capture was visually inspected.
- **Full `npm test`:** PASS, exit 0, **517 checks**: 147 unit, 87 spike / 0 INCONCLUSIVE,
  26 shell, 5 beforeunload, 12 private, 13 downloads, 12 Strict, 5 preferences,
  5 updates, 7 scheduled, 8 lists, 12 permissions, 6 cookies, 7 library, 9 restore,
  8 page tools, 13 media, 15 import, 15 Save As, 75 accessibility, 10 inspector,
  14 HTTPS and 6 instance.
- **Not verified:**
  - real-site breakage, such as embedded sign-in or payment frames;
  - HTTPS cross-site embeds, though the fixture's `SameSite=None; Secure` cookies are
    covered on loopback;
  - the switch's behavior on future runtimes;
  - packaged Windows.

BUG-040 saved-permission review (Claude Code, 2026-10-11):

- **Automated PASS:** typecheck, lint and build.
  - Red: the new native regression timed out with no list.
  - Green: `npm run test:permissions` **12/12** (off-page embedded revoke by keyboard,
    then a real request denies; refusals; other grants intact).
  - Permission unit tests 8/8; `npm run test:accessibility` **75/75**, including
    keyboard Block with visible focus recovery.
- **Full `npm test`:** PASS, exit 0, **508 checks** (12 permissions; otherwise as below).
  This is the second consecutive full pass since BUG-041 was logged.
- **NOT RUN:** packaged Windows and manual screen readers.

Per-list Shield choices (Claude Code, 2026-10-11):

- **Automated PASS:** typecheck, lint and build. New unit cases **9/9**
  (`test/unit/list-selection.test.ts`). Native `npm run test:lists` **8/8**:
  - server-observed requests before and after each choice;
  - keyboard Space toggling, with PCM audio advancing on an unchanged document;
  - refusals, Strict follow-up and private snapshots;
  - restart before the first request and minimum-size controls.

  The 640×400 capture was visually inspected.
- **Final full `npm test`:** PASS, exit 0, **507 checks**: 144 unit, 87 spike /
  0 INCONCLUSIVE, 26 shell, 5 beforeunload, 12 private, 13 downloads, 12 Strict,
  5 preferences, 5 updates, 7 scheduled, 8 lists, 11 permissions, 7 library, 9 restore,
  8 page tools, 13 media, 15 import, 15 Save As, 75 accessibility, 10 inspector,
  14 HTTPS and 6 instance.
- **Earlier failing full runs (retained):**
  - One run stopped at a stale schema-3 expectation in `test:scheduled`; the test was
    updated for schema 4.
  - One run had a single accessibility focus-geometry failure at 100% scale (BUG-041,
    Investigating). It passed in 10 standalone runs and in the final full run.
- **Bugs:** BUG-038/039 are Verified/Closed (`f09d054`). BUG-040 is Open.
- **NOT RUN:** packaged Windows and manual screen readers.

Permission-control milestone (Codex, 2026-10-11): typecheck/lint/build PASS; targeted
permission unit regressions **8/8**, native `npm run test:permissions` **10/10** and
`npm run test:media` **13/13**, and strengthened `npm run test:accessibility` **75/75**
(15 checks at 100/125/150/175/200% scales). Actual camera/microphone requests use synthetic devices;
notification requests and location/clipboard checks are real, without displaying a
notification, locating the owner or reading the clipboard. Embedded scopes, private
cleanup, opaque denial, popup ownership, persistence, revocation and crash recovery are
verified. Minimum-size/200% control capture was visually inspected. Full `npm test`
PASS, exit 0, **489 checks**: 135 unit, 87 spike / 0 INCONCLUSIVE, 26 shell,
5 beforeunload, 12 private, 13 downloads, 12 Strict, 5 preferences, 5 updates,
7 scheduled, 10 permissions, 7 library, 9 restore, 8 page tools, 13 media, 15 import,
15 Save As, 75 accessibility, 10 inspector, 14 HTTPS and 6 instance. BUG-034/035/036/037
are Verified/Closed; initial UI/crash/focus failures and their fixes remain recorded.
Physical devices, Windows privacy/provider/notification delivery, manual accessibility
and packaging remain NOT RUN.

Scheduled-update milestone (Codex, 2026-10-11): typecheck/lint/build PASS; targeted
schedule/timestamp/preference unit checks **23/23**, native `npm run test:scheduled`
**7/7**. Full `npm test` PASS, exit 0, **466 checks**: 127 unit, 87 spike /
0 INCONCLUSIVE, 26 shell, 5 beforeunload, 12 private, 13 downloads, 12 Strict,
5 preferences, 5 updates, 7 scheduled, 7 library, 9 restore, 8 page tools, 13 media,
15 import, 15 Save As, 70 accessibility, 10 inspector, 14 HTTPS and 6 instance.
BUG-033 is Verified/Closed. Actual network/rules/playing pages are checked against local
fixtures; only time/power events are simulated. Minimum-size/200% UI capture was visually
inspected. Physical suspend/resume, packaged Windows and manual accessibility remain NOT RUN.

Private-window milestone (Codex, 2026-10-11): typecheck/lint/build PASS; native
`npm run test:private` **12/12**, strengthened `npm run test:beforeunload` **5/5**
and ten consecutive stress launches PASS. Final full `npm test` PASS, exit 0,
**451 checks**: 119 unit, 87 spike / 0 INCONCLUSIVE, 26 shell, 5 beforeunload,
12 private, 13 downloads, 12 Strict, 5 preferences, 5 updates, 7 library, 9 restore,
8 page tools, 13 media, 15 import, 15 Save As, 70 accessibility, 10 inspector,
14 HTTPS and 6 instance. BUG-031 private handler/exception retention and BUG-032
overlapping window-close completion are Verified/Closed. Private storage is actually
removed; Shield remains active during asynchronous cleanup. Private UI capture at the
minimum size/200% Windows scaling was visually inspected. Manual prompts, screen readers,
mixed-monitor DPI, physical suspend/resume, real-service DRM and packaging remain NOT RUN.

BUG-004 (Codex, 2026-10-11): original close sequencing reproduced a lost second
close on cycle 0; yielding the prompt event alone still failed on cycle 2. The fix
waits for Chromium's completed cancellation and shares in-flight closes. Typecheck,
lint and build PASS; native `npm run test:beforeunload` PASS 5/5, then ten consecutive
fresh-profile runs PASS (240 immediate Stay→Leave cycles, plus forms/audio, concurrent
closes, window races and disposal). Full `npm test` PASS, exit 0, **438 checks**:
118 unit, 87 spike / 0 INCONCLUSIVE, 26 shell, 5 beforeunload, 13 downloads,
12 Strict, 5 preferences, 5 updates, 7 library, 9 restore, 8 page tools, 13 media,
15 import, 15 Save As, 70 accessibility, 10 inspector, 14 HTTPS and 6 instance.
BUG-004 is Verified/Closed; the next agent's handoff records the exact commands.
Prompt responses are stubbed; manual dialog appearance and packaged Windows remain
NOT RUN. Profiles stay under `%TEMP%\void-horizon-beforeunload-*`; ignored results
are in `test-results\beforeunload-results.json`. No owner profile is used.

Phase 3h (Codex, 2026-10-11): typecheck/lint/build and targeted HTTPS checks PASS
**14/14**. Final full `npm test` rerun PASS, exit 0, **433 checks**: 118 unit,
87 spike / 0 INCONCLUSIVE, 26 shell, 13 downloads, 12 Strict, 5 preferences,
5 updates, 7 library, 9 restore, 8 page tools, 13 media, 15 import, 15 Save As,
70 accessibility, 10 inspector, 14 HTTPS and 6 instance. Cold/new/restored/private/popup traffic, frame requests, redirects, WSS,
no-referrer source context, HTTPS service-worker fetches, top-frame cosmetics and scoped
exceptions are judged against actual server-received requests. Bundled Balanced/Strict
lists work over HTTPS; Strict hides prompts without clicking consent, and started audio
survives mode/tab changes. A normal session, a wrong leaf and a wrong hostname are refused
before any HTTP application request arrives. The UI shows its existing generic load-error
message; there is no certificate bypass or automatic HTTP fallback. Bare domains use HTTPS;
explicit HTTP stays labeled Not encrypted. Certificate-expiry/issuer/pin failures are
covered by a unit check; real revocation, public-root chains, HTTP/2/3 and packaged TLS
behavior remain NOT RUN. Earlier session records below retain their historical NOT RUN
notes; the current local HTTPS evidence supersedes that particular fixture gap.
The first post-change full run stopped at the known BUG-004 second beforeunload close
after 118 unit and 87 spike checks passed. It did not reach HTTPS. The recorded prompt
count covered only Stay; it could not show whether Leave's prompt fired. The dedicated
BUG-004 milestone above supersedes that investigation; the shell now counts both choices.

2026-10-11 baseline correction (BUG-030): the incoming Phase 3g tree passed all
418 checks, but `npm run lint` found unsafe raw-sample rounding in the benchmark.
Typed field names now preserve the numeric types. Typecheck/lint/build pass, and
`npm run bench:runtime -- --rounds=2 --decision-passes=20 --init-samples=1` passes
protection/audio checks and emits the four rounded fields per raw sample. This short
verification run does not replace the recorded full-count performance baseline.

Windows 11 Pro 10.0.26300; Node 24.19.0; Electron 44.7.0 / Chromium 152.0.7977.130.
Phase 3g (Claude Code): typecheck, lint and build pass; final full `npm test` exit 0 with
**418 automated checks** (unit **117/117**, including 4 new benchmark statistics/privacy
tests; every other suite unchanged and passing as listed below). `npm run bench` ran at
`f12dcb1`. Every timed load in both benchmarks was server-verified as protected, and started
audio stayed playing the same document. Local baseline: production launch about 0.82 s to the
first website request and 0.92 s to page loaded; about 864 MiB working set / 556 MiB private
for the one-tab process tree; protected fixture loads about 53–55 ms p50 in every
Balanced/Strict × inspector configuration; tab activation 5.5 ms p50; Shield decisions
3.7 µs p50 per request. Method, distributions and limits are in
[`docs/PERFORMANCE.md`](docs/PERFORMANCE.md). Cold boot, real-network/HTTPS pages, paint
timing, packaged builds and any Brave comparison are NOT RUN.
Phase 3f record: unit tests **113/113**, architecture spike **87/87**
(0 INCONCLUSIVE), shell checks **26/26**, download checks **13/13**, Strict checks
**12/12**, preference checks **5/5**, list-update checks **5/5**, bookmark/history checks
**7/7**, restore checks **9/9**, page-tools checks **8/8**, media checks **13/13**,
import checks **15/15**, Save As checks **15/15**, accessibility checks **70/70**
(14 at each of five device scales), request-inspector checks **10/10**, and production
single-instance/restart checks **6/6** pass (Codex Phase 3f, final full `npm test`:
**414 automated checks**, exit 0). A separate inspector run at verified 100% device
scale passes 10/10; the full-suite inspector ran at this environment's 200% scale.
Inspector evidence includes 215 server-received allowed requests capped at 200 records,
exact eviction count, actual prevented requests, pause/counter independence, private/window
isolation/disposal, native controls and uninterrupted started audio. Matching-list
attribution and arbitrary rule representations remain unavailable/withheld as documented.
The final accessibility checks include actual selected-tab painted-background pixels,
not only computed colors; 100% and 200% contrast captures were visually inspected.
Native keyboard checks cover all five panels, checkbox operation, import/history/row
focus recovery and manual tab activation. Shield stays active and started audio/document
identity survives every scale/contrast run. Screen readers, real Windows contrast-theme
and DPI/mixed-monitor transitions remain NOT RUN. No clean install was needed in this
session because dependencies and the lockfile are unchanged.
Save As checks drive the real checkbox, Chromium transfers from a loopback server and
real NTFS files; only the dialog's answer is stubbed. Each placed file came from exactly
one server request and keeps `ZoneId=3`. Cancel closes the server transfer and leaves no
`Unconfirmed` file. Confirmed replace is distinguished from a later-appearing name. Network,
folder, missing and stream answers and a failed dialog land safely with a reason. Dialogs
are serialized per window. Closing the window ignores the late answer. Private windows
pass `dontAddToRecent` and leave `preferences.json` byte-identical. Background audio and
page state continue. The suite passed 5 consecutive standalone runs plus the full chain.
`test-results\save-as-panel.png` (UI-only) was inspected. The real dialog appearance,
cross-drive and non-NTFS destinations remain NOT RUN.
Import checks use fresh `%TEMP%\void-horizon-import-*` profiles and files, the real
worker/trusted UI and server-observed requests. The native picker response is stubbed;
manual picker appearance and real exports from each named browser remain NOT RUN.
Hostile markup cannot inject preview elements or fetch embedded resources. Preparation,
Cancel, stale/foreign tokens, duplicate/capacity/encoding/size limits, atomic failure,
backup/recovery/newer-schema refusal, private isolation, late owner completion and
uninterrupted playing audio are covered across unit/window tests. BUG-023 reproduced
failing and now passes with read-only history and writable bookmarks. The inspected
UI-only capture is `test-results\import-preview.png`. Bounded UI waits then exposed
BUG-025: an older command response could overwrite a newer cancelled state. Browser
snapshots now carry a per-window monotonic revision; the UI ignores older snapshots.
A deliberately delayed response tests this fix. BUG-024 separately corrects the
bookmark panel's persistence message when only history is read-only. All three new
bugs (BUG-023/024/025) are fixed and verified in the final full run. No manual
DPI/screen-reader or packaged claim is made by those geometry/focus checks.
Media checks use fresh `%TEMP%\void-horizon-media-*` profiles and a local fixture
that records/decodes VP8/Opus WebM, plus PCM audio. Actual frame/time advancement,
native bounds, trusted origin/exit controls, F11/maximized state, explicit Pause/Play,
tab switches, panels, Stop, minimize/restore, navigation, protected popups, private
teardown, Stay, renderer crash and repeated disposal pass without browser-induced
reloads. BUG-020/022 reproduced failing and now pass. Hidden/UI/frame fullscreen
denials prevent takeover; upstream pending promises remain BUG-021. Strip and video
captures were inspected separately; composed native fullscreen appearance, manual
dialogs, DPI/high contrast/screen readers, other codecs/DRM, OS suspend/resume, HTTPS
fixtures and packaging remain NOT RUN.
Page-tools tests use fresh `%TEMP%\void-horizon-page-tools-*` profiles and local
fixture requests, leaving only fixture files for inspection. They never touch owner
profiles/Downloads/clipboard. `test-results\page-tools-minimum.png` is a UI-only
capture inspected at the minimum content size. Native matches include a cross-origin
frame; tests exercise query input, shortcuts, refocus, wrap/case/no-result/literal
text, stale events, per-tab ownership, dormant views, independent same-origin/popup/
private zoom, navigation, bounds, media/Shield continuity and listener disposal.
BUG-018/019 reproduced failing and now pass. Manual screen readers and Windows DPI/high
contrast remain NOT RUN.
Restore checks use fresh `%TEMP%\void-horizon-restore-*` profiles and loopback servers;
they never read or write the owner's normal session file. Results are in
`test-results\restore-results.json`; UI-only captures are `restore-ready.png` and
`restore-notice.png`. Checks prove dormant restart, first-request Shield/cosmetics on
explicit opening, native audible-playback rejection and permitted muted playback,
background user-started audio continuity, scoped private isolation, teardown without
waking dormant tabs, corrupt recovery, asynchronous failed-save notices and Stay.
The production instance suite also verifies normal restart and recovery after forced
termination against its isolated `--user-data-dir` and server-observed requests.
Those restore tests use a WAV fixture in audio/video elements. The separate Phase 3b
suite verifies real VP8/Opus decoding and fullscreen; DRM and suspend/resume remain NOT RUN.
Bookmark/history checks prove the following in real windows:
- Only committed top-level visits are recorded: not the iframe, `about:blank` or a real
  connection failure.
- A playing page keeps playing, unreloaded, while it is bookmarked.
- A hostile title stays text in the panel (no element injected, no script run).
- Entries opened from History are still Shield-protected (server-observed).
- Remove and a confirmed Clear delete from disk.
- Bookmarks survive a restart; a damaged file is explained.
- Private windows leave both files byte-for-byte unchanged. List updates: 24 unit tests cover the
approved-source policy, every refusal path (size, title, version, encoding, truncation,
downgrade, 404/5xx with bounded retries, cross-host/HTTP/looping redirects, timeout,
failed compatibility check), all-or-nothing writes, rollback, damaged-cache fallback and
byte-identical worker parsing. One live check of the production policy and transport
against the real `https://easylist.to` (isolated temporary folder, no window) downloaded,
verified and applied all three newer lists in 1.1 s; a restart used them.
Preference checks use real windows and server-observed requests. Choices made in the
trusted UI are saved without reloading a playing page. After a restart, the provider,
Strict and the site exception apply before the first request. Saved Strict without its
optional list keeps working Balanced. Corrupt files recover to protected defaults with a
visible notice. Private windows never touch the file. The production entry point was also
started against an isolated `--user-data-dir` with a corrupt file: it kept the bytes aside
and wrote defaults. Unit tests cover hostile entries, caps, backup restore, newer schemas,
failed writes and a damaged file that cannot be copied aside (never replaced).
Strict checks use the production offline lists: server-observed extra
blocking, actual cookie/notification element hiding, no consent clicks, current mode
in new/private/popup tabs, scoped exceptions, same-profile UI updates and uninterrupted
audio/page state. Corrupt optional-list tests retain Balanced. BUG-013 is verified by
native window geometry and panel scrolling at the supported minimum height. Download
checks verify actual fixture transfers, filename collisions, cancellation/retry, Shield
redirect blocking, private record isolation, native NTFS origin metadata, audio continuity
and window disposal. BUG-011 requires website destruction before private storage cleanup;
BUG-012 guards late renderer events after native window destruction. The shell suite checks that a page's
blocked count equals the requests an unprotected session actually sent, and that a site
exception is scoped, needs no reload and keeps audio playing. Real-window screenshots
confirmed the new-tab surface and the panel floating over a live page in Phase 1b.
The earlier Phase 1b production app was launched
and its toolbar read back as "Horizon Shield · On · EasyList + EasyPrivacy" (UI ready
in ~0.75 s, including two-list hash checks and parsing). This timing predates Strict;
both-engine initialization measured 562.4 ms in the current isolated fixture, not a
full UI startup benchmark. The updated production launcher opens/closes normally.
Shell automation checks
IPC rejection, tab ownership, hostile titles, address drafts, Escape handling, per-tab
status messages, first-request protection with test-only rules, keyboard commands,
navigation, background audio/close and window close during last-tab close. The subsequent
BUG-004 milestone above resolves the intermittent shell close hang. Native
unsaved-page dialog appearance, desktop/taskbar icon appearance, DPI, composed native
fullscreen appearance, suspend/resume, HTTPS fixtures and packaged download security
metadata remain NOT RUN.
The desktop shortcut's target, quoted arguments and icon path are verified by readback;
the launcher test also confirms overwrite refusal, actual Windows launch and normal
close/exit. The requested shortcut was created on the owner's Desktop.

## Project documents

- [`AGENTS.md`](AGENTS.md): the shared Codex ↔ Claude Code contract (wins on conflict)
- [`CLAUDE.md`](CLAUDE.md): Claude Code working habits
- [`HANDOFF.md`](HANDOFF.md): current session state and the next task
- [`Bug Tracker.md`](Bug%20Tracker.md): defects
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): architecture, spike evidence, gaps
- [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md): benchmark method, local baseline, limits
- [`docs/RELEASE.md`](docs/RELEASE.md): unsigned Windows build, packaged evidence, notices, maintenance and rollback
- [`docs/RC-CHECKLIST.md`](docs/RC-CHECKLIST.md): release-candidate gates and the owner's manual acceptance checks
- [`docs/AUDIT-2026-10-11.md`](docs/AUDIT-2026-10-11.md): full audit results, new defects and prioritized remaining work
- [`docs/AUDIT-2026-10-15.md`](docs/AUDIT-2026-10-15.md): PDF popup/source audit, new bugs, verification blocks and acceptance work

## License

VOID HORIZON is Copyright (C) 2026 jass3n1337.

This program is free software: you can redistribute it and/or modify it under the terms of the GNU General
Public License as published by the Free Software Foundation, either version 3 of the License, or (at your
option) any later version. It is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY;
without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See
[LICENSE](LICENSE) for the full text (SPDX: `GPL-3.0-or-later`).

The bundled filter lists and npm packages are not covered by that notice. They keep their own licenses, listed
below. The license is for the code: it does not grant trademark rights in the VOID HORIZON name or icon.

Builds made from December 21, 2026 on ship the license as `resources\VOID-HORIZON-LICENSE.txt`.

## Third-party licensing notes

Ghostery adblocker packages are MPL-2.0 and are used unmodified from npm. EasyList,
EasyPrivacy and Fanboy's Annoyance List are bundled unmodified under their dual licence
(GPLv3+ or CC BY-SA 3.0+),
attributed to "The EasyList authors (https://easylist.to/)". uBlock filters (BUG-143) is
bundled unmodified under GPL-3.0, attributed to "The uBlock Origin uAssets contributors",
with the full licence text beside it (`assets\filters\ublock-filters-LICENSE.txt`; in a
build, also `resources\filter-notices\`). Only the list (data) is shipped; no uBlock Origin
code is. See `assets\filters\NOTICE.md`.
Keep Electron's Chromium runtime current and review dependency advisories before
release. Phase 2b declares Ghostery's core engine, `@ghostery/adblocker` 2.20.1
(MPL-2.0), as a direct dependency. It was already installed as a dependency of the
Electron package, at the same version and integrity. The off-thread list parser needs it.
The document viewer (2026-10-15) adds, unmodified from npm: `markdown-it` 15.0.2 (MIT),
`mammoth` 1.13.0 (BSD-2-Clause) and `dompurify` (3.5.1 since 2026-12-05, BUG-145), used under the Apache-2.0 option
of its "MPL-2.0 OR Apache-2.0" licence. Their transitive packages and licence texts are
listed in `THIRD-PARTY-NOTICES.txt` / `DEPENDENCIES.json` beside packaged builds.
The prior session's online `npm audit` reported a moderate `sprintf-js` advisory (GHSA-hp3w-g68c-fv3c) through
`argparse` 1.0.10, which only mammoth's command-line tool loads; VOID HORIZON uses the
library entry point and never loads it. npm's suggested fix is a downgrade to mammoth
0.3.29, which is not taken. The PDF audit session is configured offline; its zero-advisory
output is not a fresh audit. An explicit online check is blocked by the network environment.
Page sharing adds `qrcode-generator` 2.0.4 (MIT, no dependencies). Its npm package carries
only a header notice, so the full upstream LICENSE is kept in
`assets\licenses\qrcode-generator-LICENSE.txt` and used for the packaged notices.
No telemetry, cloud sync, remote UI assets or paid services are required or implemented.
Submitted searches, visited sites, downloads, manual list checks and explicitly enabled
automatic list checks make network requests. Automatic checks are off by default.

## Status notes

Dated release and test history, kept as written and not always in date order. "Latest" and "not yet released" mean
at the time of each note, and "below" often points to sections that are now above. The current state is in
[HANDOFF.md](HANDOFF.md).

**December 22 — Shield refuses list updates that would break the web (in the 0.1.37 candidate, not yet published):** every new set of
filter lists is asked about 70 ordinary web addresses before it is used. If three or more would be blocked, the update
is refused, the current lists stay active and the Shield panel says why. Saved lists get the same check at startup.
It cannot catch a rule that breaks a single site. Automated: units 450/450; the list set that caused BUG-160 is refused
even without that fix.

**December 22 — sites broken by a filter-list update (BUG-160, fixed in 0.1.36):** a uBlock filters
update made 0.1.35 block every address containing "de", so claude.ai and other sites stopped loading. Update to
0.1.36; on a PC still on 0.1.35, open the Shield panel and choose **Use previous lists** meanwhile. The fix leaves out the few rules the filter
engine misreads; they never worked as intended, so no blocking is lost. Automated: units 443/443.

**November 4 independent review:** the minimized-window fix and 0.1.13's experimental
YouTube mitigation match their implementations. BUG-134's diagnostic probe exit status is now
fixed: automatic runs report completed cycles and fail on incomplete runs, invalid layout,
hidden pages or capture errors. Dark pixels alone remain diagnostic. Signed-in
multi-day acceptance and installed taskbar checks are now done (owner, November 11; see below).
[Findings, verification and next work](docs/REVIEW-2026-11-04-WINDOW-YOUTUBE.md).

**December 18 — uninstaller:** VOID HORIZON can now be removed with **Settings → Apps → Installed apps → VOID
HORIZON → Uninstall** (installs made with a kit from today on; an older install gets the entry when a new kit's
`Install VOID HORIZON.cmd` repairs it) or with a kit's new **`Uninstall VOID HORIZON.cmd`**, which also works on a broken
install. It asks first, removes only what the installer and updater made, and keeps your profile unless you say yes.
Details in [INSTALL.md](INSTALL.md#removing-it-from-a-pc). The uninstaller ships in the install kit and bootstrap, not
inside the app, so it needed no new release. Automated: install suite 30/30 (8 new uninstall checks).

**December 18 — known issue (BUG-156):** on the third PC every Restart to update (and Use previous version) closed
VOID HORIZON silently, and the restart helper never started. The cause there is still unknown. To repair such a PC,
run a 0.1.33 kit's `Install VOID HORIZON.cmd`, or uninstall with the kit first and then install.

**December 18 — next release (0.1.35, branch `claude/bug-156-launch-during-restart`, not released):** opening VOID
HORIZON while it restarts for an update no longer gets in the way. The click does nothing, and the new version opens by
itself a moment later (BUG-156).

**December 18 — 0.1.34 published and installed** on all three PCs (Electron 45.8.2). Every automated gate passed. The
clipboard suite (14/14) and the radio check on COM4 (8/8) passed afterwards. On the third PC, Restart, Use previous
version and Return all worked. The USB kit on `E:` is 0.1.34. Details in
[docs/RC-0-1-34-2026-12-18.md](docs/RC-0-1-34-2026-12-18.md).

**December 18 — fixes in 0.1.34 (from branch `claude/bug-157-156-update-fixes`):**
- **BUG-156:** Restart now starts the update helper *before* the browser closes and closes only once the helper says it
  is waiting. If the helper cannot start, the browser stays open and About says so. If the helper stops as the browser
  closes, the next start says the restart did not finish. Updates *to* 0.1.34 still run the old way, so install 0.1.34
  on the third PC with the kit.
- **BUG-157:** a damaged or half-deleted `app-<version>` folder no longer blocks Check now: it is set aside and copied
  again. The uninstaller never leaves a half version folder; a file in use is reported and the folder kept whole.

Automated: update-helper 10/10, app-update 10/10, install 31/31, units 440/440, typecheck and lint clean.

**December 18 — 0.1.33 published and installed:** on the share, on this PC and on your second PC. Share, candidate and
this PC's install verified (79/79 files each, signature PASS; 0.1.32 kept for rollback). About reads "Version 0.1.33 ·
Electron 45.8.2".

**December 18 — 0.1.33 candidate gated (published the same day):** carries the BUG-154 fix below; Electron stays 45.8.2.
All required automated gates PASS in one complete run (the second attempt; the first stopped on an intermittent PDF
pop-up test timeout, logged as BUG-155): full `npm test` (units 440/440, 717 native PASS lines), audits 0, open bugs
20/20 with packaged 103/103, update E2E 6/6, YouTube regression 7/7, Strict canary 5/0/0. Publish with the command in the
[candidate ledger](docs/RC-0-1-33-2026-12-18.md).

**December 18 — cancelled stream downloads stop moving (BUG-154, in the 0.1.33 candidate):** when a radio
station sends its MP3 stream as a download (the station's setup; Brave does the same) and you Cancel it, the row's bar
in Downloads no longer slides back and forth forever. Only a download that is still running with an unknown size shows
the sliding bar; a cancelled or failed one stands still (empty), a completed one is full.

**December 18 — 0.1.32 published (06:09 local) and installed on your PCs:** share and this PC's install verified
(79/79 files, signature PASS; 0.1.31 kept for rollback); a fresh 0.1.32 USB install kit is on **`E:`** (stick check
14/14; the older VOID HORIZON kits were deleted on your request the same morning). About should read "Version 0.1.32 · Electron 45.8.2".

**December 17 — 0.1.32 candidate gated on Electron 45.8.2 (published December 18):** carries **Save link as...** and the
BUG-153 fix (both below) and **Electron 45.8.2** (released today: Chromium 156.0.8078.159, Node.js 24.24.0 unchanged; no
CVEs or breaking changes listed). All required automated gates PASS in one run: full `npm test` (units 440/440, 716
native PASS lines), audits 0, open bugs 20/20 with packaged 103/103, update E2E 6/6, YouTube regression 7/7, Strict
canary 5/0/0. Publish with the command in the [candidate ledger](docs/RC-0-1-32-2026-12-17.md).

**December 16 — 0.1.31 published (13:09 local) and installed on your PCs:** share and this PC's install verified
(79/79 files, signature PASS; 0.1.30 kept for rollback); the radio's serial stage passes on COM4 (8/8); a fresh
0.1.31 USB install kit is on **`E:`** (the 0.1.30 kit renamed aside, not deleted; stick check 13/13). About should read
"Version 0.1.31 · Electron 45.8.0".

**December 17 — Save link as (released in 0.1.32):** right-click a link on a website, then **More link
options** → **Save link as...**, as in Brave. Windows' Save As dialog always asks where to save that file, even with
**Ask where to save each file** off (the setting itself is unchanged). A PDF link saves the PDF instead of opening the
document viewer. Horizon Shield still checks the request first. Also fixed (**BUG-153**): with Ask on, a download that
Shield refused opened a Save As dialog for a file that could never arrive; it now just shows as failed in Downloads.
See **Links** under Downloads below.

**December 16 — 0.1.31 candidate gated on Electron 45.8.0:** carries YouTube ad removal on by
default, the BUG-152 dependency fix and **Electron 45.8.0** (released today: Chromium 156.0.8078.149, Node.js 24.24.0,
backported upstream Chromium/V8/PDFium/Skia fixes; no CVEs or breaking changes listed). All required automated gates PASS
in one run: full `npm test` (units 439/439, 711 native PASS lines), audits 0, open bugs 20/20 with packaged 99/99, update
E2E 6/6, YouTube regression 7/7, Strict canary 5/0/0. Publish with the command in the
[candidate ledger](docs/RC-0-1-31-2026-12-16.md).

**December 16 — dependency advisory fixed (BUG-152, in source):** the build and download tools' `semver` moves from
7.8.5 to 7.8.6 (moderate ReDoS advisory GHSA-rfgr-cjwv-66j6); `npm audit` and `npm audit --omit=dev` are 0 again. Only
the lockfile changes; nothing inside the packaged app does (its bundled modules are byte-identical).

**December 16 — YouTube ad removal is on by default (in source, not yet released):** the Shield panel setting is now
**Remove YouTube video ads**, without "(experimental)", and it is on for a new profile. Profiles from before the setting
existed read it as on too. If you saved a choice, on or off, it is kept: both PCs already have it ticked, so nothing
changes there. If YouTube ever shows its ad-blocker warning, the panel says what to do: turn it off and reload the page.
This means no ad seen in your plays and in every canary since October 31, not that every ad is blocked.
[Details](docs/YOUTUBE-ADS.md#december-16-no-longer-experimental-on-by-default-owner-decision).

**December 13 — 0.1.30 published on Electron 45.7.0 (14:57 local):** Chromium 156.0.8078.129 and Node.js
24.23.0 are unchanged; this version adds backported upstream fixes (Chromium, V8, ANGLE, Skia, WebRTC and others). App
features as 0.1.29. Required automated gates PASS: full `npm test` (710 native PASS lines, units 438/438), audits 0,
package 99/99, open bugs 20/20, update E2E 6/6, Strict canary 5/0/0 (after a test-harness fix, BUG-149). Share and
this PC's install verified (79/79), 0.1.29 kept for rollback; USB install kit rebuilt on `F:` and checked. The owner's
other PC updated too. **Known limit:** a PC with Windows **Smart App Control** on installs it but blocks it from starting,
because the app has no Windows code-signing certificate (BUG-150; see [INSTALL.md](INSTALL.md)). The installer
in the current install kit on `F:` warns about this first and installs only after a clear yes. [Candidate and evidence](docs/RC-0-1-30-2026-12-13.md).

**December 8 — install kit date (BUG-148, in source):** the kit's `README.txt` now says the day the kit was made on
this PC. Before, a kit made in the evening (after 4 PM Pacific) was dated the next day because the date was in UTC.
The 0.1.29 kit on the stick still says 2026-12-09; the next kit will be right.

**December 8 — 0.1.29 published (16:34 local):** owner reports the PCs on 45.6.2; share and this PC's install
verified (79/79), 0.1.28 kept for rollback; USB install kit rebuilt on `F:` and checked. Tab rearrangement and the YouTube Shorts window fix
(BUG-146), both below, on Electron **45.6.2** (Chromium 156.0.8078.129 and Node.js 24.23.0 unchanged; fixes Ctrl+C in
child console windows and slow script loading from the V8 code cache). Required automated gates PASS: full `npm test`
(709 native PASS lines, units 438/438), audits 0, package 99/99, open bugs 20/20 (after a one-line test-harness fix,
BUG-147: the gate still expected 32 tab-strip test stages), update E2E 6/6, Strict canary 5/0/0.
[Candidate and evidence](docs/RC-0-1-29-2026-12-08.md).

**December 7 — YouTube Shorts fit at 100 % (BUG-146, in source, not yet released):** VOID HORIZON now opens as tall
as the screen the first time and remembers its window size, position and Maximize between launches (like Brave). A
window saved partly off screen, or on a monitor that is gone, opens fully on screen. Private windows open just beside
the normal window and remember nothing. Before, every launch opened at 1280×800, which left YouTube 633 px of page;
the Shorts player needs 632 px before YouTube stops shrinking it and cuts it off. On screens shorter than about 800
px (after Windows scaling) Shorts can still be cut, because VOID HORIZON's toolbar is taller than Brave's. With the
comments panel open, YouTube moves the player left of centre in every browser. Owner-confirmed on a source preview;
full `npm test` (709 native PASS lines, units 438/438) and the package gate (99/99) PASS.

**December 7 — rearrange tabs (in source, not yet released):** drag a tab sideways along the tab strip to move it,
or press **Ctrl+Shift+PageUp / Ctrl+Shift+PageDown** to move the current tab one place left / right (the same keys as
Brave). Escape while dragging puts the tab back. Dragging never selects a tab, so a saved tab stays unloaded, and a
playing tab keeps playing. The new order is what Ctrl+1…9 and Ctrl+Tab follow and what returns after a restart.
Not yet: dragging a tab into another window or out into a new one, and dragging with touch (a finger scrolls the
strip). Owner-confirmed on a source preview; full `npm test` (708 native PASS lines, units 432/432) and the package
gate (99/99) PASS.

**December 2 — latest daily app published: 0.1.27 on Electron 45.6.0:** Chromium 156.0.8078.114, Node.js 24.23.0;
build tooling past new audit advisories (BUG-144); app features as 0.1.26. Every required automated gate PASS on the
first run (full `npm test` 704 native PASS lines and units 427/427, package 97/97, open bugs 20/20, update E2E 6/6,
Strict canary 5/0/0, audits 0). Share and this PC's install verified (79/79); owner reports the PCs on 45.6.0; 0.1.26
is kept for rollback. USB install kit on `D:` rebuilt for 0.1.27 and checked.
[Candidate and evidence](docs/RC-0-1-27-2026-12-02.md). `npm run lint` no longer lints Claude Code's `.claude`
folder (worktree copies); project source, tests, scripts and tools are linted as before.

**December 5 — 0.1.28 published (09:42 local):** owner reports all PCs on 45.6.1; share and this PC's install
verified (79/79), 0.1.27 kept for rollback; USB install kit rebuilt on the stick (`F:` this time) and checked.
Print selection (below), Electron **45.6.1** (Chromium
156.0.8078.129 with backported upstream security fixes) and DOMPurify 3.5.1 (BUG-145). Required automated gates PASS:
full `npm test` (706 native PASS lines, units 431/431), audits 0, package 99/99, open bugs 20/20 (after one rerun: the
first run's test helper could not fill the Windows Save dialog), update E2E 6/6, Strict canary 5/0/0.
[Candidate and evidence](docs/RC-0-1-28-2026-12-05.md).

**December 5 — Print selection (in source, not yet released):** highlight text on a website, right-click it and
choose **Print selection** to print just that text through the Windows print dialog. It prints plain text: bold,
images and links are not kept. See **Print selection** under Downloads below. Owner-confirmed on a source preview;
full `npm test` (706 native PASS lines, units 431/431) and the package gate (99/99) PASS.

**November 29 — 0.1.26 published (17:25 local):** address bar **Paste and go** and Downloads **Open**;
Electron 45.5.0, dependencies and bundled lists unchanged. Every required automated gate PASS on the first run (full
`npm test` 704 native PASS lines and units 427/427, package 97/97, open bugs 20/20, update E2E 6/6, Strict canary
5/0/0, audits 0). [Candidate and evidence](docs/RC-0-1-26-2026-11-29.md).

**November 29 — Open a download (in source, not yet released):** a finished download in the Downloads panel
(Ctrl+J) now has **Open** next to **Show in folder**. It opens the file with its usual Windows app. Programs, installers,
scripts, shortcuts and disk images ask first, and Cancel is the default. See **Downloads** below.

**November 29 — Paste and go (in source, not yet released):** right-click the address bar (or press Shift+F10 in it)
and choose **Paste and go** to open a copied link, or search for copied text, in one step. See **Address bar** under
Downloads below.

**November 28 — text-based hiding rules now apply (BUG-142, in source, not yet released):** EasyList and Fanboy
ship ~690 rules that hide page parts by their text (e.g. a card containing "Sponsored"), written as `#?#…:has-text(…)`.
The engine silently dropped all of them. Horizon Shield now applies them, hide-only, with Ghostery's own matcher. Engine
question answered in [ARCHITECTURE](docs/ARCHITECTURE.md): we stay on Ghostery. Brave's `adblock-rs` needs a Rust
build toolchain, AdGuard's TSUrlFilter is GPL-3.0, and uBlock Origin Lite's `declarativeNetRequest` isn't available in
Electron. Units 393/393, native `test:procedural` 7/7 (new).

**November 27 — pop-up ad rules now apply (BUG-141, in source, not yet released):** EasyList ships ~2,978
pop-up rules (`$popup`, including its adult pop-up ad-server sections), but the filter engine dropped every one of them,
so a click anywhere on a page could open an ad tab. Horizon Shield now applies them to clicked pop-ups, `target=_blank`
links, blank pop-ups a script sends elsewhere, and redirect hops inside a fresh pop-up. Normal pop-ups (sign-in windows,
real links) still open. Units 381/381, native `test:popups` 11/11 (new), spike 87/0/0. Reaches installed copies with
the next release. Pre-roll video ads and fake download buttons are separate, not yet addressed (see "Horizon Shield").

**November 28 — latest daily app published: 0.1.25:** filter scripts and the bundled uBlock filters list
(BUG-143), the lists' procedural hiding rules (BUG-142) and pop-up rules (BUG-141); Electron 45.5.0 unchanged. Every
required automated gate PASS (full `npm test` 696 native PASS lines and units 420/420, package 95/95, open bugs 20/20,
update E2E 6/6, Strict canary 5/0/0, audits 0). Owner-confirmed on a preview: adult-site ads no longer slip in, YouTube
works. Share and this PC's install verified (79/79); the owner reports both PCs on 0.1.25; 0.1.24 is kept for
rollback. Merged to `main`. A fresh 0.1.25 USB install kit is on the stick (`D:`), checked read-only.
[Candidate and evidence](docs/RC-0-1-25-2026-11-28.md).

**November 24, later — latest daily app published: 0.1.24:** Electron 45.5.0 (Chromium 156.0.8078.109,
renderer crash fixes including Web Audio); app source unchanged. Every required automated gate PASS on the first run
(full `npm test` 668 native PASS lines, package 95/95, open bugs 20/20, update E2E 6/6, Strict canary 5/0/0, audits 0).
Share and this PC's install verified (78/78); the owner reports every PC on 45.5.0; 0.1.23 is kept for rollback. A
fresh 0.1.24 USB install kit is on the stick (`F:`), checked read-only. [Candidate and evidence](docs/RC-0-1-24-2026-11-24.md).

**November 24 — published: 0.1.23:** the Web Serial port chooser (BUG-139; owner flashed a
radio through UV Studio with it) plus the version bump; Electron 45.4.1 unchanged. Every required automated gate PASS on
the first run (full `npm test` 668 native PASS lines, package 95/95, open bugs 20/20, update E2E 6/6, Strict canary
5/0/0, audits 0). Share and this PC's install verified (78/78); 0.1.22 is kept for rollback.
[Candidate and evidence](docs/RC-0-1-23-2026-11-24.md).

**November 23 — latest daily app published: 0.1.22:** the refreshed bundled filter lists below; Electron 45.4.1
unchanged. Every required automated gate PASS on the first run (full `npm test` 661 native PASS lines, package 95/95,
open bugs 20/20, update E2E 6/6, Strict canary 5/0/0, audits 0). Share and this PC's install verified; other PC not
yet reported; 0.1.21 is kept for rollback. A fresh 0.1.22 USB install kit is on the stick (`F:` that day) and installed
cleanly in Windows Sandbox. [Candidate and evidence](docs/RC-0-1-22-2026-11-23.md).

**November 23 — bundled filter lists refreshed (in source, not yet released):** EasyList, EasyPrivacy and
Fanboy's Annoyance List are now version `202611232117` (were `202610101521`/`202610101929`), fetched with
`tools\update_baseline.py`, unmodified. Fresh installs get them with the next release and USB kit. Installed copies
that check lists (daily or **Check for list updates**) already use their own newer downloads. Units 367 (366 PASS, 1
NOT RUN: see HANDOFF), native strict/https/lists/youtube/youtube-variants PASS, youtube-regression 7/7, live YouTube
canary on the bundled lists Balanced 5/0/0 and Strict 5/0/0.

**November 23 — clean-Windows install test PASS:** the 0.1.21 USB kit installed and ran in Windows Sandbox (a
Windows with no VOID HORIZON, Node, profile or share access). Shield blocked the fixture ads before they reached the
server in normal and private windows, About reported the unreachable share honestly, close/relaunch/restore worked,
and no crash or error was logged. No defect found. [Evidence](docs/VERIFY-SANDBOX-2026-11-23.md).

**November 19 — latest daily app published: 0.1.21:** Electron 45.4.1 (upstream security backports for
ANGLE, Chromium, Dawn, FFmpeg, PDFium and V8; same Chromium 156 and Node 24); no app change. All required automated gates
PASS on the first run, including the YouTube canary (5 PASS). Full and production `npm audit` are both 0 again. Share and
this PC's install verified; the other PC updated (owner-reported); 0.1.20 is kept for rollback. A fresh 0.1.21 USB
install kit is on `E:`.
[Candidate and evidence](docs/RC-0-1-21-2026-11-19.md).

**November 17 — published: 0.1.20:** Electron 45.3.4 (one upstream fix: right-clicked page elements
no longer leak after removal); no app change. All required automated gates PASS on the first run, including the YouTube
canary (5 PASS). A new advisory in `picomatch`, used only by the lint tool, makes the full `npm audit` report 9 high
findings; the shipped app's audit is 0 (owner chose to note it and continue). Share and this PC's install verified; the
other PC updated (owner-reported); 0.1.19 is kept for rollback. A fresh 0.1.20 USB install kit is on `E:`.
[Candidate and evidence](docs/RC-0-1-20-2026-11-17.md).

**November 16 (evening) — published: 0.1.19:** a bigger **VOID HORIZON** label with a soft emerald
glow (see [Appearance](#appearance)); Electron 45.3.3 and everything else unchanged, so rolling back to 0.1.18 is safe.
All required automated gates PASS on the first run, including the YouTube canary (5 PASS). Share and this PC's install
verified; 0.1.18 is kept for rollback. A fresh 0.1.19 USB install kit is on `E:`.
[Candidate and evidence](docs/RC-0-1-19-2026-11-16.md).

**November 16 — published earlier that day: 0.1.18.** Appearance (below), the right-click link menu and Electron
45.3.3 (Node.js 24.22.3; a DevTools-extension timing fix). All required automated gates PASS, including the YouTube canary
(5 PASS); one package-gate count was stale and fixed (BUG-138, test only). Share and this PC's install verified; 0.1.17
is kept for rollback. A fresh 0.1.18 USB install kit is on `E:`. Saved preferences become schema 8, so after you
change Appearance choices, **Use previous version** (0.1.17) runs on default preferences until you return.
[Candidate and evidence](docs/RC-0-1-18-2026-11-16.md).

**November 14 — Appearance (released in 0.1.18):** **About VOID HORIZON → Appearance** has a **Theme**
choice (**Dark**, the default; **Light**; **Match Windows**) and **Force dark mode on light websites** (off by default).
Both apply live in every window without reloading pages, and playing audio/video continues. With the default Dark
theme, websites are told you prefer dark, so sites with their own dark design (YouTube's "device theme", for example)
use it. Before, they followed Windows' app mode, which is Light on this PC. See [Appearance](#appearance).

**November 11 — YouTube ad removal accepted (BUG-128 closed):** with **Remove YouTube video ads (experimental)**
ticked and signed in on both PCs, the owner has seen no video ads and no ad-blocker warning since 0.1.13 (November 4),
including first use in the morning, playlists, the mini player and taskbar minimize/restore. Expect a few seconds of
spinner and YouTube's "Experiencing interruptions?" popup when a video starts. The setting stays off by default.
This means no ad seen in the owner's plays, not that every ad is blocked.
[Entry](Bug%20Tracker.md#bug-128--youtube-refuses-playback-with-easylist-enabled).

**November 14 — right-click a link (released in 0.1.18).** Right-clicking a link on a website now
offers **Open link in new tab** (opens behind the current page, which keeps keyboard focus) and a **More link options**
submenu with **Open link in private window** and **Copy link address**. See **Links** under Downloads below.

**November 13 — daily app published: 0.1.17.** Electron runtime 45.3.2 only (Chromium 156.0.8078.100;
upstream fix for cookies set just before quitting not being saved; eMudhra's revoked certificate intermediates no longer
trusted). All required automated gates PASS on the first run, including the YouTube canary (5 PASS). Share and this PC's
install verified; 0.1.16 is kept for rollback. A fresh 0.1.17 USB install kit is on `E:`.
[Candidate and evidence](docs/RC-0-1-17-2026-11-13.md).

**November 10 (evening) — 0.1.16 published (now the rollback version).** Electron runtime 45.3.0 only (Chromium
156.0.8078.96; upstream fixes for webRequest redirect-loop crashes and hidden-window display on Windows). All required
automated gates PASS on the first run, including the YouTube canary (5 PASS). Share and this PC's install verified; the
other PC updated (owner-reported). 0.1.15 is kept for rollback.
[Candidate and evidence](docs/RC-0-1-16-2026-11-10.md).

**November 10 — 0.1.15 published (now the rollback version).** Electron runtime 45.2.3 (upstream Chromium/V8/PDFium
and other backports) and Electron's atom mark beside the runtime version in About. All required automated gates PASS on the
first run, including the YouTube canary (5 PASS). Share and this PC's install verified; the other PC updated
(owner-reported). 0.1.14 is kept for rollback.
[Candidate and evidence](docs/RC-0-1-15-2026-11-10.md).

**November 7 — latest daily app published: 0.1.14.** It carries the Google sign-in fix (BUG-129) and the router
**Open over HTTP** offer (BUG-136). All required automated gates PASS (one `npm test` rerun after the new intermittent
BUG-137), and the YouTube canary got 5 PASS. Share and this PC's install verified; the other PC updated (owner-reported).
**Google sign-in works on the other PC now** (owner PASS: fresh sign-in, YouTube videos there). Pending: the router
check on this package (M14).
[Candidate and evidence](docs/RC-0-1-14-2026-11-07.md).

**November 7 — Google sign-in fixed (BUG-129, released in 0.1.14, owner-verified):** on a PC Google doesn't know yet,
Google's sign-in refused VOID HORIZON with "This browser or app may not be secure". Google turns away
browsers that claim to be Chrome but aren't, and since BUG-120 every site saw a Chrome-shaped user agent.
Now only Google's two sign-in addresses (`accounts.google.com`, `accounts.youtube.com`) see VOID HORIZON's
own Electron user agent. Every other site still sees the plain one. On 0.1.14 the other PC signed in fresh.
Details: `Bug Tracker.md` BUG-129.

**Installing on another PC:** step-by-step guide in [INSTALL.md](INSTALL.md): make an install
kit on the main PC, connect the other PC to `\\DESKTOP-HOME\VoidHorizonUpdates`, install, then
receive updates whenever the main PC publishes. A verified 0.1.22 kit is on the owner's USB stick
(`F:\VOID HORIZON Install Kit`, built November 23; the 0.1.21 and 0.1.20 kits are renamed aside next to it). The drive
letter depends on what else is plugged in (it has been `E:` and `F:`). The kit passed a clean-Windows install test in
Windows Sandbox the day it was built ([ledger](docs/RC-0-1-22-2026-11-23.md), [method](docs/VERIFY-SANDBOX-2026-11-23.md)). BUG-135 fixed `npm run release:kit` for kit folders
on a drive root and for arguments with spaces.

**November 4 — latest daily app published:** **0.1.13**: **Remove YouTube video ads (experimental)** now removes `adSlots`
only, after that avoided YouTube's refusal in owner test-mode runs. It stays off by default, and it is a mitigation, not a closed
cause. Full gates PASS on the first run; share and installed hashes verified. The owner's first report on it is no ads and a spinner
of about 4 seconds at the start. Real clipboard and full manual acceptance NOT RUN.
[Candidate and evidence](docs/RC-0-1-13-2026-11-04.md).

**November 4 — previous daily app:** **0.1.12** moves the runtime to **Electron 45.2.2** (Chromium
156.0.8078.80) with no other product change. Full gates PASS; one first-run test-helper failure (BUG-113) passed on an
unchanged rerun. Share and installed hashes verified, and the owner confirms rollback and return work. Real clipboard and
full manual acceptance NOT RUN. Known: with **YouTube's refusal showing**, its mini player has no X (BUG-133).
[Candidate and evidence](docs/RC-0-1-12-2026-11-04.md).

**November 4 — previous daily app:** **0.1.11** fixes the window staying blank after being minimized
(BUG-132). `rc-0-1-11-2026-11-04`: audits 0, typecheck/lint/build PASS, full source (345 units + 616 native PASS
lines), focused YouTube 7/7 stages, repeated/package 20/20 groups and 91/91, update/rollback E2E 6/6, signed-out
live canary 5 PASS. Owner signed/published it; signature and all 78 files match the tested candidate through
local/UNC paths, and this PC's installed EXE/ASAR match. Real clipboard and full manual acceptance NOT RUN.
[Candidate and delivery state](docs/RC-0-1-11-2026-11-04.md).

**November 1 — latest daily app published:** **0.1.10** candidate
`rc-0-1-10-2026-11-01` is gated: typecheck/lint/build and audits 0, full source
(339 units + 614 native PASS lines), focused YouTube 7/7 stages, repeated/package
20/20 groups and 91/91, update/rollback E2E 6/6, signed-out live canary 5 PASS.
Artifacts/freshness/bootstrap reverified unchanged after gates. Real clipboard
and full manual behavior acceptance NOT RUN. Owner signed/published **0.1.10**;
signature, inventory and all 78 files match the tested candidate through local/UNC
share paths. Follow-up verifies this PC installed **0.1.10** (EXE/ASAR match).
The second PC's share-read `UNKNOWN` cleared after Windows authentication;
the owner confirms its **0.1.8 → 0.1.10 update completed**. Remote file hashes and
credential persistence across reboot were not independently checked.
[Second-PC checks](docs/UPDATES.md#when-the-second-pc-asks-for-network-credentials).
This supersedes older status lines below.
Production YouTube behavior and the default-off
experimental choice remain unchanged; source diagnostic flags are ignored in packages.
[Current candidate and delivery state](docs/RC-0-1-10-2026-11-01.md).

**November 1 — YouTube parity investigation (YT-1):** a pinned Brave/uBlock source
audit, synthetic tests of our current player-hook boundaries, and aggregate player
endpoint counts in the test-only canary. Playback behavior and the experimental
default-off choice are unchanged. This does not establish signed-in Brave parity;
the owner comparison now shows an ad with removal Off and refusal with it On
(EasyList reported on; Strict and third-party cookie blocking visibly on).
BUG-128 is Investigating; reliable signed-in removal remains unresolved.
Checks PASS: 331 units, 14 native player
checks, and five signed-out canary plays with no ad/refusal observed. Commands,
evidence and the next slices:
[YouTube compatibility plan](docs/PLAN-YOUTUBE-PARITY.md).

**0.1.9 candidate gated (October 31):** includes download-history fixes
BUG-125/126/127 and the independent, default-off YouTube video-ad setting (BUG-128).
The October 31 owner source comparison passed; November 1 refusal recurred with
the experimental choice On. Automated release gates PASS for their recorded scope;
published version remains 0.1.8. BUG-130 updates build/lint transitives through exact
overrides (`glob` 14.0.3, `minimatch` 11.0.3): clean install 190 packages, audit 0,
typecheck/lint/build and units 323/323 PASS. Direct dependencies and Electron 45.0.0
are unchanged. Full source gate PASS (323 units + 607 native PASS lines, including
one repeated fresh-process child check), repeat groups 20/20, package 91/91, E2E
6/6, live Strict canary 5 PASS (experimental removal on, signed out; no ad/refusal
observed in five plays). All artifact hashes unchanged after gates. Real clipboard
NOT RUN. Ready for owner signing/publication; installed 0.1.9 acceptance pending.
[Candidate ledger and signing command](docs/RC-0-1-9-2026-10-31.md).

**Published version: 0.1.7** (October 28). Includes the BUG-122 document-history
fix. Clean install/audit 0, typecheck/lint/build, source **912/912**, repeated
native/package **20/20 groups**, package **91/91**, E2E **6/6**, live canary **5 PASS**.
Signed update share verified through local/UNC paths: all 78 files match the
tested package. Installed 0.1.7 EXE/ASAR also match (read-only observation).
Real clipboard and hands-on installed acceptance NOT RUN.
[0.1.7 release ledger and artifact hashes](docs/RC-0-1-7-2026-10-28.md).
The owner confirmed saved DOCX/PDF copies appear as Completed rows in installed 0.1.7.

**Published version: 0.1.8** (October 28, evening; supersedes the 0.1.7 line
above). `rc2-0-1-8-2026-10-28` carries BUG-123 (site-first history suggestions)
and BUG-124 (folder name feedback). Source **914/914**, groups **20/20**, package
**91/91**, E2E **6/6**, canary **5 PASS**. Signed share verified via local/UNC paths
(78 files match); installed EXE/ASAR match. Owner confirmed both fixes and
download-history persistence after restart.
[0.1.8 ledger](docs/RC-0-1-8-2026-10-28.md).

**October 28 — document-save history fix (BUG-122, source):** saving a document
from the viewer now adds one Completed entry to Downloads, with its actual saved
name, path and byte count. This covers PDF (including the built-in Save button),
DOC/DOCX and the other previewed formats. Save As, confirmed replacement and Open
in app use the same records. Copies still come from cached bytes; saving never
repeats a one-time request or POST. Normal records persist; private records stay
in their window. Cancelled/failed saves add no Completed entry. Previewing alone
is not a saved download. The fix is included in the new 0.1.7 package; delivery
and owner-installed acceptance are tracked in its release ledger.
Verification: units 308/308; focused viewer/save-history/PDF/download/private
checks PASS; Windows preview **91/91 PASS**. [BUG-122 ledger](docs/VERIFY-BUG-122-2026-10-28.md).

**Historical October 28 — 0.1.6 candidate gated:** `rc-0-1-6-2026-10-28` carries all four
features below. Clean install/audit 0, typecheck/lint/build, source **905/905**,
repeated native/package **20/20 groups**, package **84/84** (six new ASAR checks),
E2E **6/6** and live canary **5 PASS**. Real clipboard NOT RUN. Installed and shared
0.1.5 are unchanged. Nothing signed/published/installed by the agent.
[0.1.6 ledger and owner signing command](docs/RC-0-1-6-2026-10-28.md).

**October 28 — Reopen closed tab (source feature).** Press **Ctrl+Shift+T** or click
**VOID HORIZON → Reopen closed tab**. The last 25 explicitly closed web tabs in a
normal window can be reopened at their address during that run. Private tabs,
new tabs and local/generated documents are excluded. A cancelled close is not
remembered. Forms and navigation stacks are not restored; media needs activation.
`npm run test:reopen` exercises native close/reopen with isolated profiles.
The last read-only owner-install check targets **0.1.7** with matching EXE/ASAR.
The 0.1.7 release adds the document-save history fix to the four features.

**History suggestions (source feature).** The address bar now completes saved
history URL prefixes locally, after checking bookmarks. While you type a hostname
it suggests only the site of the most recent matching visit (`you` → `youtube.com`),
never a deeper page or an earlier search; a hostname typed exactly as visited is
left as typed. Once you type a `/` and a path character, the most recent matching
full address is offered (`youtube.com/w` → the last watched page). Fixed in source
by **BUG-123**; the installed 0.1.7 still has the old behavior until 0.1.8.
It sends no typed text to a server. Removing/clearing history removes its suggestions
immediately; visits older than 90 days are excluded. Private windows suggest neither
bookmarks nor history. The existing selected-suffix editing controls still apply.

**Bookmark folders + export (source feature).** In Bookmarks, create or rename
named folders and use each bookmark's folder selector to move it. The folder filter
shows All bookmarks, Unfiled or one folder. Deleting a folder keeps its bookmarks in
Unfiled. Up to 200 folders, each with an 80-character name; one folder level.
A refused name (duplicate in any letter case, blank, or the 200-folder limit) is
explained under the folder buttons and kept in the field to correct (BUG-124).
**Export bookmark HTML…** saves a standard UTF-8 Netscape HTML file, with folder
structure, through Windows Save As. Titles, names and links are escaped. Cancel
writes nothing. Imports still flatten incoming folders into Unfiled.
Folder edits migrate `bookmarks.json` to schema 2, keeping the previous file as
`bookmarks.backup.json`; merely opening the browser leaves schema 1 unchanged.
Older versions cannot display schema 2 and leave it untouched. `npm run
test:bookmark-folders` checks controls, persistence, export and private isolation.

**Download pause/resume + history (source feature).** Downloads (Ctrl+J) offers
**Pause** and **Resume** for live transfers when Chromium supports the action.
Progress uses actual received bytes. A server without resumable range support may
restart from zero on Resume ([Electron API](https://www.electronjs.org/docs/latest/api/download-item)).
Downloads already in progress keep their destination and Ask choice.

The normal profile saves the last 100 download records, up to 90 days, in
`downloads.json` (schema 1, atomic writes, no history backup). It stores sanitized
names, start times, byte counts, redacted source/initiator and completed-file paths;
it stores no full retry URLs, query strings, credentials or resume capabilities.
After restart, unfinished transfers appear as Interrupted and must be requested
again from the page. Completed records offer **Open** and **Show in folder**; nothing opens or
downloads automatically. **Clear finished records (keeps files)** removes finished
metadata without deleting files or stopping active/paused transfers. Records whose
bytes await Save again remain until handled. Private download records never persist;
saved files remain. Read/write failures are shown in the panel, and newer schemas
are left untouched. Corrupt copies are kept aside until Clear finished records.
`npm run test:download-resume` includes a fresh-process restart check.

Fixed in source for 0.1.9 (installed 0.1.8 still behaves the old way):
- `downloads.json` is written when a record changes (a transfer starts, finishes,
  is cancelled or cleared), not on every progress tick. A running transfer's live
  byte count is not saved; if the browser stops unexpectedly, that row comes back
  as Interrupted with 0 bytes (BUG-125).
- If a completed file was moved, renamed or deleted, **Show in folder** says so and
  is no longer offered, also after restart. If its drive or network share is
  offline, the row says it is unavailable and keeps the location (BUG-126).
- Files saved on a network share (`\\server\share\…`, when the Windows Downloads
  folder itself lives there) keep their path after restart, like drive-letter
  paths. Custom download folders and Save As still accept drive letters only
  (BUG-127).

Behavior, storage limits, implementation commits and verification:
[Four-feature ledger](docs/FEATURES-2026-10-28.md).
Final source verification: **905/905 PASS**, exit 0 (308 units + 597 native;
real clipboard NOT RUN), plus typecheck/lint/build PASS. All four features are local
source commits; packaged/installed acceptance remains for the next release.

**October 28 — test and release-tooling fixes (no app change).** The bootstrap builder now
accepts a forward-slash `--out` (BUG-118). An intermittent right-click-menu test failure is
handled (BUG-121), and the lock-fixture stall (BUG-113) now records where it stops. Source gate
**880/880** (real clipboard NOT RUN). The 0.1.5 candidate below is unchanged.

**October 28 — standard Chromium user agent (BUG-120, owner-verified); 0.1.5 candidate gated.**
Websites now see the same kind of user agent Chrome and Brave send, for example
`Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36`.
Electron's default added `VOIDHORIZON/<version>` and `Electron/45.0.0`. This applies to every
tab, private window and worker (`src/main/user-agent.ts`, set in `hardening.ts`). It fixes a
bank signup confirmation that stalled even with Shield off. With it, the owner's retry
advanced. It is a compatibility change, not fingerprint protection. Source gate **879/879**
(real clipboard NOT RUN; BUG-121 intermittent text-editing timeout, passed on rerun), and the
YouTube canary was 5 PASS. It ships in **0.1.5 candidate `rc-0-1-5-2026-10-28`**: clean
install, audit 0, source **879/879**, native/package **20/20 groups**, packaged **78/78**, E2E
**6/6**, canary 5 PASS. See the [0.1.5 ledger](docs/RC-0-1-5-2026-10-28.md). The installed
0.1.5 already contains it (owner installation verified October 28). See
[BANK-COMPATIBILITY.md](docs/BANK-COMPATIBILITY.md).

**October 28 — Download image / Copy image; 0.1.4 candidate gated.**
Right-clicking a website image (tested with JPEG, PNG and GIF; other formats take the same
path) now offers **Download
image** and **Copy image** above Copy / Select all. Download image is an ordinary download from
that tab: Shield, the download folder, Ask where to save and the Downloads panel apply, and
the name gets the right extension (an extensionless JPEG URL saves as `photo.jpg`). It ships in
**0.1.4 candidate `rc-0-1-4-2026-10-28`**: clean install, audit 0, source **875/875**,
native/package **20/20 groups**, packaged **78/78**, E2E **6/6**, YouTube canary 5 PASS. See
the [0.1.4 ledger](docs/RC-0-1-4-2026-10-28.md). The installed 0.1.3 gets it after you sign
and publish the candidate.

**October 27 — 0.1.3 candidate gated: `rc-0-1-3-2026-10-27`** (supersedes 0.1.2 for
signing). It adds BUG-116: right after an update or rollback, About shows the helper's
result and the version actually kept, without a relaunch. Clean install, audit 0, source
**870/870**, native/package **20/20 groups** (unchanged rerun after a BUG-113 fixture
stall), packaged **75/75**, E2E **6/6**, YouTube canary 5 PASS. Updating 0.1.2 → 0.1.3 keeps
0.1.2, which has Return, so BUG-114 can be checked on the device (reopen 0.1.2 once after
switching back). See the [0.1.3 ledger](docs/RC-0-1-3-2026-10-27.md). **Owner installed it
the same day** (0.1.2 → 0.1.3, hashes match). About showed the update line and the kept
0.1.2 at once (BUG-116 verified). Rollback to 0.1.2 worked. After reopening 0.1.2, **Return
to 0.1.3** brought it back to 0.1.3 (BUG-114 verified).

**October 27 — 0.1.2 candidate gated: `rc-0-1-2-2026-10-27`** (supersedes 0.1.1 for
signing). It adds BUG-114 **Return to <version>** after Use previous version. Clean install,
audit 0, source **868/868**, native/package **20/20 groups** (unchanged rerun after a
BUG-113 fixture stall), packaged **75/75**, E2E **6/6**, YouTube canary 5 PASS. Return
appears only in a version that has it, so it can first be tried on a device after 0.1.3
(roll back to 0.1.2). Do not test Use previous version on 0.1.2 with 0.1.0 as the previous
version. See the [0.1.2 ledger](docs/RC-0-1-2-2026-10-27.md). **Owner installed it the same
day** (0.1.0 → 0.1.2, hashes match). New BUG-116: right after an update, About can name a
previous version the helper has just removed; it is correct after the next launch.

**October 27 — 0.1.1 candidate rebuilt and gated: `rc2-0-1-1-2026-10-27`.** It replaces
the October 26 candidate for signing because BUG-112 changed application code (a window
closed during startup now quits normally). Clean install, typecheck/lint, audit (0),
source **867/867**, native/package **20/20 groups**, packaged **75/75**, update/rollback
E2E **6/6** and the YouTube canary (5 PASS) all pass. OS clipboard on the candidate, signed
publication and owner device checks remain NOT RUN. A first remaining-bug run hit the
file-lock fixture timeout again (BUG-113, test fixture). See the [candidate ledger](docs/RC-0-1-1-2026-10-27.md).

**October 26 — Electron 45 candidate gated.** Electron **45.0.0** is stable
(released October 20; announcement October 21). The owner authorized proceeding,
replacing the prior point-release wait. App **0.1.1** is built at
`release\electron45-final-2026-10-26\VOID HORIZON-win32-x64`, with a verified
installer bootstrap beside it. Clean install, typecheck/lint/build, source
**853/853**, native/package **20/20 groups**, packaged **75/75**, update/rollback
E2E **6/6** and zero-advisory audit PASS. OS clipboard and final-candidate owner
manual checks remain NOT RUN. **BUG-110** restores the trusted certificate-error
message from native failure events, preserving TLS refusal; **BUG-111** fixes a
Share test's asynchronous UI assertion. Both are Verified/Closed. The first
native attempt had an unexplained file-lock fixture startup timeout; unchanged
controls and a complete repeat pass, with the failed report retained.
**Not published or installed:** existing 0.1.0 remains the 44.9.3 build. Next:
owner signs/publishes this exact 0.1.1, verifies actual-device update/restart/
rollback and installed completion (BUG-108), then completes manual acceptance.
BUG-021 remains an accepted upstream limitation on 45.0.0.
[Candidate hashes, commands, failures and final evidence](docs/ELECTRON45-2026-10-26.md).

**October 26 — BUG-065 closed by owner acceptance.** The single 2026-10-13 test
failure (a tab destroyed during the beforeunload suite) has no proven cause. Its trace
matches a tab or window close from outside the test, and no product code closes a
tab unprompted. It never recurred in 80 dedicated runs. The lifecycle gate and
close-source tracing remain. No app change. Remaining open: BUG-021 (accepted
limitation) and BUG-108 (delivery in the next signed release).

**October 26 — second-PC update check: owner PASS.** After the Windows network
credential flow, the owner opened the home share in Explorer, then About → Check
now reported **0.1.0 is up to date (the share offers 0.1.0)** at 4:10:35 PM.
The screenshot shows Electron 44.9.3 and automatic checks On. U5's second-device
share/current-version check is complete; a real higher-version update/restart/
rollback remains pending. No new release or app change was needed.

**October 26 — open-bug/release refresh:** full source **852/852 PASS**, exit 0
(real OS clipboard skipped); typecheck/lint/build and the live dependency audit
(zero advisories) PASS. No product fix or bug closure is claimed: BUG-065 remains
Investigating, BUG-021 remains upstream Blocked with its accepted personal-use
disposition, and BUG-108 awaits delivery in a higher signed version. Read-only
checks confirm installed 0.1.0 still lacks completion while the preview contains it.
That earlier check retained the point-release wait; the later owner-authorized
45.0.0 migration above supersedes it.
**Next release work:** follow the
[release order and current evidence](docs/VERIFY-OPEN-BUGS-2026-10-26.md): runtime
migration and fresh gates, real update/restart/rollback and
candidate-specific manual sign-off. No new package, publication or installation.

**October 25 — remaining-bug investigation:** BUG-065's fixture now captures
the source of close calls and retains caught-failure traces. Three deliberate-close
controls PASS, as does the normal Stay/Leave suite; the historical cause remains
unresolved. BUG-021 still reproduces, with fullscreen denied and its promise pending;
the owner accepted that documented limitation for personal use. BUG-108 remains
pending the next signed release: the owner reaffirmed waiting for Electron 45's
first point release (registry still lists only 45.0.0). No runtime/release change.
Full source regression **852/852 PASS**, exit 0, with real OS clipboard access
skipped; typecheck/lint/build PASS. Packaging and update E2E were not rerun for
this fixture-only change.
[Commands, evidence and precise scope](docs/VERIFY-OPEN-BUGS-2026-10-25.md).

**October 25 — bookmark address completion:** type a saved address prefix such as
`you` to fill `youtube.com` inline. The added text is selected: **Enter/Go** opens
the saved URL, **Right Arrow / End / Tab** accepts it, and typing replaces it.
**Backspace/Delete** removes the selected suffix; **Escape** dismisses it, then a
second Escape cancels the edit. This uses saved bookmark URLs locally in normal
windows. Typing makes no network requests; private windows keep their bookmark
separation. Bare prefixes may omit the scheme and an initial `www.`, and completion
retains the saved port/path/query on submission. HTTPS and shorter saved URLs are
preferred when several match. Paste, undo and IME composition do not trigger a
prediction. Run `npm run test:autocomplete` after a build for isolated native checks.
Local Windows preview: `release\autocomplete-2026-10-25\VOID HORIZON-win32-x64`.
Package verification **75/75 PASS**; installed/published 0.1.0 is unchanged.
[Preview launch, exact controls and verification](docs/VERIFY-AUTOCOMPLETE-2026-10-25.md).
BUG-106 also keeps generated `test-results/` evidence out of the maintained-code
lint gate; those local helpers are preserved.
Typecheck/lint/build and the feature's native checks **9/9 PASS**. **BUG-107** (installer
`Get-FileHash` missing when Windows PowerShell inherits PowerShell 7's module path) is
fixed: the installer hashes with .NET, installer suite **19/19**. Full `npm test` (real
clipboard included) **exit 0, 864/864 PASS** after BUG-109 fixed a wrapping looped-audio
check in the scheduled-update suite. **BUG-108:** the taskbar,
Desktop and Start shortcuts open the installed 0.1.0, which has no completion; close it
and launch the preview by its full path until the next signed release.

This is the owner's **personal browser for their own devices**. Profiles remain
local to each device; multi-device installation and the opt-in app updater
do not imply profile sync or public distribution.

**Replacement release key — October 24:** the owner replaced the encrypted signing
key. Use **rekey-2026-10-24** (0.1.0, Electron 44.9.3) and its new installer bootstrap.
Both packages and the authenticated ZIP contain public-key fingerprint
`a317a26214a085990b259234d4ff907916a782a50e0e7271988d7528f8892038`.
Typecheck/lint/build, units **277/277**, installer/key-replacement **15/15**, fresh
Windows package **74/74**, bootstrap authentication and source-byte checks PASS.
Older builds, including `bug101-2026-10-23`, retain the previous key. **Published by
the owner October 24:** 0.1.0's replacement-key signature verifies; all **78 files**
(411,710,708 bytes) match the signed manifest and tested package. Read access through
`\\DESKTOP-HOME\VoidHorizonUpdates` passes from the build PC. **Installed on this PC:**
owner accepted authenticated installation, automatic checks On and replacement of
the source Desktop shortcut. Read-only checks confirm 0.1.0, the UNC share, checks
enabled, installed EXE/ASAR matching the tested package, and Desktop/Start shortcuts
targeting the install's `current` junction. **Owner PASS:** update check works and
bookmarks/saved tabs are present after launching the installed copy. Second-device
installation is owner PASS via the USB kit; real version upgrade/restart/rollback
remains NOT RUN. Do not republish
0.1.0; later releases must have a higher version.

[New bootstrap digest and device instructions](docs/INSTALL-BOOTSTRAP.md).

**Install on a PC that cannot reach the share (BUG-105):** copy
`release\rekey-2026-10-24\VOID HORIZON Install Kit` to a USB stick and double-click
**`Install VOID HORIZON.cmd`** on the other PC. The kit carries the trusted starter,
a new authenticated bootstrap (SHA-256 `221dd7dc…ee64`) and a verified copy of the
published 0.1.0. The device installs from that copy and records
`\\DESKTOP-HOME\VoidHorizonUpdates` for later update checks. Build a new kit after each
publication with `npm run release:kit` ([Install kit](docs/INSTALL-BOOTSTRAP.md)). The
current owner-facing walkthrough, with the 0.1.13 kit command, is [INSTALL.md](INSTALL.md).
An unreachable share now gets a clear message pointing to the kit instead of a raw
PowerShell error. Installer suite **18/18**. **Owner PASS October 25:** installed from
the kit on the second PC and browsing works there.

**Leaving development preview (updated December 16):** done: signed installs and updates on
both PCs (the other PC updated to 0.1.30 on December 13, owner report), rollback on a PC (October 27) and the
Electron 45 migration (0.1.1). Left: the hands-on checks M1–M15 on one exact candidate (the last full set was
October 11); owner checks on real sites for BUG-141/142/143 and on downloads for BUG-125/126/127; then a recorded
personal stable sign-off (version, commit, hashes, results), after which the app stops saying "Development
preview". BUG-065 is closed by owner acceptance (October 26). BUG-021 remains technically upstream/Blocked; its
documented limitation is owner-accepted for personal use as of October 25. BUG-150 (no Windows code signature)
only stops PCs with Smart App Control on and is a separate owner decision. Earlier manual reports keep
their own build scope. The current scope
is personal use; public licensing/distribution and Windows Authenticode are separate
decisions. [Current exit gates](docs/RC-CHECKLIST.md) distinguish each remaining step.

**October 24 dependency maintenance:** BUG-103 updates only the compatible
development/download-toolchain Undici resolution from 7.30.0 to 7.30.1, addressing
three upstream advisories (one high); the live npm audit now reports zero. Direct
pins, Electron 44.9.3, application behavior and the existing packaged candidate are
unchanged. Clean install, typecheck/lint/build, full source **834/834** (real clipboard
NOT RUN), existing package **74/74** and live audit PASS. Evidence is recorded in HANDOFF.

**App updates from your home share** ([docs/UPDATES.md](docs/UPDATES.md)): automated tests
pass; owner setup (U5) is in progress (release key made, release 0.1.0 built and gated;
the share is registered, 0.1.0 published and installed on both PCs, the second via USB;
real version update/rollback remains). Click **VOID HORIZON** (top left) for
**About VOID HORIZON**: version and Electron runtime version (with Electron's atom mark,
drawn in the UI; no image file), the [Appearance](#appearance) choices, update share, the automatic-check choice (every 6 hours,
off unless you chose it at install), **Check now**, **Restart to update to X** and **Use
previous version**. After you use a previous version, automatic checks never re-download
the version you left. If the version you switched back to is 0.1.2 or later, About shows
**Return to X**, which re-verifies it first (BUG-114). Updates are verified with your own release key before use and are
applied only when you choose Restart; the browser never restarts itself, and it asks
first when audio is playing or a private window is open. Copies not installed from a
share (the repository `release` folder, the Desktop source launcher) say so and never
update. Release commands on the build PC: `npm run release:keygen` (once) and
`npm run release:publish -- --build-label=<label> --share="C:\VoidHorizonUpdates"`
(the build PC writes its local backing folder; devices read the UNC share).
Owner setup steps: [docs/UPDATES.md → Owner setup (U5)](docs/UPDATES.md). Tests:
`npm run test:install`, `test:update-helper`, `test:app-update` (all in `npm test`) and
`npm run test:e2e-update` (separate: builds two real packages in TEMP with a throwaway
key; it opens VOID HORIZON test windows for about ten minutes, so leave them open).

**October 23 updater audit:** restart recovery now handles Windows refusing to launch
the new executable (BUG-096). Update and installer copies enforce the manifest's size
limits while copying, and reused local files are verified again as copied (BUG-097).
**First-install repair (BUG-098, verified):** use the independently authenticated
[installer bootstrap](docs/INSTALL-BOOTSTRAP.md). A trusted starter checks the ZIP's
independently obtained SHA-256 before extracting/running its portable verifier; the
pinned key then verifies the manifest before any installation changes. No Node install
is needed on the destination. The old share-root installer command now refuses to run.
The trusted starter itself must come from the trusted build PC/repository independently
of the share. Installer fixtures and real-package E2E pass; owner-device acceptance
remains separate. Fingerprint comparison alone is not the trust mechanism.
Verification: typecheck/lint/build PASS, full source **830/830** with OS clipboard
NOT RUN, fresh package **74/74**, real-package update/rollback E2E **6/6**. Candidate:
`release\bug-fixes-final-2026-10-23\VOID HORIZON-win32-x64\VOID HORIZON.exe` (0.1.0,
Electron 44.9.3). It includes these fixes; older package folders are preserved.
[Ordered fixes, remaining bugs and exact evidence](docs/VERIFY-BUG098-099.md).

BUG-099 now reports actual file-copy and local-hash activity to the update worker's
idle watchdog. The 60-second production inactivity limit remains; a stalled transfer
still times out. Four controlled-deadline regressions and five size/hash controls pass.
Final current-source and package/E2E acceptance PASS. BUG-100 also repairs the
clipboard-safe fixture's simulated availability; production editing policy is unchanged.

**Paths ending in a backslash (BUG-101/102):** the share may be a mapped drive root
(`-Share Z:\`) or written with a trailing `\`, and the browser may be installed at a
drive root (`-InstallRoot D:\`). Before this fix the first-install verifier refused such
a share ("Expected absolute share and snapshot paths"), and Restart to update from a
drive-root install quit without starting the new version. `start-install.ps1` now
resolves a relative `-Destination` against the current PowerShell folder. Verified:
full source **834/834** (clipboard NOT RUN), fresh package **74/74**, E2E **6/6**.
**Earlier candidate (previous key):** `release\bug101-2026-10-23\VOID HORIZON-win32-x64\VOID HORIZON.exe`
(0.1.0) with `install-bootstrap.zip` beside it; hashes in [docs/RELEASE.md](docs/RELEASE.md).
The `bug-fixes-final-2026-10-23` candidate above lacks these fixes.

### Remaining-bug gates — October 23

**PASS:** open-bug suite **20/20 groups**, full source **787/787** (255 unit + 532
native), existing package **72/72**, typecheck/lint/build. BUG-041/056/058/064/071/083
are closed; BUG-021/065 retain the limits in [Bug Tracker](Bug%20Tracker.md). The
owner accepted the focus-harness attribution and passed the normal-profile reopen
(zero stderr bytes on three launches) and first-launch prompt checks.

Run `npm run test:open-bugs -- --build-label=prerelease-2026-10-21 --repeat=10`.
This builds and serially checks production startup/cache output, idle listeners,
real Windows Save As replacement and cancellation, locked-file save recovery,
scripted blank popups, focus attribution, permissions, repeated Stay/Leave, denied
fullscreen and the packaged candidate. Without `--build-label`, it checks source
and explicitly omits the package gate. `--repeat` accepts 1–50 (default 10).

Logs and a fresh `report.json` go to a unique `test-results/open-bugs-*` folder.
A failed child, timeout or missing completion marker fails the command; unrun
gates remain NOT RUN. The native dialog driver requires **English Windows 11**
and an unlocked interactive desktop. It only selects existing files in its own
marked TEMP folder and clicks dialogs belonging to its own process. It uses the
real Windows picker and overwrite prompt, preserves audio, and checks NTFS
`Zone.Identifier`. No clipboard or signed-in account is needed. Native Windows
Recent items may include the disposable fixture filenames.

The owner authorized local fixtures in place of the forgotten original popup and
attachment sites. Real-account behavior and the owner's original profile/ACL
state are distinct from these fixtures. See [gate scope and results](docs/OPEN-BUG-GATES.md).

**BUG-083 advisory refresh:** the [upstream advisory](https://github.com/advisories/GHSA-hp3w-g68c-fv3c)
was withdrawn October 22; the approved online October 23 `npm audit --json` reports
zero advisories. Existing packaged CLI/dependency exclusions remain. Historical
reports of three moderate nodes below describe the earlier audit dates.

> **Status: Phase 4a development preview — unsigned Windows x64 packaging.** Tabs, address/search
> and navigation controls work, and `npm start` blocks ads and trackers with bundled,
> hash-verified **EasyList + EasyPrivacy** lists, offline from first launch. The
> Shield panel shows blocked-request counts and can turn Shield off for one site.
> Downloads show progress, cancellation, retry, Open and Show in folder, with safe filenames.
> Strict adds the bundled Fanboy annoyance list; mode changes preserve playing pages.
> The search provider, Shield mode and site exceptions are saved for the normal profile.
> **Check for list updates** in the Shield panel downloads newer approved lists, and
> the previous set can be restored. Only one VOID HORIZON process runs per profile.
> **Check lists automatically (daily)** is an optional saved normal-profile choice.
> Failed checks retain protection and retry with bounded backoff; open pages keep playing.
> Bookmarks (☆ / Ctrl+D) and history (Ctrl+H) are saved for the normal profile.
> Normal tabs return after restart, unloaded until you explicitly open one.
> Find / Zoom adds native text matches, next/previous and case sensitivity, plus
> isolated 25–500% tab zoom without reloading pages or interrupting started audio.
> F11 window fullscreen and top-frame page/video fullscreen now have controlled exit
> behavior, with a trusted origin strip during page fullscreen.
> Bookmark HTML import now previews a selected local export before merging and saving.
> Downloads can optionally ask where to save each file (native Windows Save As).
> **Downloads → Change folder…** selects the default folder for future downloads;
> **Reset to default** restores `Downloads\VOID HORIZON`.
> Panels now keep keyboard focus reachable, with contrast-theme and reduced-motion styles.
> Shield now offers opt-in, redacted request capture with pause/clear and a 200-entry memory limit.
> `npm run bench` records local startup, memory, tab and Shield-overhead measurements
> ([`docs/PERFORMANCE.md`](docs/PERFORMANCE.md)); they are not a Brave comparison.
> HTTPS/WSS fixture checks now verify blocking, isolation, private storage, restore and
> certificate refusal with trust scoped to disposable test sessions.
> **Private + / Ctrl+Shift+N** opens a visibly private window with its own in-memory
> session. Closing it clears site storage and session handlers; saved downloads remain.
> **Horizon Shield → Site permissions** lets you allow or block camera, microphone,
> location, notifications and clipboard reads for an exact origin on the current page.
> Normal choices are saved; private choices disappear with their window.
> **⤴ Share** copies the page link (optionally without tracking parts), emails it, or shows a local QR code.
> **Document viewer:** PDF, Word (.docx), Markdown and text/JSON/CSV/XML/log files open
> in a tab from a single download, with Download / Open in app / Print in the toolbar.
> Not yet: automatic permission prompts, device choosers or bookmark folders/export. This is a
> development preview. Daily-driver and Brave-replacement gates have not passed.

### October 21 — pre-release maintenance (earlier candidate)

Electron is updated to the **44.9.3** security release (69 backported Chromium/V8/
PDFium fixes) and the public suffix list to tldts 7.4.19. A crashed page now says so:
the tab shows **Crashed ·**, the status reads "Page stopped working" and tells you to
press **Reload (F5)** (BUG-094). A 300-cycle soak and 20 crash recoveries found no
growth in tabs, processes or listeners, with music playing throughout. Launch the
[pre-release candidate](release/prerelease-2026-10-21/VOID%20HORIZON-win32-x64/VOID%20HORIZON.exe),
keeping its entire folder. Typecheck/lint/build PASS; source **785/785**, Windows
package **72/72**. SHA-256 `1931FA2A7D3D636CDF635EB6CD11C2B2AB501500A58A371CD78441761BC3185F`.
[Runtime review, benchmarks, soak and test findings](docs/PRERELEASE-2026-10-21.md).

### October 19 — every tab can be closed

BUG-093: with many tabs open, the far-right tabs were cut off and could not be
closed. Tabs now shrink to fit (down to a minimum width); when even more are open,
the current tab stays in view and the mouse wheel scrolls the tab row sideways.
**Middle-click** any tab to close it. Launch the
[tab-strip candidate](release/tab-strip-2026-10-19/VOID%20HORIZON-win32-x64/VOID%20HORIZON.exe),
keeping its entire folder; it includes the bookmark and BUG-092 changes below.
Typecheck/lint/build PASS; source **783/783**, Windows package **72/72**, all 68 app
modules and 12 assets match. SHA-256
`986183C343E1C626FB7C6EB45780B34C04E27C4D8E2B3FB4ED659022B4CC439E`.

### October 19 — bookmarks open in a new tab

**Bookmarks → Open** now loads the bookmark in a new tab and switches to it, leaving
the page you were on (and anything playing) untouched. From an untouched new tab it
loads there instead of adding another. History **Open** is unchanged (current tab).
Launch the [bookmark-tabs candidate](release/bookmark-tabs-2026-10-19/VOID%20HORIZON-win32-x64/VOID%20HORIZON.exe),
keeping its entire folder; it includes BUG-092 below. Typecheck/lint/build PASS;
source **782/782** (including the real-clipboard suite), Windows package **72/72**,
all 68 app modules and 12 assets match. SHA-256
`A5ECDF95F18CC63BB19A354C237C177D3EDA25EB7CAF64A088B2454D0667A923`.

### October 19 — websites keep their own editing shortcuts

BUG-092: the October 18 editing menus also intercepted Ctrl+Z/Y/A/C/X/V and the
Insert/Delete alternatives, so websites never saw them (e.g. Docs undo, a web
terminal's Ctrl+C, an editor's own Select all). Pages now get the key first and
Chromium runs the native edit afterwards, as in Chrome; right-click menus are unchanged.
Launch the [page-shortcuts candidate](release/page-shortcuts-2026-10-19/VOID%20HORIZON-win32-x64/VOID%20HORIZON.exe),
keeping its entire folder. Typecheck/lint/build PASS; source **766/766**, Windows
package **72/72**, all 68 app modules and 12 assets match.
[Commands, hash and scope](docs/VERIFY-PAGE-SHORTCUTS-2026-10-19.md).
With owner approval, `npm run test:clipboard` (part of `npm test`, now **780/780**)
checks real Windows clipboard copy/cut/paste, rich and plain paste, and round trips
with a separate process. It backs up and restores your clipboard
([details](docs/VERIFY-CLIPBOARD-2026-10-19.md)).

### October 18 — selection polish (previous candidate)

The owner confirmed copy/paste working, with a LibreOffice Writer screenshot.
BUG-090 fixes the follow-up visible there: new-tab Select all no longer includes
browser toolbar labels. Welcome text stays selectable and address-bar editing works.
Launch the [selection candidate](release/selection-2026-10-18/VOID%20HORIZON-win32-x64/VOID%20HORIZON.exe),
keeping its entire folder. It includes text editing and all earlier repairs below.
Typecheck/lint/build PASS; source **765/765**, Windows package **71/71**, all 68 app
modules and 12 assets match. [Commands, hash and scope](docs/VERIFY-SELECTION-2026-10-18.md).
The owner clipboard PASS remains scoped to the supplied report; new-build physical
selection, rich/plain formats and remaining RC/manual gates still need acceptance.

### Earlier October 18 — text editing and Windows candidate

Copy, Cut, Paste, Paste as plain text, Select all and Undo/Redo now have native
context menus and Windows keyboard shortcuts in browser inputs and website fields.
Selected page/Markdown text can be copied. Private menus explain that the Windows
clipboard is shared. BUG-089 is verified closed for the missing editing menu.
Launch the [text-editing candidate](release/text-editing-2026-10-18/VOID%20HORIZON-win32-x64/VOID%20HORIZON.exe),
keeping its entire folder. It includes the earlier popup, clean-link and runtime fixes.
Typecheck/lint/build PASS; source **764/764**, fresh Windows package **70/70**,
all 68 app modules and 12 assets match. [Evidence/hash and remaining manual checks](docs/VERIFY-TEXT-EDITING-2026-10-18.md).
Automated clipboard operations use safe test seams. On October 18 the owner
confirmed copy/paste working and supplied a LibreOffice Writer screenshot.
Reverse transfers, rich/plain formats and physical menu/DPI acceptance remain manual gates.
[The editing plan](docs/PLAN-TEXT-EDITING.md) records the remaining acceptance work.

### Earlier October 18 — embedded-frame popup repair and Windows candidate

BUG-087 is verified closed: an embedded site can open a generated blob document
in a protected tab when the actual initiating frame owns that blob. Foreign/opaque
origins and missing gestures remain refused. Launch the
[blob-popup candidate](release/blob-popups-2026-10-18/VOID%20HORIZON-win32-x64/VOID%20HORIZON.exe),
keeping its entire folder. It includes the runtime and clean-link fixes below.
Typecheck/lint/build PASS; source **750/750**, fresh Windows package **61/61**,
all 66 app modules and 12 assets match. [Evidence/hash](docs/VERIFY-BLOB-POPUPS-2026-10-18.md).
Original-owner-site and remaining Windows acceptance gates remain distinct from
these automated fixtures. Text editing followed in the newer candidate above.

### Earlier October 18 — clean-link repair and Windows candidate

**Copy clean link** now preserves YouTube search terms, redirect destinations,
embed/playback controls and unknown functional parameters, removing only reviewed
tracking keys. BUG-085 is verified closed. Launch the
[clean-links candidate](release/clean-links-2026-10-18/VOID%20HORIZON-win32-x64/VOID%20HORIZON.exe),
keeping its entire folder. It includes the runtime/dependency maintenance below.
Typecheck/lint/build PASS; full source **737/737**, fresh Windows package **53/53**.
[Exact evidence and executable hash](docs/VERIFY-CLEAN-LINKS-2026-10-18.md).
No owner/manual acceptance is inferred. BUG-087 embedded-frame blob popups and the
original Windows release gates remain open; previous packages are preserved.

### Earlier October 18 — verified runtime/dependency maintenance candidate

Source now pins **Electron 44.9.0** and **markdown-it 15.0.3**. Windows packaging
excludes Mammoth's unused CLI and its vulnerable argparse/sprintf-js dependency
chain, with explicit version/metadata review guards and original library code.
The source install still reports the one upstream advisory through three moderate
dependency nodes; no zero-advisory claim or incompatible downgrade is made.
Clean install and typecheck/lint/build PASS; source **734/734** (238 unit + 496
native), fresh Windows package **52/52**. Launch the
[maintenance candidate](release/maintenance-2026-10-17/VOID%20HORIZON-win32-x64/VOID%20HORIZON.exe),
keeping its entire folder. Executed runtime: Electron 44.9.0 / Chromium
152.0.7977.167 / Node 24.22.0. Exact hash, commands and limits are in the
[maintenance ledger](docs/MAINTENANCE-2026-10-17.md). Owner/manual acceptance remains
pending for this candidate; the previous owner-accepted package below is preserved.

### Earlier 2026-10-17 Windows audit and owner-accepted build

The latest owner-accepted build is
[doc-toolbar-2026-10-15](release/doc-toolbar-2026-10-15/VOID%20HORIZON-win32-x64/VOID%20HORIZON.exe)
(`0aeb7db`, owner acceptance `cfc3d6e`). It includes the original-PDF save fix,
the single-row document actions and PDF file-name tabs. Keep its entire folder;
`-fixture` is test-only. Prior recorded evidence: source **730/730**, Windows package
**52/52**. Fresh audit results and the remaining work are recorded in the
[October 17 audit](docs/AUDIT-2026-10-17.md).

New open findings: a moderate advisory in the DOCX dependency tree (browser
reachability not established), Electron runtime maintenance, and **Copy clean link**
losing YouTube search/redirect parameters. Use **Copy link** for those pages.
BUG-087 also records a refused blob-document popup created by an embedded origin:
the popup policy compares it with the top page's origin. The
audit changes documentation and adds reproducible probes; browser behavior and
packages are unchanged. Daily-driver/release acceptance remains incomplete.

### Earlier 2026-10-15 catch-up — PDF controls and download resource bounds

The new source addresses a site opening a loading popup before its PDF: same-origin
generated blob documents, deferred popup navigation and embedded PDF stream frames.
It adds **Download PDF / Print PDF** for website PDF components, **Print** for ordinary
pages, and **Ctrl+P**. PDF printing targets the loaded component's print controller;
Electron hides the cached-PDF toolbar's print button. Unknown-length previews stop
beyond 100 MiB, with cancellation deferred out of Chromium's progress callback.

New package: [VOID HORIZON executable](release/pdf-original-save-2026-10-15/VOID%20HORIZON-win32-x64/VOID%20HORIZON.exe).
Keep its entire folder. Its Windows package gate passes **52/52** and full source
verification passes **729/729**, exit 0. It includes the cache, queue, PDF controls
and original-byte embedded-save fixes. Existing candidates are retained.

Native popup tests now pass **22/22**, including real PDF rendering, original-byte
saves, private cleanup, a chunked oversized transfer and advancing audible media.
Print/Ctrl+P dispatch is tested with only the printer action stubbed. On 2026-10-15
the owner also confirmed PDF viewing and printing both work; BUG-072/073/075 are closed.
No particular printer or private-mode result was specified. BUG-076 (saving an embedded
HTTP PDF whose URL has expired) now has a source fix: its original bytes are exported
locally through the component and saved through Downloads, without requesting the URL
again. The expanded native suite passes **22/22**, including native Save, Ask/cancel,
POST, iframe replacement, private saving, a 17 MiB multi-block file and audible media.
Full source verification passes **729/729**, exit 0 (234 unit + 495 native), with
typecheck/lint/build PASS. Fresh package **52/52 PASS**, with all 65 modules and 12
assets byte-matching; BUG-076 is closed in `ad332a6`. See the
[original-save verification](docs/VERIFY-PDF-ORIGINAL-2026-10-15.md),
[audit](docs/AUDIT-2026-10-15.md), [tracker](Bug%20Tracker.md) and
[handoff](HANDOFF.md). The previous `share-2026-10-15` candidate is retained for rollback.

After a build, run the new regression with:

```powershell
npm run test:pdf-popups
```
