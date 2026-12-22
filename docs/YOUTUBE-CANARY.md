# YouTube ad regression checks (Horizon Shield)

Goal: learn that YouTube ads are getting through **before** the owner sees one.
Two layers. Neither one claims that all YouTube ads are blocked.

November 1 (YT-1): reports also include per-video `requests.playerPaths`, fixed
endpoint/surface/resource/action counts from the existing policy observer. No URLs,
queries, body data or account information are retained by this new field. These
are request decisions, not proof of response consumption or signed-in compatibility.
The default canary remains signed out. [Scope, audit and paired comparison](PLAN-YOUTUBE-PARITY.md).

## Layer 1 — offline rule check (default test suite)

`test/unit/youtube-coverage.test.ts`, run by `npm run test:unit` and so by `npm test`.
No network. It asks Horizon Shield's own engine API, the same `decide()` and
`cosmeticsFor()` calls the policy pipeline and cosmetic IPC make. The requesting
document is a YouTube watch page (`https://www.youtube.com/watch?v=FIXTURE0001`) with
the request type the player really uses.

| Group | Cases | Expected |
| --- | --- | --- |
| Ad/tracking endpoints | `youtube.com/pagead/`, `/youtubei/v1/player/ad_break`, `get_video_info?…adunit`, `/api/stats/ads`, `/ptracking`, `/pcs/activeview`, `g.doubleclick.net`, `static.doubleclick.net`, `googleadservices.com` (third-party), `pagead2`/`tpc.googlesyndication.com` | blocked |
| Normal playback | watch page, `/youtubei/v1/player`, `/youtubei/v1/next`, `googlevideo.com` segments (xhr and media), player JS/CSS, desktop JS, `i.ytimg.com` thumbnail, `yt3.ggpht.com` avatar, captions | allowed |
| Watch-page cosmetics | sidebar ad slot, merch shelves, in-player product badge and sticker | selector present in the engine's stylesheet |

The case table is `test/youtube-coverage/cases.ts`. Each blocked or cosmetic case
cites the list and the exact rule line it comes from, and the first test checks that
the line really is in that bundled list. URLs are minimal instances of those rules
with placeholder values. No endpoint is added without a rule behind it.

The cases run against **both**:

1. the bundled baseline (`assets/filters`), in Balanced and Strict; and
2. the installed browser's current downloaded lists, read only from
   `%APPDATA%\VOID HORIZON\filters` (override with `$env:VOID_HORIZON_FILTER_CACHE`).
   The test uses the browser's own verified loader, including its fallback. Only the
   manifest and the hash-named list files are read. When there are no downloaded
   lists, that test is **skipped and reported NOT RUN**, never PASS.

If a list update drops coverage, the test fails and names the case, the list set, the
mode and the bundled rule it relied on, for example
`[cached … balanced] yt-pagead lost its rule (bundled: EasyList ||youtube.com/pagead/)`.
If a different rule now covers a case, the run prints it as a diagnostic. If a normal
playback request becomes blocked, the failure names the blocking rule and list.
Evidence goes to `test-results/youtube-coverage.json` (git-ignored).

**Player-response pruning.** The approved lists contain no YouTube `+js` scriptlet
rules, and Horizon Shield never runs engine scriptlets (the check records how many the
engine produced for a watch page: currently 0). Removing ad data from the player
response is VOID HORIZON's own fixed behavior in `src/main/shield/youtube-preload.ts`:
the `adSlots` array (before 0.1.13, `adPlacements` and `playerAds` too), on the initial data, `JSON.parse`,
and the exact `/youtubei/v1/player` and `/youtubei/v1/next` responses. Since BUG-128
it is its own Shield setting, **Remove YouTube video ads**, independent of EasyList. It was
labeled experimental and off by default until 2026-12-16; it is on by default since (owner
decision). The live canary (Layer 2) still turns it on explicitly,
because a no-ad verdict only means something with it on, and records
`removeYouTubeVideoAds` in its report. The check runs the real pruning function offline against
`test/fixtures/youtube-player-response.json`, a sanitized, invented response shaped like
YouTube's. `adSlots` is removed and the other two ad fields stay. Streaming data, captions, video details,
playability and tracking stay byte-for-byte equal. With pruning off, or on a
different endpoint, the fixture stays intact.

