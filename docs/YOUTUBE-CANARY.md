# YouTube ad regression checks (Horizon Shield)

Goal: learn that YouTube ads are getting through **before** the owner sees one.
Two layers. Neither one claims that all YouTube ads are blocked.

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
the `adPlacements`, `playerAds` and `adSlots` arrays, on the initial data, `JSON.parse`,
and the exact `/youtubei/v1/player` and `/youtubei/v1/next` responses. It is on only
while EasyList is active. The check confirms that EasyList, the gate, is active in
every evaluated engine. It then runs the real pruning function offline against
`test/fixtures/youtube-player-response.json`, a sanitized, invented response shaped like
YouTube's. The ad fields are removed. Streaming data, captions, video details,
playability and tracking stay byte-for-byte equal. With pruning off, or on a
different endpoint, the fixture stays intact.

Run it alone:

```powershell
cd "C:\Void Horizon"
npm run build
node --test out/test/unit/youtube-coverage.test.js
```
