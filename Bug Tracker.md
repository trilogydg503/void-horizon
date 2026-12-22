# Bug Tracker — VOID HORIZON

Contract: see `AGENTS.md` → "Bug Tracker.md contract". IDs are never reused.

**Next free ID: BUG-162**

## BUG-161 — Full `npm audit` flags plist 3.1.1 in the packaging tool; no compatible patched version

- **Severity/status:** Low / **Verified/Closed** 2026-12-22 (automated; development tooling only, nothing ships in the package).
- **Discovered/environment:** 2026-12-22, 0.1.36 gate at `b8cf8e9`. `npm audit`: 4 high, exit 1. `npm audit --omit=dev`: 0.
- **Evidence:** [GHSA-rwwr-mcmf-whxp](https://github.com/advisories/GHSA-rwwr-mcmf-whxp), plist <5.0.1: uncontrolled recursion
  in `parseBinary`. It is one package; `@electron/packager` 20.3.0, `@electron/osx-sign` and `@electron/universal` are counted
  because they depend on it.
- **Assessment:** the installed 3.1.1 has no binary parser (no `parseBinary` or `bplist` anywhere in the package), and the
  packaging tool uses plist only for macOS builds. We build Windows only. So the flagged code is not present.
- **Tried:** an exact override to 5.0.1 makes the audit clean but breaks packaging: plist 5.x has no default export, and
  the packaging tool uses `import plist from 'plist'`. 5.1.3, 5.2.2 and 6.0.1 have none either. Reverted; no file changed. `npm audit fix
  --force` proposes `@electron/packager@0.0.0`: do not run it.
- **Fix (owner: "Fix Bug-161 next"):** `tools/plist-compat` is a small adapter named `plist` that re-exports plist **5.2.2**
  (`plist-patched` in the lockfile) with the default export the packaging tool imports. An exact override sends every
  `plist` in the tree to it. Patch `tools/patches/BUG-161_plist_compat.py` (replay: 0 hunks).
- **Verification (automated, 2026-12-22):** after a clean `npm ci`, full and production `npm audit` both **0**. A production
  package built with the adapter is byte-identical to the released 0.1.36 (80 files). `test/unit/plist-compat.test.ts` checks the
  tree, a parse/build round trip and that the packaging tool loads. macOS packaging is not used and NOT RUN.
- **Remove the adapter when:** `@electron/packager` itself depends on a patched plist (electron/packager#1989 is open;
  20.3.1 still asks for `^3.x`).
- **Fixing commit(s):** `6c0c9b1`.

## BUG-160 — A uBlock list update blocked every address containing "de"; claude.ai and other sites stopped loading

- **Severity/status:** High / **Verified/Closed** 2026-12-22 (fixed in 0.1.36; 0.1.35 still has it).
- **Discovered/environment:** 2026-12-22, owner, installed 0.1.35, Windows 11 Pro 10.0.26300, Shield Strict. claude.ai showed
  "Couldn't finish loading … allow assets-proxy.anthropic.com". Brave was fine. Balanced uses the same list.
- **Reproduction:** Shield on with uBlock filters `202612221550` (fetched by the daily check at 09:05 that day). Open
  claude.ai.
- **Expected/actual:** expected: only ads and trackers are blocked. Actual: any subresource whose address contains "de" is
  blocked, on every site (`claude`, `index.js`, `video`, `node`, …).
- **Root cause:** Ghostery 2.20.1 looks for a rule's options at the **last** unescaped `$`. uBlock's rule
  `/^https:…$/$script,…,to=com|de|in,ipaddress=/^64\.120\.116\.15[34]$/` ends in a regex option, so that `$` belongs to the
  option's value. The engine then takes the whole line as one regular expression, and each `|` in the options separates
  alternatives. The day before, the rule had `to=com|in` and matched nothing; the new `|de|` matches "de" anywhere. Nine rules
  in the bundled list have the same shape and are misread too, without visible harm so far.
- **Fix:** new `src/main/shield/regex-rules.ts`: `engineFilterText` leaves out regex rules whose options the engine would
  misread. Startup (`shield.ts`) and the update worker (`parse-worker.ts`) both use it, so cached lists are covered too. No
  working rule is lost: all of them use `header=` or `ipaddress=`, which the engine drops whenever it reads them
  correctly. Patch `tools/patches/BUG-160_misread_regex_rules.py` (replay: 0 hunks).
- **Verification (automated, 2026-12-22):**
  - Hidden, muted probe with throwaway profiles: the app's compiled pipeline (Strict) and copies of the real list cache,
    loading claude.ai's sign-in page. Today's lists before the fix: page assets, fonts and scripts blocked. Yesterday's lists,
    and no Shield: page loads. Today's lists with the fix: page loads (151 asset responses); the analytics calls are
    still blocked.
  - `test/unit/regex-rules.test.ts` (3 tests, the real rule through both engine paths): failed before the fix, passes after.
  - Typecheck, lint and build PASS; units **443/443**.
  - 0.1.36 candidate gate (`b8cf8e9`, `docs/RC-0-1-36-2026-12-22.md`): full `npm test` exit 0, open-bug gates 21/21,
    update E2E 7/7, canary 5/0/0. The packaged code loads claude.ai's sign-in page with today's lists.
  - Owner-confirmed (2026-12-22, installed 0.1.36): "claude.ai works signed in, close BUG-160".
- **Workaround on 0.1.35:** Shield panel → **Use previous lists**. That also pauses the daily list check for a day. If the
  next check brings the rule back, turn off **uBlock filters** under Shield panel → Filter lists until the fix is installed.
- **Upstream:** the parser defect is in `@ghostery/adblocker` (`NetworkFilter.parse`). Not reported yet.
- **Fixing commit(s):** `31ebd36`.

## BUG-159 — Upstream: Electron 47 (Chromium 161) starts live MP3 streams only after ~60 s of audio

- **Severity/status:** Medium / **Blocked** (upstream Chromium; not in the shipped runtime). Blocks the Electron 47
  upgrade until fixed upstream. The owner streams MP3 radio, so this is an "Audio is King" item.
- **Discovered/environment:** 2026-12-20, owner, in another of the owner's apps (WebView2 159.0.4402.72; .55 is fine).
  Checked for VOID HORIZON on 2026-12-21, this PC, Windows 11 Pro 10.0.26300 x64.
- **Upstream reports (filed by the owner):** Chromium https://issues.chromium.org/issues/599011115 (2026-12-20);
  Electron https://github.com/electron/electron/issues/56431 (2026-12-21; owner reviewed the text before filing).
  At 2026-12-21 21:04Z the Electron issue was open, with labels `47-x-y`, `has-repro-gist` and `platform/windows`, and
  no comments yet.
- **Reproduction:** an `<audio>` element on a live MP3 stream (HTTP 200, `audio/mpeg`, chunked, `Accept-Ranges: none`,
  no `Content-Length`, sent in real time). It needs the owner's repro bundle `electron_mp3_bug.zip`: its Electron Fiddle
  (`fiddle/`), or `live_mp3_server.py` driven by `run_electron_probe.py` (hidden, muted window, loopback only).
- **Expected/actual:** expected `loadedmetadata` about 2 s after the first bytes. Actual on Chromium 161: `readyState`
  stays 0 until ~61.4 s of **audio** has been read, then playback starts normally.
- **Evidence (automated, 2026-12-21, one run per build, 128 kbps):**

  | Electron | Chromium | `loadedmetadata` |
  | --- | --- | --- |
  | 45.8.2 (shipped) | 156.0.8078.159 | 1.95–1.99 s |
  | 46.0.0-beta.6 | 160.0.8195.45 | 1.96–1.99 s |
  | 47.0.0-nightly.20261204 | 160.0.8193.0 | 1.99 s |
  | 47.0.0-nightly.20261207 / 1208 / 1210 / 1216 | 161.0.8200.0 – 161.0.8219.0 | **61.34–61.36 s** |

  Regression range: Chromium 160.0.8193.0 (good) to 161.0.8200.0 (bad).
- **Root cause (upstream, likely, not bisected to one commit):** Chromium `7db28d571d` "[ffmpeg] Only allow FFmpeg to
  decode AAC audio" (crrev.com/c/8882900, 2026-12-03). With no MP3 decoder in FFmpeg, the stream probe probably keeps
  reading up to FFmpegDemuxer's `max_analyze_duration = 60 * AV_TIME_BASE` (`media/filters/ffmpeg_demuxer.cc`).
- **Affected files:** none in VOID HORIZON. Runtime pin `package.json` / `package-lock.json` (`electron` 45.8.2).
- **Workaround:** stay on Electron 45.x. 46.0.0-beta.6 is clean today, but Edge took the change mid-milestone
  (159.0.4402.55 → .72), so a later 46.x could too. Untested idea: play the stream through MediaSource
  (`audio/mpeg`), which may skip the FFmpeg probe.
- **Standing check (owner, 2026-12-21: "add the Fiddle to the repo as a standing check; it fails, the update is
  blocked"):** `npm run test:live-mp3` (`test/live-mp3/run.ts`) runs the Fiddle filed upstream (`test/live-mp3/fiddle/`)
  on the pinned runtime. It runs hidden and muted, with a fresh TEMP profile that is deleted afterwards, on loopback
  only. Three checks: the runtime starts; `loadedmetadata` arrives within 10 s of audio; the media clock advances 3 s.
  An affected runtime is stopped after 30 s and fails with "The Electron upgrade is BLOCKED". The check is part of `npm
  test`, of the open-bug gates (`live-mp3`; `remaining` lists BUG-159 as BLOCKED) and of the upgrade steps in
  `docs/RELEASE.md`. `--electron=<exe>` tries a candidate before the pin moves. Patch
  `tools/patches/BUG-159_live_mp3_gate.py` (replay: 0 hunks).
- **Verification (automated, 2026-12-21):** typecheck, lint and build PASS; units 440/440. `test:live-mp3` on the pinned
  45.8.2: **3 PASS** (1.97 s, 2.1 s of audio). With `--electron=` 46.0.0-beta.6: 3 PASS (1.98 s). RED: 47.0.0-nightly.20261216
  (Chromium 161.0.8219.0) gave **1 PASS, 2 FAIL**, exit 1 after 31 s. An unknown option is refused.
  Full `npm test` at `1403048` (2026-12-21, 13:29–13:39, radio on COM4): **PASS, exit 0**. Units 440/440, **734** PASS
  lines (731 with the radio + 3 live-MP3), no line starting with FAIL. Live MP3 3/3 (1.96 s), serial 8/8 on COM4,
  clipboard 14/14 with the backup restored. Log `test-results/full-2026-12-21-bug159.log`.
  Open-bug gates (`--build-label=rc-0-1-35-2026-12-18 --repeat=10`; that package is the current app, since no `src`,
  `scripts` or `assets` change after `be889e8`): **21/21 PASS**, 0 FAIL, 0 NOT RUN, 13:41–13:45. The `live-mp3` gate
  passed (1.95 s) and the package stage gave 103/103. Evidence `test-results/open-bugs-tKPsmw/report.json`.
- **Close when:** a released Electron that VOID HORIZON adopts passes `test:live-mp3`. Also watch both upstream issues.
- **Fixing commit(s):** none (upstream). The standing check is in the commit after `67d4cc8`.

## BUG-158 — fmstream.org answers HTTP 429 (Too Many Requests); it works over a VPN

- **Severity/status:** Low / **Closed** 2026-12-18 (site-side: a per-IP limit that expired; Brave got it too; no code
  change).
- **Discovered/environment:** 2026-12-18, owner. fmstream.org returned 429 in VOID HORIZON; with the third PC's VPN on it
  loads. Owner's guess: the site thinks the browser is a bot.
- **What we checked (2026-12-18):**
  - User agent: VOID HORIZON sends the plain Chrome form (`Chrome/<major>.0.0.0`, no app or `Electron/` token, BUG-120).
    Client hints are Chromium's own and name no Electron brand. Only Google's sign-in hosts get Electron's own (BUG-129).
  - Background traffic: the main process's only own web request is the Shield list update (`update-transport.ts`). There is no
    prefetch, favicon or other fetch to sites, so the app does not hit fmstream.org behind the owner's back.
  - The site refuses automated clients: a research fetch (from Anthropic's servers, not the owner's network) got
    **403**. So fmstream.org runs active bot and rate defences. Its rules could not be read.
- **Reading so far:** a VPN changes the IP address, not the browser. A 429 that goes away with a VPN points to a limit
  counted per IP address (for example many pages or searches in a short time from the home network, from any browser on
  it). Not ruled out: Shield blocking a script the site uses to tell people from robots. A per-IP limit would then just
  be how the site enforces it.
- **Owner checks (2026-12-18, VPN off):**
  1. Brave also gets 429, so the limit is on the home IP address, not on VOID HORIZON.
  2. Shield off for the site: no difference.
  3. It started the night before, while the owner clicked MP3 stream links that downloaded instead of playing and
     cancelled them (BUG-154).

  The owner asked whether a cancelled download kept running in the background.
- **Checked in code (2026-12-18):**
  - Cancel closes the server connection; `test:downloads` asserts it (BUG-154 stage).
  - Retry and Resume run only when the owner clicks them (`downloads.ts`); nothing retries or resumes on its own.
  - Chromium's background-tab throttling is not switched off anywhere, so a hidden tab does not poll faster than in Brave.
  - At check time no VOID HORIZON ran on this PC (scratchpad `bug158-connections.ps1`).

  So nothing in VOID HORIZON keeps fetching after Cancel. The likeliest trigger is the site's own count of requests from
  one address: every stream click, each cancelled download, the station pages and any other device at home share it. A
  limit that lasts past a night suggests the site blocked the address for a while.
- **Classification:** site-side (upstream), not our code. Kept open until the owner has access again.
- **Owner-confirmed (2026-12-18, 7:18 PM, this PC, installed 0.1.34, Shield Strict, no VPN):** fmstream.org loads
  again (station search page and a stream download in the BUG-154 screenshot). Owner: "no vpn!". The block expired
  on its own, about a day after it began; nothing was changed in VOID HORIZON. Closed.
- **Ways back in (owner):**
  - Keep using the VPN for that site.
  - Wait for the block to expire.
  - Restart the router: many home connections then get a new public address.
  - Ask fmstream.org's webmaster to lift it (their contact page).
  - Later, click a stream link once and wait, rather than clicking again while it starts.
- **Fixing commit(s):** none (no code change).

## BUG-157 — After uninstall and reinstall of an older version, Check now refuses: "app-0.1.33 already exists but does not match the release"

- **Severity/status:** Medium (updates on that PC are blocked until the owner deletes a folder by hand) /
  **Fixed — awaiting verification** (needs release 0.1.34).
- **Discovered/environment:** 2026-12-18 10:36, owner, third PC, during the BUG-156 restart test. The owner uninstalled
  VOID HORIZON 0.1.33, then installed 0.1.32 from the old kit (`... (0.1.32, replaced 2026-12-18)`). About: Version
  0.1.32 · Electron 45.8.2.
- **Reproduction (owner):** About → Check now.
- **Expected:** 0.1.33 is downloaded and verified, then Restart is offered.
- **Actual:** "app-0.1.33 already exists but does not match the release. Remove that folder from
  C:\Users\…\Programs\VOID HORIZON, then check again. The installed version is unchanged."
  (`src/main/update/share-ops.ts:110-115`).
- **Root cause (likely, unproven until the owner lists that folder):** the uninstaller left a partly deleted
  `app-0.1.33`. `scripts/uninstall.ps1` `Remove-Tree` deletes a version folder file by file in place. If one file cannot
  be deleted (held open for a moment by a scanner, the indexer or Explorer), the folder stays half-deleted and the run
  ends "not completely removed". The 0.1.32 kit installer ignores other version folders, and the updater refuses any
  existing folder that does not match. Complete release: 79 files, 403,046,768 bytes.
- **Workaround:** delete `%LOCALAPPDATA%\Programs\VOID HORIZON\app-0.1.33` (not the active `app-0.1.32`), then Check now.
- **Fix (2026-12-18, branch `claude/bug-157-156-update-fixes`, patch `tools\patches\BUG-157_no_half_deleted_version_folders.py`):**
  - `scripts/uninstall.ps1` renames each version folder to `staging-<16 hex>` (`[IO.Directory]::Move`) before deleting
    it. A file in use makes the rename fail before anything is deleted: the folder stays whole under its own name, the
    run reports "a file in it is in use … not completely removed", and the uninstaller and the Apps entry stay so it can
    be run again. A failure while deleting leaves only a `staging-` folder, which the updater and a rerun clean up.
  - `src/main/update/share-ops.ts` re-hashes an existing `app-<version>`; if a file differs or is missing it sets the
    folder aside as `staging-<16 hex>` and copies the release again (it is always newer than the running version, so
    never the active folder). If even the rename fails it refuses with "could not be replaced … a file in it may be in
    use". `removeStaleStaging` skips a leftover it cannot remove yet instead of failing the download.
- **Validation:** RED first (`--tests-only`): unit `update-share-ops` failed on the old refusal; `test:install` failed
  (no "in use" report). GREEN: unit 5/5 in that file; `test:install` 31/31 (new stage: a held `locales\en-US.pak` inside
  `app-0.2.0` leaves all of the folder's files, no `staging-` folder, the Apps entry and `uninstall.ps1`);
  `test:app-update` 10/10 (Return now re-copies a kept folder changed on disk).
- **Note:** the updater fix reaches a PC with 0.1.34. The uninstaller fix reaches a PC only with a new kit (an update never
  refreshes the copy in the install folder). The third PC's current `app-0.1.33` still needs the workaround above, or
  the 0.1.33 kit. The owner's listing of that folder was not needed for the fix and is no longer asked for.
- **Fixing commit(s):** see the BUG-157/156 commit on `claude/bug-157-156-update-fixes` (HANDOFF names it).

## BUG-156 — Opening VOID HORIZON during an update restart breaks the update, and About offers no way back

- **Severity/status:** Medium (the update is lost and About offers no way to it or back; the browser itself is not
  known to be damaged) / **Fixed — awaiting verification** (no silent close from 0.1.34; launches during a restart
  handled from 0.1.35; the morning's cause on the third PC is unknown and was not reproduced).
- **Discovered/environment:** 2026-12-18, owner, third PC, installed 0.1.32 → 0.1.33 (Electron 45.8.2) from
  `\\DESKTOP-HOME\VoidHorizonUpdates`. This PC and the second PC updated normally. Owner: "What if you were to open void
  horizon before it got to finish the update, during the restart part ... It breaks the update process. Cant roll back
  either."
- **Reproduction (owner):** About → Restart to update; while the browser is closed and before the new version's window
  appears, open VOID HORIZON from its shortcut. Not yet reproduced here.
- **Expected:** the update finishes (or cleanly does not happen), and About still offers the newer version or a way back.
- **Actual:** the update does not finish and About offers no way back.
- **Evidence from the third PC (owner screenshot, 2026-12-18, before the kit uninstall/reinstall, which then worked):**
  `app-0.1.29`, `app-0.1.30`, `app-0.1.33` (made 09:02), `current` → `app-0.1.30`. `update-helper.log` and
  `update-result.json` are from **2026-12-13** (`updated` 0.1.30, previous 0.1.29). `update-started.json` is from
  2026-12-18 09:11. So 0.1.33 was downloaded, **the restart helper never ran that morning**, and 0.1.30 started again at
  09:11. The PC had been on 0.1.30; 0.1.31 and 0.1.32 never reached it.
- **Hypotheses ruled out:**
  1. Helper revert (below): no helper ran, so this was not the cause on that PC. It remains a possible hazard.
  2. Electron stuck half-quit: a hidden-window probe on Electron 45.8.2 (scratchpad `bug156-quit-probe`) opened a window
     while `app.quit()` was closing the last one. A later `app.quit()` still quit normally (`will-quit` fired).
  3. A launch while the window is still closing: `BrowserShell.reveal` returns early while `closing`, so it is ignored.
- **Owner's account (2026-12-18, later):** Restart closed the window and it stayed closed. The owner opened it again,
  with no error, on the old version. Check now refilled the bar at once (already downloaded) and Restart appeared;
  clicking it again closed the window, which stayed closed for 5 minutes. **Use previous version did the same.** So
  candidate (b) below fits and (a) does not: the opening was the reaction, not the cause. Every restart on that PC fails
  silently.
- **Same code works elsewhere:** the launch code has not changed since 2026-10-27, and this PC updated from 0.1.30 to
  0.1.31 on 2026-12-16. On this PC the "Windows PowerShell" event log (ID 400, HostApplication) shows the trampoline at
  08:47:04 and the helper at 08:47:05 for today's update. The third PC's log for 08:55–09:50 shows which step never
  started. Asked the owner for it, for Defender's protection history, and for the execution policy.
- **Third PC's event log (owner, 2026-12-18 08:55–09:50; ID 400):**
  - The trampoline (`-Command Start-Process …`) started **five times**: Restart to 0.1.33 at 09:02:57, 09:03:45 and
    09:05:41; Use previous version (0.1.29) at 09:07:49 and 09:08:21. Each time the arguments were intact, the helper path
    was quoted, and the parent PIDs differed.
  - **No helper engine ever started** (no `-File …update-helper.ps1` entry). On this PC the helper starts 1 s after the
    trampoline.
  - Also in the log: the 0.1.32 kit's installer at 09:11:21 (it did not change `current`) and the new kit's `-Uninstall`
    at 09:49:52.
  - Execution policy: only LocalMachine RemoteSigned (Bypass allowed). Installed there: Surfshark Antivirus (the owner
    saw no alerts) and PowerShell 7.7.0-rc.1.
- **So the failing step is narrowed:** the trampoline's `Start-Process` of the hidden helper either fails, or the
  helper is stopped before its PowerShell engine starts. Possible causes: antivirus blocking a hidden
  `-ExecutionPolicy Bypass -File` PowerShell started by PowerShell, or the helper being ended together with the quitting
  app (job object).
- **Manual test** (scratchpad `bug156-helper-launch-test.ps1`): `Start-Process` of the installed helper exactly as the
  trampoline does, with a throwaway TEMP install root and version 9.9.9. Expected: exit 1 and a two-line log. PASS on
  this PC; nothing outside TEMP is touched. Sent to the owner. A first version passed the arguments through a nested
  `powershell -Command`, and Windows PowerShell 5.1 stripped the inner quotes. That is a test artifact, not the app's path.
- **Manual test on the third PC (owner, Windows PowerShell 5.1, 10:14:52):** **PASS**: helper exit code 1 and the
  two-line log, exactly as on this PC. PowerShell, the execution policy and the helper script are not blocked there. The
  helper only fails when the quitting VOID HORIZON is its ancestor. Two candidates are left: security software
  judging by the process chain (an unsigned app in AppData, then a hidden `-ExecutionPolicy Bypass` PowerShell; Surfshark
  is installed, and updating worked there on 12-13), or the helper ending with the quitting app. Next: reproduce on
  that PC with Surfshark on and then paused. The 0.1.32 kit installs 0.1.32 beside the kept `app-0.1.33`; then Check
  now and Restart.
- **Product gap regardless of cause:** when the helper cannot start, the app still quits and says nothing
  (`launchHelper` returns false at `will-quit`, after the windows have closed).
- **Remaining candidates (before the owner's account):**
  - (a) The launch lands after the last window is destroyed but before `app.quit()`. `window-all-closed` →
    `settleClosures()` → quit only if no window exists (`main.ts:125-126`). `second-instance` then opens a new window, so
    the app never quits. About shows "restarting" for 30 s, then "The restart was cancelled because a window stayed open",
    and a later close quits without the helper.
  - (b) The helper launch failed (`launchHelper` returned false, `app-updater.ts:64-75`), so the app closed and nothing
    came back. The owner's opening was then the reaction, not the cause.
- **Earlier hypothesis (code only, ruled out for this PC):** `scripts/update-helper.ps1` points `current` at the new
  version and starts it itself (lines 94-105). If the owner's own launch got there first, the helper's start is a second
  instance: it hands over to the owner's window and exits at once. The helper reads that exit as "did not start"
  (line 103) unless the owner's window had already written `update-started.json`. It then force-closes every VOID HORIZON
  process from the install folder, the owner's new window included (line 131). It points `current` back, starts the old
  version and records `reverted`. From then on the new version is "not offered again" (`app-updater.ts` skip). Use
  previous version offers only an older folder, and Return to is offered only after a rollback the owner chose. So there
  is nothing to click. A launch at another moment can instead start the old version (the helper then gives up without
  changing anything), or find no `current` for a moment while the link is being replaced (lines 48-50).
- **Workaround:** close VOID HORIZON and run a 0.1.33 install kit's `Install VOID HORIZON.cmd`. If `app-0.1.33` is intact,
  it only repoints `current`; otherwise use the kit's `Uninstall VOID HORIZON.cmd` first (profile kept), then install.
- **Next step:** ask the owner what they saw: did the window close, why they opened it, what About said afterwards, and
  whether Restart was tried again. Then reproduce (a) or (b) with the e2e update harness. It opens windows, so warn
  first. Fix (a) by not opening a window for a launch while an update restart is pending: the helper starts the new
  version anyway. Fix (b) by telling the owner when the helper could not start, instead of quitting silently. Separately
  harden the helper: keep waiting for the start marker when its own start hands over to an already-running window.
- **Fix for the silent close (2026-12-18, patch `tools\patches\BUG-156_helper_handshake.py`; the cause on the third PC is
  still unknown):** a restart handshake (docs/UPDATES.md step 4).
  - The app starts the helper while its windows are still open, with a one-time `-Token`.
  - The helper writes `update-helper-ready.json` after its lock and version check, then waits. The app quits only after
    that report (20 s). Without one it **stays open** and About says "VOID HORIZON could not start its update helper, so
    nothing changed and it stays open. Security software may have stopped the hidden Windows PowerShell …". It also writes
    `update-helper-cancel.json`, so a late helper stands down.
  - At `will-quit` the app writes `update-go.json`. The helper switches only with that note, so a page that stayed, or the
    30 s Stay timer, changes nothing.
  - A go note no helper took (older than 5 s, helper lock free) means the helper stopped when the app closed. The next start
    records `failed` ("The update helper stopped when VOID HORIZON closed, so nothing was changed. Its log is
    update-helper.log …"), so About is never silent.
  - The helper logs each step ("ready; waiting for VOID HORIZON (process N) to close", "closed for the restart", "cancelled
    the restart", "closed without confirming"). The uninstaller removes the three files.
  - Helpers from 0.1.33 and older (no handshake) are still started at `will-quit` as before (`test:e2e-update` covers that
    path).
- **What this tells us on the third PC:** with 0.1.34, a security block shows up as the "could not start" sentence with the
  browser still open. A helper ended together with the app shows "ready; waiting …" as the last line of
  `update-helper.log`, and the next start reports that the restart did not finish.
- **Note:** the update *to* 0.1.34 is run by the installed 0.1.33 or 0.1.32, so it uses the old path. The advice was to
  install 0.1.34 on the third PC from the kit, but there the old path worked (below).
- **Owner on the third PC after 0.1.34 was published (2026-12-18 evening):**
  - Restart to update 0.1.33 → 0.1.34, VPN off: worked (the old will-quit path, run by 0.1.33).
  - With the VPN and Surfshark on: Use previous version to 0.1.33 (0.1.34's handshake) worked, and so did Return to
    0.1.34 (0.1.33's old path).

  The morning's failure (five silent closes) did not come back, by either path. The cause stays unknown; the handshake
  now covers it if it returns. Owner: the VPN **was on** that morning. The Return in the evening also ran the old path
  with the VPN on, and worked. So the VPN alone does not explain it.
- **Fix for opening VOID HORIZON during a restart (2026-12-18 night, branch `claude/bug-156-launch-during-restart`, patch
  `tools\patches\BUG-156_launch_during_restart.py`; candidate (a) and the helper hardening):**
  - `main.ts`: while a restart helper holds `update-helper.lock`, a launch by hand exits at once, before the instance
    lock, profile stores or any window. The helper passes `--void-horizon-restart` to each version it starts
    (`RESTART_SWITCH`, `restartUnderWay` in `install-config.ts`).
  - `main.ts`: the quitting browser ignores a `second-instance` launch while its update status is "restarting".
  - `update-helper.ps1`: a started version that exits while another VOID HORIZON from the install folder runs has handed
    over (single instance). The helper keeps waiting for the start report and gives up only if that window closes or
    the timeout passes. Before, it reverted and force-closed the owner's window.
  - Validation, RED first:
    - `test:update-helper` failed: the helper did not mark its own start. The hand-over stage was not reached separately.
    - `test:e2e-update` with the old `main.ts`: the installed browser launched by hand kept running until the 60 s
      timeout ended it.
  - Validation, GREEN:
    - `test:update-helper` **12/12**: a hand-over start ends `updated` with "handed over …" in the log; a held lock marks a
      launch by hand but not the helper's own start; the helper's starts carry the switch.
    - `test:e2e-update` **7/7** on real packages: launched by hand while the lock is held, the browser exits 0 and never
      reports a start. The restart and rollback stages pass, so the helper's own starts with the switch are not turned
      away.
    - `test:app-update` 10/10, `test:instance` 7/7, units 440/440, typecheck, lint, build.
  - Not covered by an automated test: the `second-instance` ignore in the quitting browser (main.ts glue).
- **Status:** the silent close and the launch-during-restart cases are handled. The cause of the morning's five failures
  is unknown and not reproduced. Ships with 0.1.35.
- **Validation:** RED first (`--tests-only`): the build failed on the missing option, and `test:app-update` timed out on
  the old restart path. GREEN: `test:update-helper` 10/10, with a new stage on the real helper and a stand-in app: cancel
  ends the wait at once and changes nothing, no go note changes nothing, a go note rolls back, and a bad token is refused.
  `test:app-update` 10/10, with new checks: the helper starts before the quit; nothing is spawned again at quit; the go
  note carries the token, version, previous and mode; a silent helper keeps the browser open with the sentence and a
  cancel note; a retry clears the old cancel; an untaken go note older than 5 s becomes a failed result in About, and a
  fresh one is left alone. Typecheck 0, lint clean, units 440/440 (one earlier run had 1 failure that did not repeat in
  two reruns; not identified). The real packaged flow on the third PC is **NOT RUN** (needs 0.1.34).
- **Fixing commit(s):** see the BUG-157/156 commit on `claude/bug-157-156-update-fixes` (HANDOFF names it).

## BUG-155 — PDF pop-up suite intermittently times out waiting for the blob-top pop-up to open

- **Severity/status:** Low (test harness; no product behavior involved as far as known) / **Investigating**.
- **Discovered/environment:** 2026-12-18 07:33 local, this PC, Electron 45.8.2, first attempt of gate
  `rc-0-1-33-2026-12-18` at `57959ff` (full `npm test`, after about 6 minutes). Brave and VOID HORIZON were not running
  at the start; whether the owner used the PC at that moment is not known (asked).
- **Reproduction:** not reproducible on demand: `npm run test:pdf-popups`.
- **Expected/actual:** in the `blob-top` stage the synthetic click on the fixture's button opens a pop-up tab that loads
  the PDF. Actually no pop-up tab appeared within 15 s: `Error: PDF popup timeout: blob-top` at the wait right after the
  `sendInputEvent` mouseDown/mouseUp (`test/pdf-popups/run.ts:139-141`; compiled `run.js:170`). The page had loaded and
  its handler was attached (the earlier wait passed); the `http` stage just before had passed all three checks.
- **Evidence:** `test-results/rc-0-1-33-2026-12-18-attempt1-08-npm-test.log`. Same suite **22/22** in the two full
  `npm test` runs earlier that day, in **5/5** solo reruns right after the failure
  (`rc-0-1-33-pdf-popups-rerun-1..5.log`) and in the complete gate rerun. 1 failure in 9 runs.
- **Root cause/affected files:** unproven. Likely the click is sent right after `browser.window.focus()` /
  `contents.focus()` before focus has settled, so Chromium drops it (the same pattern as native key probes needing settled
  focus); a click elsewhere on the desktop at that moment would do the same. BUG-154 (Downloads bar only) does not touch
  this path.
- **Next step:** if it recurs, make the stage wait for the page to report focus (or retry the click once when no pop-up
  appears within a short time) and log the window's focus state at the click.
- **Fixing commit(s):** none.

## BUG-154 — A cancelled download of unknown size kept its bar sliding back and forth forever

- **Severity/status:** Low (visual; nothing downloads and no protection is lost, but the moving bar looks like the
  download is still running, and the animation keeps repainting) / **Verified/Closed** 2026-12-18 (automated PASS;
  owner-confirmed on installed 0.1.34).
- **Discovered/environment:** 2026-12-18, owner screenshot from their other PC, installed 0.1.31/0.1.32 (Electron
  45.8.x), Horizon Shield Strict, fmstream.org. Owner: "Sometimes when you try and click on a MP3 streaming link, it will
  want to download it and you have to hit cancel ... the bars keeps going back and forth." The download instead of
  playback is the station's server setup (Brave does the same); the endless bar is ours. Present since the Downloads
  panel's progress bar was added.
- **Reproduction:** open a radio stream address that the server sends as a download (an MP3 stream with no length),
  then Cancel it in Downloads. Rows read "cancelled · 0 bytes (total unknown)", and their bars keep sliding, also as
  saved history after a restart (Electron Windows, both PCs).
- **Expected/actual:** an ended row's bar stands still. Actually every row with an unknown total showed an
  indeterminate (sliding) bar, whatever its status.
- **Evidence:** RED: new `test:downloads` stage "unknown-size bar" logged `CHECK [cancelled stream bar]
  {"value":null,"max":1}` (no value = indeterminate) and failed "a cancelled stream bar stands still, empty".
- **Root cause/affected files:** `src/ui/browser.ts` (Downloads panel rendering) removed the `<progress>` value whenever
  `total` was 0, without looking at the row's status.
- **Fix:** only a running transfer (`active`, `progressing`) of unknown size slides; any other row with an unknown total
  gets a still bar: full when completed, empty otherwise (cancelled, failed, paused, saved history). Known sizes are
  unchanged. Patch `tools/patches/BUG-154_static_bar_for_ended_downloads.py` (tests and fix; `--tests-only` for RED;
  replay 0).
- **Verification (2026-12-18, this PC, automated):** RED then GREEN: `test:downloads` **21/21** (new stage: an endless
  `audio/mpeg` stream with no length slides while running; after Cancel the server connection closes and the bar is
  `{"value":0,"max":1}`; a no-length download that ends shows a full bar). Chromium reports the received size as the
  total once such a download completes, so the "completed, total still 0" branch is not reached by this fixture.
  No regression: typecheck, lint, build, units 440/440, download-resume 6/6, download-folder 11/11, save-as 23/23,
  viewer-save-history 7/7, private 12/12, text-editing 27/27. After the merge to `main`: full `npm test` exit 0, units
  440/440, 717 native PASS lines, 0 FAIL. NOT RUN: packaged gate, owner hands-on check on the real station.
- **Owner-confirmed (2026-12-18, 7:18 PM, this PC, installed 0.1.34, Shield Strict, Ask where to save on):** on
  fmstream.org the owner started the `79.120.12.130:8004/jumpstyle` stream download and cancelled the Save As dialog:
  "click cancel and no more graphic". Screenshot: the row reads "cancelled · 0 bytes (total unknown)" with a still,
  empty bar. The Save As dialog appeared because Ask where to save each file is on (as designed); with it off the stream
  starts saving straight to the download folder, as on the other PC.
- **Fixing commit(s):** `2d07c19` (on `main` since 2026-12-18, fast-forward; shipped in 0.1.34).

## BUG-153 — A download Shield refused still opened a Save As dialog (Ask mode, Save link as)

- **Severity/status:** Low (a pointless dialog for a file that could never arrive; nothing saved, no protection lost) /
  **Fixed — awaiting verification** (automated PASS; owner hands-on NOT RUN).
- **Discovered/environment:** 2026-12-17, Windows 11, Electron 45.8.0, branch `claude/save-link-as-feature-453e2c` from
  `main` / `6abeaa2`, found by the new Save link as native check on a Shield-blocked link. The same code path serves
  **Ask where to save each file**, so it was there before Save link as (since Phase 3d).
- **Reproduction:** turn on Ask where to save each file, then start a download from an address Horizon Shield blocks
  (or, with the fix's feature, Save link as on such a link).
- **Expected/actual:** the download shows as failed, with no dialog (as in Chromium). Actually a Save As dialog opened;
  whatever the answer, nothing was fetched (Shield did block it), and the row then read "Save cancelled" or failed.
- **Evidence:** RED: `test:save-as` new stage "refused before the transfer in Ask mode" failed with 1 dialog call; the
  text-editing check logged `[ [ 'cancelled', 'Save cancelled. No file was kept.' ] ] 1`. A probe (compiled test only)
  showed the item at `will-download` as `progressing`, MIME `""`, 0 of 0 bytes, then `done` about 2 ms later.
- **Root cause/affected files:** `src/main/downloads.ts`. Chromium hands over a transfer for a refused request before
  failing it, and the Ask path opened the dialog straight away from `will-download`. Checking the state there or in
  `pump` is too early (still `progressing`).
- **Fix:** an Ask-path transfer that arrives with no MIME type (no server response yet) is marked `unanswered`; its
  Save As waits for the first non-interrupted `updated` event or for `done`. A refused transfer ends as failed (Retry
  where possible) and its staging file is removed as before; a real one asks as soon as it progresses or finishes.
  A server response normally carries a MIME type, so its timing is unchanged; one without asks when its first bytes
  arrive or it finishes. Patch
  `tools/patches/BUG-153_no_save_as_for_refused_download.py` (tests and fix; replay 0).
- **Verification (2026-12-17, this PC, automated):** RED then GREEN: `test:save-as` **23/23** (new stage: Ask on, a
  Shield-refused download ends `interrupted`, Retry offered, 0 dialogs, no staging file, nothing reached the server);
  `test:text-editing` **27/27** (blocked Save link as: 0 dialogs, one `interrupted` row). No regression in downloads
  20/20, download-resume 6/6, download-folder 11/11, viewer 26/26, viewer-save-history 7/7, private 12/12, units
  440/440. NOT RUN: full `npm test`, packaged gate, owner hands-on check.
- **Fixing commit(s):** the ensuing `feat: Save link as` commit (fix shipped with the feature that exposed it).

## BUG-152 — semver 7.8.5 in the dependency tree is inside a new ReDoS advisory

- **Severity/status:** Low in VOID HORIZON (build and download tooling only; the packaged app does not ship it, see
  Verification), but the audits were no longer clean, which blocks a release gate / **Verified/Closed** (automated,
  2026-12-16).
- **Discovered/environment:** 2026-12-16, Windows 11, Node 24.19.0 / npm 11.17.0, branch
  `claude/youtube-ads-experimental-removal-21b9cb` from `d585ff9` (lockfile unchanged since the 0.1.30 gate, which
  recorded audits 0/0 on 2026-12-13).
- **Reproduction:** `npm ci`, then `npm audit` and `npm audit --omit=dev`: 1 moderate each, `semver 7.0.0 - 7.8.5`.
- **Expected/actual:** clean audits as at the 0.1.30 gate; the advisory now flags the resolved 7.8.5.
- **Evidence:** [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) (ReDoS in range parsing).
  `npm ls semver`: through `@electron/packager` (and its `@electron/get`, `@electron/osx-sign`) and
  `typescript-eslint` (dev), and `@ghostery/adblocker-electron-preload` → `electron` → `@electron/get` (the path that
  keeps `--omit=dev` at 1). `npm view semver version`: 7.8.6. `npm audit` says a fix is available via `npm audit fix`.
- **Root cause/affected files:** upstream advisory; `package-lock.json` resolution only. No app source involved.
- **Fix:** `npm update semver --package-lock-only --ignore-scripts` on branch `claude/bug-152-semver` (from `main` at
  `7903bcc`): the single `node_modules/semver` entry moves 7.8.5 → **7.8.6** (version, resolved, integrity; integrity
  matches `npm view semver@7.8.6 dist.integrity`). Every parent range (`^7.6.3`, `^7.7.1`, `^7.7.2`, `^7.7.3`) already
  allowed it; `package.json` and all other lockfile lines unchanged. No patch script (lockfile by npm only, as BUG-103).
- **Verification (2026-12-16, this PC, automated):** clean `npm ci` PASS (Electron binary re-downloaded through
  `@electron/get`, `npx electron --version` v45.7.0); `npm ls semver` all 4 paths 7.8.6; `npm audit` **0** and
  `npm audit --omit=dev` **0**; typecheck, lint, build PASS; units **439/439**. Throwaway package
  `npm run package:windows -- --build-label=bug152-2026-12-16` PASS through `@electron/packager`: `app.asar` has 2,422
  entries, none named semver, and the same file list as the 0.1.30 candidate; bundled `node_modules` byte-identical to
  0.1.30 (only the five files of `957d54d` differ). Package deleted afterwards. NOT RUN: full `npm test`,
  `test:packaged`, update E2E (next release gate).

## BUG-151 — Serial suite once found the port list empty just after the chooser opened

- **Severity/status:** Low (one test run; no user report) / **Verified/Closed** as the radio's own connection drop, on the
  owner's explanation (2026-12-13); not an app defect. The drop itself was not captured in a log.
- **Discovered/environment:** 2026-12-13 15:09 local, Windows 11, `main` at `1eec9de` (Electron 45.7.0), owner's radio on
  **COM4** (USB 36B7:FFFF, listed as "PUYA CDC DEMO").
- **Reproduction:** none known. `npm run test:serial -- --port=COM4` failed on its first run only.
- **Expected/actual:** the chooser lists as many ports as the main process. Actually the main process had 1 and the
  chooser's list had 0 at that moment (`AssertionError 0 !== 1`, stage "cancel from the trusted chooser").
- **Evidence:** `test-results/rc-0-1-30-serial-com4.log`. Afterwards: **6/6** full runs 8 PASS
  (`serial-repeat-*.log`) and **25/25** recorded openings with matching lists (`serial-probe-*.log`; one
  `select-serial-port` event with 1 port each time in the two logs inspected).
- **Root cause:** not proven. The panel and its list are drawn together (`src/ui/permissions.ts`), so the list was empty
  in the state the UI had. Two candidates: Windows reported the port a moment after the request (first use since it was
  plugged in) and the test read the UI between two updates; or the radio's USB port dropped out briefly.
- **Owner's explanation (2026-12-13):** a known quirk of these Quansheng UV-K6 radios: the connection sometimes drops, the
  radio's screen fills with scribbled lines, and only restarting the radio fixes it. This matches the second candidate.
  An empty list while the port is gone is the chooser's intended behavior.
- **Fix:** none needed. If the list is empty while the radio's screen looks normal, reopen and record
  `select-serial-port`/`serial-port-added`/`-removed` first.

## BUG-150 — A PC with Smart App Control on installs VOID HORIZON but Windows blocks it from starting

- **Severity/status:** High on an affected PC (the browser cannot start); none where Smart App Control is off /
  **Open, signing on hold** (owner, 2026-12-22): the installer warns first (below); the block itself remains until the app is
  code-signed.
- **Discovered/environment:** 2026-12-13 15:14 local, Windows Sandbox on the build PC (guest Windows 11 24H2 build
  26100.10251), the 0.1.30 USB kit from `F:`, mapped read-only.
- **Reproduction:** on a Windows 11 with Smart App Control **On**, run the kit, then open the Desktop shortcut.
- **Expected/actual:** the browser starts, or the installer says beforehand that Windows will block it. Actually the install
  reports success, then starting it fails: "An Application Control policy has blocked this file."
- **Evidence:** `test-results/rc-0-1-30-sandbox/log.txt` and `diagnose.txt`: `VerifiedAndReputablePolicyState` = 1 (on);
  CodeIntegrity events 3033/3077 name `app-0.1.30\VOID HORIZON.exe`; `VOID HORIZON.exe` is NotSigned; no web mark.
- **Root cause/affected files:** the packaged executable has no Windows (Authenticode) signature, and Smart App Control blocks
  unsigned programs Microsoft does not recognise. The Ed25519 update signature is unrelated. 0.1.29 is unsigned too, so
  this is not expected to be new in 0.1.30 (0.1.29 was not run there). The November 23 Sandbox test started fine; the
  policy state was not recorded then. This PC has Smart App Control off; another owner PC updated and runs 0.1.30.
- **Workaround:** none inside VOID HORIZON. Smart App Control has no per-app exception. Turning it off lowers protection for
  the whole PC and Windows may not let it be turned back on; the PC's owner decides.
- **Partial fix (owner: "add it in"):** `scripts/install-from-share.ps1` reads the Smart App Control state (read only). On: it
  explains the block and asks "Install VOID HORIZON anyway?" with **No** as the default (`-Yes` also takes No). Evaluation:
  a one-line note, then the normal question. Off or unknown: unchanged. Patches `BUG-150_installer_warning.py` and
  `BUG-150_installer_warning_tests.py` (1 hunk each, replay 0). Commit `8614584`. It reaches PCs only through a kit or
  bootstrap built after this change.
- **Still open:** Windows still blocks the app on such PCs. The real fix is a trusted code-signing certificate (costs money).
  Researched 2026-12-13 (Microsoft Learn): Azure Artifact Signing Basic, about $9.99/month, individuals in the USA and
  Canada only, paid (pay-as-you-go) Azure subscription, identity check 1 to 30 business days, the validated legal name plus
  city/state/country are public in the certificate. It is Microsoft's preferred way to sign for Smart App Control; a pass
  is not promised there, so test in Windows Sandbox before relying on it.
- **Owner decision (2026-12-22):** "hold off on signing for now". Nothing bought or set up. Reopen the question if a PC with
  Smart App Control on needs the browser, or before a public download. Options checked that day (recheck before buying):
  - **SignPath Foundation:** free for open source; asks for an already released project with some reputation, a published
    signing policy and approval of every release. SignPath Foundation is the publisher shown. No public download yet, so
    probably not eligible.
  - **Certum Open Source, cloud:** EUR 49, 1 year, no card or reader. The certificate shows "Open Source Developer" plus the
    person's real name. Not confirmed that Smart App Control accepts it.
  - **Azure Artifact Signing:** as above; the price was not shown on Microsoft's page that day. Preferred choice if signing is
    needed: the likeliest to work, and one month is enough to test.
  - **Sectigo and similar:** about USD 211–220 a year from resellers; no benefit here.
  - A self-signed certificate does not help: only trusted providers count.
- **If signing goes ahead:** 6 program files in the 0.1.37 package are unsigned (`VOID HORIZON.exe`, `dxcompiler.dll`,
  `electron_wer.dll`, `ffmpeg.dll`, `vk_swiftshader.dll`, `vulkan-1.dll`; `d3dcompiler_47.dll` is signed by its maker). Sign
  every release before its update manifest is made, because signing changes the file hashes.
- **Verification (2026-12-13, automated):** RED first (the old installer installed without a word); then `test:install`
  **22/22** (1 new: on + unattended/Enter/n create nothing, on + y installs after one question, evaluation, off, unknown);
  typecheck, lint, build PASS. Windows Sandbox with Smart App Control really on (state 1) and a throwaway kit: Enter →
  warned, nothing created; y → warned, installed; starting it was then blocked, as the warning says. Logs
  `test-results/BUG-150-install.log`, `test-results/BUG-150-sandbox/`. NOT RUN: a real PC in evaluation mode.

## BUG-149 — Tab-drag test stage fails at random while the real mouse pointer rests over the test window

- **Severity/status:** Low (test harness only; no app code; it blocks the release gate) / **Verified/Closed**
  (automated, 2026-12-13, 12/12 repeats with the pointer in the place that failed).
- **Discovered/environment:** 2026-12-13 14:20 local, Windows 11, Node 24.19.0/npm 11.17.0, `claude/release-0-1-30` at
  `97f7ca7` (Electron 45.7.0), first gate run `rc-0-1-30-2026-12-13`, step full `npm test` → `test:shell`.
- **Reproduction:** rest the real pointer over the test window (screen 593,742) and repeat `npm run test:shell`.
- **Expected/actual:** 33 PASS. Actually 5 of 11 runs ended with "Condition timed out" while waiting for the drag
  preview. The same suite had passed in the full run on `claude/electron-45-7-0` 20 minutes earlier.
- **Evidence:** `test-results/rc-0-1-30-2026-12-13-attempt1-full-test.log`, `shell-drag-repeat-5.log`/`-6.log`. Event
  recordings `shell-drag-probe-2.log`/`-4.log`: right after the injected drag took pointer capture, the UI got a
  `pointermove` at x=507 y=687 with `buttons=0` (exactly the resting real pointer) and `lostpointercapture`. The
  window kept focus throughout. The passing run inspected (`-1.log`) has no such event.
- **Root cause/affected files:** `test/shell/run.ts` injects the mouse with `sendInputEvent`, but Chromium also reports
  the real pointer to the window under it, with its real (released) buttons. `src/ui/tab-drag.ts` correctly treats a
  lost capture as the end of the drag. In real use the dragging mouse is the real pointer, so the two cannot disagree:
  not an app defect. Not specific to Electron 45.7.0 as far as known (45.6.2 was not re-tested with the pointer there).
- **Fix:** the stage moves its own window beside the real pointer (asserted) and puts it back afterwards. The pointer is
  never moved. Patch `tools/patches/BUG-149_drag_stage_real_cursor.py` (3 hunks, replay 0). No stage added, so the
  open-bug marker stays at 33.
- **Verification (2026-12-13, this PC, automated):** typecheck, eslint on the file and build PASS; `test:shell` repeated
  **12/12**, 33 PASS each, pointer at 594,743 before and after (`test-results/BUG-149-green-*.log`).
- **Limit:** moving the mouse onto the test window during this stage can still interrupt it.
- **Fixing commit:** `774ba9a`.

## BUG-148 — Install kit README dates the kit in UTC, a day ahead on evening builds

- **Severity/status:** Low (cosmetic; the kit's contents, hashes and signature are unaffected) / **Verified/Closed**
  (automated regression RED → GREEN, and a real kit built from the share on a Dec 8 evening, 2026-12-08). Not merged
  yet; the kit on `F:` (0.1.29) still says 2026-12-09 until the next kit build.
- **Discovered/environment:** 2026-12-08 ~16:45 local (UTC−8), Windows 11, `main` at `1c59f4e`, building the 0.1.29
  USB kit on `F:` with `npm run release:kit`.
- **Reproduction:** build a kit after 16:00 local (Pacific time); open `README.txt` in the kit.
- **Expected/actual:** "made 2026-12-08" (the local day it was built). Actually "made **2026-12-09** on the build PC".
- **Evidence:** first line of `F:\VOID HORIZON Install Kit\README.txt`; `test-results/rc-0-1-29-kit.log`.
- **Root cause/affected files:** `scripts/release-kit.mjs:90` uses `new Date().toISOString().slice(0, 10)`, the UTC date.
- **Fix:** the README line uses the build PC's local calendar day (`getFullYear`/`getMonth`/`getDate`). Patch
  `tools/patches/BUG-148_kit_local_date.py` (1 hunk, replay 0). Regression patch `BUG-148_kit_local_date_tests.py`
  (4 hunks, replay 0): `runScript` (`test/update/fixtures.ts`) takes optional extra environment variables; the install
  suite builds its kit with `TZ` set to a zone on another day than UTC at that moment (UTC+14 from 12:00 UTC, otherwise
  UTC−12), asserts that precondition, and requires the README to name that zone's day.
- **Verification (2026-12-08, this PC, automated):** RED before the fix: `test:install` failed with `README says
  "2026-12-09"; the build PC's day in Etc/GMT+12 was 2026-12-08`. After: `test:install` **21/21** (1 new); typecheck,
  lint, build PASS; units 438/438; `test:updates` 6/6 (shares `runScript`). Real check: `npm run release:kit` from
  `C:\VoidHorizonUpdates` into a scratchpad folder at 16:49 local (00:49 UTC Dec 9) wrote "made **2026-12-08** on the
  build PC"; that throwaway kit was deleted, the stick not touched (`test-results/bug-148-kit-date-check.log`).
- **Fixing commit:** `17c82f1`.

## BUG-147 — Open-bug gate still expected 32 shell stages after tab rearrangement added a 33rd

- **Severity/status:** Low (test harness only; no app code; it blocks the release gate) / **Verified/Closed**
  (automated, 2026-12-08 0.1.29 gate rerun).
- **Discovered/environment:** 2026-12-08 16:14 local, Windows 11, Node 24.19.0/npm 11.17.0, `claude/release-0-1-29`
  at `f8f52d3` (Electron 45.6.2), gate `rc-0-1-29-2026-12-08`, step `npm run test:open-bugs -- --build-label=rc-0-1-29-2026-12-08 --repeat=10`.
- **Reproduction:** on any commit since `1dfb07e`, run the open-bug gate: group `blank-popup` (BUG-071) fails.
- **Expected/actual:** a fully passing shell suite satisfies the group. Actually it failed with "Missing fresh
  completion marker: Shell summary: 32 PASS"; the shell log said `Shell summary: 33 PASS` with no FAIL line; 4/20
  groups PASS, 1 FAIL, 15 NOT RUN.
- **Evidence:** `test-results/open-bugs-o8zj94/report.json` and `blank-popup.log` (33 lines starting with PASS);
  `test-results/rc-0-1-29-2026-12-08-open-bugs.log`.
- **Root cause/affected files:** `test/open-bugs/plan.ts` requires the literal shell count. Tab rearrangement (`1dfb07e`)
  added a shell stage (32 → 33); its merge was gated with full `npm test` and `test:packaged`, not `test:open-bugs`, so
  the stale marker surfaced only at the release gate. Every other marker in the plan matched the current suites
  (checked against the same gate's full `npm test` log).
- **Fix:** marker `Shell summary: 33 PASS`. Patch `tools/patches/BUG-147_open_bug_shell_marker.py` (1 hunk, replay 0).
- **Verification (2026-12-08, this PC, automated):** typecheck PASS; eslint on the file PASS; the open-bug gate rerun
  on the **same** gated packages (executable hashes unchanged), 16:24–16:28 local: **20/20 groups PASS**, 0 FAIL, 0 NOT
  RUN, packaged 99/99, runtime 45.6.2 (`test-results/open-bugs-jxhCsr/report.json`,
  `test-results/rc-0-1-29-2026-12-08-open-bugs-rerun.log`).
- **Fixing commit:** `30e785c`.

## BUG-146 — YouTube Shorts cut off at 100 % zoom: the window never opened tall enough or remembered its size

- **Severity/status:** Medium (YouTube Shorts unusable without zooming out; Brave shows them whole) / **Verified/Closed**
  (owner-confirmed on a source preview 2026-12-07; full `npm test` and package gate PASS 2026-12-08). Not released yet.
- **Discovered/environment:** 2026-12-07 ~20:50 local, owner photos of VOID HORIZON and Brave side by side on this PC's
  display (2880×1800 at 200 % = 1440×900, work area 852 tall; AMD Radeon 880M), `youtube.com/shorts/6SuyYv9agKE`,
  zoom 100 % in both.
- **Reproduction:** open any Short in a window shorter than the default (or the default window moved down): the player
  runs past the bottom of the page and its lower part (title, channel, chips) is cut off. Brave on the same screen shows
  the whole player.
- **Expected/actual:** the Short fits at 100 % like in Brave. Actually VOID HORIZON always opened at a fixed 1280×800
  and never remembered a resize, move or Maximize, so each launch gave 765 px of content under the 132 px header =
  **633 px of page**.
- **Evidence (automated measurement, 2026-12-07, hidden window, plain Chromium user agent):** YouTube sizes the Shorts
  player to the page height but never below **315×576**, placed 56 px from the top, so it needs **≥ 632 px** of page.
  Page heights 600→630 cut 31→1 px; 635 and 640 fit; 700 gives 340×605. VOID HORIZON's header (title bar 29 + 132)
  is about 80 px taller than Brave's, and Brave opens near full height and remembers its window, so Brave had ~750 px.
  The photo also shows the comments panel open, which moves the player left of centre; YouTube does that in every
  browser.
- **Root cause/affected files:** `src/main/browser-shell.ts` (fixed `BaseWindow` 1280×800, nothing saved),
  `src/main/browser-windows.ts`, `src/main/main.ts`.
- **Fix:** new `src/main/window-placement.ts`. The first window opens centred, 1280 wide and as tall as the work area
  (at most 1080): 852 tall here, **≈685 px of page**. The normal window's restored bounds and Maximize state are saved
  to `<userData>/window.json` (schema 1, exact shape, never set aside, a newer schema left alone) when it closes and
  reused at the next launch, fitted fully inside the display they overlap most (a gone monitor falls back to the
  default; bounds hanging off the bottom are moved up). Private windows open 24 px down and right of the normal window,
  copy its Maximize state and save nothing. Shells built directly by tests keep 1280×800. Patches
  `tools/patches/BUG-146_window_placement.py` (16 hunks) and `BUG-146_window_placement_tests.py` (2 hunks), both replay 0.
- **Limits:** on a screen whose work area is under about 800 px tall (for example 1280×720 at 150 %), even a maximized
  VOID HORIZON leaves under 632 px of page because of the taller header, so Shorts would still be cut there; a more
  compact header would be a separate design change. Window state while minimized or fullscreen (F11) is not saved
  (the last normal state is).
- **Verification (2026-12-07, this PC, automated):** typecheck, lint, build PASS; units **438/438** (6 new: default
  size and page-height margin, fitting, display choice, cascade, exact-shape parsing, store writes/damage/newer
  schema); `test:restore` **11/11** (1 new, real windows through the production window manager: full-height first
  window with ≥ 632 px of page, move/resize saved and restored, Maximize saved and restored with its restored bounds,
  private window cascades maximized and leaves `window.json` byte-identical, off-screen bounds open on screen);
  `test:private` 12/12 and `test:scheduled` 7/7 (both open windows through the same manager).
- **Verification (owner, 2026-12-07):** on the throwaway-profile preview (`--user-data-dir=%TEMP%\vh-shorts-preview`,
  which saved `window.json` 1280×852 at 21:15): "looks good now".
- **Verification (2026-12-08, this PC, automated, at `0244a90`):** full `npm test` 06:44–06:54 exit 0, **709** native
  PASS lines (708 + 1), 0 FAIL, units 438/438, restore 11/11; log `test-results/bug-146-full-test-2026-12-08.log`.
  Package gate `bug-146-2026-12-08` (production + fixture) exit 0, `test:packaged` **99/99**, `window-placement`
  present in the packaged `app.asar`; logs `test-results/bug-146-2026-12-08-*.log`.
- **Fixing commit:** `0244a90`.

## BUG-145 — Shipped DOMPurify 3.4.17 is inside two new SAFE_FOR_TEMPLATES advisories

- **Severity/status:** Low in VOID HORIZON (the advisories need an option and a template engine the app does not use;
  the production audit was no longer clean, which blocks a release) / **Verified/Closed** (automated, 2026-12-05 0.1.28
  gate).
- **Discovered/environment:** 2026-12-05, Windows 11, Node 24.19.0/npm 11.17.0, `claude/release-0-1-28` at `50aca6a`
  (Electron 45.6.1 pin), during the dependency check for the runtime bump. The 0.1.27 gate (2026-12-02) recorded 0/0.
- **Reproduction:** `npm install`, then `npm audit --omit=dev`: 1 high, `dompurify <=3.4.18` (direct dependency).
- **Expected/actual:** shipped dependencies audit clean, as at every earlier gate; advisories published to the GitHub
  database on 2026-12-03 now flag the pinned 3.4.17.
- **Evidence:** [GHSA-qm7q-q8h9-jg8q](https://github.com/advisories/GHSA-qm7q-q8h9-jg8q) (CVE-2026-140391, moderate,
  < 3.4.18) and [GHSA-hrxw-jjj6-2g2j](https://github.com/advisories/GHSA-hrxw-jjj6-2g2j) (CVE-2026-144292, high,
  < 3.5.0): `SAFE_FOR_TEMPLATES` bypasses where template expressions reassemble when the sanitized output is re-parsed
  and compiled by a template engine (Vue, AngularJS). Both pages state that `SAFE_FOR_TEMPLATES: true` is required.
  `src/main/document-sanitizer.ts` passes string input with `USE_PROFILES`, `FORBID_TAGS`, `FORBID_ATTR` and
  `ALLOWED_URI_REGEXP` only, and the viewer has no template engine, so the app was not exploitable this way. DOMPurify
  3.5.0's notes say "There will be no further 3.4.x release."
- **Root cause/affected files:** upstream library advisory; `package.json` / `package-lock.json` pin.
- **Fix:** pin **3.5.1** (latest, 2026-12-02; same licence; no new packages). Release notes for 3.5.0 and 3.5.1 reviewed:
  behaviour changes are limited to `SAFE_FOR_TEMPLATES`, `IN_PLACE`, custom elements, DOM-node input, `WHOLE_DOCUMENT`
  and `RETURN_DOM`, none used here. Patch `tools/patches/BUG-145_dompurify_3_5_1.py` (1 hunk; replay 0); lockfile by
  npm, DOMPurify lines only.
- **Verification (2026-12-05, this PC, automated):** `npm audit --omit=dev` **0** and `npm audit` **0**; `npm ls`
  dompurify 3.5.1; build PASS; units **431/431**; `test:viewer` **26/26**, including the isolated renderer removing
  script, handlers, `javascript:` URLs, SVG/MathML, frames, forms, styles and mXSS payloads, and DOCX keeping web links.
- **Verification (gate `rc-0-1-28-2026-12-05` at `4c5d84f`):** `npm ci` then full and production audit **0**; `npm ls`
  dompurify 3.5.1; full `npm test` exit 0 (viewer suite inside it PASS); packaged **99/99** (the packaged viewer converts
  Markdown/DOCX and cleans them with DOMPurify from the ASAR). See `docs/RC-0-1-28-2026-12-05.md`.
- **Fixing commit:** `498a710`.

## BUG-144 — Build tooling resolves newly advised cross-spawn, glob and minimatch versions

- **Severity/status:** Medium (development/release tooling only; nothing ships in the package) / **Verified/Closed**
  (automated, 2026-12-02 0.1.26 gate).
- **Discovered/environment:** 2026-12-02, Windows 11, Node 24.19.0/npm 11.17.0, `claude/release-0-1-26` at `b8dbdc8`
  (0.1.26 on Electron 45.6.0), during the dependency check for the Electron bump. The 2026-11-29 gate recorded 0/0.
- **Reproduction:** `npm ci`, then `npm audit`: 12 vulnerabilities (11 high, 1 critical). `npm audit --omit=dev`: 0.
- **Expected/actual:** release tooling audit clean, as at every earlier gate; advisories published after 11-29 now flag
  the resolved tooling versions.
- **Evidence:** [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) cross-spawn <7.1.0 (critical,
  command injection on Windows when spawning batch files; resolved 7.0.6 via eslint and `@electron/packager` →
  `@malept/cross-spawn-promise`). [GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c) glob
  13.0.5–14.0.5 (high). [GHSA-cf2h-pxjq-68xw](https://github.com/advisories/GHSA-cf2h-pxjq-68xw),
  [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) and
  [GHSA-hqmv-qgp3-jx75](https://github.com/advisories/GHSA-hqmv-qgp3-jx75) minimatch ≤11.0.7 (high). The Electron
  45.6.0 lockfile change touched only the electron entries, so the bump did not introduce these.
- **Root cause/affected files:** `package.json` `overrides` (BUG-130's exact pins glob 14.0.3 / minimatch 11.0.3) and
  `package-lock.json` (cross-spawn 7.0.6 within its consumers' ranges).
- **Fix:** raise the exact overrides to glob **14.0.7** / minimatch **11.0.10** (its dependencies move inside their ranges:
  `@isaacs/nonrecursive-glob-match` 1.0.3 → 1.1.0, same author, BlueOak-1.0.0; brace-expansion 5.0.12 → 5.1.2) and refresh cross-spawn to
  **7.1.2** inside the existing `^7.0.6` / `^7.0.1` ranges (no new override). No `npm audit fix --force`, no toolchain
  major changes; direct pins unchanged. Patch `tools/patches/BUG-144_build_tool_audit.py` (2 hunks; replay 0).
  Lockfile changes: exactly those five packages.
- **Verification (2026-12-02, this PC, automated):** `npm audit` **0** (exit 0) and `npm audit --omit=dev` **0**;
  `npm ls` shows glob 14.0.7 / minimatch 11.0.10 (overridden) and cross-spawn 7.1.2 on every path. Typecheck, lint,
  build PASS; units **427/427**. Lint still covers `src` (92), `test` (193), `scripts`, `tools` and skips
  `out`/`node_modules`/`release` (2,675 files; most of the rest are old worktree copies under `.claude\worktrees`, which
  the config never ignored — pre-existing, unchanged).
- **Verification (gate `rc-0-1-26-2026-12-02` at `f4c741c`):** `npm ci` then full and production audit **0**; lint
  PASS; packaging with the new glob/minimatch produced production and companion ASARs **byte-identical** to the 11-29
  candidate built with the old tooling (`25bd5a52…b89d`, `d60bbb33…0dfe`); packaged 97/97; full `npm test` exit 0.
  See `docs/RC-0-1-26-2026-12-02.md`.
- **Fixing commit:** `f4c741c`.

## BUG-143 — List scriptlet rules (##+js) never ran; no script support for pop-unders and anti-adblock

- **Severity/status:** Medium (owner feature request plus a gap: EasyPrivacy's ~34 scriptlet rules were parsed and
  dropped) / **Fixed — awaiting verification** (automated PASS; owner check on real sites pending).
- **Discovered/environment:** 2026-11-28, owner: "Let's try the scripts method" for aggressive adult-site ads. Owner
  chose the uBlock filters list as the rule source and scriptlets in Balanced and Strict. Source 0.1.24, Electron 45.5.0.
- **Reproduction:** a site with `site##+js(nowoif)` in its lists opens an unlisted ad pop-up on click; an
  `acs`/`aopr` anti-adblock or pop-under script runs unhindered.
- **Expected/actual:** the selected scriptlet runs before page scripts. Actually scriptlets were deliberately off (no
  resources loaded, engine script bodies dropped), so every `##+js` rule was ignored.
- **Evidence:** bundled lists: EasyList 0 scriptlet rules, EasyPrivacy ~34, Fanboy 1 (ABP `#$#`, not supported).
  uBlock filters (`filters.min.txt`, 2026-11-28): 9,572 scriptlet rules, 972 on adult-looking sites.
- **Root cause:** design choice from Phase 1b (never execute downloaded scriptlet code), with no safe alternative yet.
- **Fix (part 1, engine):** `tools/patches/BUG-143_filter_scriptlets.py` (8 hunks; replays 0) plus new
  `src/main/shield/scriptlets.ts` and `src/main/shield/scriptlet-preload.ts`. Lists select one of VOID HORIZON's own
  fixed scriptlets by name with string arguments: `aopr`, `aopw`, `acs`, `set`, `nowoif`, `nostif`, `nosiif`, `aeld`,
  `rmnt` (74% of uBlock's scriptlet rules, ~86% on adult sites). The code is authored here from uBlock Origin's
  documented behaviour, ships in the app, and is never downloaded or built from list text. A synchronous preload
  request installs them in the page's main world before page scripts. Top frame only; never on YouTube player origins
  (BUG-128's opt-in governs YouTube); "Off for this site" and `#@#+js` exceptions honoured. Part 2 (bundled, updatable
  uBlock filters list) follows in its own commit.
- **Verification (2026-11-28, this PC):** automated PASS: typecheck, lint, build; units **407/407** (14 new: name map,
  bounds, real EasyPrivacy through both engine paths, exceptions/scope, page runtime against stand-in globals,
  self-containment when recompiled from source); new native `npm run test:scriptlets` **10/10** (each scriptlet in real
  Chromium, before the first script; nowoif's refused pop-up never reaches the fixture server; other host, YouTube
  player origin, site Off and private window). RED check: with the preload registration removed from `out/` the suite
  fails at "listed site". `scriptletsFor` costs ~11 µs per page (18 µs with uBlock filters loaded). NOT RUN: full
  `npm test`, package gate, owner check on real sites.
- **Fix (part 2, uBlock filters list):** `tools/patches/BUG-143_ublock_filters_list.py` (71 hunks; replays 0; a
  clean-HEAD copy reproduces the tree byte for byte) plus new `src/main/shield/list-format.ts`. `uBlock filters`
  (`202611281629`, GPL-3.0, unmodified, licence text beside it) is bundled, on in Balanced and Strict, shown in
  Filter lists, and updated from `ublockorigin.github.io` (redirects stay on the list's own host). Its version is
  its `! Last modified:` time in UTC; each list must keep its header format, so an EasyList file without
  `! Version:` is still refused. `!#if` blocks are evaluated as desktop Chromium on every engine (parsed,
  deserialized, pop-up). List scriptlets now skip the whole YouTube family (`youtube.com` and subdomains,
  `youtube-nocookie.com`, `youtubekids.com`); before this they were held back only on the two player origins, but
  uBO has scriptlet rules for `music.`/`tv.youtube.com` too. Found while testing: the test list server let
  unmapped list URLs through, so one earlier unit run probably fetched the real uBlock list (public GET, no profile
  data). It now maps both hosts to loopback and refuses anything else.
- **Verification part 2 (2026-11-28, this PC, Electron 45.5.0, test windows visible):** automated PASS: typecheck,
  lint, build; units **420/420** (new: list-format 4, list-env 4, uBlock update/restart, format change, dateless
  uBlock, cross-host redirect, YouTube-family exclusion). Native exit 0: spike 87/0/0, strict 12, youtube 12, player
  14, variants 7, private 12, popups 11, procedural 7, scriptlets 10, inspector 10, shell 32, media 13, updates 6,
  scheduled 7, lists 8. Effect on the bundled list: 9,657 `##+js` rules, 7,175 (74%) run; pornhub 6 calls,
  spankbang 4, xvideos 7, xhamster 3; YouTube 0. Startup parse +142 ms Balanced, +88 ms Strict (both engines).
  YouTube Layer 1 still covers every case; exact rule attribution is now checked on the EasyList family alone,
  because uBO blocks some of the same endpoints with its own rules. **YouTube canary (automated, owner asked for
  it, 2026-11-28 17:24/17:30, bundled lists incl. uBlock filters `202611281629`):** Balanced **PASS 5/0/0**, Strict
  **PASS 5/0/0** (no ad seen in 5 plays of ~61 s each; no refusal signals). PASS means no ad seen in these plays,
  not that all ads are blocked. The Strict row says `46f209a+dirty` only because the Balanced run had just
  appended its row to `docs/YOUTUBE-CANARY.md`. **Owner-confirmed (2026-11-28, preview build):** "Those ads aren't
  slipping in now on the adult site. Youtube works great." **Full `npm test` (automated, 2026-11-28, at `d87301a`):**
  exit 0. Units 420/420, spike 87/0/0, all 51 suites passed (696 PASS lines), 0 FAIL. Serial "connect a real port"
  NOT RUN as designed (no `--port`). **Serial with the owner's radio (automated, owner asked for it):**
  `test:serial --port=COM4` **8 PASS, 0 NOT RUN** (open/close at 38400 baud, nothing written). **Package gate
  (automated, label `filter-scriptlets-2026-11-28`, production + fixture):** `test:packaged` **95 PASS**, 0 FAIL,
  exit 0; ASAR byte-matches 91 compiled modules and 15 curated assets; `resources\filter-notices\` carries
  `NOTICE.md`, `PROVENANCE.json` and `ublock-filters-LICENSE.txt`; the filter parser worker runs inside the package.
- **Not fixed by this entry:** other scriptlets (`no-fetch-if`, `json-prune`, `trusted-*`, `rpnt`, …: counted and
  ignored), subframes, ABP `#$#` snippets, AdGuard `#%#` scriptlets. uBlock filters has no update compatibility
  probe (EasyList and EasyPrivacy have one). uBO's YouTube network/cosmetic rules do apply; only the canary can say
  whether YouTube still accepts that (BUG-128).
- **Fixing commit(s):** part 1 `74e8b0d` (`feat: BUG-143 run list scriptlet rules with VOID HORIZON's own fixed
  scriptlets`); part 2 `c4f6a70` (`feat: BUG-143 bundle and update the uBlock filters list in Balanced and
  Strict`). Branch `claude/filter-scriptlets`; not merged, not released.

## BUG-142 — Procedural cosmetic rules (#?# … :has-text) in EasyList/Fanboy never applied

- **Severity/status:** Medium (cosmetic gap in the flagship lists; network blocking unaffected) / **Fixed — awaiting
  verification** (automated PASS; owner check on real sites pending).
- **Discovered/environment:** 2026-11-28, Claude Code, while answering the owner's engine question (Brave adblock-rs,
  AdGuard TSUrlFilter, uBO Lite) and following up BUG-141's "fake buttons / misleading links" note. Source 0.1.24,
  Electron 45.5.0, bundled lists `202611232117`.
- **Reproduction:** open a site with an EasyList `#?#` rule, e.g. `discord.com#?#.wrapper__0d616:has-text(Get Reward)`;
  the element stays visible. In code: `HorizonShield.fromLists(easylist).proceduralRulesFor(...)` had nothing to return.
- **Expected/actual:** the 289 EasyList and 401 Fanboy procedural rules hide their elements on their sites. Actually
  none ran.
- **Root cause:** three layers. (1) Ghostery 2.20.1's `detectFilterType` returns `NOT_SUPPORTED` for every `#?#` line
  (ABP/AdGuard form; uBO's `##` form of the same rule is parsed). (2) `loadExtendedSelectors` defaults to `false`, which
  drops extended rules even in `##` form. (3) VOID HORIZON asked for `getExtendedRules: false`, and Ghostery's Electron
  preload has no procedural matcher anyway (an earlier HANDOFF note assumed it had).
- **Fix:** `tools/patches/BUG-142_procedural_cosmetics.py` (14 hunks; replays 0) plus new `src/main/shield/procedural.ts`,
  `src/main/shield/procedural-preload.ts`, `scripts/bundle-preloads.mjs`. Lines with `#?#` / `#@?#` and a domain-list
  prefix are rewritten to `##` / `#@#` for the main engine (startup and worker), `loadExtendedSelectors: true`, the
  marker CSS rides with the cosmetic stylesheet, and a new sandboxed frame preload marks matching elements with
  Ghostery's own matcher (bundled at build time). Hide-only: action rules (`:remove()`, `:style()`) are not sent.
  Design: `docs/ARCHITECTURE.md` → "Engine choice review and BUG-142 procedural cosmetics".
- **Verification (2026-11-28, this PC):** see the HANDOFF entry of the same date for the run list. Automated PASS:
  typecheck, lint, build; units **393/393** (12 new: rewrite, bounds, real bundled EasyList/Fanboy through the startup
  and worker engines, exception/scoping, bundle self-containment, channel, page helpers); new native
  `npm run test:procedural` **7/7** (`:has-text`, regex text, nested `:has`, `:upward`, late DOM/text changes, action
  rule not applied, no page-world leaks, other host untouched, "Off for this site", private window). RED check: with the
  preload registration removed from the build output the suite fails at "first load". NOT RUN: full `npm test`, package
  gate, owner check on real sites.
- **Not fixed by this entry:** action rules, generic procedural rules (none bundled), subframes, scriptlets, lists
  beyond easylist.to.
- **Fixing commit(s):** `93c94d9` (`fix: BUG-142 apply the lists' procedural (#?# :has-text) hiding rules`), branch
  `claude/procedural-cosmetics`; not merged, not released.

## BUG-141 — EasyList pop-up rules ($popup) never ran; click-triggered ad pop-ups opened as tabs

- **Severity/status:** High (blocking gap in Horizon Shield's flagship lists) / **Fixed — awaiting verification**
  (automated PASS; owner check on real sites pending).
- **Discovered/environment:** 2026-11-27, owner report: on adult sites, clicking the page opens a pop-up, plus
  misleading links/fake buttons and pre-roll video ads get through. Installed 0.1.24, Electron 45.5.0, bundled lists
  `202611232117`. Investigated from source (Claude Code).
- **Reproduction:** on a page whose script calls `window.open(<ad server>)` from a document-wide click listener (or a
  `target=_blank` link to an ad server), click anywhere.
- **Expected/actual:** EasyList's `$popup` rules for that ad server refuse the pop-up. Actually it opened as a
  foreground tab and loaded the ad.
- **Root cause:** `@ghostery/adblocker` 2.20.1 has no `popup` content type. `NetworkFilter.parse` returns `null` for
  an unknown type, so all 2,978 `$popup` lines in the bundled lists (EasyList's general, third-party, specific and
  **adult** pop-up sections; 3 of them are "every third-party pop-up from these sites" rules covering 150+
  streaming/adult sites) were silently dropped. `TabManager` admitted any gesture pop-up to any web address, and a
  pop-up's document is a main frame, which the engine never blocks.
- **Fix:** new `src/main/shield/popup-filters.ts` plus `tools/patches/BUG-141_popup_rules.py` (32 hunks; replays 0).
  The lists' `$popup` rules are rewritten into a second, network-only engine per Shield set (startup and list-update
  worker). `PolicyPipeline.decidePopup` judges a target against the opener's page, honours "Off for this site",
  reports a `popup` decision and fails closed. `TabManager` refuses a matching pop-up/new tab before anything is
  created, and cancels and closes a pop-up whose navigation or redirect matches before its first page. No new
  `webRequest` listener. Design: `docs/ARCHITECTURE.md` → "BUG-141 pop-up rules".
- **Verification (2026-11-27, this PC):** automated PASS: typecheck, lint, build; units **381/381** (6 new, including
  the real bundled EasyList and the worker path); new native `npm run test:popups` **11/11** (fixture ad server never
  receives click-anywhere, `target=_blank`, blank-then-assigned or redirect-hop pop-ups; negative control: with
  "Off for this site" the same click reaches it); spike 87/0/0; blob-popups, pdf-popups, inspector, lists, updates,
  strict, scheduled, private, shell exit 0 on the final code (8, 22, 10, 8, 6, 12, 7, 12, 32 PASS). NOT RUN: full `npm test`, package gate (the packaged worker assertion was
  updated for the new worker result), owner check on the sites from the report.
- **Not fixed by this entry (separate work):** pre-roll video ads, fake download/play buttons that only `:has-text`
  procedural cosmetics or scriptlets hide, tab-unders, and ad domains missing from EasyList.
- **Fixing commit(s):** `c9a7f28` (`fix: BUG-141 apply EasyList pop-up rules to pop-ups and new tabs`), branch
  `claude/popup-rules`; not merged, not released.

## BUG-140 — Permission suite intermittently gets NotFoundError for the embedded synthetic camera

- **Severity/status:** Low (test harness; no product symptom known) / **Investigating**.
- **Discovered/environment:** 2026-11-24, `npm run test:permissions`, Windows 11, Electron 45.4.1, this PC (CH340 USB
  serial cable plugged in, Brave closed).
- **Reproduction:** run `npm run test:permissions` a few times.
- **Expected/actual:** stage 3 expects the embedded frame's `getUserMedia({video:true})` to be refused with
  `NotAllowedError` before its camera grant. Sometimes it is `NotFoundError` ("no device"), and the stage fails.
- **Evidence:** on branch `claude/web-serial-chooser`, 2 failures in 3 runs. On untouched `d6622cc` (0.1.22, throwaway
  worktree, same `node_modules`), 1 failure in 3 runs with the same assertion. So it predates BUG-139 and is not caused
  by it. Not recorded before today; the 0.1.20–0.1.22 gates passed it.
- **Root cause:** unknown. The suite relies on `--use-fake-device-for-media-stream`. `NotFoundError` means Chromium found
  no video device at that moment. Not established whether this is the fake device starting late or something on this PC.
- **Fix:** none yet. Do not loosen the assertion: `NotFoundError` would hide a real allow/deny regression.
- **Next:** time the first fake-device enumeration in that frame, and compare with the cable unplugged.

## BUG-139 — Web Serial sites cannot connect: requestPort() always fails with "No port selected by the user"

- **Severity/status:** Medium (compatibility; Brave works) / **Verified/Closed** 2026-11-24 (owner-confirmed on UV Studio).
- **Discovered/environment:** 2026-11-24, owner report with screenshots. `https://armel.github.io/uvstudio/#live` (UV
  Studio 2.7.0, radio programmer and firmware flasher), installed 0.1.22, Electron 45.4.1. Brave shows "armel.github.io
  wants to connect to a serial port" with `USB Serial (COM3)`. VOID HORIZON shows no chooser, and the site reports
  "Connection error: Failed to execute 'requestPort' on 'Serial': No port selected by the user."
- **Reproduction:** open the site, press Connect.
- **Expected/actual:** a port chooser like Brave's, then a working connection. Actually the request is refused at once.
- **Root cause:** two gaps. (1) Electron has no chooser: with no `select-serial-port` handler it cancels the request.
  (2) Even with a chooser, `setDevicePermissionHandler(() => false)` (`src/main/permissions.ts`) blocks `port.open()`.
  A probe with the owner's CH340 on COM3 got `NetworkError: Failed to open serial port`, and opened the port once the
  handler admitted it. Serial was a documented "remains blocked" limitation, not a regression.
- **Fix:** `src/main/serial.ts` (new) plus `tools/patches/BUG-139_web_serial_chooser.py` (37 hunks; replays 0). The trusted
  **Connect a serial port** chooser shows the requesting origin and the live port list. Only top-level HTTPS/loopback
  pages with a user gesture can ask. Cancel, navigation, close, crash, tab switch or another panel refuse the request. A
  connected port is admitted for that origin, in memory, for the run. **Block all permissions** and private-window
  disposal forget it. HID/USB stay blocked. Design: `docs/ARCHITECTURE.md` → "BUG-139 Web Serial chooser".
- **Verification (2026-11-24, this PC):** automated PASS: typecheck, lint, build; `test:unit` 375/375 (8 new serial);
  `test:serial` 7 PASS + 1 NOT RUN (no `--port`); with `--port=COM3` on the owner's cable **8/8**, including connect,
  open/close at 38400 baud with nothing written, origin-scoped `getPorts`, private isolation, Block all → `NetworkError`.
  `test:shell` 32 PASS, `test:accessibility` 18/18 at each scale. `test:permissions` 12/12 on a rerun; its intermittent
  stage-3 failure is BUG-140 and also happens on the untouched build.
- **Owner-confirmed (2026-11-24):** source preview of `33619e7` on a throwaway profile. UV Studio "connected and flashed
  fine" through the new chooser with the owner's cable and radio (owner's words; exact port and firmware not given). The
  full `npm test` and package gates follow in the 0.1.23 candidate.
- **Fixing commit(s):** `33619e7` (`fix: BUG-139 add a Web Serial port chooser`).

## BUG-138 — Packaged gate expected 71 native checks after the link menu added four

- **Severity/status:** Low (test gate; no product defect) / **Verified/Closed** 2026-11-16 (unchanged gate rerun).
- **Discovered/environment:** 2026-11-16 05:19, 0.1.18 candidate gate `npm run test:open-bugs --
  --build-label=rc-0-1-18-2026-11-16 --repeat=10` on `107228b` (Electron 45.3.3), Windows 11, worktree
  `claude/dark-light-mode-toggle-8ba6e1`. Result 19/20; the `package` group failed (report
  `test-results/open-bugs-xrL6je/report.json`, `package.log`).
- **Expected/actual:** expected the packaged suite to pass. Actually all **75** packaged native checks passed, including
  the four right-click link-menu stages, but `test/packaged/run.ts` asserted `native.passed === 71` (`75 !== 71`).
- **Root cause:** the packaged fixture runs `textEditingChecks` (`test/packaged/native.ts`). The link menu (`29ea040`)
  added four stages there without raising the hard-coded packaged count; its record listed the package gate as NOT RUN.
  Same shape as BUG-117.
- **Fix:** expect 75 (`test/packaged/run.ts`). Patch `tools/patches/BUG-138_packaged_native_count.py` (replays 0). The
  test runner isn't packaged, so the candidate's production files are unchanged.
- **Verification:** unchanged rerun on the same packages at `4bc6ee6`: **20/20 groups**, packaged **95/95** (report
  `test-results/open-bugs-owJJIC/report.json`).
- **Fixing commit(s):** `4bc6ee6`.
- **Lesson:** a change that adds stages to `test/packaged/native.ts` paths must raise the count in `test/packaged/run.ts`
  in the same commit, or run the package gate before calling it done.

## BUG-137 — Viewer save-history suite intermittently times out on the POST form click

- **Severity/status:** Low (test harness; no product symptom observed) / Investigating.
- **Discovered/environment:** 2026-11-07 17:22, 0.1.14 candidate gate, full `npm test` (real clipboard included) on
  `07bab02`, Windows 11, Electron 45.2.2, worktree `claude/infallible-poitras-814d56`.
- **Reproduction:** `npm test`; seen once in `test:viewer-save-history`, after its first three checks passed.
- **Expected/actual:** the fourth check focuses a fixture form page, sends a synthetic mouse click at (30, 30) and waits for
  the POST result to open as `post.json`. Actual: "Viewer save history condition timed out" (`checks.ts`, the wait after
  the click), failing `npm test`.
- **Evidence:** `test-results/rc-0-1-14-npm-test.log` (ignored). Three standalone reruns right after, same build: 7/7 each
  (`rc-0-1-14-viewer-save-history-rerun{1,2,3}.log`). In the same `npm test` run, `test:viewer` passed its main-frame
  POST check (26/26).
- **Root cause:** unknown. Leading hypothesis: the synthetic click arrived before input focus settled (the same shape as
  the native key probes), so no submit happened. Not established. BUG-129's main-frame header hook is in this path; the
  passing standalone reruns and viewer POST check do not point to it, but do not exclude it.
- **Next:** if it recurs, record the page URL and whether `/export` was requested, to separate "click dropped" from
  "submit failed". Do not lengthen timeouts blindly.
- **November 10:** did not recur in the 0.1.15 candidate's full `npm test` (`f1e30a4`, Electron 45.2.3; 7/7, first run).
- **Fixing commit(s):** none.

**November 11 — BUG-128 closed on owner multi-day acceptance:** from 0.1.13 (November 4) through 0.1.16, with
**Remove YouTube video ads (experimental)** ticked and signed in on both PCs, the owner reports no video ads, no
ad-blocker refusal, no trouble on first use in the morning, and working playlists, mini player and taskbar
minimize/restore. Known cost: a few seconds of spinner and YouTube's "Experiencing interruptions?" popup when a
video starts. The setting stays experimental and off by default. BUG-133 stays Investigating because the refusal
it depends on has not come back. [Entry](#bug-128--youtube-refuses-playback-with-easylist-enabled).

**November 7 — BUG-129 closed on owner PASS in 0.1.14:** after updating to 0.1.14, the other PC signed in to Google
fresh and showed the owner's YouTube videos. Before the fix, the other PC (installed 0.1.13 from the USB kit) got "This browser or app may not be secure" on a fresh Google sign-in. No release ever fixed this bug, so the kit
was not stale. Cause, from two other Electron browsers' measurements: Google refuses BUG-120's Chrome-shaped user agent
on an Electron engine. Google's two sign-in hosts now see Electron's own user agent; every other site is unchanged.
[Entry](#bug-129--google-refuses-a-fresh-sign-in-this-browser-or-app-may-not-be-secure).

**November 7 — BUG-136 closed on owner PASS (fixed in source, not yet released):** typing the owner's home router
router address (`192.168.88.1`) left a blank page, with Shield on or off. The router serves HTTP only, and a
bare address opens as HTTPS. A local-network address that fails over HTTPS now gets an explicit **Open over
HTTP** button; certificate errors and public sites never do. Owner on the fixed source build: "it worked!", with the
login page shown over HTTP and Shield Strict. Installed 0.1.13 does not have the fix.
[Entry](#bug-136--http-only-router-login-page-stays-blank).

## BUG-136 — HTTP-only router login page stays blank

- **Severity/status:** Medium / Verified/Closed (2026-11-07, automated plus owner PASS on the real router with the
  source build). Released in **0.1.14** (published November 7 17:52); M14 on the installed package pending.
- **Discovered/environment:** 2026-11-07, owner screenshots. Installed 0.1.13 / Electron 45.2.2, Horizon Shield
  Strict. Router: a home router at `192.168.88.1`. Comparison: Brave on the
  same PC opens the login page as "Not secure 192.168.88.1" with Shields up and with Shields down.
- **Reproduction:** type `192.168.88.1` in the address bar and press Enter.
- **Expected/actual:** the router's login page, as in Brave. Actual: the address bar shows `https://192.168.88.1/`,
  the page area stays blank, and the toolbar says "Page could not load. Check the address or connection; HTTPS
  errors require explicit action." Same with Shield turned off for the site (owner screenshot 16:12).
- **Evidence:** read-only probes from this PC at 16:2x: `http://192.168.88.1/` returns 200 `text/html` (the home router
  login page); `https://192.168.88.1/` gets connection refused on port 443. Every file the login page loads (CSS, jQuery,
  `encrypt.js`, `tpEncrypt.js`, `gdprProxy.js` and others, all same origin) is allowed by the bundled
  EasyList/EasyPrivacy/Fanboy Annoyance lists (scratch probe with `HorizonShield.fromLists`). The owner's updated list
  cache was not checked. Shield was not the cause.
- **Affected files:** `src/main/address.ts` (unchanged: bare addresses open as HTTPS), `src/main/browser-shell.ts`,
  `src/main/tabs.ts`, `src/shared/browser.ts`, `src/ui/{index.html,browser.ts,browser.css}`, new `src/main/local-http.ts`.
- **Root cause:** not a Shield or rendering defect. Bare addresses deliberately open as HTTPS, and the contract
  forbids an automatic insecure fallback. Nothing offered the HTTP route afterwards, so an HTTP-only device
  ended on Electron's blank failed-load page. Brave showed the page over HTTP with its "Upgrade connections to
  HTTPS" setting on; how Brave decides that was not examined.
  Typing `http://192.168.88.1` explicitly already worked.
- **Fix:** `httpFallbackFor()` in `src/main/local-http.ts` returns the `http:` address only for a failed `https:`
  main-frame load whose host is on the local network (RFC 1918 IPv4, 127/8, 169.254/16, `::1`, `fc00::/7`,
  `fe80::/10`, single-label names, `localhost`, `.local`, `.lan`, `.home`, `.home.arpa`, `.internal`, `.localdomain`).
  It also requires an error meaning the device does not speak TLS: `ERR_CONNECTION_{REFUSED,RESET,CLOSED,TIMED_OUT}`,
  `ERR_TIMED_OUT`, `ERR_EMPTY_RESPONSE`, `ERR_SSL_*`. Certificate errors are excluded, so a forged certificate still
  fails closed. The shell keeps the offer per tab and shows **Open over HTTP**. The UI sends only the tab id, and the
  main process uses its own stored address. Any later main-frame navigation in the tab withdraws the offer. A
  failed HTTP attempt ends with the plain error, so the offer cannot repeat. Patch
  `tools/patches/BUG-136_router_http_offer.py` (21 hunks; replay 0 applied, 21 present).
- **Verification:** RED first: the new unit and router tests failed to compile against the old source (no helper,
  no `httpFallback` state, no `http-fallback` command). GREEN: typecheck, lint, build PASS; units 357/357 (353
  baseline plus 4 new in `test/unit/local-http.test.ts`); new `npm run test:router-login` 6/6 (loopback HTTP-only
  router fixture: HTTPS fails, offer shown, nothing sent in plaintext before the click, tab-bound, one click loads
  with "HTTP · Not encrypted" and Shield still blocking, the login form posts, refused port, no offer for a non-local
  name); `npm run test:https` 15/15 with a new assertion that the rogue-certificate case gets no offer; `npm run
  test:shell` 32/32; `npm run test:accessibility` exit 0, 90 PASS lines (run before the certificate narrowing, which
  changed no UI). The first
  HTTPS run failed 11/15: the first version also offered HTTP after certificate errors, which the existing
  certificate-refusal check rejects. That design was narrowed, not the test. The suite was added to `npm test`
  after `test:https`; release checklist manual row M14 added. Full `npm test` and packaged tests NOT RUN.
  **Owner PASS 16:37:** `npm start` from `3769552` (running EXE confirmed as this worktree's
  `node_modules\electron\dist\electron.exe`, no other instance) on the normal profile. The restored tab hit
  `ERR_CONNECTION_REFUSED` on `https://192.168.88.1/` (launch log). Owner: "it worked!", with a 16:37:12 screenshot:
  `http://192.168.88.1/`, "HTTP · Not encrypted", Horizon Shield · Strict, the home router login form rendered. The build
  exited at 16:37:20 (log). Whether a router login was completed was not stated; the form posting is covered by
  `test:router-login`.
- **Fixing commit(s):** `918bbe2`.
- **Follow-up (November 7, 18:14, installed 0.1.14):** the owner reported the button "gone" in a new session while the
  router loaded at once over HTTP ("HTTP · Not encrypted", Shield Strict). Not a defect: the profile's `session.json`
  holds `http://192.168.88.1/`, and address-bar completion from history submits the visited `http:` address, so HTTPS
  is never attempted and there is nothing to offer. A Private window shows the button again. The owner chose to keep
  this remembered behavior over trying HTTPS (and showing the button) on every visit. README updated; no code change.

**November 7 — BUG-135 fixed (release tooling, not the browser):** the documented install-kit command could
not write a kit to the root of a USB stick, for two separate reasons. Both fixed and verified; the 0.1.13 kit
was then built on `E:\` with the documented command and checked file by file.
[Entry](#bug-135--install-kit-command-fails-for-a-kit-folder-on-a-usb-sticks-root).

**November 4 — independent review:** BUG-132's minimized-layout repair and the shipped `adSlots`-only
mitigation match their recorded implementations. New **BUG-134** affects the diagnostic probe's exit
status, not the browser; subsequently fixed and verified in source. BUG-128 and BUG-133 remain Investigating. See
[review and next work](docs/REVIEW-2026-11-04-WINDOW-YOUTUBE.md).

**November 4 — 0.1.13 published and installed:** BUG-128 mitigation: the default-off YouTube setting removes `adSlots`
only. Full gates PASS on the first run; share and installed hashes verified. Owner's first report: no ads, about 4 seconds of spinner.
BUG-128 stays Investigating until ordinary signed-in use over days, including a refusal window. [Candidate](docs/RC-0-1-13-2026-11-04.md).

**November 4 — BUG-133 opened:** in YouTube's refusal state the mini player shows no X. Nothing in VOID HORIZON names that
button; how the refusal removes or covers it is not established. Owner also reports the BUG-128 refusal on all day with the
checkbox on, starting before 0.1.12 was published.

**November 4 — 0.1.12 Electron 45.2.2 published and installed:** full gates PASS; the remaining-bug gate
passed on an unchanged rerun after a BUG-113 first-run failure, the first with `host marker never`. Share and installed
hashes match the candidate; owner confirms rollback to 0.1.11 and return to 0.1.12 work.
[Candidate](docs/RC-0-1-12-2026-11-04.md).

**November 4 — BUG-132 closed on owner report; fix published in 0.1.11:** a minimized window reports
0x0 content bounds, and layout applied them to the toolbar and page views, leaving the window blank
until a resize. Real YouTube cycles: 15 of 15 before, 0 of 15 after. Owner on the fixed source: "it stayed
fine". This PC's installed copy verified as 0.1.11; behavior on the exact package not yet reported.
[Entry](#bug-132--window-stays-blank-after-time-in-the-background-until-resized).
[Candidate](docs/RC-0-1-11-2026-11-04.md).

**November 2 05:12–05:14 — BUG-128 refusal recurs (owner screenshots):** removal
unchecked shows a sponsored ad; checked and page reloaded shows YouTube's full warning,
12 seconds apart, on one video. First refusal capture since November 1 10:52. It cleared
by 05:32, then returned by 06:28 under the new player-data report. 06:57–07:00 bracket on one video:
`full` warns, `field-ad-slots` plays with no ads reported, `full` warns. Candidate, not a fix; status
unchanged. [Entry](#bug-128--youtube-refuses-playback-with-easylist-enabled).

**November 1 — daily-app rebuild:** 0.1.10 candidate gated on `26d29ec`: audits 0,
typecheck/lint/build PASS, full source 339 units + 614 native PASS lines, focused
YouTube 7/7 stages, repeat/package 20/20 groups and 91/91, updater E2E 6/6, live
Strict signed-out canary 5 PASS, immutable artifacts reverified. Real clipboard
and full manual behavior acceptance NOT RUN. Owner signed/published 0.1.10; local/UNC
signature and all 78 payloads match the tested candidate. Installed copy still
0.1.9 at publication verification; follow-up now verifies primary current/version
0.1.10 with matching EXE/ASAR. Exact-build owner behavior acceptance remains pending. Earlier
pending-publication notes describe their historical candidate tasks. No new defect/ID
or YouTube behavior change. BUG-128 Investigating/BUG-129 Open remain unresolved.
[New candidate](docs/RC-0-1-10-2026-11-01.md).

**November 1 — second-PC update incident (recovered, no new product defect
established):** owner photo shows 0.1.8/Electron 45.0.0, correct configured UNC path,
and share-read `UNKNOWN` at 17:49 local. The error is from metadata open, before
signature/version checks. Host service/share and local/UNC signature/all 78 files
verify; those host checks alone did not prove second-PC access. Owner then confirmed
a Windows credentials prompt and, after authenticating, reports the update fully
completed (0.1.8 → published 0.1.10). Owner manual update acceptance PASS; no agent
remote file-hash/rollback/behavior verification. Why fresh authentication was needed
and credential persistence across reboot are untested. No app fix, policy weakening
or bug ID allocated. [Steps](docs/UPDATES.md#when-the-second-pc-asks-for-network-credentials).

**November 1 — BUG-128 YT-2a tooling:** source runs can now select one fixed pruning
arm with `--bug128-variant=<arm>`; packaged builds ignore it. Automated fixtures PASS.
No run with this tooling has shown the refusal, including Off-to-On reloads. The last
refusal evidence is the 10:52 capture, so status and cause are unchanged. Owner now
confirms one 20-minute run per arm with removal checked: no observed ads or warning,
smooth playback. Broader long-play comparison continues.
[Procedure and results](docs/PLAN-YOUTUBE-PARITY.md#yt-2a-refusal-isolation).

## BUG-135 — Install-kit command fails for a kit folder on a USB stick's root

- **Severity/status:** Low / Verified/Closed (2026-11-07, automated plus the real kit build). Release tooling on
  the build PC only; the browser, installer and published releases are unaffected.
- **Discovered/environment:** 2026-11-07, Claude Code, `ac53c28`/`40d957f`, Node 24.19.0, npm 11.17.0, PowerShell
  7.7.0-rc.1, owner's USB stick `E:` (exFAT, removable). Building the 0.1.13 kit the owner asked for.
- **Reproduction:** `npm run release:kit -- --build-label=rc-0-1-13-2026-11-04 --share="C:\VoidHorizonUpdates"
  --update-share="\\DESKTOP-HOME\VoidHorizonUpdates" --out="E:\VOID HORIZON Install Kit"` (the form in
  `INSTALL.md` and `docs/INSTALL-BOOTSTRAP.md`).
- **Expected/actual:** a kit at `E:\VOID HORIZON Install Kit`. Actual, two failures in turn, nothing written:
  1. `Unknown or repeated option: ^--out=E:\VOID^ HORIZON^ Install^ Kit^`.
  2. Running `node scripts/release-kit.mjs` directly: `EPERM: operation not permitted, mkdir 'E:\'`.
- **Root cause:** (1) the npm script was `npm run build && node scripts/release-kit.mjs`. npm escapes appended
  arguments for two cmd layers when a script line starts with a `.cmd` (`npm`); they reach `node` after `&&`
  through one, so a literal `^` stays in any argument with spaces. Not shell-specific; `script-shell` is unset,
  `ComSpec` is cmd.exe. (2) `fs.mkdirSync(<existing drive root>, { recursive: true })` throws EPERM on Windows
  (scratch probe: both `E:\` and `C:\`). `release-kit.mjs` and `release-bootstrap.mjs` always made the output's
  parent that way. Other release scripts only create folders below the share or `%APPDATA%`.
- **Fix:** `ensureParentFolder()` in `scripts/release-common.mjs` creates the parent only when missing; kit and
  bootstrap use it. The four `release:*` scripts now run `node` directly, with `npm run build` moved to
  `prerelease:*` hooks, so arguments arrive unescaped and the build still runs first. Patch
  `tools/patches/BUG-135_release_out_on_drive_root.py` (6 hunks; replay 0 applied, 6 already present).
- **Verification:** new `test/unit/release-output-folder.test.ts`: RED 3/3 before the patch (helper missing; scripts
  started with `npm`), GREEN 3/3 after. The drive-root test writes nothing (the root exists). Typecheck, lint,
  build PASS; units 353/353; `npm run test:install` 20/20 (runs the real kit and bootstrap scripts). Real run:
  the documented `npm run release:kit` command built `E:\VOID HORIZON Install Kit` (0.1.13, 78 files, 381.0 MiB,
  bootstrap SHA-256 `a15038710a3b1b78770bdccbd53f8a663e5f8d26e8b216bfa235a63c86cc9665`). A read-only check of the
  stick then passed: all 78 files match the signed manifest, manifest/signature match the share, starter matches the
  repository, ZIP matches the digest, the kit's starter authenticated it with `-ExtractOnly` (exit 0) and its
  installer matches the repository, no staging folder left. A bootstrap ZIP written to a drive root was not run;
  it uses the same unit-tested helper. **Owner PASS November 7:** installed from this kit on the other PC; photo
  `PXL_20261107_191646142.jpg` (not in the repo) shows About with 0.1.13 / Electron 45.2.2, the share above, automatic
  checks on, and a successful share read at 11:15:56 local ("up to date (the share offers 0.1.13)").
- **Fixing commit(s):** `178e5d2`.

## BUG-134 — Automatic blank-window probe exits successfully after failed or incomplete cycles

- **Severity/status:** Medium / Verified/Closed (2026-11-04, automated tooling verification;
  no additional browser defect established).
- **Discovered/environment:** 2026-11-04 independent Codex review of `d830a8a`, app 0.1.13,
  Node 24.19.0; `tools/blank-window-real.mjs` automatic `--cycles` mode.
- **Reproduction:** execute the instrument's automatic-cycle branch with one requested cycle and
  observations of zero-size views and hidden pages; alternatively mark the window destroyed before
  the loop. Isolated reproduction: `node test-results/codex-review-probe-exit.mjs` (ignored).
- **Expected/actual:** a verification run should fail when a view remains blank/hidden or requested
  cycles are incomplete. Both reproduced branches call `app.exit(0)`. In the early-close case,
  the summary reports the requested `cycles: 1` despite performing zero cycles.
- **Affected files/root cause:** `tools/blank-window-real.mjs` automatic branch increments failure
  counters but never uses them to choose exit status; the loop permits early destruction, and the
  summary uses requested rather than completed cycles. Pixel verdicts are logged but not asserted.
- **Evidence:** execution of the actual extracted branch in a VM with simulated observations,
  without Electron or network: failed restore returned 0 with all three failure counters at 1;
  early closure returned 0 with no cycle events and all counters at 0. This establishes a harness
  defect, not a new live rendering failure.
- **Historical evidence unaffected:** the retained 45.2.2 instrument log explicitly records 15 cycles
  and zero failures; shell tests independently assert bounds and visibility. Do not infer instrument
  PASS solely from exit 0. The 0.1.13 gate omitted this instrument and used the asserting shell suite.
- **Fix:** automatic mode tracks `completedCycles` and requires all requested cycles, zero bad
  view/visibility counters and zero `captureErrors` for exit 0 and `passed: true`. It checks
  window destruction after asynchronous observations, and clears the watcher even on error.
  Requested `cycles` remains for historical log readers. Dark pixel verdicts stay diagnostic;
  thrown capture errors are counted separately and fail verification.
- **Verification:** new `test/unit/blank-window-probe.test.ts` executes the actual CLI cycle branch
  without Electron/network. RED: 4/4 tests failed before the change; GREEN: 4/4 pass across 11
  scenarios (healthy/dark, size/visibility failures, closures before/during cycles, capture error).
  Typecheck/lint/build PASS. Real Electron 45.2.2 local HTTP smoke: 2 requested, 2 completed,
  zero failures/capture errors, `passed: true`, exit 0; `test-results/bug134-smoke.log` (ignored).
  Python patch `tools/patches/BUG-134_probe_exit.py` applies and replays without changes.
- **Fixing commit(s):** `129b9d1`.

## BUG-133 — YouTube mini player has no X while YouTube's refusal is showing

- **Severity/status:** Low / Investigating. No fix. Likely a side effect of the BUG-128 refusal rather than a separate
  defect, but that is not established.
- **Environment/build:** Windows 11, signed-in YouTube, Strict, playlist in the mini player. Installed `current` read
  0.1.12 (Electron 45.2.2) from 10:19:13; no process remained to confirm the running build when checked.
- **Owner evidence, 2026-11-04 (screenshots outside the repo):** `Screenshot 2026-11-04 102110.png`, 10:21:07, checkbox off:
  mini player plays with its X and expand icon showing. `Screenshot 2026-11-04 102143.png`, 10:21:40, checkbox on: refusal
  fills the video area, no X and no expand icon in the capture. Owner: the box cannot be closed and can only be resized.
- **Expected/actual:** the mini player should be closable in every state. Actually the refused box has no close control.
- **What was checked, static reading only (YouTube player `ef321720`, fetched 10:26; not retained):** the X is built by
  YouTube's lazily loaded `miniplayer` player module, as a child of `.ytp-miniplayer-scrim`, which shows on hover. Its
  layer is `z-index` 67 against 44 for the player's `.ytp-error`. So that error layer alone would not cover it. Two
  candidates remain, both untested: the refusal screen sits outside the player and covers it, or the mini player controls
  are not built or shown for a player in the error state.
- **VOID HORIZON's part:** `src/` never names the mini player. In the bundled lists `miniplayer` matches only one rule for
  another site, and no youtube.com cosmetic rule names it; lists downloaded to the device were not read. With the same
  Strict lists and the checkbox off the X is present, and the checkbox only removes ad fields from player data. This points
  away from a filter hiding the X, without proving it.
- **Owner answers, 2026-11-04:** toolbar Reload makes the box go away (owner-confirmed workaround, one report). The warning
  first appears on the full-size player, so the player has already failed when the box forms. This fits both candidates
  above and does not choose between them. The owner proposes building a VOID HORIZON equivalent of Brave's approach, tracked
  under BUG-128.
- **Next step:** this depends on the refusal itself. If the box still matters after BUG-128 work, add fixed-value readings
  of the X to the test-mode report in a real refusal. Hold the BUG-128 limits: do not hide the refusal or import scripts.
- **November 11 (owner report):** with BUG-128 closed, the refusal has not been seen since the 0.1.13 update, and the mini
  player works in daily use. The owner's 10:55:36 screenshot shows it playing with its X and expand icon. That is the
  normal state, not the refused one, so the cause is still unknown. Per the November 4 review, this is not closed just
  because the refusal is gone. Revisit if the refusal or a stuck box comes back.
- **Verification/fixing commit:** cause NOT RUN; none. The refusal cannot be reproduced by fixtures.

## BUG-132 — Window stays blank after time in the background until resized

- **Severity/status:** Medium / Verified/Closed (automated plus owner report). A resize recovered it, but the
  whole browser looked dead until then. Reopen if it recurs on 0.1.11 or later.
- **Discovered:** 2026-11-04 05:36 local, owner screenshots; owner has seen it more than once.
- **Environment/build:** Windows 11 Pro 10.0.26300, plugged-in laptop, single visible window with
  one YouTube tab. Installed copy reads 0.1.10, Electron 45.0.0. The process had already exited
  when inspected, so the running build is not confirmed.
- **Reproduction (owner, repeatable):** leave VOID HORIZON behind a maximized window for a few minutes,
  then bring it forward from the taskbar. It does not happen right away and not every time. Lid open,
  nothing playing. The first report was overnight, but the 08:38 instance was blank by 08:42.
- **Expected/actual:** the browser UI and page are shown. Actually the title bar is normal and
  everything below it, including the browser's own toolbar, is the window background colour
  `#080d12`. Owner: nothing brings it back except a slight resize, which restores everything at once
  with the page still loaded. A partial state also occurs: 08:44:48 shows the toolbar and the new-tab
  surface under a YouTube tab, so the UI view returned without the page view. Blank again by 08:45:39.
- **Evidence:** owner screenshots 05:36:06 (blank) and 05:36:26 (restored, window slightly wider);
  08:42:42 (blank), 08:44:48 (partial), 08:45:42 (blank).
  - Live capture during the 08:45 blank, `tools/blank-window-state.ps1`, read-only, installed 0.1.10:
    window foreground, visible, not minimized, not cloaked, not hung; both renderers `Idle` priority;
    no measurable CPU in any child process over 5 s. GPU process start equals browser start (08:38:21), so
    **no GPU process restart occurred in this instance**. Windows considers the window shown while
    Chromium treats its pages as hidden. Priority control from the same instance: `Normal` with page pixels
    lit when shown, `Idle` when minimized. Renderer priority is an indirect signal; page
    `visibilityState` could not be read from the installed build.
  - `-Nudge` run on that instance is **NO RESULT**: the window was not in front at the start, and it
    alternated foreground and minimized about every 2.5 s, which the script's no-activate calls cannot
    cause (suspected taskbar clicks; unconfirmed). Which action wakes the window remains unmeasured. The script
    now refuses to run or continue unless the window is in front and not minimized.
  - Windows logged no Kernel-Power or Power-Troubleshooter sleep events since the Nov 1 15:12 boot,
    and the plan never sleeps or turns the display off on AC. That log does not record screen lock
    or a manually switched-off display, so those are not ruled out.
  - No display-driver reset events (IDs 4097–4101) in 7 days and no application-error events for the
    browser in 7 days. The Chromium GPU process can exit without either, so a GPU exit is not excluded
    by this alone.
  - `tools/blank-window-probe.mjs`, production defaults, Electron 45.0.0, automated: a covered window
    reports `hidden` and 0 frames, so native occlusion is active in production on this runtime. Content
    returned within 0.25 s, confirmed from screen pixels, after each of: covered about 2.5 s; covered
    with simulated critical memory pressure; minimized with the same pressure; covered with a real GPU
    process crash. **None of these reproduces the bug**, and none lasted more than seconds. The owner's
    trigger takes minutes behind a real maximized window, so these do not contradict it.
- **Affected files:** `src/main/browser-shell.ts`, `src/main/tabs.ts`, `test/shell/run.ts`,
  `test/open-bugs/plan.ts`.
- **Root cause:** application bug. `BaseWindow.getContentBounds()` returns 0x0 while the window is minimized.
  `TabManager.layout()` runs on page events (`did-start-loading`, `did-stop-loading`, navigation and others) and
  `BrowserShell.layoutUi()` runs on every state publish; both applied that size to their views. Restoring from
  minimized raises no `resize`, so nothing corrected it. Evidence in the real shell with real YouTube
  (`tools/blank-window-real.mjs`): `minimize` content `[0,0]` with views intact; `restore` content `[1267,765]`
  with toolbar `[0,0,0,0]` and page `[0,132,0,0]`, and no `resize` event in the whole log. This accounts for:
  intermittent (needs an event while minimized, so time away raises the odds); a resize repairing it; pages
  treated as hidden in the window in front (`hidden` page visibility at 0x0 in the instrument, `Idle` renderers
  in the live capture); and the toolbar-without-page state (the next publish repairs only the toolbar, the
  page view waits for its own next event).
- **Withdrawn:** Chromium native occlusion was the leading candidate and is **not** the cause. The owner
  reproduced the blank within about 35 s on installed 0.1.10 with `--disable-features=CalculateNativeWinOcclusion`,
  confirmed present on the running processes. Production keeps Chromium's default; no switch was added.
  Earlier short-trigger probes missed this because `tools/blank-window-probe.mjs` has no layout code of its own.
- **Why suites missed it:** `test/media/run.ts` already minimized and restored, but checked audio and video only,
  not view size, and caused no state change that exposed a blank view to its assertions.
- **Fix:** layout keeps existing view bounds while minimized, and runs again on `restore` and `maximize`. View
  visibility still updates while minimized. `tools/patches/BUG-132_minimized_layout.py`; regression
  `tools/patches/BUG-132_regression.py`.
- **Verification:**
  - RED first: the new shell check failed on the old code with `restored: page view`, expected 1267x633, actual 0x0.
  - Automated PASS after fix: `npm run typecheck`, `npm run lint`, `npm run build`; `npm run test:unit` 345/345;
    `npm run test:shell` 32/32 (covers page events while minimized, restore to maximized, and a tab switched while
    minimized); `npm run test:media` 13/13 (audio keeps running across native minimize and restore, no page
    reload); `npm run test:restore` 9/9. Both patch scripts replay with zero changes.
  - Real YouTube, real shell, signed-out throwaway profile, 15 minimize and restore cycles, 4 s away: views at 0x0
    on 15 of 15 restores before; 0 of 15 after, page and toolbar `visible` every time, 0x0 never applied.
  - Owner manual PASS, November 4: "it stayed fine, prepare 0.1.11", after being asked to try `npm start` from the
    fix. The report does not separate minimized from covered, or mention audio, and the running build was not
    independently confirmed because no process remained when checked.
  - Candidate gates on `18a9694` PASS: full `npm test` (345 units, 616 native PASS lines) and package 91/91,
    [0.1.11 ledger](docs/RC-0-1-11-2026-11-04.md). NOT RUN: long-playing audio on real YouTube across minimize,
    and a real taskbar minimize and restore on the exact 0.1.11 package.
  - Limit: this covers minimized windows. A blank in a window that was only covered and never minimized would be a
    different path and should be reopened with `tools/blank-window-state.ps1` output.
- **Fixing commit(s):** `b162da9`.

## BUG-131 — Chromium logs a rejected WidgetHost message at source startup

- **Severity/status:** Low / Verified/Closed (automated) as upstream: stock Electron with
  no VOID HORIZON code logs the same line. No user-visible symptom reported. That does not
  prove the line is harmless. Reopen if a symptom is ever tied to it.
- **Discovered:** 2026-11-01 13:23 local, owner screenshots during the BUG-128 round.
- **Environment/build:** Windows 11, `npm start -- --bug128-variant=<arm>` from
  `3a317c1`, app 0.1.9, Electron 45.0.0, existing signed-in source profile.
- **Reproduction:** start the source browser with YouTube restored and read the terminal.
- **Expected/actual:** no Chromium error at normal startup. The terminal instead shows
  `ERROR:mojo\public\cpp\bindings\lib\interface_endpoint_client.cc:652` with
  `Message 0 rejected by interface blink.mojom.WidgetHost`.
- **Evidence:** present in all 12 visible runs starting with removal on (rounds 1–2).
  With removal off at the first load, present in 6 of 6 runs in round 3 and absent in the
  2 control runs in rounds 1–2. The removal setting does **not** explain it; an earlier
  note here suggesting a link was withdrawn. The line prints before the page load line.
  Flag-free starts were not checked; the first `full` paste was filtered output.
  No match in the repository's tracked docs or retained `test-results` logs.
- **Isolation, 2026-11-01 15:41–15:53 (automated, Claude Code):** Electron 45.0.0, fresh
  throwaway `--user-data-dir` per start, stderr captured for at least 8 s, no owner profile
  and no sign-in. Interleaved block, two rounds of four starts each, `https://www.youtube.com/`
  unless noted:
  | Build | Starts with the line |
  | --- | --- |
  | Current source (`0c9c8a4`), no flags | 4/8 |
  | Before the YT-2a tooling (`661d5f1`), no flags | 4/8 |
  | Stock Electron, one `WebContentsView`, no VOID HORIZON code | 5/8 |
  | Current source, no flags, `https://example.com/` | 0/8 |

  Separately on current source: YouTube home with no flags 1/3, with `--bug128-variant=full`
  3/3 (one of them in a real console, matching the owner's output). No line in 0/3 flag-free
  and 0/2 `full` starts with no address, 0/3 more `https://example.com/`, or 0/2 loopback
  page loads. Two restart attempts on those loopback profiles requested no page, so a
  restored tab was not tested. The line clusters by round: 1/12 in round 1 and 12/12 in round 2 across the three
  YouTube builds. That clustering is unexplained. The stock control also logged
  `simple_index_file.cc:311` in 8/8 runs and our builds in 0; that is not a product finding.
  Owner's next signed-in source starts at about 16:00: present in one of two pastes.
- **Affected files/root cause:** none of ours: it reproduces without our code and predates
  `6e9bba5`. It appeared only with YouTube loaded in these runs. The rejected message itself
  and the Chromium/Electron cause are not established; not checked in a packaged build.
- **Fix/verification/fixing commits:** no fix. Verified by the isolation above; the probes
  were scratch scripts, not checked in. To repeat: load the address in a stock Electron 45
  `WebContentsView` with a fresh `--user-data-dir`, read stderr, repeat over several minutes.

**November 1 10:51–10:52 — BUG-128 Investigating:** owner comparison with EasyList
reported on: experimental removal Off shows a playing sponsored pre-roll; On
shows YouTube's ad-blocker refusal. Strict and third-party cookie blocking are
visibly enabled in both. This is a recurrence of the existing compatibility bug,
not a new ID. The default-off mitigation remains implemented; signed-in ad removal
is not verified fixed. The owner confirms normal `npm start`, no pruning override,
and a reload after each checkbox change. Binary/list hashes were not captured.
See the entry below.

**November 1 — YT-1 research/tooling:** pinned upstream inventory and synthetic
boundary probes confirm documented text/additional-endpoint coverage limits,
without reproducing a new product defect. BUG-128's intermittent signed-in refusal
remains unresolved; its source acceptance and installed-verification status are
unchanged. No ID allocated. [Plan and evidence](docs/PLAN-YOUTUBE-PARITY.md).

**October 31 release preflight — BUG-130 (Medium, Verified/Closed — automated):**
15 moderate build/lint findings traced to two glob/minimatch advisories. Exact
patched tooling overrides now give audit 0; units 323/323, lint/typecheck/build PASS.
Full source, package/repeat, E2E and canary gates PASS for 0.1.9. Production-only
audit was already 0. Candidate ready; publication/installed acceptance pending.

## BUG-130 — Release tooling resolves vulnerable glob/minimatch dependencies

- **Severity/status:** Medium / Verified/Closed (automated tooling verification).
- **Discovered:** 2026-10-31, 0.1.9 clean-install preflight on `413c532`, Windows 11,
  Node 24.19.0/npm 11.17.0; lockfile resolves glob 13.0.6/minimatch 10.2.6.
- **Reproduction:** `npm ci`, then `npm audit --json`: exit 1, 15 moderate affected
  packages via transitive paths. `npm audit --omit=dev --json`: exit 0, no findings.
- **Expected/actual:** release build/lint dependency audit should be reviewed and
  clean; current tooling retains known denial-of-service/cancellation defects.
- **Root cause/affected files:** `package-lock.json`; @electron/asar's glob and
  minimatch dependencies plus ESLint/typescript-eslint minimatch paths.
  [glob advisory](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4) affects
  9.0.0–14.0.1 (fixed 14.0.2); [minimatch advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249)
  affects <11.0.1. Advisory metadata changed after prior release evidence.
- **Fix:** exact overrides glob 14.0.3/minimatch 11.0.3 (registry verified;
  both support Node 24), regenerate lockfile and validate lint/build/package behavior
  because the fixes cross dependency major versions. Keep direct/runtime pins.
  No `npm audit fix --force` or toolchain downgrades. Production-only tree stays unchanged.
- **Verification:** initial audit reports ignored `test-results/rc-0-1-9-audit.json`
  and `rc-0-1-9-production-audit.json`. Clean install 190 packages, fixed full audit
  0 (`bug130-audit-fixed.json`), typecheck/lint/build PASS, units 323/323 PASS
  (`bug130-units.log`). Reviewed lock diff: only dev-only glob/minimatch/path-scurry
  changes and new @isaacs/nonrecursive-glob-match; production tree unchanged.
  Patch `tools/patches/BUG-130_tooling_overrides.py` replay no-op. Full source gate
  PASS, repeat/package 20/20 groups and 91/91 checks, E2E 6/6, canary 5 PASS;
  final byte-match/bootstrap/hash checks PASS. No exploit test against owner files.
- **Fixing commit:** `661d5f1`. Full 0.1.9 source/native gate also PASS, exit 0;
  complete evidence in [0.1.9 ledger](docs/RC-0-1-9-2026-10-31.md).

**October 31 — BUG-128 source owner acceptance PASS; installed acceptance pending (Medium):** owner
checks initially pointed to pruning, but the October 31 12:02 forced-on control
also played without ads observed; the refusal is not consistently reproduced.
Pruning is now its own Shield setting, "Remove YouTube video ads (experimental)",
off by default; EasyList stays on. Open: BUG-021 (accepted), BUG-113, BUG-115,
BUG-129. BUG-125/126/127 Fixed — awaiting verification for 0.1.9. BUG-128 was listed
here too until the November 1 recurrence returned it to Investigating.

## BUG-129 — Google refuses a fresh sign-in ("This browser or app may not be secure")

- **Severity/status:** Medium / **Verified/Closed** (2026-11-07, automated plus owner PASS on installed 0.1.14 on the
  other PC). Released in **0.1.14** (published 17:52).
- **Recurrence 2026-11-07 (owner, other PC):** installed from the 0.1.13 USB kit; About 0.1.13 / Electron 45.2.2.
  Normal window, YouTube → Sign in → "This browser or app may not be secure". On this PC the owner reports a fresh
  sign-in works (this PC has been signed in to the account before; Google trusts known devices more, which
  probably explains why only the new PC is refused; not verified). Not a stale kit: no release ever had a fix.
- **Root cause (evidence from other projects, not reproduced against Google here):** BUG-120 (0.1.5, October 28)
  made every site, including Google's sign-in, see a plain Chrome-shaped user agent. BUG-129 was first seen three days
  later. Two other Electron browsers measured the same refusal and its cause, independently:
  stablyai/orca#11518 (Electron 43): Chrome-shaped UA rejected 12/12, any extra product token 0/12, forged Chrome client
  hints irrelevant, a real end-to-end sign-in with the untouched Electron UA passed. aurigax-ai/ostia#626: "Electron's
  own UA reaches the password step"; a full real sign-in with phone confirmation passed after sending Electron's UA to
  `accounts.google.com` and `accounts.youtube.com` only. Their inference: claiming to be Chrome without Chrome's
  other signals is what Google flags. Google does not publish its rule.
- **Fix:** while a tab's page is on `accounts.google.com` or `accounts.youtube.com` (exact hosts), the tab presents
  Electron's own unmodified user agent (recorded in `applyAppHardening()` before BUG-120's rewrite), in the
  main-frame request header (the policy pipeline's single `onBeforeSendHeaders` listener, main frames only) and in
  `navigator.userAgent` (`webContents.setUserAgent` as the main-frame navigation starts). Subresources and dedicated
  workers of the sign-in page follow the tab. Every other site, the session default and service workers keep the plain
  form (BUG-120 unchanged). Client hints stay Chromium's own (no Google Chrome brand, nothing forged).
  Runtime finding while building it: changing the override while a load is in flight makes Chromium reload the last
  committed page. Inside `did-redirect-navigation` that **crashed** the test process (exit 127); at `will-redirect` it
  replaced the redirect with the reload. So a main-frame redirect that crosses the sign-in boundary (Gmail sending a
  signed-out visitor to sign in; the end of sign-in returning to YouTube) is stopped and started again as a new
  navigation to the same http(s) address. At most 5 restarts per tab before a page commits; a loop then proceeds
  unswitched and ends with Chromium's redirect limit. Limits: a restarted hop is a GET without the original Referer
  (a 307/308 POST into the account hosts would become a GET); Google sees the app name, version and `Electron/` token
  on its sign-in pages only. Google could change its rule at any time.
  Affected files: `src/main/user-agent.ts`, `src/main/hardening.ts`, `src/main/tabs.ts`, `src/main/shield/pipeline.ts`.
  Patches `tools/patches/BUG-129_sign_in_regression.py` (fixture routes, `test:sign-in`) and
  `tools/patches/BUG-129_google_sign_in_identity.py` (source).
- **Verification:** see the 2026-11-07 record below the original report.
- **Owner PASS (M15), 2026-11-07, other PC after its update to 0.1.14:** a fresh Google sign-in was the first thing the
  owner tested: "Sign in, and then went to youtube and my videos are there." No refusal reported. Window type and the
  page the sign-in started from were not stated; no screenshot. The earlier "do not sign out" advice is withdrawn
  for 0.1.14 and later; if Google refuses again, reopen this entry with the page, window type and PC.

Original report (October 31):

- **Original status:** Medium / Open. Upstream vs app cause not established.
- **Discovered:** 2026-10-31 09:20 local, while preparing BUG-128's signed-in matrix (owner screenshot).
- **Environment/build:** Windows 11; source `d797a58`, Electron 45.0.0 via the canary harness. It uses the production `BrowserShell`/profile code and `applyAppHardening()`, so the BUG-120 standard user agent applies. Fresh empty TEMP profile, Balanced, EasyList + EasyPrivacy.
- **Reproduction:**
  1. Open `https://www.youtube.com/` in a fresh profile and click Sign in.
  2. Enter the account at accounts.google.com.
- **Expected/actual:** sign-in should complete. Google instead shows "Couldn't sign you in — This browser or app may not be secure" (`/v3/signin/rejected`).
- **Evidence:** owner screenshot only; the agent never typed credentials. The owner's installed 0.1.8 profile is already signed in. When or how that sign-in happened is unknown, so this does not show that sign-in ever worked fresh.
- **Root cause:** unknown. Google blocks sign-in from browsers it classes as embedded or automated, using signals beyond the user agent. This may be Google policy rather than a defect we can fix safely. No UA or client-hint spoofing, and no cookie transplant, without a reviewed design.
- **Owner advice:** do not sign out of Google in VOID HORIZON; signing back in may be refused. Use Brave for a new Google sign-in until this is resolved.
- **Next:** confirm on a packaged build with a fresh profile. Research how other Chromium-based browsers are accepted (for example, through Google's supported-browser requirements). Decide with the owner whether to pursue it.

Verification record (2026-11-07, Claude Code, worktree branch `claude/infallible-poitras-814d56` from `b5dea4a`):

- Baseline before the change: typecheck/lint/build PASS, units 357/357.
- RED: the new unit test and `test:sign-in` failed to compile against the old source (no sign-in identity API).
  Behavioral RED on the fixed build: with `attachSignInIdentity` removed from compiled `tabs.js` only, `test:sign-in`
  failed at the typed sign-in page (`navigator.userAgent` plain); with the header hook made a no-op in compiled
  `pipeline.js` only, it failed on the document request's header. Clean rebuild afterwards.
- GREEN: typecheck, lint, build PASS; units **361/361** (357 + 4 in `test/unit/sign-in-identity.test.ts`); new
  `npm run test:sign-in` **11/11**, three consecutive runs (typed address, page link, link while the page still loads,
  back/forward, redirect in, redirect out, cross-boundary redirect loop ends at 25 requests, private window; each
  checks server-received headers and `navigator.userAgent`; Shield blocking and cosmetics on the sign-in page; client
  hints unchanged). Unchanged suites: shell 32/32 (BUG-120 plain UA), spike 87/87, private 12/12, strict 12/12,
  https 15/15, router-login 6/6, youtube 12/12, youtube-player 14/14, permissions 12/12, media 13/13, restore 9/9,
  pdf-popups 22/22, blob-popups 8/8, page-tools 8/8, accessibility exit 0. The 17-suite run used the build before the
  "link while loading" stage was added; that stage then passed on its own three times. Patch replay: 0 hunks applied.
  `test:sign-in` joins `npm test` after `test:router-login`; release checklist manual row M15 added.
- Google was never contacted and no credentials were typed. NOT RUN: full `npm test`, packaged tests, the YouTube
  canary, a real Google sign-in (owner only).
- **Fixing commit(s):** `31c5132` (worktree branch `claude/infallible-poitras-814d56`; not merged to `main`, not released).

## BUG-128 — YouTube refuses playback with EasyList enabled

- **Severity/status:** Medium / **Verified/Closed** 2026-11-11 on owner multi-day acceptance of the 0.1.13 `adSlots`-only
  mitigation (see the November 11 bullet below). The refusal's exact cause was never established; the setting then stayed
  experimental and off by default (changed 2026-12-16, below). If YouTube's refusal returns with the setting on, reopen this entry, not a new ID.
- **2026-12-16 (owner decision):** the setting is no longer labeled experimental and is **on by default** (patch
  `tools/patches/youtube_ads_default_on.py`; files older than schema 7 read as on, a saved choice is kept). No refusal
  reported since 2026-11-02. [Details](docs/YOUTUBE-ADS.md#december-16-no-longer-experimental-on-by-default-owner-decision).
- **Earlier status:** Investigating (November 1 signed-in refusal recurrence) until November 11.
- **Current owner evidence, 2026-11-01 10:51–10:52 local:**
  `Screenshot 2026-11-01 105133.png` shows experimental removal unchecked and a
  sponsored pre-roll advancing at 0:02 / 0:15. `Screenshot 2026-11-01 105219.png`
  shows the checkbox checked and the YouTube ad-blocker refusal in place of
  content. The owner reports EasyList on for both; its checkbox is outside the
  captures. Strict, Shield On for youtube.com and third-party cookie blocking
  checked/active since launch are visible in both. Same watch address is visible,
  but is not retained here. The task context is the requested signed-in normal
  comparison; no account identity or screenshot body copied into the repository.
  Follow-up owner confirmation: normal `npm start`, no `--bug128-pruning` argument,
  and a page reload after each checkbox change. Running binary/version hashes and
  exact list bytes were not independently captured. Do not
  infer universal determinism or a particular hook/field as the sufficient cause.
  October 31 successful On attempts remain valid historical observations.
- **Current next step (November 4 review):** observe the shipped 0.1.13 `adSlots`-only
  mitigation during ordinary signed-in use over days, including first use after hours away.
  Keep the refusal Investigating; investigate a recurrence with bounded diagnostics before
  expanding coverage or replacing the engine. [Review](docs/REVIEW-2026-11-04-WINDOW-YOUTUBE.md).
- **Earlier next step (before the 0.1.13 mitigation):** investigate refusal before expanding response coverage.
  Keep existing network/CSS protection and default-off choice. Isolate locally
  authored pruning fields/surfaces with bounded developer-only variants and
  repeated owner comparisons before considering request-context compatibility.
  Hold third-party-cookie policy constant first; it is an additional recorded
  variable, not an established cause. Do not sign out (BUG-129), transplant
  cookies, hide the refusal, disable Shield silently or import arbitrary scripts.
- **All-day recurrence, 2026-11-04 (owner report; capture 10:21:40, installed `current` 0.1.12):** refusal "on all day since
  this morning" with the checkbox on and gone with it off. Unlike November 2, it did not clear within minutes. By the owner's
  account it started before 0.1.12 was published at 10:18, so the Electron 45.2.2 upgrade did not start it. Whether the upgrade
  changes it is unknown. Mini player side effect: BUG-133.
- **Owner direction, 2026-11-04:** consider building our own equivalent of Brave's approach. Corrections for that decision:
  adblock-rust and the inspected Brave repositories declare MPL-2.0, while the uAssets scriptlet rules declare GPL-3.0, so the
  license limit is on what is copied and how, not a flat bar on Brave's code. Replacing the rule matcher is not expected to
  add the missing page behavior ([plan](docs/PLAN-YOUTUBE-PARITY.md#capability-comparison)). What Brave's effective rules do
  stays uninspected. Proposed order: first, while this refusal persists, the `full`, `field-ad-slots`, `full` bracket from the
  plan, because the shipped checkbox is `full` and `field-ad-slots` is the existing candidate. Only if it fails, an authored
  page-behavior slice (YT-3), which needs an owner decision. No code changed.
- **Second bracket, 2026-11-04 10:52–10:54 (owner report and terminal paste; source 0.1.12):** `full` refused at 4 s,
  `field-ad-slots` was ad free at the start with no warning through 10:53:41, `full` refused at 6 s. Enforcement data was
  present on all three. Same pattern as November 2, during a refusal that had lasted for hours. Still a candidate: start of
  playback only, no long viewing. [Details](docs/PLAN-YOUTUBE-PARITY.md#second-bracket-during-the-all-day-refusal-november-4-1052-1054-local).
- **Long viewing, 2026-11-04 11:14–12:00 (owner report and terminal paste; source 0.1.12):** `field-ad-slots` on three videos of
  10, 12 and 20 minutes: no warning, no ads seen, slow spinner and "Experiencing interruptions?" at the start. Each video's data
  carried enforcement and one `adSlots` removal. `full` straight after refused from the start on multiple videos. Strongest evidence
  for the narrow candidate, not a closed cause. [Details](docs/PLAN-YOUTUBE-PARITY.md#long-viewing-during-the-same-refusal-november-4-1114-1200-local).
- **Mitigation, 2026-11-04 (owner decision, for 0.1.13):** the default-off setting removes `adSlots` only; `full` stays a source-only
  test mode. Preference schema and default are unchanged. Patches `tools/patches/BUG-128_ad_slots_only_tests.py` (RED first: 2 of 38
  units failed) and `tools/patches/BUG-128_ad_slots_only.py`. Units 38/38 in the affected suites, `npm run test:youtube-regression` 7/7
  stages. Native and packaged fixtures now assert the other two fields stay on the real path with no test mode. Status stays
  Investigating: the refusal's cause is not established, and the installed build has not been used signed in. Mitigation commit
  `8475eba`; gated in [0.1.13](docs/RC-0-1-13-2026-11-04.md).
- **First owner report on installed 0.1.13, 2026-11-04 (owner-confirmed):** no ads through multiple video selections, spinner about 4
  seconds at the start, then normal playback, no warning reported. Limits in the [candidate record](docs/RC-0-1-13-2026-11-04.md#publication-and-installation):
  short so far, checkmark state not stated, and no `full` control after the update, so it does not show the refusal was still active.
- **Owner multi-day acceptance, 2026-11-11 (owner-confirmed, closes this entry):** asked in plain words, the owner reports for
  ordinary signed-in use since the 0.1.13 update (November 4; 0.1.14–0.1.16 installed since): "Remove YouTube video ads
  (experimental)" **ticked**; YouTube's ad-blocker warning **not seen once**; first use in the morning fine; playlists and the
  mini player used a lot and working; taskbar minimize/restore fine; "Both other PCs have it on and signed into the same
  account." The only remaining symptom is a few seconds of spinner and YouTube's "Experiencing interruptions?" popup at the start
  of a video, as on November 4. Owner screenshots, outside the repo: 10:54:08, Shield panel over a signed-in watch page showing
  On for youtube.com, Strict, third-party cookie blocking and the YouTube setting both ticked, "Blocked on this page 8", and
  the tab's audio indicator; 10:55:36, the same video playing in the mini player at 0:11 on the YouTube home page with its X
  and expand icon present and no ad visible. Build: the owner's About screenshot at 10:59:05 reads "Version 0.1.16 · Electron
  45.3.0" with the installed-update line (updated to 0.1.16 on November 10 at 16:19:58, 0.1.15 kept), so this PC ran the
  installed 0.1.16; the other PCs' builds were not checked. Limits: no `full` control was run, so this
  does not show YouTube's enforcement was active on these days. PASS means no ad and no refusal seen in the owner's plays, not
  that all ads are blocked. The automated canary passed for 0.1.16 (Strict 5/0/0) and stays the release check.
  The accepted mitigation is `8475eba` (released in 0.1.13); see the fixing-commit line below for the earlier commits.
- **YT-2a isolation tooling, 2026-11-01 (diagnostic, not a fix):** seven fixed
  source-only arms (`full`, three single-field, three single-surface), each with the
  same page hooks and gates; the checkbox stays the Off control. Terminal lines hold
  fixed labels and integers only. Units 339/339, `test/youtube/variants.ts` 6/6,
  player 14/14, YouTube/spike/private PASS. Patch
  `tools/patches/BUG-128_yt2a_pruning_variants.py`. Fixtures do not reproduce the
  refusal. Full `npm test`, packaged gate, live canary and the owner comparison NOT RUN.
  Tooling commit `6e9bba5`; it is not a fixing commit.
- **Owner `full` run, 2026-11-01 (times and video not recorded; corrected):** the owner
  confirms YouTube's warning never appeared in this run. "Blocked at the start" meant the
  ad was blocked; an earlier version of this entry recorded a refusal from a
  multiple-choice answer. No YT-2a run has shown a refusal. Terminal counts for the
  three loads with removal on at load: `initial` one each of the three fields;
  `parse` final 14, 8 and 14 of `adPlacements` and `playerAds`, `adSlots` 0;
  `response` 0. A fourth load started off and was turned on live; its outcome was not
  recorded. Counts show what was removed, not what causes the refusal. Next round:
  [narrower arms with controls](docs/PLAN-YOUTUBE-PARITY.md#owner-results).
- **Owner round 1, 2026-11-01 13:23–13:33 (screenshots outside the repo):** Balanced is
  visible, unlike the Strict refusal capture at 10:51–10:52. No refusal in any run,
  including the closing `full`, so this round is **inconclusive for the refusal**.
  Owner-reported startup ads: present with `surface-parse` (goes away after seconds),
  `field-player-ads`, `field-placements` (back to back) and the unchecked control;
  absent with `field-ad-slots`, `surface-initial` and `full`. The hypothesis that
  `adSlots` in initial data drives the startup ad rests on single attempts on one video.
  It is not a fix, and no default or shipped behavior changed.
- **Owner round 2, 2026-11-01 13:39–13:46 (Strict visible, cold starts only):** no
  startup ad in 3 of 3 `field-ad-slots` and 3 of 3 `full`; Sponsored ad in the unchecked
  control. No refusal, so the arms still cannot be compared against it. The 10:52 refusal
  followed an explicit reload, which this round did not include; that lead is untested. [Reload round](docs/PLAN-YOUTUBE-PARITY.md#owner-results) is next.
- **Owner round 3, 2026-11-01 14:06–14:30 (Strict, summary plus terminal paste):** ads
  whenever the box was off and no ads when on, with no refusal reported, across 11 On
  loads per arm following an Off load. The reload lead is not supported. All six runs
  began Off, so a cold On start followed by reloads remains untested. Combined rounds
  1–3: no startup ad in 15 of 15 On loads for each of `field-ad-slots` and `full`, one
  video. Next is a long-play comparison for mid-rolls, other videos and any refusal.
- **Long-play follow-up, 2026-11-01 (owner-confirmed):** one 20-minute run each
  using `npm start -- --bug128-variant=field-ad-slots` and
  `npm start -- --bug128-variant=full`; checkbox on in both, no observed pre-roll
  or mid-roll ad, no refusal warning, smooth playback. Exact times, video
  differences, effective mode/list bytes and terminal counts were not supplied.
  This does not identify the refusal cause or establish a fix. Defaults unchanged.
  Recovered offline regression tooling adds synthetic reload/SPA/audio coverage;
  its results are separate from these owner observations. Tooling commit `75b8481`
  is not a fixing commit. `npm run test:youtube-regression` PASS: 7/7 stages,
  51 focused units and 47 native checks; full units/typecheck/lint/build PASS.
- **15:30 clarification, 2026-11-01 (owner report/screenshot):** startup spinner
  at 0:00 and "Experiencing interruptions?" notice clear, then the video plays.
  Strict is visible; the checkbox/launch arm are outside the capture. Owner reports
  similar behavior in Brave and no ads since the morning's YT slices. No new
  per-load counts or delay duration. This is not evidence of a new refusal or
  persistent stall. Prior Off-control ads and 10:52 refusal remain historical
  evidence; the delay's cause is unknown. No new defect ID or behavior change.
- **~16:00 long-play sessions, 2026-11-01 (owner report and terminal paste):** one
  `field-ad-slots` and one `full` session, multiple videos, removal=on in both logs. Spinner
  and interruption notice at start last a few seconds and do not always recur on a reload
  of the same video; not split by session. Owner: "not the full block", an annoyance. Owner
  looked it up and attributes it to YouTube detecting ad blockers; source not supplied,
  cause unverified. Owner confirms no ads in either session, watching some videos for 20–30
  minutes (not split by session). Mode, video counts and which session had waits not supplied. Not a refusal fix: neither mode has shown one. Counts: [plan](docs/PLAN-YOUTUBE-PARITY.md#owner-results).
- **Refusal recurrence, 2026-11-02 05:12–05:14 (owner screenshots):** details and limits in
  the [plan](docs/PLAN-YOUTUBE-PARITY.md#owner-results). Warning visible at 05:12:45 and,
  with removal checked, at 05:14:24; a sponsored ad at 0:00 / 0:06 with it unchecked at
  05:14:12. Strict, Shield On and third-party cookie blocking are visible in both panel
  captures. Installed `current` read 0.1.10 at 05:19, but no process remained to confirm
  the running build. Every refusal so far came from a run without `--bug128-variant`; no
  flagged run has refused. That is a lead, not a cause: flagless October 31 12:08 played.
  The accompanying Brave photo shows **Allow all trackers & ads** and 0 blocked on a
  different video, so it is not a comparison with blocking on.
- **Follow-up by 2026-11-02 05:32 (owner report):** plain `npm start`, `full` and
  `field-ad-slots` had ads blocked and no refusal; Brave with ads blocked, including Aggressive,
  also had no refusal. The warning had already stopped, so this is inconclusive for the refusal
  and for Brave. Owner notes refusal on first use after hours away, two mornings running, clearing
  within minutes; October 31 08:11 then 12:02 fits the shape, idle state unrecorded. Lead, not a
  cause. Cached list files were last written November 1 19:44, so a list update did not end it.
  Owner reports VOID HORIZON was closed both nights. Which build showed the November 2 warning is
  unresolved: no launch marker or source rebuild explains that window.
- **Player-data report, 2026-11-02 (diagnostic, not a fix):** flagged source runs now also print
  fixed status labels, enforcement key counts, warning timing and the player's own status, to
  separate a refusal in player data from a later player decision. Packaged and flagless runs do no
  extra work. Patch `tools/patches/BUG-128_playability_diagnostic.py`; tooling commit `ba2373c`, not a fixing commit.
  Typecheck/lint/build PASS, units 345/345, `npm run test:youtube-regression` 7/7 stages with variants 7/7.
  Full `npm test`, packaged gate and live canary NOT RUN; not yet run against a real refusal.
  [Report and how to read it](docs/PLAN-YOUTUBE-PARITY.md#player-data-report-source-runs-with-a-test-mode).
- **First refusal caught by the report, 2026-11-02 06:28 (owner screenshot):** `full`, `removal=on`,
  Strict. Initial player data had status OK, all three ad fields and an enforcement key (`enforcement:
  initial=1`); warning at 3 s; player then `ERROR` with enforcement; hooks saw no `ERROR` object. So
  the enforcement data arrived before removal or the player ran on that load. This overturns the
  flag lead and shows hours away are not required. Brave on Aggressive reported working at the time.
  [Details](docs/PLAN-YOUTUBE-PARITY.md#first-refusal-caught-by-the-report-november-2-0628-local).
- **Same-page comparison, 2026-11-02 06:36–06:42 (owner screenshot and paste):** at 06:36 one video
  shows no warning in Brave and the warning in VOID HORIZON. At 06:41–06:42 Off: `OK`, `enforcement:
  initial=1`, no warning in 36 s; reload On: same data categories, warning at 6 s, player `ERROR`. So
  enforcement data alone does not trigger the warning here, and removal is the leading trigger. One
  pair. An On load with no warning has not yet been reported, and what Brave does differently is unknown.
  06:50–06:51 Off again: sponsored clip paused at 0:00 / 0:15, gone within seconds, then the normal video
  still paused, `enforcement: initial=1`, no warning. So an ad being watched was not needed on that load.
- **Bracketed comparison, 2026-11-02 06:57–07:00 (owner screenshots and summary):** one video, checkbox
  on: `full` warning at 4 s; `field-ad-slots` no warning, content playing, no ads reported, enforcement data
  still present; `full` warning at 5 s. Removing `adPlacements` and/or `playerAds` brought the warning here.
  One bracket: a candidate, not a fix. Nothing shipped changed.
  [Details and remaining checks](docs/PLAN-YOUTUBE-PARITY.md#bracketed-test-mode-comparison-november-2-0657-0700-local).
  [Details](docs/PLAN-YOUTUBE-PARITY.md#same-page-comparison-november-2-0636-0642-local).
- **Discovered:** 2026-10-31, owner report and screenshots at 08:11 local time.
- **Environment/build:** Windows 11, normal signed-in YouTube watch page, Strict;
  EasyPrivacy and Fanboy's Annoyance List on in both images. EasyList downloaded
  version displayed as 2026-10-31 02:25 UTC. Installed `current` read-only observation
  on October 31 targets app-0.1.8; EXE ProductVersion/FileVersion 0.1.8. Screenshot
  binary hashes and active list hashes were not captured.
- **Reproduction (owner evidence):** with EasyList enabled, load/play a YouTube
  watch page; YouTube displays its ad-blocker terms-of-service warning instead of
  content. Turn EasyList off and retry: content plays. Exact reload sequence and
  repeated opportunities were not recorded; no agent signed-in reproduction.
- **Expected/actual:** ordinary content should play with protection enabled;
  the enabled case instead refuses playback. Owner reports no video ads in the off
  case. A sponsored sidebar card remains visible there: not all advertising is gone.
- **Evidence:** supplied `Screenshot 2026-10-31 081114.png` (off/content) and
  `Screenshot 2026-10-31 081136.png` (on/warning). Images remain outside the repo;
  no account details, watch URL/query, cookies or page payload are copied here.
- **Initial diagnosis (historical, before `087fb28`):** unknown. `filter-updates.ts` and `list-selection.ts`
  apply list choices across the normal profile; private windows snapshot choices
  when opened. `cosmetics.ts` also gates the authored `youtube-preload.ts` player
  pruning on enabled EasyList. The toggle changes network rules, CSS and pruning
  together, so the screenshots do not identify a single offending rule/hook or
  prove upstream responsibility. Server/account state is another uncontrolled factor.
- **Installed 0.1.8 workaround (historical behavior):** explicitly turn off **EasyList · Ads**, keep the other
  lists on, and manually reload YouTube if needed (reload interrupts playback).
  This is global for the normal profile, reduces ad filtering on other sites,
  disables future YouTube player pruning, and skips EasyList downloads while off.
  Remaining rules can still block some ads/trackers; future video-ad absence is not
  guaranteed. There is no per-site per-list switch. **Off for youtube.com** is a
  broader alternative that disables Shield there, not an equivalent workaround.
  Re-enable EasyList after viewing to restore wider coverage; check for list updates
  after re-enabling if desired. Neither action proves this symptom fixed.
- **2026-10-31 Step 1, diagnostics (Claude Code):** The live canary now records YouTube's refusal as **FAIL** (`REFUSED: …`). It used to be INCONCLUSIVE, which hid this bug. It can run diagnostic variants A–F on the same list bytes:
  - A: EasyList on, pruning forced on (the old production behavior; now opt-in).
  - B: pruning off.
  - C: EasyList network rules only.
  - D: EasyList cosmetic rules only.
  - E: the owner's workaround.
  - F: pruning only.

  Pruning gets a test-only override (`playerPruningEnabled` in `youtube-policy.ts`). Production passes none, so behavior is unchanged. The driver is `tools\canary\Invoke-Bug128Matrix.ps1`. It snapshots the downloaded lists read-only, checks their SHA-256, and runs each variant in its own throwaway profile, in random order. It lists rules that blocked requests only in refused videos. Results: typecheck/lint/build PASS; units **317/317**; YouTube fixtures 12/12 and player fixtures 12/12 PASS. Patches: `tools/patches/BUG-128_{pruning_seam,canary_refusal,canary_variants}.py`.
- **2026-10-31 Step 2:**
  - **Signed-out pilot:** variant A (production), Strict, lists snapshotted read-only (EasyList 202610310225 `7da0f50b…`). Result: **5/5 played ~21 s each, 0 refused, 0 ads**. EasyList still blocked `||g.doubleclick.net^`, `||static.doubleclick.net^` and `||youtube.com/pagead/` in every video, so those blocks alone do not trigger a refusal while signed out. Report: `test-results/bug128/2026-10-31_160933/`.
  - **Signed-in matrix (owner decision):** throwaway TEMP profile with the owner signing in by hand. Blocked: Google refused the fresh sign-in (**BUG-129**). The script deleted the profile and no variant ran.
  - **Fallback (owner decision):** check on the owner's real profile with a developer-only switch, `npm start -- --bug128-pruning=off`. `diagnosticPruningOverride` ignores it in packaged/installed builds (unit-tested). Patch `tools/patches/BUG-128_dev_pruning_switch.py`. Units **318/318**, typecheck/lint/build PASS.
  - **Owner checks (owner-confirmed, screenshots in chat):** (1) installed 0.1.8 with EasyList on still refuses. (2) Source run with `--bug128-pruning=off` and EasyList on plays, and video ads return (a Bluehost pre-roll, "1 of 2"). **Control pending:** a source run with pruning forced on (`npm start -- --bug128-pruning=on`), expected to refuse.
- **Initial hypothesis (before the 12:02 control below):** the owner could play with EasyList on when player pruning was forced off. This pointed to authored player-data pruning (`youtube-preload.ts`), but installed/source builds were compared and the source forced-on control was still pending then. That control later also played, so pruning alone is not a confirmed sufficient cause. EasyList network blocks were compatible with the recorded signed-out pilot and owner attempts; that does not exclude all list interactions. The YouTube-side detection logic is not observable.
- **Fix (owner decision "own switch, default off"):** "Remove YouTube video ads (experimental)" is a Shield panel setting, off by default.
  - The gate (`playerPruningEnabled`) is the setting, a player origin, no site exception, and a Shield that is not unprotected. EasyList no longer decides it.
  - Per profile (`PolicyPipeline.removeYouTubeVideoAds`). Live changes reach open pages through the mode observers, with no reload and no audio interruption. Private windows copy it at open.
  - Saved as preferences schema 7 (`removeYouTubeVideoAds`); older files read it as off.
  - Validated `youtube-video-ads` command; the status text warns about the signed-in refusal when on and says ads may play when off.
  - The Layer 2 canary and the packaged check opt in explicitly.
  - Patches: `tools/patches/BUG-128_youtube_ads_setting.py` (source) and `BUG-128_youtube_ads_setting_tests.py`.
  - Cost: with the default, YouTube video ads can play. EasyList/EasyPrivacy still block the ad requests and sponsored slots they cover.
- **Verification (automated):**
  - Typecheck, lint and build PASS. Units **323/323**, including the new `youtube-ads-preference.test.ts` and the gate truth table.
  - Native suites PASS: youtube-player (new stages: default off keeps player ad data; the keyboard-operated panel checkbox saves On and applies without reload; EasyList off keeps pruning; setting off/on during audio changes future decisions with no reload and audio continuing), youtube, preferences, save-as, shell, cookies, accessibility (18/18 at 5 scales), private, strict, lists, media, restore, spike 87/87.
  - Packaged `bug128-ytads-2026-10-31` **91/91**.
  - `$env:VOID_HORIZON_SKIP_CLIPBOARD='1'; npm test`: exit 0, 323 units + 607 native PASS lines, 0 FAIL (clipboard NOT RUN).
  - NOT RUN: live canary with the setting, owner signed-in acceptance.
- **Owner source acceptance:** completed by the 12:02 control and 12:06/12:08/12:11
  normal-start checks recorded below. On played content without a startup ad
  observed; off/reload offered an ad. Installed 0.1.9 delivery acceptance remains.
- **Owner report, October 31 12:02 local:** owner confirms content plays with
  EasyList on, experimental video-ad removal off, and no ads observed. Screenshot
  `Screenshot 2026-10-31 120254.png` shows content, an audio indicator and EasyList
  checked; the experimental checkbox is outside the visible panel area, so its
  state is owner-reported. Owner confirmed the launch was
  `npm start -- --bug128-pruning=on`, so pruning was effectively **on**, regardless
  of the unchecked checkbox. The forced-on control therefore played successfully
  without ads observed in this attempt. This supersedes the pending-control notes
  above; it does not establish that pruning alone causes every refusal. A subsequent
  read-only process query found no running main VOID HORIZON/Electron process to
  verify that launch independently. The no-override setting-off check and checkbox
  on/off acceptance remain pending. No universal
  ad-blocking claim, causal conclusion or bug closure follows from this play.
- **Don't:** hide the warning, broadly allow ad endpoints, spoof the client, or silently disable protection.
- **Owner report, October 31 12:06 local:** after the requested normal `npm start`
  without override, owner reports an ad immediately at startup. Screenshot
  `Screenshot 2026-10-31 120606.png` shows the reported pre-roll loaded at
  0:00 / 0:10 and paused; it does not establish content playback after the ad.
  EasyList on / experimental setting off are the configuration requested for
  this check; the panel is closed in the image and these states are not independently
  visible. This is consistent with the documented default-off trade-off, not a
  new defect or a universal claim that EasyList never blocks video ads. Forced-on
  control succeeded at 12:02, while normal launch offered an ad at 12:06. Next:
  verify the actual checkbox on with an explicit reload, then off/reload in this
  no-override run. Signed-in checkbox acceptance and BUG-128 closure remain pending.
- **Fixing commit(s):** `087fb28` (diagnostics `992f289`, `d797a58`, `37d566f`); `adSlots`-only mitigation `8475eba`
  (0.1.13), accepted November 11; closure recorded in the ensuing docs commit.
- **Owner report, October 31 12:11 local — final off/reload comparison PASS:**
  same normal-start window, experimental removal turned off and page reloaded;
  owner reports it starts with an ad. Screenshot `Screenshot 2026-10-31 121150.png`
  visibly shows removal unchecked, Strict, active EasyList/EasyPrivacy/Fanboy list
  names, and the reported short pre-roll at 0:00 / 0:10. The image is a paused
  instant, so ad advancement is owner-reported. Together with the 12:08 on case,
  this completes scoped owner acceptance of the source checkbox comparison:
  on = content/no startup ad observed, off = pre-roll returns after reload.
  This does not guarantee all ads blocked or rule out intermittent refusal.
  Source acceptance is complete; status stays Fixed — awaiting verification for
  the new 0.1.9 package/installed delivery. Screenshot not copied to repository.
- **Owner report, October 31 12:08 local — checkbox-on playback PASS:** owner
  confirms normal startup with experimental video-ad removal checked on and ads
  blocked at startup. Screenshot `Screenshot 2026-10-31 120855.png` visibly shows
  the checked setting, Shield On for youtube.com, Strict, ordinary content and an
  audio indicator. No startup ad or refusal observed in this attempt. EasyList
  remains the requested on configuration; its checkbox is outside this capture.
  This verifies owner use of the actual checkbox without a reported diagnostic
  override. It does not establish universal/mid-roll blocking or eliminate the
  earlier refusal risk. The final off/reload comparison, current live canary and
  0.1.9 delivery acceptance remain pending; keep Fixed — awaiting verification.
  Verify any narrow rule/hook repair with deterministic regressions and owner
  playback acceptance. Keep historical BUG-053 acceptance scoped to its old run.
- **Historical pre-fix verification (`d58f6fc`):** typecheck/lint/build PASS; normal-access units
  **311/311 PASS**, exit 0. Read-only cached-list coverage passes with EasyList
  202610310225 (SHA-256
  `7da0f50bd9bc8359706dafd074a1aef9e927cca46c329538ed70583a063bb341`),
  EasyPrivacy 202610310221 and Fanboy 202610310217. These are offline cases, not
  anti-block-refusal reproduction. Initial sandbox unit run had 66 failures involving
  temp-file rename/certificate restrictions; identical normal-access rerun passes.
  Logs: ignored `test-results/bug128-units.log`, `bug128-units-normal.log` and
  `youtube-coverage.json`. Source inspection and owner screenshots only for the
  live symptom; full context recorded in the current handoff.
  At that point agent live playback, repaired package and owner fix acceptance were
  NOT RUN. Superseded by fix `087fb28` and its automated verification above;
  owner acceptance still remains pending.

**October 28, night — BUG-125/126/127 fixed in source for 0.1.9:** `3c62542`,
`3985eff`, `1a21fb5`; each new check was RED on the old code. Full source gate
**916/916** (311 units + 605 native), exit 0. Fixed — awaiting verification (needs
a 0.1.9 build). Open: BUG-021 (accepted), BUG-113, BUG-115.

**October 28, night — three download-history defects logged for 0.1.9:** the
observations from the review of `fcbc3a9` are now **BUG-125** (history file
rewritten about once a second during transfers), **BUG-126** (Show in folder
offered for a moved/deleted file, fails generically) and **BUG-127** (network-share
paths dropped from history on restart). All Low, Open; owner asked to fix them for
0.1.9. Open: BUG-021 (accepted), BUG-113, BUG-115, BUG-125, BUG-126, BUG-127.

## BUG-125 — Download history file is rewritten about once a second during transfers

- **Severity/status:** Low / Fixed — awaiting verification (owner installed 0.1.9).
- **Discovered:** 2026-10-28, Claude Code source review of `fcbc3a9` (static).
  Present in published 0.1.6–0.1.8.
- **Reproduction:** Normal window → start a large download → watch the profile's
  `downloads.json` (its modification time) while the transfer runs.
- **Expected:** The history file is written when a saved record actually changes
  (a transfer starts, finishes, is cancelled/cleared), not on every progress tick.
- **Actual/evidence:** Every `updated` event calls the owner's `changed()`, which
  schedules a history save; `DownloadHistoryStore.flush()` rewrites the whole file
  (temp file + rename) whenever its 1-second timer fires, even when nothing but the
  live byte count changed. A long transfer causes one atomic rewrite per second for
  its whole duration (disk wear, needless I/O, and a racing write if the profile
  folder is synced).
- **Affected files/root cause:** `src/main/download-history.ts` `flush()` (no
  comparison with what was last written); `src/main/downloads.ts` `register()`
  (every change schedules a save).
- **Fix:** progressing/paused rows persist `received: 0` (a live byte count is not
  history), and `flush()` skips the write when the normalized rows equal what this
  run last wrote. The first flush of a run still writes (expired rows pruned on
  disk); a failed write is retried; Clear finished still forces a write. Trade-off:
  after a crash mid-transfer the Interrupted row shows 0 bytes. Patch
  `tools/patches/BUG-125_history_write_on_change.py` (rerun no-op).
- **Verification:** RED against the unfixed store: new unit failed (`actual: 10,
  expected: 0`); native `test:download-resume` failed "progress and pause did not
  rewrite saved history". GREEN: typecheck/lint/build PASS, units 311/311, native
  download-resume 6/6 (file identity `ino:mtimeNs` unchanged from the first save
  through the rest of a 2 MB transfer, pause and 1.1 s past the save timer),
  downloads 15/15, save-as 22/22, viewer-save-history 7/7; full
  `$env:VOID_HORIZON_SKIP_CLIPBOARD='1'; npm test` **916/916** (311 + 605), exit 0.
  Installed copy: NOT RUN (needs 0.1.9).
- **Status:** Fixed — awaiting verification (0.1.9).
- **Fixing commit:** `3c62542`.

## BUG-126 — Show in folder is offered for a moved or deleted file and fails generically

- **Severity/status:** Low / Fixed — awaiting verification (owner installed 0.1.9).
- **Discovered:** 2026-10-28, Claude Code source review of `fcbc3a9` (static).
  Present in published 0.1.6–0.1.8.
- **Reproduction:** Download a file (or reopen the browser with a saved Completed
  row), delete or move the file in Explorer, then Downloads → Show in folder.
- **Expected:** The row explains that the file is no longer at its saved location
  and stops offering Show in folder; a drive or share that is merely offline is
  reported as unavailable without forgetting the location.
- **Actual/evidence:** `DownloadManager.reveal()` calls `fs.lstatSync()` on the
  saved path; for a missing file it throws `ENOENT`, which the UI's generic
  `command()` catch shows only as the transient "Browser command failed." The row
  keeps its path, so the button stays and fails the same way after every restart.
  The check is also synchronous on the main thread.
- **Affected files/root cause:** `src/main/downloads.ts` `reveal()`,
  `src/main/browser-shell.ts` (`download-reveal` dispatch).
- **Fix:** `reveal()` is asynchronous (`fs.promises`). File present → Explorer as
  before. Missing (`ENOENT`/`ENOTDIR` or not a regular file) while the path's root
  (drive or `\\server\share\`) still answers → path cleared and saved to history,
  detail "The file is no longer at its saved location; it was moved, renamed or
  deleted." Root not answering (or any other error) → path kept, detail "The drive or
  network share holding this file is not available right now…". A retained
  save-failed file uses the existing `retainedAvailable()` rule. A row that changed
  path or owner during the check is refused. Ineligible rows (still choosing, no
  path) keep their existing refusal. Nothing is checked until the owner clicks.
  Patch `tools/patches/BUG-126_reveal_missing_file.py` (rerun no-op).
- **Verification:** RED against the unfixed `reveal()`: the restart child failed
  with a raw `ENOENT … lstat …\gone.txt`. GREEN: download-resume 6/6. Its fresh
  process restores a deleted record and one on an unused drive letter. Reveal on
  each opens nothing. The deleted row loses its path and button, and the UI shows
  the explanation. The offline row keeps both. Reopened history keeps that split.
  Also downloads 15/15, save-as 22/22 (choosing row still refused),
  viewer-save-history 7/7, full `npm test` 916/916. Real Explorer and a real offline
  share: NOT RUN.
- **Status:** Fixed — awaiting verification (0.1.9).
- **Fixing commit:** `3985eff`.

## BUG-127 — Download history drops paths on network shares after restart

- **Severity/status:** Low / Fixed — awaiting verification (owner installed 0.1.9).
- **Discovered:** 2026-10-28, Claude Code source review of `fcbc3a9` (static).
  Present in published 0.1.6–0.1.8.
- **Reproduction:** Windows Downloads folder located on a network share (Downloads
  → Properties → Location, or folder redirection), so new downloads and saved
  document copies land under `\\server\share\…`. Download a file, restart the
  browser, open Downloads.
- **Expected:** The restored Completed row keeps its `\\server\share\…` location
  and offers Show in folder, as for drive-letter paths. Device namespaces
  (`\\?\`, `\\.\`) stay refused.
- **Actual/evidence:** `localPath()` in `download-history.ts` accepts only
  `^[A-Za-z]:\\` paths, so a share path is stored but read back as `''`; the row
  loses Show in folder. The unit test asserts this drop
  (`\\server\share\file.exe` → `''`). Choosing a custom folder or a Save As
  destination on a share is refused by design; this affects only the Windows
  Downloads location itself.
- **Affected files/root cause:** `src/main/download-history.ts` `localPath()`;
  `test/unit/download-history.test.ts`.
- **Fix:** `localPath()` accepts drive-letter or `\\server\share\` file paths
  (`RECORDED_FILE`), still requiring `path.win32.normalize()` identity and a safe
  basename. `\\?\`, `\\.\`, `.`/`..` server or share, dot segments, `/`, streams and
  trailing-separator paths are dropped. Share locations are contacted only when the
  owner clicks Show in folder (see BUG-126). Patch
  `tools/patches/BUG-127_share_paths_in_history.py` (rerun no-op).
- **Verification:** RED: the new unit failed against the unfixed `localPath()`
  (share paths read back as `''`). GREEN: units 311/311 (four kept and twelve
  refused shapes, kept paths survive a write/reopen; the old drop assertion now
  uses a `\\?\` path), full `npm test` 916/916. A real network-share Downloads
  folder: NOT RUN.
- **Status:** Fixed — awaiting verification (0.1.9).
- **Fixing commit:** `1a21fb5`.

**October 28, evening — 0.1.8 published, installed and owner-verified:** signed
share verified through `C:\VoidHorizonUpdates` and `\\DESKTOP-HOME\VoidHorizonUpdates`
(78 files match `rc2-0-1-8-2026-10-28`); installed `current` → app-0.1.8 with
matching EXE/ASAR. Owner screenshots 16:33–16:36: `you` → `youtube.com`,
`youtube.com/w` → last watched page (**BUG-123 Verified/Closed**); duplicate folder
name → "A folder already has this name. Nothing was changed." with the text kept
(**BUG-124 Verified/Closed**); saved DOCX row still in Downloads after restart,
"Saved download history." (BUG-122 restart persistence, owner manual PASS).
Open: BUG-021 (accepted upstream), BUG-113, BUG-115 (recurrence investigations).

**October 28 — 0.1.8 candidate gated (`rc2-0-1-8-2026-10-28`, `86f1083`):** carries
BUG-123 and BUG-124. Clean install/audit 0, source **914/914**, repeated groups
**20/20**, package **91/91**, E2E **6/6**, canary **5 PASS**. The first label
`rc-0-1-8` failed only its package group on a stale BUG-123 test expectation
(see BUG-123); production files of both labels are byte-identical. Not signed or
published. [0.1.8 ledger](docs/RC-0-1-8-2026-10-28.md).

**October 28 — Claude Code review of Codex's 0.1.6/0.1.7 work:** source diffs for the
four features and BUG-122 reviewed; typecheck/lint/build PASS, units **308/308**
(native suites NOT RUN in this review). Two new defects, both Open:
**BUG-123** (Medium) history completion fills the last deep URL instead of the site;
**BUG-124** (Low) folder name errors show only "Browser command failed."
Open: BUG-021 (accepted), BUG-113, BUG-115, BUG-123, BUG-124.

**October 28, 15:46 — owner confirmed BUG-122 on installed 0.1.7:** owner screenshot
shows saved document copies `file-sample_100kB.docx` (111,303 bytes) and
`pdf-sample_0.pdf` (13,264 bytes) as Completed rows with source, initiator, start
time and Show in folder (Ask mode on). Owner manual PASS for the row itself;
persistence after restart not shown (NOT RUN). Screenshot not copied into the repo.

**October 28 — BUG-123 fixed in source:** history completion is site first. Units
309/309, native autocomplete 11/11. Fixed — awaiting verification (needs 0.1.8).

**October 28 — BUG-124 fixed in source:** folder name refusals are explained in the
Bookmarks panel; field limit 80. Folders 6/6, library 9/9, accessibility 90/90.
Fixed — awaiting verification (needs 0.1.8). Open: BUG-021 (accepted), BUG-113,
BUG-115; awaiting verification: BUG-123, BUG-124.

## BUG-123 — History completion fills the most recent deep URL, not the site

- **Severity/status:** Medium / Verified/Closed (owner manual PASS on installed 0.1.8).
- **Discovered:** 2026-10-28, Claude Code source review of `e3e3b2a`; reproduced
  with a temporary-directory `HistoryStore` probe against the `15eddc7` build
  (no owner profile used). Present in published 0.1.6 and 0.1.7.
- **Reproduction:** Visit `https://www.youtube.com/`, then a video such as
  `https://www.youtube.com/watch?v=<id>&t=42`. In the address bar type `you` (or
  the full `youtube.com`) and press Enter. Likewise search once on DuckDuckGo, then
  type `duck`.
- **Expected:** Inline completion offers the site (`youtube.com`) and only extends
  into a path once the typed text reaches into that path. A typed host that exactly
  matches a visited site is not silently extended. Earlier search queries are not
  filled into the address bar from a bare hostname prefix.
- **Actual/evidence:** Probe output: `"you"` and `"youtube.com"` both complete to
  `youtube.com/watch?v=…&t=42`; `"duck"` completes to `duckduckgo.com/?q=…`;
  `"example.com/"` completes to `example.com/account/settings`. Enter accepts the
  selected suffix (`AddressCompleter.navigationInput()`), so typing a site name and
  pressing Enter reopens the last deep page at its saved timestamp/query. Past
  search terms appear in the address bar while typing (visible on screen share).
- **Affected files/root cause:** `src/main/history.ts` `complete()` returns the
  first (newest) entry that `completeBookmark()` accepts. `completeBookmark()`
  skips candidates no longer than the input, so an exact host visit never wins, and
  recency outranks the shorter site-level URL. The native expectation in
  `test/autocomplete/run.ts` ("history-only URL completion…") asserts that typing a
  host completes a full `?t=` query URL, and the unit test only covers recency, so
  the existing suites encode this behavior.
- **Fix:** `HistoryStore.complete()` is site first. While the input has no path
  character after the host (scheme stripped first), candidates are the site roots
  (`origin/`) of eligible visits, most recent first. An input equal to a visited
  site (with/without scheme, `www.` or one trailing `/`) returns null, even if an
  older different host would extend it. With a path character, the most recent
  matching full URL wins, as before. Bookmark-first precedence, no request/write
  while typing, Clear history, expiry and private isolation unchanged. Patch
  `tools/patches/BUG-123_history_site_first.py` (rerun no-op).
- **Verification:** RED: the new unit run against the unfixed `history.ts` returned
  `youtube.com/watch?v=abc&t=42` for `you` (expected `youtube.com`). The first
  GREEN attempt then caught a regex backtracking flaw (`https://www.youtube.com`
  read as a path), fixed in the script before commit. GREEN: typecheck/lint/build
  PASS, units **309/309** (new BUG-123 case covers exact host, `www.`, scheme,
  trailing slash, query, port and `.onion`), native `npm run test:autocomplete`
  **11/11** with the history stage rewritten. It types `cdn.local` → site
  `cdn.local:<port>`, then `<site>/b` → exact saved `?t=` URL, with zero requests or
  writes and audio continuing until Enter. Installed copy: NOT RUN (needs 0.1.8).
- **Follow-up:** the packaged companion check (`test/packaged/daily-features.ts`)
  also encoded the old behavior and was missed; it timed out in the
  `rc-0-1-8-2026-10-28` package gate (19/20). Test-only correction `86f1083`;
  `rc2-0-1-8-2026-10-28` package 91/91, groups 20/20.
- **Status:** Verified/Closed. Owner screenshots on installed 0.1.8 (EXE/ASAR equal
  `rc2-0-1-8-2026-10-28`): `you` → selected suffix `tube.com`; `youtube.com/w` →
  the last watched `watch?v=` page.
- **Fixing commits:** `25c8d6a` (fix), `86f1083` (packaged expectation).

## BUG-124 — Bookmark folder name errors give no specific feedback

- **Severity/status:** Low / Verified/Closed (owner manual PASS on installed 0.1.8).
- **Discovered:** 2026-10-28, Claude Code source review of `9a943e0` (static;
  NOT RUN in a window).
- **Reproduction:** Bookmarks → type a name that already exists (any case), or
  leave it empty, or type 81–160 characters → Create folder (or Rename folder).
- **Expected:** The panel says why nothing changed (duplicate, empty, too long),
  and the name field's limit matches the 80-character rule.
- **Actual/evidence:** `BookmarkStore.validFolderName()`/`folderName()` throw
  specific messages, but the UI `command()` catch replaces every refusal with the
  status-bar text "Browser command failed.", which the next state publish
  overwrites. `#bookmark-folder-name` has `maxlength="160"` and `parseCommand`
  accepts 160 characters while `folderName()` rejects more than 80. The name field
  is also not cleared after a successful create, so a second click fails the same
  generic way.
- **Affected files/root cause:** `src/ui/browser.ts` (folder button handlers,
  generic `command()` catch), `src/ui/index.html` (`maxlength`),
  `src/main/bookmarks.ts`, `src/shared/browser.ts`.
- **Fix:** Create/rename refusals (duplicate, empty/too long, folder limit, stale
  folder) now set a per-window `folderNotice` shown in the Bookmarks panel
  (`#bookmark-folder-note`, `role="status"`): "<reason>. Nothing was changed." The
  command resolves instead of rejecting; private windows, panel-closed calls and
  remove/move/export keep their existing refusals. Success or reopening Bookmarks
  clears the note. The field is `maxlength="80"`, keeps a refused name for
  correction and clears only when the folder list actually changed. Patch
  `tools/patches/BUG-124_folder_name_feedback.py` (rerun no-op).
- **Verification:** RED: updated native suite against the unfixed UI failed at
  the field limit (actual 160, expected 80). GREEN: typecheck/lint/build PASS,
  units 309/309, native `npm run test:bookmark-folders` **6/6** (new stage:
  case-insensitive duplicate create and blank rename explained, name kept, folders
  unchanged; valid create clears note and field), `npm run test:library` 9/9,
  `npm run test:accessibility` 90/90. Installed copy: NOT RUN (needs 0.1.8).
- **Status:** Verified/Closed. Owner screenshot on installed 0.1.8: Create folder
  with an existing name showed "A folder already has this name. Nothing was
  changed." under the buttons, name kept in the field.
- **Fixing commit:** `fede709`.

**October 28 — 0.1.7 published:** BUG-122 included. Source **912/912**, repeated
native/package **20/20 groups**, package **91/91**, E2E **6/6**, clean install,
typecheck/lint/build/audit 0 and live canary **5 PASS**. Signed manifest and all
78 payloads verified via local/UNC share. Installed 0.1.7 EXE/ASAR match; hands-on
acceptance NOT RUN. No new defect/status change. [Release ledger](docs/RC-0-1-7-2026-10-28.md).

**Latest product fix: BUG-122 (Low, Verified/Closed — automated source/preview)** —
saved document-viewer copies now appear in Downloads/history. Installed acceptance
is NOT RUN; the fix is included in the new 0.1.7 package. Existing
BUG-021/113/115 remain unchanged.

## BUG-122 — Saved document copies missing from download history

- **Severity/status:** Low / Verified/Closed (automated source + Windows preview;
  owner installed acceptance remains NOT RUN).
- **Discovered:** 2026-10-28, owner screenshots/report; Windows 11, 0.1.6 feature build.
- **Reproduction:** Open a PDF, DOC/DOCX or other document in the built-in viewer;
  choose Download/Save, finish Save As, then inspect Downloads. Ordinary image/video
  downloads show rows; the saved document copy does not. Use synthetic local files
  for regression; no personal document, bank address or account data is recorded.
- **Expected:** Each successfully saved copy appears once as Completed with its
  actual filename/path/bytes and can persist in normal-profile download history.
- **Actual/evidence:** `saveViewerCopy()` copies cached bytes via `copyDownload()`
  and reports the save only in the toolbar message. It never registers that copy
  with DownloadManager. The native PDF Save regression even expects no new row.
- **Affected files/root cause:** `src/main/browser-shell.ts` direct cached save path;
  `src/main/downloads.ts` has no completed-local-copy registration path. This is a
  missing integration, not a file-extension filter or failed download.
- **Fix:** Register only successful cached copies in the owning manager with
  redacted provenance and actual file bytes. Preserve fetch-once, Save As/cancel,
  explicit Open in app, original-byte PDF export, private isolation and ZoneId.
- **Verification/commits:** Baseline typecheck/lint/build and units 308/308 PASS.
  RED: synthetic PDF saves bytes but has 0 rows instead of 1 (`bug122-red.log`).
  GREEN: shared save-history regression 7/7, viewer 26/26 (PDF's own Save adds one
  row), PDF popup/export 22/22, downloads 15/15, Save As 22/22, private 12/12,
  download-resume 6/6 plus fresh-process child, units 308/308, typecheck/lint/build
  PASS. Windows preview package **91/91 PASS**, including all seven new ASAR checks;
  all 82 app modules + 13 curated assets match source. Original 0.1.6 RC hashes
  unchanged. Fresh 0.1.7 source **912/912**, repeated groups **20/20**, package
  **91/91** and E2E **6/6** also PASS; see its ledger for delivery/live canary.
  Real clipboard and owner-installed acceptance remain NOT RUN.
- **Fixing commit:** `9c5ee48`. [Verification and delivery limits](docs/VERIFY-BUG-122-2026-10-28.md).

**October 28 — 0.1.6 candidate gated (`9cb231a`):** version bump and six packaged
feature checks. Source **905/905**, repeated native/package **20/20 groups** on the
first run, package **84/84**, E2E **6/6**, canary **5 PASS**; clean install/audit 0,
typecheck/lint/build PASS. Real clipboard NOT RUN. No new defect or status change.
BUG-021 remains accepted/upstream; BUG-113 and BUG-115 remain recurrence investigations
(no recurrence here). [0.1.6 ledger](docs/RC-0-1-6-2026-10-28.md).

**October 28 — planned features in progress:** reopen closed tab added in source
(`76ff7c0`; unit 2/2, native 4/4 PASS); local history completion also added (unit
1/1, autocomplete 11/11 PASS). No new product defect found. Existing BUG-021,
BUG-113 and BUG-115 retain their dispositions; features are not bug closures.

Bookmark folders/export: relevant persistence/import units 21/21, native folder
controls/export 5/5, library 9/9 and import 15/15 PASS. No new defect allocated.

Download pause/resume + local history: history units 2/2, native resume 6/6 plus
fresh-process child PASS, downloads 15/15, Save As 22/22, destination 11/11 PASS.
Final whole-source gate **905/905 PASS**, exit 0 (308 units + 597 native; real
clipboard NOT RUN), implementation `fcbc3a9`. The installed 0.1.5 remains unchanged.
No new product defect found; next free remains BUG-122. Details:
[four-feature verification](docs/FEATURES-2026-10-28.md).

**October 28 — test and release-tooling fixes after 0.1.5:**
- **BUG-118** Verified/Closed: a forward-slash `--out` now builds the bootstrap cleanly (RED reproduced first).
- **BUG-121** Verified/Closed: the failing log showed Chromium never raised the menu event, so the test resends the key once in exactly that case.
- **BUG-113**: the lock helper now prints a first-statement marker and the timeout reports its CPU state (diagnostics only; still Investigating).

No app code changed. Source **880/880** in one run (real clipboard NOT RUN), install 20/20. The share still offered 0.1.4 at 08:57 and the installed copy was 0.1.4 (exe/asar equal `rc-0-1-4-2026-10-28`), so 0.1.5 was not yet published. Open: BUG-021 (accepted), BUG-113, BUG-115.

**October 28 — 0.1.5 candidate gated (`rc-0-1-5-2026-10-28`, `65aa2a3`):** carries BUG-120.
Source 879/879 in one run, native/package 20/20 groups and packaged 78/78 on the unchanged
rerun, E2E 6/6, canary 5 PASS. The first remaining-bug run hit **BUG-113** again (see its
entry). [0.1.5 ledger](docs/RC-0-1-5-2026-10-28.md).

**October 28 — BUG-120 bank confirmation fixed and owner-verified (`0930ef7`):** websites now
see the plain Chromium user agent. The owner's KeyBank retry advanced. Source gate **879/879**
(real clipboard NOT RUN): the first `npm test` stopped in text-editing on an intermittent
native-menu timeout (**BUG-121**, Low, Open); 3 standalone reruns were 15/15 and the 12
remaining suites passed. YouTube canary **5 PASS** from Windows PowerShell 5.1, which also
verifies **BUG-119**. Not packaged or released; the installed 0.1.4 lacks the fix. Open: BUG-021
(accepted), BUG-113, BUG-115, BUG-118, BUG-121.

**October 28 — 0.1.4 candidate gated (`rc-0-1-4-2026-10-28`, `90e2158`):** carries Download image
/ Copy image. Source 875/875, native/package 20/20 groups and packaged 78/78 on a rerun, E2E 6/6,
canary 5 PASS. Three tooling defects surfaced while gating, none in the app:
- **BUG-117**: stale packaged count, Verified/Closed.
- **BUG-118**: bootstrap builder with a forward-slash `--out`, Open.
- **BUG-119**: canary summary rejects BOM JSON from Windows PowerShell 5.1; fixed, awaiting a full 5.1 run.

[0.1.4 ledger](docs/RC-0-1-4-2026-10-28.md). Open: BUG-021 (accepted), BUG-113, BUG-115, BUG-118,
BUG-119.

**October 28 — website images could not be downloaded (feature gap, no ID):** right-clicking
an image offered only Copy / Select all (owner screenshot). Added **Download image** and **Copy
image** (`7f1c170`): ordinary downloads from the image's tab, so Shield and download rules
apply. Units 297/297, text-editing 15/15, downloads 15/15, shell 30/30. Full source, real
clipboard (Copy image on the Windows clipboard) and the installed copy NOT RUN; the owner gets
it with the next release. Open: BUG-021 (accepted), BUG-113, BUG-115.

**October 27, evening — BUG-114 verified on the device:** 0.1.3 → Use previous version (0.1.2) →
reopen → **Return to 0.1.3** → Restart; the helper restarted into 0.1.3 and kept 0.1.2.
**BUG-114 Verified/Closed** (owner manual PASS).

**October 27, evening — owner installed 0.1.3:** 0.1.2 → 0.1.3, exe/asar equal the candidate.
About showed the update line and Use previous version (0.1.2) at once: **BUG-116
Verified/Closed**. Rollback to 0.1.2 PASS. The owner returned through Check now in un-reopened
0.1.2 (the predicted BUG-116 side effect, observed), so BUG-114 Return is still not device-verified.

**October 27, evening — 0.1.3 candidate gated (`rc-0-1-3-2026-10-27`, `e19b89a`):** carries
BUG-116. Source 870/870, native/package 20/20 groups on an unchanged rerun (the first run hit
BUG-113 again, same signature), packaged 75/75, E2E 6/6, canary 5 PASS. Updating 0.1.2 → 0.1.3
makes the BUG-114 and BUG-116 device checks possible. [0.1.3 ledger](docs/RC-0-1-3-2026-10-27.md).

**October 27 — owner installed 0.1.2:** 0.1.0 → 0.1.2 via the in-app update; installed exe/asar
equal the candidate. About offered **Use previous version (0.1.1)** for a folder the helper
removed a second later: logged **BUG-116**.

**October 27 — 0.1.2 candidate gated (`rc-0-1-2-2026-10-27`, `8639f47`):** source 868/868,
native/package 20/20 groups on an unchanged rerun (the first run hit BUG-113; new evidence:
helper created instantly, then silent for 10 s), packaged 75/75, E2E 6/6, canary 5 PASS.
BUG-114 is in it. Device verification of Return must wait for 0.1.3: on this PC the
rollback target of 0.1.2 is 0.1.0, which lacks the button. [0.1.2 ledger](docs/RC-0-1-2-2026-10-27.md).

**October 27 — BUG-114 fixed in source (`22e8456`):** after an owner-chosen rollback, About
offers **Return to <version>**, which re-verifies the kept version before the owner's
Restart. Automatic checks still skip it; failed-start versions are never re-offered. Full
source 868/868, app-update 8/8. Needs a signed release above 0.1.1 to reach the installed
copy. The first full run stopped on an intermittent media fixture timeout, now **BUG-115**
(Investigating; owner had Brave open; diagnostics added). Open: BUG-021 (accepted), BUG-113,
BUG-114 (awaiting verification), BUG-115.

**October 27 — owner device rollback:** "Use previous version" returned the installed copy
to 0.1.0 / Electron 44.9.3 with tabs and playback intact (owner PASS for rollback). Saved
tabs and playback on 0.1.1 were also owner-confirmed before that. The app then refused to
return to 0.1.1: **BUG-114** (Open, low; design gap; the agent's earlier instruction was
wrong). Workaround: rerun the authenticated installer. Open: BUG-021 (accepted), BUG-113,
BUG-114.

**October 27 — 0.1.1 installed (owner):** the owner published `rc2-0-1-1-2026-10-27`. The
installed copy updated 0.1.0 → 0.1.1 through the signed share, restarted via the helper,
and its exe/asar match the gated candidate byte for byte. Bookmark completion works there
(owner screenshot): **BUG-108 Verified/Closed.** Device rollback ("Use previous version")
and saved-tab/playback confirmation are still owner steps. Open: BUG-021 (accepted), BUG-113.

**October 27 — 0.1.1 candidate rebuild:** the first remaining-bug gate on
`rc-0-1-1-2026-10-27` failed at save-recovery: the file-lock fixture never reported ready.
That is the second occurrence, now **BUG-113** (Investigating, test fixture; diagnostics
added, no deadline relaxed). The rebuilt **rc2-0-1-1-2026-10-27** then passed every gate:
source 867/867, native/package 20/20 groups (locked-file recovery passed; BUG-113 did not
recur), packaged 75/75, E2E 6/6, YouTube canary 5 PASS. [Candidate ledger](docs/RC-0-1-1-2026-10-27.md).
Open: BUG-021 (accepted), BUG-108, BUG-113.

**October 27 — owner-run full `npm test`, VOID HORIZON open:** **877/877 PASS** (294 units
including Layer 1 YouTube coverage on the current downloaded lists, 87 spike, 496 other
native checks; real clipboard 12/12 restored, accessibility 90, installer 19). One
new **BUG-112** (Open, low): the launcher's "normal window close" stage passed although
the fixture exited through the startup-failure path. Later the same day **BUG-112 was fixed
and Verified/Closed** (`16b22f1`): a window closed during startup now quits normally (exit
0). Full source 867/867, real clipboard NOT RUN. Open: BUG-021 (accepted), BUG-108.

**October 27 — YouTube canary, owner-confirmed:** with the owner's VOID HORIZON open, the
live canary gave **5 PASS / 0 FAIL / 0 INCONCLUSIVE**. The owner watched and confirmed
no ads on any video. The owner browser's main process was unchanged and the throwaway
profile was deleted. No defect. [Run log](docs/YOUTUBE-CANARY.md).

**October 27 — YouTube ad regression checks (feature, no defect):** Layer 1 offline
coverage check (`test/unit/youtube-coverage.test.ts`) runs in every unit run against
the bundled lists and the installed browser's downloaded lists. A RED control with
two rules removed from a synthetic cache failed and named both cases. The Layer 2
live canary (`tools\canary\Invoke-YouTubeCanary.ps1`) first ran automated with
the owner-approved list: **5 PASS / 0 FAIL / 0 INCONCLUSIVE**, no ad-endpoint request
allowed. The owner browser was not open, so that isolation case and owner-confirmed
watching are NOT RUN. A future canary FAIL that survives a list update is logged here
as **filter gap / upstream** unless evidence shows our code.
[Evidence and run log](docs/YOUTUBE-CANARY.md).

**October 26 — Electron 45 candidate gated:** owner authorized 45.0.0,
superseding the first-point-release wait. App 0.1.1 / Electron 45.0.0 passes clean
install/typecheck/lint/build, source 853/853, native/package 20/20 groups,
package 75/75 and real-package E2E 6/6. BUG-110 (trusted certificate-error status)
and BUG-111 (Share fixture synchronization) are Verified/Closed. BUG-021 still
reproduces on 45.0.0 and remains accepted/Blocked. BUG-108 awaits installed
signed delivery. One file-lock fixture readiness timeout remains unattributed;
unchanged controls/Save As and the full native/package repeat PASS; no product
cause established. OS clipboard and owner candidate acceptance remain NOT RUN.
[Migration evidence](docs/ELECTRON45-2026-10-26.md).

October 26, Claude Code: **BUG-065 Verified/Closed by owner acceptance**, without a
proven cause. The original trace shows prompt, Leave and destruction with no
harness close call. In code, only `TabManager.closeTab` produces that signature, and
every caller of it starts from tab-close input (× button, middle click, Ctrl+W) or a
window close. Nothing closes a tab on a timer. Most likely cause: outside input on the
visible test window. No recurrence in 80 dedicated runs or any later full-source run. The lifecycle gate and
close-source tracing stay. No product change. Open: BUG-021 (accepted), BUG-108.

October 26 owner follow-up: **second-device share access and installed Check now
PASS** (screenshots): after the Windows credential flow, 0.1.0 / Electron 44.9.3
reports up to date, share offers 0.1.0, automatic checks On, last checked 4:10:35 PM.
U5's connectivity/current-version slice is complete. No new defect ID or product fix;
real higher-version update/restart/rollback and final-candidate acceptance remain.

October 26 catch-up: full source **852/852 PASS**, exit 0 (real clipboard skipped);
typecheck/lint/build, installed dependency pins and live audit (zero advisories)
PASS. No new defect or product fix established. BUG-065 stays Investigating;
ten extra traced beforeunload runs pass (240 Stay/Leave cycles), controls 3/3 PASS.
BUG-021 remains upstream Blocked and owner-accepted for personal use. Installed
0.1.0 still lacks completion while the preview contains it (read-only ASAR check).
BUG-108 remains Open; Electron 45 still has only 45.0.0, so the agreed wait remains.
Release docs now correctly carry second-device install and preview completion
owner PASS, without implying share access or final-candidate acceptance.
[Current evidence and release order](docs/VERIFY-OPEN-BUGS-2026-10-26.md).

October 25, Codex continuation: BUG-065 has verified close-source diagnostics and
three deliberate-close attribution controls; its historical cause remains unknown.
BUG-021 reproduces in the current native probe (13/13 media checks PASS, denied
promises still pending); owner accepts the documented limitation for personal use.
BUG-108 remains Open: owner explicitly retains the Electron 45 point-release wait.
No new defect ID, production-code change or release.
Full source **852/852 PASS**, exit 0 (real clipboard skipped); typecheck/lint/build
PASS. Diagnostics commit `1878380`. BUG-065 did not recur; status unchanged.
[Current investigation evidence](docs/VERIFY-OPEN-BUGS-2026-10-25.md).

October 25, full `npm test` after BUG-107: **BUG-109**, a test defect. The scheduled-update
suite's media check compared a two-second looping tone's `currentTime`, which wraps.
It now counts `timeupdate` events; scheduled suite 6/6 repeats PASS. Full `npm test`
including the real clipboard suite: **exit 0, 864/864 PASS** (282 units + 87 spike + 495
native). BUG-107/109 Verified/Closed.

October 25, Claude Code: **BUG-107** reproduced deterministically and fixed. A Windows
PowerShell child started by Node inherits PowerShell 7's Core-only Utility module first on
`PSModulePath`; `Get-FileHash` then cannot load. `install.ps1` now hashes with .NET SHA256.
Installer suite **19/19** (18 + new regression), units **282/282**, typecheck/lint/build
PASS. **BUG-108** (Open): the owner's taskbar/Desktop/Start VOID HORIZON is the installed
0.1.0, which predates bookmark completion; only the uninstalled preview has it.

October 25 polish: owner-requested local bookmark inline address completion is a
feature. Matching, editing, submission,
stale-reply, IPC, private-isolation and media regressions are in
`test/unit/bookmark-completion.test.ts` and `test/autocomplete/run.ts`.
Native completion **9/9**, Windows package **75/75**, typecheck/lint/build PASS;
package code/assets byte-match source. [Evidence and scope](docs/VERIFY-AUTOCOMPLETE-2026-10-25.md).
BUG-106 tracks the baseline lint gate including ignored generated evidence helpers.
The full run also exposed **BUG-107**, an installer hash-command failure reproduced
in a targeted repeat (since fixed, above). Release bugs include BUG-021/065.
Second-device installation is now owner PASS
(BUG-105); real higher-version upgrade/restart/rollback remains pending.

October 24, second device: BUG-105 (no way to install on a PC that cannot reach the
update share) fixed with a USB install kit (`npm run release:kit`). Installer suite
**18/18**, units **277/277**, typecheck/lint/build PASS; the real kit verifies read-only.
October 25: the owner installed from the kit on the second PC and browsed with it;
BUG-105 Verified/Closed (owner manual PASS).

October 24 owner-requested key replacement: new `rekey-2026-10-24` production/
fixture package **74/74**, units **277/277**, installer/key-replacement **15/15**,
typecheck/lint/build and authenticated bootstrap inspection PASS. No product code
changed or new defect allocated. Old candidates retain their old key. Owner has
now published and installed 0.1.0 on this PC; signature/files/metadata/shortcuts
verify, and owner confirms the installed update check and bookmark/saved-tab restore.
Real version upgrade/restart/rollback remains NOT RUN; second-device installation
is owner PASS as recorded above. See
`docs/RELEASE.md` and `docs/INSTALL-BOOTSTRAP.md` for the replacement fingerprint/digest.

October 23: the owner-approved remaining-bug suite passes **20/20 gate groups**,
including real native Save As and the existing production package **72/72**.
BUG-064/071 close with explicitly accepted substitute fixtures; BUG-083 closes
after upstream advisory withdrawal; the owner accepted BUG-041's harness attribution.
At that milestone four entries retained their precise original
acceptance/investigation/upstream limits. See `docs/OPEN-BUG-GATES.md`.
Full source regression: **787/787 PASS**, clipboard 12/12 restored,
typecheck/lint/build PASS. Suite implementation/acceptance evidence: `167cdae`.
Later on October 23 the owner ran the normal-profile reopen/first-launch procedure
on `prerelease-2026-10-21`: BUG-056 and BUG-058 are Verified/Closed (owner manual PASS,
capture method proven by a pre-fix positive control).

Later October 23 Codex updater review: BUG-096/097 reproduced and Verified/Closed;
full source **821/821** (clipboard NOT RUN), fresh Windows package **73/73**, targeted
copy units 5/5, native helper 7/7, installer 9/9 PASS. At that point BUG-098 remained
Open (the first installer did not authenticate the release with its displayed
fingerprint), and BUG-099 was a source finding awaiting timed reproduction.

Ordered continuation: BUG-098/099 and the newly reproduced verification defect
BUG-100 are now Verified/Closed. Typecheck/lint/build PASS, full source **830/830**
(277 unit + 553 native; real clipboard NOT RUN), fresh Windows package **74/74**,
authenticated-bootstrap real-package update/rollback E2E **6/6**. BUG-065 did not
recur in ten retained-log repeats; BUG-021 still reproduces in the bounded native
probe. Their statuses remain Investigating/Blocked. See `docs/VERIFY-BUG098-099.md`.

Claude Code review of that session: BUG-101 (paths ending in a backslash broke first
install from a mapped drive root and Restart from a drive-root install) and BUG-102
(relative bootstrap destination) reproduced and Verified/Closed. Full source **834/834**
(clipboard NOT RUN), fresh package `bug101-2026-10-23` **74/74**, E2E **6/6**.

## BUG-121 — Text-editing suite's Shift+F10 menu on a new tab intermittently times out

- **Severity/status:** Low; **Verified/Closed** 2026-10-28 (automated; test reliability, no product behavior implicated). Why Chromium lost the key stays unproven; a recurrence now shows as a logged resend instead of a failure.
- **Discovered:** 2026-10-28, during the BUG-120 source gate (`npm test`, clipboard skipped), HEAD `0930ef7`.
- **Reproduction:** `npm test`; in `test:text-editing`, the closing-tab stage creates a tab, focuses its field, and sends Shift+F10 through `sendInputEvent`.
- **Expected/actual:** a native context menu is reported. Instead, once, `Error: Editing fixture condition timed out` at `menu()` (`test/text-editing/checks.ts`) after 6 earlier stages passed.
- **Evidence:** `test-results/gate-bug120-npm-test.log` (git-ignored). Three standalone reruns right after on the same build: 15/15 each (`gate-bug120-text-editing-rerun1..3.log`). The stage path does not read the user agent.
- **Root cause (where, from the log):** every `context-menu` event first logs `CHECK [fixture paste availability]`. After the cross-origin stage a passing run logs three (stale, navigating, closing); the failing run logs only two. So Chromium never raised a context-menu event for the closing tab: the synthetic key was lost before the app's menu code, which never ran. That rules out the app refusing the menu. Why Chromium lost it is unproven; the test's `focus()` had already waited for `isFocused()` and the focused frame. The earlier candidate (also wait for `document.hasFocus()`) would not help: focus emulation makes it true anyway.
- **Fix:** the fixture counts context-menu events per WebContents. A keyboard `menu()` resends Shift+F10 once, only if **no** event at all arrived within 1.5 s, and logs `CHECK [BUG-121] … resending once` with the focus state. If the app gets the event and doesn't show the menu, the stage still fails; the 10 s bound is unchanged. Test-only (`test/text-editing/checks.ts`, also run by the packaged fixture, whose count is unchanged). Patch `tools/patches/BUG-121_menu_key_resend.py` (rerun 0 hunks).
- **Verification:** path check: with the very first Shift+F10 dropped in the compiled output only, the suite logged one resend and passed **15/15** (`test-results/bug121-dropped-key.log`); `out/` was rebuilt afterwards. Unmodified: 6 runs **15/15**, no resend needed (`bug121-text-editing-1..5.log` plus one). Typecheck/lint PASS. Full source **880/880** in one run, no resend logged (`bug113-121-118-full-source.log`).
- **Fixing commit(s):** the ensuing `test: BUG-121` commit.

## BUG-120 — Bank application confirmation does not advance

- **Severity/status:** High; **Verified/Closed** 2026-10-28. Owner-confirmed: with the source build at `0930ef7` (`npm start`), Looks Good To Me advanced on the owner's device. Fixing commit `0930ef7`.
- **Discovered:** 2026-10-28, owner-installed 0.1.4 / Electron 45.0.0.
- **Reproduction:** KeyBank application contact-review confirmation; owner clicks Looks Good To Me. VOID HORIZON stays on the dialog; Brave shows a spinner and advances.
- **Expected/actual:** confirmation advances; instead no visible activity. Owner reports the same with Shield off and third-party cookies allowed.
- **Evidence:** owner screenshot (personal fields deliberately not transcribed); public-only fresh-profile probes twice fail main-frame -337 / HTTP2 protocol error with an allowed Shield decision; HTTP/1.1 comparison inconclusive. These do not reproduce the confirmation failure.
- **Affected files/root cause:** unknown; filter, transport, site script and browser compatibility remain hypotheses. No broad exception or production policy change.
- **Work so far:** test/compatibility/keybank-public.ts and parent launcher tools/compatibility/keybank-public.mjs; bounded redacted evidence, temp profile, test-only Developer Tools for owner-operated diagnosis. No automatic application actions.
- **Verification:** typecheck/lint/build PASS; existing host units 298/298. Live signup/interactive diagnostic NOT RUN; public probe is not a signup verdict.
- **Fix/commits:** no cause fix; diagnostic milestone in the ensuing commit. See docs/BANK-COMPATIBILITY.md for commands, privacy limits and next steps.
- **2026-10-28 Claude Code (static read of the site's public JS, no form interaction):** Looks Good To Me submits `confirmInfoModal` → `validateModalForm` → `onNextDigital` → POST validate-address → POST initiate-application. Both `catchError` paths only `console.error` and return EMPTY, so any failed request leaves the dialog open with no message, which matches the symptom. Missing iovation blackboxes only log; they don't block. The page runs Akamai Bot Manager (`/akam/13/…`) and iovation (`mpsnare.iesnare.com`). VOID HORIZON sends Electron's default UA (`… VOIDHORIZON/<ver> Chrome/156… Electron/45.0.0 …`); Brave sends a plain Chrome UA. Leading hypothesis: bot management refuses the protected POSTs for the Electron-branded client. **Unproven.** The Akamai comparison was NOT RUN (the agent's tool policy refused synthetic-input bot-check probing). A hidden fresh-profile deep link reaches the site's error page with either UA, so landing-load behavior is UA-independent.
- **Candidate fix (owner-approved 2026-10-28):** `src/main/user-agent.ts` `standardUserAgent()` drops the app and `Electron/` tokens and reduces `Chrome/<full>` to `Chrome/<major>.0.0.0`. `applyAppHardening()` sets it as `app.userAgentFallback` before ready, so every session, private profile and worker inherits it. An unrecognized future runtime string is left unchanged, and `test:shell` then fails. Patch `tools/patches/BUG-120_standard_user_agent.py` (rerun 0 hunks). The fixture server now records the received User-Agent. The remaining-bug runner's shell marker is raised to `Shell summary: 31 PASS` in `test/open-bugs/plan.ts` (the same trap as the BUG-112 follow-up).
- **Verification:** typecheck/lint/build PASS; units **300/300** (2 new); `test:shell` **31/31**. The new stage checks server-received headers, `navigator.userAgent`, a worker and a private session. RED: with the line removed from the compiled output only, it failed on `… Electron/45.0.0 …`. spike 87/87, private 12/12, strict 12/12, youtube 12/12, youtube-player 12/12, https 15/15, permissions 12/12. NOT RUN: full `npm test`, the YouTube canary (real YouTube; owner warning plus Brave closed first), packaged/installed check, and the owner's KeyBank retry, which is the actual verification. If it still stalls, revert the fix commit and return to Investigating.

## Open bug summary

| ID | Severity | Status | Title |
| --- | --- | --- | --- |
| BUG-021 | Low | Blocked | Upstream: denied fullscreen promises remain pending |
| BUG-113 | Low | Investigating | File-lock fixture intermittently never reports ready inside the remaining-bug gate |
| BUG-115 | Low | Investigating | Media suite's first "video ready" wait intermittently times out |
| BUG-125 | Low | Fixed — awaiting verification (0.1.9) | Download history file is rewritten about once a second during transfers |
| BUG-126 | Low | Fixed — awaiting verification (0.1.9) | Show in folder is offered for a moved or deleted file and fails generically |
| BUG-127 | Low | Fixed — awaiting verification (0.1.9) | Download history drops paths on network shares after restart |
| BUG-133 | Low | Investigating | YouTube mini player has no X while YouTube's refusal is showing (refusal not seen since 0.1.13) |
| BUG-137 | Low | Investigating | Viewer save-history suite intermittently times out on the POST form click |
| BUG-140 | Low | Investigating | Permission suite intermittently gets NotFoundError for the embedded synthetic camera (row added 2026-11-27; it was missing) |
| BUG-141 | High | Fixed — awaiting verification | EasyList pop-up rules ($popup) never ran; click-triggered ad pop-ups opened as tabs |
| BUG-142 | Medium | Fixed — awaiting verification | Procedural cosmetic rules (#?# … :has-text) in EasyList/Fanboy never applied |
| BUG-143 | Medium | Fixed — awaiting verification | List scriptlet rules (##+js) never ran; no script support for pop-unders and anti-adblock |
| BUG-150 | High on an affected PC | Open, signing on hold (owner) | Smart App Control blocks the unsigned browser from starting (row added 2026-12-22; it was missing) |
| BUG-153 | Low | Fixed — awaiting verification | A download Shield refused still opened a Save As dialog (Ask mode, Save link as) |
| BUG-155 | Low | Investigating | PDF pop-up suite intermittently times out waiting for the blob-top pop-up to open |
| BUG-156 | Medium | Fixed — awaiting verification (0.1.35; morning cause unknown, not reproduced) | Opening VOID HORIZON during an update restart breaks the update, and About offers no way back |
| BUG-157 | Medium | Fixed — awaiting verification (0.1.34) | After uninstall and reinstall of an older version, Check now refuses: app-0.1.33 exists but does not match |
| BUG-159 | Medium | Blocked (upstream; electron/electron#56431, crbug 599011115) | Electron 47 (Chromium 161) starts live MP3 streams only after ~60 s of audio; 45.8.2 unaffected |

## BUG-119 — Canary run from Windows PowerShell 5.1 records no summary row

- **Severity/status:** Low; **Verified/Closed** 2026-10-28. The full canary from Windows PowerShell 5.1 at `0930ef7` recorded its row itself (5 PASS, exit 0; `test-results/gate-bug120-canary.log`).
- **Discovered/environment:** 2026-10-28, `powershell -NoProfile -ExecutionPolicy Bypass -File ".\tools\canary\Invoke-YouTubeCanary.ps1"` (the documented command, Windows PowerShell 5.1) on `7572946`.
- **Expected/actual:** Expected the run's row in `docs/YOUTUBE-CANARY.md`. Actually the five videos finished (5 PASS, profile deleted), then `canary-summary.js` failed with `SyntaxError: Unexpected token '﻿'` and the script threw "Could not record the canary summary row." (`test-results/rc-0-1-4-2026-10-28-canary.log`).
- **Root cause:** `Invoke-YouTubeCanary.ps1:89` writes the isolation JSON with `Set-Content -Encoding UTF8`, which in Windows PowerShell 5.1 adds a UTF-8 BOM (bytes EF BB BF in `2026-10-28_115558.isolation.json`). PowerShell 7 does not, which is why earlier runs (started from PowerShell 7) passed. `JSON.parse` rejects the BOM.
- **Fix:** `parseEvidenceJson` (`test/youtube/canary-verdict.ts`) drops one leading BOM; `canary-summary.ts` reads both files with it. Unit regression in `test/unit/youtube-canary.test.ts`. Patch `tools/patches/BUG-119_canary_bom.py` (rerun 0).
- **Verification:** canary units 8/8 including the new one. The failing run's own report and isolation files then recorded their row (exit 0). A full canary from Windows PowerShell 5.1 with the fix is NOT RUN yet.
- **Fixing commit(s):** the ensuing `fix: BUG-119` commit.

## BUG-118 — Bootstrap builder leaves its staging folder and exits 1 for a forward-slash `--out`

- **Severity/status:** Low; **Verified/Closed** 2026-10-28 (release tooling; the shipped bootstrap was never affected).
- **Discovered/environment:** 2026-10-28, building `rc-0-1-4-2026-10-28` from Git Bash, Node 24.19.0, Windows 11.
- **Reproduction:** `node scripts/release-bootstrap.mjs --build-label=<label> "--out=C:/Void Horizon/release/<label>/install-bootstrap.zip"` (forward slashes).
- **Expected/actual:** Expected the zip and a clean exit. Actually the zip is written, but the script prints "Unsafe bootstrap staging cleanup path; nothing removed.", exits 1 and leaves `release\<label>\.bootstrap-XXXXXX` with the staged payloads.
- **Root cause (from code):** `scripts/release-bootstrap.mjs:28-29,47`: `parent = path.dirname(args.out)` keeps the forward slashes, while `fs.mkdtempSync` returns a path whose `path.dirname` uses backslashes. The safety comparison `path.dirname(staging) === parent` fails, so the cleanup correctly refuses.
- **Workaround:** pass `--out` with backslashes, as the owner-facing PowerShell commands do. The leftover folder and zip from the failed run were inspected and removed; the candidate's bootstrap was rebuilt with a backslash path (exit 0).
- **Fix:** `args.out = path.resolve(args.out)` right after validation, so the zip, the staging parent and the cleanup check use one spelling. The install suite gains a forward-slash regression: exit 0, only the zip in the output folder, digest printed. Patch `tools/patches/BUG-118_bootstrap_out_resolve.py` (rerun 0 hunks).
- **Verification:** RED before the fix: the same forward-slash command against `rc-0-1-5-2026-10-28` (output to a scratch folder) exited 1 with "Unsafe bootstrap staging cleanup path" and left `.bootstrap-Livt04`. GREEN after: exit 0, only `install-bootstrap.zip`. `test:install` **20/20** (19 + the new stage, `test-results/bug118-install.log`). Typecheck/lint PASS.
- **Fixing commit(s):** the ensuing `fix: BUG-118` commit.

## BUG-117 — Packaged gate expected 55 native checks after the image menu added three

- **Severity/status:** Low; **Verified/Closed** 2026-10-28 (test gate; no product defect).
- **Discovered/environment:** 2026-10-28, `npm run test:open-bugs -- --build-label=rc-0-1-4-2026-10-28 --repeat=10`. The result was 19/20; the `package` group failed (report `test-results/open-bugs-qCBSuI`).
- **Expected/actual:** Expected the packaged suite to pass. Actually all 58 packaged native checks passed, including the three new image stages, but `test/packaged/run.ts:79` asserted `native.passed === 55` (`58 !== 55`).
- **Root cause:** the packaged fixture runs `textEditingChecks` (`test/packaged/native.ts:328`). Commit `7f1c170` added three stages there without raising the hard-coded packaged count. My miss: the feature was verified with the source suites only.
- **Fix:** expect 58 (`test/packaged/run.ts`). Patch `tools/patches/BUG-117_packaged_native_count.py` (rerun 0). The test runner isn't packaged, so the candidate's production files are unchanged.
- **Verification:** unchanged rerun on the same packages: **20/20 groups**, packaged **78/78** (report `test-results/open-bugs-EAUb0G`).
- **Fixing commit(s):** `7572946`.

## BUG-116 — Right after an update, About offers a previous version the helper has just removed

- **Severity/status:** Medium; **Verified/Closed** 2026-10-27 (owner manual PASS on the installed 0.1.3).
- **Device verification:**
  - **Update path:** the owner updated 0.1.2 → 0.1.3 at 16:44:02. The screenshot at 16:44:09, without a reopen, shows "Updated to 0.1.3 on 10/27/2026, 4:44:02 PM. 0.1.2 is kept for Use previous version." and **Use previous version (0.1.2)**. Installed exe/asar equal `rc-0-1-3-2026-10-27`.
  - **Old behavior also observed:** after the owner switched back to 0.1.2 (which lacks the fix) without reopening, About showed no Return. A Check now at 16:44:46 downloaded 0.1.3 again, ignoring the rollback skip. That confirms the rollback consequence above, previously only inferred.
  - **Rollback-target path in a fixed build** (switching back *to* 0.1.3 or later) is covered by `test:app-update` only, until a 0.1.4 exists. It affects every installed update while more than one older version is kept, and every owner rollback.
- **Discovered/environment:** 2026-10-27, owner's installed copy, signed in-app update 0.1.0 → 0.1.2 (`rc-0-1-2-2026-10-27`), Windows 11.
- **Reproduction:** Installed copy whose folder holds app-0.1.0 and app-0.1.1 with `current` → app-0.1.0 (after a rollback). About → Check now → Restart to update to 0.1.2. Open About in the restarted 0.1.2 without relaunching.
- **Expected/actual:** Expected Use previous version (0.1.0), the only older version the helper keeps, and the line "Updated to 0.1.2 on … 0.1.0 is kept". Actually About shows **Use previous version (0.1.1)** and no update line (owner screenshot 15:59:01). Read-only install check: `update-helper.log` shows `starting 0.1.2` 15:58:54, `result: updated 0.1.2 (previous 0.1.0)` 15:58:55.60, `removed app-0.1.1` 15:58:55.69. The kept folders are app-0.1.0 and app-0.1.2.
- **Root cause:** `AppUpdater`'s constructor reads the kept folders (`previousVersion`) and the helper result (`readResult`) once, at startup (`src/main/update/app-updater.ts:86-95`, `install-config.ts:44`). The helper waits for `markStarted()` in `start()`, which runs after the constructor. Only then does it write `update-result.json` and remove old folders (`scripts/update-helper.ps1:113-123`). So the new process always sees the pre-update state: the folder about to be removed, and the previous result. This dates from U3 (`0a3f842`).
- **Consequences:**
  - Choosing the stale Use previous version closes the browser. The helper then refuses (`The version folder or the install link was not found.`) and does not restart it. Not destructive: the owner relaunches from the shortcut.
  - The same stale read follows a rollback, inferred from the code and not yet observed on a device. The older version starts with the *previous* result, so in that session `skip`/`returnTo` are empty. That means no Return button (BUG-114), and the first automatic check may download the version just left and offer Restart again. Both are correct after the next launch. Verifying BUG-114 therefore needs a relaunch after switching back, until the rollback target contains the fix.
- **Workaround:** close and reopen VOID HORIZON once after an update or rollback. Do not choose Use previous version in the same session.
- **Fix:**
  - After an update to the running version, the kept previous version is the helper's reported `previous` if its folder still holds the browser (`keptPrevious`, `install-config.ts`). It is no longer every folder still on disk while the helper removes the others.
  - `start()` notices a waiting helper (the helper deletes the start marker before it starts a version). It polls every 500 ms, for at most 90 s, for a helper result newer than this start, then re-reads the result and the kept folders and pushes them to About (`AppUpdater.reread`/`refresh`).
  - `check()`, Return and Use previous version re-read first. Use previous version re-reads again after its question and, if the version is gone, says so ("Version X is no longer kept on this PC, so nothing changed.") instead of quitting.
  - A Return already under way keeps its state.
  - Files: `src/main/update/app-updater.ts`, `src/main/update/install-config.ts`, `docs/UPDATES.md`. Patch `tools/patches/BUG-116_reread_after_helper.py` (rerun 0 hunks).
- **Verification:**
  - Automated:
    - Typecheck/lint PASS.
    - Units **295/295**. A new `keptPrevious` test covers the reported folder, an older result, a rollback result, an empty or equal previous, and a removed folder.
    - `test:app-update` **9/9**. A new BUG-116 stage reproduces the owner's PC: a stale rolled-back result, app-0.1.0/0.1.1/0.1.2 present, then the helper result written after `start()`. About switches to 0.1.0 and the "Updated to 0.1.2" line before app-0.1.1 is removed. A version removed during the question never quits. A 0.1.3 → 0.1.2 rollback gains Return 0.1.3.
    - **RED control:** the same stage against the HEAD `app-updater.ts` timed out waiting for previous 0.1.0.
    - Full source **870/870**, exit 0, real clipboard NOT RUN (`test-results/bug116-full-source.log`).
  - NOT RUN: the real helper end to end on an installed copy (needs a signed 0.1.3). The E2E update test was not extended.
- **Fixing commit(s):** the ensuing `fix: BUG-116` commit.

## BUG-115 — Media suite's first "video ready" wait intermittently times out

- **Severity/status:** Low; Investigating (test reliability; no product defect established).
- **Discovered/environment:** 2026-10-27, Windows 11, Electron 45.0.0, working tree with the uncommitted BUG-114 change (`5e35f32` + diff), during a full `npm test`.
- **Reproduction:** `npm run test:media`. Intermittent: the first stage (`video ready media-a`) waits 15 s after a native click on the fixture's Prepare button and times out.
- **Expected/actual:** the Prepare handler should resume an AudioContext, record about 1.4 s of VP8 from a canvas, load it, and set `videoReady`. Actually `videoReady` stayed false; there was no evidence of which step stalled, or whether the click arrived.
- **Evidence:** failures in `bug114-full-source.log` and `bug114-media-repeat-2.log`. Totals: with the BUG-114 change, 2 failed of 9 runs; a clean-HEAD worktree control, 0 of 8 (`bug114-media-ab.log`: 5+5 alternating, all PASS). The difference is not meaningful (p ≈ 0.5), and the media suite loads no updater code. The timeout is absent from all 86 earlier passing logs. Both failures happened while the owner was using the PC; the owner reports Brave was open and VOID HORIZON was playing YouTube. The cause is unproven (focus loss before the native click, or media/encoder contention, are the leading candidates).
- **Affected files/root cause:** `test/media/run.ts`, `test/fixtures/media-page.ts`; cause unknown.
- **Fix so far (diagnostics only):** the fixture records `prepareStage` (not clicked → clicked → audio resumed → recording → loading clip → ready). On the unchanged 15 s timeout, the suite logs that stage, `mediaError`, document focus/visibility, video readyState and native window/contents focus. Patch `tools/patches/BUG-115_media_ready_evidence.py` (rerun 0 hunks).
- **Verification:** after the change, media 13/13 and full source 868/868 with no recurrence; the evidence path is not yet exercised.
- **Fixing commit(s):** diagnostics in the ensuing commit; no cause fix.
- **Similar timeout in a different suite, 2026-11-16 (Electron 45.3.3, branch `claude/brand-pop`, label-CSS change only):**
  the first `npm run test:appearance` timed out at the start of "media keeps playing". The suite was waiting for
  `videoReady` or for playback after a native click on `media-lifecycle.html` (`test/appearance/run.ts`
  lines 191/195), before any theme change. The unchanged rerun passed 11/11, Audio is King included. The owner had
  just used a source preview with YouTube open. This suite logs no prepare-stage evidence, so it is not known which wait
  stalled.

## BUG-114 — After the owner chooses "Use previous version", the app offers no way back to the kept newer version

- **Severity/status:** Low; **Verified/Closed** 2026-10-27 (owner manual PASS, second attempt).
- **Device verification:** installed 0.1.3 → Use previous version (0.1.2), at 16:49:36 → reopened. About showed "You switched back from 0.1.3 to 0.1.2 on 10/27/2026, 4:49:36 PM. Automatic checks do not offer 0.1.3 again; Return to 0.1.3 goes back to it." and **Return to 0.1.3**. The owner confirmed "Return to VOID HORIZON 0.1.3?" (screenshot 16:50:09). The helper log shows `update to 0.1.3`, started 16:50:16, `updated 0.1.3 (previous 0.1.2)`. `current` → app-0.1.3, exe/asar equal `rc-0-1-3-2026-10-27`, app-0.1.2 kept. In the reopened 0.1.2 a plain check skips 0.1.3, so the ready update came from Return.
- **Earlier history:** Fixed in 0.1.2, which the owner installed. The button runs in the older version switched back *to*, so device verification needs a rollback target of 0.1.2 or later: possible now that 0.1.3 is installed. Steps: 0.1.3 → previous 0.1.2 → close and reopen once (BUG-116 in 0.1.2) → Return. The first attempt (2026-10-27 16:44) skipped the reopen. 0.1.2 showed no Return, as predicted, and the owner went back through Check now, so Return itself is still NOT RUN on the device. Rolling back from 0.1.2 to 0.1.0 would strand the copy again.
- **Discovered/environment:** 2026-10-27, owner's installed copy: 0.1.1 / Electron 45.0.0 (`rc2-0-1-1-2026-10-27`), rolled back to 0.1.0 / Electron 44.9.3.
- **Reproduction:** Installed 0.1.1 → About → Use previous version (0.1.0) → Switch back. Then About → Check now.
- **Expected/actual:** The owner expected (and the agent's instructions said) Check now would return to 0.1.1. Actually About shows "The share offers 0.1.1, which was rolled back or did not start. Waiting for a newer release." and "0.1.1 is not offered again; a newer release will be." (owner screenshot 12:51:33). Rollback itself worked: playback and tabs were fine on 0.1.0 (owner).
- **Root cause:** By design, `AppUpdater` skips any version newer than the running one when the helper's last result is `rolled-back` *or* `reverted` (`src/main/update/app-updater.ts:88`, `share-ops.ts:107`). That rule protects against re-installing a version that failed to start. It does not distinguish a deliberate owner rollback (such as testing rollback), so the kept `app-0.1.1` folder can only come back with a newer release. The agent's instruction to "Check now to return to 0.1.1" was wrong: it did not match the documented behavior.
- **Workaround (no new release):** close every VOID HORIZON window, then rerun the trusted bootstrap installer against the home share. It verifies the signed 0.1.1 manifest with the pinned key and checks every file of the kept `app-0.1.1` against it. If they match, it re-points `current` without copying or touching the profile. Afterwards the updater no longer skips anything (the recorded rolled-back version equals the running one). The About "You switched back…" line may stay until the next helper result.
- **Fix:** an owner-chosen rollback (helper result `rolled-back`, newer than the running version) exposes `returnTo`. About shows **Return to <version>**. After a native confirmation, `returnToNewer()` runs the normal check/download with only that version un-skipped. `downloadRelease` re-reads the signed manifest and re-hashes every file of the kept folder, refusing any mismatch. The owner then chooses **Restart** (helper update mode with its start check). Automatic and plain checks still skip it. `reverted` (failed start) never gets Return. Stale rolled-back/reverted text is hidden once the newer version runs. New exact IPC command `app-update-return`, only from the open About panel of the normal window. Files: `src/main/update/app-updater.ts`, `src/shared/browser.ts`, `src/main/browser-shell.ts`, `src/ui/index.html`, `src/ui/browser.ts`, `docs/UPDATES.md`, README. Patch `tools/patches/BUG-114_return_after_rollback.py` (rerun 0 hunks).
- **Verification:** automated: typecheck/lint PASS; units **294/294** (exact command shape); native `test:app-update` **8/8** with the real update worker and About panel. That covers a reverted result (no Return), a plain check skipping 0.1.1, decline changing nothing, a tampered kept file refused and retryable, then ready and Restart → helper `-Mode update` for 0.1.1. Full source **868/868**, exit 0, real clipboard NOT RUN (`test-results/bug114-full-source-2.log`; an earlier attempt stopped at BUG-115, below). The real-package E2E was not extended: it cannot click the About panel, and the path reuses its covered download/Restart steps. NOT RUN: installed delivery (needs a signed release above 0.1.1) and the owner trying Return on the device.
- **Fixing commit(s):** `22e8456`.

## BUG-113 — File-lock fixture intermittently never reports ready inside the remaining-bug gate

- **Severity/status:** Low; Investigating (test-fixture defect; no product defect established).
- **Discovered/environment:** first seen 2026-10-26 (`open-bugs-D9JT6P`, recorded as unattributed in `docs/ELECTRON45-2026-10-26.md`). Recurred 2026-10-27 at `4610db0` on Windows 11, Electron 45.0.0, with candidate `rc-0-1-1-2026-10-27`.
- **Reproduction:** `npm run test:open-bugs -- --build-label=<label> --repeat=10`. The `save-recovery` group (`test:save-as`) fails at "BUG-064 locked replacement". It is intermittent: 2 of the last 3 remaining-bug runs failed there. The same suite has passed inside every full `npm test` run recorded, including three on 2026-10-27.
- **Expected/actual:** `holdFixtureFile` should start Windows PowerShell 5.1, open the TEMP fixture file and print READY. Actually no READY arrives within the unchanged 10 s deadline, and the error carried no further evidence. This happens before any product locked-file recovery runs.
- **Evidence:** `test-results/open-bugs-uzLaCW/save-recovery.log` (2026-10-27; 3 PASS / 1 FAIL / 16 NOT RUN). Controls on the same PC the same day: 20/20 ready, 184–219 ms (median 201), from Node; 20/20 ready, 176–231 ms, inside an Electron child spawned exactly as the runner does (`windowsHide`, stdin ignored, stdout/stderr to a file); PowerShell 7 `PSModulePath` not inherited (`rc-0-1-1-2026-10-27-lock-controls.log`, `…-lock-electron-context.log`). So the runner's launch context alone does not reproduce it.
- **Affected files/root cause:** `test/fixtures/file-lock.ts`. Cause unknown: the timeout recorded no PID, process-creation time, output or stderr.
- **Fix so far (diagnostics only):** the timeout now reports elapsed time, the child PID, whether and when Windows created the process, stdout size and the stderr tail. The deadline, handshake and all assertions are unchanged. Patch `tools/patches/BUG-113_lock_readiness_diagnostics.py`; rerun applies 0 hunks. The new message itself is NOT yet exercised; the next recurrence supplies it.
- **Verification:** NOT RUN for a cause. Lock controls after the change: 5/5 ready, about 210 ms. The next remaining-bug run (`open-bugs-V9UD9m`, rc2) passed save-recovery 22/22, so there was no recurrence and the new evidence was not exercised.
- **Fixing commit(s):** diagnostics `1cb2834`; no cause fix.
- **2026-10-27 recurrence with evidence (0.1.2 candidate, `8639f47`, Brave closed):** first remaining-bug run 3/20 at save-recovery (`open-bugs-y5U7zs`): `timed out after 10016 ms (pid 34036, process created after 0 ms, stdout 0 chars, stderr: (none))`. Windows created `powershell.exe` at once, but it printed neither READY nor any error. That rules out slow process creation and a File.Open error (which would reach stderr under `$ErrorActionPreference = "Stop"`). Remaining candidates: PowerShell 5.1 stalling before its first statement, or File.Open blocking. The unchanged rerun passed 20/20 (`open-bugs-an3Knw`). Totals: 3 of the last 6 remaining-bug runs failed here; it never failed inside `npm test`. Next diagnostic step (after the release): emit a marker as the helper's first statement, to split host start from File.Open. Then consider a pre-warmed or longer-lived helper only with evidence.
- **2026-10-27 recurrence (0.1.3 candidate, `e19b89a`, Brave closed):** first remaining-bug run 3/20 at save-recovery (`open-bugs-IrV7nK`), identical signature: `timed out after 10014 ms (pid 27356, process created after 0 ms, stdout 0 chars, stderr: (none))`. The unchanged rerun passed 20/20 (`open-bugs-IPCk7r`). Totals: 4 of the last 8 remaining-bug runs failed here, never inside `npm test`. Lead, not a finding: 3 of the last 4 candidates failed their *first* run after a fresh package build (rc-0-1-1, 0.1.2, 0.1.3; rc2-0-1-1's first run passed). The suspected cause is scanning of freshly written files, which is untested. The first-statement marker is still the next diagnostic step.

- **2026-10-28 recurrence (0.1.5 candidate, `65aa2a3`, Brave closed):** first remaining-bug run 3/20 at save-recovery (`open-bugs-9dQxHA`), identical signature: `timed out after 10008 ms (pid 5192, process created after 0 ms, stdout 0 chars, stderr: (none))`. The unchanged rerun passed 20/20 (`open-bugs-owuB7X`). Totals: 5 of the last 10 remaining-bug runs failed here, never inside `npm test`. The first-run-after-a-fresh-package-build lead holds again (4 of the last 5 candidates). The first-statement marker is still the next diagnostic step.
- **2026-10-28 first-statement marker (diagnostics only):** the helper's first statement now prints `FIXTURE_LOCK_HOST`. The timeout reports `host marker after N ms` or `never`, plus the helper's status, memory and CPU time from `tasklist`, taken before the kill. Deadline, handshake and assertions unchanged. Patch `tools/patches/BUG-113_lock_host_marker.py` (rerun 0 hunks). Reading the next recurrence: `host marker never` means PowerShell 5.1 never ran the script (host start, or the script scan before it runs); `host marker after …` with no READY means `File.Open` blocked. The evidence path was exercised once with a scratch copy that sleeps after the marker: `timed out after 10209 ms (pid 24860, process created after 0 ms, host marker after 188 ms, status Running, memory 70,360 K, CPU time 0:00:00, stdout 19 chars, …)`. `tasklist` reports CPU time in whole seconds only. Experiment: 15 helpers alone and 15 while a package was being copied: all ready, 185–292 ms, host marker 3–4 ms before READY. The copy took 270 ms, so it loaded the disk little and does not test the fresh-build lead. `test:save-as` 2 runs **22/22**. Status stays Investigating.

- **2026-11-04 recurrence, first with the marker (0.1.12 candidate, `558d4b1`, Electron 45.2.2; Brave was not checked at the failure, and was not running at 10:16):** first remaining-bug run 3/20 at save-recovery (`open-bugs-Bk3OuS`): `timed out after 10196 ms (pid 17696, process created after 0 ms, host marker never, status Unknown, memory 55,948 K, CPU time 0:00:00, stdout 0 chars, stderr: (none))`. By the reading above, PowerShell 5.1 never ran the script, so `File.Open` is not the blocker this time. Whether host start or the script scan held it is still unknown, and `status Unknown` is `tasklist`'s report at that moment. When checked about 35 seconds after the failure, the helper was gone and no Electron process remained; the Defender operational log was readable and had no events from 09:55 up to that check, which does not rule out scanning that logs nothing. The first-run-after-a-fresh-package-build lead holds again, more loosely: the package was written 10 minutes earlier with all of `npm test` in between, though the gate's own `npm run build` had rewritten `out/` under a minute before. The unchanged rerun passed 20/20 and save-recovery 22/22 (`open-bugs-ASfE5X`). Status stays Investigating; no fixture change.

## BUG-112 — Launcher "normal window close" check passes when the app exits through its startup-failure path

- **Severity/status:** Low; Verified/Closed (2026-10-27, automated). Product edge plus test assertion gap.
- **Discovered/environment:** 2026-10-27, owner's Windows 11 PC, owner-run full `npm test` at `4144f7a` (app 0.1.1 / Electron 45.0.0), with the owner's installed VOID HORIZON open.
- **Reproduction:** Run `npm run test:launcher`. It is intermittent and timing-dependent; it was seen once.
- **Expected/actual:** Expected the last stage to close a fully started fixture window through the normal quit path (exit 0). Actually the fixture process printed `[VOID HORIZON] startup failed [Error: ERR_FAILED (-2) loading 'void://browser/index.html']`, which is `main.ts`'s catch followed by `app.exit(1)`. The stage still reported **PASS** ("normal window close exits the fixture process and preserves pruned history"). Launcher summary 6 PASS.
- **Evidence:** owner-supplied terminal output of that run (not saved under `test-results`). The line does not appear in any earlier retained full-run log (searched all `test-results` logs on 2026-10-27).
- **Reproduction (deterministic):** start the source app with a fresh `--user-data-dir`, poll every 10 ms for its "VOID HORIZON" window, and post WM_CLOSE at once. Result: **5/5 exit code 1** with the startup-failure line, and no session snapshot written (`test-results/bug112-red-repro.log`).
- **Affected files/root cause (confirmed):** `BaseWindow` exists, with its final title, before `BrowserShell.open()` has loaded the trusted UI. A close in that interval destroys the UI contents, the pending `loadURL` rejects with `ERR_FAILED`, and `BrowserWindows.revealNormal` rethrows. `main()` then exits 1 through its startup-failure path, which pre-empts the normal `window-all-closed` quit. `test/launcher/run.ps1` treated "a window exists" as ready and never checked the exit code. Saved tabs were not at risk: `saveTabs()` is guarded by `initializing`. Files: `src/main/browser-shell.ts`, `test/launcher/run.ps1`, `test/shell/run.ts`.
- **Fix:** `BrowserShell.open()` returns quietly when its own window is destroyed or closing, so the app quits normally with exit 0. `initializing` stays set, so saved tabs are never overwritten. Private cleanup still runs from the `'closed'` listener. Genuine UI load failures with a live window still go through the startup-failure path. The launcher suite now waits for the fresh profile's session snapshot (written only after startup) before its normal close, and requires exit 0. It adds an end-to-end early-close case through the production entry (exit 0, no "startup failed" output, close proven to land before startup finished, up to 3 attempts). The shell suite adds a deterministic regression: open, then close at once, `open()` resolves and the saved session bytes are unchanged. Patch `tools/patches/BUG-112_close_during_startup.py`; rerun applies 0 hunks.
- **Verification:** RED with the product change set aside: shell suite fails at `await earlyOpen` (`ERR_FAILED`), launcher early-close case fails with "exited with code 1" (`bug112-red-shell.log`, `bug112-red-launcher.log`). GREEN: shell **30/30**, launcher **7/7** in 3/3 runs, reproduction **5/5 exit 0** (`bug112-green-*.log`). Typecheck/lint PASS. Full source gate (`$env:VOID_HORIZON_SKIP_CLIPBOARD='1'` then `npm test`) **exit 0, 867/867** (real clipboard NOT RUN; the owner's run earlier the same day passed it 12/12), with no "startup failed" line (`bug112-full-source.log`). Package/E2E NOT RUN for this change.
- **Fixing commit(s):** `16b22f1`.
- **Follow-up (2026-10-27):** the regression raised the shell suite to 30 checks, but `test/open-bugs/plan.ts` still required `Shell summary: 29 PASS` for the blank-popup gate. That would have failed the remaining-bug runner on a missing completion marker; it was caught before that gate ran. Updated to 30 by `tools/patches/BUG-112_open_bug_shell_marker.py` in the ensuing test commit.

## BUG-111 — Share test asserts private notice before the asynchronous renderer update

- **Severity/status:** Low; Verified/Closed (verification defect, 2026-10-26).
- **Discovered/environment:** 2026-10-26, Windows 11, app 0.1.1 / Electron 45.0.0, implementation `8be5c71`.
- **Reproduction:** Run the full source gate. In the private Share stage, call the main-only `privateBrowser.command` then immediately read the trusted renderer's `share-private.hidden` value.
- **Expected/actual:** The test should wait for the published UI state, then require the private disclosure to be visible. Instead it asserts immediately: main state says `privateWindow: true`, while the renderer still reports hidden. Standalone unchanged `npm run test:share` passes 7/7, confirming intermittence.
- **Evidence:** `test-results/electron45-bug110-full-source.log` (exit 1, private Share DOM assertion); `electron45-share-repeat.log` (unchanged focused suite exit 0). Initial migration full run passed Share; no persistent missing-disclosure product behavior established.
- **Affected files/root cause:** `test/share/run.ts`; unlike the surrounding UI checks, this direct main command has no wait for renderer state delivery. Main state and DOM are separate asynchronous observations.
- **Fix:** Wait within the existing bounded helper for the same visible private notice, keeping all private-state, teardown and audio assertions. No production UI or timing change. Patch `tools/patches/BUG-111_share_notice_sync.py`; rerun applies zero hunks.
- **Verification:** Focused diagnostic shows the actual notice visible; three corrected `npm run test:share` runs **7/7 PASS** each, exit 0 (`electron45-share-fixed-{1..3}.log`); typecheck/lint/build PASS. Final full source **853/853**, exit 0; native/package gate **20/20 groups**, packaged **75/75** PASS (`electron45-final-full-source.log`, `open-bugs-cCMsW1/report.json`).
- **Fixing commit(s):** `e068476` (test synchronization); candidate app bytes unchanged from `8be5c71`.

## BUG-110 — Electron 45 certificate refusal lacks the trusted load-error status

- **Severity/status:** Medium; Verified/Closed (2026-10-26, automated).
- **Discovered/environment:** 2026-10-26, Windows 11, Node 24.19.0; app 0.1.1 candidate / Electron 45.0.0, migrated from `1e2cab0`.
- **Reproduction:** Build on Electron 45, run `npm run test:https`. After a good HTTPS navigation, submit the fixture's untrusted-certificate URL.
- **Expected/actual:** Expected trusted chrome to show "Page could not load" while TLS is refused. Chromium refuses the certificate before HTTP transmission, but the status stays "Development preview" and the gate times out.
- **Evidence:** `test-results/electron45-full-source.log` (exit 1 at HTTPS), `electron45-https-probe-cli.log` (second reproduction). Diagnostic copy logs `loadURL` resolving before both native failure events (-202 / ERR_CERT_AUTHORITY_INVALID); no navigation-error callback, message unchanged. No network-change exit marker. TLS refusal is intact; this is the trusted error-status defect.
- **Root cause:** BrowserShell relied on the programmatic navigation promise rejecting. The observed Electron 45 sequence resolves it early during successive navigation, while native main-frame failure events still fire.
- **Affected files:** `src/main/tabs.ts`, `test/https/run.ts`.
- **Fix:** `TabManager` forwards native main-frame `did-fail-load` errors to the existing trusted per-tab status, excluding canceled (-3), subframe and forgotten-tab events. No TLS, permission or certificate exception changes. Patch `tools/patches/BUG-110_native_navigation_error.py`; rerun changes nothing.
- **Verification:** Two RED reproductions above. Typecheck/lint/build PASS; focused `npm run test:https` **15/15 PASS**, exit 0 (`electron45-bug110-https.log`): rejected certificates never reach the servers, visible trusted error for wrong leaf/hostname, new subframe negative control leaves healthy top-page status alone. Final full source **853/853**, exit 0; rebuilt `electron45-final-2026-10-26` package **75/75** and native/package gate **20/20 groups** PASS. All 77 app modules and 13 assets byte-match current source/build. Earlier `electron45-2026-10-26` packages predate the fix and must not ship.
- **Fixing commit(s):** `8be5c71`.

## BUG-109 — Scheduled-update media check fails when the looping tone wraps

- **Severity/status:** Low; Verified/Closed (2026-10-25, automated PASS).
- **Discovered/environment:** 2026-10-25, Windows 11 10.0.26300, Node 24.19.0, Electron 44.9.3; source `35963c2`; full `npm test` with the real clipboard suite enabled.
- **Reproduction:** Build, then repeat `npm run test:scheduled`.
- **Expected/actual:** Expected the "native checkbox" stage to pass while fixture audio keeps playing. Actually 2 of 4 runs failed `currentTime > time` (`test/scheduled/run.ts:73`) with the page marker unchanged, so there was no reload.
- **Evidence:** `test-results/bug107-full-source.log` (first failure; every earlier suite passed, including units 282/282), `bug107-scheduled-repeat-{1,2,3}.log` (fail, pass, pass). Earlier scheduled failures on Oct 11/12 were different request-count assertions.
- **Root cause:** Test defect, not a playback defect. `tone.wav` is 2 s and `loop`; the scheduled update between the two samples can take long enough to wrap the position. `test/packaged/private-storage.ts` already avoids this by counting `timeupdate`. Similar `currentTime >` comparisons in other suites only span short operations and have not failed.
- **Fix:** Count `timeupdate` events from the first sample, then require at least one more, the element unpaused and the tab audible. The page-marker check (no reload) is unchanged. Patch: `tools/patches/BUG-109_scheduled_media_loop_wrap.py`.
- **Verification:** `npm run test:scheduled` 6/6 runs **7/7 PASS** (`bug109-scheduled-{1..6}.log`); patch rerun idempotent. Full `npm test` (real clipboard included) **exit 0**: 282 units + 87 spike + 495 native checks = **864 PASS**, 0 FAIL; scheduled 7/7, installer 19/19, clipboard 12/12 with backup restored and verified (`bug109-full-source.log`).
- **Fixing commit(s):** `e5c1edb`.

## BUG-108 — Owner's launched VOID HORIZON has no bookmark completion

- **Severity/status:** Low; Verified/Closed (2026-10-27, owner manual PASS in the installed copy).
- **Discovered/environment:** 2026-10-25, owner's Windows 11 PC; installed 0.1.0 under `%LOCALAPPDATA%\Programs\VOID HORIZON`; preview `release\autocomplete-2026-10-25` built from `a58c0dd`.
- **Reproduction:** Open VOID HORIZON from the taskbar, Desktop or Start menu, with `https://www.youtube.com/` bookmarked. Press Ctrl+L, type `you`.
- **Expected/actual:** Owner expected `youtube.com` with `tube.com` selected. Actually `you` stays as typed (owner screenshots 8:29:59 and 8:35:32).
- **Evidence (read-only):** Both times the running window was the installed copy. `update-started.json` in the install root was written at 8:29:35 (pid 13584) and 8:34:44 (pid 3716), version 0.1.0, which only an installed launch writes. Pid 3716 runs `...\Programs\VOID HORIZON\current\VOID HORIZON.exe`, parent `explorer.exe`. All three shortcuts target that installed EXE. Installed `app.asar` has no `horizon:complete-address`; the preview's has it. The owner's YouTube bookmark (`https://www.youtube.com/`) is visible in the Bookmarks panel and matches `you` in the unit tests. No profile was read by the agent.
- **Root cause:** The feature exists only in an uninstalled local preview. Updates reach installed copies only through a signed version above 0.1.0. At discovery, delivery waited on the Electron 45 point release and other gates; the later migration/acceptance decisions below supersede that wait.
- **Fix:** None yet. Interim: close every VOID HORIZON window, then launch the preview by its full path (`docs/VERIFY-AUTOCOMPLETE-2026-10-25.md`). Permanent: ship completion in the next signed release.
- **2026-10-25 owner decision:** Keep the agreed Electron 45 first-point-release wait. Live `npm view electron@45 version --json` still returns only 45.0.0. No version bump, publication or install this session; this delivery gap stays Open until the newer signed release is installed.
- **2026-10-26 recheck:** Installed EXE/ASAR still identifies 0.1.0 without the completion preload channel; the preview has it. Install metadata still enables checks on the home share. Registry still lists only 45.0.0. No owner profile opened, runtime change, new release or installation; delivery acceptance remains pending.
- **Later 2026-10-26 migration:** Owner authorized stable 45.0.0, superseding the point-release wait. Local app 0.1.1 candidate `electron45-final-2026-10-26` carries completion; native source completion 9/9 and package 75/75 PASS, including actual ASAR lookup/inline submission. No signed publication or owner installation; BUG-108 stays Open until installed acceptance.
- **Verification/next acceptance:** **Owner manual PASS on the preview, 2026-10-25 9:33:** launched by full path from Windows PowerShell, typing `y` in a new tab showed `youtube.com` with `outube.com` selected (owner screenshot), on the owner's real profile.
- **2026-10-27 installed delivery — owner manual PASS:** the owner signed and published candidate `rc2-0-1-1-2026-10-27`; the installed 0.1.0 updated itself. Read-only install checks (no profile opened): `current` → `app-0.1.1`; installed `VOID HORIZON.exe` and `app.asar` SHA-256 equal the gated candidate (`15f61b29…a981`, `17472d90…1de0`). Helper log and `update-result.json`: `updated 0.1.1 (previous 0.1.0)` at 12:46:22 local, and the new version reported its start. Owner screenshot at 12:46:43, in that installed window: typing `c` in the address bar showed `claude.com` with `laude.com` selected, Horizon Shield Strict, lists 2026-10-27. Owner screenshot at 12:47:44: About shows **Version 0.1.1 · Electron 45.0.0**, "Updated to 0.1.1 on 10/27/2026, 12:46:22 PM. 0.1.0 is kept for Use previous version", and automatic checks on. Closes the delivery gap. "Use previous version" rollback on the device is not part of this bug and was not yet run.
- **Fixing commit(s):** completion `a58c0dd` and later; delivered in candidate `rc2-0-1-1-2026-10-27` (app code `16b22f1`).

## BUG-107 — Installer hash check cannot resolve Get-FileHash in the tested child process

- **Severity/status:** Medium; Verified/Closed (2026-10-25, automated PASS).
- **Discovered/environment:** 2026-10-25, Windows 11 10.0.26300 x64, Node 24.19.0 / npm 11.17.0; source at `a58c0dd`. Parent shell PowerShell 7.7.0-preview.5; fixture child is `powershell.exe -NoProfile -NonInteractive`. Installer source is unchanged from incoming `c9cb00a`.
- **Reproduction:** Build, then run `npm run test:install`. Also reproduced at the final stage of `npm test` with `VOID_HORIZON_SKIP_CLIPBOARD=1`.
- **Expected/actual:** Expected the authenticated fixture release to install into its disposable folder after checking every copied hash. Actually the first five authentication/negative controls pass, then the first positive install fails in `Get-Sha256` at `install.ps1:39`: `Get-FileHash` is not recognized. The test assertion for the first successful install exits 1. No owner install/profile/share was accessed.
- **Evidence:** `test-results/autocomplete-full-source.log` and `autocomplete-install-repeat.log` retain independent failures; original fixtures `vh-install-n30k0y` and `vh-install-xRo6iV` are under TEMP. A separate fresh Windows PowerShell command resolves `Get-FileHash` as a function from the standard `Microsoft.PowerShell.Utility` manifest, both before and after `ConvertFrom-Json`; this does not reproduce the failing install context.
- **Affected files/root cause:** `scripts/install-from-share.ps1` (`Get-Sha256`), `test/install/run.ts` (first positive installation). Command availability in the failing child context remains unexplained; do not label this solely an environment failure or an autocomplete regression. The installer currently relies on auto-resolving the Utility module's function for copy/reuse hash checks.
- **Root cause (Claude Code, 2026-10-25):** Node inherits PowerShell 7's `PSModulePath`, whose first entries include PowerShell 7's own `Microsoft.PowerShell.Utility` (CompatiblePSEditions Core, advertising `Get-FileHash`). A `powershell.exe` 5.1 child started by Node selects that manifest, cannot load it ("found in the module ... but the module could not be loaded"), and does not fall back to the native module. PowerShell 7 strips its own paths only when it starts `powershell.exe` directly, which is why interactive windows and the earlier fresh-process probe found the command. Scratchpad probe: Node child with the inherited path → MISSING; same child with only `%SystemRoot%\System32\WindowsPowerShell\v1.0\Modules` → FOUND. Codex's October 23 audit had worked around the same effect with a command-local `PSModulePath`.
- **Fix:** `Get-Sha256` in `scripts/install-from-share.ps1` streams the file through `[Security.Cryptography.SHA256]` with disposal; no module needed. Hash enforcement is unchanged (tampered and oversized share files are still refused). `test/install/run.ts` starts every Windows PowerShell child with a Core-only Utility manifest that advertises `Get-FileHash` first on `PSModulePath`, asserts it really hides the command, then requires the install. Patch: `tools/patches/BUG-107_installer_hash_without_module.py` (`--test-only` adds the regression alone).
- **Verification:** RED `--test-only` + build + `npm run test:install`: 5 PASS then the original `Get-FileHash` load failure (`test-results/bug107-red-install.log`). GREEN **19/19** (`bug107-green-install.log`). `npm run typecheck`, `npm run lint`, build, `npm run test:unit` **282/282**, patch rerun idempotent, `git diff --check` PASS. NOT RUN: full `npm test` and `test:e2e-update` (they open app windows). Existing bootstraps/kits keep the old installer and still work when launched by their `.cmd` or from an interactive shell; new bootstraps pick up the fix.
- **Fixing commit(s):** `0fd2db6`.

## BUG-106 — Generated evidence helpers break the release lint gate

- **Severity/status:** Low; Verified/Closed (2026-10-25, automated PASS).
- **Discovered/environment:** 2026-10-25, Windows 11, `main` incoming `c9cb00a`, Node 24.19.0 / npm 11.17.0. Previously noted in the October 24 handoff without a tracker ID.
- **Reproduction:** Run `npm run lint` with the retained generated helpers in `test-results/`.
- **Expected/actual:** Expected lint to check maintained source and scripts. Actually four `no-undef` errors from `test-results/check-published-release.mjs` and `check-rekey-artifacts.mjs` fail the gate, despite that folder being ignored output.
- **Evidence/root cause:** Baseline command exits 1; ESLint's ignores omitted `test-results/**`, while Git and the verification workflow treat it as generated output. `npx eslint . --ignore-pattern "test-results/**"` passes for maintained code.
- **Affected files/fix:** `eslint.config.mjs` now excludes generated `test-results/**`; helpers remain untouched. Idempotent script `tools/patches/BUG-106_ignore_generated_evidence.py`.
- **Verification:** Plain `npm run lint` exits 0 after reproducing baseline exit 1; patch rerun reports 0 changes; `git diff --check` and scope review PASS. No app behavior change or added test required for this output-scope correction.
- **Fixing commit(s):** `a58c0dd`; this hash is recorded in the following documentation/handoff commit.

## BUG-105 — A device that cannot reach the update share cannot install

- **Severity/status:** Medium; Verified/Closed (2026-10-25, owner manual PASS on the second PC after automated PASS 2026-10-24).
- **2026-10-26 owner follow-up:** After the Windows network credential flow, owner photos show Explorer opening the home share and the installed 0.1.0 / Electron 44.9.3 About panel reporting up to date (share offers 0.1.0), automatic checks On, last checked 4:10:35 PM. This completes share/current-version check acceptance. No new app fix or network-setting change by the agent; real higher-version update/restart/rollback remains NOT RUN.
- **Discovered/environment:** 2026-10-24, owner's second Windows PC, repository copy at `E:\Void Horizon`, bootstrap `rekey-2026-10-24` (`b6f9c1a7…fb16`), `main` at `9eae0c7`.
- **Reproduction:** On a PC that cannot open `\\DESKTOP-HOME\VoidHorizonUpdates`, run the documented `start-install.ps1 … -Share "\\DESKTOP-HOME\VoidHorizonUpdates"` command.
- **Expected/actual:** Expected a way to install without live access to the share, or at least a clear next step. Actually the bootstrap authenticated and extracted, then `install.ps1` stopped with `Resolve-Path : Cannot find path '\\DESKTOP-HOME\VoidHorizonUpdates' because it does not exist.` Nothing was installed.
- **Evidence/root cause:** Owner's transcript. `install.ps1` used `-Share` both as the place to copy the release from and as the share recorded for later checks, and it had no reachability check. Why that PC cannot reach the share (SMB credentials, guest-access policy, network profile or firewall) was not diagnosed from the build PC.
- **Affected files/fix:** `scripts/install-from-share.ps1` refuses an unreachable share with directions to an install kit and takes `-UpdateShare` (recorded in `install.json`, default `-Share`, absolute drive or UNC path, need not be reachable now). `scripts/start-install.ps1` defaults `-Destination` to a fresh `%LOCALAPPDATA%\VoidHorizonBootstrap-<id>` and passes `-UpdateShare` through. New `scripts/release-kit.mjs` (`npm run release:kit`) builds a kit from the published share: launcher `.cmd`, trusted starter, new bootstrap ZIP and a signature-checked, re-hashed copy of the release. Patch: `tools/patches/BUG-105_offline_install_kit.py`. The app package and published 0.1.0 are unchanged (only `update-helper.ps1` ships in the app).
- **Verification:** RED: `--test-only` regressions fail on the raw `Resolve-Path` error. GREEN: `npm run test:install` **18/18** (3 new: unreachable share refused before any change; kit builder refuses a stranger-signed release and never overwrites a kit; kit starter's default destination plus `install.ps1 -Share <kit>\updates -UpdateShare \\HOME-PC\…` installs every hashed file and records the UNC share; a relative `-UpdateShare` is refused). Units **277/277**, typecheck/build PASS, lint PASS on tracked source (`npx eslint . --ignore-pattern "test-results/**"`; plain `npm run lint` also scans four untracked Codex evidence helpers in `test-results/` and fails on their globals). Real kit built from `C:\VoidHorizonUpdates` and checked read-only: starter authentication, Ed25519 verification, 78/78 hashes, installer/starter bytes equal source. **Owner manual PASS (2026-10-25, screenshots):** on the second PC the owner double-clicked `Install VOID HORIZON.cmd` from `E:\Void Horizon\release\rekey-2026-10-24\VOID HORIZON Install Kit`. The transcript shows the bootstrap authenticated and extracted, 0.1.0 (Electron 44.9.3) read from the kit's `updates`, "Later updates are checked at: \\DESKTOP-HOME\VoidHorizonUpdates", fingerprint `a317a262…2038`. The owner answered Yes to install, automatic checks and replacing an existing Desktop shortcut to a source-tree `electron.exe` (the installer moves that to `shortcut-backups`). Desktop and Start-menu shortcuts were created, `app-0.1.0` installed, checks on. A second screenshot shows the installed browser loading YouTube with Horizon Shield Strict. Not shown: About/Check now on that PC, so whether it can reach the share is still unknown.
- **Fixing commits:** `3cfc31c` (BUG-105).

## BUG-104 — Current setup/checklist directs owners to superseded release packages

- **Severity/status:** Medium; Verified/Closed (2026-10-24, operational documentation review and package revalidation).
- **Discovered/environment:** 2026-10-24 at `3f31afa`, release-readiness review, Windows 11 x64.
- **Reproduction:** Follow `docs/UPDATES.md` U5 step 4: it publishes `release-0-1-0`, which predates BUG-098/101/102. Read the top of `docs/RC-CHECKLIST.md`: it calls the October 21 package current and says installer/updates remain future work. README's launch command also selects the package before BUG-101/102.
- **Expected/actual:** Current release actions must select the latest verified fixes and keep historical acceptance scoped. Instead current instructions conflict with the newer HANDOFF/RELEASE records and can select a superseded installer/helper.
- **Evidence/root cause:** Direct comparison of the named instructions with `docs/RELEASE.md` current candidate and the BUG-098/101/102 fixing records; newer dated entries did not replace operational instructions. No live share was published or modified to reproduce this.
- **Affected files/fix:** `README.md`, `docs/UPDATES.md`, `docs/RC-CHECKLIST.md`, `docs/RELEASE.md`; synchronize the current candidate, version-collision refusal, authenticated bootstrap, and personal-use exit gates while retaining historical reports. Publishing uses the local build-PC backing folder; devices use the read-only UNC share.
- **Verification:** Reviewed current publish and launch commands against `scripts/release-publish.mjs`, current package metadata/hashes and bootstrap record. Existing production/fixture package gate **74/74 PASS**, source **834/834 PASS** (clipboard NOT RUN), `git diff --check` PASS. Read-only Windows checks establish the registered share, empty backing folder and Everyone Read permission. Publishing, remote access and device acceptance remain NOT RUN; documentation closure does not close U5.
- **Fixing commits:** `06508c2` (BUG-104).

## BUG-103 — Electron download toolchain locks vulnerable Undici 7.30.0

- **Severity/status:** High upstream advisory; Verified/Closed (2026-10-24, clean installation, live audit and source/package gates). Development/download toolchain dependency, not a demonstrated website renderer exploit.
- **Discovered/environment:** 2026-10-24, release-readiness review at `3f31afa`, Windows 11 x64, Node 24.19.0 / npm 11.17.0, Electron 44.9.3.
- **Reproduction:** Run `npm audit --json` and `npm explain undici` with the checked-in lockfile. The audit reports one high affected dependency, with three advisories; `@electron/get@5.1.0` optionally resolves Undici 7.30.0 through Electron/Packager.
- **Expected/actual:** The reproducible development install should use the compatible patched dependency. It currently pins 7.30.0, affected by GHSA-4qv8-2p9j-2685, GHSA-f72v-6w45-q472 and GHSA-xjj6-f33q-929c. The latter permits a malicious response to crash a Node fetch process. No exploit was sent to an upstream service.
- **Evidence/root cause:** Live npm audit and lockfile at `3f31afa`; the parent range `^7.24.4` already permits patched 7.30.1. [Upstream advisory](https://github.com/nodejs/undici/security/advisories/GHSA-xjj6-f33q-929c), [security release](https://github.com/nodejs/undici/releases/tag/v7.30.1).
- **Affected files/fix:** `package-lock.json`; targeted compatible resolution update, retaining all direct pins and the agreed Electron point-release wait.
- **Verification:** `npm update undici --package-lock-only --ignore-scripts` changed only that resolution/version/integrity. Clean `npm ci` PASS on retry (189 packages); first attempt refused unlinking `d3dcompiler_47.dll` with EPERM, no browser process found, no permissions changed or process killed. `npm ls undici` resolves 7.30.1; online audit **0 advisories**. Typecheck/lint/build PASS, full source **834/834** (277 unit + 557 native, real clipboard NOT RUN), existing Windows package **74/74** with source/archive freshness. Logs: `test-results/release-1024-{ci,ci-retry,baseline-unit,full,packaged}.log`, audit `release-1024-audit-final.json`. Undici is absent from the package dependency inventory; this does not patch embedded Node/Electron HTTP implementations. No new regression test duplicates upstream's security suite for this lockfile-only change.
- **Fixing commits:** `06508c2` (BUG-103).

## BUG-102 — Bootstrap starter resolves a relative -Destination against the process folder

- **Severity/status:** Low; Verified/Closed (2026-10-23, regression RED/GREEN, full source and fresh package gates).
- **Discovered/environment:** 2026-10-23, Claude Code review of Codex's BUG-098 work, `main` at `19464f7`, Windows 11 x64 / Windows PowerShell 5.1.
- **Reproduction:** In a PowerShell session whose process directory differs from its location (any `cd`/`Set-Location` after start), run `& .\start-install.ps1 -Archive <zip> -Sha256 <digest> -Destination 'relative bootstrap' -ExtractOnly`.
- **Expected/actual:** Extract under the current PowerShell location. Actually `[IO.Path]::GetFullPath` uses .NET's process directory, which Set-Location never changes, so the authenticated bootstrap lands in an unexpected folder. The documented `powershell -File` command with an absolute destination is unaffected; nothing unauthenticated is extracted either way.
- **Evidence:** `test-results/bug101-102-install-red.log`: `Authenticated bootstrap extracted to ...\process-cwd\relative bootstrap` instead of `...\ps-location\relative bootstrap`. Scratch probe: `GetFullPath('.\x')` → `C:\Void Horizon\x` while the PowerShell location was a TEMP folder.
- **Affected files/root cause:** `scripts/start-install.ps1` line resolving `$Destination`.
- **Fix:** Resolve through `$ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath` (PowerShell location), then normalise with GetFullPath. Existing-path, UNC and same-volume refusals unchanged. Patch `tools/patches/BUG-101_102_child_argument_paths.py`.
- **Verification:** New install check (process directory ≠ PowerShell location; asserts extraction under the location and nothing in the process folder): RED above, GREEN `test-results/bug101-102-install-green.log` (install **15/15**). Full source **834/834** `bug101-full.log`; the new `bug101-2026-10-23` bootstrap was authenticated/extracted by the fixed starter (`bug101-bootstrap-auth.log`).
- **Fixing commit(s):** `98e41f7`.

## BUG-101 — Child-process paths ending in a backslash break first install and the restart helper

- **Severity/status:** Medium; Verified/Closed (2026-10-23, regression RED/GREEN, full source, fresh package and real-package E2E; a real mapped drive/drive-root install NOT RUN).
- **Discovered/environment:** 2026-10-23, Claude Code review of Codex's BUG-098 work, `main` at `19464f7`, Windows 11 x64 / Windows PowerShell 5.1 / Electron 44.9.3.
- **Reproduction:** (1) Install with a share path ending in `\`: a mapped drive root (`-Share Z:\`, always has one) or `-Share "\\PC\VoidHorizonUpdates\"`. (2) Install at a drive root (`-InstallRoot D:\`), then Restart to update: launchHelper passes `-InstallRoot D:\`. (3) A browser launched with `--user-data-dir=...\` restarts through the helper.
- **Expected/actual:** Each path reaches the child process intact. Actually every call site wraps values as `"value"`; Windows argument parsing (CommandLineToArgvW, the CLR, Chromium) reads `\"` as an escaped quote, so the closing quote disappears and the value merges with the following arguments. (1) The verifier refuses with `First-install verification refused: Expected absolute share and snapshot paths.`: first install from a mapped drive root is impossible, with a misleading message. Fails closed. (2) The helper binds `InstallRoot = 'C:" -Version 0.1.1 -UserDataDir ...'`, so Restart to update quits and never starts the new version (BUG-095's symptom). (3) The relaunched browser receives `--user-data-dir=...spaces"`.
- **Evidence:** `test-results/bug101-install-red.log` (verifier refusal); `test-results/bug101-helper-red.log` (real launchHelper bound values above). Scratch probe: node received `["C:\" C:\\snapshot.json "]` as one argument for a `C:\` share.
- **Affected files/root cause:** `scripts/install-from-share.ps1` (`$verifyArgs`), `src/main/update/app-updater.ts` (`launchHelper`), `scripts/update-helper.ps1` (`Start-Version --user-data-dir`). The tests used only TEMP paths without a trailing backslash. Unchanged dev-only `scripts/create-desktop-launcher.ps1` quotes the project folder the same way; it cannot end in `\` unless the repository is a drive root.
- **Fix:** Double trailing backslashes before the closing quote at all three call sites (no value contains a quote). Trust checks, verification order and helper behaviour unchanged. Patch `tools/patches/BUG-101_102_child_argument_paths.py`.
- **Verification:** New install check (share path with a trailing backslash installs and links current); new helper checks (real launchHelper with the drive root of TEMP and a profile ending in `\` binds both exactly; the real helper passes that profile to the stub as one argument). RED above; GREEN install **15/15** `bug101-102-install-green.log`, helper **9/9** `bug101-helper-green.log`; typecheck/lint/build PASS, units 277/277, native app-update **7/7** `bug101-app-update.log`, real-package E2E **6/6** `bug101-e2e.log`. A real mapped drive or drive-root install was not created (would change owner drive mappings/drive roots); the regressions use the same parsing with TEMP paths. Full source **834/834** (277 unit + 557 native, clipboard NOT RUN) `bug101-full.log`; fresh package `bug101-2026-10-23` **74/74** (75 modules + 13 assets, helper byte-match) `bug101-packaged.log`; package E2E **6/6** `bug101-package-e2e.log`; bootstrap installer byte-matches the fixed source.
- **Fixing commit(s):** `98e41f7`.

## BUG-100 — Simulated editing clipboard leaves Paste availability dependent on the real environment

- **Severity/status:** Low (verification harness); Verified/Closed (2026-10-23, source 12/12 and ASAR fixture plus final full gate). No production editing-policy change.
- **Discovered/environment:** 2026-10-23 during final BUG-098/099 full-source gates; Windows 11 x64 / Electron 44.9.3, `3b9b9e0`.
- **Reproduction:** Run `npm run test:text-editing` while native context flags say canPaste=false. The fixture Copy action writes only its in-memory clipboard, then expects Paste enabled even though it left Chromium's separate native availability flag unchanged. Reproduced in the full run and a standalone rerun.
- **Expected/actual:** A simulated clipboard must provide both its contents and format availability, independent of the owner's actual clipboard. Instead the first Paste assertion fails (`false !== true`) while the simulated clipboard holds the just-copied Unicode text. Native clipboard data was never inspected or changed to diagnose this.
- **Evidence:** `test-results/bug98-99-full.log`, `bug100-editing-repro.log` show the same disabled Paste assertion. Green diagnostic logs show native isEditable=true/canPaste=false while simulated availability is true; the explicit unavailable-format control stays disabled.
- **Affected files/root cause:** `test/text-editing/checks.ts` replaced execution/contents/menu presentation but omitted clipboard availability from its test seam. Production `text-edit-policy.ts` correctly obeys native flags and is unchanged.
- **Fix:** Test-only context-event prelistener controls only canPaste as native isEditable AND the simulated format-availability flag. All other native flags, focused frame/ownership/lifetime checks, read-only restrictions and OS clipboard failsafes remain. New unavailable-format negative control; the existing empty-format/Unicode/rich/plain/read-only cases retain their assertions. Source and ASAR share the same fixture; expected native count increments for the real new check.
- **Verification:** `npm run test:text-editing` **12/12 PASS**, `test-results/bug100-editing-green.log`; typecheck/lint/build PASS, complete `npm test` **830/830**, fresh Windows package **74/74**, including the same ASAR editing fixture. This verifies routing with simulated contents/availability, not real OS clipboard format support. Final logs `bug98-100-final-full.log`, `bug98-100-final-packaged.log`.
- **Fixing commits:** `9e25c0d`.

## BUG-099 — Large files on a slow share can hit the idle timeout while still transferring

- **Severity/status:** Medium; Verified/Closed (2026-10-23, controlled watchdog plus native/source/package/E2E evidence; real slow-SMB timing remains NOT RUN).
- **Discovered/environment:** 2026-10-23, Codex review of updater source on Windows 11 x64, Electron 44.9.3; source through `839ddf9`.
- **Reproduction:** `test/unit/update-transfer-activity.test.ts` uses the real AppUpdater watchdog and signed TEMP releases, actual filesystem copies plus throttled Readable chunks, and the production progress throttle. An internal test seam shortens only that fixture's idle deadline to 800 ms; chunks arrive every 100 ms and work lasts longer than the deadline. Production remains 60 seconds. The in-process worker adapter is explicit; this is not a real slow-SMB/device measurement.
- **Expected/actual:** The idle deadline should expire only during inactivity. Before the fix, three active cases (share copy, local reuse hash/copy, existing-version verification) fail as timed out; the stalled case correctly fails closed. `test-results/bug099-red.log`: 1 PASS, 3 FAIL. A real slow-SMB run remains NOT RUN.
- **Evidence/affected files:** `src/main/update/app-updater.ts` DOWNLOAD_IDLE_MS/run, `src/main/update/share-worker.ts` progress forwarding, `src/main/update/share-ops.ts` per-file progress after copyHashed/matches. The bounded-copy fix does not change this pre-existing scheduling behavior.
- **Root cause/fix:** Per-file progress granularity. Hash and copy chunks now report real activity; the shared worker progress reporter throttles with a monotonic clock (250 ms plus a single completion event). No synthetic keepalive timer. Local verification also enforces the signed size during hashing. The production inactivity deadline is unchanged, and no untrusted IPC sets it.
- **Verification:** Controlled deadline tests **4/4 PASS**, including genuinely stalled-after-first-byte timeout/worker teardown; existing signed-size/hash/mutation controls **5/5 PASS**, total **9/9** in `test-results/bug099-green.log`. Typecheck/lint/build PASS; complete source **830/830**, native app updater 7/7 with advancing audio, fresh package **74/74**, actual packaged update/rollback **6/6**. No claim of a measured 60-second SMB transfer. The in-process fixture drives cleanup; a real killed worker can leave staging for the existing next-attempt cleanup. Final logs in `docs/VERIFY-BUG098-099.md`.
- **Fixing commits:** `3b9b9e0`.

## BUG-098 — First-install fingerprint comparison does not authenticate the release

- **Severity/status:** High; Verified/Closed (2026-10-23, authenticated bootstrap/installer and real-package E2E evidence; owner SMB/device acceptance remains NOT RUN). Installed-app signature verification remains enforced.
- **Discovered/environment:** 2026-10-23, Codex review of Claude's U1–U5 work, `main` at `2c8504c`, Windows 11 x64 / Windows PowerShell 5.1 / Node 24.19.0.
- **Reproduction:** Publish a fake package with a disposable key to a TEMP share. Replace its executable bytes, change that entry's manifest size/hash, retain `keyFingerprint` and the original (now invalid) signature. Run the unchanged repository installer against that share with TEMP install/shortcut destinations. Never execute the fake binary.
- **Expected/actual:** Comparing the real key fingerprint should bind the installed bytes to that key. Actually installation succeeds with the original fingerprint even though `verifySignedManifest` rejects the manifest. The script reads no signature and derives no fingerprint from a verified key.
- **Evidence:** `test-results/codex-install-trust-probe.log`: `REPRODUCED: unchanged printed key fingerprint and invalid signature still install replaced executable bytes.` The trusted repository script was used, so this is independent of replacing `install.ps1` itself. Earlier probe attempts failed because inherited PowerShell 7 modules hid Windows PowerShell's Get-FileHash; selecting its native module path resolves that environment issue.
- **Affected files/root cause:** `scripts/install-from-share.ps1` trusts hashes and a fingerprint from unsigned `latest.json`; `docs/UPDATES.md` describes fingerprint comparison as first-install authentication. The share-root installer is also a trust bootstrap that needs independent authentication.
- **Fix:** `release-bootstrap.mjs` builds a ZIP with the package's pinned key, existing reviewed manifest verifier and official-hash-pinned portable Node plus complete license. Independently trusted `start-install.ps1` copies the ZIP as bounded data and verifies the separately obtained SHA-256 before extraction/execution. Installer verifies Ed25519 before parsing/copying and uses a verified local snapshot, with a 45-second deadline. Legacy share installer is replaced by a refusal. The starter itself must be obtained through an independent trusted route; no self-authentication claim. See `docs/INSTALL-BOOTSTRAP.md`.
- **Verification:** Installer fixtures **13/13 PASS** including the original substituted-exe/edited-manifest attack (refuses before creating the install root), changed ZIP, stranger/missing signature, real repair controls, ambient-loader refusal and explicit key replacement. Typecheck/lint/build PASS, complete source **830/830**, fresh Windows package **74/74**, real-package E2E **6/6** starting through the authenticated bootstrap, then update and rollback. The real owner-public-key ZIP is also authenticated/extracted for inspection only. No owner private key or installation used; fake substituted executable never run. Logs `bug098-install-final.log`, `bug98-100-final-full.log`, `bug98-100-final-e2e.log`, `bug098-final-bootstrap-auth.log` under test-results.
- **Fixing commits:** `6cc34e7`; earlier disclosure-only correction `839ddf9`.

## BUG-097 — Oversized share files are rejected only after an unbounded copy

- **Severity/status:** High; Verified/Closed (2026-10-23, automated source/native/package evidence; owner device acceptance remains separate).
- **Discovered/environment:** 2026-10-23, Codex review of `2c8504c`, Windows 11 x64 / Electron 44.9.3 / Node 24.19.0.
- **Reproduction:** Keep a valid signed manifest naming a three-byte `resources/new.txt`, replace only the share file with 2 MiB, and call `downloadRelease`. The new regression measures actual source stream bytes, without allocating large files.
- **Expected/actual:** Refuse excess bytes before writing beyond the signed size. Actually all 2,097,152 bytes are read/copied before the size/hash comparison fails; a much larger or continuously growing file can consume disk despite a tiny signed size/free-space estimate. The installer likewise uses Copy-Item before checking size.
- **Evidence:** `test-results/bug097-red.log`: `read 2097152 bytes for a signed 3-byte file` (3 PASS, 1 FAIL). No owner data used.
- **Affected files/root cause:** `src/main/update/share-ops.ts` copyHashed checks only after EOF; reused files are also copied after a separate hash without checking the written bytes. `scripts/install-from-share.ps1` checks only after Copy-Item and lacks the manifest's 4 GiB aggregate limit.
- **Fix:** `tools/patches/BUG-097_bound_release_copies.py` bounds every written chunk by the signed size and verifies the resulting size/hash, including reused files. The installer uses a bounded FileStream copy, early size refusal and a 4 GiB aggregate manifest limit. Staging cleanup and current-version preservation remain enforced.
- **Verification:** Typecheck/lint/build PASS; `node --test out/test/unit/update-share-ops.test.js` **5/5 PASS**, including the previously red oversized stream and a same-length local mutation after the reuse hash. `npm run test:install` **9/9 PASS**, including oversized file and aggregate-limit refusal before installation. Final `npm test` **821/821 PASS**, clipboard NOT RUN; fresh Windows package **73/73**. Logs: `test-results/bug097-green.log`, `test-results/codex-install-green.log`, `test-results/codex-updater-audit-final.log`, `test-results/codex-updater-audit-packaged.log`. Native refusal text assertion corrected in `306a720` before the final full PASS.
- **Fixing commit(s):** `839ddf9`.

## BUG-096 — Restart helper bypasses rollback when Windows cannot launch the new executable

- **Severity/status:** High; Verified/Closed (2026-10-23, automated native/source/package evidence; owner device acceptance remains separate).
- **Discovered/environment:** 2026-10-23, Codex review of `2c8504c`, Windows 11 x64 / Windows PowerShell 5.1.
- **Reproduction:** In the TEMP helper fixture, replace the new version's stand-in executable with invalid executable bytes, then run the real helper after its parent exits.
- **Expected/actual:** Restore `current` and relaunch the working version. Actually Start-Process throws after Set-Current; the unhandled terminating exception bypasses the startup timeout and rollback section. Existing tests cover an executable that starts then exits, which is a different failure.
- **Evidence:** `test-results/bug096-red.log`: invalid application error, actual `app-0.1.4`, expected `app-0.1.1`. New `test/app-update/helper.ts` regression fails before the fix and passes with recovery.
- **Affected files/root cause:** `scripts/update-helper.ps1` has no exception handler around junction swap or Start-Version. Failure UI in `src/main/update/app-updater.ts` also assumes every failed helper left nothing changed.
- **Fix:** `tools/patches/BUG-096_recover_launch_exceptions.py` handles switch/launch exceptions through the rollback path, restores current and relaunches the previous version; a second recovery failure produces an honest failed result. Failure UI no longer appends an unconditional Nothing was changed.
- **Verification:** Final `npm test` **821/821 PASS**, including native helper **7/7** and invalid-executable recovery; clipboard NOT RUN. Typecheck/lint/build PASS; fresh Windows package **73/73** and helper byte-match PASS. Logs: `test-results/codex-updater-audit-final.log`, `test-results/codex-updater-audit-packaged.log`. Earlier failed attempts and their scope are retained in the audit document.
- **Fixing commit(s):** `839ddf9`.

## BUG-095 — Restart to update quits but the restart helper never runs

- **Severity/status:** High for the unreleased updater (Restart would quit the browser and
  never start the new version); Verified/Closed (2026-10-23). Never shipped: found by the
  new end-to-end gate before any owner install.
- **Discovered:** 2026-10-23, Claude Code, `npm run test:e2e-update` (Electron 44.9.3,
  Windows 11 x64), on `main` after `0a3f842`.
- **Reproduction:** start `update-helper.ps1` the way U3's `defaultSpawnHelper` did:
  `child_process.spawn(powershell.exe, [..., '-File', helper, ...], { detached: true })`.
- **Expected/actual:** the hidden helper waits for the browser to exit, switches `current`
  and starts the new version. Actually powershell.exe exits 0 at once without running the
  script: no `update-helper.log`, `current` unchanged (E2E evidence: the browser closed with
  code 0, no helper log). A scratch probe reproduced it for detached launches with and
  without `-WindowStyle Hidden`/`windowsHide`; only an attached launch ran the script.
- **Root cause:** Node's `detached` on Windows uses DETACHED_PROCESS; Windows PowerShell 5.1
  then exits without running `-File`. An attached child instead sits in Node's job object
  and is killed when the app exits. The synchronous helper suite never launched it detached.
- **Fix:** `launchHelper` (exported from `src/main/update/app-updater.ts`) runs a short
  synchronous attached trampoline that `Start-Process`es the hidden helper, which breaks
  away from the job; at `will-quit` the windows are already closed. It returns false instead
  of throwing, so a failed launch just quits on the current version. Patch:
  `tools/patches/updates_u4_helper_launch.py`.
- **Verification:** probe: a trampolined helper keeps running after its parent exits ("starting
  0.1.0" logged afterwards). `npm run test:e2e-update` 6/6 with the E2E test starting the
  helper through `launchHelper` itself: real packaged 0.1.0 → 0.1.1 → rollback to 0.1.0.
- **Fixing commit(s):** `7fc4d48`.

## BUG-094 — A crashed page leaves a silent blank tab with no explanation or Reload hint

- **Severity/status:** Medium; Verified/Closed (2026-10-21; owner hands-on check pending).
- **Discovered:** 2026-10-21, Claude Code pre-release soak (`tools/soak-lifecycle.mjs`), Electron 44.9.3.
- **Environment/build:** `main` / `12a0a7d` plus runtime 44.9.3, Windows 11 x64.
- **Reproduction:** `node node_modules/electron/cli.js tools/soak-lifecycle.mjs <label>`; phase B crashes 20 renderers with `forcefullyCrashRenderer()` (background and active). Equivalent real cases: renderer out-of-memory, GPU/driver faults, a page killed from Task Manager.
- **Expected/actual:** A crashed page says so and offers Reload, as Chrome's "Aw, Snap!" page does. Actually the page area goes blank while the tab keeps its title, the security text stays "HTTP · Not encrypted"/"HTTPS" and the status reads "Development preview" (`crashedTabUi` in `test-results/soak-prerelease-1021.json`). Reload does recover the page in all 20 cases, but nothing tells the user.
- **Evidence:** Soak JSON; shell, other audio and Shield were unaffected (no wider failure).
- **Affected files/root cause:** `src/main/browser-shell.ts` never observed `render-process-gone` for tabs; `TabState` had no crashed flag for the UI.
- **Fix:** On a renderer loss (any reason except `clean-exit`) the tab gets the message "This page stopped working (reason). Press Reload (F5) to load it again.", the tab label is prefixed "Crashed ·" and the security text reads "Page stopped working". Reload/back/forward/navigation clear it like other per-tab messages. No automatic reload; media never auto-restarts. Patch: `tools/patches/BUG-094_explain_crashed_tabs.py`.
- **Verification:** New shell check fails before the fix (`bug094-shell-red.log`: crash explanation wait timed out) and passes after: Crashed label, Reload guidance, "Page stopped working", then Reload recovers the page and clears all three. Final soak asserts the crash UI on all 20 crashes. Shell 29/29; full source 785/785 (253 unit + 532 native); fresh `prerelease-2026-10-21` package 72/72 on Electron 44.9.3. See `docs/PRERELEASE-2026-10-21.md`.
- **Fixing commit(s):** `0ad034a`.

## BUG-093 — With many tabs the far-right tabs cannot be closed: tabs never shrink and the strip never reveals them

- **Severity/status:** Medium; Verified/Closed (2026-10-19; owner hands-on check of the new build pending).
- **Discovered:** 2026-10-19, owner screenshot (7+ tabs; the rightmost "spacex at DuckDuckGo" tab is cut off with no visible ×) and native probe.
- **Environment/build:** `main` / `3181a0b`, Electron 44.9.0, Windows 11 x64; all candidates since the accessibility milestone `03d892c`.
- **Reproduction:** `npm run build`, then `node node_modules/electron/cli.js tools/tab-strip-probe.mjs baseline`: a 1600×1000 window with 7, 12 and 24 long-titled loopback tabs.
- **Expected/actual:** Tabs shrink to fit; when they still overflow, the active/new tab stays in view and the mouse wheel scrolls the strip, so every tab can be closed. Actually tabs keep their full title width, the strip overflows at 12 tabs (2223/1393 px), stays scrolled to the left so the newest active tab's × is off-screen, and a wheel event over the strip does not move it; only dragging the thin scrollbar reveals the rest.
- **Evidence:** `test-results/tab-strip-baseline.json` (12 and 24 tabs: overflow, active close hidden, wheel does not scroll; 7 tabs fit).
- **Affected files/root cause:** `src/ui/accessibility.css` sets `.tab { flex-shrink: 0; }` (computed `flex: 0 0 auto`), overriding the intended 90–220 px shrinking in `browser.css`. `src/ui/browser.ts` never scrolls the selected tab into view and has no wheel handler for `#tabs`.
- **Fix:** `.tab { flex: 0 1 auto; }` lets tabs shrink to the existing 90 px minimum; the selected tab is scrolled into view when it or the tab count changes; the mouse wheel scrolls an overflowing strip; middle-click closes the tab under the pointer. Applied by `tools/patches/BUG-093_reachable_tab_strip.py` (`--test-only` adds the regression alone; replays clean).
- **Verification:** Probe GREEN (`tab-strip-fixed.json`): 12 long-titled tabs fit at 1600 px; with 24 the active close button is visible and the wheel scrolls. New shell check failed before the fix ("12 long-titled tabs shrink to fit") and passes after: shrink-to-fit, overflow with the new far-right tab in view, activation reveals a scrolled-away tab, real wheel scroll, real middle-click close, real left-click on the far-right × closes it, started audio continues. Shell 28/28; typecheck/lint/build PASS; full source 783/783 (252 unit + 531 native, accessibility 85/85 at all five scales); fresh `tab-strip-2026-10-19` package 72/72, 68 modules + 12 assets match. Logs `test-results/bug093-*`.
- **Fixing commit(s):** `119572c`.

## BUG-092 — Websites never receive Ctrl+Z/Y/A/C/X/V keydown; app editing shortcuts swallow them

- **Severity/status:** Medium; Verified/Closed (2026-10-19; native Copy/Cut/Paste defaults after page release remain owner-manual).
- **Discovered:** 2026-10-19, Claude Code audit of the BUG-089 text-editing controller (Codex work since `cfc3d6e`).
- **Environment/build:** `main` / `8c10790`, Electron 44.9.0, Windows 11 Pro 10.0.26300 x64; every candidate since `text-editing-2026-10-18` (including `selection-2026-10-18`).
- **Reproduction:** `npm run build`, then `node node_modules/electron/cli.js tools/bug092-page-edit-keys-probe.mjs`. A loopback page registers a capture-phase `keydown` listener (as Google Docs, Monaco/VS Code for the web, xterm.js web terminals and spreadsheets do) and the probe sends Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z, Ctrl+A, Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+Shift+V, Ctrl+Insert, Shift+Insert and Shift+Delete.
- **Expected/actual:** As in Chrome, the page sees each keydown first and may cancel it; otherwise Chromium runs its native editing command. Actually the page receives **0 of 11** keydowns and the app dispatches its own Undo/Redo/Select all/Copy/Cut/Paste instead: web apps lose their own undo/select-all, a web terminal's Ctrl+C cannot send an interrupt, and editors get a native command applied to their hidden input.
- **Evidence:** `test-results/bug092-page-keys-red.json` and `bug092-baseline-probe.log`. Clipboard-safe: the page cancels every clipboard-class key itself while focus is on an empty read-only field, the app backend is a recorder and native clipboard methods throw; no OS clipboard access. Non-clipboard native typing/Select all/Undo/Redo work once the page releases them.
- **Affected files/root cause:** `src/main/text-editing.ts` (`before-input-event` handler) and `src/main/text-edit-policy.ts` (`editShortcut`). Electron documents that `preventDefault()` in `before-input-event` stops the page's keydown/keyup. The handler did so for every editing shortcut so tests could route keys through an in-memory clipboard seam, but Chromium already maps these Windows shortcuts to the same native editing commands after the page has had its chance.
- **Fix:** Removed the keyboard hook and the unused shortcut table; the owned context menu, private clipboard disclosure and stale-target refusal are unchanged. Applied by `tools/patches/BUG-092_page_owned_edit_shortcuts.py` (28 hunks, replays unchanged). Native checks now paste/cut through the menu seam, verify Chromium-native Select all/Undo/Redo/Ctrl+Shift+Z with zero app dispatches, and add a page-owned-shortcut regression.
- **Verification:** Probe RED before (page 0/11, app 11 dispatches; rerun with settled focus) and GREEN after (page 11/11, app 0, native editing works). New native check fails before the fix and passes after; text editing 11/11, production-menu probe PASS. Typecheck/lint/build PASS; full source 766/766 (250 unit + 516 native); fresh `page-shortcuts-2026-10-19` package 72/72, all 68 modules + 12 assets match. Clipboard-class defaults were deliberately not exercised; no OS clipboard access. Details: `docs/VERIFY-PAGE-SHORTCUTS-2026-10-19.md`.
- **Fixing commit(s):** `7564a49`.

## BUG-091 — Desktop launcher setup omits Electron runtime installation after npm ci

- **Severity/status:** Low; Verified/Closed (2026-10-18; launcher installation/runtime recovery).
- **Discovered:** 2026-10-18, owner reported losing the build after npm ci/audit fix cycling.
- **Environment/build:** `main` / `f874da3`, Windows 11 x64, Electron package 44.9.0.
- **Reproduction:** Run npm ci, then use an existing direct Desktop shortcut or run launcher:desktop without first installing Electron. At inspection the correct Desktop shortcut exists but `node_modules/electron/dist/electron.exe` does not. The launcher command builds sources and calls a script that refuses a missing runtime; it does not run setup:electron. The Electron CLI can install lazily, but the direct executable shortcut cannot.
- **Expected/actual:** Launcher installation prepares its runtime. An existing direct shortcut targets a missing file; fresh launcher creation after npm ci requires an undocumented-for-this-command extra setup step. README calls setup optional for launch without distinguishing direct shortcuts.
- **Evidence:** Owner terminal report; read-only shortcut target/arguments/icon check; missing runtime before recovery. `release/selection-2026-10-18` still exists, so no packaged build loss established. npm audit force cycling leaves only Mammoth range loosening in manifest/lockfile; that is separate from the missing runtime.
- **Affected files/root cause:** package.json launcher:desktop and README setup instructions; lazy CLI install does not cover direct-executable shortcuts.
- **Fix:** Prepend setup:electron to launcher:desktop. Restore reviewed exact Mammoth 1.13.0 pins through a narrow replay-safe patch, preserve the incoming diff locally, reinstall locked dependencies/runtime and rebuild; preserve the old shortcut before reinstalling/verifying the Desktop link. No profile reset or global changes.
- **Verification:** Clean npm ci/runtime setup/build/typecheck/lint PASS; units 250/250, viewer 26/26 (including actual DOCX conversion), native launcher fixture 6/6. Updated launcher:desktop command successfully installs/verifies the actual Desktop link after preserving its old shortcut in ignored test-results. Target executable, exact project argument, working directory and icon read back correctly; target exists. Owner profile never launched. Audit returns the known three moderate nodes, zero high/critical; force-downgraded dependencies removed. Existing packaged selection build/hash unchanged. Exact evidence in HANDOFF; log prefix `test-results/launcher-recovery-*`. No new full source/package run claimed.
- **Fixing commit(s):** `d1d5263`.

## BUG-090 — New-tab Select all includes browser toolbar labels

- **Severity/status:** Low; Verified/Closed (2026-10-18).
- **Discovered:** 2026-10-18, owner copy/paste confirmation screenshot and native reproduction.
- **Environment/build:** `main` / `45dfe00`, Electron 44.9.0, Windows 11 x64; text-editing candidate generation. Screenshot executable/hash not independently established.
- **Reproduction:** With focus outside an input on the new tab, press Ctrl+A, then Copy/Paste into an external editor. Safe native reproduction: `node node_modules/electron/cli.js tools/selection-scope-probe.mjs --probe-style` uses TEMP profiles and native Select all, never clipboard methods.
- **Expected/actual:** Select/copy new-tab content without toolbar chrome. The selection includes VOID HORIZON, tab/close labels, navigation glyphs, Downloads and Find / Zoom before the content. Owner screenshot shows these labels in LibreOffice Writer.
- **Evidence:** Owner `Screenshot 2026-10-18 073901.png`; `test-results/selection-style-probe.{json,log}` captures incoming native selection and a temporary style control. No owner clipboard was read or modified by the probe.
- **Affected files/root cause:** `src/ui/browser.css`; toolbar and button labels participate in the trusted UI document selection.
- **Fix:** Trusted UI header/fullscreen controls, buttons and selects use `user-select: none`; text inputs retain selection. Welcome and panel information remain selectable; separate website/document styles are untouched. Copy the current URL through the editable address bar.
- **Verification:** Native Select all reproduces label contamination. New native regression fails before the fix and passes afterward; editing suite 10/10, typecheck/lint/build PASS. Full source 765/765 (250 unit + 515 native), fresh `selection-2026-10-18` Windows package 71/71; all 68 app modules + 12 assets match. Native welcome selection excludes controls, address selection/Copy/Cut/Paste survive, and existing site/OOPIF/Markdown/private/audio/accessibility checks pass. Clipboard/edit operations use safe seams and native clipboard guards. Physical selection/native clipboard formats on the new build remain manual. Exact commands/hash/scope: `docs/VERIFY-SELECTION-2026-10-18.md`. No owner clipboard access.
- **Fixing commit(s):** `b03a7a2`. Baseline checkpoint `f097aa9`.

## BUG-089 — Text selections and editable fields have no editing context menu

- **Severity/status:** Medium; Verified/Closed (2026-10-18; missing native editing menu).
- **Discovered:** 2026-10-18, owner-requested text editing implementation after BUG-087.
- **Environment/build:** Incoming `main` / `17cee09`, Electron 44.9.0 / Windows 11 x64.
- **Reproduction:** Run `node node_modules/electron/cli.js tools/text-editing-baseline.mjs` in a disposable fixture, select textarea text and press Shift+F10 (or right-click selected text).
- **Expected/actual:** Offer native editing controls for selection/field. Chromium emits a real editable context-menu event with canCopy and an owned/focused frame, but there are zero app handlers and no menu. The app removes the application menu and has no replacement editing context menu.
- **Evidence:** `test-results/text-editing-baseline.{json,log}`. Native Ctrl+A selection works. Ctrl+C/X/V were intercepted and canceled by the probe before Chromium; no real clipboard read/write and no claim that those native defaults are broken.
- **Affected files/root cause:** `src/main/hardening.ts`, `src/main/browser-shell.ts`, `src/main/tabs.ts`; app-owned editing menu/dispatch absent.
- **Fix:** Added a per-window native editing controller attached once to trusted UI and every adopted tab. Static menu labels use Chromium edit flags; exact shortcuts call native Copy/Cut/Paste/Plain text/Select all/Undo/Redo. Menu commands bind to the live focused owned frame and invalidate on navigation, tab/focus changes, crashes or teardown. No general clipboard IPC/read/polling; site permission policy is unchanged. Private menus and indicator explain the shared Windows clipboard.
- **Verification:** Baseline reproduced; five policy/lifecycle units and nine shared source/ASAR checks PASS with a main-only in-memory clipboard/edit seam, fail-closed native clipboard stubs, real context flags, CDP child right-click and native Select all/Undo/Redo. Separate production-backend probe verifies actual menu popup/close, stale callbacks, owner destruction and native Copy/Paste method binding with clipboard method spies. Typecheck/lint/build PASS; full source 764/764 (250 unit + 514 native), fresh Windows package 70/70, all 68 modules + 12 assets match. Commands/hash in `docs/VERIFY-TEXT-EDITING-2026-10-18.md`. Real Windows clipboard round trips/formats and physical native menu selection remain manual acceptance; no owner clipboard touched.
- **Owner follow-up:** 2026-10-18: "Copy and paste works!" Screenshot shows VOID HORIZON new-tab text pasted into LibreOffice Writer. Actual external-editor transfer PASS within this report; exact executable/hash, reverse transfer, shortcuts, rich/plain formats and private mode not established. BUG-090 tracks included toolbar labels separately.
- **Fixing commit(s):** `76251d0`. Baseline checkpoint `bf3ddcc`.

## BUG-088 — Markdown parser lacks upstream reference-parsing availability fixes

- **Severity/status:** Medium; Verified/Closed (upstream availability fixes; no app crash established).
- **Discovered:** 2026-10-17 maintenance review of the exact 15.0.3 upstream changelog.
- **Environment/build:** Incoming `0d86ce0`, markdown-it 15.0.2; document conversion uses its block/inline parser in a bounded worker.
- **Reproduction/evidence:** Upstream 15.0.3 changelog identifies quadratic multiline reference-definition parsing and unclosed inline HTML parsing, plus 999-code-point reference-label bounds and multiline-title whitespace corrections. The block-reference path is enabled in VOID HORIZON; raw HTML parsing is off. Source: https://raw.githubusercontent.com/markdown-it/markdown-it/15.0.3/CHANGELOG.md .
- **Expected/actual:** Use reviewed patched parser behavior for untrusted Markdown. The incoming pin predates these fixes. The app's size/worker/time limits bound some impact; no native crash or exploit was reproduced and the raw-HTML-only path is not claimed reachable.
- **Affected files/root cause:** `package.json`, `package-lock.json`, Markdown conversion; missing upstream patch release.
- **Fix:** Pinned 15.0.3 and added a converter regression for 999/1000 Latin/astral Unicode labels with multiline titles. Raw HTML stays off; no timeout relaxation.
- **Verification:** Clean install/build/typecheck/lint PASS; focused converter/closure 8/8, full source 734/734 (238 unit + 496 native), fresh maintenance package 52/52 including ASAR Markdown conversion. Finalized 2026-10-18; see `docs/MAINTENANCE-2026-10-17.md`.
- **Fixing commit(s):** `a111fe2`.

## BUG-087 — A cross-origin child frame cannot open its own blob document

- **Severity/status:** Medium; Verified/Closed (2026-10-18; compatibility; initial admission remains fail-closed).
- **Discovered:** 2026-10-17 source review and native isolated policy probe.
- **Environment/build:** Windows 11 Pro 10.0.26300 x64 / Electron 44.7.2, implementation `0aeb7db`.
- **Reproduction:** After building, run `node node_modules/electron/cli.js tools/audit-2026-10-17-popups.mjs`. A top page at site.localhost embeds cdn.localhost; its button creates a blob at the child origin and calls window.open. The same button in the top frame is the positive control.
- **Expected/actual:** A user-initiated popup may open a blob created by its actual initiating owned frame, consistent with the same-origin blob policy. Top-frame creation passes. Child-frame creation is denied as `scheme`, despite matching that child's web origin and recorded input activation.
- **Evidence:** Original `test-results/audit-2026-10-17-popups.log` and retained new-runtime `bug087-baseline-popups.{json,log}` show top allowed/user-activation and child denied/scheme, with distinct top/initiating origins. The probe's default JSON is regenerated on replay; retained `bug087-green-popups.json` records the repaired outcome separately. The child uses a frame-local scripted button click with Electron userGesture=true after a real input event records activation; top-contents mouse events did not reliably route into the OOPIF. This is native policy evidence, not a physical/manual click or original-site PDF reproduction. Earlier unsuccessful probe attempts were harness issues, not additional product defects.
- **Affected files/root cause:** `src/main/tabs.ts` `handleWindowOpen`: blob validation passes `opener.contents.mainFrame.origin` to `isSameOriginBlob`, rather than the origin of the child frame which initiated the popup. General popup source attribution needs review.
- **Fix:** Hold syntactically valid web-origin blob candidates unshown/unadopted until their first cancellable native navigation. Require that event's real initiating frame to be live, owned by the original opener's frame tree, and match the exact blob origin/target/session. Adopt with hardened preferences before the load proceeds; otherwise cancel before scripts and defer destruction out of the native callback. Five-second deadline, eight pending candidates, single gesture consumption and owner/opener/failure cleanup bound admission. No referrer, focused-frame guess, downloaded code, page bridge or internal Electron hook.
- **Verification:** Electron 44.9.0 baseline still refused the child; repaired original probe accepts both actual top/child cases. Five policy/lifecycle units PASS. Native new suite 8/8 PASS: top/child/noopener, isolation/first-request blocking, foreign/opaque/gesture denial, actual unowned-frame native cancellation before scripts, repeated teardown, private disposal and advancing audio. Chromium itself refuses cross-origin foreign blob URLs before the app handler, separately from the forced unowned-frame guard control. Typecheck/lint/build PASS; full source 750/750 (245 unit + 505 native), fresh Windows package 61/61, all 66 modules/12 assets match. Exact commands/hash and boundaries in `docs/VERIFY-BLOB-POPUPS-2026-10-18.md`; `test-results/bug087-*`. Original-owner-site/physical input not claimed.
- **Fixing commit(s):** `be23e94`.

## BUG-086 — Release documentation points to the previous PDF package as latest

- **Severity/status:** Low; Verified/Closed (audit ledger reconciliation).
- **Discovered:** 2026-10-17 source/documentation audit, incoming `cfc3d6e`.
- **Environment/build:** Windows x64; latest implementation `0aeb7db`, owner acceptance `cfc3d6e`.
- **Reproduction:** Compare the latest HANDOFF entry and `release/doc-toolbar-2026-10-15` with README's latest launch links and the opening sections of `docs/RELEASE.md` / `docs/RC-CHECKLIST.md`.
- **Expected/actual:** Current launch instructions identify the owner-accepted toolbar package. They instead name `pdf-original-save-2026-10-15`, which predates BUG-081/082 and its 730-check source result.
- **Evidence:** Existing first README launch links and release/RC "latest" headings contradict HANDOFF; current toolbar executable hash matches the recorded `64BEA50B8267F1333B71A073D62DCE1FF07E95BCE8B3554D40C9059BFE40EBD6`.
- **Affected files/root cause:** README, release and RC ledgers; new owner/build evidence was appended to HANDOFF without reconciling those entry points. No stale executable bytes inferred.
- **Fix:** Add the current October 17 audit/candidate ledger, point current launch links to the toolbar package, label prior opening ledgers historical and retain original dated evidence.
- **Verification:** README current-build and launch sections, release current/build commands and RC current/manual launch sections now agree on the toolbar candidate. Its file exists and executable hash matches the recorded value; `git diff --check` passes. Fresh native package-gate results are recorded separately in `docs/AUDIT-2026-10-17.md` and HANDOFF.
- **Fixing commit(s):** `64aaec4`; no browser change.

## BUG-085 — Copy clean link changes the destination of YouTube search/redirect pages

- **Severity/status:** Medium; Verified/Closed (2026-10-18).
- **Discovered:** 2026-10-17 source audit and deterministic probe.
- **Environment/build:** Windows x64, `main` / `cfc3d6e`, implementation `0aeb7db`; compiled `page-share.js`.
- **Reproduction:** After a build, run `node tools/audit-2026-10-17.mjs`; or open a YouTube results URL with `search_query`, then Share → Copy clean link. A `/redirect?q=...` URL has the same problem.
- **Expected/actual:** Removing tracking preserves the resource/query/destination. `https://www.youtube.com/results?search_query=ambient+music&si=tracking` becomes `https://www.youtube.com/results`; `/redirect?q=https%3A%2F%2Fexample.com%2F&si=tracking` becomes `/redirect`.
- **Evidence:** `test-results/audit-2026-10-17-probes.json`: two mismatches; watch video/time and generic-site functional-query controls pass. No clipboard/account needed for reproduction.
- **Affected files/root cause:** `src/main/page-share.ts` `cleanShareUrl`; the `v,t,list,index` watch-page allowlist is applied to every youtube.com route. Existing tests only exercise video URLs.
- **Fix:** Replace the global YouTube query allowlist with reviewed removals (`si`, `pp`, `feature`, plus generic `utm_*`/click IDs). Preserve all other parameters on YouTube/youtu.be, including repeated unknown keys, destinations, search terms, embed controls and fragments. Host lookalikes receive only generic cleaning. Amazon product normalization is unchanged.
- **Verification:** Two new unit regressions fail before the fix, then all six sharing units pass. Native Share 7/7 PASS with clipboard/mail stubbed; saved-but-unloaded YouTube URLs cover search/redirect/embed/unknown routes without contacting YouTube, and actual background audio advances. Original deterministic probe now has all four expected results. Final typecheck/lint/build PASS; full source 737/737 (240 unit + 497 native), fresh clean-links package 53/53 including shipped ASAR controls. Exact commands/hash and manual boundaries: `docs/VERIFY-CLEAN-LINKS-2026-10-18.md`; log prefix `test-results/bug085-*`.
- **Fixing commit(s):** `b993430`.

## BUG-084 — Browser runtime is behind the current stable Chromium patch level

- **Severity/status:** Medium; Verified/Closed (runtime maintenance; no application exploit established).
- **Discovered:** 2026-10-17 fresh npm/upstream audit.
- **Environment/build:** Manifest/lockfile/runtime pin Electron 44.7.2, Chromium 152.0.7977.149; current toolbar package uses that runtime.
- **Reproduction:** `npm outdated --json`; compare with the official Electron stable release listing and 44.8.0 notes.
- **Expected/actual:** Maintain and revalidate a current stable runtime for arbitrary-web browsing. Stable 44.9.0 is available October 17; 44.8.0 already moves Chromium to 152.0.7977.167 with upstream Chromium/V8 fixes and Windows fixes.
- **Evidence:** `test-results/audit-2026-10-17-outdated.json`; upstream links and exact limits in `docs/AUDIT-2026-10-17.md`. No CVE-specific exploitation claim or forced major migration.
- **Affected files/root cause:** `package.json`, `package-lock.json`, packaged runtime; normal upstream maintenance since the October 15 runtime milestone.
- **Fix:** Maintenance now pins Electron 44.9.0 exactly, retaining older candidates. Reviewed upstream release notes and the unchanged internal beforeunload emitter; no sandbox/TLS/protocol relaxation.
- **Verification:** Clean `npm ci`, setup, build/typecheck/lint PASS. Full upgraded source 734/734 and fresh maintenance package 52/52 PASS; actual executed Electron 44.9.0 / Chromium 152.0.7977.167 / Node 24.22.0 checked. Native PDF/lifecycle/media/privacy gates pass. Finalized 2026-10-18; exact logs/hash in `docs/MAINTENANCE-2026-10-17.md`.
- **Fixing commit(s):** `a111fe2`.

## BUG-083 — DOCX dependency tree includes the sprintf-js denial-of-service advisory

- **Severity/status:** Medium; Verified/Closed (2026-10-23; advisory withdrawn upstream, packaged mitigation retained).
- **2026-10-23 refresh:** Owner-approved online `npm audit --json` exits 0 with zero
  advisories (`test-results/open-bugs-audit-online-2026-10-23.json`). The
  [GitHub advisory](https://github.com/advisories/GHSA-hp3w-g68c-fv3c) was withdrawn
  October 22 because applications should handle formatting exceptions. No patched
  sprintf-js release or dependency change is claimed. Existing Mammoth CLI/argparse/
  sprintf-js exclusions remain guarded by the packaged suite. Historical audit
  results below retain their original dates. See `docs/OPEN-BUG-GATES.md`.
- **Discovered:** 2026-10-17 fresh online `npm audit --json`.
- **Environment/build:** `cfc3d6e` / Electron 44.7.2; Mammoth 1.13.0 → argparse 1.0.10 → sprintf-js 1.0.3 in the installed/locked production dependency tree.
- **Reproduction:** `npm audit --json` exits 1 and lists GHSA-hp3w-g68c-fv3c. `node tools/audit-2026-10-17.mjs` reproduces a RangeError for synthetic `%.1000000f` precision.
- **Expected/actual:** Reviewed release dependency inventory has no unresolved advisories without a documented reachability/remediation decision. Three moderate affected nodes share this one sprintf-js advisory; zero high/critical are reported.
- **Evidence:** `audit-2026-10-17-advisories.json`, `audit-2026-10-17-probes.json`; advisory/source URLs in the audit report. Upstream lists no patched sprintf-js release at audit time.
- **Affected files/root cause:** Manifest/lockfile dependency closure and packaged production modules. Mammoth's CLI uses argparse; the viewer imports `lib/index.js` / `convertToHtml` in its bounded worker. Loading that actual library entry does not load argparse or sprintf-js; arbitrary web-content reachability is not established.
- **Fix:** Maintenance excludes Mammoth 1.13.0's reviewed unused CLI/argparse edge from the Windows runtime closure, copies nested dependencies separately and removes only the staged CLI/metadata. Library code and installed upstream modules are unchanged. No incompatible downgrade. Source `npm audit` still reports three moderate nodes for the one unpatched upstream advisory; it is not claimed repaired upstream.
- **Verification:** Three closure/copy/metadata controls PASS, full source 734/734. New guard rejects the older archive; fresh maintenance package 52/52 proves no sprintf-js, no argparse 1.x, no Mammoth CLI and successful actual DOCX conversion. Source `npm audit --json` still exits 1 with three moderate nodes, zero high/critical. Upstream patched release remains unavailable at review; do not confuse packaged exclusion with upstream repair. Finalized 2026-10-18; see `docs/MAINTENANCE-2026-10-17.md`.
- **Fixing commit(s):** `a111fe2` (packaged mitigation; upstream residual remains).

## BUG-082 — Viewer PDF tab is titled with the internal cache token

- **Severity/status:** Low; Verified/Closed (owner acceptance 2026-10-15).
- **Discovered:** 2026-10-15, owner screenshot (same one as BUG-081): the active PDF tab reads `a01a89ae561…` while the address is `…/pdf-sample_0.pdf`.
- **Environment/build:** Windows 11, Electron 44.7.2; owner build from the `pdf-original-save-2026-10-15` line (exact build not established from the screenshot).
- **Reproduction:** Open a PDF without a document title in the document viewer (e.g. click a `.pdf` link); read the tab label.
- **Expected/actual:** The tab shows the file name. It shows the 48-hex viewer token instead.
- **Evidence:** Owner screenshot; native red run `test-results/bug081-red.log` (the tab label never becomes `doc.pdf`).
- **Affected files/root cause:** `src/main/browser-shell.ts`. Viewer PDFs are served at `horizon-viewer://document/<token>`; PDFium titles an untitled PDF after the URL's last path segment, which is that token. The token is an unguessable capability string, not private browsing data; history ignores viewer URLs, so nothing persisted it.
- **Fix:** Tab state uses the document's name when a viewer tab's title is empty, the URL or the token. A real PDF metadata title is kept. No URL format or privilege change.
- **Verification:** `npm run test:viewer` asserts the tab state and the trusted tab label read `doc.pdf` (26/26 PASS, `test-results/bug081-viewer.log`). Full-suite result is recorded in HANDOFF.
- **Fixing commit(s):** `0aeb7db`.

Owner acceptance (2026-10-15, `doc-toolbar-2026-10-15` build): "we are good!", in reply to a
checklist that included the tab name. The owner's two screenshots do not show the PDF tab
label itself (the tab strip is scrolled to other tabs), so the evidence is the owner's statement.

## BUG-081 — Document toolbar buttons wrap and Print is hidden under the page

- **Severity/status:** Medium; Verified/Closed (owner manual PASS 2026-10-15).
- **Discovered:** 2026-10-15, owner screenshot: in a viewer PDF tab, **Download** floats above **Open in app** and **Print** is cut off under the page; only its tooltip "Print the first PDF in this tab" is visible.
- **Environment/build:** Windows 11 at a display-scaled ~1333 CSS-px-wide window with a long "Saved a copy to …" message; owner build from the `pdf-original-save-2026-10-15` line.
- **Reproduction:** Open a PDF or Markdown document, click Download so the long status message appears, at a normal or narrow window width.
- **Expected/actual:** All document actions stay on the 30 px status row. Actually, the `#viewer-tools` group shrank as a flex item, its inline buttons wrapped into a column, and the column overflowed the 132 px header into the area covered by the page view.
- **Evidence:** Owner screenshot. Native red run `test-results/bug081-red-geometry.log`: at 1280 px the group is 87 px tall (y 62→150, past the 132 px header).
- **Affected files/root cause:** `src/ui/browser.css`, `src/ui/index.html`, `src/ui/browser.ts`. The group had no flex/no-wrap rules, and its content width pushed against the text labels (`#security` could not shrink at all).
- **Fix:** The group is a no-wrap flex row, and it is the row's only content-width item that can shrink: the security, URL and message text labels share leftover space with ellipsis. Primary actions come first (Download, Open in app, Print, then View source / Load images). Rows with document actions drop the Shield list detail at ≤1100 px (state kept; BUG-045 pattern) and tighten spacing at ≤900 px. If the group still cannot fit (Markdown at ≤~780 px), it scrolls sideways with a hidden scrollbar, and the mouse wheel scrolls it. Tab focus scrolls a button into view, and focus rings stay visible. No privilege, IPC or command change.
- **Verification:** New native geometry check in `npm run test:viewer`, using the owner's toolbar (two list names, Bookmarks/History) at 1280/1100/1000/900/801/800/700/640 px for a PDF and a Markdown document. Every visible button lies in the status row; Print is visible unscrolled; every group button can be scrolled into view. PDF never needs scrolling, and Markdown needs none at ≥800 px. Below 800 px, Markdown scrolls and a real mouse-wheel event moves the group. 26/26 PASS, `test-results/bug081-viewer.log`; capture `test-results/viewer-pdf-toolbar.png` visually inspected. Full source suite 730/730 PASS; packaged gate 52/52 PASS.
  Owner manual PASS (2026-10-15, `doc-toolbar-2026-10-15` build, real usda.gov PDF): "we are good!" The screenshots show Download / Open in app / Print in one row inside the header at a narrow window, and Open in app opening the saved copy in the owner's PDF app. The print dialog itself is not shown in the screenshots.
- **Fixing commit(s):** `0aeb7db`.

## BUG-080 — PDF popup fixture can send its click before the intended document is ready

- **Severity/status:** Low; Verified/Closed (test harness).
- **Discovered:** 2026-10-15 final full source run.
- **Environment/build:** Windows 11 / Electron 44.7.2; source suite and independent packaged gate were running concurrently.
- **Reproduction:** Native PDF popup suite passes alone but the full run times out before its first popup exists; other native windows may take focus.
- **Expected/actual:** Click the intended loaded fixture document. The suite waits only for not-loading after fire-and-forget navigation, which can describe the initial blank document; it does not wait for the target URL/onclick or emulate page focus.
- **Evidence:** `catchup-final-full.log` line in popup-admission wait, no PDF pass; earlier isolated 16/16 passes. Timing/focus cause inferred from the inadequate readiness predicate, not an observed production navigation defect.
- **Affected files/root cause:** `test/pdf-popups/run.ts`; ambiguous readiness and desktop focus dependency.
- **Fix:** Wait for exact fixture URL, completed loading and installed onclick, then existing test-only focus emulation and explicit owner/content focus before real input. Serialize final full source and packaged gates.
- **Verification:** PDF popup stage passes 16/16 within `catchup-final-verified-full.log`, including all four real-click popup routes and overflow/private/audio checks; no product/security change. Complete final source run **713/713 PASS**, exit 0; fresh package **51/51 PASS**.
- **Fixing commit(s):** `3c1df56`.

## BUG-079 — Preview overflow cancellation re-enters Chromium download observers

- **Severity/status:** Medium; Verified/Closed.
- **Discovered:** 2026-10-15 during native unknown-length preview verification.
- **Environment/build:** Windows 11, Electron 44.7.2; incoming BUG-077 source.
- **Reproduction:** Transfer a chunked PDF beyond 100 MiB through the document viewer.
- **Expected/actual:** Cancel, remove partial data and show failure without a native fatal. Synchronous cancellation in the progress callback emits Chromium's ObserverList disallowed-reentrancy Check failed.
- **Evidence:** `test-results/catchup-pdf-final.log`; suite's 16 completion checks pass but native fatal is unacceptable evidence.
- **Affected files/root cause:** `DocumentViewer.claim()` calls DownloadItem.cancel while Chromium dispatches its updated observer.
- **Fix:** Mark overflow immediately; schedule one cancellation on the next event-loop turn, only if the document still owns the active item. Final completion still enforces the cap.
- **Verification:** Unit regression asserts no synchronous cancellation; real transfer rerun passes without the native fatal in `catchup-pdf-verified.log` (16/16 native PASS). Partial bytes removed and private/audio lifecycle passes. No sandbox/runtime setting changed.
- **Fixing commit(s):** `3c1df56`.

## BUG-078 — Native PDF toolbar shows an unusable Markdown View source action

- **Severity/status:** Low; Verified/Closed.
- **Discovered:** 2026-10-15, visual inspection during catch-up.
- **Environment/build:** Windows 11, Electron 44.7.2; incoming uncommitted PDF source.
- **Reproduction:** Open the generated blob PDF in an iframe in a blank popup; inspect trusted toolbar.
- **Expected/actual:** Only supported PDF actions appear. View source appears but its command refuses the native PDF.
- **Evidence:** `test-results/pdf-popup-toolbar.png` before fix; actual PDF rendered separately in `pdf-popup-document.png`.
- **Affected files/root cause:** `src/ui/browser.ts` checked for undefined but viewer state is null for website PDFs.
- **Fix:** Hide the source control when no cached viewer exists; keep it for Markdown only.
- **Verification:** Native hidden source/image control assertions pass for all four PDF routes in `catchup-pdf-verified.log` (16/16 PASS); captures visually inspected.
- **Fixing commit(s):** `3c1df56`.

## BUG-073 — Generated-PDF popup navigation is refused; blank popup intent is lost

- **Severity/status:** Medium; Verified/Closed. Owner confirmed PDF viewing works on 2026-10-15; the original site's internal PDF route remains unidentified.
- **Discovered:** 2026-10-15, owner reports a new page stuck on its Loading card.
- **Environment/build:** Windows 11, incoming `d87c9c7`, Electron 44.7.2. Screenshot build not established.
- **Reproduction:** Click a statement button that opens `about:blank`, then navigates it to a web PDF or a same-origin generated `blob:` PDF; also `window.open(blobUrl)`.
- **Expected/actual:** Open the PDF with usable controls. Top-level/popup policy rejects every blob; a blank-popup navigation grant is not rebound to its eventual URL and can be cleared by the blank commit.
- **Evidence:** Source inspection of `tabs.ts` and `navigation-policy.ts`; deterministic regressions added. Native reproduction BLOCKED by this session's Windows sandbox/runtime access failure; the screenshot does not prove which website path occurred.
- **Affected files/root cause:** Navigation policy and tab popup/grant lifecycle; all blob navigations treated as unsupported, deferred popup intent not represented.
- **Fix:** Admit site-created blobs only when their HTTP(S) origin equals the actual initiating frame origin. Keep the one existing blank-popup grant until its first navigation and bind it to that URL; preserve popup gesture gating and all remote isolation flags.
- **Verification:** All 224 units PASS in catch-up with approved access; native popup suite 16/16 and viewer 25/25 PASS. Four HTTP/blob routes render at 100% and save original bytes from one response; parent/isolation/private/audio checks pass. Typecheck/lint/build PASS. Original site still required; see `docs/AUDIT-2026-10-15.md`.
- **Fixing commit(s):** `3c1df56`; Git writes work with approved access.

Owner acceptance (2026-10-15): “pdf viewing works and so does the printing. just tested all good now!”
This closes the reported viewing behavior. It does not establish private-mode, Save As,
printer-model or one-time embedded saving coverage; BUG-076 remains separate.

## BUG-074 — Embedded PDF stream frames are refused outside a cached viewer tab

- **Severity/status:** Medium; Verified/Closed.
- **Discovered:** 2026-10-15 full audit; previously a documented gap under BUG-072.
- **Environment/build:** Windows 11, Electron 44.7.2, `d87c9c7`.
- **Reproduction:** Load a PDF in an iframe/embed/object, including a generated blob inside a script-written blank popup.
- **Expected/actual:** Render PDF pages. The stream child's `chrome-extension:` navigation is denied unless the whole tab is a cached PDF.
- **Evidence:** Existing viewer test only checks no download/new tab, never checks rendering. Source confirms denial. Native rendering check added; not passed in this environment.
- **Affected files/root cause:** `tabs.ts`, `navigation-policy.ts`, trusted UI and `pdf-controls.ts`; tab-wide cached-viewer gate omitted real website embeds.
- **Fix:** Permit only a UUID stream child beneath the exact built-in PDF viewer `index.html` document. Page attempts to load that extension document still fail. Detect the browser-created component from the actual frame tree and expose Download PDF / Print PDF through its own controls.
- **Verification:** Native PDFium 100% rendering passes for embedded HTTP/blob frames, including blank/private popups. Blob saves preserve bytes after recent interaction; other extension navigation remains refused. `catchup-pdf-verified.log` 16/16 PASS; rendered PDF capture visually inspected. Physical printing remains a separate BUG-075 gate.
- **Fixing commit(s):** `3c1df56`.

## BUG-075 — Printing has no page control/shortcut and PDF Print targets the wrapper

- **Severity/status:** Medium; Verified/Closed (owner printing PASS, 2026-10-15).
- **Discovered:** 2026-10-15 audit and owner request for printing.
- **Environment/build:** Windows 11, Electron 44.7.2, `d87c9c7`.
- **Reproduction:** Press Ctrl+P in a website or trusted address field; try Print on a PDF document.
- **Expected/actual:** Show the appropriate print dialog for the page/PDF. There is no shell shortcut or ordinary page Print control; PDF Print calls generic webContents printing and its tests only stub that call, so correct PDF output is unproven.
- **Evidence:** `browser-shell.ts` shortcut/print path; prior viewer suite stubs ordinary CSV printing only. No claim that a physical PDF print was reproduced blank.
- **Affected files/root cause:** Browser commands, shell, trusted UI and `pdf-controls.ts`; incomplete print routing/coverage.
- **Fix:** Page Print and Ctrl+P, owner-bound tab commands, loaded PDFium controller for PDFs, cancellation/failure feedback for ordinary page printing. Electron hides the cached PDF's Print button; the first native run exposed that failure and the controller path fixes it. No silent printing.
- **Verification:** Command validation and controller readiness checks pass. Native Print/Ctrl+P dispatch passes across all four PDF routes in the 16/16 popup suite with only the printer action stubbed. Physical printer / Windows Print to PDF NOT RUN; do not call dispatch proof a physical-output PASS.
- **Fixing commit(s):** `3c1df56`.

Owner acceptance (2026-10-15): PDF viewing and printing both work, “just tested all good now”.
Native automated dispatch evidence is complemented by this manual PASS. Printer type,
output destination and normal/private modes were not specified and are not inferred.

## BUG-076 — Native embedded-PDF Save may request a one-time HTTP document again

- **Severity/status:** Medium; Verified/Closed (original-byte export integration).
- **Discovered:** 2026-10-15 audit of embedded PDF controls.
- **Environment/build:** Electron 44.7.2; native PDF component outside the fetch-once cache.
- **Reproduction:** Embed an inline HTTP PDF whose no-store URL expires after its first response; use the native Save control.
- **Expected/actual:** Save already received bytes. The built-in component's original-file Save can request its original URL again (prior BUG-072 probe); the cached top-level path intercepts this, but website embeds do not own a cached copy.
- **Evidence:** Native one-time embedded reproduction `test-results/bug076-red.log` fails with **2 server requests instead of 1** after Save. Pinned component exposes getSaveDataBlock/releaseSaveInBlockBuffers and ORIGINAL request type. Existing ordinary reusable links may still succeed.
- **Affected files/root cause:** Document viewer/download integration; embedded response bytes are owned by Chromium, not the app's viewer cache.
- **Fix:** Fixed local component behavior reads ORIGINAL bytes in bounded blocks (100 MiB total, engine-bounded first block, 4 MiB subsequent blocks, timeouts), then creates a local component blob. Only an installed live browser component in the exact owned contents can admit its capability URL to the existing download manager. No website/app IPC bridge, network request hook or refetch fallback. Cached viewer copies remain unchanged.
- **Verification:** Typecheck/lint/build PASS; full `npm test` **729/729 PASS**, exit 0 (234 unit + 495 native), `test-results/bug076-full.log`. Ten boundary/authority/lifecycle units and native PDF **22/22** cover Ask/cancel, one-time HTTP/POST, native Save, original bytes/ZoneId, iframe replacement, 17 MiB multi-block export, private disposal and advancing audible media. Fresh `pdf-original-save-2026-10-15` Windows package **52/52 PASS**, exit 0 (`bug076-packaged.log`): ASAR save produces identical bytes and ZoneId=3 with exactly one server request. All 65 modules and 12 assets byte-match. Original owner-site saving/native picker presentation NOT RUN; scope and reproduction in [verification](docs/VERIFY-PDF-ORIGINAL-2026-10-15.md).
- **Fixing commit(s):** `ad332a6`.

## BUG-077 — Unknown-length viewer downloads bypass the advertised 100 MiB limit

- **Severity/status:** Medium; Verified/Closed.
- **Discovered:** 2026-10-15 full audit.
- **Environment/build:** Electron 44.7.2, incoming `d87c9c7`.
- **Reproduction:** Serve a chunked PDF/text download without Content-Length; send more than 100 MiB after the viewer claims it.
- **Expected/actual:** Bound preview transfers; actual choice checks only the initial total and `claim()` never cancels on observed bytes. PDF rendering then reads the complete file into memory.
- **Evidence:** Source-confirmed `viewerChoice` initial-size check and `DocumentViewer.claim` update/done handlers; native oversize transfer not yet run.
- **Affected files/root cause:** `document-viewer.ts`, `viewer-format.ts`; missing runtime bound for unknown/changing totals.
- **Fix:** Cancel when observed bytes or updated declared total exceeds 100 MiB; guard completion again, remove partial bytes, settle protocol waiters and show a safe explanation without automatic redownload. `tools/patches/BUG-077_viewer_transfer_bound.py` and completion guard in the PDF fixture/review scripts.
- **Verification:** Claim/update/done units pass for unknown/changing/final sizes and valid completion. Real chunked 101 MiB Chromium transfer fails visibly, removes partial data, settles and never refetches in `catchup-pdf-verified.log` (16/16 PASS). BUG-079 deferred cancellation removes the initially observed native reentrancy fatal. Typecheck/lint/build PASS.
- **Fixing commit(s):** `3c1df56`.

## BUG-072 — Inline PDFs show an empty built-in viewer instead of the document

- **Severity/status:** Medium (common documents unusable; no security impact found);
  Verified/Closed (owner PDF viewing PASS, 2026-10-15). The original fix
  covered top-level PDFs; embedded rendering is subsequently fixed/verified in BUG-074.
- **Discovered:** 2026-10-15, PDF viewer spike for the document-viewer slice.
- **Environment/build:** Electron 44.7.2 / Chromium 152.0.7977.149; `a6d6c95` and earlier
  (the PDF behaviour is not new to 44.7.2; the same policy existed on 44.7.0, unmeasured).
- **Reproduction:** Open a URL served `Content-Type: application/pdf` without
  `Content-Disposition: attachment`.
- **Expected/actual:** Show the PDF (or, per the owner's viewer plan, open it in the
  fetch-once viewer). Actual: Chromium's out-of-process PDF viewer starts even with
  `plugins` off, but `isAllowedSubframeNavigation` cancels its internal
  `chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/<uuid>` stream frame, leaving an empty
  viewer toolbar. README's "PDFs download normally" (`3b12bb6`) was wrong for inline PDFs.
- **Evidence:** Throwaway probe (temp profile, loopback): without the policy the viewer
  renders "VOID PDF PROBE"; with a copy of the policy the inner frame stays empty
  (screenshots kept outside the repository). Attachment PDFs still download.
- **Affected files/root cause:** `src/main/tabs.ts` subframe policy +
  `src/main/navigation-policy.ts`; the built-in viewer was never accounted for.
- **Fix:** Document viewer part 2: top-level PDF responses become downloads in the
  pipeline's existing `onHeadersReceived`, open in a fetch-once viewer tab, and the
  built-in viewer's extension frames are allowed only inside such a PDF tab
  (`tools/patches/viewer-07_pdf_regression.py`, `tools/patches/viewer-08_pdf.py`).
- **Verification:** Red: `npm run test:viewer` exit 1 on `a6d6c95` (no PDF document tab,
  `test-results/pdf-red.log`). Green: viewer 18/18, unit 19/19 for the touched files;
  screenshot `test-results/viewer-pdf.png` shows the rendered page in a VOID HORIZON tab.
- **Fixing commit(s):** `8d0c189`. Packaged `viewer-2026-10-15` (`5a155af`) **51/51** PASS,
  including an inline PDF rendered by the built-in viewer from ASAR.

## BUG-071 — Script-opened `about:blank` popup with site content is labelled "New tab"

- **Severity/status:** Medium (trusted-UI truthfulness/spoofing aid); Verified/Closed
  (2026-10-23; owner-authorized substitute-site fixture acceptance).
- **2026-10-23 acceptance:** The owner no longer remembers the original site and
  explicitly requested another site or a test suite instead. The new open-bug gate
  runs the genuine scripted-popup regression in the shell suite (29/29): click,
  opener-written document, visible about:blank and truthful security label, fresh
  new-tab distinction, continuing opener audio. This closes the accepted fixture
  gate; no original-site sign-in or screenshot behavior is claimed. See
  `docs/OPEN-BUG-GATES.md`; production fix remains `347046a`.
- **Discovered:** 2026-10-15, owner screenshot of the final save-retry candidate
  (`save-retry-final-2026-10-14`, Electron 44.7.0) at 15:53. Screenshot not copied
  into the repository; other tab titles in it contain personal account details.
- **Reproduction (native fixture `site/scripted-popup.html`, Electron 44.7.2):** on a site, click a
  control that calls `window.open('')`/`window.open('about:blank')` and writes
  content (e.g. a "Loading… Please wait" card and a title) into the new document.
- **Expected/actual:** The shell should not present opener-controlled content as the
  browser's own new tab; show `about:blank` in the address field and an honest label
  (and, if feasible, the opener's origin). Actual: the address field is empty with the
  search placeholder and the security label reads **New tab**; only the small real-URL
  strip shows `about:blank`. The page's own title appears in the tab strip.
- **Evidence:** `src/ui/browser.ts:42` blanks the address for any `about:blank`;
  `:58` and `:71` fall back to "New tab". Main already distinguishes a fresh tab
  (`isFreshTab` in `src/main/tabs.ts:41` excludes opener/restored/loading tabs) but
  does not publish that in `TabState`. Whether the owner's popup later navigated or
  stalled cannot be determined from one screenshot; no Shield/popup stall is inferred.
- **Affected files/root cause:** `src/ui/browser.ts`, `src/shared/browser.ts`,
  `src/main/browser-shell.ts`; the UI equates the `about:blank` URL with "new tab".
- **Fix:** Main publishes `TabState.fresh` from the existing `isFreshTab`. Only fresh
  tabs get the empty address, "New tab" tab label and security label; any other
  `about:blank` page shows `about:blank` in the address field and **Blank page · no web
  address**. Popup admission, opener retention and layout are unchanged.
  `tools/patches/BUG-071_regression.py`, `tools/patches/BUG-071_blank_popup_label.py`.
- **Verification:** Red: `npm run test:shell` exit 1 on the unfixed UI, actual
  `{ address: '', security: 'New tab' }` (`test-results/bug071-red.log`). Green: shell
  **27/27** PASS, exit 0 (`bug071-green.log`): real click → `window.open('')` → opener
  writes a "Loading..." page; address/label/real URL truthful, popup view visible, opener
  audio unpaused/audible with fresh timeupdate events; a following Ctrl+T-style new tab
  still shows the hidden-view new-tab surface. Both patch scripts replay 0 changes.
  Typecheck/lint/build PASS; full `npm test` **632/632** PASS, exit 0 on Electron 44.7.2
  (`test-results/bug071-full.log`).
- **Fixing commit(s):** `347046a`. Fresh package `electron-4472-2026-10-15` **50/50** PASS.

## BUG-070 — Pending Save As records can exceed the download-history pruning limit

- **Severity/status:** Low; Verified/Closed.
- **Discovered:** 2026-10-14, final review of BUG-067 record pruning.
- **Environment/build:** Windows 11 target; `66d7b34`, Electron 44.7.0.
- **Reproduction:** Keep the first Ask-mode dialog unanswered and start many small
  transfers, letting each finish before starting the next. Completed unanswered
  transfers retain staging and queued choices. Continue beyond 100 records.
- **Expected/actual:** Bound admission as well as pruning without deleting unanswered
  files or disrupting the open dialog. `prune()` stops when every record has staging
  or an open choice; `onWillDownload` still inserts another entry. The eight-active-
  transfer limit does not count completed transfers waiting for a destination.
- **Evidence:** Source-confirmed control flow in `src/main/downloads.ts`: active count
  checks `item`, prune finds only idle records, then unconditional map insertion.
  Large native pending-queue reproduction NOT RUN; no observed owner resource failure
  or remote-exploit claim. This existing admission gap is separate from BUG-067's
  verified loss of an open retained row when idle records are available.
- **Affected files/root cause:** `src/main/downloads.ts`; pruning is a soft history
  target, with no separate bound on pending destination decisions.
- **Fix:** Bound unanswered initial Save As choices to eight per window, separately
  from the existing eight-active-transfer limit. Further transfers get an interrupted
  row with a visible explanation before any staging file or dialog is allocated.
  Existing choices/files are preserved; answering a choice makes room. Idle refusal
  rows remain subject to 100-record pruning. No new IPC or request hook.
- **Verification:** New native queue-boundary fixture covers eight completed unanswered
  transfers, 105 refusals, bounded rows, identical staging bytes, visible explanation,
  separate normal/private owners, serialized dialogs, recovery and continuing audio.
  Native Save As **22/22 PASS**, `catchup-queue-verified.log`; typecheck/lint/build PASS.
- **Fixing commit(s):** `ab4ae0d`.

## BUG-069 — Optional hidden-window screenshot can stall functional Save As verification

- **Severity/status:** Low; Verified/Closed (test harness defect).
- **Discovered:** 2026-10-14, BUG-067 red-control attempt on incoming quiet fixtures.
- **Environment/build:** Windows 11, Electron 44.7.0; hidden Save As fixture windows.
- **Reproduction:** `npm run test:save-as` passes six checks, then waits for the optional
  panel capture during answer-after-transfer until the 120-second suite timeout.
- **Expected/actual:** Optional visual artifacts finish or report NOT CAPTURED without
  masking functional checks. `captureArtifact()` awaits `capturePage()` without a
  deadline, so a pending compositor promise prevents its retry/failure handling.
- **Evidence:** `test-results/catchup-BUG-067-red.log`, suite timeout at answer-after-
  transfer; that stage awaits capture before releasing the deferred destination.
  This attempt does not yet establish BUG-067's red assertion.
- **Affected files/root cause:** `test/capture.ts`; promise-rejection recovery existed,
  but never-settling screenshot requests were unbounded. GPU cause is not established.
- **Fix:** Bound each attempt to three seconds and stop after a pending capture times out;
  remove stale artifacts and report missing evidence honestly. No app GPU flags changed.
- **Verification:** Capture controls 3/3 PASS, including never-settling/late-completion
  regression; native Save As 21/21 and folder 11/11 PASS. Typecheck/lint/build PASS.
- **Fixing commit(s):** `6994c7d` (harness repairs).

## BUG-068 — Folder media verification compares timestamps across a looping clip

- **Severity/status:** Low; Verified/Closed (test harness defect).
- **Discovered:** 2026-10-14, catch-up full source baseline.
- **Environment/build:** Windows 11, Electron 44.7.0; incoming BUG-064 worktree.
- **Reproduction:** `npm test` reaches the download-folder suite and compares the
  final audio `currentTime` with a timestamp sampled before multiple transfer/picker
  checks. The fixture is a two-second looping WAV.
- **Expected/actual:** Prove continued playback without assuming a monotonic looping
  timeline. The comparison can be false after wrap; it fails before the final audible
  assertion, so this failure alone does not establish paused product playback.
- **Evidence:** `test-results/catchup-2026-10-14-full.log`, exit 1, minimum controls
  and media assertion; `test/fixtures/server.ts` loop attribute and two-second PCM.
- **Affected files/root cause:** `test/download-folder/checks.ts`; circular playback
  position was used as a cumulative playback measure in both source and ASAR checks.
- **Fix:** Observe real renderer timeupdate events, retain document identity,
  and require audible/unpaused playback plus fresh events at the final check.
- **Verification:** Source folder suite 11/11 PASS, Save As 21/21 and typecheck/lint/build
  PASS. Final audio is audible/unpaused with fresh updates, not a replay/seek. No
  production playback settings, seeks or resumes changed. Full source 631/631 PASS.
  First ASAR run exposed the same invalid timestamp comparison in the new BUG-064
  packaged retry check (`catchup-2026-10-14-packaged.log`, exit 1). Extend the same
  loop-safe evidence to both Save As and ASAR media checks. Final Save As 21/21,
  fresh package 50/50 and typecheck/lint/build PASS, exit 0; no production module
  changed after the full source pass. This is additional scope of the same harness bug.
- **Fixing commit(s):** `6994c7d` (initial harness repair), `be16a41` (remaining
  Save As/ASAR loop comparisons; final 50/50 package evidence).

## BUG-067 — Download-history pruning forgets an open retained Save again dialog

- **Severity/status:** Low; Verified/Closed.
- **Discovered:** 2026-10-14, review of the incoming BUG-064 worktree.
- **Environment/build:** Windows 11, Electron 44.7.0; `b58a171` plus uncommitted save retry.
- **Reproduction:** Retain a failed destination save, fill that window's history to
  100 records, open Save again on the oldest retained file, then start another download.
- **Expected/actual:** Prune an idle record while preserving the open save operation.
  `prune()` instead selects the retained row because it has neither item nor staging;
  the later dialog answer is ignored because the entry has been removed. Bytes remain
  on disk, but the row and its save control are lost.
- **Evidence:** `test/save-as/run.ts` real Chromium regression fails on the incoming
  predicate in `catchup-BUG-067-red-control.log` (exit 1, retained row undefined).
  Same regression passes after the fix; disposable TEMP fixtures only.
- **Affected files/root cause:** `src/main/downloads.ts` pruning does not exclude
  `state.choosing`; retained files deliberately relinquish disposable staging ownership.
- **Fix:** Exclude choosing records while pruning idle records toward the 100-row
  history target. All-pending admission is a separate open gap, BUG-070.
- **Verification:** Source Save As 21/21 PASS, exit 0: original dialog answer saves
  retained bytes with one server-observed transfer, correct content/ZoneId=3 and
  exactly 100 rows. Typecheck/lint/build, full source 631/631 and package 50/50 PASS.
- **Fixing commit(s):** `66d7b34` (BUG-064/067 implementation and regressions).

## BUG-066 — HTTPS fixture times out waiting for the final explicit-HTTP indicator

- **Severity/status:** Low; Verified/Closed 2026-10-21 (environmental, not a product defect; harness now proves and states the cause).
- **2026-10-21 root cause (Claude Code):** Repeat loops on 44.9.0 failed 4 of 105 HTTPS runs at different checks ("cold HTTPS load", "private HTTPS", "HTTPS site exception"): a cdn image/redirect never reached the server. Chromium network logs from two failures show `ERR_NETWORK_CHANGED` at the exact moment Windows reported `NETWORK_IP_ADDRESSES_CHANGED`, then a Wi-Fi connectivity flap (`CONNECTION_NONE` → `CONNECTION_WIFI`), recurring about every 9 minutes on the owner's PC. Chromium aborts in-flight connection attempts, loopback included, on such changes; the page's own timing showed both requests failing together without reaching the fixture. Pipeline review: every request callback runs and observer errors are caught, so a throwing diagnostics observer cannot stall a request. The original 2026-10-13 indicator timeout predates network logging; it is consistent with the same cause but was not captured.
- **2026-10-21 harness change:** `test/fixtures/network-change.ts` keeps a rolling Chromium network log (deleted on pass, kept on failure) and `basic()` prints server/decision/page-resource evidence when a resource is missing. On any failure the suite checks the log for a Windows network change since the last passing check: if proven it exits 75 and `scripts/retry-on-network-change.mjs` reruns the suite once, saying so; unproven failures or a second proven one fail. Unit test covers the log parser. Patch: `tools/patches/BUG-066_network_change_evidence.py`. Verification: 25/25 HTTPS repeats on 44.9.3 and HTTPS 14/14 in the full runs; logs `test-results/bug066*`.
- **Discovered:** 2026-10-13, BUG-064 full rerun after beforeunload passed 5/5.
- **Environment/build:** Windows 11, Electron 44.7.0, BUG-064 candidate worktree.
- **Reproduction:** Full `npm test`, final HTTPS stage navigates back to a plain HTTP
  fixture. The server sees the request; the test then waits for exact UI text
  `HTTP · Not encrypted` and times out. All 13 preceding HTTPS assertions pass.
- **Expected/actual:** Indicator reflects the explicit HTTP page within the fixture
  deadline. The wait fails without capturing actual indicator/URL/loading values.
  Its stage label still incorrectly names the preceding successful persisted-HTTPS
  check, so that report does not establish restore failure.
- **Evidence:** Ignored `bug064-full-green.log`, exit 1: 191 units + 415 native PASS
  before failure; compiled `test/https/run.js` line 251 is the HTTP indicator wait.
  BUG-064 Save As 20/20 and the beforeunload rerun pass in that run. No owner data.
- **Affected files/root cause:** `test/https/run.ts` final HTTP wait and stage label;
  navigation/renderer/fixture cause not isolated. Download save-retry is not exercised
  by this suite. No insecure-label or certificate-bypass product claim is inferred.
- **Fix:** Investigation only: label the HTTP stage correctly and capture bounded
  fixture URL/loading/actual indicator on the next failure. Do not hide the assertion,
  weaken TLS or increase the timeout to manufacture PASS.
- **Verification:** Final 2026-10-14 full source HTTPS stage 14/14 PASS within 631/631
  full PASS. Root cause remains unknown; this passing run alone does not close it.
- **Fixing commit(s):** Diagnostics `66d7b34`; network-change evidence and proven-cause rerun `0ad034a`.

## BUG-065 — Beforeunload fixture contents unexpectedly destroyed while arming media

- **Severity/status:** Low; Verified/Closed (2026-10-26, owner acceptance; root cause not proven, no product defect found).
- **2026-10-26 owner attribution:** The owner confirms that any VOID HORIZON test window that closed unexpectedly during runs was closed by them. They no longer use the PC while tests run. This attributes the failure to external input. It does not change the closed status or the retained diagnostics.
- **2026-10-26 disposition (Claude Code):** Owner instruction: "either find a resolution or just accept it." Re-read the original trace (`bug064-full-final.log`, UTF-16): cycle 13 ends normally with `close called`/`close resolved`. Cycle 14 then shows `prompt 29 choice=1`, `will-prevent-unload prevented=true`, `native completion true`, `destroyed`, with **no harness `close called`**. `choice=1` is the leftover Leave answer from cycle 13. Code review of current `src/` shows that only `TabManager.closeTab` (`contents.close({ waitForBeforeUnload: true })`) runs the page's beforeunload prompt and then destroys the tab. `dispose()`, blob popups and the document sanitizer close without beforeunload. Every `closeTab` caller starts from the tab-strip × or middle click (`src/ui/browser.ts`), Ctrl+W (`browser-shell.ts` shortcut), or the window `close` event (`closeAll`). None runs on a timer, and the fixture page never calls `window.close()`. The old harness traced neither window close nor input. If the window was closed, `closeAll` would close the about:blank tab silently (it had no destroyed recorder) and only the fixture tab's events would appear, exactly as logged. **Most probable cause:** outside input on the visible test window during the 12:02 full run (an owner-closed test window was confirmed on 2026-10-23). This is not proven. No recurrence in 80 dedicated runs (50 repeats on 2026-10-21, 30 traced gate/catch-up runs on 2026-10-23/26) or any later full-source run. Owner accepted it on 2026-10-26. `test/open-bugs/plan.ts` now records CLOSED (patch `tools/patches/BUG-065_owner_disposition.py`, idempotent). The ten-run lifecycle gate, close-source tracing and attribution controls are kept: a recurrence now records its caller and should be logged as a new bug with that trace. Typecheck/lint PASS, units 282/282 PASS. Native suites NOT RUN for this docs/plan-only change.
- **2026-10-26 source recheck:** Full source 852/852 PASS (real clipboard skipped), including beforeunload 5/5; deliberate main/shortcut/IPC attribution controls 3/3 PASS. Ten additional complete traced runs pass all five groups each (240 immediate Stay/Leave cycles), with full logs retained as `test-results/catchup-2026-10-26-beforeunload-{01..10}.log`. No recurrence. Original trace and production close/native-completion policy reviewed; no historical cause or product fix established. Status remains Investigating; current evidence in `docs/VERIFY-OPEN-BUGS-2026-10-26.md`.
- **2026-10-25 investigation:** Re-read the original `bug064-full-final.log`: cycle 14 logs prompt 29 with Leave, native completion true and destruction while `arm()` is running, before that cycle's explicit close. This establishes an unexpected unload attempt; the old log cannot distinguish its caller or prove external input. Fixture-only tracing now records close-command/manager/native-method call stacks, keyboard modifiers, native UI/page input, timestamps and identities. Caught failures also retain a unique JSON trace. Three deliberate-close controls (main, native Ctrl+W, trusted IPC) PASS: each child must fail the media check with its distinct source; they do not establish the historical cause. Normal suite 5/5, typecheck/lint/build and patch idempotence PASS. No product lifecycle or timeout change. Patch: `tools/patches/BUG-065_close_attribution.py`; diagnostics commit `1878380` (not a product fixing commit). Full-source result follows in the current evidence document.
- **2026-10-23 ordered-fix follow-up (`9e25c0d`):** Ten further complete native beforeunload runs PASS, all logs retained (`test-results/bug065-current-run01.log` through `run10.log`, summary `bug065-current-repeat.log`). Existing creation/navigation/input/renderer-loss/destruction traces remain active before arming. No recurrence, product change or root cause; status remains Investigating. Do not treat these repeats as closure evidence.
- **2026-10-23 gate:** Ten additional native runs pass, including 240 immediate
  Stay/Leave cycles plus each run's overlapping close, retained draft/audio and
  disposal checks. `open_bug_gates.py` now attaches creation, navigation, input,
  renderer-loss and destruction traces before media arming, with tab/webContents/
  owner IDs. It does not suppress destruction or increase the media wait. Logs
  remain per run even on PASS. No recurrence or root cause; status unchanged.
- **2026-10-21 (Claude Code):** No recurrence in 50 repeat runs (`tools/repeat-suite.ps1`, 25 on Electron 44.9.0 and 25 on 44.9.3) plus three full source runs, each covering 24 Stay/Leave cycles. The BUG-066 network-change cause does not explain a destroyed fixture tab. Stays Investigating; capture lifecycle/IDs on any recurrence as planned.
- **Discovered:** 2026-10-13 during BUG-064's full source verification.
- **Environment/build:** Windows 11, Electron 44.7.0; unchanged beforeunload harness,
  BUG-064 candidate worktree. Prior full 626/626 passed this suite.
- **Reproduction:** One `npm test` attempt (`bug064-full-final.log`) passes unit/spike/
  shell, then beforeunload `arm()` fails while waiting for the new tab to be audible.
  Report: `TypeError: Object has been destroyed`, compiled harness line 72. Trace
  records cycle 14 destruction; the stack does not identify why the next fixture tab
  was destroyed. The following clean full attempt passes beforeunload 5/5.
- **Expected/actual:** Fresh media fixture remains alive while arming Stay/Leave checks.
  The wait instead touches destroyed contents and exits 1. No owner data/process involved.
- **Evidence:** Retained ignored `bug064-full-final.log` and explicit exit 1; subsequent
  `bug064-full-green.log` includes all five native beforeunload checks passing. A repeat
  PASS does not identify or close this intermittent failure.
- **Affected files/root cause:** `test/beforeunload/run.ts` `arm()`; possible lifecycle/
  fixture or external-state cause not isolated. Download save-retry code is not exercised
  by this harness; no overwrite regression or production cause inferred.
- **Fix:** None needed in the product (owner-accepted 2026-10-26). Diagnostics retained:
  fixture tab/owner IDs, destruction and native input/close events are captured before
  arming, and the real destruction failure stays visible instead of passing as media.
- **Verification:** Investigating; 2026-10-14 baseline and final full runs both pass
  beforeunload 5/5, including 24 immediate Stay/Leave cycles. Final full 631/631 PASS
  does not establish the earlier destruction cause. No fixing commit, timeout
  relaxation, forced media resume or lifecycle patch.
- **Fixing commit(s):** None (no product fix). Diagnostics `1878380`; disposition recorded in the ensuing commit.

## BUG-064 — Confirmed Save As replacement fails with EPERM, falls back and cannot retry saving

- **Severity/status:** Medium; Verified/Closed (2026-10-23; owner-approved automated
  native-dialog and substitute-attachment acceptance).
- **2026-10-23 acceptance:** New `test/open-bugs/native.ts` uses the actual English
  Windows 11 Save As/overwrite dialogs without stubbing: No then Cancel preserves
  the existing file; Yes replaces it with the exact page-generated attachment bytes
  and NTFS ZoneId=3. Ask off also saves exact generated bytes with ZoneId=3; the
  original document and advancing audio survive. Native gate 4/4; existing real
  Windows sharing-lock/save-retry suite now 22/22. The owner explicitly authorized
  substitute fixtures because the original sites are forgotten. No original owner
  lock/ACL cause or account-specific attachment behavior is inferred. Details:
  `docs/OPEN-BUG-GATES.md`; production fix remains `66d7b34`.
- **Discovered:** 2026-10-13, owner screenshots/report of a generated website attachment.
- **Environment/build:** Owner Windows 11, VOID HORIZON preview; executable hash/build
  not established from screenshots. Incoming source `97d6b34`, Electron 44.7.0.
- **Reproduction:** Download a file, select the existing same-name file in Save As,
  confirm Windows replacement. The owner reports repeated fallback to the download folder.
  Deterministic fixture holds an existing TEMP target with a native Windows read-sharing
  handle that denies deletion/writing, then confirms replacement in the dialog stub.
- **Expected/actual:** Replace when Windows permits it; otherwise report destination save
  failure and retain bytes for a new explicit save attempt. Current manager instead moves
  bytes to the default folder, reports Completed and offers only Show in folder. A
  generated file cannot be redownloaded by Retry, so there is no placement retry.
- **Evidence:** Owner screenshots show native overwrite prompt then `EPERM`/default-folder
  notice. No screenshot, document text, filename, private path or account URL copied into
  the repository. `bug064-native-red.log`: native locked fixture reproduces EPERM and
  fails the desired Save failed assertion (`completed` actual). Closed-file baseline
  Save As 17/17 and download-path/consent tests pass; new sharing case was uncovered.
- **Affected files/root cause:** `src/main/downloads.ts`, shared browser command/state
  and renderer download controls. Placement rejects Windows refusal, but the manager
  converts it to default-folder completion and has no retained-file retry lifecycle.
  The owner's exact lock/readonly/ACL cause is unknown; a fixture lock proves one mechanism,
  not that every owner target was open. Windows sharing restrictions must remain respected.
- **Fix:** Explicit Save failed, retained original transfer bytes/marking,
  owned Save again dialog, cancel/close preservation and no network request on save retry.
- **Verification:** Source Save As 21/21 PASS, including native locked replacement,
  repeated/refused retry, cancel, unlock, owned UI controls, unchanged audio/document,
  private late close and retained-file substitution. Typecheck/lint/build PASS.
  Full source 631/631 and final package 50/50 PASS, exit 0. Original owner acceptance
  remains pending. No lock/ACL bypass.
- **Fixing commit(s):** `66d7b34` (BUG-064/067 implementation and regressions).

## BUG-063 — Filter-cache reuse hashes corrupt existing files without a size bound

- **Severity/status:** Low; Verified/Closed (native update/media gate passed 2026-10-15).
- **Discovered:** 2026-10-12, continued source audit; recorded in the 2026-10-13 continuation.
- **Environment/build:** Windows 11, Node 24.19.0, Electron 44.7.0; `3ddad57` plus folder feature.
- **Reproduction:** Place an oversized synthetic file under the SHA-256 filename of an
  incoming approved list, then call `FilterCache.storeList()` with that bounded new list.
- **Expected/actual:** Check existing cache-file type/size before reading it for reuse.
  Instead main synchronously reads/hashes the entire corrupt file before replacing it.
  Production downloads and startup list reads are bounded; this separate update/reuse
  path remains unbounded. No remote exploit, actual OOM or owner audio dropout is claimed.
- **Evidence:** `node tools/audit-cache-reuse.mjs` on compiled source: cache limit
  16,777,216 bytes; corrupt existing file read 16,777,217 bytes synchronously, then replaced
  by the correct 57-byte fixture list. `test-results/audit-cache-reuse.json`; guarded new
  TEMP cache only, no owner profile or list update request.
- **Affected files/root cause:** `src/main/shield/filter-cache.ts`, `storeList()` reuse
  hash calls `readFileSync()` before metadata validation. Different path from BUG-061's
  current/previous manifest reads, which are now bounded.
- **Fix:** `storeList()` now uses `lstat` before reuse hashing: only regular files at
  most 16 MiB and of the incoming byte length are read. Missing, oversized, mismatched
  or linked entries skip reuse and use the existing atomic write path. Directory-link
  replacement may fail on Windows; it is never traversed/deleted, current rules remain
  active, and the update reports failure. No concurrent-local-mutation guarantee added.
  Patch scripts: `BUG-063_cache_reuse_bound.py`, `BUG-063_native_recovery_regression.py`.
- **Verification (2026-10-15, Windows 11 / Node 24.19.0):** Red: new controls **2 PASS,
  3 FAIL** on incoming source (oversize, link metadata, real junction all attempted
  reads), `test-results/bug063-red.log`. Green: **5/5 PASS** in-process, no skipped
  tests, including atomic repair, valid reuse, refusal preservation and temp cleanup.
  File symlink metadata is simulated (no admin/developer-mode dependency); the real
  junction check uses a disposable TEMP target. Combined cache/update/recovery unit
  gate **33/33 PASS**, `bug063-final-updates-unit.log`, including restart/rollback.
  Original audit now records **0 oversized bytes read**, correct final 57-byte list
  (`bug063-audit-green.log`). Typecheck/lint/build PASS; both patch scripts replay no-op.
  Native fixture seeds an oversized entry while audio plays, before panel update,
  restart and rollback. Catch-up `npm test` unit stage **224/224 PASS**, native
  `test:updates` **6/6 PASS** with approved process access. Evidence:
  `test-results/catchup-2026-10-15-full.log`, `docs/VERIFY-CACHE-2026-10-15.md`.
  Prior sandbox-only blocked runs remain historical evidence. No ACL/security change.
  Final separate-file unit run: **213 PASS / 1 BLOCKED** (TLS fixture's OpenSSL spawn
  `EPERM`), 40/41 files pass; `bug063-unit-files-readable.log`. Earlier broad combined
  run overlapped a rebuild and is not a valid baseline; final cache recovery reruns pass.
- **Fixing commit(s):** `b8ab811` (cache fix, regressions and native verification record).

## BUG-060 — Failed Clear history deletion never retries at normal shutdown

- **Severity/status:** Medium; Verified/Closed.
- **Discovered:** 2026-10-12, Codex source audit of `1a3b813`.
- **Environment/build:** Windows 11, Node 24.19.0, Electron 44.7.0; source preview.
- **Reproduction:** Save a synthetic visit, deny deletion of `history.json` or a damaged
  history copy, confirm Clear history, restore filesystem access, then `flush()`/close
  without visiting another page. Reopen the store.
- **Expected/actual:** Retry confirmed deletion when access returns. Memory clears and
  reports failure, but shutdown never retries; old visits or damaged copies survive.
- **Evidence:** `test/unit/audit-recovery.test.ts`: three regressions fail on incoming
  code; ignored `test-results/audit-2026-10-12-recovery-red.log`. TEMP fixture data only.
- **Affected files/root cause:** `src/main/history.ts`; `clear()` resets dirty state
  before deletion and never retains a pending deletion after failure.
- **Fix:** Retain confirmed deletion separately from subsequent visits. Retry all saved
  copies at flush/close or the next history write, then save only new visits. Explain
  that persistent failure may restore old visits at restart. Newer schemas stay untouched.
- **Verification:** Three failing controls now pass; recovery/retention units 9/9,
  native library 7/7, updates 5/5, typecheck/lint/build PASS. Final source **626/626** and
  new package **49/49** PASS, exit 0. Logs `audit-recovery-{green,library,updates}.log`
  and `download-folder-{full-final,packaged}.log`.
- **Fixing commit(s):** `3ddad57` (shared audit recovery milestone with BUG-061).

## BUG-061 — Filter-cache manifest reads are unbounded at startup

- **Severity/status:** Medium; Verified/Closed.
- **Discovered:** 2026-10-12, Codex source audit of `1a3b813`.
- **Environment/build:** Windows 11, Node 24.19.0, Electron 44.7.0; source preview.
- **Reproduction:** Pad `filters/manifest.json` and its previous manifest with arbitrarily
  large JSON whitespace. Start the browser or call `FilterCache.load()`.
- **Expected/actual:** Bound metadata reads and recover to previous/bundled protection.
  Instead the main process synchronously reads/parses the entire file. A very large or
  damaged local cache can stall startup or exhaust memory; this is not a remote exploit
  established by the audit.
- **Evidence:** Regression supplies 128 KiB padded manifests and records actual reads;
  incoming code reads and accepts the oversized main manifest. Same red log as BUG-060.
- **Affected files/root cause:** `src/main/shield/filter-cache.ts`; `readManifest()` has
  no pre-read size/type validation, unlike cached list-file and profile-store reads.
- **Fix:** Require a regular file of at most 64 KiB and strict UTF-8 before parsing;
  apply the check to current/previous/rollback reads. Existing recovery preserves Shield.
- **Verification:** Incoming oversized-manifest control fails, fixed control verifies
  neither manifest is read and rollback is refused. Recovery/retention units 9/9,
  real update/restart/rollback 5/5, typecheck/lint/build PASS; final source **626/626**,
  package **49/49** PASS, exit 0; same logs as BUG-060.
- **Fixing commit(s):** `3ddad57` (shared audit recovery milestone with BUG-060).

## BUG-062 — New download-folder harness reads destroyed native window state

- **Severity/status:** Low; Verified/Closed (development test-harness defect, no product
  defect attributed).
- **Discovered:** 2026-10-12 while testing the new default-folder feature.
- **Environment/build:** Windows 11, Electron 44.7.0, uncommitted folder-check harness.
- **Reproduction:** First `npm run test:download-folder`: close/dispose a private window,
  then query its native `.id`; final cleanup also attempts to read a destroyed UI view.
- **Expected/actual:** Inspect captured owner IDs and skip already completed closure.
  Harness throws `Object has been destroyed` after seven passing feature checks, then
  a secondary cleanup error. Application/private teardown itself completed.
- **Evidence:** Ignored `download-folder-native.log` retained; corrected focused
  `download-folder-native-green.log` passes 10/10, exit 0, before the extra failed-save case.
- **Affected files/root cause:** `test/download-folder/checks.ts`; ID captured after
  native destruction, cleanup called twice without an already-closed guard.
- **Fix:** Capture owner ID before closing; skip shells already closed and awaited.
- **Verification:** Focused source 10/10 PASS, exit 0; expanded folder suite source/ASAR
  **11/11 each**, full source **626/626**, package **49/49** PASS, exit 0. No production
  code changed to address this harness defect.
- **Fixing commit(s):** `7831693` (default-folder implementation and shared native harness).

## BUG-059 — HTTPS suite asserts subframe resources before they are guaranteed to arrive

- **Severity/status:** Low; Verified/Closed (test-harness defect; no product defect attributed).
- **Discovered:** 2026-10-12 (Claude Code), full `npm test` after the BUG-058 dual-loopback
  fixture change.
- **Environment/build:** Windows 11 Pro 10.0.26300, Electron 44.7.0, source on `22a064d`
  plus uncommitted BUG-058 fixture change.
- **Reproduction:** `npm run test:https` with fixtures reachable on `::1`.
- **Expected/actual:** `basic()` should wait for all expected `cdn` requests. It waited
  only for the WebSocket upgrade and allowed fetch, then asserted `frame-ok.png`
  (requested by the subframe after `frame.html` loads) had already arrived:
  `FAIL [https] cold HTTPS load ... cold: http:/frame-ok.png`.
- **Root cause:** Arrival order across connections/frames is not guaranteed. The
  IPv4-only TLS fixture added ~300 ms per new connection (BUG-058 measurement), which
  happened to hide the race; faster `::1` connections exposed it.
- **Fix:** `tools/patches/BUG-059_https_subresource_wait.py`: wait for all six expected
  resources, then keep the named per-resource assertions, so a truly missing request
  still fails by name.
- **Related observation (unresolved, not shipped):** with the TLS fixture also on
  `::1`, the HTTPS suite still stalled rarely: a parser-blocking `cdn/redirect` script
  never reached the server while the page continued (connection-level failure), and
  once a "production lists over HTTPS" stage timeout. A/B with the BUG-059 fix: dual
  TLS 1 failure in 10 runs (3 in ~20 overall), IPv4-only TLS 0 in 10. A Node TLS client
  through the same handoff completed 900/900 on each address, and a Chromium cold-load
  stress lost none through it, so the mechanism is not isolated. Decision: the TLS
  fixture keeps its original `127.0.0.1`-only bind (it never listened on a wildcard).
- **Verification:** with the TLS fixture on `::1`, instrumented reruns showed all six
  resources present in every `basic()` load (~90–100 ms) and no further `frame-ok.png`
  failure in 16 runs. With the final IPv4-only TLS fixture: `npm run test:https` 14/14
  in 10 of 10 A/B runs and in the final full `npm test` (606/606). Patch replays 0 changes.
  Logs: ignored `bug059-ab-*.log`, `bug059-diag-*.log`, `bug058-full.log`.
- **Fixing commit(s):** `a86402d` (loopback fixtures, listener gates; shared with BUG-058/059).

## BUG-058 — Test fixtures listen on all interfaces and raise Windows Firewall prompts

- **2026-10-23 owner acceptance — Verified/Closed.** The owner launched the production
  `prerelease-2026-10-21` package (first normal launch, launch while running, reopen)
  and reported "everything looks good! Nothing is different with the browser when
  opening it up". A read-only `Get-NetFirewallApplicationFilter` afterwards shows no
  rule for that executable (or any build after the October 12 fix); the only rules
  are the six pre-fix paths listed under Evidence, which the owner is removing.
- **2026-10-23 gate:** Production idle listener probe 2/2 and package 72/72 PASS;
  current unit loopback scan/both-family checks also pass in the full 787/787 run.
  No firewall rule or setting changed. The owner states they have not checked both
  remaining ordinary-profile/first-launch observations on this candidate; visual
  prompt acceptance stays NOT RUN and status below is unchanged.
- **Severity/status:** Medium; Verified/Closed (2026-10-23 owner acceptance). Test-harness defect with
  a security side effect on the owner's machine (standing firewall rules). Source
  verified; 2026-10-13 fresh `download-folder-2026-10-12` production/fixture package
  gate passes 49/49 with the loopback repairs. Remaining: the owner's next new build
  showing no firewall prompt; automation does not establish prompt appearance.
  The browser itself opens no socket when idle.
- **Discovered:** 2026-10-12 (Claude Code) while answering RC gate M2 ("a prompt
  appears on each new build and I click Allow").
- **Environment/build:** Windows 11 Pro 10.0.26300, Node 24.19.0, Electron 44.7.0;
  `main` at `22a064d`.
- **Reproduction:** Run any suite whose fixture server calls `listen` on `'::'`
  (for example `npm run test:downloads`) from an executable path Windows Firewall
  has not seen, such as a newly labeled `-fixture` package or a fresh `electron.exe`.
- **Expected/actual:** Fixtures are reachable only from this machine and no firewall
  prompt appears. Instead eight fixture servers bind `::` dual-stack (every IPv4 and
  IPv6 interface); Windows shows "Windows Defender Firewall has blocked some features
  of this app" for the executable that hosts the server.
- **Evidence:** A read-only listing of firewall application filters shows 12 inbound
  **Allow** rules (TCP + UDP, **Public** profile) named `Electron` / `void horizon.exe`
  for `node_modules\electron\dist\electron.exe` and the `release\0.0.1`, `release\fixture`,
  `rc-b4ee3bf`, `youtube-xhr-2026-10-11-fixture` and `startup-cache-2026-10-12-fixture`
  executables. The production `youtube-xhr-2026-10-11` and `startup-cache-2026-10-12`
  builds the owner browses with have no rule. So the owner's M2 prompt is the
  firewall prompt (not SmartScreen), raised when agents ran tests on new builds.
- **Affected files:** `test/fixtures/{server,youtube-player,permission-server,cookie-server}.ts`,
  `test/youtube/run.ts`, `test/packaged/frame-cosmetics.ts`, `test/save-as/run.ts`,
  `test/downloads/run.ts`.
- **Root cause:** `'::'` was chosen so Chromium's `*.localhost` resolution (`::1` or
  `127.0.0.1`) always connects. Binding the unspecified address listens on all
  interfaces, which triggers the firewall prompt and exposes fixtures to the LAN
  while tests run. The Allow clicks then left standing Public-profile inbound access.
- **Fix:** `test/fixtures/loopback.ts` `listenLoopback()` binds `127.0.0.1`, then the
  same port on `::1`, handing those sockets to the same server; never a wildcard.
  All seven wildcard sites use it (`tools/patches/BUG-058_loopback_fixtures.py`); the
  eighth, `FixtureServer`, uses it for plain HTTP and keeps its original
  `127.0.0.1`-only bind for TLS (see BUG-059). A first
  attempt bound `127.0.0.1` only and failed `test:private` deterministically: measured
  in Electron, Chromium tries `::1` first and falls back after ~300 ms (page→`cdn`
  subresource 674 ms vs 56 ms with `::1`), so a fixed 350 ms check missed the request.
  Not committed; replaced by the dual-loopback helper. No product code changed.
- **Product check (not a defect):** new `test/sockets/run.ts` reads the browser
  process tree's TCP listeners/UDP endpoints. Idle: 0 endpoints. A permissionless
  `RTCPeerConnection` page: Chromium binds 2 ephemeral UDP sockets on `0.0.0.0`/`::`
  plus, in 1 of 3 snapshots, its mDNS responder on UDP 5353 (default WebRTC behavior,
  as in Chrome/Brave), no TCP listener, and the page gets only an mDNS-named candidate. Documented in README Troubleshooting and ARCHITECTURE; a WebRTC
  IP-handling policy is an owner decision, not implemented.
- **Regression:** `test/unit/fixture-loopback.test.ts` (static scan of every test/script
  `listen`, plus the helper serving and closing both addresses);
  `test/unit/socket-endpoints.test.ts` (classifier); `npm run test:sockets` in `npm test`
  (idle exposure gate); `npm run probe:sockets` (explicit WebRTC diagnostic).
- **Verification (2026-10-12, Windows 11 / Node 24.19.0 / Electron 44.7.0):**
  red: new scan failed naming exactly the eight wildcard sites; green after the patch.
  `npm run typecheck`, `npm run lint`, `npm run build` PASS. Full `npm test`
  **606/606 PASS** (182 unit + 424 native; previous 600 plus 4 units and 2 socket
  checks; 0 FAIL/INCONCLUSIVE), log `bug058-full.log`. `npm run probe:sockets` 3/3 PASS.
  Both patch scripts rerun with 0 changes; `git diff --check` PASS. **NOT RUN:** fresh
  labeled fixture package/`test:packaged` (`frame-cosmetics.ts` is packaged test code;
  the existing fixture packages still contain the old wildcard bind), and the owner's
  observation of no prompt. The agent only read firewall rules; none was changed or removed.
- **Fixing commit(s):** `a86402d` (loopback fixtures, listener gates; shared with BUG-058/059).

## BUG-057 — Startup probe can time out closing its dormant window

- **Severity/status:** Low; Verified/Closed (verification-harness defect; no product
  shutdown defect attributed).
- **Discovered:** 2026-10-12 during final probe metadata follow-up after the full pass.
- **Environment/build:** Windows 11, source with BUG-056 secondary-exit fix; production
  code identical to the 600/600 full pass. New plain Node startup-cache probe.
- **Reproduction (before repair):** `npm run test:startup-cache`; first follow-up run after full suite
  passed the five explicit-navigation checks, then timed out in `closeNormally()`
  at dormant restart. It used a fixed 3-second delay then ignored the non-forced
  `taskkill` command result. Other runs passed; exact HWND state was not captured.
- **Expected/actual:** Establish the owned window is ready and close normally.
  Instead the close wait expired, then failure cleanup force-terminated only that
  test PID (exit 1). No cache errors and no automatic restored-page requests.
- **Evidence:** Ignored `bug056-final-source-probe.log` and preserved failure report;
  full `bug056-full.log` remains a distinct 600/600 PASS. Package gate never started
  because source follow-up failed. Earlier checkpoint prose claiming follow-up PASS
  is corrected; no failing attempt is accepted as verification.
- **Affected files:** `test/startup-cache/run.ts`; normal close/readiness path.
- **Root cause:** The harness guessed readiness with a 3-second sleep and assumed
  non-forced taskkill meant a native application window had received close. A native
  delayed-window control proves taskkill can exit 0 before that window exists while
  the fixture stays running. The original failed run did not record HWND/command
  state, so the exact timing of that particular failure is not established.
- **Fix:** `test/startup-cache/close-window.ps1` reuses the existing PID/title-bound
  `WindowProbe.cs`: wait at most 20 seconds for the owned VOID HORIZON window, post
  WM_CLOSE, require successful helper status, then require actual drained process
  closure/exit 0. Helper output is bounded in the report. Forced cleanup cannot PASS.
- **Verification:** `node out/test/startup-cache/close-control.js` 2/2 PASS: early
  taskkill status 0 leaves the first delayed fixture running; a second fresh fixture
  is closed by the guard invoked before its window exists. First control drafts
  incorrectly assumed the first stdout chunk contained the marker, then assumed
  taskkill would return nonzero; corrected to observed native behavior, not counted
  as PASS. Repaired source startup 7/7 and actual production-package startup 7/7
  PASS, zero cache errors. Complete package gate 38/38 PASS; typecheck/lint/build and
  patch replay PASS. Full source 600/600 preceded this test-only close repair; relevant
  final native source/package gates were rerun after it. No product code changed for
  BUG-057. Logs `bug057-close-control.log/json`, `bug057-source-green.log`,
  `bug056-packaged.log`; first failed report stays `bug057-first-failure.json`.
- **Fixing commit(s):** `9cb810e` (test-only PID-bound ready-window close/control).

## BUG-056 — Packaged startup reports disk/GPU cache access denied

- **2026-10-23 owner acceptance — Verified/Closed.** After a guarded profile backup the
  owner ran `docs/RC-CHECKLIST.md` "Still to do (owner)" on the production
  `prerelease-2026-10-21` package with the normal profile: launch, launch again while
  running, close, reopen. Each run's `Start-Process -RedirectStandardError` log is
  **0 bytes** ("Run 1/2/3: no cache errors"); owner: saved state unchanged. Positive
  control (Claude Code, throwaway TEMP profile, pre-fix `youtube-xhr-2026-10-11`):
  the same capture method records `Unable to move the cache: Access is denied. (0x5)`
  on the secondary launch, so empty logs are meaningful. Control profile removed;
  owner profile not read beyond folder timestamps.
- **2026-10-12 reproduction:** New `npm run probe:startup-cache` runs the unchanged
  source entry and `youtube-xhr-2026-10-11` production package on separate fresh
  TEMP profiles. Both pass 6 lifecycle/storage/protection checks but capture the
  same three disk/GPU error lines in each losing secondary launch (running-primary
  overlap and simultaneous startup). Cold, immediate, settled and dormant primary
  launches have no captured error. One packaged secondary also names
  `GPUPersistentCache/DawnGraphiteCache/<cache-key>` with Windows sharing violation
  `0x20`. No output truncation. Fixture persistent cookies reach the server and local
  storage survives; no owner profile was accessed or data-loss evidence found.
  Logs/reports: ignored `bug056-packaged-probe.log`, `bug056-source-red.log`,
  `bug056-packaged-red.json`, `bug056-source-red.json`.
  The reproduced path is a secondary startup collision; the owner's exact earlier
  process/lock state remains unknown. That reproduction led to the secondary-only
  exit fix below. [Investigation](docs/STARTUP-CACHE.md).
- **Severity/status:** Low; Verified/Closed (2026-10-23 owner acceptance). The reproduced secondary
  startup collision is verified fixed in source and the rebuilt package; original
  owner reopen confirmation remains pending. Startup succeeds; functional impact and
  recurrence are not established. This is a reported runtime error, not evidence
  that bookmarks, history or website sign-in data were erased.
- **2026-10-23 gate:** New serial runner passes production packaged startup 7/7
  with complete output and zero cache-error lines, preserved server-observed
  cookies/storage and dormant restore; the final package gate repeats it and
  passes 72/72 overall. Original normal-profile reopen remains observational;
  no owner cache/profile/ACL was read or changed.
- **Discovered:** 2026-10-11, owner's 21:47 screenshot of the normal-profile reopen.
- **Environment/build:** Windows 11, packaged `youtube-xhr-2026-10-11`; launch path
  visible in PowerShell. Executable hash not independently established.
- **Reproduction:** Owner closed the browser, completed the guarded profile backup,
  then launched the production executable with no profile override. The browser
  reopened with Saved tabs, bookmarks and Shield On. Repeatability unknown.
- **Expected/actual:** Chromium initializes writable caches without access errors.
  Console instead reports `Unable to move the cache: Access is denied. (0x5)`,
  `Unable to create cache` and `Gpu Cache Creation failed: -2`.
- **Evidence:** Supplied 21:47 screenshot, viewed in conversation only; no screenshot,
  account details, bookmark contents or owner-profile files copied into the repo.
- **Affected files/root cause:** `src/main/main.ts` used deferred quit for a secondary,
  permitting native shared GPU-cache startup after it lost the profile lock. The
  immediate secondary exit removes the reproduced collision. `profiles.ts` is
  unchanged. The legacy three-line error does not name its exact cache; one additional
  sharing error names GPUPersistentCache. The owner's earlier process/ACL state is
  unknown; no concurrent build or corruption is inferred. Electron
  documents session cache/storage paths in its [app API](https://www.electronjs.org/docs/latest/api/app#appgetpathname).
- **Fix:** Only the lock-losing, windowless startup calls supported `app.exit(0)`
  after synchronous forwarding instead of `app.quit()`. Pinned Electron's pre-loop
  immediate exit prevents the subsequent native GPU cache initialization that
  collides with the primary process. No primary/window-close code, cache deletion,
  profile migration, permission/GPU change or stderr suppression.
- **2026-10-12 source verification:** The first fixed source probe preserves all
  6 behavior checks and captures zero cache-error lines, without truncation. The
  new `--expect-clean` regression deliberately fails against the unchanged older
  package on the secondary's three error lines (`bug056-regression-red.log/json`).
  Full `npm test` PASS **600/600** (178 units, 87 spike, 335 other native checks),
  including 7/7 startup checks and unchanged media/unsaved/private/HTTPS gates.
  Typecheck/lint/build PASS. Final probe-label/comment cleanup was rebuilt and the
  focused source follow-up failed dormant close after 5 PASS (BUG-057); no cache
  errors were observed. Production source is unchanged by the cleanup. Package gate
  did not start; no package completion inferred.
- **Final 2026-10-12 verification:** BUG-057's probe close repair passes 2 native
  controls, then source startup 7/7 and new production package **38/38** PASS,
  including 7 actual production startup cases with complete output/zero cache errors.
  All **56 app modules + 12 assets** byte-match current source/build. Fresh package
  label `startup-cache-2026-10-12`; old candidate preserved. No owner profile was
  accessed; fixture persistent cookies/local storage, dormant restore and packaged
  audio/private/download checks pass. Confirm the owner's original reopen before
  closing this report; a primary-only recurrence needs separate investigation.
- **Verification:** Fresh `npm run test:restore` 9/9 PASS and production packaged
  `npm run test:instance -- "--packaged-exe=C:\Void Horizon\release\youtube-xhr-2026-10-11\VOID HORIZON-win32-x64\VOID HORIZON.exe"`
  7/7 PASS on separate disposable profiles. These establish working isolated
  startup/restart, not resolution of the owner's cache error. Restore log has no
  cache error; the instance harness does not expose successful-launch stderr.
- **Next:** At a convenient stop, close the older browser and launch the new
  production candidate normally. Confirm ordinary reopen and a second launch have
  no cache errors or storage/playback problems. No new backup or cache repair is
  run by the agent; preserve the existing backup/profile.
- **Fixing commit(s):** Reproduction probe `0d1a445`; production secondary exit and
  source/package regression `9cb810e`. Owner reopen confirmation remains pending.

## BUG-055 — Profile backup guard does not stop the copy when pasted lines run one by one

- **Severity/status:** Low; Verified/Closed (documentation defect in
  owner-facing commands; no browser code involved; no data was lost).
- **Discovered:** 2026-10-11, Claude Code catch-up review of `4505643`; confirmed by
  the owner's 17:45 M12 screenshot.
- **Environment/build:** Windows 11, Windows PowerShell in Windows Terminal;
  `docs/PROFILE-BACKUP.md` as committed in `4505643`.
- **Reproduction:** Paste the original step-2 block into PowerShell while the packaged
  browser is still running.
- **Expected/actual:** A failed check should stop the whole block. The screenshot shows
  every pasted line accepted at its own `PS>` prompt, so each statement ran separately.
  A `throw` from a guard ends only its own line; the following `Copy-Item` still runs,
  copying a profile Chromium may be writing. In the owner's run all guards passed and
  the backup completed, so nothing went wrong this time. Never deletes or moves data.
- **Evidence:** Owner screenshot 17:45 (viewed in place, not copied): separate prompts
  per line, then `Backup created at: ...profile backup 20261011-174410455`, 22 items.
- **Affected files/root cause:** `docs/PROFILE-BACKUP.md`. The block relied on the
  console treating a paste as a single script; Windows PowerShell 5.1's console often
  runs it line by line, and the blank lines also ended any continuation.
- **Fix:** Wrap the assignments, guards, copy and message in one dot-sourced `. { ... }`
  block with no blank lines inside. The console keeps reading (`>>`) until the closing
  brace and then runs it as one unit, so `throw` stops the copy; dot-sourcing keeps
  `$vhBackup` in the session for the `Invoke-Item` step. Explained in the doc. The RC
  checklist's older unguarded M12 snippet was already replaced by a link to this guide.
- **Verification:** Scratchpad script (not shipped) extracts the doc block and checks
  PowerShell parsing, wrapper and no blank lines: PASS. With `APPDATA`/`USERPROFILE`
  pointed at throwaway folders, a missing profile throws and creates nothing: PASS; a
  fake profile copies a probe file and `$vhBackup` survives: PASS. The owner's actual
  profile was not touched. **Owner manual PASS, 21:47 screenshot:** the corrected
  `. { ... }` block shows `>>` continuation lines through its closing brace, then
  one `Backup created at:` result. The subsequent `$vhBackup` Explorer command and
  production relaunch are shown. Combined with the prior throwaway refusal/copy
  checks, this closes the interactive-paste verification gap. No failure was forced
  against the owner's profile and backup completeness was not audited by the agent.
- **Fixing commit(s):** `9b67346` (`fix: BUG-055 run profile backup guards and copy as one block`).

## BUG-054 — Player-policy sync IPC sends the default reply before the validated result

- **Severity/status:** Low; Verified/Closed (development integration,
  not a defect shipped in the prior package).
- **Discovered:** 2026-10-11, player-data continuation from `54e75f3`.
- **Environment/build:** Windows 11, Electron 44.7.0, uncommitted early player hook.
- **Reproduction:** New native player regression with the first handshake draft:
  initialize `event.returnValue = null`, validate the owned origin/session, then
  assign the eligible boolean. The preload receives null and installs no hook.
- **Expected/actual:** One validated reply before the first inline script.
  The first inline script still saw placements and sent the fixture ad selection.
- **Evidence:** `youtube-player-diagnostic.log` establishes owned top-frame URL,
  matching real origin and registered preload; `youtube-player-green.log` establishes
  actual server absence after sending one response. No owner profile/network payload.
- **Affected files/root cause:** `src/main/shield/cosmetics.ts`. Electron sends the
  sync reply when returnValue is assigned; a later assignment cannot replace it.
- **Fix:** Compute a local `boolean | null`, then assign returnValue once in finally.
  Invalid/detached/unowned/other-origin frames receive null. No bounds or isolation
  relaxed. Observer subscriptions stay one per contents and dispose on destruction.
- **Verification:** Red native first-script failure before integration; diagnostic
  owned origin/preload evidence; final focused 11/11, full source 582/582 and rebuilt
  package 31/31 PASS. ASAR actually runs the early preload and prevents initial,
  fetch and text-XHR fixture ad selections; live Off/on and isolation work.
  Typecheck/lint/build PASS. Logs `youtube-player-full.log`,
  `youtube-player-packaged.log`, `youtube-player-timing.log` (ignored).
- **Fixing commit(s):** `f95a159` (single validated reply, fixed player behavior and regressions).

## BUG-053 — YouTube player ad and sponsored card survive Strict protection

- **Severity:** Medium (flagship blocking capability gap; no security certification implied).
- **Status:** Verified/Closed — owner acceptance of the reported watch-page behavior, 2026-10-11 16:29 local.
- **Discovered:** 2026-10-11, owner screenshot supplied with the YouTube phase.
- **Environment/build:** Windows 11, packaged VOID HORIZON development preview;
  screenshot runtime/hash not established. Incoming source `e70d73b`, Electron 44.7.0,
  Ghostery 2.20.1. Shield shows Strict, On for youtube.com, 32 blocked requests;
  all three lists are downloaded, version 2026-10-11 13:38 UTC.
- **Reproduction:** Open a YouTube watch page with an ad opportunity in Strict.
  The owner's image shows a Progressive in-player ad and a separate sponsored card.
- **Expected/actual:** Prevent supported advertising without breaking playback.
  Those two ads are visible despite observed network blocks; counts do not establish
  player-ad prevention. Screenshot establishes the symptom, not its DOM or request cause.
- **Evidence:** `node tools/youtube-audit.mjs` after build verifies bundled hashes and
  inspects actual engine output. `--latest` independently validates approved HTTPS
  sources (all version 202610112140 at 21:51 UTC); YouTube CSS/network rules are the
  same relevant shapes. Neither set contains YouTube scriptlets. EasyList's
  `generichide` exception disables generic cosmetics, not network/site protection.
  The owner's exact downloaded bytes/cache were not accessed or independently verified.
- **Affected files:** `src/main/shield/*`, `src/main/tabs.ts`, approved lists;
  verification `test/youtube/*`, `tools/youtube-audit.mjs`.
- **Root cause:** Dedicated ad-break/pagead rules and sponsored CSS exist; ordinary
  player API responses remain allowed and may carry ad decisions. No engine scriptlet
  resources execute. Initial subframe cosmetic coverage is absent. The exact screenshot
  player's response path and sponsored-card selector remain unestablished.
- **Change:** First slice adds bounded hostname CSS in owned HTTP(S) frames through
  a fixed unprivileged CSSOM operation. No downloaded JavaScript, playback tricks,
  extension, profile import or blanket player/media endpoint block. Top-frame IPC,
  network-hook ownership and isolation flags remain unchanged. This does not yet
  resolve the owner's in-player report; the bug stays open.
  Continuation adds an authored, fixed document-start player-data behavior for owned
  exact HTTPS www/m.youtube.com top frames while EasyList is enabled and the site is
  protected. It removes only configurable own ad arrays from recognized player data:
  initial global, JSON.parse and same-origin player/next Response.json paths.
  The next slice also covers native JSON responseType XHR at the exact same-origin
  player/next endpoints. Embedded players and server-stitched media remain gaps.
  No downloaded JavaScript, arbitrary path interpreter or privileged page bridge.
  Live site/list policy updates preserve audio and affect future data. The screenshot's
  exact playback/card path is still unestablished. On 2026-10-11 at 15:54 local,
  the owner reported “confirmed no more ads”; their screenshot shows signed-in
  Strict normal video playback with an audio indicator and no sponsored card.
  **Owner manual PASS for this attempt.** Later mid-roll/private/signed-out
  acceptance is not established, so BUG-053 remains Investigating for those gates.
- **Verification:** Incoming full baseline PASS 550/550. Typecheck/lint/build PASS;
  final full source PASS 564/564 (161 unit, 87 spike, 316 other native). YouTube
  fixtures 12/12, CSS-as-data/race units 2/2; rebuilt packages 30/30, including a
  native ASAR frame CSS/exception/isolation/CSP/server check and production module
  readback. The non-running subframe-preload prototype exposed absent hiding before
  the final CSSOM path; earlier fixture/build/harness mistakes are not counted as PASS.
  Logs: `test-results/youtube-full.log`, `youtube-packaged.log`; audits are ignored
  `youtube-rule-audit*.json`. Live signed-out structural probe loaded a player with
  paused/unready video and no sampled ad elements: INCONCLUSIVE. Signed-in/out
  owner-observed sound/picture and pre/mid-roll acceptance were NOT RUN at that
  milestone; the subsequent 15:54 signed-in owner confirmation is recorded above.
- **Fixing commit(s):** First-slice implementation `2a12004`; BUG-053 remains
  Investigating, with no claim of a complete player fix.
  Player-data continuation: final source 582/582 (168 unit, 87 spike, 327 other native)
  and rebuilt package 31/31 (5 archive/cookie, 7 production instance, 19 native) PASS.
  Implementation `f95a159`; the real-site report is not closed by that commit.
  Seven player policy/data units and eleven native player cases cover first-inline
  timing, actual ad-selection absence, native responses, site/list policy, popup,
  private, restore, SPA and audio. Original source baseline 564/564 also passed.
  Native JSON-XHR continuation: typecheck/lint/build PASS, focused player 12/12,
  full source 586/586 (171 unit, 87 spike, 328 other native). Actual JSON-XHR ad-slot
  requests stay absent in normal/private Balanced/Strict and occur under site Off;
  native errors/headers/captions, abort/nulls, reuse and advancing audio are preserved.
  An independent unmodified Chromium control reproduces distinct response objects
  across asynchronous reads; the final compatibility assertion compares native
  behavior rather than imposing stable identity. No app defect/new ID established.
  Side-by-side Windows production/companion package verification 31/31 PASS,
  including actual ASAR JSON-XHR absence/Off controls and 15-module byte readback.
  Logs `youtube-xhr-full.log`, `youtube-xhr-packaged.log` (ignored).
  Native JSON-XHR implementation: `adf5f82`; owner signed-in confirmation and the
  remaining private/mid-roll acceptance are recorded above. Status stays Investigating.
  **Owner closure, 16:29:** The owner reports long play times in normal and private
  windows with “no ads at all”. Two supplied screenshots at 16:29:35/16:29:46 show
  signed-out Private (`Horizon Shield · On`) at 17:26/28:49 and signed-in normal
  Strict playback at 18:11/27:41, normal video content and audio tab indicators.
  This completes manual acceptance of the original report; BUG-053 Verified/Closed.
  Exact running hash/list versions and individual ad opportunities were not measured.
  This is owner-observed success, not universal prevention or proof of server-stitched
  ad coverage. Screenshots were viewed in place, not copied; no account/profile data
  collected. Embedded/unsupported player schemas remain documented capability gaps.
  Closure record commit `51fc1b3`. Subsequent verifier-only release check passes
  31/31, including all 56 app modules/12 assets matching production source/build;
  browser behavior is unchanged and no new bug is allocated for expanded coverage.

## Earlier verification records

Latest 2026-10-11 (Claude Code): **BUG-052 Verified/Closed** as a test-harness defect.
Focus-ring assertions depended on the suite window being OS-active; Chromium hides
`:focus-visible` in an inactive window. Red/green regression, CDP focus emulation
for the accessibility UI, OS-independent website-focus assertions. Full `npm test`
**550/550** PASS. No product code changed; packaged evidence (29/29) unchanged and not
rerun. BUG-041 shares the mechanism and is now Fixed — awaiting verification.

2026-10-11 full audit of incoming `4601e9c`: three new defects reproduced against
compiled production methods with isolated synthetic files. Reproduction command:
`node tools/audit-2026-10-11.mjs` after a build. The original run reproduced all
three defects; the probe now reports explicit PASS for repaired BUG-048/049/050.
Evidence: `test-results/audit-2026-10-11-findings.json`. Follow-up fixes are below;
no owner-profile access. Release acceptance still needs unresolved focus investigations
and the remaining manual gates.

Latest 2026-10-11 follow-up: **BUG-049/051 Verified/Closed**. Typecheck/lint/build,
**545/545** source checks (including guarded launcher 6/6) and **29/29** rebuilt-package
checks PASS. First full attempt failed a new Site permissions focus assertion;
**BUG-052 Investigating** remains open despite three isolated passes and the green
full repeat. Diagnostic-only commit `bce1d61`; next free BUG-053.

2026-10-11 follow-up: **BUG-048/050 Verified/Closed**. Typecheck/lint/build,
533/533 source checks and 28/28 rebuilt-package checks PASS. No new defect IDs.
Production ASAR modules byte-match both implementation commits; automated picker
answers are stubbed, so real native-dialog appearance remains a manual release gate.

Additional verification defect BUG-051 established by launcher/main source review;
the launcher regression was deliberately NOT RUN because it opens the owner profile.
The three product findings above have executable reproductions; BUG-051 is static
call-path evidence and has no claimed live owner-profile run.

## BUG-052 — Site permissions keyboard Block intermittently fails visible-focus geometry at 100% scale

- **Severity:** Low (verification-harness defect; no shipped product behavior affected).
- **Status:** Verified/Closed (test harness; product focus handling unchanged)
- **Discovered:** 2026-10-11, BUG-049/051 full-chain verification.
- **Environment/build:** Windows 11 Pro 10.0.26300, Electron 44.7.0, source history
  fix `d6c19b2` / launcher verification `bbb1c64`, scale 1 (100%).
- **Reproduction:** `npm test`, accessibility Site permissions case: expand details,
  grant camera via keyboard, revoke, grant again, focus the saved grant's Block button
  and press Enter. Wait for revocation and contained focus, then assert focus visibility.
- **Expected:** The replacement focus has a visible outline and fits between the
  toolbar bottom (126px) and the viewport bottom.
- **Actual/evidence:** `AssertionError: focus after Block is visible`, false vs true;
  this scale finished 15 PASS / 1 FAIL and stopped the full chain before remaining
  scales/inspector/HTTPS/instance/launcher. Original log:
  `test-results/bug049-051-full.log`; `accessibility-1.json` records this case.
  History unit/native and isolated launcher checks passed separately.
- **Affected files:** `test/accessibility/run.ts`, `test/harness.ts`. Product files
  `src/ui/permissions.ts` / `accessibility.ts` / `src/main/*` are unchanged and cleared.
- **Root cause:** The ring assertion depended on the suite window being the OS-active
  window. When Windows activates any other window, Chromium correctly stops matching
  `:focus`/`:focus-visible` in the inactive window while `document.activeElement` is
  unchanged. Outlines here come only from `:focus-visible`, so `outlineStyle` becomes
  `none`: exactly the "focus contained but not visible" signature. A 2026-10-11 Claude
  probe with the same shell/fixture showed it deterministically: active window, focus
  after keyboard Block lands on `inspector-toggle` (top 669, bottom 700, viewport 729,
  outline solid); activating a second window leaves that focus and geometry unchanged
  but `:focus` false, `hasFocus()` false and outline `none`; re-activation restores the
  ring (`test-results/bug052-activation-probe.json`, scratch probe not checked in).
  The product's own replacement-focus path is deterministic, and no main-process code
  focuses the website view during permission revoke (only navigate/activate/
  fullscreen-exit commands do). The window that took activation in the original run
  was not identified; that run captured no activation state.
- **Fix:** Test harness only. `emulateFocusedPageForTests()` (`test/harness.ts`)
  enables CDP `Emulation.setFocusEmulationEnabled` on the trusted UI for the whole
  accessibility run; the forced-colors check reuses that DevTools session instead of
  attaching/detaching its own. Blink still decides the focused control and whether it
  is focus-visible; acceptance of every ring/geometry assertion is unchanged.
  Because emulation would hide the website view stealing focus, the BUG-041 loop and
  this check now also assert `tab.contents.isFocused() === false` (OS-independent),
  and diagnostics add `focusVisible`, `hasFocus`, window/UI/website focus state.
  Patches: `tools/patches/BUG-052_activation_regression.py`, `BUG-052_focus_emulation.py`.
- **Verification:** New regression "BUG-052: panel focus rings stay measurable while
  another window is active" activates a second window and asserts the panel ring.
  Red before the harness fix: 100% run 16 PASS / 1 FAIL, `{"ok":false,"id":"panel-toggle",
  "outline":"none","hasFocus":false}` (`test-results/bug052-red.log`); all new
  website-focus assertions passed. Green after: 17/17 (`bug052-green.log`).
  Full `npm test` PASS, exit 0, **550/550** (159 unit, 87 spike / 0 inconclusive,
  304 native), accessibility **85/85** (17 at each of five scales), launcher 6/6;
  log `test-results/bug052-full.log`. Typecheck/lint/build PASS; patches rerun idempotently.
  Earlier evidence retained: first failure `bug049-051-full.log` /
  `bug052-first-accessibility-1.json`, three isolated 16/16 runs, full repeat 545/545.
- **Fixing commit(s):** Diagnostics `bce1d61`; harness fix and regression `74b6e8d`.

## BUG-051 — Launcher regression uses the owner's normal profile instead of a disposable fixture

- **Severity:** Medium (test isolation/owner-profile safety; not a shipped browsing defect).
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, full audit before running the extra launcher regression.
- **Environment/build:** Windows 11, incoming `4601e9c`, development launcher test.
- **Reproduction:** Inspect `test/launcher/run.ps1`: it creates a shortcut in a test
  folder then launches it with `Start-Process -FilePath $linkPath -PassThru`. The
  shortcut's arguments in `scripts/create-desktop-launcher.ps1` contain only the
  project root. No `--user-data-dir` is supplied. `main.ts` then opens preferences,
  bookmarks, history, permissions, filter cache and saved tabs at default app-data.
- **Expected:** Automated launcher verification should create/read only a disposable
  profile, without reading or changing the owner's live profile or attaching to it.
- **Actual/evidence:** The test explicitly comments that it launches in the normal
  profile. A test-folder `.lnk` does not isolate application data. The current product
  can restore the owner's saved tab metadata, start opted-in list checks, and write
  normal-profile state. If an owner process is running, forwarding also invalidates
  the test's primary-process assumption. Source-established; live run NOT RUN.
- **Affected files:** `test/launcher/run.ps1`, new `test/launcher/WindowProbe.cs`,
  `package.json` test commands, README. The real launcher-creation script is unchanged.
- **Root cause:** Only shortcut placement is isolated; launch/profile arguments are not.
- **Fix:** Only the fixture `.lnk` receives a fresh TEMP-profile argument. An exact
  prelaunch readback guard rejects missing isolation, extra navigation arguments or
  changed runtime/directory/icon. A PID-bound native probe finds/closes the hidden
  fixture window. The real desktop shortcut and creation script remain unchanged.
  Added `npm run test:launcher` to the complete regression chain.
- **Verification:** New guard failed against the old shortcut before any launch;
  corrected preflight 3/3 and actual Windows launcher 6/6 PASS. Includes overwrite
  refusal, space-containing paths, negative argument cases, actual idle production
  launch, expiry removed from fixture disk and normal close. First hidden launch
  failed because .NET only exposed visible main windows; a test-only native probe
  resolved that, and the orphaned fixture was GUID-identified and closed normally.
  Logs: `test-results/bug051-red.log`, `bug051-preflight.log`, `bug051-green.log`.
  No live owner-profile or real desktop shortcut access. Visible icon/manual UI NOT RUN.
- **Fixing commit(s):** `bbb1c64`.

## BUG-048 — Save As sanitization can overwrite a different existing file without its replacement prompt

- **Severity:** High (unconfirmed replacement of an unrelated existing file).
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, full source audit.
- **Environment/build:** Windows 11, Node 24.19.0, compiled incoming `4601e9c`;
  product modules unchanged from `6be07c2`.
- **Reproduction:** In an isolated folder create ASCII `report.txt`, select the
  nonexistent fullwidth name `ｒｅｐｏｒｔ.txt` in Ask mode. The native answer is passed
  to the actual compiled `DownloadManager.decide()` and `placeDownload()` methods
  by `tools/audit-2026-10-11.mjs`; both filenames are fixture-only.
- **Expected:** A changed/sanitized name must never inherit overwrite consent for
  a different file. Preserve that file, number the destination or obtain confirmation
  for the exact final path.
- **Actual/evidence:** `chosenDestination()` normalizes to `report.txt`; `decide()`
  finds that sanitized target and sets `replace: true`. Placement overwrites its
  bytes. The original selected path did not exist, so its native dialog would not
  establish consent to replace the ASCII target. Deterministic product-method
  reproduction confirmed; real native-dialog presentation NOT RUN in this audit.
- **Affected files:** `src/main/downloads.ts`, `src/main/download-path.ts`,
  `test/save-as/run.ts`, `test/unit/download-path.test.ts`.
- **Root cause:** Overwrite consent is inferred from filesystem existence *after*
  filename sanitization, without binding it to the native dialog's original path.
- **Fix:** Replacement is disabled when sanitization changes the selected name.
  Placement independently rejects replacement consent for a transformed name.
  Existing targets survive; exclusive creation chooses a numbered copy.
- **Verification:** New real-transfer regression failed before the fix (fixture bytes
  overwritten). After fix: Save As 17/17, download units 7/7, typecheck/lint/build PASS.
  Covers exact-name replacement, normalized collision, late placement collision,
  cancellation, NTFS zone marking and advancing audio. Native picker answers stubbed;
  rebuilt packages also PASS, including transformed collision, unchanged replacement
  and `ZoneId=3`. Full source 533/533 and packaged 28/28 PASS. Logs:
  `test-results/bug048-red.log`, `bug048-green.log`, `bug048-050-full.log`,
  `bug048-050-packaged.log`. Native-dialog appearance remains NOT RUN.
- **Fixing commit(s):** `784f8e2`.

## BUG-049 — History expiry prunes the panel but leaves expired visits on disk after an idle restart

- **Severity:** Medium (documented 90-day retention is not enforced on disk).
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, full source audit.
- **Environment/build:** Windows 11 / Node 24.19.0, compiled incoming `4601e9c`.
- **Reproduction:** Seed fixture `history.json` with valid visits aged 91 days and
  zero days. Open `HistoryStore` with the controlled time, make no new visit, then
  call `flush()` as normal close does. Inspect the fixture JSON.
- **Expected:** Expired history is removed from saved data when startup pruning
  succeeds, including a run that only shows dormant/new tabs.
- **Actual/evidence:** Live store/panel contains one recent visit; `history.json`
  still contains both visits after flush. The old visit persists indefinitely across
  idle restarts until another save or explicit Clear. Existing retention unit test
  checks memory only. Reproduced by `tools/audit-2026-10-11.mjs`.
- **Affected files:** `src/main/history.ts`, `test/unit/history-retention.test.ts`,
  `test/instance/run.ts`, `test/packaged/run.ts`, audit probe and README.
- **Root cause:** `load()` calls `prune()` without marking the store dirty;
  `open()` saves only invalid-entry repairs. Expired/excess *valid* records do not
  trigger a write and `flush()` sees no pending changes.
- **Fix:** Pruning marks pending changes, and writable startup saves them atomically.
  Failed writes remain pending for an idle flush/close retry, including invalid-entry
  repairs. The error explains that pruned/removed visits can remain on disk. Future
  schemas stay untouched; valid already-retained files are not rewritten.
- **Verification:** Four new regressions failed on old code; all five now PASS,
  including exact 90-day boundary, excess-count order, failed-save preservation/retry,
  failed invalid-entry repair retry and unchanged valid/future files. Related library
  units 18/18 PASS. Actual production-entry instance suite 7/7 PASS: seed expiry
  after shutdown, restart without opening websites, inspect disk before/after idle
  close. Logs `test-results/bug049-red.log`, `bug049-green.log`, `bug049-instance.log`.
  Final full repeat 545/545 and rebuilt-package 29/29 PASS, including actual packaged
  production idle restart and disk inspection. The first full attempt failed unrelated
  BUG-052 and is preserved; this closure is not a claim that BUG-052 is fixed.
  Logs: `bug049-051-full-final.log`, `bug049-051-packaged.log`.
- **Fixing commit(s):** `d6c19b2`.

## BUG-050 — Bookmark/history writers exceed their reader limits; valid saved libraries disappear on restart

- **Severity:** High (valid saved data becomes unavailable; bookmark backup can also
  become unreadable). Original bytes are set aside, so manual recovery remains possible.
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, full source audit.
- **Environment/build:** Windows 11 / Node 24.19.0, compiled incoming `4601e9c`.
- **Reproduction:** Use valid 2048-character distinct HTTPS URLs and 300-character
  ASCII titles, staying below 5000 entries. Seed each fixture just below its reader
  size cap, then call ordinary bookmark `toggle()` twice or history `record()`/`flush()`
  once. Reopen each store. Command: `node tools/audit-2026-10-11.mjs`.
- **Expected:** Every successful saved file must be readable on the next launch.
  Refuse a size-exceeding bookmark addition before changing memory/disk, or choose
  compatible caps; history should prune before writing to remain readable.
- **Actual/evidence:** Bookmarks reports saved with 1730 entries / 4,197,019 bytes
  (reader cap 4,194,304). Two toggles also make its backup oversized. Reopen returns
  **0 bookmarks**, with an oversized-file/no-usable-backup notice. History reports
  saved with 3455 visits / 8,388,777 bytes (reader cap 8,388,608), then reopens with
  **0 visits** and a recovery notice. No malformed input or count-limit violation.
- **Affected files:** `src/main/bookmarks.ts`, `src/main/history.ts`,
  `test/unit/library.test.ts`, README; shared atomic writes currently accept any size.
- **Root cause:** Readers enforce byte caps but ordinary bookmark/history writers
  enforce only entry counts/field lengths. Import alone checks bookmark serialization
  size. Maximum valid field lengths exceed these disk caps well before 5000 entries.
- **Fix:** Shared 32 MiB reader/writer cap supports all 5000 bounded entries. Atomic
  writes reject excessive serialized UTF-8 before modifying the file or backup.
  Previously oversized valid primary/backup files now read normally; README describes
  explicit recovery from originals an older build had already set aside.
- **Verification:** Three new regressions failed before fix. Four capacity/atomic-write
  regressions now PASS: 5000 bookmarks, toggle/remove, backup recovery, import/count
  refusal, 5000 history visits/title updates/flush/restart and Unicode/JSON expansion.
  Existing library units also PASS. Logs: `test-results/bug050-red.log` and
  `bug048-050-probe.log`. Full source 533/533 and rebuilt-package 28/28 PASS;
  ASAR runs 5000-entry Unicode bookmark/history restart checks and production modules
  byte-match compiled source. Logs: `bug048-050-full.log`, `bug048-050-packaged.log`.
- **Fixing commit(s):** `da26a3c`.

Owner confirmation (2026-10-11, screenshot 11:50): "confirmed working". Rebuilt
browser completes ChatGPT's generated `AGENTS.md`, 29,993/29,993 bytes, with Ask
where to save enabled, page-origin attribution and Show in folder. No Retry or
browser-command error is shown. BUG-046/047 are **Verified/Closed**, combining this
real-site evidence with the 527 source and 22 packaged automated checks. Full M5
overwrite, Ask-off, other-filesystem and claude.ai checks are not inferred from this image.

Packaged privacy follow-up (`bb7216c`, 2026-10-11): all 26 packaged checks and 12 development
private checks PASS. Positive stored-data and retired-session inspection covers
cookies, local storage, IndexedDB, Cache Storage and service workers. Normal/other-
private data, saved downloads and normal audio survive cleanup. No new product
defect found; BUG-041's accessibility case was not rerun in this slice. Next BUG-048.

Earlier owner failure (2026-10-11, screenshot 11:32): ChatGPT's generated `AGENTS.md`
download uses `blob:https://chatgpt.com/…`, is interrupted at zero bytes with
"Only HTTP and HTTPS downloads are supported", and offers a failing Retry button.
This is the same BUG-046/047 behavior already reported on claude.ai; no duplicate
ID allocated. Source fix `6be07c2` accepts web-origin blob files and hides their
Retry button. The 11:50 owner confirmation above closes this report.

Codex verification (2026-10-11): rebuilt production download modules byte-match the
current compiled source. Full `npm test` PASS 527/527; packaged checks PASS 22/22,
now including real blob/data saves, page-file Save As/cancel and HTTP Cancel→Retry
through native trusted controls (verification commit `1c4411f`). The later owner
confirmation closes BUG-046/047. BUG-041 did not recur. Next free ID remains BUG-048.

Last review: Session 21 (Claude Code, 2026-10-11). Incoming `d191e37` baseline full
`npm test` PASS 517/517. BUG-043 found by code review and probe; fixed in `6100a81`,
Verified/Closed. After `npm ci`, the final full `npm test` PASS 518/518 (148 unit,
87 spike / 0 inconclusive, 283 native); packaged 19/19. BUG-041 did not recur in
either full run. BUG-021 remains upstream/Blocked.
The owner's run of packaged `6100a81` found BUG-044 and BUG-045; both fixed in `b4ee3bf`.
Full `npm test` PASS 523/523; rebuilt package 19/19 with all three fixes inside the
ASAR. BUG-041 did not recur. The owner's screenshots of the rebuilt package
(2026-10-11 10:55–10:57) show both fixed; BUG-044 and BUG-045 are Verified/Closed.
Next free ID BUG-046.

Last review: Phase 4a packaging (Codex, 2026-10-11). BUG-042 found after a clean install.

- BUG-042 is Verified/Closed (`5ff376a`): serial runtime setup eliminates the clean-install race.
- Final Phase 4a full `npm test` PASS: 517 checks; packaged Windows smoke PASS: 19 checks.
- BUG-041 did not recur; BUG-021 remains upstream/Blocked. Next free ID BUG-043.

- BUG-038 and BUG-039 are Verified/Closed (fix `f09d054`). BUG-040 is Verified/Closed.
- BUG-041 is Investigating: one full-suite failure, then three consecutive full passes.
- Typecheck/lint/build and the final full `npm test` PASS, exit 0, **517 checks**
  (147 unit, 87 spike / zero inconclusive, 283 other native checks).
- Earlier failing full runs are retained in the evidence below.
- BUG-021 remains upstream/Blocked.
- Next free ID BUG-043.


---

## BUG-047 — Retry is offered for downloads that can never be retried, then fails generically

- **Severity:** Low (misleading control; no data loss)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, owner RC run on packaged `b4ee3bf` ("Retry does not work")
- **Environment/build:** Windows 11 Pro 10.0.26300, packaged `release\0.0.1`, normal profile
- **Reproduction:** Trigger a refused download (BUG-046), open Downloads, click **Retry**.
- **Expected:** Retry appears only when a new request can actually fetch the file; other
  rows say how to get the file again.
- **Actual/evidence:** The owner's screenshot (11:11) shows interrupted `blob:` rows with a
  **Retry** button. `DownloadManager.retry()` refuses any non-HTTP(S) URL ("This download
  cannot be retried"), and the UI only reports "Browser command failed."
- **Affected files:** `src/main/downloads.ts`, `src/shared/browser.ts`, `src/ui/browser.ts`.
- **Root cause:** The UI hides Retry only for active or completed rows; it has no notion of
  whether the source can be requested again.
- **Fix:** `DownloadState.retryable` is true only for web sources. The UI hides Retry
  otherwise; main refuses it with "download it again from the page"; failure details say
  the same instead of suggesting Retry. Patch `tools/patches/BUG-046-047_page_downloads.py`.
- **Verification:** `npm run test:downloads` new check: a page-generated download is
  `retryable: false`, a web download stays `true`, and `download-retry` is refused with the
  explanation. Downloads 15/15, including the existing real Retry check. Full `npm test`
  PASS 527/527 on `6be07c2`.
- **2026-10-11 Codex follow-up:** screenshot 11:32 repeats the old behavior on ChatGPT.
  Rebuilt packaged checks 22/22: a cancelled page file has no Retry control and main
  refuses Retry with page guidance; HTTP Cancel→Retry sends exactly two requests and
  saves the complete bytes. Real-site owner confirmation pending.
- **Owner verification/closure:** 2026-10-11 11:50, "confirmed working" and screenshot:
  ChatGPT generated attachment completed; source is page-attributed, Show in folder
  visible, no unusable Retry or generic error. Packaged cancelled-page and HTTP Retry
  controls are separately verified by `1c4411f`. BUG-047 closed.
- **Fixing commit(s):** `6be07c2` (`fix: BUG-046/047 save page-generated downloads; Retry only for web files`).

## BUG-046 — Page-generated `blob:`/`data:` downloads (e.g. claude.ai files) are refused

- **Severity:** Medium (downloads fail on common sites: claude.ai files, exports, editors)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, owner RC run on packaged `b4ee3bf` (M5)
- **Environment/build:** Windows 11 Pro 10.0.26300, packaged `release\0.0.1`, normal profile,
  Ask where to save on
- **Reproduction:** On claude.ai, click Download on a generated file (e.g. `build_icon.py`).
- **Expected:** The file saves like any other download (folder or Save As, safe name,
  Windows Internet-zone marking), attributed to the page that made it.
- **Actual/evidence:** Owner screenshot 11:11: `build_icon.py`, Source
  `blob:https://claude.ai/…`, `interrupted · 0 bytes / 10,234`, "Only HTTP and HTTPS
  downloads are supported". README listed `blob:`/`data:` downloads as "not yet".
- **Affected files:** `src/main/downloads.ts`, `src/main/download-path.ts`.
- **Root cause:** `will-download` accepted only `isWebUrl()` sources. A `blob:` URL created by
  a website and a `data:` URL are produced by the page itself and were refused.
- **Fix:** `downloadKind()` classifies `web` (HTTP(S), unchanged rules), `page` (`blob:`
  whose origin is a web origin; `data:`) or refused (`blob:null`, `file:`, `filesystem:`,
  special networks). Page files use the same reservation, Ask-where-to-save, ownership
  and private separation. Their label is `Generated by the page at <origin>` (never the
  data URL) and the URL is not retained. Chromium transfers them locally, so there is no
  network request for Shield to decide. Patch `tools/patches/BUG-046-047_page_downloads.py`;
  regressions `tools/patches/BUG-046-047_regression.py`.
- **Verification:** Red first: the new downloads check timed out on the old manager (the
  blob download was refused) while the 11 earlier checks passed. Green: typecheck/lint/
  build; unit `download-path` 6/6 (classification and labels); `npm run test:downloads`
  15/15 (real link-click `blob:` and `data:` files saved with exact contents, page labels,
  initiator and **`ZoneId=3`**); `npm run test:save-as` 16/16 (Ask mode: owner-bound dialog
  suggests `build_icon.py`, file placed in the chosen folder with `ZoneId=3`, no staging
  left). Full `npm test` PASS, exit 0, 527/527 (149 unit, 87 spike / 0 inconclusive,
  291 native) on `6be07c2`; log `test-results/claude-s21-bug046-047-full.log`. Owner
  re-check on claude.ai pending a rebuilt package.
- **2026-10-11 Codex follow-up:** ChatGPT `AGENTS.md` blob download fails in owner screenshot
  11:32 with the old refusal string. Fresh production package now contains the source fix
  (byte-compared to compiled download modules). Packaged suite 22/22 verifies blob/data
  exact contents, source/initiator, `ZoneId=3` and owner-bound page-file Save As/cancel
  (dialog answers stubbed). Full source suite again PASS 527/527. Real-site recheck pending.
- **Owner verification/closure:** 2026-10-11 11:50, "confirmed working" and screenshot:
  ChatGPT `AGENTS.md` is completed at 29,993/29,993 bytes with Ask on, page attribution
  and Show in folder. BUG-046 closed. Ask off, overwrite confirmation and claude.ai
  recheck remain separate RC checks, not evidence supplied by this screenshot.
- **Fixing commit(s):** `6be07c2` (`fix: BUG-046/047 save page-generated downloads; Retry only for web files`).

## BUG-045 — Narrow windows truncate the Shield button to "Horizon Shield · O…", hiding On/OFF

- **Severity:** Medium (the toolbar's protection state is not readable; AGENTS truthfulness)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, owner screenshot of packaged candidate `6100a81` (RC run)
- **Environment/build:** Windows 11 Pro 10.0.26300, packaged `release\0.0.1`, window about
  800 CSS px wide
- **Reproduction:** Make the window 800 CSS px wide or less (e.g. half a 1080p screen at
  125%). Look at the Horizon Shield button below the address bar.
- **Expected:** The protection state (On, Strict, Off for a site, OFF) is always visible;
  only the list or site detail may shorten.
- **Actual/evidence:** The owner's screenshot shows `Horizon Shield · O…`. At ≤800 px the
  button is capped at 120 px with an ellipsis, so On, OFF and Off for a site all read as
  `O…`. Only the colour and the hover tooltip differ.
- **Affected files:** `src/ui/browser.ts`, `src/ui/browser.css`.
- **Root cause:** One text string for state plus detail, with a fixed `max-width` and
  `text-overflow: ellipsis` in the narrow-window media rule. "Horizon Shield · On" fits
  the 102 px content box by 7 px, but the ellipsis needs 8 px, so Chromium cut to "O…".
- **Fix:** The label is a state span (`On`, `Strict`, `Off`, `OFF`) plus a detail span
  (lists, ` for <site>`, failure reason). Full text, tooltip and accessible name are
  unchanged. At ≤800 px only the detail is hidden and the button no longer shrinks.
  Patch `tools/patches/BUG-045_shield_state_label.py`; regression
  `tools/patches/BUG-045_regression.py`.
- **Verification:** New accessibility check measures the laid-out state glyphs plus one
  ellipsis width against the button's content box at the 640 px minimum window. Red on
  the old UI at every scale once the ellipsis was counted (first version of the check
  ignored it and passed; corrected before the fix): `{"right":239,"limit":246,
  "ellipsis":8,"overflows":true}` at 125%. Green after the fix: typecheck/lint/build;
  `npm run test:accessibility` 80/80 (16 checks × 5 scales, including the existing
  minimum-width toolbar geometry); shell 26/26, preferences 5/5, strict 12/12,
  private 12/12, restore 9/9 (exact full-label assertions unchanged).
  `test-results/accessibility-1.25.png` inspected: "Horizon Shield · On" fully visible
  at 640 px. Full `npm test` PASS 523/523; rebuilt package `npm run test:packaged`
  19/19 with the fix present in `app.asar`. **Manual PASS (owner, packaged `b4ee3bf`):**
  screenshot 2026-10-11 10:55 in a narrow window shows `Horizon Shield · On` in full;
  maximized (10:57) shows `Horizon Shield · On · EasyList + EasyPrivacy`.
- **Fixing commit(s):** `b4ee3bf` (`fix: BUG-044/045 blank restored tabs and readable Shield state`).

## BUG-044 — A saved blank tab restarts as a "Saved" tab with an Open saved tab button

- **Severity:** Low (confusing first screen and an extra click; no request is made)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, owner screenshot of packaged candidate `6100a81` (RC run)
- **Environment/build:** Windows 11 Pro 10.0.26300, packaged `release\0.0.1`, normal profile
- **Reproduction:** Leave a new (blank) tab open, close the window, start VOID HORIZON.
- **Expected:** The blank tab returns as an ordinary new tab with the new-tab surface.
- **Actual/evidence:** The tab strip shows `Saved · New tab`, the status row
  `Saved tab · not loaded` / `about:blank`, the page "Your tab is ready." and an
  **Open saved tab** button for a page that has nothing to load.
- **Affected files:** `src/main/browser-shell.ts`, `test/restore/run.ts`.
- **Root cause:** Session restore keeps blank entries (correctly, for tab order), but the
  shell recreated every entry as a dormant restore, including `about:blank`.
- **Fix:** `BrowserShell` recreates a saved `about:blank` entry without restore metadata,
  so it is an ordinary fresh tab (new-tab surface; a launch address can reuse it).
  Storage format and website-tab dormancy are unchanged.
  Patch `tools/patches/BUG-044_blank_restore.py`; regression
  `tools/patches/BUG-044_regression.py`.
- **Verification:** Red first: `npm run test:restore` failed in lazy restart (the blank
  tab reported `deferred: true`). Green after the fix: restore 9/9, including unchanged
  server-observed proof that no saved website is requested at restart. Two existing
  assertions that treated the blank tab as dormant now expect a fresh tab. Full
  `npm test` PASS 523/523; rebuilt package 19/19 with the fix present in `app.asar`.
  **Manual PASS (owner, packaged `b4ee3bf`, normal profile):** screenshot 2026-10-11
  10:55 shows the restarted blank tab as a plain `New tab` with the new-tab surface,
  no "Saved" prefix or Open saved tab button. The page notice names downloaded lists,
  which only the owner's normal profile has, so this was the profile that held the
  saved blank tab from the earlier run.
- **Fixing commit(s):** `b4ee3bf` (`fix: BUG-044/045 blank restored tabs and readable Shield state`).

## BUG-043 — Address bar opens `3.14`, `node.js` or `index.html` as websites instead of searching

- **Severity:** Medium (daily address-bar use; wrong destination, no data exposure)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, Claude Code session 21 code review of incoming `d191e37`
- **Environment/build:** Windows 11 Pro 10.0.26300 / Node 24.19.0 / Electron 44.7.0; `d191e37`
- **Reproduction:** Type `3.14`, `node.js`, `index.html`, `e.g` or `router.lan` in the
  address bar and press Enter.
- **Expected:** Like mainstream browsers: a bare word whose last label is not a known
  public suffix is a search. An explicit port, path or scheme still opens it as an address.
- **Actual/evidence:** `resolveAddress()` treated any `word.word` as a host and prefixed
  `https://`. A probe against the compiled `out/src/main/address.js` gave
  `3.14 → https://3.0.0.14/` and `1.2.3 → https://1.2.0.3/` (WHATWG IPv4 shorthand,
  a real but unintended IP address), `node.js → https://node.js/`,
  `index.html → https://index.html/`, `e.g → https://e.g/`. Real hosts (`example.com`,
  `foo.zip`, `user.github.io`), IPs and `site.localhost:PORT` were already correct.
- **Affected files:** `src/main/address.ts`, `test/unit/browser.test.ts`.
- **Root cause:** The host test was only a character-shape regex; it never checked that
  the name could exist, and URL parsing turns partial dotted numbers into IPv4 addresses.
- **Fix:** A bare host opens only when it is an IP address (a complete one; `3.14` is
  searched), `localhost`/`*.localhost`, has a known ICANN or private public suffix
  (the existing `tldts` dependency), or has a port or path (`router.lan/`,
  `nas.local:5000`). Everything else follows the existing search path, including the
  special-network refusal. Explicit `http(s)://` input is unchanged.
  Patch: `tools/patches/BUG-043_address_search_heuristic.py`.
- **Verification:** Red: the probe above on the incoming build. Green after the patch:
  `npm run typecheck`, `npm run lint`, `npm run build` PASS; new unit regression
  `BUG-043: bare dotted words and numbers are searched…` PASS; `npm run test:unit`
  148/148; `npm run test:shell` 26/26 (twice); `npm run test:https` 14/14 (bare
  `site.localhost:PORT` still opens over HTTPS); `npm run test:instance` 6/6. The same
  probe after the fix: numbers and dotted non-hosts search, real ICANN/private/IDN
  domains, IPs, `localhost`, `router.lan/` and `nas.local:5000` open. Patch replay:
  0 applied / 4 present. After a clean `npm ci`, full `npm test` PASS, exit 0,
  518 checks (148 unit, 87 spike / 0 inconclusive, 283 native); log ignored
  `test-results/claude-s21-final.log`. The rebuilt package passes `npm run
  test:packaged` 19/19. **Manual PASS (owner, packaged `b4ee3bf`):** screenshot
  2026-10-11 10:56 shows `node.js` opening a DuckDuckGo search. `3.14` was not shown.
- **Fixing commit(s):** `6100a81` (`fix: BUG-043 search bare dotted words instead of opening them as hosts`).

## BUG-042 — Clean-install unit subprocesses race Electron binary extraction

- **Severity:** Medium (documented clean-install test command is unreliable)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, Codex Phase 4a clean-install verification
- **Environment/build:** Windows 11 / Node 24.19.0 / Electron 44.7.0; incoming
  `9d36676` plus packaging dev dependencies, after `npm ci`.
- **Reproduction:** Run `npm ci`, then `npm test` without first installing Electron's binary.
- **Expected:** Electron installs once before concurrent unit processes load it; all tests run.
- **Actual/evidence:** Several unit processes print `Downloading Electron binary...`.
  One extractor fails creating `node_modules/electron/dist/locales/nb.pak` with OS
  error 5 (Access denied); `filter-update-time.test.js` exits early. 146/147 unit
  checks pass; later native suites are not reached. Evidence: ignored
  `test-results/phase4a-full-verified.log`. An earlier sandbox-only run failed with
  EPERM and is separate evidence, not the extraction defect.
- **Affected files:** `package.json`, `README.md`.
- **Root cause:** Electron 44's npm entry lazily invokes its synchronous installer.
  `node --test` loads Electron indirectly in multiple parallel processes; each sees
  no binary after `npm ci`, then writes the same extraction destination concurrently.
- **Fix:** `pretest:unit` runs `npm run setup:electron` before the parallel unit runner.
  Standalone unit tests and the full `npm test` chain both use this serialized step.
  Patch: `tools/patches/BUG-042_electron_setup.py`.
- **Verification:** Fresh `npm ci` → `npm test` runs the serial `pretest:unit` setup
  before parallel imports; all 147 unit checks pass, with no competing installers.
  The run subsequently passed through accessibility 75/75 and inspector 10/10,
  then stopped at an unrelated private HTTPS `ERR_NETWORK_CHANGED` fixture load.
  That later environment failure does not reproduce the extraction defect.
  Log: `test-results/phase4a-clean-fixed.log`. Patch replay: 0 hunks applied.
  Final full rerun PASS, exit 0, 517 checks including HTTPS 14/14:
  `test-results/phase4a-final-full.log`. Earlier failing logs remain for review.
- **Fixing commit(s):** `5ff376a` (`fix: BUG-042 serialize clean-install Electron test setup`).

## BUG-041 — Intermittent Shield-panel focus geometry failure in the full suite at 100%

- **Severity:** Low until attributed (keyboard focus visibility; may be a test-timing flake)
- **Status:** Verified/Closed (2026-10-23; owner explicitly accepted the harness attribution)
- **2026-10-23 gate:** Controlled A/B in `test/open-bugs/focus.ts` reproduces
  outline solid → none on OS deactivation, with identical Shield control and
  geometry, then solid again with test-only CDP focus emulation while the window
  stays inactive. Native 100% accessibility suite 17/17. This proves the proposed
  mechanism, not the exact untraced historical failure. The owner then explicitly
  answered "Accept the harness attribution"; the reserved acceptance gate is met.
  Production focus behavior is unchanged. Suite/diagnostics commit: `167cdae`.
- **2026-10-11 BUG-052 follow-up:** BUG-052 proved that OS window deactivation alone
  turns this same compound ring/geometry assertion false (outline `none`, focus and
  geometry unchanged). This record's failure captured no outline or activation state,
  so the link is by mechanism, not by evidence. The BUG-052 harness fix (CDP focus
  emulation for the accessibility UI) removes that dependency for this check too, and
  the loop now also records `focusVisible`/`hasFocus`/window, UI and website focus and
  asserts the website view never holds focus. Close when the owner accepts the
  attribution; a recurrence would now name its control and rule activation out.
- **Discovered:** 2026-10-11, Claude Code session 20, second full `npm test` with Phase 3l
- **Environment/build:** Windows 11 Pro 10.0.26300 / Electron 44.7.0; `f09d054` plus
  uncommitted Phase 3l list controls
- **Reproduction:** Run `npm test`. The accessibility suite runs after 18 other suites.
- **Expected:** `shield: Tab and Shift+Tab contain focus` passes at every scale.
- **Actual/evidence:** At 100% scale: `FAIL [accessibility 1] shield: … AssertionError:
  focused control has a visible ring and scrolls into view` (false !== true). All other
  checks passed (14/15 at 100%, the other four scales were not reached). The old assertion
  did not name the control.
  - The same build passes standalone: `npm run test:accessibility` 75/75.
  - A loop of 10 standalone 100% runs (`out/test/accessibility/run.js --test-scale=1`)
    had 0 failures.
  - In this run's Shield panel the new Filter lists section is `hidden`, because the
    fixture shell has no updater, so it adds no focus targets.
  - The baseline full run on `152c9dc` and the targeted 75/75 run after BUG-038/039 also
    passed.
  - Not yet attributed to product code, the Phase 3l change, or test timing under load.
- **Affected files:** `test/accessibility/run.ts` (diagnostics); product cause unknown.
- **Root cause:** Unknown.
- **Fix:** None to product code. `tools/patches/BUG-041_focus_diagnostics.py` makes the
  assertion report the control index, id, rectangle, viewport height and outline style;
  the check itself is unchanged.
- **Verification:** With the diagnostics, the next three full `npm test` runs passed
  (exit 0: 507, then 508 with BUG-040, then 517 with the cookie opt-in), including
  accessibility 75/75 each time. A recurrence will now name the control. It stays
  Investigating until it is attributed or repeated full runs stay green.
- **Fixing commit(s):** Diagnostics only, in the Phase 3l implementation commit.

## BUG-040 — Saved permission Allows cannot be reviewed or revoked individually off-page

- **Severity:** Low (control gap; the default stays Block, and an Allow cannot be used
  unless its exact top/requesting origins are live)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, Claude Code session 20 code review of incoming `152c9dc`
- **Environment/build:** Windows 11 Pro 10.0.26300 / Electron 44.7.0; `152c9dc`
- **Reproduction:** Allow Camera for an embedded origin, such as a video widget on page A.
  Later the widget is removed or page A is no longer open. Open Site permissions on any page.
- **Expected:** The owner can see which origin pairs hold an Allow and revoke one of
  them without visiting the page that embedded it (AGENTS: origin-specific controls).
- **Actual/evidence:** `src/ui/permissions.ts` offers only `p.origins` (live frames of
  the active page). The status shows only `N allowed choice(s) in this profile`.
  `PermissionController.set()` refuses origins that are not live
  (`Permission page changed`). The only off-page route is **Block all permissions in
  this profile**, which removes every grant. Found by code reading; no runtime failure
  reproduced (the behavior is deterministic from the checks above).
- **Affected files:** `src/ui/permissions.ts`, `src/main/permissions.ts`, `src/main/browser-shell.ts`.
- **Root cause:** Revocation is bound to live-frame validation, which is correct for
  granting but unnecessary for revoking.
- **Fix:** Site permissions → **Allowed in this profile** lists every saved Allow (≤500,
  the store cap) as plain text with a per-entry **Block**. The new exact IPC
  `permission-revoke {top, origin, kind}` is accepted only while the Shield panel is
  open. It can only remove an existing choice and needs no live frame. Granting remains
  page-bound. `tools/patches/BUG-040_saved_permission_review.py`; regression
  `tools/patches/BUG-040_regression.py`.
- **Verification:**
  - Red: the new native regression timed out (`Timed out: BUG-040 off-page revoke`):
    no list existed.
  - Green: `npm run test:permissions` 12/12. A keyboard Enter on Block revokes an
    embedded Camera grant from a page without that frame; the file no longer contains
    it; a later real camera request in the re-embedded frame returns `NotAllowedError`;
    the other grant stays. Missing choices, extra fields, non-origins and a closed panel
    are refused.
  - Unit: the permission unit test (8/8) covers the exact revoke shape.
  - Accessibility: 75/75, including keyboard Block with visible focus recovery at
    five scales.
  - `test-results\permissions-grants.png` was visually inspected.
  - Full `npm test` PASS, exit 0, 508 checks.
- **Fixing commit(s):** `c9b8a0a` (`fix: BUG-040 review and revoke saved permission Allows off-page`).

## BUG-038 — New-tab Shield notice misstates list origin and offers absent list controls

- **Severity:** Low (truthfulness of protection text; blocking unaffected)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, Claude Code session 20 review of incoming `152c9dc`
- **Environment/build:** Windows 11 Pro 10.0.26300 / Electron 44.7.0; clean `152c9dc`
- **Reproduction:** (a) Normal window: check for list updates so that EasyList is downloaded,
  then open a new tab. (b) Open a private window and read its new-tab notice.
- **Expected:** The notice names the lists' real origin (bundled/downloaded). It offers
  manual or automatic list checks only in windows that have those controls.
- **Actual/evidence:** `src/ui/browser.ts` hard-codes "with the bundled … lists" and always
  says "Check lists manually or enable automatic daily checks". New red regressions:
  `npm run test:updates` fails with actual "…with the bundled EasyList + EasyPrivacy +
  Fanboy's Annoyance List lists (dated 2099-12-31, 2026-10-10). Check lists manually…"
  after a downloaded update. `npm run test:private` fails because the private notice
  offers list checks, although private windows hide the check and automatic-check controls.
- **Affected files:** `src/ui/browser.ts`; regressions in `test/updates/run.ts`, `test/private/run.ts`.
- **Root cause:** Text written for the bundled-only Phase 1b build was never updated for
  downloaded lists (Phase 2b) or private windows (Phase 3i).
- **Fix:** The notice lists each active list with its date and real origin, for example
  "EasyList 2099-12-31 (downloaded), EasyPrivacy 2026-10-10 (bundled)". Windows without a
  list updater say they keep the lists active when they opened and that list checks are
  in the normal window. `tools/patches/BUG-038-039_ui_truth.py`.
- **Verification:** Red regressions are recorded above. After the fix, `npm run test:updates`
  passes 5/5 and `npm run test:private` passes 12/12. `npm run test:shell` (26/26) and
  `npm run test:accessibility` (75/75) also pass. Typecheck, lint and build pass.
  The final full `npm test` passes, exit 0, 507 checks.
- **Fixing commit(s):** `f09d054` (`fix: BUG-038/039 truthful Shield notice and refused-command controls`).

## BUG-039 — Refused trusted-UI command leaves the unapplied choice displayed

- **Severity:** Medium (a control can show Allow while Block is in force, or the reverse)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, Claude Code session 20 review of incoming `152c9dc`
- **Environment/build:** Windows 11 Pro 10.0.26300 / Electron 44.7.0; clean `152c9dc`
- **Reproduction:** Fill a normal profile with the 500 allowed permission choices it can
  hold. Open a top page, open Site permissions and choose Allow for Camera.
- **Expected:** The main process refuses the choice. The panel reports the failure and
  shows the actual state, Block.
- **Actual/evidence:** `command()` in `src/ui/browser.ts` only writes "Browser command
  failed." and does not re-render. Every select/checkbox keeps the value the user picked
  until some unrelated state publication arrives. New red regression in
  `npm run test:permissions`: main logs `Permission choice limit reached`; the store still
  holds 500 grants and none for the page, yet `#permission-camera` stays `'allow'`
  (expected `'block'`). The same path applies to Shield mode, automatic checks,
  download Ask and the search provider whenever main refuses the command.
- **Affected files:** `src/ui/browser.ts`; regression in `test/permissions/run.ts`.
- **Root cause:** Failure handling never restores controls from the last authoritative state.
- **Fix:** A refused command re-renders the last authoritative state, then shows the
  failure message. Main-process validation is unchanged.
  `tools/patches/BUG-038-039_ui_truth.py`.
- **Verification:** After the fix, `npm run test:permissions` passes 11/11, including the new
  refused-choice regression (control shows `block`, message kept, store unchanged).
  Shell 26/26, accessibility 75/75, typecheck, lint and build pass. The new Filter lists
  refusals exercise the same path (`npm run test:lists` 8/8). The final full `npm test`
  passes, exit 0, 507 checks.
- **Fixing commit(s):** `f09d054` (`fix: BUG-038/039 truthful Shield notice and refused-command controls`).

## BUG-034 — Permission UI module missing from trusted asset allowlist

- **Severity:** Medium (trusted browser renderer fails to initialize)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, native permission milestone verification
- **Environment/build:** Windows 11 / Electron 44.7.0; uncommitted permission controls on `8cfc597`
- **Reproduction:** Load the shell with browser.js importing permissions.js, then open
  Site permissions and focus the Camera choice.
- **Expected:** Trusted permission module and stylesheet load through the bounded UI protocol.
- **Actual/evidence:** `uiAsset()` has no new asset entries; module import gets 404 and
  the renderer never initializes. Native focus script fails because no choice exists.
- **Affected files:** `src/main/ui-protocol.ts`, permission UI and native regression.
- **Root cause:** New renderer import/stylesheet were added without the explicit asset map.
- **Fix:** Add only the two known assets to the existing restricted map; retain CSP,
  host/path/credentials/query restrictions and remote-session separation.
- **Verification:** Asset unit regression checks exact paths and rejects query/path
  escapes; native permission suite 10/10 and five-scale accessibility 75/75 PASS.
  Typecheck/lint/build and full `npm test` PASS, exit 0, 489 checks.
- **Fixing commit(s):** `8e19c5f` (`feat: add origin-scoped site permission controls`).

## BUG-035 — Permission file read limit smaller than a valid bounded set

- **Severity:** Low (persistence of unusually long canonical origin choices)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, permission storage review
- **Environment/build:** Windows 11 / Node 24.19.0; uncommitted permission controls on `8cfc597`
- **Reproduction:** Store 500 valid choices with two long canonical origins each,
  then reopen the resulting JSON. A valid bounded set can exceed 1 MiB.
- **Expected:** Every set accepted by the schema/count/origin limits survives a save/reload.
- **Actual/evidence:** The writer's maximum valid set exceeds the initial 1 MiB reader
  limit; reopening treats that valid output as oversized and defaults to Block.
- **Affected files:** `src/main/permission-store.ts`, permission unit regression.
- **Root cause:** Count/origin limits and serialized-file limit were chosen independently.
- **Fix:** Bound reads to 4 MiB, covering 500 pairs of 2048-character canonical origins
  plus JSON overhead, while retaining strict count/type/origin validation.
- **Verification:** Permission unit suite 8/8 PASS, including a >1 MiB valid set,
  revoke/save/reopen with all remaining grants intact. Native permissions 10/10,
  typecheck/lint/build and full `npm test` PASS, exit 0, 489 checks.
- **Fixing commit(s):** `8e19c5f` (`feat: add origin-scoped site permission controls`).

## BUG-036 — Permission state throws during renderer crash/fullscreen cleanup

- **Severity:** Medium (crash/fullscreen recovery can fail to publish browser state)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, full permission-milestone media suite
- **Environment/build:** Windows 11 / Electron 44.7.0; uncommitted permission controls on `8cfc597`
- **Reproduction:** Enter page fullscreen, crash its renderer and let fullscreen leave
  publish shell state; also inspect permission state immediately after a renderer crash.
- **Expected:** An unavailable frame produces no eligible origins, denies choices and
  allows shell/crash/fullscreen cleanup to complete.
- **Actual/evidence:** Full `npm test` exited 1 in media crash coverage with
  `Render frame was disposed before WebFrameMain could be accessed`, from
  `PermissionController.state()` through fullscreen leave publication.
- **Affected files:** `src/main/permissions.ts`, native permission/media regressions.
- **Root cause:** `mainFrame.origin` was accessed without guarding disposed-frame errors.
- **Fix:** Guard top-origin reads and ambiguous-frame traversal; unavailable contexts
  publish empty origins/top and deny requests or choice changes until navigation recovers.
- **Verification:** Native forced-renderer crash publishes empty context, refuses a
  stale choice and recovers grants on owned navigation; permissions 10/10 and media
  fullscreen/crash cleanup 13/13 PASS. Typecheck/lint/build and full `npm test` PASS,
  exit 0, 489 checks. Physical power events and packaged behavior remain unverified.
- **Fixing commit(s):** `8e19c5f` (`feat: add origin-scoped site permission controls`).

## BUG-037 — Collapsed permission choices remain in focus inventory

- **Severity:** Medium (keyboard focus restoration can target collapsed controls)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, permission accessibility checks at 100% scale
- **Environment/build:** Windows 11 / Electron 44.7.0; uncommitted permission controls on `8cfc597`
- **Reproduction:** Open Shield with Site permissions collapsed; enumerate focusable
  controls by DOM rectangles, then Tab past its summary.
- **Expected:** Collapsed choices are absent from the focus/geometry inventory.
- **Actual/evidence:** Even after adding the summary to the test inventory, expected
  control 4 was the hidden origin selector while native focus moved to the inspector.
  Chromium exposes its rectangles inside the closed native details subtree, so the
  existing focus-recovery code could select an invisible choice.
- **Affected files:** `src/ui/permissions.css`, accessibility keyboard regressions.
- **Root cause:** Closed-details layout rectangles do not establish keyboard visibility.
- **Fix:** Explicitly display:none all non-summary direct children while closed;
  retain native summary operation and expanded layout.
- **Verification:** Accessibility 75/75 PASS at 100/125/150/175/200% scale, including
  collapsed summary order and expanded keyboard grant/revoke/focus containment.
  Typecheck/lint/build and full `npm test` PASS, exit 0, 489 checks. Manual screen
  readers/mixed-monitor DPI remain NOT RUN.
- **Fixing commit(s):** `8e19c5f` (`feat: add origin-scoped site permission controls`).

## BUG-033 — Successful list checks report their start time as completion

- **Severity:** Low (update-status accuracy)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, scheduled-update inspection
- **Environment/build:** Windows 11 / Electron 44.7.0; incoming `1d878af`
- **Reproduction:** Start a successful list check and let download/parsing take time;
  compare the completed state's `checkedAt` with completion time.
- **Expected:** Last checked records the finished check, and updatedAt the saved set.
- **Actual/evidence:** `FilterUpdater.check()` captures `now` before any downloads and
  reuses it for successful `checkedAt` and saved-set timestamps. Failure uses completion.
- **Affected files:** `src/main/shield/filter-updates.ts`, update unit regressions.
- **Root cause:** Timestamp snapshot occurs at the beginning of the operation.
- **Fix:** Timestamp successful checks when downloads/validation finish and the saved
  set after worker parsing; scheduler history records operation completion separately.
- **Verification:** New deterministic regression advances time through actual bundled
  list downloads and worker parsing, proving unchanged/updated completion timestamps.
  Targeted unit suite 23/23, native scheduled suite 7/7, typecheck/lint/build PASS;
  full `npm test` PASS, exit 0, 466 checks. Power events are simulated; physical
  suspend/resume and packaged verification NOT RUN.
- **Fixing commit(s):** `cba0e93` (`feat: add opt-in scheduled Shield updates`).

## BUG-032 — Tab close resolves before overlapping window Stay completes

- **Severity:** Medium (immediate repeated window close can be lost)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, full private-window milestone regression
- **Environment/build:** Windows 11 / Electron 44.7.0; incoming `af3d979` plus private controls
- **Reproduction:** Overlap a tab close and native window close, choose Stay; immediately
  overlap another tab/window close with Leave.
- **Expected:** The first close command completes after window cancellation settles;
  the subsequent Leave destroys the tab/window without creating a replacement tab.
- **Actual/evidence:** Full `npm test` exits 1 in `test:beforeunload`: timed out at
  `tab close and window close Leave`. Trace proves prompt 53 chose Leave, native
  completion was true and contents were destroyed, but the window stayed alive.
  A standalone rerun passes, establishing an intermittent window-level race.
- **Affected files:** `src/main/browser-shell.ts`, `test/beforeunload/run.ts`.
- **Root cause:** The tab command can settle while the overlapping `closeAll()`
  continuation still owns `closing`; an immediate window-close event is ignored.
- **Fix:** Track the window-close promise and join it before resolving overlapping
  tab close commands. Strengthen the regression by removing the renderer round-trip
  between completed Stay and immediate Leave; no timing delay or forced close added.
- **Verification:** Full-suite failure and passing standalone comparison recorded;
  fixed typecheck/lint/build PASS. Strengthened native suite 5/5; ten consecutive
  launches PASS (240 immediate tab Stay→Leave cycles plus window races per run).
  Final full `npm test` PASS, exit 0, 451 checks. Manual prompt appearance NOT RUN.
- **Fixing commit(s):** `054e971`.

## BUG-031 — Private disposal retains request/download handlers and site exceptions

- **Severity:** Medium (private lifecycle retention in process memory)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, private-window implementation inspection
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; incoming `af3d979`
- **Reproduction:** Create a private fixture profile, add one site exception, call
  `disposePrivateProfile()` with no live contents; inspect handlers/exceptions/registry.
- **Expected:** Retired session has no app request/download listeners or site exceptions.
- **Actual/evidence:** Native baseline exits 1: `download handlers=1 exceptions=1
  pipelineInstalled=true`; the handler-count assertion fails (1 versus 0).
- **Affected files:** `src/main/profiles.ts`, `downloads.ts`, `shield/pipeline.ts`,
  `shield/exceptions.ts`; new private-window regression.
- **Root cause:** Storage clearing alone did not unregister app session handlers.
  Electron retains in-memory sessions until process exit, keeping those references alive.
- **Fix:** Wait for all private session contents to be destroyed, keep Shield active
  through storage/cache clearing, then unregister download handlers/request hooks and
  clear records/exceptions/observers. A real request during cleanup stays blocked.
  Final app exit waits for this cleanup. Never reuse retired private partitions.
- **Verification:** Native baseline changes to `download handlers=0 exceptions=0
  pipelineInstalled=false`, exit 0. New private regression PASS 12/12 including
  actual storage removal, protected cleanup request and six repeated destruction cycles.
  Typecheck/lint/build and final full `npm test` PASS, exit 0, 451 checks.
- **Fixing commit(s):** `054e971`.

## BUG-030 — Raw performance samples fail type-aware lint

- **Severity:** Low (verification tooling; browsing unaffected).
- **Status:** Verified/Closed
- **Discovered:** 2026-10-11, Codex session baseline.
- **Environment/build:** Windows 11 / Node 24.19.0 / TypeScript 6.0.3; incoming `7e994dc`.
- **Reproduction:** Run `npm run lint` in the clean incoming tree.
- **Expected:** The benchmark passes the required type-aware lint gate.
- **Actual:** Two unsafe-call/member-access errors at `test/perf/run.ts:277`.
- **Evidence:** Baseline lint exit 1; `Object.entries(s)` yields an untyped value.
- **Affected files:** `test/perf/run.ts`, `tools/patches/BUG-030_perf_sample_types.py`.
- **Root cause:** `LoadSample` has named numeric fields but no index signature; the generic entries overload loses their numeric type.
- **Fix:** Enumerate the four known field names as a typed tuple and round the indexed numeric values.
- **Verification:** Incoming full `npm test` PASS (418 checks); fixed source typecheck/lint/build PASS. Reduced `npm run bench:runtime -- --rounds=2 --decision-passes=20 --init-samples=1` PASS with every timed load protected, audio unchanged and raw samples emitted. Final full HTTPS milestone rerun PASS, exit 0 (433 checks), after one known BUG-004 failure.
- **Fixing commit(s):** `d663cab`.

## BUG-029 — Forced-colors selected tab text becomes unreadable

- **Severity:** Medium (visible active-tab identity).
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Codex Phase 3e visual QA of the new forced-colors stylesheet.
- **Environment/build:** Windows 11 Pro / Electron 44.7.0; `b5bbbfa` plus Phase 3e styles; Chromium emulated forced colors.
- **Reproduction:** Activate forced colors in the isolated accessibility renderer and inspect the selected tab.
- **Expected:** Selected tab label contrasts with its own background.
- **Actual:** HighlightText paints over the button's forced ButtonFace backing, creating unreadable white bars on the selected tab.
- **Evidence:** UI-only `test-results/accessibility-1-shield-contrast.png` was visually inspected; automated panel contrast alone missed the tab backing.
- **Affected files:** new `src/ui/accessibility.css`, `test/accessibility/run.ts`.
- **Root cause:** Chromium's forced-color native-button text backing paints ButtonFace underneath HighlightText. Computed foreground/background can differ even while the label paints unreadably.
- **Fix:** Explicit Highlight/HighlightText pair and narrowly scoped `forced-color-adjust: none` on selected tab buttons, preserving the user's system colors while suppressing the conflicting backing.
- **Verification:** Automated PASS: actual selected-control painted-background pixel coverage and computed contrast at all five device scales; 100% and 200% contrast captures visually inspected and labels legible. Typecheck/lint/build and final full `npm test` PASS (398 checks). Actual Windows contrast-theme manual test remains NOT RUN.
- **Fixing commit(s):** `03d892c`.

## BUG-028 — Open Shield panel stays offscreen after narrowing window

- **Severity:** Medium (controls inaccessible).
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Codex Phase 3e native resize regression.
- **Environment/build:** Windows 11 Pro / Electron 44.7.0; base `b5bbbfa`.
- **Reproduction:** Open Shield at 1280×700 content size; resize the still-open window to 640×400.
- **Expected:** Panel remains horizontally and vertically reachable.
- **Actual:** Its saved left position extends the panel beyond the right edge.
- **Evidence:** Native `test/accessibility/run.ts` probe fails the existing-open-panel bounds assertion on unmodified source.
- **Affected files:** `src/ui/browser.ts`, new `src/ui/accessibility.ts`, accessibility suite.
- **Root cause:** Panel position is computed only on opening; resize does not clamp it again.
- **Fix:** Recompute and clamp from the trigger on UI resize.
- **Verification:** Automated PASS: large-to-small already-open resize at all five device scales; all panels fit both 640×400 content and outer-window sizes, and last controls scroll into view. Final full `npm test` PASS (398 checks).
- **Fixing commit(s):** `03d892c`.

## BUG-027 — Browser tab roles and arrow-key focus are missing

- **Severity:** Medium (keyboard/assistive-technology navigation).
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Codex Phase 3e native keyboard probe.
- **Environment/build:** Windows 11 Pro / Electron 44.7.0; base `b5bbbfa`.
- **Reproduction:** Inspect browser tabs, focus a tab, and press Left/Right/Home/End.
- **Expected:** The focusable activation button carries the tab role/selected state; keys move focus without loading another website.
- **Actual:** Role/selected state is on a nonfocusable div containing two buttons; no arrow handler exists.
- **Evidence:** Native accessibility regression expects `BUTTON` for `[role=tab]`, observes `DIV`; static inspection confirms absent keys.
- **Affected files:** `src/ui/browser.ts`, new `src/ui/accessibility.ts`, accessibility suite.
- **Root cause:** Roles were assigned to presentation wrappers and ordinary tabbing substituted for tab-list keyboard navigation.
- **Fix:** Focusable tab buttons, roving tabindex, manual arrow/Home/End focus and descriptive close names.
- **Verification:** Automated PASS: native arrow/Home/End focus does not activate, Enter/Space do; selected state/close names and Chromium accessibility-tree tab roles verified at five scales. Final full `npm test` PASS (398 checks). Screen-reader/native-view integration remains manual NOT RUN.
- **Fixing commit(s):** `03d892c`.

## BUG-026 — Panels lose keyboard focus containment and return

- **Severity:** Medium (keyboard accessibility).
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Codex Phase 3e native keyboard regression.
- **Environment/build:** Windows 11 Pro / Electron 44.7.0; base `b5bbbfa`.
- **Reproduction:** Open each of Shield/Downloads/Bookmarks/History/Find; focus the last enabled visible control and press Tab; close a panel while focused inside it.
- **Expected:** Tab/Shift+Tab stay in the panel, with Escape/close returning to a visible browser control.
- **Actual:** Tab exits every panel. Closed/removed controls have no general focus-return or recovery mechanism; Find separately focuses the page.
- **Evidence:** All five native containment regressions fail on unmodified source. Renderer only handles focus on opening, with no general close/removed-row recovery.
- **Affected files:** `src/ui/browser.ts`, `index.html`, new `src/ui/accessibility.ts`, `src/main/browser-shell.ts`, accessibility suite.
- **Root cause:** Independent opening-only focus handlers; no shared panel focus lifecycle.
- **Fix:** Shared focus handling captures ancestry before rows disappear, adds explicit Shield close, Escape/Tab/Shift+Tab, visible-control recovery and F6/address escape route. Find now returns to its toolbar control consistently with other panels.
- **Verification:** Automated PASS: complete native keyboard order, forward/reverse wrapping, visible focus rings/scroll, Escape and every close button return, Ask checkbox, import confirmation/cancel/removal and history cancellation recovery, F6/Ctrl+L at five scales. Final full `npm test` PASS (398 checks); started audio/document and Shield unchanged. Screen-reader manual verification remains NOT RUN.
- **Fixing commit(s):** `03d892c`.

## BUG-025 — Late command responses overwrite newer browser UI state

- **Severity:** Medium (controls can remain incorrectly disabled)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Codex Phase 3c bounded UI-state timing probe.
- **Environment/build:** Windows 11 Pro 10.0.26300 / Electron 44.7.0; base `0741643` plus import and persistence-notice fixes.
- **Reproduction:** Cancel a native bookmark picker rapidly; allow its earlier choose-command response to arrive after the newer idle state event. Inspect Import's rendered availability.
- **Expected:** Newer authoritative UI state stays idle with the picker button enabled.
- **Actual:** Main is `idle`; rendered Import is disabled with `Choose a bookmark HTML export.` for at least 15 seconds.
- **Evidence:** `npm run test:import` timed out even after the harness waited for the rendered button, printing main `idle` and UI `{disabled:true, detail:'Choose a bookmark HTML export.'}`. The earlier full run's immediate-click timeout was initially attributed to harness timing; this later bounded evidence establishes an app race.
- **Affected files:** `src/main/browser-shell.ts`, `src/shared/browser.ts`, `src/ui/browser.ts`, `test/import/run.ts`.
- **Root cause:** State events and IPC responses share no ordering; the renderer unconditionally renders an older response after a newer event.
- **Fix:** Main supplies monotonically increasing per-window snapshot revisions; the renderer rejects older state events/responses and still permits equal-revision local redraws.
- **Verification:** Automated PASS: a deliberately delayed choose response arrives after cancellation and cannot disable Import or resurrect its preview. The actual renderer remains idle/enabled. Standalone `npm run test:import` (15 checks), typecheck/lint/build and the final full `npm test` pass (104 unit plus all browser suites).
- **Fixing commit(s):** `917a1d9`.

## BUG-024 — Bookmark panel misreports persistence when history is read-only

- **Severity:** Low (misleading persistence status)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Codex Phase 3c final review and native-window regression.
- **Environment/build:** Windows 11 Pro 10.0.26300 / Electron 44.7.0; base `0741643` plus import implementation. The combined notice predates import.
- **Reproduction:** Open a normal fixture profile with writable bookmarks and newer-schema/read-only history, then inspect the Bookmarks panel's saving notice.
- **Expected:** Bookmarks report their own persistence; History separately reports that visits are not saved.
- **Actual:** Bookmarks says "Not saved: changes last for this run only" even though bookmarks and confirmed imports save successfully.
- **Evidence:** `npm run test:import` failed the native UI's expected `Saved for this profile.` prefix; actual text was the combined library failure plus the history notice.
- **Affected files:** `src/shared/browser.ts`, `src/main/browser-shell.ts`, `src/ui/browser.ts`, `test/import/run.ts`.
- **Root cause:** Both panel notices reuse `library.saved`, which requires both independent stores to persist.
- **Fix:** Separate `bookmarksSaved` and `historySaved` fields drive each panel's own saving message; the combined status remains available for aggregate use.
- **Verification:** Automated PASS: with read-only history and writable bookmarks, the real Bookmarks notice starts `Saved for this profile.` while History says `Not saved:`; import remains available. Standalone import checks (15), typecheck/lint/build and final full `npm test` pass.
- **Fixing commit(s):** `917a1d9`.

## BUG-023 — Read-only history incorrectly disables bookmark import

- **Severity:** Low (normal-profile import availability)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Codex Phase 3c real-window regression.
- **Environment/build:** Windows 11 Pro 10.0.26300 / Electron 44.7.0; base `0741643` plus import implementation.
- **Reproduction:** Open a normal fixture profile with writable bookmarks and a history file from a newer schema; open Bookmarks and inspect Import bookmark HTML.
- **Expected:** The healthy bookmark store allows import; the newer history file stays untouched.
- **Actual:** The import button is disabled although BookmarkImporter can save to that bookmark store.
- **Evidence:** `npm run test:import` failed `true !== false` on the native window's import-button disabled property; `library.saved` was false due only to read-only history.
- **Affected files:** `src/ui/browser.ts`, `src/shared/browser.ts`, `src/main/bookmark-import.ts`, `test/import/run.ts`.
- **Root cause:** The button uses combined bookmark/history persistence rather than import-specific bookmark persistence.
- **Fix:** Separate `canChoose` state derives from bookmark-store persistence; the trusted UI uses it independently of combined library/history state.
- **Verification:** Automated PASS: actual import-button availability and worker preview preparation with writable bookmarks and read-only history. Standalone `npm run test:import` (15 checks), typecheck/lint/build and final full `npm test` after clean `npm ci` pass (104 unit plus all browser suites).
- **Fixing commit(s):** `917a1d9`.

## BUG-022 — Fullscreen owner destruction reads dead website contents

- **Severity:** Medium (uncaught lifecycle exception)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Codex Phase 3b direct-destruction regression
- **Environment/build:** Windows 11 Pro, Electron 44.7.0; `c68b48b` plus fullscreen implementation.
- **Reproduction:** Enter page fullscreen, then directly close its WebContents instead of using the normal tab-close command.
- **Expected:** Drop tab ownership, exit fullscreen and dispose listeners without reading destroyed contents.
- **Actual:** `TypeError: Object has been destroyed` in `isFreshTab`, triggered by native fullscreen exit layout before tab removal.
- **Evidence:** `npm run test:media` failed at direct owner destruction after eleven earlier checks passed; stack goes through FullscreenController's destroyed handler and TabManager.layout.
- **Affected files:** `src/main/tabs.ts`, `src/main/fullscreen.ts`, `test/media/run.ts`.
- **Root cause:** Fullscreen cleanup registered its destroyed listener before TabManager's ownership-removal listener; leaving native fullscreen synchronously causes resize/publication.
- **Fix:** Register fullscreen tracking after the tab's destroyed ownership handler, while still attaching before any navigation. Removal then precedes fullscreen callbacks.
- **Verification:** Automated PASS: real owner destruction and renderer crash restore controls/bounds without exception; ten create/close cycles leave no fullscreen handlers or owner gates. `npm run test:media` (13/13) and full `npm test` pass on Windows.
- **Fixing commit(s):** `be10079`.

## BUG-021 — Upstream: denied fullscreen promises remain pending

- **Severity:** Low (page API compatibility; denial still prevents window takeover)
- **Status:** Blocked
- **Later 2026-10-26 Electron 45 recheck:** On 45.0.0, hidden/trusted-UI/child promises all remain `pending` after >=1.3 s while native/DOM fullscreen stays denied. Observation-only media probe 13/13 PASS (`test-results/electron45-final-fullscreen.log`); source and remaining-bug native denial checks also PASS. Preserve technical Blocked status and the owner's personal-use acceptance. No permission weakening or page API shim.
- **2026-10-26 recheck:** Full-source media 13/13 PASS; separate observation-only media probe 13/13 PASS, with hidden/trusted-UI/child promises still pending after >=1.3 s and denial intact (`test-results/catchup-2026-10-26-fullscreen.log`). Upstream #37719 still closed as not planned. Preserve the October 25 personal-use acceptance and technical Blocked status; recheck settlement during the planned Electron migration.
- **2026-10-25 recheck/disposition:** Current source, Electron 44.9.3: observation-only media probe again reports hidden/UI/child requests `pending` after at least 1.3 s while fullscreen stays denied; 13/13 media checks PASS, exit 0 (`test-results/bug021-1025-probe.log`). Upstream #37719 remains closed as not planned, checked live. Owner explicitly accepts this documented limitation for personal use: it no longer blocks that release, while this technical upstream entry stays Blocked. No page API replacement or permission weakening; recheck during the Electron 45 migration.
- **2026-10-23 recheck (`9e25c0d`, Electron 44.9.3):** An observation-only copy of the existing native media fixture retains policy/assertions and adds one second before reading each existing denial result. Hidden page, trusted UI and child-frame results are all `pending` after at least 1.3 s, with fullscreen still denied; all 13 media checks PASS. `test-results/bug021-current-probe.log`, generator `bug021-probe.py`. Upstream issue #37719 was read live and remains closed as not planned. No permission weakening or runtime change; status unchanged.
- **Discovered:** 2026-10-10, Codex Phase 3b negative permission checks
- **Environment/build:** Windows 11 Pro, Electron 44.7.0; `c68b48b` plus controlled fullscreen implementation.
- **Reproduction:** From a hidden website or trusted UI renderer, call `requestFullscreen()` with a test gesture while the synchronous session permission handler returns false; observe its returned promise.
- **Expected:** Denial rejects the promise and fires fullscreenerror.
- **Actual:** No native/DOM fullscreen occurs, but the promise remains pending. A test that awaited it timed out after 8 seconds; later fullscreen requests from that renderer can also stall until navigation/reload.
- **Evidence:** Hidden fixture result stayed `pending` and native/page fullscreen stayed off. Trusted UI request also exceeded the bounded renderer wait. This matches [Electron issue #37719](https://github.com/electron/electron/issues/37719), closed upstream as not planned.
- **Affected files:** Electron runtime; `src/main/permissions.ts`, `test/media/run.ts` negative checks.
- **Root cause:** Upstream permission-denial handling does not settle the Fullscreen API promise.
- **Fix:** No safe app-level API fix claimed. Keep synchronous default-deny handlers, bound tests, and assert native/DOM state and owner gates without awaiting the denied promise. Do not replace website APIs or weaken denial to make tests pass.
- **Verification:** Real Electron denial/pending behavior reproduced. Final `npm test` passes hidden-tab, UI and embedded-frame denial checks against actual native/DOM state and owner gates without awaiting the pending promise. This compatibility limit remains Blocked until runtime behavior changes.
- **Fixing commit(s):** None; upstream limitation.

## BUG-020 — HTML fullscreen keeps the normal toolbar/page inset

- **Severity:** Medium
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Codex Phase 3b runtime probe
- **Environment/build:** Windows 11 Pro, Electron 44.7.0; `c68b48b` plus a test-only probe.
- **Reproduction:** Open the local media fixture in BrowserShell; user-activate `document.body.requestFullscreen()`.
- **Expected:** Page fullscreen gets a dedicated layout with a trusted origin/exit strip; normal browser controls return on exit.
- **Actual:** Native and DOM fullscreen become true, but the website retains its normal 132px inset and the full toolbar.
- **Evidence:** Probe printed native/page `true`, content 1440×900 and website bounds `{x:0,y:132,width:1440,height:768}`; its fullscreen layout assertion failed.
- **Affected files:** `src/main/tabs.ts`, `src/main/browser-shell.ts`, `src/main/permissions.ts`, trusted UI; new fullscreen controller and media tests.
- **Root cause:** There is no app handling for HTML fullscreen events or a fullscreen-specific view layout.
- **Fix:** FullscreenController owns native/page state and lifecycle. Active top-frame permissions, controlled resize and a 40px trusted origin/Exit strip replace the normal 132px chrome inset during page fullscreen. Escape uses a fixed isolated-world DOM exit; browser state is reclaimed immediately.
- **Verification:** Automated PASS: actual UI/page native bounds, origin, Exit/Escape, F11/maximized restoration, tab switch/navigation/popup close, private teardown and playing VP8/Opus/PCM. Separate strip and video captures inspected. `npm run test:media` (13/13) and full `npm test` pass; composed native appearance/DPI remain NOT RUN.
- **Fixing commit(s):** `be10079`.

## BUG-019 — Toolbar panel buttons overflow the minimum-width window

- **Severity:** Medium (controls become unreachable)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Codex Phase 3a minimum-window check
- **Environment/build:** Windows 11 Pro, Electron 44.7.0; base `d450e0d` plus page tools.
- **Reproduction:** Use normal-profile bookmarks/history, Balanced EasyList + EasyPrivacy labels and a live HTTP page; resize to 640px content width.
- **Expected:** Shield, Downloads, Bookmarks, History and Find / Zoom buttons stay visible and reachable.
- **Actual:** The row extends beyond the right edge; the new panel button is unreachable.
- **Evidence:** Real Electron element bounds assertion failed; UI-only minimum-window capture inspected.
- **Affected files:** `src/ui/browser.css`, `src/ui/browser.ts`, `test/page-tools/run.ts`.
- **Root cause:** Long security/Shield labels and nonshrinking buttons exceed the available row width.
- **Fix:** Bound and truncate labels below 800px, keep full Shield text in its tooltip/accessibility text, flex the real URL and keep buttons reachable. Remove the hidden welcome layout while a panel overlays a page to avoid needless document scrolling.
- **Verification:** Automated PASS: all five toolbar panel buttons fit inside 640px; panel fits 640×400 and focus scrolls Reset into view. UI-only capture inspected; eight page-tools checks and full suite pass. Manual DPI remains NOT RUN.
- **Fixing commit(s):** `4c32d82`.

## BUG-018 — Repeated Ctrl+F unexpectedly advances the current match

- **Severity:** Low
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Codex Phase 3a development
- **Environment/build:** Windows 11 Pro, Electron 44.7.0; base `d450e0d` plus uncommitted page tools.
- **Reproduction:** Find `horizon` in the page-tools fixture, move to match 4 of 4, press Ctrl+F again.
- **Expected:** Focus/select the query and retain the current match.
- **Actual:** The match advances to 1 of 4.
- **Evidence:** Real Electron regression failed `1 !== 4` in `npm run test:page-tools`.
- **Affected files:** `src/main/browser-shell.ts`, `test/page-tools/run.ts`.
- **Root cause:** Every open-panel command called next-match, even if the panel was already open.
- **Fix:** Resume the remembered query only when opening a closed panel. Repeated Ctrl+F only focuses/selects the field.
- **Verification:** Automated PASS: real Ctrl+F regression retains match 4 of 4; eight page-tools checks and full `npm test` pass (93 unit plus all existing suites).
- **Fixing commit(s):** `4c32d82`.

## BUG-017 — Restoring a page with native autoplay policy still starts muted video

- **Severity:** Medium (media lifecycle; automatic restart playback)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Codex Phase 2d restore development
- **Environment/build:** Windows 11 Pro, Electron 44.7.0; base `3fb45a9` plus uncommitted restore implementation.
- **Reproduction:** Restore a tab using `autoplayPolicy: 'document-user-activation-required'`;
  create audio, unmuted video and muted video elements and call `play()` without a gesture.
- **Expected:** Restart does not automatically start any media.
- **Actual:** Audio and unmuted video reject with `NotAllowedError`; muted video plays.
- **Evidence:** `npm run test:restore` failed with actual
  `[NotAllowedError, NotAllowedError, played]` versus three expected rejections.
  Chromium's `AutoplayPolicy::IsEligibleForAutoplayMuted` explicitly permits muted video.
- **Affected files:** `src/main/tabs.ts`, `src/main/browser-shell.ts`, `src/ui/browser.ts`,
  `src/ui/index.html`, `src/shared/browser.ts`, `test/restore/run.ts`.
- **Root cause:** Native autoplay policy is an audible-playback guard, not a universal
  prohibition of media startup. This is an upstream behavior requiring an app safeguard.
- **Fix:** Restore tab metadata without navigation, including the selected tab. Show
  **Open saved tab**; selecting another saved tab or clicking that button explicitly
  opens it. Retain native activation policy for audible media. After explicit opening,
  Chromium may permit muted playback; the UI explains that opening loads the website.
  Closing the window never wakes dormant tabs.
- **Verification:** Automated PASS: six restore storage tests, nine real-window restore
  checks and six production launch/restart checks in full `npm test` (92 unit,
  87 spike, 26 shell, 13 downloads, 12 Strict, 5 preferences, 5 updates, 7 library).
  Restart requests no saved websites; explicit opening loads one protected page;
  muted native playback remains allowed only after that opening. Final review keeps
  dormant successors unloaded when a neighboring tab is closed. UI-only ready/recovery
  captures inspected; manual native dialogs/DPI and real video codecs are NOT RUN.
- **Fixing commit(s):** `1a3adbb`.

## BUG-016 — Electron suites lose input and frames when Windows reports their window occluded

- **Severity:** Medium (test reliability; failed `npm test` 3 of 3 full runs in Session 6)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Session 6 (Claude Code) baseline, Strict suite
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; HEAD `5532edf`;
  suites run unattended on the owner's live desktop.
- **Reproduction:** `npm test` (full chain). Strict failed with `Timed out: load new-strict`.
  Standalone `npm run test:strict` passed 6/6, and downloads→Strict passed once.
- **Expected:** The synthetic click on the fixture's popup button opens a protected popup tab.
- **Actual:** The click never reached the page. Three sends all lost. The timeout was
  mislabelled: `stage` still named the previous load step.
- **Evidence:** Diagnostics added by the fix: page `visibilityState: "hidden"` with
  `hasFocus: true`, button hit-testable, window visible/focused/not minimized, tab view
  visible and topmost. The UI view and every other tab were also `hidden`. Hiding and
  re-showing the view did not help, and the state persisted for 2 s. No session lock
  (no LogonUI), display timeout 30 min, last real input about 2 min earlier, no leftover
  Electron processes. The whole native window was treated as occluded.
- **Affected files:** `test/strict/run.ts`, `test/spike/run.ts`, `test/shell/run.ts`,
  `test/downloads/run.ts`, new `test/harness.ts`.
- **Root cause:** Chromium's native window occlusion calculation hides every view of a
  window it computes as covered on the desktop. Hidden pages drop input and produce no
  frames (also the cause of BUG-014). Product view-visibility logic is not implicated:
  the window-level state affected the UI view too, and per-view re-toggling had no effect.
- **Fix:** Test-only `disableNativeOcclusionForTests()` (`disable-features=CalculateNativeWinOcclusion`,
  `disable-backgrounding-occluded-windows`) in all four Electron suites. The Strict popup
  step now waits for a visible, hit-testable button, proves click delivery, resends only
  if the page recorded no click (so a second popup cannot open) and prints window/page
  diagnostics on failure. Production keeps Chromium's default; no sandbox, isolation,
  web-security or TLS setting changes. `tools/patches/BUG-016_strict_popup_click.py`.
- **Verification:** Automated PASS: two consecutive full `npm test` runs (35 unit, 87 spike,
  26 shell, 13 downloads, 12 Strict each), click delivered on the first send, all
  screenshots captured. Before the switch: 3 of 3 full runs failed at this step.
- **Remaining:** Whether occlusion misfires for real users while VOID HORIZON is in front
  is unknown. If a user reports a visible but unresponsive page, check this first.
- **Fixing commit(s):** `1ee90b0`.

## BUG-015 — Download redirect check races a fixed 900 ms delay

- **Severity:** Low (test reliability; protection held)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Session 6, full `npm test` after the BUG-014 change
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; HEAD `5532edf`
- **Reproduction:** Full `npm test`. Downloads failed after 8 PASS with
  `ok(seen.some((request) => request.endsWith('/redirect')))`.
- **Expected:** The check observes the first hop at the server and Shield blocking the
  `ads.localhost` redirect target.
- **Actual:** After `delay(900)` the server had not yet seen `/redirect`. The negative check
  (no `ads.localhost` request) still held. The failure was reported as `Failure during startup`
  because the stage label was never advanced.
- **Affected files:** `test/downloads/run.ts`
- **Root cause:** Fixed sleep instead of waiting for an event; slower under full-suite load.
- **Fix:** A pipeline observer waits for Shield's actual `block` decision on the redirect
  target and the server-observed first hop (bounded by the suite's 10 s wait), then checks
  that no `ads.localhost` request arrived. Stage label `download redirect`.
  `tools/patches/BUG-015_download_redirect_wait.py`.
- **Verification:** Automated PASS: `npm run test:downloads` 5/5 (13/13 each) and two full
  `npm test` runs. The check is now stronger: it requires Shield's own block decision.
- **Fixing commit(s):** `1ee90b0`.

## BUG-014 — A refused screenshot fails a suite and hides already-proven checks

- **Severity:** Low (test reliability)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Session 6 baseline `npm test`
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; HEAD `5532edf`
- **Reproduction:** Full `npm test`; observed in 1 of 4 downloads runs.
- **Expected:** A screenshot artifact never decides whether behavior passed.
- **Actual:** `ui.capturePage()` rejected with `UnknownVizError`. The suite failed, Strict
  never ran, and the audio/page-state check was not reported, although its assertions
  had already passed (the PASS line came after the capture).
- **Affected files:** `test/downloads/run.ts`, `test/shell/run.ts`, `test/strict/run.ts`,
  new `test/capture.ts`, new `test/unit/capture.test.ts`
- **Root cause:** Captures were unguarded. No compositor frame existed because the window
  was treated as occluded (see BUG-016).
- **Fix:** `captureArtifact()` retries with a repaint, rejects empty images, and on persistent
  failure deletes any stale image and prints `NOT CAPTURED`. A shell screenshot is reported
  as PASS only when it was written. Functional PASS lines are reported before capture.
  `tools/patches/BUG-014_capture_artifacts.py`.
- **Verification:** Automated PASS: new unit tests (persistent refusal returns false and
  removes a stale file; transient refusal/empty frame retries then writes). Two full
  `npm test` runs captured all three screenshots.
- **Fixing commit(s):** `1ee90b0`.

## BUG-013 — Shield panel can extend below short Windows windows

- **Severity:** Medium (controls inaccessible at the supported minimum window height).
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Phase 1d Strict panel review.
- **Environment/build:** Windows 11 Pro; Electron 44.7.0; `f05840e` plus Strict controls.
- **Reproduction:** Open the Shield panel, resize the window content to 640×400.
  The panel starts at y=126 and has no height bound or scrolling; its content exceeds
  the remaining viewport. The new mode explanation increases the existing exposure.
- **Expected:** All panel controls remain reachable inside the supported window size.
- **Actual:** Lower panel content can extend below the window.
- **Evidence:** Real Electron regression fails with panel bottom 561.83px versus
  viewport height 401px, scroll/client heights both 434px, `overflowY: visible`.
- **Affected files:** `src/ui/browser.css`, `test/strict/run.ts`.
- **Root cause:** Shield panel layout assumes enough vertical space.
- **Fix:** `BUG-013_shield_panel.py` bounds height to the viewport and allows scrolling;
  the mode selector fills the available panel width. The Strict toolbar label remains compact.
- **Verification:** Automated PASS: `npm run test:strict` and final `npm test`.
  Real native window resized to 640×400 content: panel bottom is within the viewport,
  overflow is `auto`, scroll height exceeds client height and scrollTop advances.
  UI-only capture inspected; no manual composed-window/DPI claim.
- **Fixing commit(s):** `c9f53dc`.

## BUG-011 — Private storage cleanup can hang while website contents are still closing

- **Severity:** Medium (private lifecycle)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Phase 1c Windows download fixture
- **Environment/build:** Windows 11 Pro; Electron 44.7.0; baseline `bd87761` plus Phase 1c work.
- **Reproduction:** Create a private BrowserShell; complete a local HTTP attachment;
  call `window.destroy()` and immediately `disposePrivateProfile(profile)`.
- **Expected:** Cleanup finishes after all website contents are destroyed, or rejects
  an invalid lifecycle call explicitly.
- **Actual:** Cleanup was started while website destruction was pending. The fixture
  appeared stalled at `session.clearStorageData()` and its timer did not run. Later
  diagnostics identified the overlapping uncaught-window-error dialog in BUG-012.
  No owner profile used; this is not proof of an Electron storage-engine deadlock.
- **Evidence:** `npm run test:downloads` prints `PRIVATE clearStorageData start` and
  never prints completion; fixture stopped through its own process session.
- **Affected files:** `src/main/profiles.ts`, `test/downloads/run.ts`.
- **Root cause:** The profile API accepted disposal with live renderers, allowing
  storage clearing to race those renderers. The observed stall also involved BUG-012.
- **Fix:** Reject disposal with live profile contents. The caller awaits website close
  and destruction before clearing storage; no arbitrary cleanup timeout added.
- **Verification:** Automated PASS: `npm run test:downloads` and final `npm test`:
  premature disposal rejects, valid cleanup finishes, private records are gone and
  saved downloads remain. Existing private-cookie clearing spike stays PASS.
- **Fixing commit(s):** `5e13cb8`.

## BUG-012 — Late renderer events touch a destroyed window and open a fatal error dialog

- **Severity:** Medium (lifecycle; normal and private windows)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Phase 1c teardown diagnostics.
- **Environment/build:** Windows 11 Pro; Electron 44.7.0; `bd87761` plus Phase 1c work.
- **Reproduction:** Open a panel over a live page, start audio/a download, then forcibly
  destroy the BaseWindow while its WebContentsViews are still closing.
- **Expected:** Late renderer callbacks finish disposal without reading native window state.
- **Actual:** `Object has been destroyed` from `BrowserShell.panelIsOpen/state/publish`
  and `TabManager.layout`. Electron's default uncaught-error dialog masks the failure
  and stalls automated timers. An explicit test uncaught handler exposed the stacks.
- **Evidence:** `npm run test:downloads` with the uncaught handler reports those stacks
  from `WebContents.destroyed`/loading events. Test pass reporting also needs to reject
  any uncaught error rather than override its exit status.
- **Affected files:** `src/main/browser-shell.ts`, `src/main/tabs.ts`, `test/downloads/run.ts`.
- **Root cause:** Publication/layout callbacks continue after native window destruction;
  window IDs are also read from the destroyed native object.
- **Fix:** Guard publication, scheduled publication, panel state and layout after window
  destruction; capture download owner IDs before destruction. Native cleanup remains
  immediate; the experimental deferred cleanup was removed. The download harness
  treats any uncaught exception as failure and cannot overwrite it with success.
- **Verification:** Automated PASS: final `npm test` (32 unit, 87 spike, 26 shell,
  13 download checks). Earlier diagnostic runs showed the actual exception stacks;
  guarded teardown finishes with no uncaught errors, stops transfers and destroys views.
- **Fixing commit(s):** `5e13cb8`.

## BUG-001 — `make_icon.py` usage/output path does not match its location

- **Severity:** Low (tooling; the shipped icon is unaffected)
- **Status:** Verified/Closed (obsolete). The owner deleted the script as unneeded, and
  the deletion is committed together with the unused preview image. Nothing is left to fix.
- **Discovered:** 2026-10-10, Phase 0 inspection
- **Environment/build:** Windows 11 Pro 10.0.26300, Python 3.14.7, pre-source repository
- **Affected files:** `assets/icons/make_icon.py`
- **Reproduction (static inspection; not executed to avoid regenerating the icon):**
  1. Open `assets\icons\make_icon.py`.
  2. The docstring says to run `python tools\make_icon.py`, but no `tools\make_icon.py` exists.
  3. `main()` computes `root = Path(__file__).resolve().parent.parent`, which from the
     script's actual location resolves to `assets\`, so output would go to
     `assets\assets\icons\void-horizon.ico`.
- **Expected:** Running the documented command regenerates `assets\icons\void-horizon.ico`.
- **Actual:** The documented path does not exist; running the script from where it lives
  writes to the wrong directory.
- **Evidence:** Source lines 7–8 (usage) and 131–132 (`root`/`out_dir`).
- **Root cause:** The script was written for `tools\` and placed beside the icon.
- **Fix:** Not applied. The owner asked that the icon not be regenerated without approval.
  Proposed: move the script to `tools\make_icon.py` (matching its docstring) or compute
  `root` as `parents[2]`. Either change needs owner sign-off because the script also needs
  `numpy` and `Pillow`, which are not project dependencies.
- **Verification:** `git ls-files assets/icons` lists only `void-horizon.ico` after the
  closing commit. The `.ico` itself is unchanged.
- **Fixing commit(s):** the docs commit that closes this entry (owner deletion).

## BUG-002 — Special-network URLs accepted by clear-web navigation policy

- **Severity:** Medium
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Phase 1a inspection
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; Phase 0 `cc49408`
- **Reproduction:** Call `isAllowedTopLevelNavigation('https://site.onion/')` or
  `isAllowedSubframeNavigation('http://site.i2p/')`; both previously returned true.
- **Expected:** Special-network addresses are rejected; address-bar submissions explain
  the separate browser/network requirement and never send these addresses to search.
- **Actual:** Scheme-only policy accepted special-network HTTP(S) navigations.
- **Evidence:** Phase 0 `navigation-policy.ts` checked only protocols. New unit regressions
  cover main/subframe targets, trailing dots and deceptive suffixes; shell test checks
  `.onion` input stays on the existing page with an explanation.
- **Affected files:** `src/main/navigation-policy.ts`, `address.ts`, `browser-shell.ts`
- **Root cause:** Missing parsed-hostname policy.
- **Fix:** Reject `.onion`/`.i2p` hostname suffixes in tab navigation/popups and address
  resolution, including before search dispatch. This is a navigation guard; it does
  not implement a separate anonymity network or claim universal DNS/request filtering.
- **Verification:** Automated PASS: `npm run test:unit` and `npm run test:shell`.
- **Fixing commit(s):** `4300625` (Phase 1a implementation and regressions).

## BUG-003 — Tab close bypasses unsaved-page confirmation and forgets contents early

- **Severity:** Medium
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Phase 1a inspection
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; Phase 0 `cc49408`
- **Reproduction:** Open a page with a gesture-activated `beforeunload` handler and close
  its tab. Phase 0 removed the view/map entry before calling default `webContents.close()`.
- **Expected:** Stay preserves the live tab and its view; Leave destroys contents and
  then removes the tab. Closing the window must dispose every website and UI contents.
- **Actual:** Phase 0 did not request `waitForBeforeUnload`, had no prompt handler and
  forgot the tab before destruction. `dispose()` only removed the resize listener.
- **Evidence:** Phase 0 `tabs.ts` source; new real-renderer Stay/Leave regression with
  simulated native dialog choices; playback/close and existing destruction checks.
- **Affected files:** `src/main/tabs.ts`, `browser-shell.ts`, `test/shell/run.ts`
- **Root cause:** Lifecycle assumed close was unconditional and immediate.
- **Fix:** Explicit beforeunload-aware close, conservative Stay/Leave prompt, remove
  only on destruction, clean temporary close listeners, and dispose all owned contents.
- **Verification:** Automated PASS: `npm run test:shell`; native dialog appearance is
  NOT RUN manually. Background audio survives switching and ends when the tab closes.
- **Fixing commit(s):** `4300625` (Phase 1a implementation and regressions).

## BUG-004 — Intermittent shell-suite hang at the beforeunload close step

- **Severity:** Medium (real tab-close lifecycle hang, exposed by the shell suite)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Session 3 baseline (Claude Code)
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; HEAD `7808d12`
- **Reproduction:** `npm run test:spike` then `npm run test:shell`. Observed once in 17 runs
  (the first shell run of the session, straight after the spike). Not reproduced in 16
  subsequent runs, including two spike→shell sequences, nor in 8 runs after the fixes below.
- **Expected:** The suite finishes in ~5 s with all checks passing.
- **Actual:** Last PASS was "background playback continues through switching and ends on
  close"; the "beforeunload Stay retains the live tab" step never completed and the 60 s
  suite timeout fired. The following `Object has been destroyed` at `TabManager.adopt`
  was fallout: `app.exit(1)` destroyed the window while a `close` command was still
  pending. That fallout exposed BUG-005.
- **Evidence:** Session 3 console output (not retained beyond this record).
  2026-10-11 Phase 3h full run recurred after unit 118/118 and spike 87/87 PASS:
  `Shell tests timed out during: beforeunload: close, Leave (prompts=1 destroyed=false tabs=1)`.
  Incoming baseline full run passed. The new HTTPS suite had not run yet and production
  tab code is unchanged; the exact pending step is now known. Investigation resumed.
  The diagnostic's `prompts=1` counts only Stay: the Leave stub does not increment it,
  so it does not establish whether the second prompt fired. Do not infer a root cause
  from that count or bypass unsaved-page handling to obtain a green test.
- **2026-10-11 deterministic reproduction:** New native fixture immediately awaits
  `closeTab()` with Stay, then closes again with Leave, without an intervening renderer
  round trip. Original code fails on cycle 0: `prompt 1 choice=0` →
  `will-prevent-unload prevented=false` → `close resolved` → second `close called` →
  `native completion false`; no second prompt/destruction until timeout teardown.
  A defer-only `setImmediate` experiment fails the same way on cycle 2.
- **Affected files:** `src/main/tabs.ts`, `test/shell/run.ts`,
  `test/beforeunload/run.ts`, `package.json`, `tools/patches/BUG-004_close_ordering.py`.
- **Root cause:** Stay resolved the app promise inside `will-prevent-unload`, before
  Chromium received/completed the dialog response. A new close dispatched during that
  pending beforeunload joined the old cancellation and lost its own completion path.
  Concurrent tab/window closes could also dispatch duplicate native close requests.
  [Pinned Electron source](https://github.com/electron/electron/blob/v44.7.0/shell/browser/api/electron_api_web_contents.cc)
  confirms dialog emission precedes its callback and `-before-unload-fired` marks
  Chromium's completed response; it does not fire for navigation.
- **Fix:** Share one pending close per tab. Resolve Stay only after the native
  completion marker and a yield out of its callback stack. Leave waits for actual
  destruction. Remove transient listeners/map entries on completion, destruction or
  synchronous close failure. No timeout, forced close, reload or media action.
  The internal Electron event is isolated in `closeTab()` and must be reverified on
  runtime upgrades; no supported public cancellation-complete event exists in the
  reviewed API. Shell diagnostics now count and assert both prompt choices.
- **Verification:** Original and defer-only native reproduction FAIL as above.
  Final typecheck/lint/build PASS. `npm run test:beforeunload` PASS 5/5; ten fresh-profile
  stress runs PASS, exit 0 (240 immediate Stay→Leave cycles plus the other four checks
  per launch). Full `npm test` PASS, exit 0: 118 unit, 87 spike / 0 INCONCLUSIVE,
  26 shell, 5 beforeunload and every previous suite, 438 total. Stay preserves forms,
  document identity and advancing PCM audio; Leave destroys contents; overlapping
  tab/window choices and owner teardown finish without retained close listeners.
  Patch replay 0 applied / 6 present; `git diff --check` PASS. Native prompt choices
  are stubbed; manual dialog appearance, packaged app and suspend/resume NOT RUN.
- **Fixing commit(s):** `8999c37` (fix and native regressions; earlier stage diagnostics
  in `3a92a4b`). Fixing hash recorded in the ensuing documentation/handoff commit.

## BUG-005 — Window close is abandoned when the last tab is closing

- **Severity:** Low
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Session 3 review of BUG-004 fallout
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; HEAD `7808d12`
- **Reproduction:** Close the last tab (Ctrl+W) and close the window before that tab has
  finished unloading. Automated: `command({action:'close'})` on the last tab, then
  `window.close()` without awaiting.
- **Expected:** The window closes.
- **Actual:** The pending close command resumed first and created a replacement tab, so
  the window's `closeAll()` saw one tab and kept the window open. In the other ordering,
  `createTab()` ran against a destroyed window and threw `Object has been destroyed`.
- **Evidence:** New shell regression timed out waiting for window destruction before the fix.
- **Affected files:** `src/main/browser-shell.ts`, `test/shell/run.ts`
- **Root cause:** The replacement-tab rule ignored the shell's `closing` state and window
  destruction after awaiting the unload.
- **Fix:** Create the replacement tab only when the window is neither closing nor
  destroyed. `tools/patches/BUG-005_last_tab_close_race.py`.
- **Verification:** Automated PASS: `npm run test:shell` (19/19, 8 consecutive runs).
- **Fixing commit(s):** `3a92a4b`.

## BUG-006 — Escape in the address bar stops loading instead of discarding the edit

- **Severity:** Low
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Session 3 Phase 1a review
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; HEAD `7808d12`
- **Reproduction:** Start loading a slow page, type in the address bar, press Escape.
- **Expected:** As documented, Escape discards the address edit. A further Escape stops
  the load.
- **Actual:** The UI contents' `before-input-event` turned Escape into `stop` and
  prevented it, so the address input never saw the key. The draft remained.
- **Evidence:** New shell regression (held-open `site/slow.html` fixture) timed out waiting
  for the draft to clear before the fix.
- **Affected files:** `src/main/browser-shell.ts`, `src/ui/browser.ts`,
  `test/shell/run.ts`, `test/fixtures/server.ts`
- **Root cause:** The main-process shortcut handler didn't distinguish trusted-UI input
  from website input for Escape.
- **Fix:** Escape from website contents still stops loading in the main process. The
  trusted UI handles its own Escape (capture phase): discard an address edit first, else
  stop a loading tab. `tools/patches/BUG-006_escape_address_edit.py`.
- **Verification:** Automated PASS: `npm run test:shell`.
- **Fixing commit(s):** `3a92a4b`.

## BUG-007 — Status message from one tab is shown on every tab

- **Severity:** Low
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Session 3 Phase 1a review
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; HEAD `7808d12`
- **Reproduction:** Submit `hidden.onion` (or a failing address) in one tab, then open or
  switch to another tab.
- **Expected:** Each tab shows its own status. A new tab shows the default message.
- **Actual:** A single window-wide `message` field. The other tab's explanation or
  "Page could not load" appeared on unrelated tabs.
- **Evidence:** New shell regression asserted a new tab's state contained the `.onion`
  explanation before the fix.
- **Affected files:** `src/main/browser-shell.ts`, `test/shell/run.ts`
- **Root cause:** Status was modelled per window instead of per tab.
- **Fix:** Per-tab messages. Cleared on that tab's next submission/back/forward/reload,
  dropped when the tab is gone. `tools/patches/BUG-007_per_tab_status.py`.
- **Verification:** Automated PASS: `npm run test:shell`.
- **Fixing commit(s):** `3a92a4b`.

## BUG-008 — `$third-party` / `domain=` rules miss WebSockets and no-referrer pages

- **Severity:** Medium (protection gap once real lists are bundled; EasyList and
  EasyPrivacy rely heavily on these options)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Session 3 (Phase 1b preparation; previously listed as a
  "known gap" in `docs/ARCHITECTURE.md`)
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; HEAD `3a92a4b`
- **Reproduction:** Load `site/noref.html` (`<meta name="referrer" content="no-referrer">`)
  with rules `||cdn.localhost^*/tp-script.js$third-party`, `…/tp-ws$third-party`,
  `…/scoped-img.png$domain=site.localhost`, `…/scoped-frame.html$subdocument,domain=site.localhost`.
- **Expected:** None of the four requests reaches the server. The same resources requested
  by a `cdn.localhost` document (first-party control) still load.
- **Actual:** All four reached the fixture server (`npm run test:spike`: 4 FAIL).
- **Evidence:** Probe on Electron 44: WebSocket requests always have an empty `referrer`.
  `details.frame.origin` is the requesting document's origin. For `subFrame` requests,
  `details.frame` is the navigating child, so the parent holds the source. Ghostery's
  `isThirdParty()` returns false when the source is empty.
- **Affected files:** `src/main/shield/shield.ts`, `ghostery.ts`, new `source-context.ts`,
  `test/spike/run.ts`, `test/fixtures/server.ts`, new `test/unit/source-context.test.ts`
- **Root cause:** `fromElectronDetails` uses `details.referrer` as the rule source.
- **Fix:** `requestSource()` derives the source from the requesting frame's origin (the parent
  for subframe documents), then `initiatorOrigin`, then referrer. Opaque and non-web origins
  are skipped. `shield.ts` builds the engine `Request` itself.
  `tools/patches/BUG-008_source_context_regression.py`, `BUG-008_source_context.py`.
- **Verification:** Automated PASS: spike 85/85 (new `source-context` scenario: 4 blocked,
  3 first-party controls allowed); unit 18/18 (6 new `requestSource` tests). The regression
  was confirmed red against the unfixed engine first.
- **Remaining limit:** `$csp` header injection still runs through Ghostery's
  `onHeadersReceived`, which uses the referrer. It only affects document responses.
- **Fixing commit(s):** `182fc11`.

## BUG-009 — New tabs show a white about:blank page over the VOID new-tab surface

- **Severity:** Medium (the visible Shield notice and dark identity never appeared; white flash)
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Session 3, real-window screenshot before the Shield panel work
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; HEAD `1e29732`
- **Reproduction:** `npm start` (or Ctrl+T). Look at the area below the toolbar.
- **Expected:** The trusted UI's dark new-tab surface with the Shield notice; tab labelled "New tab".
- **Actual:** A white page (the `about:blank` website view is stacked above the UI view);
  tab labelled "about:blank". Earlier evidence missed it because `shell-preview.png`
  captures only the UI contents, not the composed window.
- **Evidence:** Desktop screenshot of the real window (before/after).
- **Affected files:** `src/main/tabs.ts`, `browser-shell.ts`, `src/ui/browser.ts`, `test/shell/run.ts`
- **Root cause:** Every active tab view was shown, including idle never-navigated ones.
- **Fix:** `isFreshTab()` (not a popup, idle, `about:blank`) keeps the view hidden and
  unfocused; load events re-run layout. The UI labels untitled pages "New tab" or their URL.
  Website page backgrounds are unchanged. `tools/patches/BUG-009-010_new_tab_surface_and_menu.py`.
- **Verification:** Automated PASS (shell 21/21; regression red on unfixed source).
  Real-window screenshot shows the dark surface and the notice.
- **Fixing commit(s):** `971e3d5`.

## BUG-010 — Electron's default application menu is shown

- **Severity:** Low
- **Status:** Verified/Closed
- **Discovered:** 2026-10-10, Session 3, same screenshot
- **Environment/build:** Windows 11 Pro 10.0.26300; Electron 44.7.0; HEAD `1e29732`
- **Reproduction:** `npm start`. File/Edit/View/Window menu bar is shown.
- **Expected:** No generic menu; browser shortcuts come from the shell.
- **Actual:** Default menu, whose DevTools/reload accelerators target whichever contents
  has focus, including the trusted UI.
- **Affected files:** `src/main/hardening.ts`, `test/shell/run.ts`
- **Fix:** `Menu.setApplicationMenu(null)` in `applyAppHardening()`.
- **Verification:** Automated PASS (`Menu.getApplicationMenu() === null`). Keyboard
  copy/paste in the address bar still works without the menu (one-off real-app probe:
  Ctrl+A, Ctrl+C, Ctrl+V round-trip). That probe used the real system clipboard and
  overwrote the owner's clipboard text. It is not repeated in the automated suite.
- **Fixing commit(s):** `971e3d5`.
