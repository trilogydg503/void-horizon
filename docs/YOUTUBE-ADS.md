# YouTube ads — frame CSS and early player-data support, 2026-10-11

This follows the owner's [phase prompt](PHASE-YOUTUBE-ADS.md). It establishes
rule evidence, adds hostname CSS inside owned web frames, and adds deterministic
YouTube cases. The continuation adds a fixed early player-data behavior that prevents
supported fixture ad selections. The owner confirmed “no more ads” on 2026-10-11
at 15:54 local time; their screenshot shows signed-in Strict playback, normal video,
an audio indicator and no visible sponsored card. **Owner manual PASS for this
attempt.** At 16:29 the owner confirmed long playback in both normal and private
windows with “no ads at all”. The screenshots show signed-out private playback at
17:26/28:49 and signed-in Strict playback at 18:11/27:41, normal content and audio
indicators. **BUG-053 Verified/Closed:** owner acceptance of the original symptom.
Exact running hashes/list versions and individual ad opportunities were not captured;
this does not establish universal blocking or unsupported embedded/stitched coverage.

## December 16: no longer experimental, on by default (owner decision)

Owner: "I think we can now remove the experimental off the youtube ads part. I haven't seen an ad since the last major
update work to the horizon shield", then "Yes, on by default". Evidence behind it: the November 11 acceptance below,
no refusal reported since November 2, and every Layer 2 canary since 2026-10-31 PASS (latest 0.1.30 on Electron 45.7.0,
5/0/0; signed out, automated). Patch `tools/patches/youtube_ads_default_on.py`:

- The Shield panel label is **Remove YouTube video ads**. `DEFAULT_PREFERENCES.removeYouTubeVideoAds` is `true`.
- Files older than schema 7 never offered the choice and now read as on. A saved choice in schema 7 or 8, on or off, is
  kept: there is no schema bump, so nothing overrides an Off someone chose. A profile that saved Off only because Off was
  the default (any other setting change writes every field) also stays off until the box is ticked.
- A damaged value resets to the default (on) and says so. A newer-schema file runs on defaults, now on.
- The status text, when on: "If YouTube shows an ad-blocker warning, turn this off and reload the page."
- The pipeline itself still starts off; the normal profile applies the saved choice (default on) before any window or
  navigation (`applyShieldPreferences`), and private windows copy it when they open, as before.

What did not change: what the setting removes (`adSlots` only), where it runs, the site exception and unprotected gates,
and the "no ad seen in N plays" meaning of every PASS. This is not a claim that every YouTube ad is blocked. If the
warning returns with the setting on, reopen BUG-128.

## November 11: owner multi-day acceptance, BUG-128 closed

From the 0.1.13 update (November 4) through 0.1.16, the owner used YouTube signed in on both PCs with **Remove
YouTube video ads (experimental)** ticked. They saw no video ads and no ad-blocker warning, including first use in
the morning, playlists, the mini player and taskbar minimize/restore. Each video still starts with a few seconds of
spinner and YouTube's "Experiencing interruptions?" popup. Screenshots at 10:54 and 10:55, outside the repo, show
Strict, both experimental boxes ticked, a playing watch page, and the mini player with its X. An About screenshot at
10:59 shows installed 0.1.16 (Electron 45.3.0). No `full` control was run. **Owner-confirmed PASS:** no ad or refusal was seen in these
plays; that does not mean every ad is blocked. The refusal's cause is still unknown, and the setting stays off by
default. If the warning returns with the setting on, reopen BUG-128.

## November 1: refusal recurs with experimental removal On

Owner supplies `Screenshot 2026-11-01 105133.png` (10:51, Off: sponsored pre-roll
at 0:02 / 0:15) and `Screenshot 2026-11-01 105219.png` (10:52, On: YouTube
ad-blocker refusal). EasyList is reported on; both show Strict, Shield On for
youtube.com and third-party cookie blocking checked/active since launch. The
comparison uses the same visible watch address, which is not retained here.
The requested context is normal signed-in browsing. Images stay outside the repo;
no account, URL/query, title or response data is copied.

This is renewed owner evidence for **BUG-128 — Investigating**, not a new bug or
proof that any one pruning field/hook is sufficient to trigger enforcement.
The owner subsequently confirms normal `npm start` without `--bug128-pruning`
and a page reload after each checkbox change. Exact binary/version hashes and
list bytes were not independently captured.
The default-off mitigation is implemented and its status text describes this risk;
it is not a repair for signed-in video-ad removal. The October 31 On successes
remain historical. Today's signed-out canary PASS does not contradict this result.