Run it alone:

```powershell
cd "C:\Void Horizon"
npm run build
node --test out/test/unit/youtube-coverage.test.js
```

## Layer 2 — live canary (on demand, not in `npm test`)

```powershell
cd "C:\Void Horizon"
powershell -NoProfile -ExecutionPolicy Bypass -File ".\tools\canary\Invoke-YouTubeCanary.ps1"
```

**When to run it:** before a release, after filter-list updates, and after every
Electron runtime upgrade. It is a step in the Electron upgrade routine and the release
gate (`docs/RELEASE.md`, `docs/RC-CHECKLIST.md`, `CLAUDE.md`).

**Video list.** The canary plays `tools\canary\youtube-videos.txt`: 3–5 public videos
that usually carry ads. 🛑 **Owner gate:** the owner picks or approves the list and sets
`# approved-by-owner: YYYY-MM-DD`. Until then the script prints NOT RUN and exits 3.
Each video plays **once** per run for about 60 s, with a 5 s gap between videos.
There is no rapid repeat.

**Isolation (mandatory).**

- The PowerShell script creates a new `%TEMP%\void-horizon-youtube-canary-*` profile and
  deletes it afterwards. It verifies the deletion and records it. The Electron side
  refuses any other directory, so it can never use the owner's profile, history,
  bookmarks, preferences or Shield exceptions. No preference, library or session store
  is opened.
- It never requests the single-instance lock, so it cannot hand anything to the
  owner's running VOID HORIZON. The script records the owner's main browser processes
  before and after the run and checks that they are unchanged.
- It is signed out. The report counts Google sign-in cookie names in the throwaway
  session before and after; it never reads their values. It never clicks a consent or
  sign-in button.
- **Audio is King:** the process runs with Chromium's `--mute-audio` and each tab is
  muted too. Nothing reaches the speakers or interrupts the owner's playback.
- Lists: by default it uses the installed browser's current verified downloaded lists,
  read only, the same lists the owner is browsing with. `-Lists Bundled` uses the
  bundled baseline. `-UpdateLists` first runs the production list updater, but only
  into the throwaway profile; the owner's cache is never written. Mode is Balanced
  (`-Mode Strict` is available). Layer 1 also runs on the exact lists in use and
  goes into the report.

**What it observes per video** (test-only automation in `test/youtube/canary.ts`; no
bridge or hook exists in release builds, and `out/test` is not packaged):

- the player's ad state once per second: the `ad-showing`/`ad-interrupting` marker on
  the player, visible player ad UI (skip button, ad badge, preview, overlay) and
  visible page ad slots. Only our own selector names are recorded;
- Horizon Shield's request log, through the policy pipeline's observer API. The
  canary registers no `webRequest` listener. Requests to known ad endpoints are
  counted as blocked or allowed. Examples are redacted to scheme, host and path, with
  no query string, fragment, credentials or cookies;
- whether the video really played: content seconds advanced outside ads, player state
  and the playability status word. If autoplay does not start within about 8 s, the
  canary presses Play once, as the owner would. It never seeks, skips or changes speed.

**Verdicts** (per video and overall):

| Verdict | Meaning |
| --- | --- |
| PASS | the video played at least 20 s of content and **no ad was observed during this run** |
| FAIL | an ad was observed; the reason names how (marker, player ad UI or page slot) and a screenshot is saved next to the JSON |
| INCONCLUSIVE | consent page, sign-in/bot check, video unavailable, player did not start or advance, or a network error. **Never counted as PASS** |

