# VOID HORIZON — Architecture

> Status: **Phase 0 spike complete** (2026-10-10). This document records only what
> was verified, and lists what was not. It is not a security certification and
> not a claim of Brave-level blocking.

## Stack (pinned in `package-lock.json`)

| Package | Version | Role |
| --- | --- | --- |
| electron | 44.7.0 | Runtime: Chromium 152.0.7977.130, Node 24.21.0 |
| @ghostery/adblocker-electron | 2.20.1 | Filter engine (MPL-2.0) |
| @ghostery/adblocker-electron-preload | 2.20.1 | Cosmetic-filter preload (MPL-2.0) |
| tldts | 7.4.18 | Public-suffix-aware hostname/domain parsing |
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
| Main process | Tab/session lifecycle, navigation policy, permissions | `src/main/tabs.ts`, `profiles.ts`, `navigation-policy.ts`, `permissions.ts`, `hardening.ts` |
| Trusted UI | Address bar, tabs, Shield panel | **Not built yet** (Phase 1) |
| Website views | Untrusted content in `WebContentsView` | `WEBSITE_WEB_PREFERENCES` in `tabs.ts` |
| Horizon Shield | Engine, policy pipeline, cosmetics | `src/main/shield/*` |
| Profile storage | Settings/bookmarks/history | Not built yet (Phase 2) |
| Diagnostics | Bounded local evidence | Pipeline observer hook only |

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
  fails if any other file registers `webRequest`, `ipcMain` handlers, preloads, or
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
- **Navigation:** top-level http(s) and `about:blank` only. Subframes may also use
  `about:`, `data:`, `blob:`. `file:`, `chrome:` and other schemes are blocked for page-
  and browser-initiated navigations and for main-frame redirects.
- **Popups:** allowed only within 5 s of real input (mouse/key/touch) that the main
  process observed on the opener (`input-event`). Each input allows one popup, and
  the target must be http(s) or `about:blank`. Allowed popups become tabs via
  `createWindow`, keeping `window.opener` (for OAuth-style flows) and the opener's
  protected session.
- **Permissions:** everything denied except `fullscreen` and
  `clipboard-sanitized-write`, which Chromium already gates by user gesture. Device and
  display-media requests are denied.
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

- **HTTPS fixtures: NOT RUN.** Needs a trusted local test certificate. Adding one
  without weakening production TLS is a Phase 1 task. All spike traffic is HTTP on
  `*.localhost`.
- **Cosmetics in subframes:** Ghostery's preload runs only in the top frame
  (`window === window.top`), so element hiding does not apply inside iframes. Network
  blocking does.
- **Rule source context:** Ghostery's `fromElectronDetails` uses the `referrer` as the
  request's source URL. With `Referrer-Policy: no-referrer`, domain-scoped and
  `$third-party` rules may misjudge. Phase 1 should derive the source from the
  initiating frame.
- **Scriptlets and extended selectors:** disabled. They need a separate security review.
- **`contextIsolation`** is set in configuration. Its effect is verified only indirectly
  (no Node/Electron globals). Electron 44 has no public API to read effective
  webPreferences.
- **Filter lists:** no real-world lists bundled. `npm start` runs Shield with **zero
  rules**, so it blocks nothing. Licensed EasyList/EasyPrivacy baseline, updates and
  rollback are Phase 1/2.
- **Not implemented:** trusted browser UI and app protocol/CSP, Balanced/Strict/Off-for-site
  modes, request inspector UI, downloads handling (Electron default behavior), third-party
  cookie policy, persistent history/bookmarks, session restore, `.i2p`/`.onion` handling.
- **Popup gesture model:** keyboard-activated popups and `noopener` links are not
  covered by tests. Popups open as foreground tabs whatever the disposition.
- **Private profile storage:** cookies verified gone. Other storage types are cleared by
  `clearStorageData()` but not individually verified. Electron keeps the in-memory
  session object until app exit.
- **Media:** fullscreen, suspend/resume, video, DRM: NOT RUN.
- **Manual Windows checks:** taskbar/window icon rendering, DPI scaling: NOT RUN.