Next prioritize bounded refusal isolation before response-text/additional-route
expansion. Keep third-party-cookie policy constant in the first comparison and
record it, without declaring it causal. Do not hide enforcement, silently relax
Shield, reload started media automatically or execute downloaded scriptlets.
See [the revised next slice](PLAN-YOUTUBE-PARITY.md#slice-sequence-and-acceptance).

The isolation tooling now exists for source runs:
[`--bug128-variant=<arm>`](PLAN-YOUTUBE-PARITY.md#yt-2a-refusal-isolation). Packaged
builds ignore it. No run with this tooling has shown the refusal, including Balanced and
Strict cold starts and Off-to-On reloads. The last refusal evidence is the 10:52 capture,
and its cause remains unknown. Those rounds also suggest, for one video and startup only, that removing
`adSlots` from the initial player data is enough to prevent the startup ad. Mid-rolls and
other videos are next: [results](PLAN-YOUTUBE-PARITY.md#owner-results).

## October 31: playback refusal with EasyList enabled (BUG-128)

The owner's two October 31 screenshots show a new compatibility problem after the
historical acceptance above: normal signed-in Strict playback with EasyList off,
versus YouTube's ad-blocker refusal with EasyList on. EasyPrivacy and Fanboy remain
on in both images. The owner reports no video ads with EasyList off; a sponsored
sidebar card is visible. This is a scoped owner observation, not proof of universal
ad prevention. Exact reload order, list hashes and server decisions are unrecorded.
Read-only installed observation: current targets app-0.1.8, EXE metadata 0.1.8.

**Historical installed 0.1.8 behavior, before fix `087fb28`:** the downside of
enabling EasyList in this reported case is **loss of content
playback to YouTube's anti-block warning**. Turning it off is a temporary owner-tested
workaround, with a separate cost: the checkbox disables EasyList across sites and
stops its updates while off. It also disables our authored player-data pruning for
future data (`cosmetics.ts` checks `shieldEngine.lists.includes('EasyList')`).
EasyPrivacy and Strict's selected annoyance filters can remain active. Some ads may
still be blocked; a working play is not evidence that subsequent ads cannot appear.
Re-enable EasyList after viewing to restore wider filtering. Manually reload only
when ready to interrupt playback; existing CSS/consumed player decisions can persist
until reload. Do not treat the current control as a YouTube-only list exception.

At the initial investigation no repair was verified. In 0.1.8 the switch changes
three components at once: EasyList
network blocking, EasyList cosmetics, and the local player-pruning policy. Isolate
those components with identical validated list bytes in a disposable profile before
attributing the warning to a specific rule or hook. A signed-out canary cannot
establish that a signed-in refusal is fixed. If isolated to a list rule, check a
current approved list and identify the exact matching rule before a narrow repair
or an upstream report ([EasyList reporting guidance](https://easylist.to/)). If
isolated to the local hook, preserve native player/error semantics and test the
repair against both deterministic fixtures and the affected owner playback.
Hiding the warning alone does not restore playback. Broad exceptions or silently
turning protection off are not fixes. See **BUG-128** in the tracker; historical
BUG-053 stays closed for its original owner acceptance, not as a current guarantee.

### Isolation result and fix (Claude Code, October 31)

| Check | Who | EasyList | Player pruning | Result |
|---|---|---|---|---|
| Historical canary variant A, commit `992f289`, 5 videos, Strict | automated, signed out | on | on | 5/5 played, 0 refused, 0 ads; predates the setting fix |
| Installed 0.1.8, owner's profile | owner, signed in | on | on | refused |
| Source build, `--bug128-pruning=off` | owner, signed in | on | off (forced) | plays; video ads return (Bluehost pre-roll, "1 of 2") |
| Source build, `--bug128-pruning=on` (control), October 31 12:02 | owner, signed in | on | on (forced; checkbox reported off) | content plays; no ads observed in this attempt |
| Normal `npm start`, October 31 12:06 | owner, signed in | on requested; panel closed | off requested; panel closed | startup ad reported; screenshot shows 0:00 / 0:10 paused pre-roll; content playback not yet established |
| Normal startup, experimental checkbox on, October 31 12:08 | owner, signed in | on requested; outside capture | on, visibly checked | content/audio indicator; owner reports startup ads blocked, no refusal in this attempt |
| Same normal-start window, off then reload, October 31 12:11 | owner, signed in | active list named in panel | off, visibly unchecked | owner reports startup ad returns; short pre-roll visible |

October 31 12:02 owner follow-up: playback succeeds, EasyList on, experimental
setting reported off, no ads observed. The screenshot shows playing content and
EasyList checked; the experimental checkbox is outside the visible area. The launch
command was explicitly confirmed as `npm start -- --bug128-pruning=on`. The override
therefore enabled pruning regardless of the unchecked box. This completes the
forced-on control as a successful owner playback attempt; it does not reproduce
the earlier refusal or establish that pruning alone causes it. The no-override/off
check was subsequently attempted at 12:06 (startup ad reported, as detailed below);
actual checkbox on/off acceptance remains pending. A later process query
found no running main browser process to independently inspect. Screenshot remains
outside the repo.

October 31 12:06: owner confirms a normal startup and an ad immediately. The image
shows the reported short pre-roll paused at 0:00, not subsequent content playback.
This matches the setting-off trade-off. The preceding requested configuration was
EasyList on and experimental removal off; neither checkbox is visible in this image.
Next test the actual checkbox on, reload, and record content/ads/refusal; then off
and reload again. Do not treat ad presentation alone as completed playback acceptance.

October 31 12:08: the owner confirms normal startup with the experimental setting
on and startup ads blocked. The screenshot visibly shows the checked setting,
Shield On for youtube.com, Strict, ordinary content and an audio indicator.
**Owner manual PASS for the checkbox-on playback attempt.** The on step requested
above is now complete. The earlier refusal is not reproduced in this play, but is
not ruled out for later plays. Final off/reload comparison and release acceptance
remain pending. Screenshots stay outside the repo.

October 31 12:11: owner turns the setting off in the same normal-start window,
reloads, and reports the ad starts again. The unchecked box and active EasyList
list name are visible alongside the short pre-roll. **Owner manual PASS for the
source on/off comparison**, completed with the 12:08 on attempt. Ad advancement is
owner-reported (the supplied instant is paused). Source acceptance is complete;
current canary, 0.1.9 package and installed acceptance still need their own evidence.

EasyList's network rules (`g.doubleclick.net`, `static.doubleclick.net`,
`youtube.com/pagead/`) blocked requests in every played video, so they alone did not
trigger a refusal in that run. The owner could play on a source run with pruning
forced off, whereas installed 0.1.8 refused. This points to pruning, but the matched
source forced-on control subsequently played as well. The leading hypothesis is
therefore unconfirmed; the refusal may depend on further conditions. A signed-in
matrix in a throwaway profile was not possible,
because Google refuses a fresh sign-in there (BUG-129).

**Superseding owner decision, November 4 (0.1.13):** the setting removes `adSlots` only. `full`, the
three-field behavior described in this document, is now a source-only test mode.
[Evidence](PLAN-YOUTUBE-PARITY.md#long-viewing-during-the-same-refusal-november-4-1114-1200-local).

**Fix (owner decision): "Remove YouTube video ads (experimental)", its own Shield
setting, off by default.**

- The gate is `playerPruningEnabled` in `shield/youtube-policy.ts`. It needs the
  setting on, a player origin, no "Off for this site" exception, and a Shield that is
  not explicitly unprotected. EasyList no longer decides it.
- The setting is per profile (`PolicyPipeline.removeYouTubeVideoAds`) and saved as
  preferences schema 7 (`removeYouTubeVideoAds`). Older files read it as off. The
  Shield panel checkbox sends the validated `youtube-video-ads` command, and private
  windows copy the choice when they open.
- A change notifies the existing mode observers. Open YouTube pages switch future
  player data, nothing reloads, and audio continues (native player suite).
- The Layer 2 canary turns the setting on, because that is the configuration it
  measures. Its report records `removeYouTubeVideoAds`.

Cost: with the default (off), YouTube video ads may play. EasyList and EasyPrivacy
still block the ad requests and sponsored slots they cover. With it on, a signed-in
account may see YouTube's refusal. This is an informed trade-off, not a claim that
signed-in pruning is safe.

### Owner source acceptance sequence (completed October 31 12:11)

The owner completed the sequence below on the existing signed-in source profile;
the 12:08 On/12:11 Off results above are the scoped acceptance evidence. The
commands remain for historical reproduction. The November 1 recurrence above
requires new diagnosis; those successful attempts do not establish current
signed-in compatibility. Installed 0.1.9 acceptance remains separate.

Use the existing signed-in profile; do not sign out to set up a new one (BUG-129).
Close the installed browser yourself before starting a source run so the existing
single-instance process cannot consume the launch instead. Keep EasyList on for
all three checks, and record the actual result rather than the expected result.

1. Matched forced-on source control (owner completed October 31 12:02: plays, no
   ads observed), from PowerShell:

   ```powershell
   Set-Location 'C:\Void Horizon'
   npm start -- --bug128-pruning=on
   ```

   Open a YouTube video by hand. Report whether content plays, an ad plays, or
   YouTube refuses playback. This override forces pruning on regardless of the
   checkbox, so do not test the checkbox in this run.
2. Close that source window yourself, then run `npm start` with no diagnostic
   argument. Confirm the experimental setting is off and test playback. Ads may
   appear. If the saved setting was already on, record that rather than claiming
   a fresh default-off result.
3. In the no-override run, test the experimental setting on, then off again. Use
   an explicit reload for each comparison when ready to interrupt playback.
   Record playback/refusal and any observed ads for each state. Leave the final
   setting off and EasyList on.

Changing a preference in this source build writes schema 7 into the shared profile.
Installed 0.1.8 cannot read schema 7; it preserves the file but uses default
preferences until upgraded. The diagnostic command alone does not save this setting.
The checks affect normal browsing/account history; they are owner-operated, not
isolated automated evidence. Release validation follows these results.

## Early player-data continuation

`shield/youtube-preload.ts` installs one authored, self-contained page-world function
through Electron's experimental `contextBridge.executeInMainWorld`. A synchronous
read-only policy handshake precedes page scripts. Main validates registered website
ownership, top-frame URL **and real origin**, exact HTTPS `www.youtube.com` or
`m.youtube.com`, protected session, enabled EasyList and the top-site exception.
It returns only a boolean or null, exactly once. Explicit fixture-bootstrap origins
must be HTTP on `.localhost`; the production entry supplies none. There is no
production flag, downloaded script body/path parameter or page-accessible app API.

Supported data paths are initial `ytInitialPlayerResponse`, objects returned by
`JSON.parse`, and `Response.json()` from exact same-origin `/youtubei/v1/player`
or `/youtubei/v1/next` endpoints. Text-mode XHR followed by `JSON.parse` and native
`XMLHttpRequest.responseType='json'` at these same endpoints are covered.
Recognizable player objects need an own data `videoDetails.videoId` with the normal
11-character shape and an own data `playabilityStatus.status`. Only configurable
own **array** fields `adPlacements`, `playerAds` and `adSlots` are removed. The same
check applies to one `playerResponse` wrapper and arrays of at most 32 such entries.
There is no recursive/wildcard walk, accessor invocation, object serialization or
payload logging. Frozen/accessor/unrecognized data remains usable; legitimate
streams, captions, video details and playability errors stay intact.

`JSON.parse` preserves arguments, revivers and native exceptions. The Response hook
uses the real response's URL and does not replace fetch/Response, clone or reread its
body, alter headers/status, forge responses or broaden endpoint blocks. Pruning is
checked when data resolves. Nonstandard player shapes,
embedded players, other clients, anti-blocker changes and server-stitched ads remain
gaps. Page code can overwrite the hooks: no adversarial resilience is claimed.

The JSON-XHR hook wraps only the native `response` getter, using captured native
responseType/readyState/responseURL getters. Completed JSON responses must qualify
by actual same-origin endpoint before pruning. Constructor/open/send, events,
credentials, headers, status, responseText and cancellation remain native; no
cloning, replacement response, request cache or timers. Receiver errors propagate,
loading/abort nulls pass through, and policy is checked on each read. The
[XHR standard](https://xhr.spec.whatwg.org/#the-response-attribute) supplies the
native lifecycle reference. An independent unowned Chromium control established
that repeated JSON reads across awaits can return distinct objects in this runtime;
the regression compares protected behavior with that control rather than promising
stable identity. Three VM units and actual normal/private fixture requests cover
scope, policy, getter semantics, reuse, native errors and preserved video/captions.

The returned state function is held by the isolated preload, with no persistent
window control or privileged closure in the page. Main sends booleans on mode/list
and site-exception changes. Site Off, or turning off "Remove YouTube video ads"
(since BUG-128; EasyList no longer gates it), disables future pruning immediately;
re-enabling/rollback enables it again. Existing deleted data cannot be reconstructed;
use an explicit reload for already-consumed decisions. No browser-induced reload,
seek, speed change, Skip click, play/pause or polling is introduced. One subscription
pair per contents is removed at destruction; private choices/cleanup remain scoped.

The timing spike proved the operation precedes the first nonce-protected inline
script under the current sandbox flags. The first production handshake draft replied
null too early (BUG-054): assigning `returnValue` sends the sync response immediately.
The corrected handler computes its answer first and sends once in finally. The native
regression was red on the prior integration and now prevents actual fixture ad-slot
requests from initial/fetch/text-XHR/JSON-XHR decisions. Those are **data-selection prevention**,
separate from network cancellations and cosmetic hiding; existing Shield counters
continue to count only network-rule blocks.

The behavior is authored locally after reviewing upstream pruning semantics; no GPL
source body, resources or new filters/dependencies are copied/bundled. The broader
GPL uBlock implementations are research references, not shipped code. General
downloaded `##+js` execution remains disabled. Run `test:youtube-player`, the timing
spike and real-site acceptance again after Electron upgrades; the API is experimental.

## Evidence and diagnosis

The supplied screenshot shows Strict, On for youtube.com, 32 observed blocked
requests and all three downloaded lists dated 2026-10-11 13:38 UTC. A Progressive
player ad and separate sponsored card remain visible. This establishes the symptom;
the image alone cannot identify DOM selectors, requests or which player path ran.
No signed-in payload, cookie, account data or screenshot copy is stored in the repo.

`node tools/youtube-audit.mjs` checks the bundled list hashes before analyzing the
installed Ghostery 2.20.1 engine. `--latest` fetches only the three approved HTTPS
sources with bounded streams (16 MiB), a 60 s timeout, three validated redirects,
strict UTF-8, expected header/title/version and at least 10,000 filter lines.
It makes one attempt per source, follows no subscriptions and never writes the
owner cache/preferences. On 2026-10-11 at 21:51 UTC, those sources were all version
202610112140. The exact screenshot list bytes have not been independently verified.

Both bundled and independently fetched sets contain dedicated `/pagead/` and
`/youtubei/v1/player/ad_break` network rules, ad-measurement rules, and specific
CSS for sponsored YouTube elements. EasyList's `@@||www.youtube.com^$generichide`
disables **generic** cosmetics; it is not a network allowlist or site Off choice.
The engine still produces the YouTube-specific stylesheet. Native Chromium `:has()`
selectors in ordinary `##` rules are included; procedural `#?#` rules are excluded.
Fanboy includes YouTube extended selectors for annoyance dialogs, not player response
pruning. None of these three lists contains a YouTube `##+js` rule.

The normal `/youtubei/v1/player` and `/youtubei/v1/next` APIs remain allowed. A fixture
demonstrates an allowed player response carrying ad placements: blocking a separate
ad-break request cannot prove those decisions were removed. Creator-integrated
sponsorships are part of the requested video and are outside this slice.

## Implementation and boundaries

`TabManager.adopt()` attaches `shield/frame-cosmetics.ts` once per owned website
contents, covering ordinary, restored, popup and private tabs. After a subframe
finishes loading, it verifies live frame ownership and actual HTTP(S) frame/top
URLs, obtains the current session's engine and respects the **top-site** exception.
It passes at most 2 MiB of engine CSS to a fixed local CSSOM operation in that frame.
The CSS and expected document URL are serialized as JSON strings. A navigation-race
guard checks the document URL before constructing/adopting the stylesheet.

This runs no engine scriptlet output or JavaScript from a list. It exposes no
application bridge, IPC, Node, filesystem or shell capability to the website.
No isolation preference, TLS/CSP header, preload, IPC handler or `webRequest`
listener changes. The top-frame path still uses sender-validated Ghostery preload
IPC and user-origin `insertCSS`. The frame path uses author-origin constructed
CSS, so a page may override/remove it or tamper with its CSSOM methods; it is not
adversarially resistant. No shadow-root styling is promised.

Frame CSS is applied **after load** and hides downloaded content; it does not prevent
the download or add to blocked-request counts. Only hostname/base CSS is discovered
inside frames; generic DOM-feature discovery remains top-frame only. Existing CSS
stays until reload after a mode/list/exception change, consistent with the current
no-reload media policy. Stylesheets disappear with their document. There are no added
timers, polling loops, Skip clicks, seeks, speed changes, play/pause or automatic reloads.

Electron's session preload API did not execute the prototype subframe preload with
the current isolation settings. Enabling `nodeIntegrationInSubFrames` to make it
run was rejected. [Electron documents the preload relationship](https://www.electronjs.org/docs/latest/api/structures/web-preferences).
The final path uses its [frame-specific execution API](https://www.electronjs.org/docs/latest/api/web-frame-main).
Constructed stylesheets are described in [CSSOM](https://drafts.csswg.org/cssom/#dom-documentorshadowroot-adoptedstylesheets).

## Compared paths and next in-player investigation

| Path | Decision |
| --- | --- |
| Existing pipeline + native CSS | Implemented for the supported first slice; same rules/sessions/exception model |
| Generic store extension | Rejected as the default: Electron supports only part of Chrome APIs, unpacked loading and persistent sessions; private sessions would lose coverage |
| Broad execution of Ghostery scriptlet bodies | Rejected: no YouTube rules in the approved set and no resources are loaded; accepting downloaded code is outside the trust boundary |
| Small reviewed player-data behaviors | Initial/global/JSON.parse, exact-endpoint Response.json and native JSON-XHR implemented; embedded/unsupported schemas remain gaps |
| Player endpoint/media blanket blocks or Skip/speed loops | Rejected: breakage/audio risk and no reliable prevention evidence |

[Electron's extension contract](https://www.electronjs.org/docs/latest/api/extensions)
establishes the private-session limitation. The installed engine's `Resources`
implementation supports named scriptlet lookup, but the app does not load those
resources. [Ghostery's engine documentation](https://github.com/ghostery/adblocker/blob/master/packages/adblocker/README.md)
distinguishes CSS/scriptlet outputs. Current upstream
[uAssets quick fixes](https://github.com/uBlockOrigin/uAssets/blob/master/filters/quick-fixes.txt)
include JSON-response pruning and more invasive anti-adblock behaviors. Those are
**research candidates**, not approved subscriptions or shipped code. Before bundling
any candidate, pin/review its source and dependencies, assess distribution licensing,
and establish a fixed allowlist of behavior names/parameters/exact sites and frames.
Do not expand this into arbitrary downloaded script execution.

For the timing spike, installed Electron 44 exposes the experimental
[`contextBridge.executeInMainWorld`](https://www.electronjs.org/docs/latest/api/context-bridge#contextbridgeexecuteinmainworldexecutionscript-experimental)
API for a fixed serialized function without exposing a persistent website bridge.
Investigate its document-start timing in the top-frame sandboxed preload, then
model only reviewed pruning paths and endpoint conditions as bounded data. The
current after-load frame CSS hook is too late for initial inline player decisions.
Its successful CSS tests do not establish that an early player-data hook will work.
The continuation's separate native timing/player tests now establish the supported
early path on Electron 44.7.0; they still do not establish real YouTube ad prevention.

This slice authors only local integration code and reuses unchanged licensed list
bytes/dependencies. No new third-party code/rules, dependency or license is introduced.

## Reproduction and verification

JSON-XHR continuation: typecheck/lint/build PASS; full source **586/586** (171 unit,
87 spike / 0 inconclusive, 328 other native), focused player **12/12** PASS.
Logs: `youtube-xhr-green.log`, `youtube-xhr-full.log`; initial sandbox invocation
could not launch Chromium/Node workers, and the first identity assertion failed.
The independent unmodified Chromium control reproduced the identity behavior;
final regression compares against native behavior and passes. Neither failed run
is counted as PASS. No product defect was established by that control.
Side-by-side production/companion builds and
`npm run test:packaged -- --build-label=youtube-xhr-2026-10-11` passed **31/31**.
Fifteen production modules byte-match compiled source; actual ASAR JSON-XHR
ad-slot requests are absent with protection and present under site Off. Previous
packages remain untouched. Log: `youtube-xhr-packaged.log`.
Implementation: `adf5f82` (native JSON-XHR and bounded side-by-side packaging).

Prior continuation verification: typecheck/lint/build PASS; full source **582/582**
(168 unit, 87 spike with no inconclusive, 327 other native), player-native **11/11**,
and rebuilt Windows packages **31/31** PASS. ASAR validation actually executes the
production early preload and checks initial/fetch/text-XHR server absence and live
Off/on; fifteen production modules byte-match compiled source. The timing spike
also passed under sandbox/CSP. Results: `youtube-player-full.log`,
`youtube-player-packaged.log`, `youtube-player-timing.log`, `youtube-player-results.json`.
At that earlier milestone BUG-054 was closed and BUG-053 acceptance was open;
the later 16:29 normal/private owner confirmation now closes BUG-053.
Implementation: `f95a159` (first frame-CSS slice: `2a12004`).
The continuation's signed-out probe at 22:36 UTC also loaded a paused readyState 4
video with no sampled ad elements. It is INCONCLUSIVE for real ads; no playback was
started and no signed-in account/network payload was captured.

```powershell
cd "C:\Void Horizon"
npm run build
node tools/youtube-audit.mjs
node tools/youtube-audit.mjs --latest
npm run test:youtube
npm run test:youtube-player
node --test out/test/unit/frame-css.test.js
node --test out/test/unit/youtube-player.test.js
node --test out/test/unit/youtube-xhr.test.js
node node_modules/electron/cli.js out/test/youtube/timing.js
```

The native fixture uses real bundled rules, translating only YouTube hostnames to
`youtube.localhost` and accommodating a random loopback port in authority/path
anchors. Independent production-engine assertions use the real HTTPS YouTube
hostnames and reject `youtube.com.attacker.test`. The fixture records actual server
requests. It checks Balanced/Strict, normal/private, new/dormant-restored tabs,
scoped exceptions, frame navigation, restrictive style CSP, late SPA insertions,
list disable/rollback, legitimate controls/APIs, unowned contents refusal,
CSS-as-data safety, advancing background audio and explicit pause/play/Stop/close.
Fixtures do not prove real pre-roll/mid-roll prevention. Popup lifecycle coverage
also remains in the existing full suites; no popup behavior changed.

An optional structural probe is available after build:
`node node_modules/electron/cli.js out/test/youtube/live.js`. It opens a fresh private,
signed-out session on a standard public fixture video with audible-autoplay restrictions;
`--video-id=<11-character ID>` selects another public video without saving its URL
in the report. It samples only bounded known
ad-element tags/style state and video ready/paused state, then closes and clears it.
It never logs headers, network bodies, player payloads, account text or token URLs.
It does not start playback or establish owner-observed sound/picture.

Results stay ignored under `test-results/youtube-*.json` and `youtube-*.log`.
Current full-suite and rebuilt-package results are recorded in HANDOFF after validation.
The full source suite passed **564/564** (161 unit, 87 spike, 316 other native checks),
including the 12 YouTube cases. Rebuilt Windows packages passed **30/30**, including
native ASAR frame CSS/CSP/exception/network/isolation and current production-module
readback. The signed-out structural probe at 22:04 UTC loaded
a real player but observed a paused video with readyState 0 and no sampled ad elements;
pre/mid-roll prevention is **INCONCLUSIVE**, not a successful blocking claim.
The final standard-public-video probe at 22:07 UTC observed a readyState 4 video
that remained paused, with no sampled ad elements; that is also INCONCLUSIVE.
Those probes did not establish real playback. The later owner long-play confirmation
provides normal/private acceptance of the original symptom; external codecs/DRM,
physical suspend/wake and a same-account/video/network/time Brave comparison remain
manual work. Individual unobserved ad opportunities remain INCONCLUSIVE.

For the owner: close the old build, launch the rebuilt production package, open the
same video in Strict, and observe both the sponsored card and any pre/mid-roll with
sound/picture. Repeat in Private + (signed out). Record the mode/list versions and
whether video and background audio work; the blocked count alone is insufficient.
The 16:29 owner long-play confirmation completes acceptance of the original report
in normal/private windows. Recheck these cases after runtime/blocker changes, and
record regressions with the next bug ID. No universal claim.
