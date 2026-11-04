# YouTube compatibility slices — Brave comparison

Date: 2026-11-01. Starting HEAD: `25d83aa`, app 0.1.9, Electron 45.0.0,
Ghostery 2.20.1. This work follows BUG-128; it does not close the intermittent
signed-in refusal or change the default-off experimental setting. The gated
October 31 candidate remains immutable and unpublished by this work.

## Decision

Retain Ghostery and the existing single-owner policy pipeline. Investigate a
small, fixed, locally authored YouTube compatibility layer before considering
an engine replacement. Ghostery can represent scriptlet resources, but Horizon
Shield deliberately loads none and drops engine script output. Adding a list or
replacing the rule matcher alone would not provide the missing page behaviors.

No downloaded source in this investigation is executed, bundled or installed as
a filter subscription. No production source, preferences schema, dependency,
profile, playback control or browser security flag changes in YT-1.

## Reproducible YT-1 evidence

```powershell
cd "C:\Void Horizon"
npm run build
node out/test/youtube/parity-audit.js
node out/test/youtube/parity-audit.js --verify-upstream
node --test out/test/unit/youtube-parity.test.js
```

The first audit is offline. The second fetches seven fixed commit URLs from
`raw.githubusercontent.com`, without credentials or redirects, with a 20-second
timeout per source and a 2 MiB streaming limit. It verifies SHA-256 before strict
UTF-8 decoding. It never evaluates source text. There are no retries, automatic
updates, owner-cache writes or arbitrary URL arguments. A failed fetch/hash check
exits nonzero and writes no new report; an older report's date remains historical.
Reports are ignored `test-results/youtube-parity-offline.json` and
`youtube-parity-upstream.json`. Source bodies are not retained in these reports.

Pins and byte hashes live in `test/youtube/parity-upstream.ts`:

| Repository | Revision | Inspected inputs |
| --- | --- | --- |
| brave/adblock-resources | `6da9b247c3368baa8b4f24cd02046e18702a6527` | Default list catalog, SABR resource |
| uBlockOrigin/uAssets | `c98eed42249992fa339ade8952b6d24e52af46a6` | Main filters, quick fixes |
| brave/adblock-lists | `544b8275c5947b3f4a819007216cd776ef98724e` | Unbreak and Brave-specific rules |
| brave/brave-core | `cc92146ef17860a4511f7de658b078128dbaad53` (`v1.98.63`) | Renderer document-start integration matching the owner's displayed build |

The source inventory counts **textually active and commented scriptlet names
separately**. It reports preprocessor directives without evaluating them. It does
not resolve aliases, dependencies, exception precedence, capability guards or
Brave's built component contents. These are reproducible research inputs, not
proof of the effective rules in the owner's installed Brave.

Repository license labels describe these research inputs, not permission to copy
every dependency. uAssets declares GPL-3.0; the inspected Brave repositories
declare MPL-2.0. Before reusing any body, review the individual file, dependencies,
notices and distribution obligations. No upstream scriptlet bodies are copied
into this slice.

## Capability comparison

| Behavior | VOID HORIZON today | Upstream research and next decision |
| --- | --- | --- |
| Cancel matched requests and hide sponsored elements | Existing network/CSS protection | Retain; no broad media/API blocks |
| Initial player data | Recognized `ytInitialPlayerResponse` and parsed objects | Existing early hook is the foundation |
| `/youtubei/v1/player` and `/next` JSON | Response.json and native JSON-XHR; text parsed with the hooked JSON.parse can also qualify | Preserve native semantics and policy gating |
| Response text consumed without the hooked JSON.parse | Text remains intact | Text-response rules exist upstream; candidate YT-2 boundary |
| `get_watch`, navigation `resolve_url`, playlist response reads | No endpoint-specific Response.json coverage; nested prefetch shapes also need investigation | Upstream targets additional routes; observe which actually occur |
| Enforcement and player-context workarounds | No matching compatibility layer | Candidate YT-3 only after isolation evidence |
| SABR backoff/resource workaround | Not implemented | Resource exists, but its invocation is commented in the inspected Brave lists; do not treat as deployed proof |
| Arbitrary downloaded scriptlets | Deliberately disabled | Keep disabled; review fixed behavior names and bounded data only |

The synthetic audit invokes the real production pruning function. It establishes
supported JSON pruning and unchanged response text/additional endpoint boundaries.
It does **not** establish that every text response bypasses the global JSON.parse
hook, that these routes caused BUG-128, that a signed-in account received these
shapes, or that all ads were prevented. The additional shapes are already documented
coverage limits, not newly reproduced product defects.

## Aggregate endpoint diagnostics

The existing test-only canary now includes `videos[].requests.playerPaths`.
Its existing policy-pipeline observer supplies requests; no additional webRequest
listener, debugger connection, preload, response rewrite or page hook is installed.
Rows contain fixed surface/route/resource-type/action categories and counts capped
at 100,000. They contain no full URLs, query values, video/playlist identifiers,
headers, cookies, body text or account information. Unknown hosts/routes/actions
are excluded; unknown resource types become `other`. Counts reset per video.

This observes **request decisions**, not response consumption: an allowed player
request does not prove fetch versus XHR, `.text()` versus `.json()`, cache use,
successful response delivery or which JSON shape was returned. `xhr` is Electron's
request category and is not a reliable distinction between JavaScript transports.
No per-path ad-prevention claim is inferred. All new modules are under `test/`;
the production package allowlist excludes them.

Native fixture coverage maps only the exact test fixture origin into a synthetic
YouTube category and verifies the observer sees actual player requests while an
existing ad-break rule still prevents server receipt. No localhost mapping exists
in the live classifier or production application.

## Owner comparison — results and remaining limits

Owner screenshots `Screenshot 2026-11-01 095901.png` and
`Screenshot 2026-11-01 100019.png` establish this partial baseline (images remain
outside the repository):

- About: Brave **1.98.63**, official 64-bit build; Chromium **156.0.8078.80**;
  the About page says up to date. This is observed UI, not an independent runtime
  currentness audit.