Overall is FAIL if any video failed, PASS only if every video passed, otherwise
INCONCLUSIVE. **A PASS means "no ad seen in N plays", never "all ads are blocked".**
Ads are served unpredictably. A run with no ads can simply mean none were scheduled.

**Output.** `test-results\youtube-canary\<date>_<time>.json` (git-ignored) has the full
redacted evidence. Each run appends one row to the run log below: date, label,
build/commit, app and Electron version, engine version, list versions and origin,
last list update time, and the verdict counts. It never records video titles, the
owner's history or account data. Exit codes: 0 PASS, 1 FAIL, 2 INCONCLUSIVE,
3 could not run.

**On FAIL.** The script updates the lists (throwaway profile only) and reruns once,
recording both rows (`-NoRerun` turns this off). If it still fails, log a Bug
Tracker entry classified as a **filter gap / upstream**, unless the evidence shows our
code is at fault. Attach the redacted JSON excerpt and the screenshot. Never weaken
Shield or add a broad exception to make the canary pass.

**Android (GeckoView).** Not applicable to this repository, which is the Windows
Electron desktop browser. The Android canary, its debug/canary build variant and its
release-APK absence check belong to the Android project: **NOT RUN here**.

## First recorded run — 2026-10-27 (automated)

- Owner approved the five-video list in the session on 2026-10-27 (`approved-by-owner: 2026-10-27`).
- Windows 11 Pro 10.0.26300, app 0.1.1 / Electron 45.0.0, `@ghostery/adblocker` 2.20.1,
  Balanced, the installed browser's downloaded lists (all 202610271750, updated
  2026-10-27 18:00 UTC), read only. Commit `e40c6f7` plus the uncommitted approved
  list and routine docs (`+dirty`).
- **5 PASS / 0 FAIL / 0 INCONCLUSIVE.** Every video autoplayed and advanced about 61 s of
  content with no ad marker, ad UI or visible page ad slot. Shield blocked 9–11 requests
  per video, including `googleads.g.doubleclick.net/pagead/id`,
  `static.doubleclick.net/instream/ad_status.js`, `/ptracking` and (4 of 5)
  `/pagead/viewthroughconversion/[id]`. **No ad-endpoint request was allowed.** Layer 1
  on the same lists: no lost case, no scriptlets.
- Isolation: throwaway profile deleted (verified), zero Google sign-in cookies before and
  after, muted, no single-instance lock request. **The owner's VOID HORIZON was not running
  during this run**, so the "browser open" isolation case is **NOT RUN**. The
  process-snapshot query was checked separately on a live process.
- Label: **automated**. The owner did not watch this run.

## Owner-confirmed run — 2026-10-27 18:52 UTC

- Same build/runtime/lists, commit `ddbbd0a` (clean). The owner's installed VOID HORIZON
  **was open**: its main process (same PID and start time) was unchanged before and after.
  The throwaway profile was deleted, there were zero sign-in cookies before and after,
  and no lock request was made. This closes the "browser open" isolation case.
- **5 PASS / 0 FAIL / 0 INCONCLUSIVE.** Each video autoplayed for about 61 s; Shield blocked 9–11 requests
  per video; no ad-endpoint request was allowed.
- The owner watched the whole run and confirmed that all five verdicts matched what they saw:
  no ads, every video played. The script recorded the row as *automated*. After that
  confirmation, its label was changed to **owner-confirmed**. The git-ignored JSON
  (`2026-10-27_184651.json`) keeps the script's original label.
- Still a sample, not a guarantee: no ad seen in 5 plays.

## Run log

Labels: *automated* (script verdict only), *manual* (a person watched),
*owner-confirmed* (the owner watched and agreed with the verdicts).