- Visible enabled extras: Cookie notice blocker (EasyList Cookie), Mobile app
  promo blocker (Fanboy's Mobile Notifications).
- Visible unchecked extras: Annoying distractions, AI suggestions, Newsletter
  popup, Social media, YouTube Shorts, Playables, mobile recommendations,
  autodubbed videos and end-video elements. The list extends below the screenshot;
  this is not an inventory of every enabled list.
- Follow-up `Screenshot 2026-11-01 100146.png` plus the owner's "No ads on startup"
  report establishes one owner-confirmed signed-in Brave startup attempt with no
  ad observed. The capture shows normal video content and a signed-in account menu.
  No account name/email, video ID/title or screenshot body is copied into the repo.
  This manual owner-selected video does not change the automated approved list.
- Follow-up `Screenshot 2026-11-01 104332.png` and "Regular youtube... normal
  blocking" establish the owner's reported regular YouTube/normal-blocking
  configuration. The capture shows normal content; the Shields popover is blank,
  so its exact Standard/Aggressive label is not independently readable. Do not
  copy the visible search text, video details or screenshot body into the repo.
- Actual component versions, lower-list/custom entries, other extensions,
  repeated/mid-roll results and the paired current-source VOID HORIZON comparison
  remain unknown. Do not infer which rule caused the no-ad outcome from one attempt.

November 1 10:51–10:52 VOID HORIZON follow-up:

| Choice | Owner evidence | Outcome |
| --- | --- | --- |
| EasyList reported On; experimental removal Off | `Screenshot 2026-11-01 105133.png`; unchecked choice, Strict, Shield On, third-party cookie blocking checked/active since launch | Sponsored pre-roll visibly playing at 0:02 / 0:15 |
| EasyList reported On; experimental removal On | `Screenshot 2026-11-01 105219.png`; checked choice and same visible mode/cookie settings | YouTube ad-blocker refusal replaces content |

This is a recurrence of BUG-128, now **Investigating**. The screenshots show the
same watch address within the VOID comparison; neither its identifier nor title
is retained here. The task context is the requested signed-in normal comparison.
The owner subsequently confirms normal `npm start` with no `--bug128-pruning`
argument and a page reload after each checkbox change. Exact binary/version hashes
and list bytes were not independently captured. The Brave and VOID captures
do not establish a matched same-video cross-browser experiment. October 31 On
successes remain historical; today's signed-out canary does not reproduce this
signed-in refusal. No screenshot/account/payload data is copied into the repo.

**Priority change:** perform refusal isolation (YT-2a) before response-text or
additional-route expansion. This evidence links the refusal to the enabled
configuration in this attempt; it does not identify a sufficient field/hook cause.
Third-party-cookie blocking is a recorded variable, not an established cause.

YT-2a's bounded implementation target is a developer-only matrix of fixed pruning
field groups and initial/global versus response surfaces. It must retain the
current origin/ownership/site-Off checks and expose no arbitrary script or path
input. Keep full Off and current full On as controls, hold lists/cookie policy
constant, and preserve native response semantics and started audio. Only enum
choices and aggregate mutation counts may leave the page, never player payloads,
tokens or account data. Verify with synthetic/native fixtures before any owner
run. Use repeated explicit owner reload comparisons on the existing signed-in
source session; do not retry fresh Google sign-in (BUG-129). An upstream
request-context workaround needs a separate reviewed candidate and acceptance.

Brave Standard/Aggressive and VOID HORIZON Balanced/Strict are different policies,
not equivalent mode names. Record actual lists and settings for each comparison.

The renderer pin now resolves the official `v1.98.63` tag to the revision above;
its document-start callback is present. Other pins are upstream research inputs,
not a claim that the owner's separately updated components contain those bytes.

Use the existing signed-in normal source profile. Do not sign out, copy cookies or
profiles, import Brave data, or retry fresh Google authentication to satisfy this
check (BUG-129). The normal browser saves ordinary browsing state as usual; this
is an owner manual comparison, not the isolated canary. The source browser must
be started normally without `--bug128-pruning` overrides. The current canary still
cannot attach to that normal owner session, so its aggregate counts are separate
signed-out evidence unless an owner-created diagnostic session actually signs in.

1. Record Brave version, effective component versions, Shields ads/tracker mode,
   enabled/custom lists and other blockers. Record Premium as yes/no/unknown; a
   Premium no-ad result is not a blocking control. Do not record account identity.
2. In Brave, play the existing owner-approved videos from
   `tools/canary/youtube-videos.txt`. Record ads, refusals, startup delay and content
   playback separately. Do not change the approved list without the owner.
3. In normal source VOID HORIZON (`npm start`), confirm the same account is signed
   in, EasyList stays on, and the intended Balanced/Strict mode. Compare experimental
   removal Off and On with explicit owner reloads; record order and results. Do not
   change this setting while relying on consumed data to reconstruct itself.
4. Repeat comparisons on the fixed list bytes; note time/order because account
   experiments and ad scheduling can vary. No ad in one play is not causal proof.
5. If a specific route/consumer remains ambiguous, design a separately reviewed
   bounded probe for that question. Do not export a HAR, cookies, tokens or player
   response bodies as a shortcut. A signed-out probe cannot close the signed-in gate.

For separate signed-out endpoint evidence (opens a visible, muted temporary window):

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ".\tools\canary\Invoke-YouTubeCanary.ps1" -Mode Strict -NoRerun
```

Do not count this manual checklist as run merely because the audit or fixture passed.

## YT-2a refusal isolation

Tooling implemented; **refusal isolation still open** (see owner results below). No
default, schema, list or cookie
changes. Without the flag the same fields are removed on the same surfaces, and
packaged builds ignore the flag. The only added production work is one more
synchronous preload query on approved player origins, which answers null.

`npm start -- --bug128-variant=<arm>` selects one fixed arm:

| Arm | Removes |
| --- | --- |
| `full` | Current On control, with reporting |
| `field-placements` / `field-player-ads` / `field-ad-slots` | Only `adPlacements` / `playerAds` / `adSlots`, on every surface |
| `surface-initial` | All three fields, only through `ytInitialPlayerResponse` |
| `surface-parse` | All three fields, only through the hooked `JSON.parse` |
| `surface-response` | All three fields, only through exact-endpoint `Response.json` and JSON-XHR |

Every arm installs the same page hooks, and the existing origin, top-frame,
ownership, site-Off and unprotected gates still apply. The checkbox still decides
whether anything is removed, so **unchecked is the full Off control** on any arm.
This also means the November 1 Off attempt already had the hooks installed and
showed an ad instead of a refusal. In that single attempt hook presence alone was
not sufficient. It does not establish that removal alone is, and this refusal has
been intermittent.

Only fixed labels and validated integers leave the page, on stdout. Example shape:

```text
[BUG-128 diagnostic] page load variant=full removal=on
[BUG-128 diagnostic] variant=full removal=on removed: initial(adPlacements=1 playerAds=1 adSlots=1) parse(adPlacements=0 playerAds=0 adSlots=0) response(adPlacements=0 playerAds=0 adSlots=0)
```

Counts are cumulative per document and report removals, not ads seen or prevented.
A zero count means that surface did not qualify in that document; it does not prove
the page never consumed player data another way. `parse` also covers response text
that the page parses with the hooked `JSON.parse`. The aggregate counter cannot tell
those apart from other parsed data.

### Owner procedure

Use the existing signed-in source profile. Do not sign out (BUG-129). Hold lists,
Strict, third-party-cookie blocking and the chosen video constant. Close the source
browser between runs, so each arm starts fresh:

```powershell
npm start -- --bug128-variant=full
```

1. Run `full` with the checkbox on, explicitly reload one watch page and keep the
   terminal's `removed:` line. It shows which surfaces and fields actually qualify.
   Arms that would remove nothing for that page add no information.
2. Run the remaining arms, plus `full` and unchecked controls, at least three
   times each, in a shuffled order. Reload explicitly after the page settles.
3. Record per attempt: order, time, arm, the terminal lines, and ad, refusal and
   content playback **separately**. Ad scheduling and account experiments vary, so
   one play is not causal proof.

Reading the result: an arm that keeps refusing points at what it still removes; an
arm that plays without an ad is a candidate for repeated checks, not a fix. If `full`
stops refusing during the run, the comparison is inconclusive for that period and
must not be reported as a pass for any arm.

### Owner results

**Correction:** the owner confirms YouTube's ad-blocker warning never appeared in the
first `full` run. "Blocked at the start" meant the ad was blocked; a multiple-choice
answer recorded it as a refusal. **No YT-2a run has shown a refusal.** The last refusal
evidence is the 10:52 capture, from before this tooling.

**First `full` run, November 1 (exact times and video not recorded).** Ad blocked at
the start, no warning. The pasted terminal lines cover four page loads, three with
removal on at load:

| Surface | Removed per On load | Note |
| --- | --- | --- |
| `initial` | One each of `adPlacements`, `playerAds`, `adSlots` | Every On load |
| `parse` | Final counts 14, 8 and 14 of `adPlacements` and of `playerAds`; `adSlots` 0 | Keeps climbing after load |
| `response` | 0 | Every load |

The fourth load started with removal off, then the checkbox went on without a
reload: `initial` stayed 0 and `parse` removed one each. The outcome of that load
was not recorded.

`surface-response` removed nothing, so it is skipped for reload attempts. This covers
reloads only; in-page navigation to another video may reach that surface. The counts
do not establish what is being parsed, why it repeats, or that any removal causes the
refusal.

**Round 1, November 1 13:23–13:33 local (owner reports with screenshots; images stay
outside the repo).** Same video throughout. **Balanced** with EasyList and EasyPrivacy
is visible, and third-party cookie blocking is checked. Mostly one load per start:

| Order | Arm | Removed (final or last visible) | Owner-reported outcome |
| --- | --- | --- | --- |
| 1 | `surface-parse` | `initial` 0; `parse` `adPlacements`/`playerAds` 5, then 9 on a second load | Ad at startup that goes away after a few seconds |
| 2 | `field-ad-slots` | `initial` `adSlots` 1; nothing else | No startup ad; content visibly playing |
| 3 | `full`, checkbox off (control) | Nothing; two loads | "As expected"; ad queued at 0:00 in the capture |
| 4 | `surface-initial` | `initial` all three 1; `parse` 0 | No startup ad; content queued in the capture |
| 5 | `field-player-ads` | `initial` `playerAds` 1; `parse` `playerAds` 7 | Back-to-back ads |
| 6 | `field-placements` | `initial` `adPlacements` 1; `parse` `adPlacements` 7 | Back-to-back ads |
| 7 | `full` | `initial` all three 1; `parse` `adPlacements`/`playerAds` 2 at capture | No startup ad; content queued in the capture |

**Refusal isolation: inconclusive.** No run refused, including the closing `full`, so
this round says nothing about which arm avoids or triggers the refusal. Mode is an
uncontrolled difference: the November 1 10:51–10:52 refusal capture shows Strict and
this round shows Balanced. October 31 12:08 also shows Strict without a refusal, so Strict alone is
not established as sufficient, and passage of time remains another explanation.

**Ad-removal hypothesis, not a finding:** across these starts, the startup ad was
absent exactly when `adSlots` was removed from the initial player data (3 of 3 arms),
and present when it was not (4 of 4 arms). `field-ad-slots` achieved that with a single
removal, leaving the other two fields and all parsed data untouched. These are single
attempts on one video with variable ad scheduling. Two no-ad captures show content
queued at its start offset rather than playing, so later ads and full playback are
not established. Nothing here justifies changing the default or the shipped removal.

**Round 2, November 1 13:39–13:46 local (owner reports with screenshots).** Strict
visible, same video, one cold start and one page load per run:

| Order | Arm | Removed (last visible) | Owner-reported outcome |
| --- | --- | --- | --- |
| 1 | `field-ad-slots` | `initial` `adSlots` 1 | No startup ad |
| 2 | `full` | `initial` all three 1; `parse` two fields 3 | No startup ad |
| 3 | `field-ad-slots` | `initial` `adSlots` 1 | No startup ad |
| 4 | `full` | `initial` all three 1; `parse` two fields 6 | No startup ad |
| 5 | `full` | `initial` all three 1; `parse` two fields 6 | No startup ad |
| 6 | `field-ad-slots` | `initial` `adSlots` 1 | No startup ad |
| 7 | `full`, checkbox off (control) | Nothing | Sponsored ad playing at 0:02 / 0:30 |

**Refusal: did not reproduce**, so `full` and `field-ad-slots` still cannot be compared
against it. Strict alone is not sufficient to cause it on these cold starts.

**Ad hypothesis strengthened, still bounded.** Combining rounds 1 and 2, `field-ad-slots`
had no startup ad in 4 of 4 starts, `full` in 4 of 4 and the unchecked control showed an
ad in 2 of 2. Captures of content sit about one or two seconds past the start offset, so
they establish startup behavior only. Mid-rolls, other videos, other accounts and
longer playback remain untested.

**Untested variable: reload and in-session change.** The 10:52 capture followed an
Off-to-On change and reload in one session. (This note first also cited the first `full`
run, which is corrected above and had no refusal.) Round 2 had no reloads at all, and round 1 had a second load in only two runs, neither
with `adSlots` removed. Round 2 not including reloads came from the procedure given for
that round. October 31 12:08 On (normal start) also did not refuse. This pattern is
only a lead, because the refusal has been intermittent.

**Round 3, November 1 14:06–14:30 local (owner summary with terminal paste).** Strict
as set for round 2, same video as far as reported. The owner reports ads whenever the
checkbox was off and no ads when it was on, with no refusal reported. Per-load outcomes
were reported as that summary, not individually.

| Order | Arm | Page loads in the terminal |
| --- | --- | --- |
| 1 | `full` | Off, then 4 On |
| 2 | `field-ad-slots` | Off, then 3 On |
| 3 | `full` | Off with a live toggle on, then 3 On |
| 4 | `field-ad-slots` | Off, then 4 On |
| 5 | `field-ad-slots` | Off, then 4 On |
| 6 | `full` | Off, then 4 On |

Every run began Off, so the planned box-on-at-start sequence for orders 3 and 4 was not
exercised. An On load after a cold On start followed by reloads therefore remains
untested. Off-to-On reloads are covered, 11 On loads for each arm, without a refusal.

**The reload lead is not supported.** Reloading after Off-to-On did not trigger the
refusal in this round. The refusal has not reproduced in any of the three rounds, and
the condition that produced it is still unknown.

**Combined ad evidence, one video, startup only:** no startup ad in 15 of 15 On loads
for `field-ad-slots` and 15 of 15 for `full` across rounds 1–3, and ads on the Off loads.
Counts: `field-ad-slots` removes `adSlots` once per load and nothing from parsed data.
The first `full` run is not counted because its loads were not reported individually.
This does not establish mid-roll behavior,
other videos, or whether either arm changes refusal risk.

**Long-play follow-up, November 1 (owner-confirmed).** The owner reports one
20-minute session with `npm start -- --bug128-variant=field-ad-slots` and one with
`npm start -- --bug128-variant=full`. The experimental removal checkbox stayed on.
For each session: no pre-roll or mid-roll ad observed, no YouTube refusal warning,
and smooth playback. Exact times, video identity/differences, terminal counts,
list bytes and effective mode were not supplied for these sessions; Strict was
the requested procedure, not independently reconfirmed. No private identifiers
or screenshots are retained. These are two owner manual observations, separate
from synthetic fixtures. Neither arm reproduced the earlier refusal, so this
does not establish a refusal fix or justify changing defaults or shipped fields.

**15:30 follow-up (owner report and screenshot).** The player shows a spinner at
0:00 and an "Experiencing interruptions?" notice; the owner confirms this clears
and the video plays. Strict is visible in this capture. The checkbox and launch
arm are not visible, so neither is inferred. The owner reports comparable behavior
in Brave and no ads since this morning's YT slices. No new per-load counts or
delay duration were supplied. Record this as a transient startup wait followed by
successful playback, not a new refusal or persistent stall. Earlier explicit Off
control ads and the 10:52 refusal remain recorded. A deliberate YouTube ad-related
delay is the owner's interpretation; its cause is unverified. No video/account
identifiers or screenshot copies are retained.

**~16:00 long-play sessions (owner report and terminal paste).** One session per arm,
multiple videos, `removal=on` in both logs. Startup spinner and notice last a few seconds
and do not always recur on a reload of the same video; the owner did not split this by
session. No full refusal reported ("not the full block"). The owner looked it up and
attributes the wait to YouTube detecting ad blockers; source not supplied, cause unverified.
**The owner confirms no ads in either session**, watching some videos for 20–30 minutes (not
split by session). Mode, video counts and which session had waits were not supplied. With the earlier 20-minute runs, that is two long-play
sessions per arm with no ads and no refusal.

| Session | Page loads | `initial` per load | `parse` removals |
| --- | --- | --- | --- |
| `field-ad-slots` | 3 | `adSlots` 1 | `adSlots` 1, once |
| `full` (paste cut off) | 1 | none | climbs to 22 `adPlacements`, 22 `playerAds`, 2 `adSlots` |

How to read these: counts are cumulative per page load, polled each second, and a line
prints only when a count changes. Each count is one object that had the field removed. A
line is not a video. **The arms are not directly comparable:** `field-ad-slots` never touches
`adPlacements` or `playerAds`, so its zeros mean "left in place", not "absent". The sessions
also took different paths: three loads against one load with many in-page parses.
`adSlots` was far rarer than the other two fields in `full`'s parsed data. No ads under
`field-ad-slots` suggests removing `adSlots` may be enough, but with `adPlacements` and
`playerAds` left in place in unknown amounts this does not establish why. Since neither arm
has shown a refusal, this round cannot say which carries less refusal risk. The repeating
`parse` count stays unexplained.

**Refusal recurrence, November 2 05:12–05:16 local (owner screenshots and photo; images
stay outside the repo).** The owner reports the full refusal. One video in VOID HORIZON:

| Time | Removal checkbox | Blocked page / window | Visible outcome |
| --- | --- | --- | --- |
| 05:12:45 | Outside the capture | Outside the capture | YouTube's ad-blocker warning replaces content |
| 05:14:12 | Unchecked | 6 / 46 | Sponsored ad, 0:00 / 0:06 |
| 05:14:24 | Checked | 5 / 55 | Same warning |

Strict, Shield On for youtube.com and third-party cookie blocking are visible in both
panel captures. Visible list versions at 05:14:12: EasyList and EasyPrivacy 03:25 UTC,
Fanboy 03:42 UTC, all downloaded November 2. Between the last two captures the page
counter reset and the recommendations changed, so the page was loaded again. An explicit
reload is inferred from that, not reported. Installed `current` and its EXE read 0.1.10
at 05:19, with no VOID HORIZON process left to inspect. The running build is not confirmed.

**What this does and does not establish.** With unchanged visible settings, unchecked gave
an ad and checked gave the warning, the same pattern as November 1 10:51–10:52. That is one
pair. Removal has also run without a refusal on 15 of 15 counted On loads and in long-play
sessions, so another condition must differ, such as an account or YouTube state, the
video, list bytes or the build. Cookie blocking alone is not sufficient: it was on in the
unchecked capture, which showed no warning.

**Lead, not a finding:** the captured refusals (October 31 08:11 on installed 0.1.8,
November 1 10:52 on flagless `npm start`, and today) all came from runs without
`--bug128-variant`. No run with that flag has refused. Without an arm, the same code removes
the same fields, except that flagged runs also poll and print counts. Flagless October 31
12:08 did not refuse, so the time of day or YouTube's state may explain this instead.

**The Brave photo is not a blocking control.** At 05:16 its Shields panel shows Shields up
but **Allow all trackers & ads** with 0 blocked, on a different video, with content playing.
Fingerprinting and third-party cookie blocking are on. It shows playback with ads allowed,
which matches VOID HORIZON's unchecked result rather than contradicting the checked one.
Whether Brave refuses with ads blocked on this video is unknown. VOID's unchecked ad is
consistent with no Premium, which is not independently verified.

**Follow-up, by November 2 05:32 local (owner report; no screenshots or terminal lines
supplied).** The requested comparison ran after the warning had stopped: plain `npm start`,
`full` and `field-ad-slots` all had "ads blocked from the start, no refusal". Brave with ads
blocked, including Aggressive, also blocked ads with no refusal. Per-run details and the
Brave video were not reported individually. **Inconclusive for the refusal:** `full` did not
refuse, so the test modes cannot be compared, and this neither supports nor removes the
flag lead above. Brave ran after the warning cleared, so it does not show Brave avoids it.

**Timing lead, not a cause.** The owner notes a refusal on first use after hours away on two
mornings in a row, then normal playback minutes later. The records fit that shape:

| Refusal captured | Next recorded no-refusal playback | First use after idle? |
| --- | --- | --- |
| October 31 08:11 | October 31 12:02 | Not recorded |
| November 1 10:51–10:52 | November 1 13:23 | Owner reports yes |
| November 2 05:12–05:14 | By 05:32 | Owner reports yes |

Read-only checks on November 2:

- **Lists:** cached filter files were last written November 1 19:44, before the refusal,
  so a list update did not end it.
- **Overnight:** the owner reports VOID HORIZON was closed both nights, so staying open overnight
  is not required. The owner also calls about 05:00 "still night", so read this lead as hours
  away from YouTube rather than time of day.
- **Build, unresolved:** the owner recalls opening it at 05:19, while the first capture's clock
  reads 05:12:45. At 05:19:01 `update-started.json`, rewritten by each installed start, still read
  November 1 18:48, and `out/` still dated from 18:07, so neither an installed start nor `npm start`
  explains that window. No process remained to inspect. Which build showed the warning is unknown.
  Later values (05:25 `out/`, 05:28 and 05:42 installed starts) follow the refusal.
- **System:** Windows last booted November 1 15:11. A query for sleep/wake events returned none,
  which does not establish that the laptop stayed awake.
- **Repeat load:** one more page load 12 seconds later did not clear it on November 2.

What ends the warning is unknown: elapsed time, restarting, an ad having loaded, or YouTube's
own state. Each morning gives about one attempt, so do not treat one quiet morning as a fix.

### Player-data report (source runs with a test mode)

Any `--bug128-variant` run now also prints what player data said. Packaged builds and flagless
runs do no extra work. It reports fixed labels and integers only, plus a local clock time:

```text
[BUG-128 diagnostic] at=05:50:38 data: initial(OK=1) parse(OK=1 ERROR=2) response(OK=3) enforcement: initial=0 parse=2 response=0 warning=2s player=ERROR player-enforcement=yes
```

- `data:` counts each player-data object once by its status, on the first surface that saw it,
  before any removal and with the checkbox on or off. It may include other videos' data, such
  as previews, so a lone non-OK count is not proof about the video on screen.
- `enforcement:` counts objects with a key containing "enforcement" under the error screen or
  message renderers. The error-screen location comes from the canary's check; the message-renderer
  location is an unconfirmed guess. Neither is confirmed against a live refusal, so a zero is not
  proof of absence.
- `warning=` is seconds into the page when the warning became visible, or `none`.
- `player=` is the player's own status, read only once the warning is visible. `not-read` means no
  warning; `unreadable` means the read failed.

How to read a refusal:

| Report at the warning | Reading |
| --- | --- |
| Non-OK status or enforcement count in `data:` before the warning, and `player=` non-OK or enforced | Refusal most likely arrived in player data from YouTube |
| `data:` all OK, `player=OK`, no enforcement | Data looked normal: the player or page most likely decided afterward |
| `data:` all OK, `player=` non-OK or enforced | Arrived by a path the hooks do not see, or the player built it itself; a boundary to investigate |
| `player=unreadable` | The report cannot separate these; use `data:` only |

These are readings of one load, not a cause. The hooks do not see response text consumed without
the hooked `JSON.parse`. Fixtures prove the report's format and gates, not YouTube's real shapes.

**Next morning (owner agreed).** VOID HORIZON stays closed overnight. Before any other YouTube use:

1. Open Brave with ads blocked, on a video, and note any warning.
2. Start VOID HORIZON with `npm start -- --bug128-variant=full`, checkbox on.
3. If the warning appears, change nothing and do not restart. Reload about once a minute until it
   clears, and note the time. Keep every terminal line.

A morning with no warning counts as a result, not a fix.

### First refusal caught by the report, November 2 06:28 local

Owner screenshot (image outside the repo): `npm start -- --bug128-variant=full`, Strict, `removal=on`.
The owner clicked around until the warning appeared. The owner reports Brave with ads blocked on
Aggressive still working at this time; its video and account were not confirmed. The last visible
terminal lines, 06:28:24–06:28:39, end with:

```text
data: initial(OK=1) parse(OK=29 OTHER=58) response(none) enforcement: initial=1 parse=0 response=0 warning=3s player=ERROR player-enforcement=yes
removed: initial(adPlacements=1 playerAds=1 adSlots=1) parse(adPlacements=29 playerAds=29 adSlots=0) response(adPlacements=0 playerAds=0 adSlots=0)
```

What this establishes for this one load:

- **Enforcement data arrived in the page's initial player data.** The hook counts it when first
  assigned, before removal and before the player runs, so removal on this load did not cause YouTube to
  send it. Earlier loads or account state could still have influenced that.
- **That same initial data said status `OK`** and still held all three ad fields. The warning appeared 3
  seconds into the page, and the player then reported `ERROR` with enforcement.
- **No object with status `ERROR` passed through the hooks** in the visible lines. The player's `ERROR`
  arrived by a path the hooks do not see, or the player built it. This does not match one table row exactly.

**Working hypothesis, not a finding:** YouTube sends a prepared enforcement message with normal
data, and the player shows it when ads do not run. It would fit unchecked showing an ad and checked
showing the warning, since the server cannot see the checkbox. The deciding check is an unchecked load
and a load with no warning: if `enforcement: initial=1` also appears there, the data alone does not
trigger the warning.

**Leads overturned or weakened:**

- A flagged run has now refused, so the flag lead is dead.
- This came about an hour after normal runs by clicking around, without hours away. First use after
  idle is not required, though the earlier pattern may still make it more likely.

Unknown: which key and location matched (the count does not separate error screen from message
renderers), what the `OTHER` status is, and why `parse` climbs in steps of one `OK` and two `OTHER`
about every few seconds, with removal counts matching `OK`. That repeat is the same unexplained
climb noted in earlier rounds. Earlier lines of this run were not supplied.

### Same-page comparison, November 2 06:36–06:42 local

**06:36 side by side (owner screenshot).** One video in both browsers, same account initial visible.
Brave shows its player at 0:00 with no warning and 9 blocked on its Shields icon; VOID HORIZON shows
the warning. The owner reports Aggressive; the Brave panel is outside the capture. Playback beyond
0:00 is not shown. This is the first capture of both browsers on one video at one time.

**06:41–06:42 terminal (owner paste, one run of `full`, one page then a reload).**

| Page load | Checkbox | Initial data | Warning | Player |
| --- | --- | --- | --- | --- |
| 06:41:26, watched 36 s | Off | `OK`, `enforcement: initial=1` | `none` | Not read |
| About 06:42:04 | On | `OK`, `enforcement: initial=1` | At 6 s | `ERROR`, enforcement yes |

The checkbox went on live at about 06:42:02 on the first page, with one parsed removal and no warning
in the seconds before the reload. What the Off load showed on screen, an ad or the video, was not
reported.

**06:50–06:51 Off load (owner report and two screenshots).** Same video, fresh `full` start with removal
off. At 06:50:53 a sponsored clip shows paused at 0:00 / 0:15. The owner reports it was gone a few seconds
later, and by 06:51:04 the normal video shows, still paused, at its start. Terminal: `initial(OK=1)`,
`enforcement: initial=1`, `warning=none` through 06:51:02. The ad did not visibly advance, yet no warning
followed. **This narrows the hypothesis:** on this load, what avoided the warning was not an ad being
watched. Ad data being present is the simpler reading. Why the clip vanished and why it stayed paused
are not established; earlier Off captures show ads advancing, at 0:02 / 0:15 and 0:02 / 0:30.
Requested next, while the warning reproduces: `full`, `field-ad-slots`, then `full` again, box on.

**Result:** the data categories are the same on both loads, and only the load with removal shows the
warning. So YouTube's enforcement data does not trigger the warning by itself, at least on this page.
This supports the hypothesis above and makes removal after a server promised ads the leading trigger.
It is one pair. **Not yet observed:** an On load with no warning. If those show `initial=0`, enforcement
data arriving only at some times would explain why the refusal comes and goes. If they show `initial=1`,
something else also differs.

The steady `parse` climb (one `OK` and two `OTHER` about every 2.5 seconds) also runs with removal off
and before any warning, so neither removal nor the warning starts it. Its source is unknown.

**Pinned upstream reading (research only; SHA-256 values match the four rule pins above; nothing copied
or executed):**

- The word "enforcement" does not appear in uBlock's `filters.txt` or `quick-fixes.txt`, or in Brave's
  `brave-unbreak.txt` or `brave-specific.txt`. These sources do not remove it by that name.
- uBlock's active rules at this pin go beyond removal. A page-script rule watches the player for a
  stuck state or an error, then has the page request player data again with an altered client context.
  Its companion rules edit that outbound request.
- The same page-script rule appears in Brave's `brave-unbreak.txt` only in commented lines at this
  pin. Brave's effective rules come from components not inspected here, so **what Brave does that VOID
  HORIZON does not remains unknown**. These pins may also be older than what Brave is running.

**Reading for YT-3.** Removing the enforcement entry too is not supported by this research, and existing
rules advise against hiding enforcement. A request-context approach is the upstream direction, but it
means telling YouTube something different about the client, needs ongoing upkeep, and cannot reuse uAssets
bodies without GPL-3.0 review. It stays a candidate needing an owner decision. First collect On loads
with no warning, in ordinary use, under `npm start -- --bug128-variant=full`.

### Bracketed test-mode comparison, November 2 06:57–07:00 local

First comparison of test modes while the refusal was reproducing. Same video, checkbox on, Strict, one
start each. Owner summary: "No ads at all on the 2nd one. 1st and 3rd, refusal at the start." Evidence is
three owner screenshots; the owner attached older captures by mistake, so the agent read the two matching
files from the owner's Screenshots folder, by time window and with the owner's message as context.

| Order | Test mode | Removed | Enforcement | Warning | Player | On screen |
| --- | --- | --- | --- | --- | --- | --- |
| 1, 06:57 | `full` | `initial` all three; `parse` two fields climbing | `initial=1` | 4 s | `ERROR`, enforcement yes | Warning |
| 2, 06:59 | `field-ad-slots` | `initial` `adSlots` 1; nothing else | `initial=1` | `none` through 06:59:43 | Not read | Content playing, 0:15 / 51:02 at 06:59:47; no ads reported |
| 3, 07:00 | `full` | `initial` all three; `parse` two fields climbing | `initial=1` | 5 s | `unreadable` | Warning |

**Result:** the warning was active before and after, and `field-ad-slots` alone avoided it, with enforcement
data still present. So on this video at this time, removing `adPlacements` and/or `playerAds` is what
brought the warning, and removing `adSlots` alone did not. Which of those two fields, or on which surface,
is not separated. This is one bracket on one video with 15 seconds of visible playback, so **it makes
`field-ad-slots` a candidate, not a fix**. Combined with the earlier 15 of 15 startup-ad-free loads and two
20-minute plus long-play sessions, it is the strongest candidate so far.

**Open question changed:** the `field-ad-slots` load shows that a load with no warning can still carry
enforcement data. Why `full` itself refuses only at some times is unanswered; that needs a `full` load with
no warning under the report.

**Before changing shipped behavior:** repeat this bracket on other videos; use `field-ad-slots` in ordinary
viewing for mid-rolls and refusals across several days, including first use after hours away. A warning
under `field-ad-slots` while checking would rule it out as a complete answer. If it holds, the candidate
change is narrow: the existing setting stays experimental and default off, and removes `adSlots` only.
That needs an owner decision, full gates and a release; the installed copy cannot run test modes.

**Next morning update:** in step 2 use `field-ad-slots`, then immediately `full`. A `full` warning confirms
the window was active while `field-ad-slots` stayed clear. A `full` with no warning answers the open question
above if its `enforcement:` count is reported.

**Next: continue the long-play comparison (Strict).** Alternate one arm per viewing
session in ordinary use, starting with `field-ad-slots`, checkbox on, across different
videos, including some watched for at least 20 minutes. Record for each session the arm,
approximate watch time, counts of pre-rolls, mid-rolls and refusals, and any startup wait
with its rough length (a wait that clears is not a refusal). Do not put video identifiers
in the repo. On the first refusal: keep the terminal lines, reload once on
the same arm, then restart on the other arm with the same video and record both. This
answers whether `adSlots`-only is good enough, and it waits for the refusal instead of
trying to force it.

### Second bracket during the all-day refusal, November 4 10:52–10:54 local

Source run at `7531125` (app 0.1.12, Electron 45.2.2), one start each, checkbox on (`removal=on` in every line). The same
video and Strict were requested but not confirmed in the reply. Owner: "2nd one the only ad free at the start. 1st and 3rd
refusal at the load." Evidence is the owner's terminal paste; no screenshots.

| Order | Test mode | Removed | Enforcement | Warning | Player |
| --- | --- | --- | --- | --- | --- |
| 1, about 10:52:34 load | `full` | `initial` `playerAds` and `adSlots`; `parse` two fields climbing | `initial=1` | 4 s | `ERROR`, enforcement yes |
| 2, 10:53:30 | `field-ad-slots` | `initial` `adSlots` 1; nothing else | `initial=1` | `none` through the last line, 10:53:41 | Not read |
| 3, 10:54:36 | `full` | `initial` `playerAds` and `adSlots`; `parse` two fields climbing | `initial=1` | 6 s | `ERROR`, enforcement yes |

**Result:** the November 2 pattern repeated on a different day, inside a refusal that had lasted for hours. With enforcement
data present on all three, only the load removing `adSlots` alone stayed clear. This is two brackets now. It remains a
candidate, not a fix: this one shows the start of playback only, about 11 seconds of report, with no long viewing or mid-rolls.

Limits and differences:

- **`initial` differs from November 2:** `adPlacements` was 0 today and 1 then. Today's `field-ad-slots` removed exactly one
  field from one object. Which of the `full` removals brings the warning is still not separated.
- **Earlier load in the first run:** the paste opens mid-run on a load with `warning=none` through 10:52:32, `full` removal
  climbing, then a new page load refuses. What that earlier load showed on screen, and whether it stayed clear because too
  little time had passed, is unknown. It does not answer the open question about a `full` load with no warning.
- **`parse=1` enforcement at 10:52:45, after the warning,** with one `adSlots` removal on that surface, is new and unexplained.
  What page activity produced it was not reported.

**Next:** ordinary viewing under `field-ad-slots` across other videos, including one of at least 20 minutes, while the refusal
lasts, then `full` once to confirm it was still active. If it holds, the candidate release narrows the existing default-off
setting to `adSlots` only, subject to owner decision and full gates.

### Long viewing during the same refusal, November 4 11:14–12:00 local

Source runs at `792ad80`, app 0.1.12, checkbox on (`removal=on`). Owner report and terminal paste; no screenshots. Whether the
`full` run reused one of the earlier videos was requested but not stated.

| Run | Time | Viewing | Warning | Owner on screen |
| --- | --- | --- | --- | --- |
| `field-ad-slots` | 11:14:36–11:57:00 | Three videos, 10, 12 and 20 minutes | `none` in every line | No ads. Slow spinner and "Experiencing interruptions?" at the start |
| `full` | 11:59:32–12:00:48 | Multiple videos | 1 s after the first video's data, then 2 s into the next page load; `ERROR`, enforcement yes | Refusal from the start |

**Result:** about 42 minutes of `field-ad-slots` with no warning and no ads seen, with `full` refusing about two minutes later.
This is the strongest evidence so far for the narrow candidate. It means no ads were seen in these three plays, not that all ads
are blocked or that any mid-roll was scheduled.

Read from the counts:

- **Every video carried enforcement data and stayed clear.** `field-ad-slots` had one page load. `parse` enforcement stepped to 1
  at 11:24:42 and 2 at 11:36:52, each with one more `adSlots` removal, matching the reported 10 and 12 minute videos by timing. With
  `initial=1`, that is three videos, three enforcement counts and three removals.
- **`adPlacements` and `playerAds` stayed in place for the whole session,** so what prevented ads with those fields present is not
  explained by this report. Shield's network and CSS protection stayed on.
- **In `full`, `parse` removal ran for about 50 seconds with no warning before a video opened,** with `initial(none)` and enforcement
  0. The warning came 1 s after the first enforcement count. This suggests removal outside a video does not trigger it, on one run.
- **The `full` load with no warning is still unobserved,** so why `full` refuses only at some times remains unanswered. `initial`
  shape varied again: all three fields at 12:00:42, against `adPlacements=0` at 10:52.
- **The steady `parse` climb continued:** 1012 `OK` and 2020 `OTHER` over 42 minutes. Its source is still unknown.
- **The spinner and notice:** duration not reported. The owner's search attributes them to YouTube detecting ad blockers; the source
  was not supplied and the cause is unverified. On November 1 the owner reported similar behavior in Brave, lasting a few seconds.

**Next:** if the owner approves, candidate 0.1.13 narrows the existing default-off setting to `adSlots` only, keeps `full` as a
source-only test mode, and takes full gates. It may stop working if YouTube changes. The BUG-128 refusal stays open until ordinary
use on the installed build shows otherwise.

### Focused offline regression command

```powershell
npm run test:youtube-regression
```

Builds, checks the installed Electron binary, then runs the YouTube/BUG-128 unit
suites, native rule/player/variant fixtures, and fresh-process lifecycle fixtures
for default behavior, `full` and `field-ad-slots`. Lifecycle checks cover a cold
On load, nine On/Off/On reloads, six same-document video changes through initial,
parse, fetch and JSON-XHR data, site exceptions, advancing started audio and owned
contents destruction. Synthetic slot consumers verify server-observed request
absence alongside allowed control requests; they model fixture decisions only.
No live YouTube, owner profile, sign-in or downloaded-list cache is accessed.
Fresh fixture profiles use `%TEMP%\void-horizon-yt-lifecycle-*` and remain for
inspection. Logs and fresh reports go in ignored
`test-results/youtube-regression/<UTC timestamp>/`; nonzero exit, timeout, missing
completion output or missing/invalid fresh reports fails the gate. This focused
command is separate from `npm test`; it cannot prove live mid-roll prevention,
resolve refusal risk or replace owner/package gates.

### Verification

Recovered regression milestone (2026-11-01): `npm run typecheck`, `npm run lint`
and build PASS; full unit run
`node --test --test-reporter=dot "out/test/unit/**/*.test.js"` exits 0 (339 tests,
no unit cases added). `npm run test:youtube-regression` PASS, 7/7 stages: 51 focused
units, rule 12/12, player 14/14, variant 6/6, and lifecycle 5/5 for each of the
three arms (47 native checks). Evidence:
`test-results/youtube-regression/2026-11-01T23-23-29-612Z/summary.json` and sibling
logs/reports. `python tools/patches/youtube_regression_command.py` applies the
command/import fix and replays with zero changes; `git diff --check` PASS. Full
`npm test`, packaged gate and live canary NOT RUN for this test-only milestone.
Production source, defaults, dependencies and the October 31 candidate are unchanged.

Automated PASS (2026-11-01): build/typecheck/lint; units 339/339 including new
`test/unit/youtube-variants.test.ts`; `test/youtube/variants.ts` 6/6 through the real
preload, IPC gates and page hooks, covering setting Off on every arm, exact
field/surface removal, count format, network/CSS/endpoint scope/isolation, private
windows, site Off, other origins, unowned contents, no-arm behavior and audio
continuity with no reload. Existing player fixture 14/14, YouTube, spike and private
native suites PASS. Logs are ignored `test-results/yt2a-*`. Full `npm test`,
packaged gate and live canary NOT RUN for this slice. Fixtures do not reproduce
YouTube's refusal, so nothing here shows which arm avoids it.

## Slice sequence and acceptance

| Slice | Deliverable | Exit criteria / status |
| --- | --- | --- |
| YT-1 | Pinned inventory, actual-hook boundary probes, aggregate canary paths, owner comparison | Tooling verified; Brave no-startup-ad and VOID Off/ad versus On/refusal received; owner confirms normal source launch/no override/reloads; cross-browser video and binary/list hashes not matched |
| YT-2a — tooling done, owner comparison in progress | Fixed developer-only field/surface isolation matrix for the signed-in refusal | Synthetic/native controls preserve policy/isolation/audio (PASS); no refusal in the first `full` run or rounds 1–3; one owner-confirmed 20-minute play per arm had no observed ads/warning and smooth playback; November 2 bracket: `full` warns, `field-ad-slots` does not, `full` warns; repeats on other videos and ordinary-use comparison continue |
| YT-2b — deferred | Fixed response-text/additional-path adapter only where observation supports it | Actual fixture ad-selection absence; native Response/XHR errors, consumption, abort, captions and unrelated data preserved; owner signed-in comparison improves |
| YT-3 (conditional) | Narrow enforcement/request-context compatibility | Isolated refusal evidence, bounded explicit retries, no started-media reload, seek, speed trick or global Promise/Map patch; playlist position intact |
| YT-4 | Hardening and maintenance | Exact origin/frame/ownership, private isolation, cleanup, site Off, offline fallback and rollback pass; file-level provenance review |
| YT-5 | Delivery gates | Source/native/package tests plus signed-out canary and owner signed-in repeated/long playback; distinguish ads, refusal, stalls and audio continuity |

YT-2a diagnoses before changing production behavior; YT-2b is a candidate, not an
automatic migration of all uAssets rules. No engine
swap, generic script execution, speculative SABR modification or default change
is justified by YT-1 alone. Record any newly reproduced defect in Bug Tracker
before fixing it; retain BUG-128's evidence limits.

## Verification

- Build PASS; new focused units 8/8 PASS; offline audit PASS; seven pinned HTTPS
  inputs verified byte-for-byte PASS (2026-11-01).
- Typecheck/lint PASS; full units 331/331 PASS under normal user permissions;
  native player fixture 14/14 PASS through Electron's Node CLI, including real
  endpoint observation, existing ad-break server absence, isolation and audio
  continuity. Logs: `test-results/yt1-units.log`, `yt1-native-player-cli.log`.
- Live Strict signed-out canary PASS: 5 PASS / 0 FAIL / 0 INCONCLUSIVE, experimental
  removal opted in, 60.8–61.8 content seconds per play, no ad/refusal observed.
  `test-results/youtube-canary/2026-11-01_183751.json` and `.isolation.json` record
  zero sign-in cookie-name counts, no owner browser processes before/after, unchanged
  owner process inventory and successful generated-profile deletion. Lists read
  from owner cache without updating: EasyList 202611010335, EasyPrivacy and Fanboy
  202611010338. The report's launch label `fe22321+dirty` includes the owner-version
  pin refinement later committed as `c1ec84a`; playback code is unchanged.
- The new live field records one allowed desktop watch/mainFrame decision per
  video, with no other classified routes in the attributed events. This does not
  prove no API requests occurred: the canary includes only events attributed to
  the current owned contents, and initial/cached/worker paths may differ. It does
  not identify a missing signed-in consumer or justify enabling broader hooks.
- Earlier partial run: four plays logged PASS, then no final report; never counted
  as a completed PASS and no crash cause assigned. Its exact generated profile was
  safely removed before this full retry. Logs: `test-results/yt1-live-canary.log`
  (partial) and `yt1-live-canary-retry.log` (completed).
- Owner signed-in Brave startup has one no-ad report. VOID Off/On evidence now
  shows a sponsored ad versus refusal, with EasyList reported on. This is owner
  manual refusal evidence, not an agent live reproduction or a fully controlled
  causal test. Normal source launch/no override/reloads are owner-confirmed; exact
  binary/list hashes and packaged delivery remain unverified. Historical October 31
  VOID acceptance remains historical.