| Date (UTC) | Label | Commit | App / runtime | Engine | Mode | Lists (version, origin) | Lists updated | PASS | FAIL | INCONCLUSIVE | Overall | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-10-27 18:30 | automated | e40c6f7+dirty | 0.1.1 / Electron 45.0.0 | @ghostery/adblocker 2.20.1 | balanced | EasyList 202610271750 (downloaded); EasyPrivacy 202610271750 (downloaded); Fanboy's Annoyance List 202610271750 (downloaded) | 2026-10-27T18:00:10.706Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-10-27 18:52 | owner-confirmed | ddbbd0a | 0.1.1 / Electron 45.0.0 | @ghostery/adblocker 2.20.1 | balanced | EasyList 202610271750 (downloaded); EasyPrivacy 202610271750 (downloaded); Fanboy's Annoyance List 202610271750 (downloaded) | 2026-10-27T18:00:10.706Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser running, untouched; profile deleted; owner watched all five: no ads, all played (confirmed in session) |
| 2026-10-27 19:42 | automated | 1cb2834 | 0.1.1 / Electron 45.0.0 | @ghostery/adblocker 2.20.1 | balanced | EasyList 202610271750 (downloaded); EasyPrivacy 202610271750 (downloaded); Fanboy's Annoyance List 202610271750 (downloaded) | 2026-10-27T18:00:10.706Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; candidate rc2-0-1-1-2026-10-27 (app code = 16b22f1) |
| 2026-10-27 20:45 | automated | 8639f47 | 0.1.2 / Electron 45.0.0 | @ghostery/adblocker 2.20.1 | balanced | EasyList 202610271750 (downloaded); EasyPrivacy 202610271750 (downloaded); Fanboy's Annoyance List 202610271750 (downloaded) | 2026-10-27T18:00:10.706Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser running, untouched; profile deleted; candidate rc-0-1-2-2026-10-27 (8639f47) |
| 2026-10-27 23:41 | automated | e19b89a | 0.1.3 / Electron 45.0.0 | @ghostery/adblocker 2.20.1 | balanced | EasyList 202610271750 (downloaded); EasyPrivacy 202610271750 (downloaded); Fanboy's Annoyance List 202610271750 (downloaded) | 2026-10-27T18:00:10.706Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; candidate rc-0-1-3-2026-10-27 (e19b89a) |
| 2026-10-28 12:01 | automated | 7572946 | 0.1.4 / Electron 45.0.0 | @ghostery/adblocker 2.20.1 | balanced | EasyList 202610271750 (downloaded); EasyPrivacy 202610271750 (downloaded); Fanboy's Annoyance List 202610271750 (downloaded) | 2026-10-27T18:00:10.706Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; row recorded after the BUG-119 fix from this run's own evidence |
| 2026-10-28 13:51 | automated | 0930ef7+dirty | 0.1.4 / Electron 45.0.0 | @ghostery/adblocker 2.20.1 | balanced | EasyList 202610271750 (downloaded); EasyPrivacy 202610271750 (downloaded); Fanboy's Annoyance List 202610271750 (downloaded) | 2026-10-27T18:00:10.706Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-10-28 14:18 | automated | 65aa2a3 | 0.1.5 / Electron 45.0.0 | @ghostery/adblocker 2.20.1 | balanced | EasyList 202610271750 (downloaded); EasyPrivacy 202610271750 (downloaded); Fanboy's Annoyance List 202610271750 (downloaded) | 2026-10-27T18:00:10.706Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-10-28 18:00 | automated | 9cb231a | 0.1.6 / Electron 45.0.0 | @ghostery/adblocker 2.20.1 | balanced | EasyList 202610271750 (downloaded); EasyPrivacy 202610271750 (downloaded); Fanboy's Annoyance List 202610271750 (downloaded) | 2026-10-27T18:00:10.706Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.6 candidate rc-0-1-6-2026-10-28; source 905/905, repeated gates 20/20, packaged 84/84, E2E 6/6 |
| 2026-10-28 20:23 | automated | befc973 | 0.1.7 / Electron 45.0.0 | @ghostery/adblocker 2.20.1 | balanced | EasyList 202610281906 (downloaded); EasyPrivacy 202610281906 (downloaded); Fanboy's Annoyance List 202610281906 (downloaded) | 2026-10-28T19:17:05.600Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.7 candidate rc-0-1-7-2026-10-28; befc973; source 912, package 91, repeated groups 20 and E2E 6 PASS; prepublication release check |
| 2026-10-28 23:30 | automated | 86f1083 | 0.1.8 / Electron 45.0.0 | @ghostery/adblocker 2.20.1 | balanced | EasyList 202610281906 (downloaded); EasyPrivacy 202610281906 (downloaded); Fanboy's Annoyance List 202610281906 (downloaded) | 2026-10-28T19:17:05.600Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.8 candidate rc2-0-1-8-2026-10-28; 86f1083; source 914, package 91, repeated groups 20 and E2E 6 PASS; prepublication release check |
| 2026-10-31 19:40 | automated | 1913e4a | 0.1.9 / Electron 45.0.0 | @ghostery/adblocker 2.20.1 | strict | EasyList 202610310225 (downloaded); EasyPrivacy 202610310221 (downloaded); Fanboy's Annoyance List 202610310217 (downloaded) | 2026-10-31T02:29:29.383Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.9 rc-0-1-9-2026-10-31; experimental video-ad removal opted in; signed out; owner source on/off accepted |
| 2026-11-01 18:43 | automated | fe22321+dirty | 0.1.9 / Electron 45.0.0 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611010335 (downloaded); EasyPrivacy 202611010338 (downloaded); Fanboy's Annoyance List 202611010338 (downloaded) | 2026-11-01T03:44:49.450Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; YT-1 complete retry after interrupted partial run; passive endpoint categories; signed out |
| 2026-11-02 01:34 | automated | 26d29ec | 0.1.10 / Electron 45.0.0 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611010335 (downloaded); EasyPrivacy 202611010338 (downloaded); Fanboy's Annoyance List 202611010338 (downloaded) | 2026-11-01T03:44:49.450Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.10 latest daily-app candidate rc-0-1-10-2026-11-01; separate signed-out source canary |
| 2026-11-04 17:36 | automated | 18a9694 | 0.1.11 / Electron 45.0.0 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611040334 (downloaded); EasyPrivacy 202611040334 (downloaded); Fanboy's Annoyance List 202611040334 (downloaded) | 2026-11-04T03:44:59.132Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-11-04 18:11 | automated | 558d4b1 | 0.1.12 / Electron 45.2.2 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611040334 (downloaded); EasyPrivacy 202611040334 (downloaded); Fanboy's Annoyance List 202611040334 (downloaded) | 2026-11-04T03:44:59.132Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-11-04 20:33 | automated | 3e40e54 | 0.1.13 / Electron 45.2.2 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611040334 (downloaded); EasyPrivacy 202611040334 (downloaded); Fanboy's Annoyance List 202611040334 (downloaded) | 2026-11-04T03:44:59.132Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-11-08 01:48 | automated | 07bab02+dirty | 0.1.14 / Electron 45.2.2 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611070147 (downloaded); EasyPrivacy 202611070158 (downloaded); Fanboy's Annoyance List 202611070204 (downloaded) | 2026-11-07T02:06:29.937Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-11-10 18:40 | automated | f1e30a4 | 0.1.15 / Electron 45.2.3 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611101726 (downloaded); EasyPrivacy 202611101726 (downloaded); Fanboy's Annoyance List 202611101734 (downloaded) | 2026-11-10T17:38:08.978Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-11-11 00:17 | automated | 368b96f | 0.1.16 / Electron 45.3.0 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611101726 (downloaded); EasyPrivacy 202611101726 (downloaded); Fanboy's Annoyance List 202611101734 (downloaded) | 2026-11-10T17:38:08.978Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-11-13 13:54 | automated | ffb393d | 0.1.17 / Electron 45.3.2 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611121919 (downloaded); EasyPrivacy 202611121919 (downloaded); Fanboy's Annoyance List 202611121919 (downloaded) | 2026-11-12T19:34:24.691Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-11-16 13:33 | automated | 4bc6ee6 | 0.1.18 / Electron 45.3.3 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611151458 (downloaded); EasyPrivacy 202611151448 (downloaded); Fanboy's Annoyance List 202611151458 (downloaded) | 2026-11-15T15:04:24.008Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-11-17 02:32 | automated | 3a60329 | 0.1.19 / Electron 45.3.3 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611161819 (downloaded); EasyPrivacy 202611161819 (downloaded); Fanboy's Annoyance List 202611161819 (downloaded) | 2026-11-16T18:30:15.002Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-11-17 20:26 | automated | 2d0d805 | 0.1.20 / Electron 45.3.4 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611161819 (downloaded); EasyPrivacy 202611161819 (downloaded); Fanboy's Annoyance List 202611161819 (downloaded) | 2026-11-16T18:30:15.002Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-11-19 14:43 | automated | f0e7d01 | 0.1.21 / Electron 45.4.1 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611182028 (downloaded); EasyPrivacy 202611182023 (downloaded); Fanboy's Annoyance List 202611182028 (downloaded) | 2026-11-18T20:33:06.303Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-11-23 21:35 | automated | 8763ef6+dirty | 0.1.21 / Electron 45.4.1 | @ghostery/adblocker 2.20.1 | balanced | EasyList 202611232117 (bundled); EasyPrivacy 202611232117 (bundled); Fanboy's Annoyance List 202611232117 (bundled) | bundled | 5 | 0 | 0 | **PASS** | lists: bundled; owner browser not running; profile deleted; bundled baseline refresh 202611232117 (branch claude/filter-baseline-2026-11-23) |
| 2026-11-23 21:41 | automated | 8763ef6+dirty | 0.1.21 / Electron 45.4.1 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611232117 (bundled); EasyPrivacy 202611232117 (bundled); Fanboy's Annoyance List 202611232117 (bundled) | bundled | 5 | 0 | 0 | **PASS** | lists: bundled; owner browser not running; profile deleted; bundled baseline refresh 202611232117 (branch claude/filter-baseline-2026-11-23) |
| 2026-11-23 22:08 | automated | 62e8f40 | 0.1.22 / Electron 45.4.1 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611232117 (bundled); EasyPrivacy 202611232117 (bundled); Fanboy's Annoyance List 202611232117 (bundled) | 2026-11-23T00:21:31.236Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.22 candidate rc-0-1-22-2026-11-23 |
| 2026-11-24 19:14 | automated | e443457 | 0.1.23 / Electron 45.4.1 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611240120 (downloaded); EasyPrivacy 202611240111 (downloaded); Fanboy's Annoyance List 202611240111 (downloaded) | 2026-11-24T01:23:26.541Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-11-24 22:29 | automated | ae830f4 | 0.1.24 / Electron 45.5.0 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611240120 (downloaded); EasyPrivacy 202611240111 (downloaded); Fanboy's Annoyance List 202611240111 (downloaded) | 2026-11-24T01:23:26.541Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-11-28 17:30 | automated | 46f209a | 0.1.24 / Electron 45.5.0 | @ghostery/adblocker 2.20.1 | balanced | EasyList 202611232117 (bundled); EasyPrivacy 202611232117 (bundled); Fanboy's Annoyance List 202611232117 (bundled); uBlock filters 202611281629 (bundled) | bundled | 5 | 0 | 0 | **PASS** | lists: bundled; owner browser not running; profile deleted; BUG-143 part 2: uBlock filters added |
| 2026-11-28 17:36 | automated | 46f209a+dirty | 0.1.24 / Electron 45.5.0 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611232117 (bundled); EasyPrivacy 202611232117 (bundled); Fanboy's Annoyance List 202611232117 (bundled); uBlock filters 202611281629 (bundled) | bundled | 5 | 0 | 0 | **PASS** | lists: bundled; owner browser not running; profile deleted; BUG-143 part 2: uBlock filters added |
| 2026-11-28 20:15 | automated | 08aeeb3 | 0.1.25 / Electron 45.5.0 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611281502 (downloaded); EasyPrivacy 202611281502 (downloaded); Fanboy's Annoyance List 202611281503 (downloaded); uBlock filters 202611281629 (bundled) | 2026-11-28T15:09:07.917Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.25 candidate rc-0-1-25-2026-11-28 |
| 2026-11-30 01:21 | automated | ef22ca6 | 0.1.26 / Electron 45.5.0 | @ghostery/adblocker 2.20.1 | strict | EasyList 202611291551 (downloaded); EasyPrivacy 202611291551 (downloaded); Fanboy's Annoyance List 202611291611 (downloaded); uBlock filters 202611291435 (downloaded) | 2026-11-29T16:12:09.834Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.26 candidate rc-0-1-26-2026-11-29 (time in UTC; 17:21 local) |
| 2026-12-02 15:31 | automated | f4c741c | 0.1.26 / Electron 45.6.0 | @ghostery/adblocker 2.20.1 | strict | EasyList 202612012054 (downloaded); EasyPrivacy 202612012054 (downloaded); Fanboy's Annoyance List 202612012103 (downloaded); uBlock filters 202612012040 (downloaded) | 2026-12-01T21:07:33.756Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.26 candidate rc-0-1-26-2026-12-02 on Electron 45.6.0 (time in UTC; 07:31 local) |
| 2026-12-02 17:16 | automated | d728bea | 0.1.27 / Electron 45.6.0 | @ghostery/adblocker 2.20.1 | strict | EasyList 202612012054 (downloaded); EasyPrivacy 202612012054 (downloaded); Fanboy's Annoyance List 202612012103 (downloaded); uBlock filters 202612012040 (downloaded) | 2026-12-01T21:07:33.756Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.27 candidate rc-0-1-27-2026-12-02 (time in UTC; 09:16 local) |
| 2026-12-05 17:30 | automated | 4c5d84f | 0.1.28 / Electron 45.6.1 | @ghostery/adblocker 2.20.1 | strict | EasyList 202612050509 (downloaded); EasyPrivacy 202612050509 (downloaded); Fanboy's Annoyance List 202612050509 (downloaded); uBlock filters 202612050434 (downloaded) | 2026-12-05T05:19:19.085Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-12-09 00:23 | automated | f8f52d3 | 0.1.29 / Electron 45.6.2 | @ghostery/adblocker 2.20.1 | strict | EasyList 202612071841 (downloaded); EasyPrivacy 202612071836 (downloaded); Fanboy's Annoyance List 202612071836 (downloaded); uBlock filters 202612071532 (downloaded) | 2026-12-07T18:46:45.106Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.29 candidate rc-0-1-29-2026-12-08 on Electron 45.6.2 (time in UTC; 16:23 local Dec 8) |
| 2026-12-13 22:15 | automated | 610f827 | 0.1.29 / Electron 45.7.0 | @ghostery/adblocker 2.20.1 | strict | EasyList 202612130423 (downloaded); EasyPrivacy 202612130423 (downloaded); Fanboy's Annoyance List 202612130423 (downloaded); uBlock filters 202612130430 (downloaded) | 2026-12-13T04:35:07.340Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; Electron 45.7.0 upgrade |
| 2026-12-13 22:52 | automated | 774ba9a | 0.1.30 / Electron 45.7.0 | @ghostery/adblocker 2.20.1 | strict | EasyList 202612130423 (downloaded); EasyPrivacy 202612130423 (downloaded); Fanboy's Annoyance List 202612130423 (downloaded); uBlock filters 202612130430 (downloaded) | 2026-12-13T04:35:07.340Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.30 candidate rc-0-1-30-2026-12-13 on Electron 45.7.0 |
| 2026-12-16 21:05 | automated | 033207c | 0.1.31 / Electron 45.8.0 | @ghostery/adblocker 2.20.1 | strict | EasyList 202612160459 (downloaded); EasyPrivacy 202612160459 (downloaded); Fanboy's Annoyance List 202612160510 (downloaded); uBlock filters 202612151904 (downloaded) | 2026-12-16T05:11:56.711Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
| 2026-12-18 05:07 | automated | 4421448 | 0.1.32 / Electron 45.8.2 | @ghostery/adblocker 2.20.1 | strict | EasyList 202612171904 (downloaded); EasyPrivacy 202612171904 (downloaded); Fanboy's Annoyance List 202612171904 (downloaded); uBlock filters 202612171453 (downloaded) | 2026-12-17T19:12:33.901Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.32 candidate rc-0-1-32-2026-12-17 on Electron 45.8.2 (time in UTC; 21:07 local Dec 17) |
| 2026-12-18 15:59 | automated | 57959ff | 0.1.33 / Electron 45.8.2 | @ghostery/adblocker 2.20.1 | strict | EasyList 202612171904 (downloaded); EasyPrivacy 202612171904 (downloaded); Fanboy's Annoyance List 202612171904 (downloaded); uBlock filters 202612171453 (downloaded) | 2026-12-17T19:12:33.901Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.33 candidate rc-0-1-33-2026-12-18 on Electron 45.8.2 (time in UTC; 07:59 local Dec 18) |
| 2026-12-18 21:08 | automated | d5af4e8 | 0.1.34 / Electron 45.8.2 | @ghostery/adblocker 2.20.1 | strict | EasyList 202612171904 (downloaded); EasyPrivacy 202612171904 (downloaded); Fanboy's Annoyance List 202612171904 (downloaded); uBlock filters 202612171453 (downloaded) | 2026-12-17T19:12:33.901Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.34 candidate rc-0-1-34-2026-12-18 on Electron 45.8.2 (time in UTC; 13:08 local Dec 18) |
| 2026-12-19 03:54 | automated | be889e8 | 0.1.35 / Electron 45.8.2 | @ghostery/adblocker 2.20.1 | strict | EasyList 202612190305 (downloaded); EasyPrivacy 202612190305 (downloaded); Fanboy's Annoyance List 202612190305 (downloaded); uBlock filters 202612190039 (downloaded) | 2026-12-19T03:13:32.134Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.35 candidate rc-0-1-35-2026-12-18 on Electron 45.8.2 (time in UTC; 19:54 local Dec 18) |
| 2026-12-22 18:01 | automated | b8cf8e9 | 0.1.36 / Electron 45.8.2 | @ghostery/adblocker 2.20.1 | strict | EasyList 202612221655 (downloaded); EasyPrivacy 202612221702 (downloaded); Fanboy's Annoyance List 202612221655 (downloaded); uBlock filters 202612221550 (downloaded) | 2026-12-22T17:05:14.180Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted; 0.1.36 candidate rc-0-1-36-2026-12-22 on Electron 45.8.2 (time in UTC; 10:01 local Dec 22) |
| 2026-12-22 18:48 | automated | 2361fac | 0.1.37 / Electron 45.8.2 | @ghostery/adblocker 2.20.1 | strict | EasyList 202612221655 (downloaded); EasyPrivacy 202612221702 (downloaded); Fanboy's Annoyance List 202612221655 (downloaded); uBlock filters 202612221550 (downloaded) | 2026-12-22T17:05:14.180Z | 5 | 0 | 0 | **PASS** | lists: owner-cache; owner browser not running; profile deleted |
