# HANDOFF — VOID HORIZON

## 2026-12-22 (10:52) — Claude Code: 0.1.37 published, verified, merged (current)

- Owner published 0.1.37 (`publishedAt` 2026-12-22T18:51:40.984Z). Read-only check: signature PASS with the repository key;
  share, candidate and this PC's install **80/80** files each. Helper log: "result: updated 0.1.37 (previous 0.1.36)".
- Owner: "verify it and merge to main". `main` fast-forwarded to the release branch and pushed.
- USB kit on `E:`: the 0.1.36 kit was renamed to `VOID HORIZON Install Kit (0.1.36, replaced 2026-12-22)`. New 0.1.37 kit,
  bootstrap `7360fabd9102dabf3e8a808197d617175280ae0896c998a4749c9efc040468c7`. Stick check 17 checks, 0 failures
  (`test-results/kit-0-1-37-check.log`). NOT RUN: an install from the new kit.
- Next: update the other PCs (not confirmed yet).
  No open work from this release. Next free ID **BUG-162**.
- **Code signing (BUG-150):** owner said "hold off on signing for now". Options and prices are in BUG-150; don't raise it
  again unless a PC with Smart App Control on needs the browser or a public download is planned.

## 2026-12-22 (10:48) — Claude Code: 0.1.37 candidate gated; ready for the owner to publish

- Owner: "build 0.1.37 and run the full release checks". Branch `claude/release-0-1-37` (local), gated at `2361fac`, label
  `rc-0-1-37-2026-12-22`. Ledger with hashes and the publish command: `docs/RC-0-1-37-2026-12-22.md`.
- PASS on the first attempt: both audits 0, full `npm test` (units 450/450, 734 PASS lines, 0 FAIL, serial 8/8), builds,
  YouTube regression 7/7, open-bug gates 21/21, update E2E 7/7, canary 5/0/0. The packaged guard refuses the
  2026-12-22 lists with the BUG-160 fix off and accepts them with it on.
- Next: the owner publishes; then verify read-only, merge to `main`, push, README Status line, USB kit (now 0.1.36).

## 2026-12-22 (earlier) — Claude Code: old kits deleted; BUG-161 fixed; Shield overblocking guard

- Owner: "delete the four old kits. Fix Bug-161 next and then do the Horizon Shield tweak last".
- **Kits:** the 0.1.32–0.1.35 VOID HORIZON kits were checked and deleted from `E:`. Only the 0.1.36 kit remains; other
  projects' folders were not touched.
- **BUG-161 closed** (`6c0c9b1`): adapter `tools/plist-compat` over plist 5.2.2. Full `npm audit` is 0 again, so the gate's
  audit step should pass. The package is byte-identical to 0.1.36. Remove it when electron/packager#1989 ships.
- **Overblocking guard** (`src/main/shield/ordinary-traffic.ts`, patch `shield_overblocking_guard.py`): list updates, list
  choices and rollback refuse a set that blocks 3 or more of 70 ordinary addresses; startup falls back to previous,
  then bundled lists. Replay of the 2026-12-22 lists with the BUG-160 fix off: 22 of 70 blocked, refused; the day before's: accepted.
- Automated: typecheck, lint, build PASS; units **450/450** (expect 450). Window suites: updates 6, lists 8, scheduled 7,
  strict 12, all PASS. NOT RUN: full `npm test`, package gate.
- **Not released:** 0.1.36 on the PCs has the BUG-160 fix but not the guard. No urgency; it can ride with the next release.
- If good lists are ever refused, look at which samples they block before touching the limit; never remove the guard.
- Next: nothing open. Optional: report the parser defect to Ghostery (owner's decision). Next free ID **BUG-162**.

## 2026-12-22 (later) — Claude Code: BUG-160 closed; all PCs on 0.1.36; USB kit refreshed

- Owner: claude.ai works signed in on 0.1.36, so **BUG-160 is Verified/Closed**. The owner's other PCs are on 0.1.36.
- USB kit on `E:`: the 0.1.35 kit was renamed to `VOID HORIZON Install Kit (0.1.35, replaced 2026-12-22)`. New 0.1.36 kit,
  bootstrap `13f19ab0b524a9b5c1a4cb91f6efc50961cb3228d7a65fb08eade5465ff4e4e3`. Stick check 17 checks, 0 failures
  (`test-results/kit-0-1-36-check.log`). NOT RUN: an install from the new kit.
- Next: nothing open from this release. BUG-161 waits for upstream (recheck at the next gate). Two ideas, not started:
  report the parser defect to Ghostery, and refuse a list update that blocks ordinary addresses.

## 2026-12-22 (10:04) — Claude Code: 0.1.36 published, verified, merged

- Owner published 0.1.36 (`publishedAt` 2026-12-22T18:03:57.705Z). Read-only check: signature PASS with the repository key;
  share, candidate and this PC's install **80/80** files each. Helper log: "result: updated 0.1.36
  (previous 0.1.35)". The running browser is 0.1.36 and holds the list set that broke 0.1.35 (uBlock `202612221550`).
- Owner: "verify it and merge to main". `main` fast-forwarded to the release branch and pushed.
- NOT confirmed yet: claude.ai signed in on 0.1.36 (closes BUG-160); the other PCs on 0.1.36. USB kit still 0.1.35, which has
  BUG-160 as soon as it downloads current lists.
- Next: owner's claude.ai check, update the other PCs, refresh the USB kit when the stick is plugged in.

## 2026-12-22 (later) — Claude Code: 0.1.36 candidate gated; ready for the owner to publish

- Owner: "yes, build 0.1.36 and run the full release checks". Branch `claude/release-0-1-36`, gated at `b8cf8e9`, label
  `rc-0-1-36-2026-12-22`. Ledger with hashes and the publish command: `docs/RC-0-1-36-2026-12-22.md`.
- PASS on the first attempt: full `npm test` (units 443/443, 734 PASS lines, 0 FAIL, serial 8/8 on COM4), builds, YouTube
  regression 7/7, open-bug gates 21/21, update E2E 7/7, canary 5/0/0 on the list set that broke 0.1.35. The packaged code
  loads claude.ai's sign-in page with that list set.
- **Exception:** the full `npm audit` reports 4 high from `plist` in the packaging tool (**BUG-161**, Blocked upstream; the
  flagged code is not in our version and nothing ships). Production audit 0. Expect the audit step to exit 1 until upstream moves.
- Not published, not merged, branch not pushed. Next free ID **BUG-162**.
- Next: owner publishes and updates; then verify the share and install read-only, merge to `main`, push, update the
  README Status line, offer the USB kit. Owner check that closes BUG-160: claude.ai signed in, current lists.

## 2026-12-22 — Claude Code: BUG-160, a uBlock list update broke claude.ai and other sites

- Owner: claude.ai stopped loading today in the installed 0.1.35; Brave fine.
- Cause: the 09:05 daily update brought a uBlock rule that Ghostery misreads as one big regex, options included. Its
  `to=com|de|in` then blocked every address containing "de", on all sites. Details in the Bug Tracker.
- Fixed in source: `src/main/shield/regex-rules.ts`, used at startup and by the update worker. Patch
  `tools/patches/BUG-160_misread_regex_rules.py`. Regression `test/unit/regex-rules.test.ts`.
- Automated: typecheck, lint, build PASS; units 443/443 (expect 443 from now on). A hidden probe loads claude.ai's
  sign-in page with today's lists. NOT RUN: native window suites, full `npm test`, package gate.
- **Every installed 0.1.35 is affected** once it has today's uBlock list. Workaround: Shield panel → Use previous lists.
- Next free ID **BUG-161**.
- Next: gate and publish **0.1.36** with this fix (read the share's `latest.json` first; it offered 0.1.35 on
  2026-12-22). Then the owner checks claude.ai with current lists. Consider reporting the parser defect to Ghostery, and
  a check that refuses a list update which blocks ordinary addresses.

## 2026-12-21 (evening) — Claude Code: README introduction for visitors

- Owner approved: README now opens with a short introduction. The dated notes moved unchanged to **Status notes**
  at the end; put new dated notes at the top of that section, not at the top of the README.
- Keep the version in the introduction's Status line current at each release. Docs only; no tests rerun.
- Screenshot `docs/images/void-horizon.png`: source build of 0.1.35 in an empty throwaway profile, own window only,
  signed out. Never replace it with a capture of the owner's real profile.

## 2026-12-21 (evening) — Claude Code: licensed GPL-3.0-or-later

- Owner: "go with GPL-3.0 or later and push it". Added `LICENSE` (unmodified GPL text), package metadata, README
  License section and docs. Patch `tools/patches/license_gpl_3_0_or_later.py`. No `src` change.
- Packaging now ships `resources/VOID-HORIZON-LICENSE.txt` and names the license and source URL in the notices;
  the packaged suite checks both. Published 0.1.35 still carries the old "UNLICENSED" notice.
- Packages built before this change fail that new check, so gate a fresh build, not the 0.1.35 candidate.
- NOT RUN: `test:packaged` and full `npm test`. The next release gate covers them.
- Filter lists and npm packages keep their own licenses. GPL-3.0 code can now be considered for the app.

## 2026-12-21 (evening) — Claude Code: source on GitHub, history cleaned first

- Owner: "setup the repo on github and start pushing commits there. this can be public". That authorizes normal
  pushes of `main`. Force pushes and further history rewrites still need the owner's explicit OK.
- Public repository: https://github.com/trilogydg503/void-horizon (remote `origin`). Only `main` is pushed; the `claude/*` branches stay local.
- Before the first push, with the owner's OK, the history was rewritten once (git-filter-repo 2.47.0) to remove the
  owner's email, PC name, Windows user folder and router model. 532 commits before and after; no `src` change.
- **All commit IDs changed.** IDs quoted in entries below this one and in the Bug Tracker are the old ones: look
  them up in `docs/COMMIT-MAP.txt` (old, new).
- `DESKTOP-HOME` in the docs is now a placeholder for the PC that holds the update share. Use the real PC name.
- The repository-local Git email is GitHub's no-reply address (AGENTS.md owner rule 3). Do not put the real
  email, PC name or user folder in any tracked file or commit message.
- The unchanged pre-rewrite repository is in the backup `D:\Void Horizon Backup\2026-12-21-1659`. Never push from
  it or from an older backup or clone: that would publish the removed details.
- `refs/codex/*` in the local repository still point at old commits. Never use `git push --mirror` or `--all`.
- Next: push `main` after each verified milestone with `git push origin main`.

## 2026-12-21 (later) — Claude Code: BUG-159 standing check blocks affected Electron upgrades

- Owner: "add the Fiddle to the repo as a standing check; it fails, the update is blocked".
- New `npm run test:live-mp3` (`test/live-mp3/run.ts` + `test/live-mp3/fiddle/`, the Fiddle filed as
  electron/electron#56431). It is in `npm test` (after `test:media`), in the open-bug gates (`live-mp3`, BUG-159
  BLOCKED in `remaining`), in `docs/RELEASE.md` upgrade steps and in the README test table. Patch
  `tools/patches/BUG-159_live_mp3_gate.py` (replay 0); a lint block lets the Fiddle stay plain CommonJS.
- Results (automated): typecheck/lint/build PASS, units 440/440. Pinned 45.8.2: 3 PASS (1.97 s). 46.0.0-beta.6 via
  `--electron=`: 3 PASS. RED on 47 nightly 20261216: 1 PASS, 2 FAIL, BLOCKED message, exit 1 in 31 s.
- Full `npm test` at `1403048` (owner asked; radio plugged in on COM4; no browsers open): **PASS, exit 0** in 10.5 min.
  Units 440/440, **734** PASS lines (731 with the radio + 3 live-MP3), 0 FAIL, live MP3 3/3, serial 8/8, clipboard
  14/14 (backup restored). Log `test-results/full-2026-12-21-bug159.log`. Next full run with the radio: expect 734.
- Open-bug gates (owner asked), `npm run test:open-bugs -- --build-label=rc-0-1-35-2026-12-18 --repeat=10`. That 0.1.35
  package is the current app: no `src`, `scripts` or `assets` change since `be889e8`. **21/21 PASS**, 0 FAIL, 0 NOT RUN,
  in 4 min. `live-mp3` passed (1.95 s), package 103/103, BUG-159 listed BLOCKED. Evidence
  `test-results/open-bugs-tKPsmw/report.json`. Expect 21 open-bug gates from now on (was 20).
- Next: before any Electron bump, run `npm run test:live-mp3 -- --electron="<candidate electron.exe>"`. A FAIL means
  stay on the current runtime.

## 2026-12-21 — Claude Code: BUG-159 logged (upstream live-MP3 delay in Electron 47); docs only

- Owner found a live-MP3 start delay in WebView2 159.0.4402.72 and reported it to Chromium (599011115). Asked whether it
  reaches Electron.
- Measured (automated, owner's repro, hidden muted window, loopback only): **45.8.2 (shipped) and 46.0.0-beta.6 are
  fine (~2 s)**. Electron 47 nightlies on Chromium 161.0.8200.0+ wait ~61 s. Range 160.0.8193.0 → 161.0.8200.0;
  likely Chromium `7db28d571d` (FFmpeg lost its MP3 decoder, so the probe reads to its 60 s limit).
- Built the owner's `electron_mp3_bug.zip` (REPORT.md, Fiddle, Python repro, results). The owner filed
  **electron/electron#56431**, with the text written by Claude Code on the web and reviewed by the owner.
- Logged **BUG-159** (Medium, Blocked upstream). Next free ID **BUG-160**. No source or runtime change.
- Next: before any Electron bump (46.x or 47), run the Fiddle from the zip against the candidate and expect `GOOD`.
  Check #56431 and crbug 599011115 for a fix.

## 2026-12-18 (late night) — Claude Code: 0.1.35 published, verified, merged; serial COM4 default; kit; backup

- Owner: all PCs on 0.1.35. The radio was plugged in during the gate (USB-C, COM4): "have the test check com 4
  everytime". Refresh the kit, run the backup.
- Published 0.1.35 (04:01:07Z) verified read-only: signature PASS; share, candidate and this PC's install 79/79 each;
  helper `updated 0.1.35 (previous 0.1.34)` through the handshake.
- **Serial default COM4** (`8e446a5`, patch `serial_default_com4.py`): without `--port` the hardware stage connects COM4
  when Windows lists it, else NOT RUN; `--port=COMn` must find it; `--port=none` skips; `VOID_SERIAL_DEFAULT_PORT`
  overrides. Default 8/8 on the radio; none / COM99 default 7 + 1 NOT RUN; `--port=COM99` exit 1. Units 440/440.
  Full `npm test` not rerun (next gate: expect 731 PASS lines with the radio).
- **`main` fast-forwarded** to `8e446a5` (release + serial). Not pushed.
- USB kit on `E:`: 0.1.34 kit renamed aside; new 0.1.35 kit, bootstrap `db32b41f…71ee`; stick check 17/0.
- Ledger `docs/RC-0-1-35-2026-12-18.md` has the after-the-gate record (and corrects "no radio plugged in").
- Backup to `D:\Void Horizon Backup` with `tools\backup\Backup-Repo.ps1` right after this docs commit.
- Next: nothing open from this release. BUG-156 still awaits a real restart-with-a-click check in the wild.

## 2026-12-18 (late night) — Claude Code: BUG-156 merged; 0.1.35 candidate gated

- Owner: "merge it and run the 0.1.35 gates". Owner closed the installed app; Brave closed; clipboard held an image.
- **`main` fast-forwarded** `2125f0b` → `e903335` (BUG-156 branch). Not pushed.
- Share read first: 0.1.34 published 21:11:28Z, so **0.1.35**. Electron 45.8.2 still npm `latest`.
- Branch **`claude/release-0-1-35`** from `main`: **`be889e8`** version 0.1.35 (patch `release_0_1_35_version.py`).
  Not merged, not pushed, **not signed or published**.
- Gate, one complete run at `be889e8`, 19:25–19:54, all PASS:
  - Typecheck, lint, audits 0/0.
  - Full `npm test`: units 440/440, **730** native PASS lines, 0 FAIL; clipboard 14/14 (image restored).
  - Builds; youtube-regression 7/7; open bugs 20/20 with packaged 103/103; e2e-update 7/7; Strict canary 5/0/0.
  - Ledger `docs/RC-0-1-35-2026-12-18.md`.
- Kit and backup not done: the kit waits for the publish; no backup asked this time.
- Next:
  1. Owner: publish (command in the ledger).
  2. Agent: verify the share and install, merge, then build the 0.1.35 kit on `E:`.
  3. Each PC: About → Check now → Restart to update (all PCs on 0.1.34, so the handshake path is used).

## 2026-12-18 (late night) — Claude Code: BUG-154 owner-confirmed

- Owner screenshot, this PC, installed 0.1.34 (running EXE checked): fmstream.org loads again; cancelling a stream
  download leaves a still, empty bar ("no more graphic"). BUG-154 **Verified/Closed**, removed from the open summary.
- The Save As box appears because **Ask where to save each file** is on in this profile (as designed). Not changed.
- BUG-158: owner confirms no VPN ("no vpn!"), so the site's per-IP block expired on its own. **Closed**, removed
  from the open summary; no code change.
- Docs-only commit on `claude/bug-156-launch-during-restart`. Not pushed.

## 2026-12-18 (late night) — Claude Code: BUG-156 launch during a restart

- Owner: the VPN was on in the morning (when the five restarts failed). "fix bug-156".
- Branch **`claude/bug-156-launch-during-restart`** from `main` / `2125f0b`. Not merged, not pushed. Needs 0.1.35.
- Patch `BUG-156_launch_during_restart.py`:
  - A launch by hand while the helper holds its lock exits at once.
  - The helper's starts carry `--void-horizon-restart`.
  - The quitting browser ignores forwarded launches while restarting.
  - The helper waits after a hand-over start instead of reverting.
- Verification:
  - RED: update-helper (switch missing); e2e-update with the old `main.ts` (the browser ran until the 60 s timeout).
  - GREEN: update-helper 12/12, e2e-update 7/7, app-update 10/10, instance 7/7, units 440/440, typecheck, lint, build.
  - NOT RUN: full `npm test`. Not tested automatically: the second-instance ignore.
- Next: owner merge, then a 0.1.35 gate when wanted.

## 2026-12-18 (night) — Claude Code: 0.1.34 published, verified, merged; kit; radio and clipboard PASS

- Owner: all PCs installed 0.1.34. Third PC:
  - Restart to update without the VPN: worked.
  - Rollback, then Return, with the VPN and Surfshark on: both worked. BUG-156 notes updated; the morning failure was
    not reproduced.
- Radio plugged in.
- Published 0.1.34 (21:11:28Z) verified read-only: signature PASS; share, candidate and this PC's install 79/79 each.
- **`main` fast-forwarded** `02fcfde` → `d0eba6e`; this record is one more docs commit on `main`. Branches kept. Not
  pushed.
- `test:clipboard` 14/14 (restored and verified); `test:serial --port=COM4` 8 PASS, 0 NOT RUN.
- USB kit on `E:`: the 0.1.33 kit was renamed aside. New 0.1.34 kit, bootstrap `86cbfc50…fda1`; stick check 17/0.
- Backup after this commit (see the next note, or the newest folder in `D:\Void Horizon Backup`).
- Next: the BUG-156 leftovers, candidate (a) and the helper hand-over hardening. BUG-158 waits on the site.

## 2026-12-18 (evening) — Claude Code: 0.1.34 candidate gated; BUG-158 site-side

- Owner: BUG-158 checks: Brave gets 429 too without the VPN; Shield off made no difference; it began the night before,
  while the owner cancelled MP3 stream downloads. "Run the gates now. At the end, fresh the kit, run the back up
  script."
- BUG-158: nothing in VOID HORIZON keeps fetching after Cancel (checked in code and tests). Classified site-side, a
  per-IP limit. Ways back in recorded in the entry.
- Share read first: 0.1.33 published 16:46:51Z, so **0.1.34**. Electron 45.8.2 still npm `latest`. No radio (no COM
  port).
- Branch **`claude/release-0-1-34`** from `claude/bug-157-156-update-fixes`: **`d5af4e8`** version 0.1.34 (patch
  `release_0_1_34_version.py`). Not merged, not pushed, **not signed or published**.
- Gate, one complete run at `d5af4e8`, 12:44–13:10:
  - Typecheck, lint, audits 0/0.
  - Full `npm test`: units 440/440, **714** native PASS lines, 0 FAIL. **Clipboard NOT RUN**: the owner's clipboard held
    `EnterpriseDataProtectionId`, so the suite refused and wrote nothing.
  - Builds; youtube-regression 7/7; open bugs 20/20 with packaged 103/103; e2e-update 6/6; Strict canary 5/0/0.
  - Ledger `docs/RC-0-1-34-2026-12-18.md`.
- **Kit not refreshed:** the kit builder copies the signed release from the share, so it waits for the owner's publish.
  Backup `D:\Void Horizon Backup\2026-12-18-1310`: all checks PASS, 46 branches and tags, up to `41ac4ac` (this note is
  one later docs commit). The clone is checked out at `main` / `02fcfde`; the release branch is in the bundle.
- Next:
  1. Owner: copy some plain text, then the agent reruns `npm run test:clipboard`.
  2. Owner: publish (command in the ledger).
  3. Agent: verify the share and install, merge, then build the 0.1.34 kit on `E:`.
  4. Third PC: install 0.1.34 from the kit.

## 2026-12-18 (late afternoon) — Claude Code: BUG-157 and BUG-156 fixes

- Owner: "start those fixes" (BUG-157, BUG-156), plus a new question about an HTTP 429 from fmstream.org (works over the
  third PC's VPN). Logged **BUG-158** (Investigating: plain Chrome user agent, no background fetches; the site 403s
  automated clients; a per-IP limit fits the VPN result; three owner checks listed). Next free ID **BUG-159**.
- Branch **`claude/bug-157-156-update-fixes`** from `main` / `02fcfde`. Not merged, not pushed. Release 0.1.34 not built.
- **BUG-157** (patch `BUG-157_no_half_deleted_version_folders.py`):
  - The uninstaller renames each version folder to `staging-<16 hex>` before deleting it. A file in use is reported,
    and the folder is kept whole.
  - The updater sets aside a mismatching existing `app-<version>` and copies the release again.
  - Stale staging folders that cannot be removed no longer fail a download.
- **BUG-156** (patch `BUG-156_helper_handshake.py`): ready / go / cancel handshake between the app and the helper
  (docs/UPDATES.md step 4).
  - The browser no longer closes when the helper does not report. A go note no helper took is reported at the next start.
  - Helpers from 0.1.33 and older keep the old will-quit launch, so **the update to 0.1.34 itself still uses the old
    path**: install 0.1.34 on the third PC from the kit.
  - Not done: candidate (a) and the helper hardening for a start that hands over to an already-running window.
- Verification:
  - RED first for both.
  - `test:update-helper` 10/10, `test:app-update` 10/10, `test:install` 31/31.
  - Units 440/440: one earlier run had 1 failure that two reruns did not repeat; not identified.
  - Typecheck 0, lint clean, build 0.
  - Full `npm test`, `test:e2e-update` (packages two builds; covers the legacy path) and the third-PC run: **NOT RUN**.
- Next:
  1. The owner merges.
  2. Bump to 0.1.34 and run the release gates (e2e-update included).
  3. The owner publishes.
  4. Kit-install 0.1.34 on the third PC, then try a Restart from 0.1.34 to 0.1.35 to learn the cause: the About sentence
     and the last lines of `update-helper.log`.

## 2026-12-18 (afternoon) — Claude Code: uninstaller; BUG-156 logged

- Owner: 0.1.33 installed on this PC and the second PC. On the third PC, opening VOID HORIZON "during the restart part"
  broke the update and rollback ("A test in the wild"). Asked for an uninstaller.
- 0.1.33 verified read-only (scratchpad `check-published.mjs`): signature PASS, share / candidate / this PC's `app-0.1.33`
  79/79 each; this PC's helper result `updated` 0.1.33 (previous 0.1.32) at 16:47:08Z. **`main` fast-forwarded** to
  `34c2ab0` (the release branch). Not pushed.
- Logged **BUG-156** (Medium, Investigating): the restart helper's own start becomes a second instance and exits. It is
  read as a failed start, the owner's window is force-closed, the update is `reverted` and then skipped. Third-PC
  `update-helper.log` / `update-result.json` asked for. Next free **BUG-157**.
- Branch **`claude/uninstaller`** from `main` / `34c2ab0`. New `scripts/uninstall.ps1`. Patch `uninstaller.py`
  (`--tests-only` RED: root lacked `uninstall.ps1`) changes four files:
  - `install-from-share.ps1` copies the uninstaller into the root. It writes an HKCU Settings > Apps entry only for the
    default root or an explicit `-AppsEntryKey`, so tests never write the real key.
  - `start-install.ps1 -Uninstall` runs the authenticated bootstrap's uninstaller.
  - `release-bootstrap.mjs` adds `uninstall.ps1` to the ZIP.
  - `release-kit.mjs` adds `Uninstall VOID HORIZON.cmd` and a README line.
- The uninstaller is not inside the app, so no new release is needed; a new kit carries it. Updates never refresh the
  root copy; a kit run (repair) does.
- Verification:
  - `test:install` **30/30** (8 new: Apps entry with a test key; refusals while running, while the helper lock is held,
    on Enter and with a held profile lockfile; full removal that keeps the profile, owner files and set-aside shortcuts
    and never follows a junction; kit `-Uninstall` removing its own bootstrap).
  - typecheck, lint, build, units 440/440.
  - Real-world: with the owner's browser running, the uninstaller refused ("still running"), install untouched. The real
    profile `lockfile` is held exclusively by the running browser, matching the test stand-in.
  - Full `npm test`, e2e-update and the Settings > Apps button itself: **NOT RUN**.
- USB kit: `E:\VOID HORIZON Install Kit` renamed to `... (0.1.32, replaced 2026-12-18)`. New **0.1.33** kit built from
  this branch (`release:kit`, label `rc-0-1-33-2026-12-18`, update share `\\DESKTOP-HOME\VoidHorizonUpdates`).
  Bootstrap SHA-256 `071b1ee5fe1f8ab494300e16ef56ad06e5c51cdb34c04f181059c56e44338546`. Scratchpad `check-kit.ps1`
  (now also checks the uninstall launcher and the bootstrap's `uninstall.ps1`): **17/17 PASS**.
- Owner (later): the kit uninstall and reinstall **worked on the third PC** (owner-confirmed). The screenshot taken before
  it shows the helper never ran on 2026-12-18 (logs from 12-13, `current` still 0.1.30, `app-0.1.33` present). Two
  hypotheses were ruled out by evidence; see BUG-156 for the two remaining. Asked the owner what they saw.
- Next: owner's account of the third-PC restart; merge `claude/uninstaller` to `main` after the owner's go-ahead;
  reproduce BUG-156 with the e2e harness (opens windows; warn first).

## 2026-12-18 (morning, later) — Claude Code: 0.1.33 candidate gated; BUG-155 logged

- Owner: "run 0.1.33 release gates". Share `latest.json` read first: 0.1.32 published 2026-12-18, so **0.1.33**.
  Electron 45.8.2 still npm `latest`: no runtime change. Radio not plugged in (no COM port).
- Branch **`claude/release-0-1-33`** in the main checkout from `main` / `e5dbe56`: **`57959ff`** version 0.1.33 (patch
  `release_0_1_33_version.py`, replay 0; lockfile by npm, two lines); **`743e741`** canary row (the script's own row,
  annotated; no second row added). This record, README, Bug Tracker and the ledger are in the ensuing docs commit. Not
  merged, not pushed, **not signed or published**.
- Gate attempt 1 (07:27–07:33): full `npm test` **FAIL** in `test:pdf-popups` (`PDF popup timeout: blob-top`, synthetic click
  opened no pop-up in 15 s). 5/5 solo reruns PASS 22/22. Logged **BUG-155** (Low, Investigating, test harness). Asked the
  owner whether they used the PC at 07:33. Next free **BUG-156**.
- Gate attempt 2 at `57959ff`, 07:34–07:59, one complete run: v45.8.2, typecheck, lint, audits 0/0, full `npm test`
  (units 440/440, **717** native PASS lines, 0 FAIL, pdf-popups 22, clipboard restored), builds, youtube-regression 7/7,
  open bugs 20/20 with packaged **103/103** (native 83), e2e-update 6/6, Strict canary 5/0/0. Ledger
  `docs/RC-0-1-33-2026-12-18.md` (hashes, commands, NOT RUN).
- Next (owner): publish (command in the ledger); plug the radio in for the serial stage. Then (agent): verify share and
  install read-only, merge the branch, rename the 0.1.32 kit aside on `E:`, build and check the 0.1.33 kit, run
  `tools\backup\Backup-Repo.ps1`.

## 2026-12-18 (morning) — Claude Code: BUG-154 cancelled stream bar fixed

- Owner: BUG-153 test on Sally's Baking was the wrong kind of link ("a download.html will ask to be downloaded"); they
  will test on another site. BUG-153 stays awaiting verification.
- Owner screenshot from the other PC (fmstream.org, Shield Strict): MP3 stream links that download instead of play are
  the stations' server setup (Brave does the same), but after Cancel "the bars keeps going back and forth". Logged as
  **BUG-154** (Low). Next free **BUG-155**.
- Branch **`claude/bug-154-download-bar`** from `main` / `588e14d`. Patch `BUG-154_static_bar_for_ended_downloads.py`
  (`--tests-only` gave RED: cancelled stream bar `{"value":null,"max":1}`); fix in `src/ui/browser.ts`: only a running
  transfer of unknown size is indeterminate; ended rows get a still bar (completed full, otherwise empty). Replay 0.
- PASS (automated, this PC): typecheck, lint, build, units 440/440, `test:downloads` **21/21** (+1 stage), download-resume
  6/6, download-folder 11/11, save-as 23/23, viewer-save-history 7/7, private 12/12, text-editing 27/27.
- Owner: "merge to main and run npm test". `main` fast-forwarded `588e14d` → `2d07c19`; branch kept; not pushed. Brave
  and VOID HORIZON not running (checked). Full `npm test` on `main` at `2d07c19`, ending 06:57 local: **exit 0**, 51
  stages, units 440/440, **717** native PASS lines (716 + the BUG-154 stage), 0 FAIL, spike 87/0/0, downloads 21,
  clipboard restored and verified, serial 7 + 1 NOT RUN as designed, install 22. 4 screenshot artifacts NOT CAPTURED
  (not evidence either way). Log `test-results/npm-test-main-2d07c19.log`.
- NOT RUN: packaged gate, owner hands-on check on a real station. Not released (0.1.32 installed).
- Next: owner check in a source preview if wanted; BUG-154 ships with the next release (0.1.33).

## 2026-12-18 — Claude Code: 0.1.32 published, verified, merged; USB kit on E:; radio PASS; backup script

- Owner: "published and PCs shows currenty Electron 45.8.2, verify and merge to main, then refresh the E: kit".
- **Published 0.1.32** (`publishedAt` 2026-12-18T14:09:18Z, 06:09 local). Read-only checks PASS: signature with the
  repository key; 79/79 files on the share, in the candidate and in this PC's install (`current` → `app-0.1.32`,
  `app-0.1.31` kept; helper: `updated 0.1.32 (previous 0.1.31)`, `removed app-0.1.30`). Other PC: owner report only.
- **Merged:** the main checkout switched from `claude/release-0-1-32` to `main`, fast-forwarded `3c7fdff` → `116632a`;
  this record is one more docs commit on `main`. Branch kept. Not pushed. Next free **BUG-154**.
- **USB kit:** stick still **`E:`**. 0.1.31 kit renamed to `E:\VOID HORIZON Install Kit (0.1.31, replaced 2026-12-18)`,
  not deleted (older kits left for the owner to decide). New kit 0.1.32, bootstrap `663fd303…043b`; stick check PASS,
  14 checks, 0 failures. Ledger `docs/RC-0-1-32-2026-12-17.md` has the details.
- NOT RUN: installing from the new kit; owner hands-on BUG-153 with a Shield-blocked link.
- Next: the preview exit list (README "Leaving development preview"), as after 0.1.31.
- **Later:** owner: "I keep forgetting to plug the radio in everytime 😅 Do the radio check. And then make a back up
  script so you dont have to do it by hand everytime and back up repo to D: drive."
- **Radio:** COM4 "USB Serial Device", USB 36B7:FFFF; Brave and VOID HORIZON not running. `test:serial --port=COM4`
  on `main` (0.1.32 source build, Electron 45.8.2) **8 PASS, 0 NOT RUN**, first run; nothing written to the radio. Log
  `test-results/rc-0-1-32-serial-com4.log`.
- **Backup script:** new `tools\backup\Backup-Repo.ps1` (README "Back up the repository"). Same layout as the hand-made
  backups (bundle `--all`, `repo` clone of main, `RESTORE.txt`), built in `<stamp>.partial` and renamed only after the
  checks: `git bundle verify`, every branch/tag in the bundle at the same commit, clone at `main` with clean status, and
  `package.json` byte-identical to the committed blob. Refuses a dirty tree (unless `-AllowDirty`), a missing drive and
  an existing folder; never deletes older backups. Found while writing it: hand-made `repo\` copies were checked out
  with the global `core.autocrlf=true` (the 2026-12-16 copy's `package.json` hashes `21d797d…` on disk vs `f0e5427…`
  committed); the script clones with `core.autocrlf=false`. Bundles were always exact.
  Tested (automated, scratchpad destination, outputs deleted): Windows PowerShell 5.1 and PowerShell 7 runs PASS;
  dirty-tree, missing-drive (`Q:`) and same-minute refusals exit 1 and leave existing folders untouched. Two 5.1-only
  bugs found and fixed before commit (`$PSScriptRoot` empty in parameter defaults; one-line git output unwrapped).
- **Backup on D:** made with the script right after this docs commit (folder named by the time it ran). Older backups
  under `D:\Void Horizon Backup` and `D:\Void Horizon` untouched.
- **Later (06:3x):** owner: "delete the old kits". Deleted from `E:` (each README checked first): the 0.1.29, "0.1.30
  without warning", 0.1.30 and 0.1.31 VOID HORIZON kits (85 files, ~417 MiB each). Kept: the current 0.1.32 kit and
  every other project's folder, including `Void Browser Windows Install Kit (0.0.20, replaced 2026-12-15)` (a different
  project; not asked). E: free 57.3 GiB. The backup on D: was made before this note, so it does not contain it.
- **BUG-153 hands-on, INCONCLUSIVE (not verified):** owner screenshot 06:32, installed 0.1.32, Shield Strict, right-click
  on the "Sally's Baking 101" cookbook link (likely an affiliate link) → More link options → Save link as...; owner: "the
  box just closes out. so the fix works". But a refused transfer is meant to leave an `interrupted` row ("Transfer
  failed") in Downloads, and `downloads.json` persists every row about 1 s later; its last write was 06:31:52 (a
  cancelled gumtree Save As), nothing after. So no download item seems to have been created: either the click did not
  register, or Save link as did nothing for that link (possible new bug). Asked the owner whether Downloads showed a
  row and for the link address (Copy link address). BUG-153 stays Fixed — awaiting verification.

## 2026-12-17 (evening) — Claude Code: 0.1.32 candidate (Electron 45.8.2) gated

- Owner: "add in the electro engine update with 0.1.32 releas". Electron 45.8.2 was npm `latest` (published
  2026-12-18T04:13Z, 20:13 local); 45.8.1 and 45.8.2 are Chromium-only updates (156.0.8078.157 #56364, .159 #56390), no
  CVEs or breaking changes listed. Node stays 24.24.0 (runtime-reported).
- Share `latest.json` read first: 0.1.31 published 2026-12-16, so **0.1.32**.
- Branch **`claude/release-0-1-32`** in the main checkout from `main` / `3c7fdff`: **`199ffcf`** Electron 45.8.2 (patch
  `electron_45_8_2.py`); **`4421448`** version 0.1.32 (patch `release_0_1_32_version.py`); **`2eba629`** canary row. Both
  patches replay 0; lockfile by npm only for the named lines. This record, README and the ledger are in the ensuing docs
  commit. Not merged, not pushed, **not signed or published**.
- Gate `rc-0-1-32-2026-12-17` at `4421448`, 20:42–21:07 local, one complete run, first attempt: clean install, v45.8.2,
  typecheck, lint, audits 0/0, full `npm test` (units 440/440, **716** native PASS lines, 0 FAIL, clipboard restored),
  builds, youtube-regression 7/7, open bugs 20/20 with packaged **103/103** (native **83**, the `cd2f708` marker now
  confirmed), e2e-update 6/6, Strict canary 5/0/0. Ledger: `docs/RC-0-1-32-2026-12-17.md` (hashes, commands, NOT RUN).
- Gate logs are UTF-8 this time (the gate script ran under PowerShell 7).
- The canary script appends its own row to `docs/YOUTUBE-CANARY.md`; adding the row by hand as well made a duplicate,
  fixed before the canary commit was final (amended, unpushed). Next time: annotate the script's row, don't add one.
- No defect found. BUG-153 still Fixed — awaiting verification (hands-on blocked link). Next free **BUG-154**.
- Next (owner): publish (command in the ledger). Then (agent): verify share and install read-only, merge the branch,
  rename the 0.1.31 kit aside on `E:`, build and check the 0.1.32 kit (command in the ledger).

## 2026-12-17 — Claude Code: Save link as (right-click link menu); BUG-153 fixed

- Owner: "Next feature I want is, save link as. Same as Brave Browser." (screenshot of the current link menu).
- Branch **`claude/save-link-as-feature-453e2c`** (worktree) from `main` / `6abeaa2`. One implementation commit
  (`feat: Save link as ...`), this record included. Not merged, not pushed, **not released** (app still 0.1.31).
- Menu: **More link options ▸ Open link in private window, Save link as..., Copy link address** (Chromium's order;
  private windows: Save link as..., Copy link address). Placement in the submenu is my choice from the owner's earlier
  "submenu like Brave" decision; easy to move to the top level if the owner prefers.
- Behavior: the link's own tab downloads it (`downloadURL`), so Shield sees the request first; Windows' Save As
  (title "Save link as") always asks for that one transfer, even with Ask where to save off (the setting is unchanged);
  a PDF link is saved, not shown in the viewer; Retry asks again; no Referer (as Download image). Enabled for web links
  up to 8 KiB and `data:`/`blob:` page files. Files: `text-edit-policy.ts` (`isSaveableLink`, `SAVE_LINK_URL_LIMIT`),
  `text-editing.ts` (`LinkOpener.saveLink`), `browser-shell.ts` (`saveLinkAs`), `downloads.ts` (`saveLinkAs`,
  bounded per-tab requests claimed in `will-download` by first URL-chain address). No new listener or session hook.
- **BUG-153** (new, Low, Fixed — awaiting verification): with Ask on (and for Save link as), a Shield-refused download
  opened a Save As dialog. Probe: such an item reaches `will-download` as `progressing`, MIME `""`, 0 bytes, and ends
  `interrupted` ~2 ms later. Ask-path items with no MIME now wait for progress or `done` before asking. Next free
  **BUG-154**.
- Patches: `tools/patches/save_link_as.py` (39 hunks) then `tools/patches/BUG-153_no_save_as_for_refused_download.py`
  (9 hunks); both replay 0. `save_link_as.py` has an `already_applied` guard because BUG-153 edits lines inside its
  native-check insertion (a replay without it inserted the block twice during this session; caught by the build).
- PASS (automated, this PC, Electron 45.8.0, after `npm ci` in the worktree): baseline typecheck/lint/build, units
  439/439 (first baseline run had 1 timing failure in `update-transfer-activity`, clean on rerun). After: typecheck,
  lint, build; units **440/440**; `test:text-editing` **27/27** (+4: save with Ask off, cancel then plain download,
  PDF link, Shield-blocked link); `test:save-as` **23/23** (+1, BUG-153; RED first); downloads 20/20, download-resume
  6/6, download-folder 11/11, viewer 26/26, viewer-save-history 7/7, private 12/12. The Save As dialog is stubbed in
  the native checks (owner window and options recorded); the transfers, files and zone marks are real.
- Bumped markers: `test/packaged/run.ts` native 79 → **83**; `test/open-bugs/plan.ts` Save As 22 → **23**.
- NOT RUN: full `npm test`, package build and `test:packaged` (the 83 is unverified until then), open-bugs runner,
  YouTube canary (no Shield/list change), owner hands-on check with a real mouse and the real Windows dialog.
- Next: owner tries it in a source preview with its own profile (`npx electron . "--user-data-dir=<scratchpad>\vh-preview-profile"`),
  then merge to `main` on request; it ships with the next release candidate's full gate.
- **Later the same day:** a first preview run from `C:\Void Horizon` showed no menu item, because it started `main`,
  not the worktree. Run from the worktree, the owner reported "I see it now and tested it. working!" (owner-confirmed,
  source preview, Save link as on a normal link; a Shield-blocked link was not tried by hand, so BUG-153 stays
  awaiting verification). Owner: "merge to main now". `main` fast-forwarded `6abeaa2` → `cd2f708`; this note is one
  more docs commit on `main`. Branch and worktree kept. Not pushed. Not released.
- PASS (automated, main checkout after the merge): build, typecheck, lint, units **440/440**. Still NOT RUN: full
  `npm test`, `test:packaged` (native 83 unverified); both belong to the next release candidate's gate.
- Owner screenshot (20:25): source preview, **Horizon Shield · Strict**, SHOUTcast directory, real Windows dialog
  titled "Save link as" in `Downloads\VOID HORIZON`, suggested `tunein-station.pls` / `.pls file (*.pls)`.
  Owner-confirmed: Save link as works with Shield on, real dialog. It was an allowed link, so the BUG-153 case
  (a Shield-blocked link fails in Downloads with no dialog) is still awaiting a hands-on check.
- Owner: "Do the NPM test next". Brave and the preview were closed (checked processes first). Full `npm test` on
  `main` at `af68574` (+ this uncommitted HANDOFF note), 20:2x local: **exit 0**, units 440/440, **716** native PASS
  lines (counted as lines starting with `PASS`, same method as before; 711 at the 0.1.31 gate + 5 new stages),
  0 FAIL, spike 87/0/0, save-as 23/23 (BUG-153 stage PASS), text-editing 27/27 (blocked Save link as: interrupted,
  "Transfer failed", 0 requests), clipboard 14/14 restored and verified, serial 7 + 1 NOT RUN as designed (no
  `--port`), accessibility 18/0 at all five scales, install 22. The `Download resume summary: 0 PASS` line is the child
  process; the stage summary is 6 PASS. 4 screenshot artifacts NOT CAPTURED ("display surface not available"), not
  evidence either way.
- Still NOT RUN: package build and `test:packaged` (native 83 unverified), open-bugs runner, YouTube canary.
- Next: 0.1.32 candidate (package, `test:packaged`, canary, publish) when the owner asks.

## 2026-12-16 (afternoon, later) — Claude Code: 0.1.31 published, verified, merged; radio PASS; USB kit on E:; D: backup

- Owner: "confirmed installed on my PCs. also the radio is plugged in via USB to do the radio test if needed. then
  publish, merged to main. refresh E: kit and back up repo on D: drive."
- **Published 0.1.31** (`publishedAt` 2026-12-16T21:09:36Z, 13:09 local). Read-only checks PASS: signature with the
  repository key; 79/79 files on the share, in the candidate and in this PC's install (`current` → `app-0.1.31`,
  `app-0.1.30` kept; helper: `updated 0.1.31 (previous 0.1.30)`, `removed app-0.1.29`). Other PC: owner report only.
- **Radio:** `test:serial --port=COM4` (USB 36B7:FFFF) **8 PASS, 0 NOT RUN**, first run.
- **Merged:** `main` fast-forwarded `b269308` → `71f8de7` (`claude/release-0-1-31`); this record is one more docs commit,
  made on the branch in the worktree and fast-forwarded onto `main`. Branch kept. Not pushed. Next free **BUG-153**.
- **USB kit:** stick is now **`E:`** (exFAT, "Untitled"). 0.1.30 kit renamed to
  `E:\VOID HORIZON Install Kit (0.1.30, replaced 2026-12-16)`, not deleted; the 0.1.29 and "0.1.30 without warning" kits
  are still there too (owner decides). New kit 0.1.31, bootstrap `ed0338e8…1d20`; stick check PASS, 13 checks, 0
  failures. Other projects' folders on the stick untouched. Ledger `docs/RC-0-1-31-2026-12-16.md` has the details.
- **Backup:** made right after this docs commit in a new dated folder under `D:\Void Horizon Backup` (same layout as the
  2026-12-13 ones, which were kept): `void-horizon.bundle`, `repo`, `RESTORE.txt`.
- NOT RUN: installing from the new kit; owner hands-on checks of 45.8.0 and the YouTube label in the installed app.
- Next: the preview exit list (README "Leaving development preview"): M1–M15 on 0.1.31, owner real-site checks for
  BUG-141/142/143 and BUG-125/126/127, then the recorded sign-off.

## 2026-12-16 (afternoon) — Claude Code: 0.1.31 candidate (Electron 45.8.0) gated

- Owner: "Run 0.1.31 gates"; asked whether to include Electron 45.8.0 (released 2026-12-16 19:48 UTC, npm `latest`):
  "Include 45.8.0".
- Share `latest.json` read first: 0.1.30 published 2026-12-13, so **0.1.31**.
- Branch **`claude/release-0-1-31`** from `main` / `b269308`: **`0a1eb6f`** Electron 45.8.0 (patch `electron_45_8_0.py`);
  **`033207c`** version 0.1.31 (patch `release_0_1_31_version.py`); **`d2ee812`** canary row. Both patches replay 0;
  lockfile by npm only for the named lines. This record and the ledger are in the ensuing docs commit. Not merged, not
  pushed, **not signed or published**.
- Gate `rc-0-1-31-2026-12-16` at `033207c` in the main checkout, 12:41–13:05 local, one complete run, first attempt:
  clean install, v45.8.0, typecheck, lint, audits 0/0, full `npm test` (units 439/439, **711** native PASS lines, 0 FAIL,
  clipboard restored), builds, youtube-regression 7/7, open bugs 20/20 with packaged 99/99, e2e-update 6/6, Strict
  canary 5/0/0. Ledger: `docs/RC-0-1-31-2026-12-16.md` (hashes, commands, NOT RUN list).
- Gate logs are UTF-16 (Windows PowerShell `*>`); convert before grepping (`iconv -f UTF-16 -t UTF-8`).
- Branch juggling: the main checkout held `claude/release-0-1-31` for the gate; it was switched to `main` so this
  worktree could commit the docs, then back to the release branch (the state the publish step expects).
- No defect found. Next free **BUG-153**.
- Next (owner): publish (command in the ledger). Then (agent): verify share and install read-only, merge the branch,
  rename the 0.1.30 kit aside on the stick, build and check the 0.1.31 kit (command in the ledger).

## 2026-12-16 (later) — Claude Code: BUG-152 semver advisory fixed

- Owner: "Fix BUG-152".
- Branch **`claude/bug-152-semver`** (same worktree) from `main` / `7903bcc`. Fix **`16442b6`** (lockfile only, by
  `npm update semver --package-lock-only --ignore-scripts`; no patch script, as BUG-103). This record is in the ensuing
  docs commit. Not merged, not pushed, not released.
- `semver` 7.8.5 → **7.8.6**, one lockfile entry, within every parent range; `package.json` unchanged.
- PASS (automated, this PC): clean `npm ci` (Electron re-downloaded, v45.7.0); `npm ls semver` all 7.8.6; `npm audit` 0
  and `npm audit --omit=dev` 0; typecheck, lint, build; units 439/439; throwaway package `bug152-2026-12-16` built
  through `@electron/packager`: no semver inside `app.asar`, same 2,422-entry file list as the 0.1.30 candidate,
  bundled `node_modules` byte-identical (only the five `957d54d` files differ). Package and extracts deleted.
- NOT RUN: full `npm test`, `test:packaged`, update E2E (they belong to the next release gate). BUG-152
  Verified/Closed. Next free **BUG-153**.
- Next: a 0.1.31 candidate can carry the YouTube default and this fix.
- **Later the same day:** owner: "Merge to main". `main` fast-forwarded `7903bcc` → `5b8ccd8`; this note is one more
  docs commit, made on the branch and fast-forwarded onto `main`. Branch kept. Not pushed. The main checkout's own
  `node_modules` still holds semver 7.8.5 until its next `npm ci` (the release gate starts with one).

## 2026-12-16 — Claude Code: YouTube video-ad removal on by default, no longer experimental

- Owner: "I think we can now remove the experimental off the youtube ads part. I haven't seen an ad since the last
  major update work to the horizon shield. What else is left on the list to get it off the developmental preview",
  then "Yes, on by default".
- Branch **`claude/youtube-ads-experimental-removal-21b9cb`** (worktree) from `main` / `d585ff9`. Implementation
  **`957d54d`** (patch `tools/patches/youtube_ads_default_on.py`, replay 0); this record is in the ensuing docs commit.
  Not merged, not pushed, **not released** (app still 0.1.30).
- Change: label **Remove YouTube video ads**; `DEFAULT_PREFERENCES.removeYouTubeVideoAds = true`; files older than
  schema 7 read as on; a saved schema 7/8 choice, on or off, is kept (no schema bump); damaged value resets to on. The
  status text when on ends "If YouTube shows an ad-blocker warning, turn this off and reload the page." The pipeline
  still starts off and the normal profile applies the saved choice before any window (`applyShieldPreferences`).
  Both owner PCs already have it ticked, so nothing changes there; a new kit install gets it on.
- PASS (automated, this PC, after `npm ci`): Electron v45.7.0; typecheck, lint, build; units **439/439** (baseline
  438/438 before the change, +1 test: saved Off stays off); `test:youtube-regression` **7/7** stages (evidence
  `test-results/youtube-regression/2026-12-16T20-27-08-747Z`, player suite includes "a fresh profile starts On");
  `test:preferences` 5 PASS; `test:save-as` 22 PASS; `test:accessibility` 18/0 at each of four scales.
- NOT RUN: full `npm test`, package build and `test:packaged` (no packaged check depends on this default; grep of
  `test/packaged` and `test/open-bugs` found no YouTube references), Layer 2 live canary (it sets the setting on
  explicitly, so its measurement is unchanged), owner check in the running app.
- **BUG-152** (new, Open, Low): `npm audit` and `npm audit --omit=dev` each report 1 moderate, `semver` 7.8.5
  (GHSA-rfgr-cjwv-66j6), through `@electron/packager`, `typescript-eslint` and `electron` → `@electron/get`. Clean on
  2026-12-13; blocks the next release's audit gate. Fix is lockfile-only (7.8.6). Next free **BUG-153**.
- Docs: README (new Dec 16 entry, setting text in four places, the stale "Leaving development preview" paragraph
  rewritten to the current remaining list), `docs/YOUTUBE-ADS.md` (Dec 16 section), `docs/YOUTUBE-CANARY.md`,
  `docs/ARCHITECTURE.md`, Bug Tracker (BUG-128 note, BUG-152).
- Commit-message file: a hook refuses writes to the main checkout's `.git\worktrees\…` from a worktree session, so the
  message was written to the session scratchpad and passed with `git commit -F`.
- **What is left before "Development preview" comes off** (told to the owner): M1–M15 hands-on checks on one exact
  candidate (last full set 2026-10-11); owner real-site checks for BUG-141/142/143 and downloads for BUG-125/126/127;
  record that the other PC updated to 0.1.30 (owner, 2026-12-13) in `docs/RC-CHECKLIST.md`; then a recorded personal
  stable sign-off, and only then change the "Development preview" text (`src/main/browser-shell.ts:41`,
  `src/ui/index.html`, `src/ui/browser.ts:228`) and the README status block. BUG-021 owner-accepted; BUG-150 separate.
- Next: fix BUG-152 before the next release candidate.
- **Later the same day:** owner: "Merge to main". `main` fast-forwarded `d585ff9` → `ee0578d`; this note is one more
  docs commit, made on the branch and fast-forwarded onto `main` (a hook refuses edits in the main checkout from a
  worktree session). Branch kept. Not pushed. Not released: installed PCs stay on 0.1.30 until the next version.

## 2026-12-13 (evening, later) — Claude Code: installer warns about Smart App Control (BUG-150, partial)

- Owner: "add it in" (the installer warning).
- Branch **`claude/bug-150-sac-warning`** from `main` / `6edcf5f`. Fix **`8614584`**; this record is in the ensuing docs commit.
  Merged and kit rebuilt later the same evening (below). Not pushed. No app or package change: 0.1.30 stays as published.
- Smart App Control on: the installer explains the block and defaults to No. Evaluation: a note. Off: unchanged.
- PASS (automated): RED first; `test:install` 22/22; typecheck, lint, build; Windows Sandbox with Smart App Control on
  (Enter: nothing created; y: installed, then blocked as warned). Units and full `npm test` NOT RUN (installer script only).
- BUG-150 stays **Open** (the app is still unsigned), BUG-151 Investigating. Next free **BUG-152**.
- **Later the same evening:** owner: "yes merge and rebuild the kit". `main` fast-forwarded `6edcf5f` → `c17d8dc`; this note
  is one more docs commit on `main`. The earlier kit was renamed to
  `F:\VOID HORIZON Install Kit (0.1.30 without warning, replaced 2026-12-13)`, not deleted; new
  `F:\VOID HORIZON Install Kit` (0.1.30, bootstrap `0d6c9557…e75f`) has the warning. Stick check PASS, 14 checks, 0
  failures. Details in `docs/RC-0-1-30-2026-12-13.md`.
- Next: owner decision on code signing (BUG-150). NOT RUN: installing from this exact kit.
- **Radio (BUG-151 closed):** owner: Quansheng UV-K6 radios sometimes drop the connection and show scribbled lines on their
  screen until restarted; "so that's what happened there". Ask about the radio's screen before debugging an empty list.
- **Signing research** for the owner is in BUG-150 (Azure Artifact Signing, about $9.99/month). Nothing bought or set up.
- **Backup:** made right after this docs commit, in a new dated folder under `D:\Void Horizon Backup` (same layout as the
  14:16 one, which was kept).

## 2026-12-13 (evening) — Claude Code: radio and Sandbox checks; Smart App Control blocks the app (BUG-150)

- Owner: "Ok its changed to private. Updated my other PC and it works. Radio is plugged in for the serial check and do the
  sandbox test since i have wsb installed".
- `main`; docs only, no source change. Not pushed. Next free **BUG-152**.
- **Share:** works from the other PC (owner). Network is Private now; the Public SMB-In rule was disabled again with the
  owner's administrator approval. Only `FPS-SMB-In-TCP-V2` (Domain, Private) is on.
- **Radio:** `test:serial --port=COM4` (listed as "PUYA CDC DEMO", USB 36B7:FFFF): first run failed on a briefly empty
  port list, then 6/6 runs 8 PASS. **BUG-151**, Investigating, not reproduced in 25 recorded openings.
- **Sandbox:** 0.1.30 kit installs on a clean Windows (36 s, 79/79), but **Smart App Control blocks the unsigned
  `VOID HORIZON.exe`** from starting. **BUG-150**, High on such PCs, Open. The rest of the Sandbox run is NOT RUN; the
  guest's protection was not switched off. Evidence `test-results/rc-0-1-30-sandbox/`; sandbox closed.
- Next (owner decision on BUG-150): a trusted code-signing certificate (paid), and/or an installer check that warns before
  installing. To finish the Sandbox run, the owner would have to approve turning Smart App Control off in the guest.

## 2026-12-13 (later) — Claude Code: 0.1.30 published, verified, merged; share firewall rules restored; USB kit on F:

- Owner: "i think the share got turned off in the firewall. check it turn it back on. updated here. then merge to main
  build the new kit".
- **Published 0.1.30** (14:57 local). Read-only checks PASS: signature; 79/79 files on the share, in the candidate and in
  this PC's install (`current` → `app-0.1.30`, `app-0.1.29` kept).
- **Share:** the two inbound "File and Printer Sharing (Restrictive) (SMB-In)" rules had been disabled on 2026-12-12
  08:22:19 (firewall log: owner's account, through WMI; who ran it is unknown). Re-enabled both with the owner's
  administrator approval; nothing else changed. This was an explicit owner request; the standing rule in
  `docs/UPDATES.md` (agents never change sharing or firewall settings) still applies otherwise. The Wi-Fi is marked
  Public here; `INSTALL.md` asks for Private (owner decides).
- **Merged:** `main` fast-forwarded `0466680` → `8c58daa` (`claude/release-0-1-30`); this record is one more docs commit on
  `main`. Not pushed. Next free **BUG-150**.
- **USB kit:** stick `F:`. 0.1.29 kit renamed to `F:\VOID HORIZON Install Kit (0.1.29, replaced 2026-12-13)`, not deleted.
  New 0.1.30 kit (bootstrap `8767886e…b87a`); stick check PASS, 13 checks, 0 failures. Ledger has the details.
- NOT RUN: reaching the share and updating from another PC; installing from the kit. The `D:` backup of 14:16 predates
  0.1.30.
- Next: owner runs About → **Check now** on another PC. If it still fails, check that PC's own network type and
  `Test-NetConnection DESKTOP-HOME -Port 445` there.

## 2026-12-13 (afternoon) — Claude Code: 0.1.30 candidate (Electron 45.7.0) gated; published later (see above)

- Owner: "merge to main, do the release gates and then refresh the install kit on F: drive".
- **Merged:** `main` fast-forwarded `0d50443` → `0466680` (`claude/electron-45-7-0`). Not pushed.
- Branch **`claude/release-0-1-30`** from there: **`97f7ca7`** version 0.1.30; **`774ba9a`** BUG-149 (test harness). This
  record is in the ensuing docs commit. Not merged, not pushed, **not signed or published**.
- **BUG-149** (Verified/Closed): the first gate run stopped in `test:shell`; a real mouse pointer resting over the test
  window ended the injected tab drag (5 of 11 runs). The stage now moves its window beside the pointer; 12/12 after.
  Not an app defect. Next free **BUG-150**.
- Gate `rc-0-1-30-2026-12-13` at `774ba9a`, 14:28–14:52 local, one complete run: clean install, v45.7.0, typecheck, lint,
  audits 0/0, full `npm test` (units 438/438, **710** native PASS lines, 0 FAIL, clipboard restored), builds,
  youtube-regression 7/7, open bugs 20/20 with packaged 99/99, e2e-update 6/6, Strict canary 5/0/0. Ledger:
  `docs/RC-0-1-30-2026-12-13.md`.
- **USB kit NOT refreshed:** the builder copies the signed release from the share, which still has 0.1.29. Stick is
  `F:` today with the 0.1.29 kit, untouched.
- Next (owner): publish (command in the ledger). Then (agent): verify share and install read-only, merge this branch,
  rename the 0.1.29 kit aside, build and check the 0.1.30 kit (command in the ledger).
- Lesson: injected mouse drags share the window with the real pointer; keep test windows clear of it.

## 2026-12-13 — Claude Code: Electron 45.7.0 in source; repository backup on D:

- Owner: "Update to the latest Electron version. looks like a small bump. then back up the repo on D: drive".
- Live check: `npm view electron` `latest` = **45.7.0** (released 2026-12-09). A minor number but a small change:
  Chromium 156.0.8078.129 and Node 24.23.0 unchanged; backported fixes from upstream ANGLE, Chromium, Dawn, icu, Skia,
  V8 and WebRTC (#56260). No CVE IDs or breaking changes listed in the release notes.
- Branch **`claude/electron-45-7-0`** from `main` / `0d50443`. Implementation **`610f827`** (patch
  `tools/patches/electron_45_7_0.py`, replay 0; lockfile by npm, Electron lines only). This record is in the ensuing
  docs commit. Not merged, not pushed, **not released**: the app version is still 0.1.29, and the published and
  installed 0.1.29 stays on 45.6.2. No defect found; next free **BUG-149**.
- PASS (automated, this PC; Brave and the installed app not running): `npx electron --version` v45.7.0; `npm audit` 0;
  typecheck, lint; full `npm test` 13:57–14:09 local exit 0, units 438/438, **710** native PASS lines (709 + the BUG-148
  stage), 0 FAIL, clipboard 14 (restored and verified), serial 7 + 1 NOT RUN as designed. Log
  `test-results/electron-45-7-0-full-test-2026-12-13.log`. Strict YouTube canary **5/0/0** at `610f827` (no ad seen in
  5 plays; row in `docs/YOUTUBE-CANARY.md`).
- NOT RUN: package gate, open-bug gate, update E2E (release steps); owner check on 45.7.0.
- **Backup:** made right after this docs commit in a new dated folder under `D:\Void Horizon Backup` (`D:` is now the
  fixed "USB Game Drive SSD", not the kit stick): `void-horizon.bundle` (all branches), `repo` (clone with the source
  files) and `RESTORE.txt`. Left out: `node_modules`, `out`, `release` (66 GB), `test-results`, `.claude`, browser
  profiles and the release signing key. The older full copy `D:\Void Horizon` (2026-12-03, at `c36495e`) was not touched.
- Next (when the owner asks): merge to `main`; for the PCs to get 45.7.0, prepare and gate 0.1.30.

## 2026-12-08 (evening) — Claude Code: BUG-148 kit README date

- Owner: "fix BUG-148".
- Branch **`claude/bug-148-kit-local-date`** from `main` / `18d884a`. Fix **`17c82f1`**; this record is in the ensuing
  docs commit. Not merged, not pushed, not released (build-PC script only; nothing in the app or its package changes).
- `scripts/release-kit.mjs` dates the kit README with the local calendar day. Regression in `test/install/run.ts`
  builds the kit with `TZ` on another day than UTC (precondition asserted); `runScript` gained an optional env argument.
- PASS (automated, this PC): RED first (`README says "2026-12-09"`, Etc/GMT+12 was 2026-12-08); then `test:install`
  **21/21**, typecheck, lint, build, units 438/438, `test:updates` 6/6; a real kit built from the share into the
  scratchpad at 16:49 local said "made 2026-12-08" (deleted afterwards; stick untouched). BUG-148 Verified/Closed.
  Next free **BUG-149**. Still not closed (unchanged): BUG-021 Blocked (upstream), BUG-140 Investigating, BUG-141 and
  BUG-143 Fixed — awaiting verification (owner checks on real sites).
- NOT RUN: full `npm test` and the package gate (the change is a build-PC script and the install suite only; neither
  is packaged). The kit on `F:` keeps its 2026-12-09 line until the next kit build.
- Next: merge to `main` when the owner asks.
- **Later the same evening:** owner: "merge to main". `main` fast-forwarded `18d884a` → `39e883d`; this note is one more
  docs commit on `main`. Branch kept. Not pushed. Nothing pending; the next kit build gets the local date.

## 2026-12-08 — Claude Code: 0.1.29 published, verified, merged; USB kit rebuilt on F:

- Owner: "published and PCs shows the new 45.6.2, verify it and merge to main. refresh the install kit".
- **Published 0.1.29** (`publishedAt` 2026-12-09T00:34:29Z, 16:34 local). Read-only checks PASS: share signature with
  the repo key via the app's `verifySignedManifest`; 79/79 files match on the share, in the candidate and in this PC's
  install (`current` → `app-0.1.29`; helper: `updated 0.1.29 (previous 0.1.28)`, `removed app-0.1.27`). Log
  `test-results/rc-0-1-29-published-check.log`.
- **Merged:** `main` fast-forwarded `91d567a` → `1c59f4e` (`claude/release-0-1-29`); this record is one more docs commit
  on `main`. Branch kept. Not pushed.
- **USB kit:** stick still **`F:`**. 0.1.28 kit renamed to `F:\VOID HORIZON Install Kit (0.1.28, replaced 2026-12-08)`,
  **not deleted** (owner decides); the 0.1.27 kit was already gone. New `F:\VOID HORIZON Install Kit` (0.1.29,
  bootstrap `ed8ced89…4e6d`); read-only stick check PASS, 12 checks, 0 failures. Other folders untouched.
- **BUG-148** (Low, Open): the kit README dates the kit in UTC ("made 2026-12-09" for a Dec 8 evening build),
  `scripts/release-kit.mjs:90`. Next free **BUG-149**.
- Next: nothing pending for 0.1.29. Optional small fix: BUG-148 (local date in the kit README). NOT RUN: Sandbox/other-PC
  install from the kit. Next kit: check the stick's letter before renaming anything.

## 2026-12-08 — Claude Code: 0.1.29 candidate (Electron 45.6.2) gated (published later; see above)

- Owner: "Recent work was merged to main, now there's a new Electron engine update. lets get it in and run the release
  gates". Live check: `npm view electron` `latest` = **45.6.2** (released 2026-12-08, patch): Chromium 156.0.8078.129
  and Node 24.23.0 unchanged; fixes Ctrl+C in detached apps' child consoles (#56198) and slow V8 code-cache script
  loading (#56248); no CVEs or breaking changes listed. Share `latest.json` read first: 0.1.28 published 2026-12-05,
  so this is **0.1.29** (tab rearrangement + BUG-146 + Electron 45.6.2).
- Branch **`claude/release-0-1-29`** from `main` / `91d567a`. Commits: **`c63d904`** Electron 45.6.2 (patch
  `electron_45_6_2.py`); **`f8f52d3`** version 0.1.29 (patch `release_0_1_29_version.py`); **`30e785c`** BUG-147 harness
  fix (patch `BUG-147_open_bug_shell_marker.py`). All replay 0; lockfile by npm only for the named lines. This record
  is in the ensuing docs commit. Not merged, not pushed, **not signed or published**.
- **BUG-147** (test harness): the open-bug gate's `blank-popup` group still required `Shell summary: 32 PASS`; tab
  rearrangement added a 33rd shell stage and was merged after `test:packaged` only. All other plan markers match the
  current suites. Verified/Closed. Next free **BUG-148**.
- Gate `rc-0-1-29-2026-12-08` at `f8f52d3`, 16:01–16:23 local: `npm ci`; v45.6.2; typecheck/lint; audits **0/0**; full
  `npm test` exit 0 (units 438/438, **709** native PASS lines, 0 FAIL, clipboard 14 restored and verified, serial 7 + 1
  NOT RUN); builds; youtube-regression 7/7; e2e-update 6/6; Strict canary 5/0/0. **Open bugs: first run FAIL** (BUG-147,
  4 PASS / 1 FAIL / 15 NOT RUN); after the fix, **rerun on the same packages 20/20 PASS, packaged 99/99**. Ledger:
  `docs/RC-0-1-29-2026-12-08.md`.
- NOT RUN: owner check of tab drag/window placement on the packaged build; device update 0.1.28 → 0.1.29 and rollback;
  Sandbox install; serial hardware stage.
- Next (owner): publish `rc-0-1-29-2026-12-08` (command in the ledger, passphrase typed by the owner). Then (agent):
  verify share and install read-only; merge `claude/release-0-1-29` to `main` when asked; check the stick's drive letter,
  rename the 0.1.28 kit aside and build the 0.1.29 kit with (if the stick is still `F:`)
  `npm run release:kit -- --build-label=rc-0-1-29-2026-12-08 --share="C:\VoidHorizonUpdates" --update-share="\\DESKTOP-HOME\VoidHorizonUpdates" --out="F:\VOID HORIZON Install Kit"`,
  then the read-only stick check.
- Lesson: when a suite gains a stage, update its literal marker in `test/open-bugs/plan.ts` in the same commit (or run
  `test:open-bugs` before merging).

## 2026-12-07 (evening) — Claude Code: BUG-146 YouTube Shorts cut off

- **Later (2026-12-08):** owner-confirmed on the preview: "looks good now"; owner then asked to "Run the full npm test and
  package gate, merge to main". Brave was closed; only background `msedge` processes ran.
  - Full `npm test` at `0244a90`, 06:44–06:54 local: exit 0, **709** native PASS lines (708 + 1, same counting), 0 FAIL,
    units 438/438, spike 87/0/0, shell 33, restore 11, private 12, clipboard 14 (restored and verified), serial 7 + 1
    NOT RUN as designed. Log `test-results/bug-146-full-test-2026-12-08.log`.
  - Package gate `bug-146-2026-12-08` (production + fixture): exit 0, `test:packaged` **99 PASS** (no packaged stage
    added; `native.passed` 79 unchanged); `window-placement` is in the packaged `app.asar`. Logs
    `test-results/bug-146-2026-12-08-*.log`.
  - BUG-146 **Verified/Closed**. **Merged:** `main` fast-forwarded `54e7b5a` → this docs commit. Branch kept. Not
    pushed, not released. Next: 0.1.29 (tab rearrangement + BUG-146) when the owner asks.

- Owner (two photos, VOID HORIZON and Brave, same Short, 100 %): "youtube shorts videos are off center on normal zoom.
  Compared to Brave Browser, it's fully shows at normal zoom. Lets get that fix in next."
- Branch **`claude/bug-146-window-placement`** from `main` / `54e7b5a`. Not merged, not pushed, not released.
  Next free **BUG-147**.
- Diagnosis (measured, not guessed): the display is 1440×900 at 200 % (work area 852). A hidden-window probe of the same
  Short showed YouTube's Shorts player never goes below 315×576 and needs **≥ 632 px** of page (600→630 cut 31→1 px).
  VOID HORIZON always opened at 1280×800 (765 px content − 132 px header = **633**) and never remembered a resize, move
  or Maximize; Brave opens near full height and remembers. The comments panel was open in the photo, which moves the
  player left in any browser. Probes lived in the session scratchpad (not checked in).
- Fix: `src/main/window-placement.ts` (new) + `BrowserShell`/`BrowserWindows`/`main.ts` via
  `tools/patches/BUG-146_window_placement.py` (16 hunks; replay 0). Full-height first window (≈685 px page here);
  `<userData>/window.json` saves restored bounds + Maximize on normal-window close; restored bounds are fitted inside
  a current display; private windows cascade and save nothing. Design in `docs/ARCHITECTURE.md` → "Window placement".
- PASS (automated, this PC, test windows visible): typecheck, lint (changed files), build; units **438/438** (6 new);
  `test:restore` **11/11** (1 new, patch `BUG-146_window_placement_tests.py`, replay 0); `test:private` 12/12;
  `test:scheduled` 7/7.
- NOT RUN: full `npm test`; package gate; owner check on a preview with the real Short.
- Limit: work areas under ~800 px tall still leave < 632 px of page (taller header than Brave's); compacting the header
  is a separate owner decision.
- Next: owner preview with a throwaway profile: `npm run build`, then
  `npx electron . --user-data-dir="$env:TEMP\vh-shorts-preview"`. Open `https://www.youtube.com/shorts/6SuyYv9agKE`;
  the whole player should show. Resize/maximize, close, start the same command again: the window comes back the same.
  Then full `npm test`, package gate, merge when asked.

## 2026-12-07 — Claude Code: tab rearrangement

- **Later the same day:** owner-confirmed on the throwaway-profile preview: "tab drag works". Owner then asked to "run
  the gate and merge to main". The owner closed the preview window and Brave first (only background `msedge` processes
  remained); owner warned in chat.
  - Full `npm test` at `37ff9c8`, 12:06–12:16 local: exit 0, **708** native PASS lines (706 + 2, counted as lines
    starting with `PASS`, same method as 12-05), 0 FAIL, units 432/432, spike 87/0/0, shell 33/33, restore 10/10,
    clipboard 14/14 restored and verified, serial 7 + 1 NOT RUN as designed. Log
    `test-results/tab-rearrange-full-test-2026-12-07.log`.
  - Feature package gate, label `tab-rearrange-2026-12-07` (production + fixture): `test:packaged` **99 PASS**, exit 0
    (no packaged stage added; `native.passed` 79 unchanged). Logs `test-results/tab-rearrange-2026-12-07-*.log`.
  - **Merged:** `main` fast-forwarded `8f286c2` → this docs commit on `claude/tab-rearrange`. Branch kept. Not pushed,
    not released. Next: include it in 0.1.29 when the owner asks.

- Owner: "Next feature I want to add in is tab rearrangement. right now each tab is static."
- Branch **`claude/tab-rearrange`** from `main` / `8f286c2`. Implementation **`1dfb07e`**; this record is in the ensuing
  docs commit. Not merged, not pushed, not released. No defect found; Bug Tracker unchanged; next free **BUG-146**.
- Behavior: drag a tab sideways in the strip (mouse/pen, 6 px threshold; the strip scrolls near its ends) or press
  **Ctrl+Shift+PageUp / PageDown** (from a page or the UI) to move the current tab one place. Escape mid-drag puts it
  back. Dragging never selects a tab, so a saved tab stays unloaded. Saved-tab order, `activeIndex`, Ctrl+1…9 and
  Ctrl+Tab follow the new order. Design in `docs/ARCHITECTURE.md` → "Tab rearrangement".
- Files: `TabManager.move` (`src/main/tabs.ts`), `move-tab` command (`src/shared/browser.ts`, `src/main/browser-shell.ts`
  incl. shortcut), new `src/ui/tab-drag.ts` (pointer events, no HTML drag and drop; served via `ui-protocol.ts`
  allowlist), strip DOM now follows state order (`src/ui/browser.ts`), drag styling (`browser.css`). Patches
  `tools/patches/tab_rearrange.py` (11 hunks) and `tab_rearrange_tests.py` (4 hunks), both replay 0.
- PASS (automated, this PC, Electron 45.6.1, test windows visible; Brave was open): baseline typecheck, lint, build,
  units 431/431. After: typecheck, lint (whole repo), build; units **432/432** (1 new); `test:shell` **33/33** (1 new:
  real mouse input to the UI drags a playing tab and a dormant saved tab, preview before drop, refusals, Escape and
  its release, jitter still clicks, keys from UI and website, audio continues, saved tab never requested);
  `test:restore` **10/10** (1 new: rearranged dormant order and selection survive restart, nothing requested);
  `test:reopen` 4/4; `test:accessibility` exit 0. RED: with the drag threshold set to 6000 in `out/`, the new shell
  stage times out; rebuilt clean.
- NOT RUN: full `npm test`; package gate (no packaged stage added, so `native.passed` stays 79); a real cursor drag
  (injected input goes straight to the UI renderer, so dragging below the strip over the page view is unproven);
  owner check.
- Not implemented: moving tabs between windows or out into a new window; touch dragging (a finger scrolls the strip);
  a screen-reader announcement of the new position.
- Next: owner tries it on a source preview with a throwaway profile: `npm run build`, then
  `npx electron . --user-data-dir="$env:TEMP\vh-tabs-preview"`. Open four or five sites, drag tabs left and right
  (also drag down over the page and back while holding the button), press Escape mid-drag, try
  Ctrl+Shift+PageUp/PageDown, restart and check the order. Then full `npm test`, package gate, merge and release when
  asked.

## 2026-12-05 — Claude Code: 0.1.28 published, verified, merged; USB kit rebuilt on F:

- Owner: "published on all my PCS and they show the latest 45.6.1 ! verify it, merge to main and refresh the install kit".
- **Published 0.1.28** (`publishedAt` 2026-12-05T17:42:05Z, 09:42 local). Read-only checks PASS: share signature with the
  repo key via the app's `verifySignedManifest`; 79/79 files match on the share, in the candidate and in this PC's
  install (`current` → `app-0.1.28`; helper: `updated 0.1.28 (previous 0.1.27)`, `removed app-0.1.26`). Log
  `test-results/rc-0-1-28-published-check.log`.
- **Merged:** `main` fast-forwarded `dac9e7f` → `f01503b` (`claude/release-0-1-28`); this record is one more docs commit
  on `main`. Branches kept. Not pushed. Next free BUG-146.
- **USB kit:** the stick is **`F:`** today; `D:` is now a fixed 1 TB USB hard drive (`usbHDD1TB`, owner's media), not
  touched. 0.1.27 kit renamed to `F:\VOID HORIZON Install Kit (0.1.27, replaced 2026-12-05)`, **not deleted** (owner
  decides); the older renamed kits were already gone. New `F:\VOID HORIZON Install Kit` (0.1.28, bootstrap
  `cccbdf43…943a`); read-only stick check PASS, 12 checks, 0 failures. Other folders on the stick untouched.
- Next: nothing pending for 0.1.28. NOT RUN: Sandbox/other-PC install from the kit; a printout from the installed app.
  Next kit: check which letter the stick has (it was D: before, F: now) before renaming anything.

## 2026-12-05 — Claude Code: 0.1.28 candidate (Electron 45.6.1) gated (published later; see above)

- Owner: "there's a minor electron update, so get that in. Run the release gates". Live check: `npm view electron`
  `latest` = **45.6.1** (2026-12-03; a patch release): Chromium .114 → **.129** (#56144) and backported upstream ANGLE,
  Chromium, Dawn, dxc, leveldb, Skia and V8 fixes (#56151); Node 24.23.0 unchanged; no CVEs or breaking changes listed.
  Share `latest.json` read first: 0.1.27 published 2026-12-02, so this is **0.1.28**.
- Branch **`claude/release-0-1-28`** from `main` / `dac9e7f` (includes Print selection). Commits: **`50aca6a`** Electron
  45.6.1 (patch `electron_45_6_1.py`); **`498a710`** BUG-145 DOMPurify 3.4.17 → 3.5.1 (patch `BUG-145_dompurify_3_5_1.py`);
  **`4c5d84f`** version 0.1.28 (patch `release_0_1_28_version.py`). All patches replay 0; lockfile changes by npm only
  for the named packages. This record is in the ensuing docs commit. Not merged, not pushed, **not signed or published**.
- **BUG-145** (found by the post-install audit): `npm audit --omit=dev` reported 1 high in shipped DOMPurify ≤3.4.18
  (GHSA-qm7q-q8h9-jg8q, GHSA-hrxw-jjj6-2g2j, `SAFE_FOR_TEMPLATES` bypasses). Not exploitable here (option never set, no
  template engine), but 3.4.x gets no more fixes and the gate needs 0. Release notes for 3.5.0/3.5.1 reviewed; nothing we
  use changes. `test:viewer` 26/26 before the gate. Verified/Closed. Next free **BUG-146**.
- Gate `rc-0-1-28-2026-12-05` at `4c5d84f`, 09:09–09:30 local: `npm ci`; v45.6.1; typecheck/lint; audits **0/0**; full
  `npm test` exit 0 (units 431/431, **706** native PASS lines, 0 FAIL, clipboard 14 restored, serial 7 + 1 NOT RUN);
  builds; youtube-regression 7/7; e2e-update 6/6; Strict canary 5/0/0. **Open bugs: first run FAIL** at `native-save` —
  the harness helper `test\open-bugs\save-dialog.ps1:39` could not set the real Save dialog's filename (WM_SETTEXT, 5 s),
  17 groups not run; first occurrence on record, nothing in this release touches Save As. **Unchanged rerun on the same
  packages: 20/20 PASS, packaged 99/99.** Ledger: `docs/RC-0-1-28-2026-12-05.md`. If the Save-dialog helper fails again,
  file a test-harness bug.
- NOT RUN: a physical printout from the packaged build; device update 0.1.27 → 0.1.28 and rollback; Sandbox install.
- Next (owner): publish `rc-0-1-28-2026-12-05` (command in the ledger, passphrase typed by the owner). Then (agent): verify
  share and install read-only; merge `claude/release-0-1-28` to `main` when asked; rename the 0.1.27 kit to
  `D:\VOID HORIZON Install Kit (0.1.27, replaced <date>)` and build the 0.1.28 kit with
  `npm run release:kit -- --build-label=rc-0-1-28-2026-12-05 --share="C:\VoidHorizonUpdates" --update-share="\\DESKTOP-HOME\VoidHorizonUpdates" --out="D:\VOID HORIZON Install Kit"`,
  then the read-only stick check.

## 2026-12-05 — Claude Code: Print selection

- **Later the same day:** owner-confirmed on the throwaway-profile preview: "print selection works". Owner then asked
  to "run the gate and merge to main". Brave, VOID HORIZON and media apps were not running; owner warned in chat.
  - Full `npm test` at `8dfe93c`: exit 0, **706** native PASS lines (704 + 2), 0 FAIL, units 431/431, spike 87/0/0,
    text-editing 23/23, clipboard 14/14 restored and verified, serial 7 + 1 NOT RUN as designed. Log
    `test-results/print-selection-full-test-2026-12-05.log`.
  - Feature package gate, label `print-selection-2026-12-05` (production + fixture): `test:packaged` **99 PASS** (97 + 2),
    exit 0; both Print selection stages ran inside the ASAR. Logs `test-results/print-selection-2026-12-05-*.log`.
  - **Merged:** `main` fast-forwarded `c36495e` → this docs commit on `claude/print-selection`. Branch kept. Not pushed,
    not released. Next: include it in 0.1.28 when the owner asks.

- Owner: "hightlighted text, right click and print". Asked how; owner chose **selected text, plain** (over keeping
  formatting, or the whole-page dialog where you tick "Selection" yourself).
- Branch `claude/print-selection` from `main` / `c36495e`. Implementation **`8c1ff35`**; this record is in the ensuing
  docs commit. Not merged, not pushed, not released. No defect found; Bug Tracker unchanged; next free **BUG-145**.
- Behavior: non-editable selected text on a website → menu ends with **Print selection** → Windows print dialog over
  the browser window → plain text, line breaks kept. Not on fields, browser UI or viewer pages. Over 262,144
  characters: "Print selection (too long)", disabled. Design in `docs/ARCHITECTURE.md` → "Print selection"; new
  module `src/main/selection-print.ts`; backend seam `printText`. Patches `tools/patches/print_selection.py` (5 hunks)
  and `print_selection_tests.py` (11 hunks), both replay 0.
- Measured (probe, this PC, Electron 45.6.0): Chromium's `selectionText` carried all 293,409 selected characters. The
  real Windows 11 dialog opened over the probe window, Escape → `cancelled`, the print view was removed. The dialog
  says "This app doesn't support print preview" (same as page Print). The print page rendered as expected (screenshot
  checked: tags as text, wrapping, Ω/emoji/Hebrew).
- PASS (automated, this PC, test windows visible; owner warned in chat): baseline typecheck/lint/build, units 427/427.
  After: typecheck, lint, build; units **431/431** (4 new); `test:text-editing` **23/23** (2 new; dialog stubbed, real
  page printed to PDF, audio stage still PASS). RED: with escaping and CSP stripped from `out/`, the hostile-markup
  stage fails (a stylesheet request reached the fixture); rebuilt clean.
- NOT RUN: full `npm test`, package gate (expects `native.passed` 79 now), a real printout, owner check.
- Next: owner tries it on a source preview with a throwaway profile: `npm run build`, then
  `npx electron . --user-data-dir="$env:TEMP\vh-print-preview"`. Open any article, highlight a paragraph,
  right-click → Print selection → pick **Microsoft Print to PDF** (or the HP) → check only that text is on the page.
  Then full `npm test`, package gate, merge and release when asked.

## 2026-12-02 — Claude Code: 0.1.27 published, verified; lint ignores .claude; USB kit rebuilt (current)

- **Merged (owner: "merge to main"):** `main` fast-forwarded `d75342f` → `a936b70` (`claude/release-0-1-27`, which
  contains `claude/release-0-1-26`: 0.1.26 release commits, Electron 45.6.0, BUG-144, 0.1.27, lint scope). This note is
  one more docs commit on `main`. Branches kept. Not pushed. Working tree clean before this note. Next free BUG-145.
- Next: nothing pending for 0.1.27. Open limits unchanged (BUG-143's unsupported scriptlets, no uBlock update probe).

- Owner: "Ok published! Computers read the new update of 45.6.0. Also … exclude that folder … And then refresh the
  install kit on D: drive".
- **Published 0.1.27** (`publishedAt` 2026-12-02T17:20:57Z, 09:20 local). Read-only checks PASS: share signature with
  the repo key via the app's `verifySignedManifest`; 79/79 files match on the share, in the candidate and in this PC's
  install (`current` → `app-0.1.27`; helper: `updated 0.1.27 (previous 0.1.26)`, `removed app-0.1.25`). Log
  `test-results/rc-0-1-27-published-check.log`.
- **Lint:** `.claude/**` added to `eslint.config.mjs` ignores, commit **`b8d8307`** (patch
  `tools/patches/eslint_ignore_claude_worktrees.py`, replay 0). Files 2,675 → 317 (only the 2,358 `.claude` worktree
  copies dropped; src 92, test 193, scripts 15, tools 16 unchanged); 0 errors; 104 s → 13 s. Not in the package.
- **USB kit on `D:`** (removable stick): 0.1.25 kit renamed to `D:\VOID HORIZON Install Kit (0.1.25, replaced
  2026-12-02)`, not deleted; 0.1.24 kit from 11-28 also still there (owner decides). New `D:\VOID HORIZON Install Kit`
  (0.1.27, bootstrap `7df65d32…a538`); read-only stick check PASS, 12 checks, 0 failures (first run exposed a bug in my
  check script, fixed and rerun in full). Other folders on the stick untouched.
- Branch `claude/release-0-1-27`; latest implementation commit `b8d8307`; this record is in the ensuing docs commit.
  **Not merged** — `main` is still `d75342f` (0.1.26's release commits, 45.6.0, BUG-144, 0.1.27 and the lint change
  are all only on release branches). Not pushed. Next free BUG-145.
- NOT RUN: Sandbox/other-PC install from the kit; the 45.6.0 Windows dark-mode menu underline fix by eye.
- Next: merge `claude/release-0-1-27` to `main` (fast-forward from `d75342f`) when the owner asks. (Done; see above.)

## 2026-12-02 — Claude Code: 0.1.27 candidate (Electron 45.6.0) gated (published later; see above)

- **Correction:** 0.1.26 / Electron 45.5.0 **was published on 2026-11-29 17:25** (share `latest.json`; the
  `rc-0-1-26-2026-11-29` build). Earlier entries below that call it "not published" / "superseded, never published"
  were wrong; the owner's publish of `rc-0-1-26-2026-12-02` was refused ("The share already offers 0.1.26"). The share
  was left untouched. Before re-gating an "unpublished" candidate, read `C:\VoidHorizonUpdates\latest.json` first.
- Branch **`claude/release-0-1-27`** from `claude/release-0-1-26` / `7904b4c`; **`d728bea`** version 0.1.27 (patch
  `release_0_1_27_version.py`, replay 0; lockfile by npm) and the two 0.1.26 ledger corrections. Carries Electron
  45.6.0 (`b8dbdc8`) and BUG-144 (`f4c741c`). This record is in the ensuing docs commit. Not merged, not pushed, **not
  signed or published**. Next free BUG-145.
- Gate `rc-0-1-27-2026-12-02` at `d728bea`, 08:49–09:16 local, **all PASS on the first run**: `npm ci`; v45.6.0;
  typecheck/lint; audits **0/0**; full `npm test` exit 0 (units 427/427, 704 native PASS lines, 0 FAIL, clipboard 14
  restored, serial 7 + 1 NOT RUN); builds; youtube-regression 7/7; open-bugs 20/20 with package 97/97 (runtime
  45.6.0); e2e-update 6/6; Strict canary 5/0/0. Ledger: `docs/RC-0-1-27-2026-12-02.md`.
- Slip, repaired: after the gate, `npx asar extract-file … package.json` (run from the repo root) overwrote the
  working `package.json` with the packaged copy; restored with `git restore -- package.json` (committed `d728bea`
  content). No gate result affected. Extract into the scratchpad in future.
- `claude/release-0-1-26` (published 0.1.26 at `ef22ca6`, plus the 45.6.0 commits) is not merged to `main`; `main` is
  still `d75342f`. Merge when the owner asks.
- Next (owner): publish **`rc-0-1-27-2026-12-02`** (command in its ledger). Then (agent): verify share and install
  read-only; merge to `main` when asked; rename the 0.1.25 kit to `D:\VOID HORIZON Install Kit (0.1.25, replaced
  2026-12-02)` and build the 0.1.27 kit with
  `npm run release:kit -- --build-label=rc-0-1-27-2026-12-02 --share="C:\VoidHorizonUpdates" --update-share="\\DESKTOP-HOME\VoidHorizonUpdates" --out="D:\VOID HORIZON Install Kit"`,
  then the read-only stick check.

## 2026-12-02 — Claude Code: 0.1.26 re-gated on Electron 45.6.0 with BUG-144 (not publishable; see 0.1.27 above)

- Owner: "fix the audit first, then run the full gate".
- **BUG-144** (build tooling, Medium): implementation **`f4c741c`**, patch `tools/patches/BUG-144_build_tool_audit.py`
  (2 hunks, replay 0). Overrides glob 14.0.3 → **14.0.7**, minimatch 11.0.3 → **11.0.10**; cross-spawn 7.0.6 →
  **7.1.2** inside existing ranges (lockfile only). Lockfile changed exactly five packages (plus brace-expansion 5.1.2
  and `@isaacs/nonrecursive-glob-match` 1.1.0, both already in the tree). Verified/Closed. Next free **BUG-145**.
- Gate `rc-0-1-26-2026-12-02` at `f4c741c`, 07:05–07:31 local, one unattended run, **all PASS on the first run**:
  `npm ci`; v45.6.0; typecheck/lint; audits **0/0**; full `npm test` exit 0 (units 427/427, 704 native PASS lines,
  0 FAIL, spike 87/0/0, clipboard 14/14 restored, serial 7 + 1 NOT RUN); builds; youtube-regression 7/7; open-bugs
  20/20 with package 97/97 (runtime 45.6.0); e2e-update 6/6; Strict canary 5/0/0. Production and companion ASARs are
  byte-identical to the 11-29 candidate; only the executables (runtime) differ. Ledger: `docs/RC-0-1-26-2026-12-02.md`;
  the 11-29 ledger is marked superseded. This record is in the ensuing docs commit. Not merged, not pushed, **not
  signed or published**.
- Noticed, not changed: `eslint .` also lints ~2,300 files in old worktree copies under `.claude\worktrees\` (no ignore
  for `.claude` in `eslint.config.mjs`); lint passes, just slower. Owner decides.
- Next (owner): publish **`rc-0-1-26-2026-12-02`** (command in its ledger, passphrase typed by the owner). Then (agent):
  verify share and install read-only; merge `claude/release-0-1-26` to `main`; rename the 0.1.25 kit to
  `D:\VOID HORIZON Install Kit (0.1.25, replaced 2026-12-02)` and build the 0.1.26 kit with
  `npm run release:kit -- --build-label=rc-0-1-26-2026-12-02 --share="C:\VoidHorizonUpdates" --update-share="\\DESKTOP-HOME\VoidHorizonUpdates" --out="D:\VOID HORIZON Install Kit"`,
  then the read-only stick check.

## 2026-12-02 — Claude Code: 0.1.26 candidate moved to Electron 45.6.0 (gate result above)

- Owner: "There's a new Electron update on NPM.. lets get updated now. Electron 45.6.0". Checked live: `npm view
  electron` → 45.6.0, dist-tag `latest`, published 2026-12-02 05:30 UTC. Release notes (releases.electronjs.org):
  Chromium 156.0.8078.109 → **156.0.8078.114** (#56062), Node.js 24.22.3 → **24.23.0** (#56130), zstd backport
  (#56134); fixes #56114 (moved `WebContentsView`'s old window — we never move views between windows, `tabs.ts` only
  adds/removes on its own window), #56054, #56044 (Windows dark-mode menu underlines), #56110. No CVEs listed.
- Since 0.1.26 was **not published**, the bump went onto `claude/release-0-1-26`: implementation **`b8dbdc8`** (patch
  `tools/patches/electron_45_6_0.py`, replay 0; lockfile by npm, Electron lines only). App version stays 0.1.26. This
  record is in the ensuing docs commit. Not merged, not pushed. Next free BUG-144.
- **The 2026-11-29 gate and `release\rc-0-1-26-2026-11-29` (Electron 45.5.0) are superseded: do not publish that label.**
- PASS (automated, this PC, Electron 45.6.0, `npx electron --version` v45.6.0): typecheck, lint, build, units
  **427/427**. No pre-change baseline run this session; the clean HEAD `c0f8866` had passed the full gate on 11-29.
- `npm audit --omit=dev`: **0**. Full `npm audit`: **12 (11 high, 1 critical), dev tooling only**, from advisories
  published after 11-29, not from Electron: cross-spawn 7.0.6 (GHSA-ghv9-86vm-4v8m, via eslint and
  `@electron/packager`), our `overrides` glob 14.0.3 (GHSA-qxr8-q827-836c) and minimatch 11.0.3 (three GHSAs), reaching
  eslint, typescript-eslint 8.71.1 and `@electron/asar`. Nothing ships in the package. Not fixed yet (owner decides).
- NOT RUN: full `npm test`, package builds, youtube-regression, open-bugs/package gate, e2e-update, Strict canary (all
  open windows; owner to be warned and Brave closed first).
- Next: rerun the 0.1.26 gate on a fresh label (e.g. `rc-0-1-26-2026-12-02`) with the commands in
  `docs/RC-0-1-26-2026-11-29.md`, write `docs/RC-0-1-26-2026-12-02.md`, then the owner publishes that label.

## 2026-11-29 — Claude Code: 0.1.26 candidate gated, not published (superseded by the 45.6.0 move above)

- Owner: "ok good to go. run the package gate, merge to main. Cut 0.1.26 and refresh the install kit". No hands-on
  result for Downloads → Open was reported; not recorded as an owner PASS.
- Feature package gate, label `open-download-2026-11-29` at `d75342f`: `test:packaged` **97 PASS**, exit 0.
- **Merged:** `main` fast-forwarded `c45cf04` → `d75342f` (`claude/open-download`). Branch kept. Not pushed.
- Branch `claude/release-0-1-26` from `main` / `d75342f`; **`ef22ca6`** version 0.1.26 (patch
  `release_0_1_26_version.py`, replay 0; lockfile by npm). Electron 45.5.0 unchanged (npm `latest`). This record is in
  the ensuing docs commit. Not merged, not pushed, **not signed or published**. Next free BUG-144.
- PASS, all first run, 16:54–17:21 (Brave and the installed app not running): `npm ci`; typecheck/lint; audits 0/0;
  full `npm test` exit 0 (units 427/427, 704 native PASS lines, clipboard 14/14 restored, serial 7 + 1 NOT RUN);
  builds; youtube-regression 7/7; open-bugs 20/20 with package 97/97; e2e-update 6/6; Strict canary 5/0/0. Ledger:
  `docs/RC-0-1-26-2026-11-29.md`. The gate runner now starts the canary through PowerShell directly (0.1.25's `cmd.exe`
  quoting problem did not recur).
- **USB kit: not rebuilt yet.** `npm run release:kit` copies `latest.json` and its signature from the share, so it
  waits for publication. Stick is `D:` today; 0.1.25 kit at `D:\VOID HORIZON Install Kit`, 0.1.24 kit still renamed
  aside beside it (owner decides).
- Next (owner): publish (command in the ledger, passphrase typed by the owner). Then (agent): verify share and install
  read-only; merge `claude/release-0-1-26` to `main`; rename the 0.1.25 kit to
  `D:\VOID HORIZON Install Kit (0.1.25, replaced 2026-11-29)` and build the 0.1.26 kit with
  `npm run release:kit -- --build-label=rc-0-1-26-2026-11-29 --share="C:\VoidHorizonUpdates" --update-share="\\DESKTOP-HOME\VoidHorizonUpdates" --out="D:\VOID HORIZON Install Kit"`,
  then the read-only stick check.

## 2026-11-29 — Claude Code: Downloads → Open

- Owner: "the ability to open a download from the downloads menu, next to the show in folder spot". Also: Paste and
  go is merged to `main` but not in the installed app (installed copy is 0.1.25; both arrive with the next release).
- Branch `claude/open-download` from `main` / `c45cf04`. Implementation **`7ba9bf3`**; this record is in the ensuing
  docs commit. Not merged, not pushed, not released. No defect found; Bug Tracker unchanged; next free **BUG-144**.
- Behavior: finished rows show **Open** before Show in folder (not for active, choosing or save-failed rows). Main
  re-checks the file (moved → explained and Open/Show withdrawn; offline drive → "not available right now"), then
  `shell.openPath`. Programs/installers/scripts/shortcuts/disk images (`src/main/download-open.ts`, fixed list, e.g.
  exe, msi, bat, ps1, py, lnk, url, iso, vhdx, wsb, rdp) first get a modal VOID HORIZON question, Cancel default,
  naming the file and its source. Windows' refusal text shows on the row. Needs the Downloads panel open and the
  owning window. Offline message made generic ("Try again once it is connected") for Show in folder and Open.
- Design: `docs/ARCHITECTURE.md` → "Downloads → Open". `openPath` now pinned to `browser-shell.ts` and `downloads.ts`
  in `hook-ownership.test.ts` (single `shell.openPath(file)` call, after the program check). The question takes the
  window's `dialogs` slot so Save As/folder pickers queue behind it. Patches `tools/patches/open_download.py`
  (8 hunks) and `open_download_tests.py` (7 hunks); both replay 0, and a clean-clone replay matches the tree
  (ignoring CR, which the clone's checkout changes on every file).
- PASS (automated, this PC, Electron 45.5.0, test windows visible; owner warned in chat): baseline before changes
  typecheck/lint/build, units 423/423. After: typecheck, lint, build; units **427/427** (4 new); `test:downloads`
  **20/20** (5 new; `openPath` and the question stubbed, nothing opened). RED: with the program check removed from
  `out/`, `test:downloads` fails at "open program"; rebuilt clean. Exit 0: download-resume 6, download-folder 11,
  viewer-save-history 7, viewer 26, shell 32, spike 87/0/0, accessibility.
- NOT RUN: full `npm test`, package gate (it doesn't exercise Open; counts unchanged), owner check. Not verified by
  any test: that Windows shows its own SmartScreen/security warning for an Internet-marked program after our question.
- Next: owner tries it on a source preview with a throwaway profile: `npm run build`, then
  `npx electron . --user-data-dir="$env:TEMP\vh-open-preview"`. Download a `.txt` or `.pdf` → Ctrl+J → Open (opens in
  its app). Download a small installer you trust → Open → VOID HORIZON asks (Cancel default); answer Open and note
  whether Windows also warns. Then: full `npm test`, package gate, merge, and a 0.1.26 release carrying Paste and go
  and Open when asked.

## 2026-11-29 — Claude Code: address bar Paste and go

- **Later the same day:** owner-confirmed on the throwaway-profile preview: "paste and go works". Owner then asked
  to "run the other tests and merge to main".
  - Full `npm test` at `21111da`: exit 0, 51 suites, 699 PASS lines, 0 FAIL, units 423/423, spike 87/0/0; serial
    "connect a real port" NOT RUN as designed.
  - First package gate (label `paste-and-go-2026-11-29`) failed only on the companion count: `native.passed` 77 vs
    expected 75. `test/packaged/native.ts` runs `textEditingChecks`, which gained two stages. Fixed in **`93e110d`**
    (hunk added to `paste_and_go_tests.py`, now 9 hunks, replays 0).
  - Second gate, fresh label `paste-and-go-2026-11-29b` (production + fixture): `test:packaged` **97 PASS**, exit 0,
    with both Paste and go stages inside the package. The first label's folders are kept in `release\`.
  - **Merged:** `main` fast-forwarded to this docs commit on `claude/paste-and-go`. Branch kept. Not pushed, not
    released. Next: include it in the next release when the owner asks.
- Owner: "Give me a paste and go option for pasting links". Branch `claude/paste-and-go` from `main` / `1269845`.
  Implementation **`76d2d83`**; this record is in the ensuing docs commit. Not merged, not pushed, not released.
  No defect found; next free **BUG-144**.
- Behavior: right-click / Shift+F10 in the address bar shows **Paste and go** after Paste. Clipboard plain text is
  cleaned like Chrome's omnibox (wrapped links join up) and submitted exactly like Enter in the current tab. Website
  fields, Find and other browser fields don't offer it. Greyed out when Chromium says there is nothing to paste. Over
  4,096 characters: tab message. No keyboard shortcut (Ctrl+Shift+V stays plain-text paste).
- Design (`docs/ARCHITECTURE.md` → "Paste and go"): `AddressBar` passed to `TextEditing`; the menu waits for a fixed
  `document.activeElement?.id === 'address'` query in the trusted UI. `readText` backend seam (the only clipboard reader,
  pinned in `hook-ownership.test.ts`). New one-way main→UI channel `horizon:paste-and-go`; the UI's `go()` is shared
  with Enter. `ADDRESS_INPUT_LIMIT` constant in `shared/browser.ts`. Patches `tools/patches/paste_and_go.py` (20 hunks)
  and `paste_and_go_tests.py` (8 hunks), both replay 0.
- PASS (automated, this PC, Electron 45.5.0, test windows visible; owner warned in chat): baseline before changes
  typecheck/lint/build and units 420/420. After: typecheck, lint, build; units **423/423**; `test:text-editing`
  **21/21** (2 new: wrapped link opens, draft replaced; not on website/Find fields, `.onion` and over-long refused);
  real `test:clipboard` **14/14** (1 new: link written by PowerShell opens; clipboard unchanged; backup restored and
  verified); shell 32, autocomplete 11, spike 87/0/0.
- NOT RUN: full `npm test`, package gate, owner check on the real menu (a physical right-click: the suites use
  Shift+F10 and a menu seam).
- Next: owner tries it on a source preview with a throwaway profile: `npm run build`, then
  `npx electron . --user-data-dir="$env:TEMP\vh-paste-preview"`, copy a link, right-click the address bar,
  Paste and go. Then merge/release when asked.

## 2026-11-28 — Claude Code: 0.1.25 published, merged, USB kit rebuilt on D:

- Owner published 0.1.25 (`publishedAt` 21:02:18Z, 13:02 local) and reports About on both PCs reads 0.1.25. Read-only
  checks: share signature PASS, 79/79 files match on the share, in the candidate and in this PC's install; `current` →
  `app-0.1.25`, `app-0.1.24` kept, `app-0.1.23` removed by the helper.
- **Merged (owner asked):** `main` fast-forwarded `3629d2d` → `8cd6628` (`claude/release-0-1-25`); this record is one
  more docs commit on `main`. Branches kept. Not pushed. Next free BUG-144.
- USB kit: the stick was `D:` (not `F:`). 0.1.24 kit renamed to `D:\VOID HORIZON Install Kit (0.1.24, replaced
  2026-11-28)`, **not deleted**; owner decides. New `D:\VOID HORIZON Install Kit` (0.1.25, bootstrap `de6b0996…07c9`);
  read-only stick check PASS, 0 failures. Sandbox/other-PC install NOT RUN. Ledger: `docs/RC-0-1-25-2026-11-28.md`.
- Next: nothing pending for 0.1.25. Open limits: BUG-143's unsupported scriptlets (~26%), no uBlock update probe.

## 2026-11-28 — Claude Code: 0.1.25 candidate gated, not published

- Owner: "merge and run the release gate". `main` fast-forwarded to `29aec1e` (+ merge note `3629d2d`). Branch
  `claude/release-0-1-25` from `main`; `08aeeb3` version 0.1.25 (patch `release_0_1_25_version.py`, replay 0; lockfile
  by npm). Electron 45.5.0 unchanged (npm `latest`). Not merged, not pushed, **not signed or published**. This record
  is in the ensuing docs commit. Next free BUG-144.
- PASS: `npm ci`, typecheck/lint, audits 0/0, full `npm test` (units 420/420, 696 native PASS lines), builds,
  youtube-regression 7/7, open-bugs 20/20 with package 95/95, e2e-update 6/6, Strict canary 5/0/0. Ledger:
  `docs/RC-0-1-25-2026-11-28.md`.
- The gate runner mis-quoted the canary path for `cmd.exe` (single quotes), so the first canary step never started
  VOID HORIZON; rerun directly, PASS. Runner-only issue, recorded in the ledger.
- Next (owner): publish (command in the ledger, passphrase typed by the owner). Then: agent verifies share and install
  read-only, merges this branch to `main` when asked, USB kit if asked.

## 2026-11-28 — Claude Code: BUG-143 filter scripts, part 2 (uBlock filters list)

- **Merged (owner asked, 2026-11-28):** `main` fast-forwarded from `fd84438` to `29aec1e` (branch
  `claude/filter-scriptlets`, which carries BUG-141, BUG-142 and BUG-143 from `claude/procedural-cosmetics`); this
  note is one more docs commit on `main`. Branches kept. Not pushed. Next: 0.1.25 release gate.

- Part 2 implementation **`c4f6a70`** on `claude/filter-scriptlets` (after part 1 `74e8b0d` and its docs `a900b48`);
  this record is in the ensuing docs commit. Not merged, not pushed, not released. Next free **BUG-144**.
- What changed: `uBlock filters` bundled (`202611281629`, GPL-3.0 text shipped), on in Balanced and Strict, updatable
  from `ublockorigin.github.io`; per-list header format (`list-format.ts`); `!#if` evaluated as desktop Chromium;
  list scriptlets skip the whole YouTube family. Details: `docs/ARCHITECTURE.md` → "Part 2: the bundled, updatable
  uBlock filters list"; Bug Tracker BUG-143.
- PASS (automated, this PC): typecheck, lint, build, units **420/420**, 15 native suites exit 0 (counts in BUG-143).
  Patch replays from a clean HEAD copy byte for byte.
- YouTube canary (owner asked for it; automated; bundled lists with uBlock filters): Balanced **PASS 5/0/0**,
  Strict **PASS 5/0/0**, no refusal signals (`docs/YOUTUBE-CANARY.md`). uBO's YouTube network/cosmetic rules did
  not bring back BUG-128's refusal in these plays.
- Owner-confirmed on the preview build: "Those ads aren't slipping in now on the adult site. Youtube works great."
- Full `npm test` at `d87301a`: exit 0 (units 420/420, 51 suites, 696 PASS lines, 0 FAIL; serial real-port NOT RUN
  as designed).
- Serial with the owner's radio: `test:serial --port=COM4` 8 PASS (the cable is on COM4 now, not COM3).
- Package gate, label `filter-scriptlets-2026-11-28` (production + fixture under `release\`): 95 PASS, exit 0; the
  uBlock GPL text ships in `resources\filter-notices\`.
- Next: merge/release decisions (owner). BUG-141/142/143 stay "awaiting verification" until shipped.

## 2026-11-28 — Claude Code: BUG-143 filter scripts, part 1 (engine)

- Owner: "Let's try the scripts method". Asked and answered: rule source **uBlock filters** (GPL-3.0), scripts in
  **Balanced and Strict**. Bundled lists alone carry almost no scriptlet rules (EasyList 0, EasyPrivacy ~34).
- Branch `claude/filter-scriptlets` from `claude/procedural-cosmetics` / `c47c76a` (contains BUG-141 and BUG-142).
  Part 1 implementation **`74e8b0d`**; this record is in the ensuing docs commit. Not merged, not pushed, not released.
  Next free **BUG-144**.
- Design and trust model: `docs/ARCHITECTURE.md` → "BUG-143 filter-list scriptlets". Nine fixed scriptlets authored here
  (no uBO code), selected by name with string args; synchronous preload request; `executeInMainWorld` before page
  scripts; top frame; never on YouTube player origins.
- PASS (automated, this PC, Electron 45.5.0, test windows visible; owner warned in chat): typecheck, lint, build; units
  **407/407**; new `test:scriptlets` **10/10** on 3 runs (RED without the preload: fails at "listed site"). Native
  exit 0: spike 87/0/0, strict 12, youtube 12, player 14, variants 7, private 12, popups 11, procedural 7, inspector 10,
  shell 32, media 13, lists 8, updates 6.
- NOT RUN: full `npm test`, package gate, owner check.
- Next: part 2, the bundled and updatable uBlock filters list (`filters.min.txt` from `ublockorigin.github.io`; no
  `[Adblock Plus` header or 12-digit version, so loader/updater/tool need a per-list format; `!#if` needs
  `loadPreprocessors` with an `env_chromium` environment on every engine; GPL text shipped; measured startup cost
  ≈ +230 ms main thread for both engines). After it lands: YouTube canary (list update; warn the owner first).

## 2026-11-28 — Claude Code: engine question answered; BUG-142 procedural cosmetics

- Owner: "add Brave Adblock (adblock-rs), AdGuard TSUrlFilter? uBlock Lite more work? What's the recommendation… Let's
  continue." Answer (evidence in `docs/ARCHITECTURE.md` → "Engine choice review…"): **stay on Ghostery**. `adblock-rs`
  0.13.6 is MPL-2.0 but compiles Rust at `postinstall` (no prebuilt; no Rust on this PC). `@adguard/tsurlfilter` 6.1.0 is
  **GPL-3.0-only** (owner licensing decision). uBO Lite needs `declarativeNetRequest`, which Electron's extension docs
  don't list, and extensions can't load into private (in-memory) sessions. Electron has no built-in engine.
- Then continued with the gap that Ghostery already supports: **BUG-142**. All 690 `#?#` procedural rules (EasyList 289,
  Fanboy 401) were dropped. Correction: the BUG-141 entry below says Ghostery's preload could evaluate `:has-text`; it
  can't (it ignores the reply, no matcher).
- Branch `claude/procedural-cosmetics` from `claude/popup-rules` / `dca9e3f` (so it contains BUG-141). Implementation
  **`93c94d9`**; this record is in the ensuing docs commit. Not merged, not pushed, **not released**.
  Next free **BUG-143**.
- Fix: rewrite `#?#`→`##` / `#@?#`→`#@#` (domain-list prefix only) for the main engine in both parse paths,
  `loadExtendedSelectors: true`, marker CSS with the cosmetic stylesheet, new channel `horizon:procedural-cosmetics`
  in `cosmetics.ts`, new sandboxed frame preload `shield/procedural-preload.ts` using Ghostery's matcher, which
  `scripts/bundle-preloads.mjs` inlines at build (`npm run build` now runs it). `@ghostery/adblocker-extended-selectors`
  2.20.1 pinned as a direct dependency (was already shipped transitively; MPL source link already recorded). Patch
  `tools/patches/BUG-142_procedural_cosmetics.py` (14 hunks, replays 0).
- PASS (automated, this PC, Electron 45.5.0, test windows visible; owner warned in chat): baseline before changes
  typecheck/lint/build, units 381/381. After: typecheck, lint, build; units **393/393**; new `npm run test:procedural`
  **7/7** (RED check: with the preload registration removed from `out/`, it fails at "first load"). Native exit 0:
  spike 87/0/0, strict 12, youtube 12, youtube-player 14, youtube-variants 7, lists 8, updates 6, scheduled 7,
  private 12, popups 11, inspector 10, shell 32; `test:procedural` 7/7 on three runs in total.
- NOT RUN: full `npm test`, package gate (`test/packaged` counts modules from `out/`, so it byte-checks the bundle with
  no edit), owner check on real sites.
- Next: (1) owner source preview on a throwaway profile covers BUG-141 and BUG-142 together: `npm run build`, then
  `npx electron . --user-data-dir="$env:TEMP\vh-shield-preview"`. For BUG-142, try `https://www.ign.com/` in Strict
  or a listed site from the lists. (2) Bigger levers for the owner's adult-site ads, each an owner decision: extra
  lists (uBlock filters / AdGuard lists: check licences; the updater approves `easylist.to` only), and an audited
  scriptlet subset (`nowoif` for pop-unders, pre-roll). (3) Ghostery 2.20.3 bump (regex speed-up only) at the next
  maintenance pass.

## 2026-11-27 — Claude Code: BUG-141 pop-up ad rules

- Owner: aggressive adult-site ads get through: click-anywhere pop-ups, misleading links/fake buttons, pre-roll video
  ads. Started with pop-ups. Branch `claude/popup-rules` from `main` / `fd84438`; implementation **`c9a7f28`**; this
  record is in the ensuing docs commit. Not merged, not pushed, **not released**. Next free **BUG-142**.
- Root cause (BUG-141): Ghostery 2.20.1 drops every `$popup` filter, so the 2,978 pop-up rules in the bundled lists
  (EasyList adult pop-up sections included) never ran, and any click could open an ad tab. Fix: rewritten pop-up
  engine per Shield set (`src/main/shield/popup-filters.ts`), `PolicyPipeline.decidePopup`, TabManager refusal at open
  plus a guard on a fresh pop-up's navigations/redirects. Patch `tools/patches/BUG-141_popup_rules.py` (32 hunks,
  replays 0). Design, cost (≈30 ms per engine build, two at startup) and gaps: `docs/ARCHITECTURE.md` → "BUG-141 pop-up
  rules". Caught during work: EasyList's three pattern-less "every third-party pop-up from these sites" rules (150+
  streaming/adult sites) were skipped by the first draft; now carried and tested.
- PASS (automated, this PC, Electron 45.5.0, test windows visible; owner warned in chat): baseline before changes
  typecheck/lint/build, units 375/375. After: typecheck, lint, build; units **381/381**; new `npm run test:popups`
  **11/11** (3 runs at 10 checks, 1 at 11); spike 87/0/0; blob-popups 8, pdf-popups 22, inspector 10, lists 8,
  updates 6, strict 12, scheduled 7, private 12, shell 32, all exit 0. `test:popups` prints two BUG-131
  `WidgetHost` lines per run while closing pop-up tabs (known upstream log; no failure).
- NOT RUN: full `npm test`, package gate (`test/packaged/native.ts` worker assertion updated for `{ main, popups }`),
  owner check on real sites.
- Doc fix: Bug Tracker's open-bug summary table was missing BUG-140; row added with BUG-141.
- Next: (1) owner tries a source preview on a throwaway profile against the sites from the report:
  `npm run build`, then `npx electron . --user-data-dir="$env:TEMP\vh-popup-preview"`. If pop-ups stop, close
  BUG-141 (owner-confirmed) and cut a release when asked. (2) Remaining owner asks, not started: fake buttons /
  misleading links (EasyList's 287 `:has-text` procedural rules are dropped: `getExtendedRules: false`; Ghostery's
  preload can evaluate them as selectors, needs an audit), pre-roll video ads (need example sites; likely list
  coverage and scriptlets), more pop-up coverage (lists beyond easylist.to, e.g. uBlock/AdGuard: owner decision on
  sources and licences; updater approves `easylist.to` only), tab-unders.

## 2026-11-24 — Claude Code: 0.1.24 USB kit rebuilt on F:

- Owner: "rebuild the USB kit on F: drive, stick is plugged in". No sandbox running. 0.1.22 kit renamed to
  `F:\VOID HORIZON Install Kit (0.1.22, replaced 2026-11-24)` (not deleted; other folders untouched; the 0.1.21/0.1.20
  kits were already gone). New `F:\VOID HORIZON Install Kit` (0.1.24, bootstrap `c1704521…9890`, 84 files) built in
  PowerShell with the documented command. Read-only check PASS, 0 failures (including `-ExtractOnly` authentication).
  NOT RUN: Windows Sandbox clean install of this kit. `INSTALL.md`, `docs/INSTALL-BOOTSTRAP.md`, README, checklist and
  ledger updated. Committed on `claude/release-0-1-24` and fast-forwarded to `main`; not pushed.

## 2026-11-24 — Claude Code: 0.1.24 published, installed and merged to `main`

- Owner published 0.1.24 at 14:34 (`publishedAt` 22:34:11Z): "published, check it and merge to main. All PCs read
  45.5.0". This PC updated itself (helper 14:34:23, `updated 0.1.24 (previous 0.1.23)`, then removed `app-0.1.22`).
  Read-only checks: share signature PASS, 78/78 files match on the share, in the candidate and in this PC's install,
  none extra; `current` → `app-0.1.24`. Ledger: `docs/RC-0-1-24-2026-11-24.md`.
- `main` fast-forwarded `ecf8387` → this docs commit on `claude/release-0-1-24` (brings in the 0.1.23 publication
  record, 0.1.24 bump and docs). Not pushed. Next free BUG-141; BUG-140 open.
- NOT RUN: serial hardware stage / UV Studio on 45.5.0 (cable unplugged). USB kit still 0.1.22 (rebuild when asked;
  rename it aside, never delete).

## 2026-11-24 — Claude Code: 0.1.24 candidate gated (Electron 45.5.0), not published

- Owner: "45.5.0 is now on NPM. Lets bump it up again". Branch `claude/release-0-1-24` from `claude/release-0-1-23` /
  `c89b792`; `ae830f4` Electron 45.5.0 + version 0.1.24 (patches `electron_45_5_0.py`, `release_0_1_24_version.py`,
  replay 0; lockfile by npm). Runtime only: Chromium 156.0.8078.109, Node 24.22.3 unchanged, four renderer/dialog/CSS
  fixes, no CVEs listed, nothing on serial/permissions/sessions. Not merged, not pushed, **not signed or published**.
  This record is in the ensuing docs commit. Next free BUG-141; BUG-140 still open (did not occur).
- PASS, all first run, 14:05–14:29 (Brave and the installed app not running): `npm ci`; typecheck/lint; audits 0; full
  `npm test` exit 0 (units 375/375, 668 native PASS lines, permissions 12/12, serial 7 + 1 NOT RUN, clipboard 13/13
  restored); packages; youtube-regression 7/7; open-bugs 20/20 with package 95/95; e2e-update 6/6; Strict canary
  5/0/0. Ledger with hashes and commands: `docs/RC-0-1-24-2026-11-24.md`.
- NOT RUN: serial hardware stage on 45.5.0 (cable unplugged; `npm run test:serial -- --port=COM3`).
- Next (owner): publish (command in the ledger). Then: agent verifies share and install read-only; USB kit when asked;
  merge `claude/release-0-1-24` (which contains 0.1.23) to `main` when the owner asks (`main` still `ecf8387`).

## 2026-11-24 — Claude Code: 0.1.23 published and installed

- Owner published 0.1.23 at 14:01 (`publishedAt` 22:01:40Z) and this PC updated itself (helper 14:01:52,
  `updated 0.1.23 (previous 0.1.22)`, then removed `app-0.1.21`). Read-only checks: share signature PASS, 78/78 files
  match the manifest on the share, in the candidate and in this PC's install, none extra; `current` → `app-0.1.23`.
  No VOID HORIZON process was running at the check. NOT RUN: the chooser in the installed copy against the cable; other
  PC. USB kit not rebuilt (stick still 0.1.22). Ledger: `docs/RC-0-1-23-2026-11-24.md`.
- Owner then saw Electron **45.5.0** on npm: "bump it up again" → 0.1.24 (next entry, branch `claude/release-0-1-24`).
  `claude/release-0-1-23` is still **not merged to `main`** (`main` at `ecf8387`).

## 2026-11-24 — Claude Code: 0.1.23 candidate gated (Web Serial chooser), not published

- Owner tried the source preview: "it connected and flashed fine, merge it and bump it up". BUG-139 closed
  (owner-confirmed, `ecf8387`). `main` fast-forwarded `4c0edc3` → `ecf8387` (this includes the 0.1.22 release docs and
  the serial work). Branch `claude/release-0-1-23` from `main`; `e443457` version 0.1.23 (patch
  `release_0_1_23_version.py`, replays 0; lockfile by npm). Electron 45.4.1 is still npm `latest`. Not merged, not
  pushed, **not signed or published**. This record is in the ensuing docs commit. Next free BUG-141; BUG-140 still open.
- PASS, all first run, 10:50–11:14 (Brave and the installed app not running): `npm ci`; typecheck/lint; audits 0; full
  `npm test` exit 0 (units 375/375, 668 native PASS lines, permissions 12/12, serial 7 + 1 NOT RUN, clipboard 13/13
  restored); packages; youtube-regression 7/7; open-bugs 20/20 with package 95/95 (85 modules + 13 assets); e2e-update
  6/6; Strict canary 5/0/0. Ledger with hashes and commands: `docs/RC-0-1-23-2026-11-24.md`.
- NOT RUN: the chooser in the packaged candidate against the real cable (proven from source and by the owner's preview).
- Next (owner): publish from `C:\Void Horizon` (command in the ledger, passphrase typed by the owner). Then: agent
  verifies share and install read-only, rebuilds the USB kit if asked (rename the 0.1.22 kit aside, never delete), and
  merges this branch to `main` when the owner asks. Worth asking the owner to press Connect on UV Studio once in the
  installed 0.1.23.

## 2026-11-24 — Claude Code: BUG-139 Web Serial chooser (UV Studio radio flashing)

- Owner (two-way radio / GMRS hobby) wants `https://armel.github.io/uvstudio/#live` to connect like Brave does. VOID
  HORIZON 0.1.22 showed "Failed to execute 'requestPort' on 'Serial': No port selected by the user". Serial was a
  documented "remains blocked" limitation; logged as **BUG-139** (compatibility).
- Branch `claude/web-serial-chooser` from `d6622cc` (published 0.1.22, branch `claude/release-0-1-22`, still not merged
  to `main`). Implementation **`33619e7`**; this record is in the ensuing docs commit. Not merged, not pushed, not
  released. Next free **BUG-141**.
- Probe first (scratchpad, hidden window, Electron 45.4.1, owner's CH340 on **COM3**): the device permission handler
  must admit the chosen port or `open()` fails with `NetworkError`. The handler receives
  `{device_instance_id, name}` and an origin without a trailing slash. Design and limits:
  `docs/ARCHITECTURE.md` → "BUG-139 Web Serial chooser". New `src/main/serial.ts`; the other edits are in
  `tools/patches/BUG-139_web_serial_chooser.py`.
- Two defects in my own first draft were caught by tests: listeners left on a destroyed tab (unit), and a dead chooser
  left over the page when its tab closed, because `TabManager` drops the tab before `destroyed` (native). Fixed before
  commit; the window that showed a request is now remembered.
- PASS (automated, this PC): typecheck, lint, build; `test:unit` 375/375; `test:serial` 7 PASS + 1 NOT RUN; with
  `--port=COM3` **8/8** (opens and closes at 38400 baud, writes nothing); `test:shell` 32; `test:accessibility` 18/18 per
  scale; `test:permissions` 12/12 on a rerun. **BUG-140 (new, Investigating):** the permission suite's stage 3
  intermittently gets `NotFoundError` from the synthetic camera, here 2/3 and on untouched `d6622cc` 1/3 (throwaway
  worktree, removed afterwards). Pre-existing; don't loosen the assertion.
- NOT RUN: owner pressing Connect / Flash Firmware on UV Studio; full `npm test`; package gate; release. Windows Sandbox
  cannot help here: it has no USB passthrough, so the cable is invisible inside it.
- Next: owner tries a source preview on a throwaway profile: `npm run build`, then
  `npx electron . --user-data-dir="$env:TEMP\vh-serial-preview" "https://armel.github.io/uvstudio/#live"`.
  Close Brave first if it holds COM3. Then press Connect and pick `USB Serial (COM3) · USB 1A86:7523`. If it connects,
  close BUG-139 and, when the owner asks, merge and cut 0.1.23 (full gates, owner publishes).

## 2026-11-23 — Claude Code: 0.1.22 published and installed; USB kit rebuilt on F:

- Owner published 0.1.22 at 14:09 (`publishedAt` 22:09:56Z). This PC updated itself at once (helper 14:10:09,
  `updated 0.1.22 (previous 0.1.21)`, then removed `app-0.1.20`). Read-only checks: share signature PASS, 78/78 files match
  the manifest on the share, in the candidate and in this PC's install, none extra; `current` → `app-0.1.22`. **No VOID
  HORIZON process was running at the check**; owner asked whether they closed it (not a defect unless they did not).
  Other PC not yet reported. Ledger: `docs/RC-0-1-22-2026-11-23.md`.
- The test sandbox from earlier was stopped first, since it had the old kit mapped. Then on the stick (mounted as `F:`) the 0.1.21 kit was
  renamed to `VOID HORIZON Install Kit (0.1.21, replaced 2026-11-23)` (**not deleted**; the 0.1.20 kit and other folders
  untouched). New `F:\VOID HORIZON Install Kit` (0.1.22, bootstrap `d071da32…6fa7`) built with the documented command **in
  PowerShell**: a Git Bash attempt was refused before writing anything, because Bash mangles `\\DESKTOP-HOME`. Read-only
  stick check PASS, 0 failures. Windows Sandbox clean install of the new kit PASS (10 s; fixture ads blocked by server
  log; the new tab names the 2026-11-23 bundled lists; no errors or dumps). `INSTALL.md`, `docs/INSTALL-BOOTSTRAP.md`,
  README and `docs/RC-CHECKLIST.md` point to the new kit.
- Branch `claude/release-0-1-22` (`62e8f40` version, then docs commits) is **not merged to `main`**; merge when the owner
  asks. The main checkout `C:\Void Horizon` has that branch checked out; `node_modules` is unchanged (Electron 45.4.1). Not
  pushed. Next free BUG-139.
- Next: the other PC updates via About → Check now (expect "Version 0.1.22 · Electron 45.4.1", Shield lists 2026-11-23).

## 2026-11-23 — Claude Code: 0.1.22 candidate gated (refreshed lists), not published

- Owner: "merge it and bump it up". `main` fast-forwarded from `8763ef6` to `4c0edc3` (list refresh). Branch
  `claude/release-0-1-22` from `main`; `62e8f40` version 0.1.22 (patch `release_0_1_22_version.py`, replays 0; lockfile
  by npm). Electron 45.4.1 is still npm `latest`, so no runtime change. Not merged, not pushed, **not signed or published**.
  This record is in the ensuing docs commit. Next free BUG-139 (none allocated).
- PASS, all first run, 13:44–14:08 (Brave and the installed app not running): `npm ci`; typecheck/lint/build; units 366 +
  1 NOT RUN (the cached-lists case: the 2026-11-22 downloads are older than the new bundled lists, so they are not in use;
  expected); audits 0; full `npm test` exit 0 (661 native PASS lines, real clipboard 13/13 restored); youtube-regression
  7/7; open-bugs 20/20 with package 95/95; e2e-update 6/6; Strict canary 5/0/0 on the bundled 202611232117 lists.
  Ledger with hashes and commands: `docs/RC-0-1-22-2026-11-23.md`.
- Next (owner): publish from `C:\Void Horizon` (command in the ledger, passphrase typed by the owner). Then: agent
  verifies share and install read-only, rebuilds the USB kit if asked (stick was `F:`; rename the 0.1.21 kit aside, never
  delete), repeats the Windows Sandbox clean install on the new kit, and merges this branch to `main` when the owner asks.

## 2026-11-23 — Claude Code: bundled filter lists refreshed to 202611232117

- Owner: "bump up the list now", after the sandbox test showed fresh installs browse on 2026-10-10 lists. Branch
  `claude/filter-baseline-2026-11-23` from `main` / `8763ef6`; implementation `0c75c6b` (lists, PROVENANCE, README,
  canary rows). This record is in the ensuing docs commit. Not merged, not pushed, **not released**. Next free BUG-139.
- `python tools\update_baseline.py` (all three lists): EasyList 80,909 → 77,750 filter lines, EasyPrivacy 56,300 → 56,825,
  Fanboy 49,308 → 49,570; all version `202611232117`, upstream commit `6c1b7f5888c5720f3a675974424da222b6420266`;
  same URLs, same licence line, unmodified, no `!#include`.
- PASS (automated, this PC, Electron 45.4.1): typecheck, lint, build; units 367 = **366 PASS + 1 NOT RUN** ("current
  cached lists keep every YouTube case"): the owner's downloaded lists (2026-11-22) are older than the new bundled ones,
  and `filter-cache.ts` lets a newer bundled list win, so no downloaded list is in use. Expected. It runs again once the
  PC downloads newer lists. YouTube Layer 1 on the bundled lists PASS (every cited rule still present and matched).
  Native `test:strict` 12, `test:https` 15, `test:lists` 8, `test:youtube` 12, `test:youtube-variants` 7 PASS lines, all
  exit 0; `test:youtube-regression` 7/7. Live canary `-Lists Bundled -SkipBuild`: Balanced **5/0/0**, Strict **5/0/0**
  (no ad seen in 5 plays each; not "all ads blocked"); rows in `docs/YOUTUBE-CANARY.md`.
- NOT RUN: full `npm test`, package gate (`test/packaged` byte-compares the lists against the package, so the next
  release candidate must be rebuilt), sandbox reinstall.
- Next: merge to `main` when the owner asks. The lists reach fresh installs only through a release (0.1.22: version bump,
  full gates, owner publishes) and a new USB kit. Installed copies with daily checks or **Check for list updates** already
  run their own newer downloads.

## 2026-11-23 — Claude Code: clean-Windows install test in Windows Sandbox

- Owner enabled Windows Sandbox, Virtual Machine Platform and Hyper-V on this PC and asked for a test run in whatever
  fits best, to catch bugs. Chosen: install the owner's real 0.1.21 USB kit in Windows Sandbox (a fresh Windows with no
  VOID HORIZON, Node, profile or share access), then use the installed copy. `wsb` CLI is available
  (`%LOCALAPPDATA%\Microsoft\WindowsApps\wsb.exe`).
- Branch `main`, HEAD `ccca031` before this docs commit; no source change. The USB stick mounted as **`F:`** today (docs
  said `E:`). Only `F:\VOID HORIZON Install Kit` was mapped, read-only; nothing else on the stick was touched.
- **All PASS (automated, in the guest), no defect, no BUG ID allocated (next free BUG-139):** kit launcher install in 30 s
  (78 files, `current` junction, `install.json` checks on, Desktop + Start-menu shortcuts); launch from the shortcut;
  second launch forwards a URL; Shield blocks same-origin and third-party fixture ads **by server log** in normal and
  private windows; About shows 0.1.21 / Electron 45.4.1 and reports the unreachable share honestly after the 60 s check;
  cnn.com loads with honest counts (13 page / 15 session); X-close leaves 0 processes, Start-menu relaunch restores
  the tab unloaded; no app/Electron/node errors in the event log, no crash dumps. Ledger: `docs/VERIFY-SANDBOX-2026-11-23.md`.
- Host baseline: typecheck, lint, build exit 0; units 367/367.
- Two harness slips, both corrected and recorded in the ledger: `cmd /c` path quoting (run 1 installed nothing), and a
  DPI-unaware screenshot that looked like an oversized window (the geometry probe showed it fits the work area).
- Observation for the owner (not a defect): bundled EasyList/EasyPrivacy are still from 2026-10-10 and daily list checks
  are off by default, so a new PC browses on 44-day-old lists until its owner checks for updates.
- The sandbox harness lived in the session scratchpad and is not checked in. Next: if the owner wants this as a
  repeatable release gate, check in a `tools\sandbox\` harness (kit path as a parameter) and add it to `docs/RC-CHECKLIST.md`.

## 2026-11-19 — Claude Code: 0.1.21 published and installed; USB kit rebuilt on E:

- Owner published 0.1.21 at 07:22 (`publishedAt` 15:22:06Z). This PC updated itself at once. Read-only checks: share
  signature PASS, 78/78 files match the manifest on the share, in the candidate and in this PC's install; `current` →
  `app-0.1.21`, `app-0.1.20` kept, `app-0.1.19` removed by the helper. **No VOID HORIZON process was running at the
  check**; asked the owner whether they closed it (see `owner-launches-installed-copy` / window-test memory: ask before
  calling it a defect). Other PC not yet reported. Ledger: `docs/RC-0-1-21-2026-11-19.md`.
- `E:\VOID HORIZON Install Kit` is now the 0.1.21 kit (bootstrap `fe3f90d5…94f5`), built with the documented
  `npm run release:kit` command from `C:\Void Horizon`; read-only stick check PASS, 0 failures. The 0.1.20 kit was renamed
  to `E:\VOID HORIZON Install Kit (0.1.20, replaced 2026-11-19)`, **not deleted**; the owner decides. The 0.1.19 kit the
  previous entry called "renamed aside" was already gone from `E:` (not removed by the agent). Other `E:` folders untouched.
  `INSTALL.md`, `docs/INSTALL-BOOTSTRAP.md` and README point to the new kit.
- **Other PC: owner reports it shows as updated** (2026-11-19, exact About text and screenshot not given). Both PCs are on
  0.1.21.
- **Merged (owner asked, 2026-11-19):** `main` fast-forwarded from `f90bfed` to branch `claude/release-0-1-21` (`f0e7d01`
  version and runtime, then docs commits; this record is part of the fast-forward). Branch kept. Not pushed. The main
  checkout's `node_modules` already has Electron 45.4.1 (`npm ci` ran there during the gate). Next free BUG-139.
- Still open: owner not yet asked/answered whether they closed the installed app after the 07:22 restart (it was not
  running at the check). Not a defect unless the owner says they did not close it.
- Next: no release work pending.

## 2026-11-19 — Claude Code: 0.1.21 candidate gated on Electron 45.4.1, not published

- Owner asked whether Electron 45.4.1 (npm `latest` 2026-11-19 02:04 UTC) was worth taking now, and to run the gates if so.
  Advice: take it. Its only item is "Backported fixes from upstream ANGLE, Chromium, Dawn, FFmpeg, PDFium and V8" (#55907),
  with Chromium 156.0.8078.100 and Node 24.22.3 unchanged, so the risk is low. 45.4.0 is a tag only, never on npm.
- Branch `claude/release-0-1-21` from `main` / `f90bfed` in the main checkout `C:\Void Horizon`; `f0e7d01` Electron 45.4.1 +
  version 0.1.21 (patch scripts `electron_45_4_1.py`, `release_0_1_21_version.py`, replay 0 each; lockfile by npm). Runtime
  only. Not merged, not pushed, **not signed or published**. This record is in the ensuing docs commit. Next free BUG-139
  (none allocated).
- PASS, all first run (owner approved the start and stayed off the PC; Brave and the installed app not running): baseline on
  45.3.4 (units 367/367); `npm ci`; typecheck/lint/build; units 367/367; full and production audit **0** (the 0.1.20
  `picomatch` note no longer shows; lockfile unchanged there, so the advisory data changed; reason not checked); full
  `npm test` exit 0 (661 native PASS lines, real clipboard 13/13 restored); youtube-regression 7/7; open-bugs 20/20 with
  package 95/95 (84 modules + 13 assets); e2e-update 6/6; Strict canary 5/0/0. Ledger: `docs/RC-0-1-21-2026-11-19.md`.
- Next (owner): publish from `C:\Void Horizon` (command in the ledger, passphrase typed by the owner). Then: agent verifies
  share and install read-only, rebuilds the `E:` USB kit if asked, merges this branch to `main` when the owner asks.

## 2026-11-17 — Claude Code: 0.1.20 published and installed

- Owner published 0.1.20 at 12:31 (`publishedAt` 20:31:49Z). This PC updated itself at once. Read-only checks: share
  signature PASS, 78/78 files match the manifest on the share, in the candidate and in this PC's install; `current` →
  `app-0.1.20`, `app-0.1.19` kept, `app-0.1.18` removed by the helper; VOID HORIZON running from `current`. **Other PC:
  owner reports About VOID HORIZON shows it updated** (exact text and screenshot not given). Ledger:
  `docs/RC-0-1-20-2026-11-17.md`.
- Owner asked to rebuild the USB kit and merge. `E:\VOID HORIZON Install Kit` is now the 0.1.20 kit (bootstrap
  `6901aeff…426f`), built with the documented `npm run release:kit` command; read-only stick check PASS, 0 failures. The
  0.1.19 kit was renamed to `E:\VOID HORIZON Install Kit (0.1.19, replaced 2026-11-17)`, **not deleted**; the owner
  decides. Other `E:` folders untouched. `INSTALL.md`, `docs/INSTALL-BOOTSTRAP.md` (its build command still named the
  0.1.18 label; fixed) and README point to the new kit.
- **Merged (owner asked, 2026-11-17):** `main` fast-forwarded to branch `claude/release-0-1-20` (`2d0d805` version and
  runtime, then docs commits; this record is part of the fast-forward). Branch kept. Not pushed. The main checkout's
  `node_modules` already has Electron 45.3.4 (`npm ci` ran there during the gate). Next free BUG-139.
- Next: no release work pending; recheck the `picomatch` advisory at the next release.

## 2026-11-17 — Claude Code: 0.1.20 candidate gated on Electron 45.3.4, not published

- Owner asked to take Electron 45.3.4 (npm `latest` 2026-11-17 19:08 UTC) and run the release gate. Branch
  `claude/release-0-1-20` from `main` / `b6eb6d0` in the main checkout `C:\Void Horizon`; `2d0d805` Electron 45.3.4 +
  version 0.1.20 (patch scripts `electron_45_3_4.py`, `release_0_1_20_version.py`, replay 0 each; lockfile by npm). Runtime
  only. Not merged, not pushed, **not signed or published**. This record is in the ensuing docs commit. Next free BUG-139
  (none allocated).
- 45.3.4: one upstream fix, a leak of right-clicked elements after removal (#55503); no Chromium/Node/V8/CVE entries.
- PASS, all first run (Brave closed by the owner): baseline on 45.3.3 (units 367/367); `npm ci`; typecheck/lint/build;
  units 367/367; production audit 0; full `npm test` exit 0 (661 native PASS lines, real clipboard 13/13 restored);
  youtube-regression 7/7; open-bugs 20/20 with package 95/95 (84 modules + 13 assets); e2e-update 6/6; Strict canary 5/0/0.
  Ledger: `docs/RC-0-1-20-2026-11-17.md`.
- **New, not a PASS:** full `npm audit` = 9 high, all GHSA-fc5q-39xc-vjpf (`picomatch` ReDoS, no patched version), reached
  only via `typescript-eslint` (lint). `main`'s unchanged lockfile shows the same 9 today, so it predates the bump. Not in
  the package. `npm audit fix --force` not run (breaking downgrade). **Owner chose: note it and carry on.** Recheck next
  release. Not a product defect, so no BUG ID.
- Next (owner): publish from `C:\Void Horizon` (command in the ledger, passphrase typed by the owner). Then: agent verifies
  share and install read-only, rebuilds the `E:` USB kit if asked, merges this branch to `main` when the owner asks.

## 2026-11-16 — Claude Code: 0.1.19 published and installed; USB kit rebuilt on E:

- Owner published 0.1.19 at 18:34 (`publishedAt` 02:34:24Z, November 17). This PC updated itself at once. Read-only checks:
  share signature PASS, 78/78 files match the manifest on the share, in the candidate and in this PC's install; `current`
  → `app-0.1.19`, `app-0.1.18` kept, `app-0.1.17` removed by the helper. Other PC not yet reported. Ledger:
  `docs/RC-0-1-19-2026-11-16.md`.
- `E:\VOID HORIZON Install Kit` is now the 0.1.19 kit (bootstrap `2e00ba0b…1bfe`), built with the documented
  `npm run release:kit` command from `C:\Void Horizon`; read-only stick check PASS, 0 failures. The 0.1.18 kit was renamed
  to `E:\VOID HORIZON Install Kit (0.1.18, replaced 2026-11-16)`, **not deleted**; the owner decides. Other `E:` folders
  untouched. `INSTALL.md`, `docs/INSTALL-BOOTSTRAP.md` and README point to the new kit.
- **Merged (owner asked, 2026-11-16):** `main` fast-forwarded from `def9174` to `f114ee6` (branch
  `claude/release-0-1-19`: `3a60329` version, `9f2977f` and `f114ee6` docs); this merge note is one more docs commit on
  `main`. Branches `claude/release-0-1-19` and `claude/brand-pop` kept. Not pushed. Next free BUG-139.
- **Other PC: owner reports About reads 0.1.19** (2026-11-16, no screenshot). Both PCs are on 0.1.19.
- Owner asked to delete the renamed 0.1.18 kit on `E:`; the agent's `Remove-Item` was refused by the session's path
  protection, and the owner deleted it by hand. Checked: it is gone; the 0.1.19 kit is intact (84 files, bootstrap digest
  unchanged) and is the only VOID HORIZON kit on `E:`.
- Two non-VOID HORIZON files at the root of `E:` (`profile-*.voidsync`, dated 2026-11-11) disappeared during the
  session; the owner confirmed they deleted them on purpose and did not need them. Resolved; nothing to follow up.
- Next: no release work pending. Next free BUG-139.

## 2026-11-16 — Claude Code: 0.1.19 candidate gated, not published

- Owner asked to release the label change. Branch `claude/release-0-1-19` from `main` / `def9174` in the main checkout
  `C:\Void Horizon`; version commit `3a60329` (patch `tools/patches/release_0_1_19_version.py`, lockfile by npm). Electron
  45.3.3 is still the newest on npm, so no runtime change. Not merged, not pushed, **not signed or published**. This record
  is in the ensuing docs commit. Next free BUG-139 (none allocated).
- PASS, all on the first run (owner off the PC, installed app and Brave closed): `npm ci`; typecheck/lint/build; units
  367/367; audit 0 (full and production); full `npm test` exit 0 (661 native PASS lines, real clipboard 13/13 restored);
  youtube-regression 7/7; open-bugs 20/20 with package 95/95 (84 modules + 13 assets); e2e-update 6/6; Strict canary
  5/0/0. Hashes, commands and NOT RUN list: `docs/RC-0-1-19-2026-11-16.md`.
- Doc discrepancy fixed: `docs/RC-CHECKLIST.md`'s current pointer still named 0.1.17; now names 0.1.19 and 0.1.18.
- Next (owner): publish from `C:\Void Horizon` (command in the ledger, passphrase typed by the owner). Then: agent verifies
  share and install read-only, rebuilds the `E:` USB kit if asked, and merges this branch to `main` when the owner asks.

## 2026-11-16 — Claude Code: bigger VOID HORIZON label with a glow

- Branch `claude/brand-pop` from `main` / `0e061be`, in the main checkout `C:\Void Horizon`. Implementation `ea54d52`;
  this record is in the ensuing docs commit. **Merged (owner asked, 2026-11-16):** `main` fast-forwarded from `0e061be`
  to `df7bda1`; this merge note is one more docs commit on `main`. Branch kept. Not pushed, not released. Next free
  BUG-139 (none allocated).
- Owner asked for the top-left **VOID HORIZON** label to stand out more in Light (bigger letters or an outer glow), and
  to see it first. Delivered both in `src/ui/browser.css`: 15px (was 12px), letter spacing 2.5px, mint glow in Dark;
  deeper emerald `#06705e` with a mint outer glow in Light; 12px (was 10px) at 800px wide or narrower. Forced colours
  untouched. Patch `tools/patches/brand_pop.py` (replays 0 of 3).
- **Owner-confirmed (manual):** source preview with a scratchpad profile (`--user-data-dir`), owner screenshot in Light
  with YouTube open: "much better!". Real profile not used.
- PASS (automated, Windows 11, Electron 45.3.3): build, typecheck, lint, units 367/367, `test:accessibility` 18 PASS
  per scale (exit 0), `test:appearance` 11/11 on the rerun. The first `test:appearance` run timed out at the start of
  "media keeps playing", before any theme change; recorded under BUG-115 as a similar intermittent case.
- NOT RUN: full `npm test`, package gate, YouTube canary (they run with the next release candidate).
- Next: merge to `main` when the owner asks; ships with the next release (0.1.19) after the full gates.

## 2026-11-16 — Claude Code: 0.1.18 published and installed; USB kit rebuilt on E:

- Owner published 0.1.18 at 05:42 (`publishedAt` 13:42:30Z). Read-only checks: share signature PASS, 78/78 files match the
  manifest on the share, in the candidate and in this PC's install (`%LOCALAPPDATA%\Programs\VOID HORIZON`); `current` →
  `app-0.1.18`, `app-0.1.17` kept, `app-0.1.16` removed by the helper. Other PC not yet reported. Ledger:
  `docs/RC-0-1-18-2026-11-16.md`.
- `E:\VOID HORIZON Install Kit` is now the 0.1.18 kit (bootstrap `2bb4b000…246d`), built with the documented
  `npm run release:kit` command from this worktree; read-only stick check PASS (see ledger). The 0.1.17 kit was renamed to
  `E:\VOID HORIZON Install Kit (0.1.17, replaced 2026-11-16)`. **At the owner's request, both older kits (0.1.17 and
  0.1.13, 84 files each, about 414 MB each) were then permanently deleted from the stick**; only the 0.1.18 kit remains.
  Other `E:` folders untouched. `INSTALL.md`, `docs/INSTALL-BOOTSTRAP.md` and README point
  to the new kit.
- Left alone: `%LOCALAPPDATA%\VoidHorizonBootstrap-69117732…` (staging folder from the first install, 2026-10-24).
- **Merged (owner asked, 2026-11-16):** `main` fast-forwarded from `10e6c87` to `923d345`
  (`claude/dark-light-mode-toggle-8ba6e1`: Appearance, 0.1.18, Electron 45.3.3, BUG-138, release docs); this note is one
  more docs commit on that branch, fast-forwarded into `main` the same way. Not pushed. The main checkout `C:\Void Horizon`
  was switched from the commit-less branch `claude/electron-45-3-3` to `main` (its two untracked patch scripts were
  byte-identical to the committed copies and are back in place from `main`). At the owner's request the empty branch was
  then deleted with `git branch -d` (it pointed at `10e6c87`, already in `main`). `npm ci` there: exit 0, 0 vulnerabilities, `npx electron --version` v45.3.3. No other gate was rerun on `main`;
  it is the gated commit plus docs. Next free BUG-139.
- Next: the other PC updates via About → Check now (expect "Version 0.1.18 · Electron 45.3.3").

## 2026-11-16 — Claude Code: 0.1.18 candidate gated on Electron 45.3.3, not published

- Owner asked to take Electron 45.3.3 once on npm, run the release gates, refresh the share and the `E:` install kit.
  45.3.3 reached npm 2026-11-16 05:55 UTC. Earlier session's untracked `electron_45_3_3.py` / `release_0_1_18_version.py`
  in `C:\Void Horizon` (branch `claude/electron-45-3-3`, no commits) were copied unchanged into this worktree and used;
  the originals and that branch are left as they were.
- Branch `claude/dark-light-mode-toggle-8ba6e1` (worktree): `c2810fa` merges `main` (link menu) into Appearance; `107228b`
  Electron 45.3.3 + version 0.1.18; `4bc6ee6` BUG-138 (packaged gate expected 71 native checks, link menu added four; test
  runner only, Verified/Closed). Not merged to `main`, not pushed, **not signed or published**. This record is in the
  ensuing docs commit. Next free BUG-139.
- PASS: baseline on the merged tree; `npm ci`; typecheck/lint/build; audit 0; units 367/367; full `npm test` exit 0 (661
  native PASS lines, real clipboard 13/13 restored); youtube-regression 7/7; open-bugs 20/20 with package 95/95 (84 modules
  + 13 assets) after BUG-138; e2e-update 6/6; Strict canary 5/0/0. Hashes and commands: `docs/RC-0-1-18-2026-11-16.md`.
- Schema 8: rolling back to 0.1.17 after changing Appearance choices runs 0.1.17 on default preferences (file untouched).
- Next (owner): publish from this worktree (command in the ledger, passphrase typed by the owner). Then: agent verifies share
  and install read-only, renames the 0.1.17 kit on `E:` aside (nothing deleted), builds and checks the 0.1.18 kit. Merge
  this branch to `main` when the owner asks.

## 2026-11-14 — Claude Code: Appearance (Dark/Light/Match Windows theme, force dark on light websites)

- Branch `claude/dark-light-mode-toggle-8ba6e1` (worktree) from `main` / `745266d` (0.1.17). Not merged, not pushed,
  not released. Implementation `dac62f0`; this record is in the ensuing docs commit. Next free BUG-138; no new defect.
- Owner asked for dark/light mode and a "Force Dark Mode on Light Websites" option. Owner chose **Dark** as the default
  theme (this PC's Windows app mode is Light, so websites that follow `prefers-color-scheme` now get dark by default).
- Delivered: **About → Appearance**: Theme (Dark default / Light / Match Windows) and **Force dark mode on light websites**
  (off). Live in every window, no reload; private windows follow but cannot change. Preferences schema 8 (`theme`,
  `forceDarkPages`). Light UI palette at the end of `browser.css` (high contrast unaffected). Module
  `src/main/appearance.ts`; patch scripts `tools/patches/appearance_theme_force_dark.py` (+ `_tests.py`); new suites
  `test/unit/appearance-preference.test.ts`, `test/appearance/run.ts` (`npm run test:appearance`, in `npm test`).
- Mechanism (probe in the session scratchpad, recorded in `docs/ARCHITECTURE.md` → Appearance): `nativeTheme.themeSource`
  for the theme; force dark via a main-process DevTools session per website tab (`Emulation.setAutoDarkModeOverride`).
  Chromium's `WebContentsForceDark` switch does nothing in Electron 45.3.2. Rerun `test:appearance` on every runtime upgrade.
- Doc discrepancy fixed: README "Saved preferences" still said schema 6 / eight choices (code was schema 7).
- PASS (automated, Windows 11, Electron 45.3.2): baseline before changes (`npm ci`, typecheck/lint/build, units 361/361);
  after: typecheck/lint/build, audit 0, units **364/364**, `test:appearance` **11/11** (first run, and again after the
  final rebuild); RED: compiled override set to `{ enabled: false }` → fails at "an open light page turns dark live";
  preferences 5, save-as 22, scheduled 7, app-update 9, accessibility exit 0 (18 per scale), shell 32, spike 87,
  private 12, media 13, pdf-popups 22, youtube-player 14, sign-in 11. Both patch scripts replay with 0 applied.
- NOT RUN: full `npm test` (real clipboard, launcher, install, etc.), packaged tests, YouTube canary, owner look at
  real sites. Force dark not checked on PDF/document-viewer tabs or real-world sites; DevTools-session overhead not measured.
- Next: owner look at the Light theme and force dark on real sites, then decide whether to prepare 0.1.18. Preview with a
  throwaway profile, never plain `npm start` (it shares the installed copy's `%APPDATA%\VOID HORIZON`, and a schema-8 save
  would leave 0.1.17 on defaults): `npm run build`, then
  `npx electron . "--user-data-dir=$env:TEMP\vh-preview-profile"` (verified: real profile timestamps unchanged).
  Launched for the owner on 2026-11-14 with a scratchpad profile.
- **Owner-confirmed (manual), 2026-11-14:** after trying the preview the owner reported "they work well" (theme and force
  dark) and closed the window themself (exit 0, no errors). Sites tried and the media check were not reported in detail.
  The real profile stayed unchanged. Still to do before release: 0.1.18 gates (full `npm test`, packaged, YouTube canary).
- Older builds treat schema 8 as newer (defaults for that run, file untouched), so avoid switching back to 0.1.17 after
  changing these choices.

## 2026-11-14 — Claude Code: right-click link menu

- **Update:** owner tried it in a source preview and reported "the new options work well" (**owner-confirmed manual
  PASS**, no screenshot). At the owner's request `main` was fast-forwarded to `0dd385b` (this update is in a further
  docs commit on `main`). Not pushed, not released. Still NOT RUN: full `npm test`, package gate, YouTube canary. These
  run with the next release candidate.

- Branch `claude/link-context-menu` (in the main checkout `C:\Void Horizon`, not a worktree) from `main` / `745266d`.
  Implementation `29ea040`; this record is in the ensuing docs commit. Not merged, not pushed, not released. No new
  defect; next free BUG-138.
- Correction to the entry below: `main` already holds the 0.1.17 commits (`745266d`), and the main checkout's
  `node_modules` has Electron 45.3.2. The "unmerged" and "still Electron 45.3.0 there" lines are out of date.
- Owner asked for "Open link in new tab" on a right-clicked link. Owner choices (asked in plain words): open **behind**
  the current page; add **Copy link address** and **Open link in private window** in a **submenu like Brave**.
  Menu: `Open link in new tab`, `More link options ▸ (Open link in private window, Copy link address)`, separator,
  then image and edit entries. Private windows: the submenu has only Copy link address.
- Files: `text-edit-policy.ts` (`linkItems`, `isOpenableLink`, `LINK_URL_LIMIT`), `text-editing.ts` (`LinkOpener`,
  `copyText` backend seam, exported `nativeTextEditingBackend`), `browser-shell.ts` (`openLinkTab`, `openLinkPrivate`),
  `tabs.ts` (`createTab({ quiet })` = restored-tab autoplay policy), `browser-windows.ts` (`openPrivate(input)`).
  Patch script `tools/patches/link_context_menu.py` (replays 0 of 33 hunks).
- Found and fixed during the work: Chromium focuses a hidden tab's new page widget about 4 ms after `loadURL`
  (Electron 45.3.2), so the page lost keyboard focus. A `focus()` inside that `focus` event does not take, so
  BrowserShell gives focus back one `setImmediate` later. RED: probe run showed the source page unfocused; the native
  check now asserts it.
- Test correction: a plain `||ads.localhost^` rule does not block a top-level page (document) on any route. The native
  check now asserts that the background tab's ad image never reaches the server while the allowed image loads.
- `hook-ownership.test.ts` now pins two clipboard writers (`browser-shell.ts` Share, `text-editing.ts` Copy link address).
- PASS (automated, Windows, Electron 45.3.2): baseline typecheck/lint/build and units 361/361 before the change; after it
  typecheck, lint, build, units **364/364**, `test:text-editing` **19/19**, real `test:clipboard` **13/13** (backup
  restored and verified), `test:private` 12/12, `test:shell` 32/32, `test:restore` 9/9.
- NOT RUN: full `npm test`, packaged/package gate (`test/packaged/native.ts` runs the updated text-editing checks), YouTube
  canary, owner's hands-on check with a real mouse.
- Next: owner tries it in a source preview with its own profile
  (`npx electron . "--user-data-dir=<scratchpad>\vh-preview-profile"`), then merges to `main` when they ask; it ships with the
  next release candidate (full gates).

## 2026-11-13 — Claude Code: 0.1.17 published and installed; USB kit rebuilt on E:

- Owner published 0.1.17 at 06:08. Read-only checks: share signature PASS, 78/78 files match the manifest on the share, in
  the candidate and in this PC's install; `current` → `app-0.1.17`, `app-0.1.16` kept, `app-0.1.15` removed by the helper.
  Other PC not yet reported. Ledger: `docs/RC-0-1-17-2026-11-13.md`.
- `E:\VOID HORIZON Install Kit` is now the 0.1.17 kit (bootstrap `6bd0c87a…b561`), built with the documented
  `npm run release:kit` command from this worktree; read-only stick check PASS (see ledger). The 0.1.13 kit was renamed
  to `E:\VOID HORIZON Install Kit (0.1.13, replaced 2026-11-13)`, not deleted; the owner decides whether to remove it.
  Other `E:` folders untouched. `INSTALL.md`, `docs/INSTALL-BOOTSTRAP.md` and README point to the new kit.
- Branch still unmerged and unpushed (implementation HEAD `ffb393d`; this record is in the ensuing docs commit). After
  merging, run `npm ci` in `C:\Void Horizon` (still Electron 45.3.0 there). Next free BUG-138.
- Next: the other PC updates via About → Check now (expect "Version 0.1.17 · Electron 45.3.2"). Merge to `main` when the
  owner asks.

## 2026-11-13 — Claude Code: 0.1.17 candidate gated on Electron 45.3.2, not published

- Owner asked to take Electron 45.3.2, refresh the share and rebuild the USB install kit on `E:`. 45.3.2 was on GitHub on
  November 12 16:47 local, but not on npm until November 13 05:26; the owner chose to wait rather than take 45.3.1.
- Branch `claude/electron-45-update-3702f7` (worktree) from `main` / `8cd47b7`: `ffb393d` Electron 45.3.2 + version 0.1.17
  (patch scripts `electron_45_3_2.py`, `release_0_1_17_version.py`; lockfile by npm). Runtime only; no app source change.
  Not merged to `main`, not pushed, **not signed or published**. This record is in the ensuing docs commit. Next free BUG-138.
- 45.3.2: Chromium 156.0.8078.100; cookie-on-quit, DevTools Fetch crash and canvas font fixes. Includes 45.3.1's distrust
  of eMudhra's revoked intermediates. No CVEs listed.
- PASS, all first run: baseline on 45.3.0 (units 361/361); `npm ci`; typecheck/lint/build; audit 0 (full and production);
  units 361/361; full `npm test` exit 0 (645 native PASS lines, real clipboard 12/12 restored); youtube-regression 7/7;
  open-bugs 20/20 with package 91/91 (83 modules + 13 assets); e2e-update 6/6; Strict canary 5/0/0. Artifacts and hashes:
  `docs/RC-0-1-17-2026-11-13.md`.
- A source-tree Electron from `C:\Void Horizon` (started November 11 06:36) was running and was left alone.
- Commit-message files: the worktree's `.git` is a file, and the session hook refuses writes into the main checkout's
  `.git\worktrees\…`, so the message went in the session scratchpad and `git commit -F <that path>`.
- Next (owner): publish from the worktree (command in the ledger). Then: agent verifies share and install read-only, renames
  the 0.1.13 kit on `E:` aside and builds the 0.1.17 kit, checks it on the stick. Merge to `main` when the owner asks.

## 2026-11-11 — Claude Code: BUG-128 closed on owner multi-day YouTube acceptance

- Branch `claude/horizon-shield-youtube-ads-check-1a406c` (worktree) from `main` / `fd132a0`. Docs only; no source,
  test or list change. Not merged, not pushed. Next free BUG-138.
- The owner was asked in plain words and answered: setting **ticked**; YouTube's ad-blocker warning **not seen** since the
  0.1.13 update; first use in the morning fine; playlists and mini player fine; taskbar minimize/restore fine; signed in on
  both PCs. The only symptom left is a few seconds of spinner plus "Experiencing interruptions?" at the start of a video.
  Owner screenshots (10:54, 10:55, plus About at 10:59 reading "Version 0.1.16 · Electron 45.3.0", installed-update line)
  are outside the repo, so this PC ran the installed 0.1.16. The agent's process query missed it because it searched
  by window title.
- **BUG-128 → Verified/Closed** (owner-confirmed; cause never established; setting stays experimental and off by default).
  **BUG-133 stays Investigating** (the refusal it depends on has not recurred; the November 4 review says not to close it
  just for that). It was missing from the open-bug summary table and is now listed. The review's item 2 (multi-day use plus
  taskbar check) is done.
- NOT RUN: tests (docs only); build on the other PCs (owner report only).
- Next: ordinary use. Reopen BUG-128 if the warning returns with the setting on. Canary before the next release, as usual.

## 2026-11-10 — Claude Code: 0.1.16 published, installed and merged to main

- Owner published 0.1.16 at 16:19 and reported "All updated." Read-only checks: share signature PASS, 78/78 files match the
  manifest on the share, in the candidate and in this PC's install; `current` → `app-0.1.16`, `app-0.1.15` kept,
  `app-0.1.14` removed by the helper. Other PC not agent-checked. Ledger: `docs/RC-0-1-16-2026-11-10.md`.
- At the owner's request `main` is fast-forwarded to this branch (this docs commit included), and `npm ci` brought the main
  checkout's `node_modules` to Electron 45.3.0. Not pushed. Next free BUG-138.
- Next: ordinary use; BUG-128/133/137 Investigating. Electron 46 stable tentatively 2027-01-05; take 45.x patches with the
  same runtime-upgrade gates.

## 2026-11-10 — Claude Code: 0.1.16 candidate gated on Electron 45.3.0, not published

- Electron 45.3.0 came out a few hours after 0.1.15; owner asked to upgrade and rerun the release gates. Branch
  `claude/electron-symbol-version-c58ef4` (worktree): `368b96f` Electron 45.3.0 + version 0.1.16 (patch scripts
  `electron_45_3_0.py`, `release_0_1_16_version.py`; lockfile by npm). Runtime only; no app source change. Not merged to
  `main`, not pushed, **not signed or published**. This record is in the ensuing docs commit. Next free BUG-138.
- 45.3.0: Chromium 156.0.8078.96, V8 15.6.75.50, Node unchanged; fixes webRequest redirect-loop renderer crashes and
  hidden-window display on Windows; no CVEs listed.
- PASS, all first run: `npm ci`; typecheck/lint/build; audit 0 (full and production); units 361/361; full `npm test` exit 0
  (645 native PASS lines, real clipboard 12/12 restored, BUG-137 did not recur); youtube-regression 7/7; open-bugs 20/20 with
  package 91/91 (83 modules + 13 assets); e2e-update 6/6; Strict canary 5/0/0. Artifacts and hashes:
  `docs/RC-0-1-16-2026-11-10.md`.
- Main checkout `C:\Void Horizon` still has Electron 45.2.3 in `node_modules`; after merging, run `npm ci` there.
- Next (owner): publish from the worktree, update both PCs, check About reads "Version 0.1.16 · Electron 45.3.0". Then merge
  to `main` when the owner asks.

## 2026-11-10 — Claude Code: 0.1.15 published, installed and merged to main

- Owner published 0.1.15 at 10:42 and reported "All updated!" (both PCs). Read-only checks: share signature PASS, 78/78 files
  match the manifest on the share, in the candidate and in this PC's install; `current` → `app-0.1.15`, `app-0.1.14` kept,
  `app-0.1.13` removed by the helper. Other PC not agent-checked. Ledger: `docs/RC-0-1-15-2026-11-10.md`.
- At the owner's request `main` is fast-forwarded to this branch (this docs commit included). Not pushed. Next free BUG-138.
- About mark: **owner PASS** on installed 0.1.15 (screenshot 10:55: "Version 0.1.15 · Electron 45.2.3" with the mark,
  update line naming 0.1.14 as kept). Recorded in a follow-up docs commit, also fast-forwarded to `main`.
- Next: ordinary use; BUG-128/133 Investigating, BUG-137 Investigating (did not recur). Electron 46 stable is tentatively
  2027-01-05; take further 45.x patches with the same runtime-upgrade gates.

## 2026-11-10 — Claude Code: 0.1.15 candidate gated on Electron 45.2.3, not published

- Owner said "Yes, prep 0.1.15". Branch `claude/electron-symbol-version-c58ef4` (worktree): `59f1079` About mark, `f1e30a4`
  Electron 45.2.3 + version 0.1.15 (patch scripts `electron_45_2_3.py`, `release_0_1_15_version.py`; lockfile by npm).
  Not merged to `main`, not pushed, **not signed or published**. This record is in the ensuing docs commit. Next free BUG-138.
- Artifacts in the worktree's `release\rc-0-1-15-2026-11-10` (+ `-fixture`, `install-bootstrap.zip`). Hashes, gates and the
  publish command: `docs/RC-0-1-15-2026-11-10.md`.
- PASS, all first run: `npm ci`; typecheck/lint/build; audit 0 (full and production); units 361/361; full `npm test` exit 0
  (645 native PASS lines, real clipboard 12/12 restored, BUG-137 did not recur); youtube-regression 7/7; open-bugs 20/20 with
  package 91/91 (83 modules + 13 assets); e2e-update 6/6; Strict canary 5/0/0; inspection initial = final.
- Agent command slip: bootstrap `--out` had an unexpanded `$LB`; the ZIP was moved from a stray `release$LB` folder into the
  label folder (hash identical), folder removed.
- Next (owner): publish from the worktree, update both PCs (About → Check now → Restart to update), check About reads
  "Version 0.1.15 · Electron 45.2.3" with the mark. Then merge this branch to `main` (owner decision).

## 2026-11-10 — Claude Code: Electron mark in About; Electron 45.2.3 assessed

- Branch `claude/electron-symbol-version-c58ef4` (worktree) from `main` / `b86e9a0`. Not merged, not pushed, not
  released. Next free BUG-138; no new defect.
- Owner asked for the Electron symbol in About. `tools/patches/about_electron_mark.py`: `electronMark()` in
  `src/ui/browser.ts` draws a 14 px atom (three orbits, nucleus) as inline SVG, `aria-hidden`, before "Electron Y".
  The line's text is unchanged ("Version X · Electron Y"); private/unavailable lines have no mark. CSS colour `#9feaf9`;
  forced colours use CanvasText. No CSP or asset change. It is a drawn approximation, not Electron's official artwork.
- PASS: baseline then post-patch typecheck/lint/build, units 361/361; `test:app-update` 9/9 with two new asserts (mark
  present and `aria-hidden` in the normal window, absent in private); RED: the same test against the old UI bundle failed
  with `'missing'`; `test:accessibility` 18/18; patch replay 0 applied. Rendered preview checked by the agent (scratchpad
  PNG). NOT RUN: full `npm test`, packaged tests, owner look at the real About panel.
- **Electron 45.2.3** (npm `latest`, published 2026-11-04): notes list only "Backported fixes from upstream ANGLE,
  Chromium, Dawn, FFmpeg, minigbm, PDFium, Skia and V8" plus docs. Chromium 156.0.8078.80, Node 24.22.2 and V8 are the
  same as 45.2.2; no CVEs named. Electron 46 stable is tentatively 2027-01-05; 45 EOL tentatively 2027-04-27.
  Recommendation given to the owner: take 45.2.3 in the next release candidate (it carries this About change), with the
  runtime-upgrade gates (full `npm test`, packaged tests, YouTube canary). Not installed in this session.

## 2026-11-07 — Claude Code: 0.1.14 merged to main; router choice stays remembered

- `main` fast-forwarded to `3c95871` (the 0.1.14 branch `claude/infallible-poitras-814d56`) at the owner's request;
  typecheck/lint/build PASS, units 361/361 on `main`. Not pushed. This entry is in the ensuing docs commit on top.
- M14 on installed 0.1.14 (owner screenshots, 18:14): router opens directly at `http://192.168.88.1/`, "HTTP · Not
  encrypted", Shield Strict, no button. Cause: `session.json` and history completion hold the `http:` address, so
  HTTPS is never tried. Owner chose **Keep it** (remember the choice) over trying HTTPS every visit. The button itself
  was seen and used on 0.1.14 earlier the same day (owner report, no screenshot of it). README and BUG-136 note added.
- The "Pending: M14" and "Still to do: merge" lines in the entry below are now done.

## 2026-11-07 — Claude Code: 0.1.14 published and installed

- Owner published 0.1.14 at 17:52. Read-only checks: share signature PASS, 78/78 files match the manifest and the candidate;
  this PC `current` → `app-0.1.14` (hashes match, `app-0.1.13` kept, `app-0.1.12` removed by the helper). Other PC:
  "2nd PC is updated!" (owner; not agent-checked). Ledger: `docs/RC-0-1-14-2026-11-07.md`.
- Owner clipboard run: 12/12 PASS with backup restored, but in `C:\Void Horizon` (`void-horizon@0.1.13` main checkout), so it
  does not cover the candidate's source. No clipboard code changed in 0.1.14.
- **M15 owner PASS:** fresh Google sign-in on the other PC on 0.1.14, then YouTube showed the owner's videos. BUG-129
  Verified/Closed. The "do not sign out of Google" advice is withdrawn for 0.1.14+.
- Owner's second clipboard run "in the release folder" (`C:\Void Horizon\release`) again ran the main checkout's suite
  (npm found `C:\Void Horizon\package.json`, 0.1.13): 12/12 PASS, still not the 0.1.14 source. To cover it, run
  `npm run test:clipboard` from the worktree folder (after `npm run build` there). Done afterwards at the owner's
  request: **12/12 PASS** on `void-horizon@0.1.14` in the worktree, clipboard restored.
- Pending: M14 router on 0.1.14.
- Still to do: merge `claude/infallible-poitras-814d56` to `main` (the published commits are only on this branch).

## 2026-11-07 — Claude Code: 0.1.14 candidate gated, not published

- Owner asked to prepare 0.1.14. Branch `claude/infallible-poitras-814d56` (worktree), version HEAD `07bab02` on top of
  `31c5132` (BUG-129) and `main` / `b5dea4a` (includes BUG-136). Not merged to `main`, not pushed, **not signed or
  published**. This record is in the ensuing docs commit. Next free BUG-138.
- Artifacts are in the **worktree's** `release\rc-0-1-14-2026-11-07` (+ `-fixture`, `install-bootstrap.zip`), not in
  `C:\Void Horizon\release`. Hashes, gates and the publish command: `docs/RC-0-1-14-2026-11-07.md`.
- PASS: typecheck/lint/build; audit 0 (full and production); packages + bootstrap, inspection initial = final; full `npm test`
  rerun exit 0 (361 units, 633 native PASS lines); youtube-regression 7/7; open-bugs 20/20 with package 91/91 (83 modules
  + 13 assets byte-match); e2e-update 6/6; Strict canary 5/0/0 (owner approved; Brave closed).
- First `npm test` failed once in `test:viewer-save-history` (POST form click wait); 3 standalone reruns 7/7, then the full
  rerun passed. Logged **BUG-137** (Low, Investigating, test harness).
- Real clipboard: owner asked to run it; the suite refused safely because the clipboard held an Explorer file copy. NOT RUN.
  To run it: copy some plain text, then `npm run test:clipboard` from the worktree.
- Agent command slips during the gates (no artifact affected): bootstrap first called without `--out`; Git Bash `tar` could not
  read a `C:` path in the scratchpad inspection script (now uses Windows `tar.exe`).
- Next (owner): publish from the worktree (`npm run release:publish -- --build-label=rc-0-1-14-2026-11-07
  --share="C:\VoidHorizonUpdates"`, passphrase typed by the owner); update this PC and the other PC (About → Check now →
  Restart to update); then M15 (fresh Google sign-in on the other PC) and M14. Also merge this branch to `main` so the
  release commit is on `main` (owner or parent session; this session cannot write the main checkout).

## 2026-11-07 — Claude Code: BUG-129 Google sign-in fixed in source

- Branch `claude/infallible-poitras-814d56` (worktree), from `main` / `b5dea4a`. Implementation `31c5132`; this record
  is in the ensuing docs commit. Not merged to `main`, not pushed, not released. Next free BUG-137 (unused: the report
  is BUG-129's recurrence, so no duplicate ID).
- Owner report: the other PC (0.1.13 from the USB kit; About 0.1.13 / Electron 45.2.2) gets "This browser or app may
  not be secure" from YouTube → Sign in in a normal window. The owner says a fresh sign-in works on this PC (a device
  Google knows). Not a stale kit: BUG-129 was Open since October 31 and no release had a fix. INSTALL.md unchanged.
- Cause (external measurements, not reproduced against Google): BUG-120's global Chrome-shaped UA. Fix: Electron's own
  UA only while a tab's page is on `accounts.google.com` / `accounts.youtube.com`, in the header and
  `navigator.userAgent` together. Chromium reloads the last committed page if the override changes mid-load (crash
  inside `did-redirect-navigation`), so boundary-crossing redirects are restarted. Details: `Bug Tracker.md` BUG-129,
  `docs/ARCHITECTURE.md` "Google sign-in identity".
- PASS: compile RED, then behavioral RED (wiring or header hook removed from compiled output); typecheck/lint/build;
  units 361/361; new `test:sign-in` 11/11 three times (in `npm test` after `test:router-login`); shell 32, spike 87,
  private 12, strict 12, https 15, router-login 6, youtube 12, youtube-player 14, permissions 12, media 13, restore 9,
  pdf-popups 22, blob-popups 8, page-tools 8, accessibility exit 0. Patch replay 0. RC checklist row M15 added.
  NOT RUN: full `npm test`, packaged tests, YouTube canary, any real Google sign-in (never by an agent).
- Commit-message note: in a worktree `.git` is a file and a hook blocks writing to the base repo's git dir, so the
  message file went to the session scratchpad (still untracked).
- **Getting it to the other PC** (each step needs the owner's OK): merge this branch to `main`; prepare and gate a
  0.1.14 candidate (it would also carry BUG-136); publish to `\\DESKTOP-HOME\VoidHorizonUpdates`. The other PC then
  shows **Update ready** (About → **Check now** to hurry it) → **Restart to update**. Then M15: YouTube → Sign in on the
  other PC. No USB kit needed for an installed PC. Optional earlier check on this PC: `npm start` from this worktree,
  Private window, YouTube → Sign in (a Private window has no Google device cookies; whether it reproduces the refusal
  here is unknown).
- If M15 still fails with the fix: record the page and window type, set BUG-129 back to Investigating, and consider
  `git revert 31c5132`. Do not add UA or client-hint spoofing without a reviewed design.

## 2026-11-07 — Claude Code: BUG-136 router login fixed in source

- Branch `claude/void-horizon-router-login-1289d3` (worktree), from `21aac9b`. Implementation `918bbe2`; this record
  and the hash are in the ensuing docs commit. Not merged to `main`, not pushed. Next free BUG-137.
- Owner report with Brave screenshots: the home router login page (`192.168.88.1`, home ISP) stays blank, with
  Shield on or off. Cause: a bare address opens as HTTPS, and the router refuses 443 (read-only curl: HTTP 200,
  HTTPS refused). Not Shield: the login page's files are all allowed by the bundled Strict lists.
- Fix: a local-network host whose HTTPS load fails because it does not speak TLS gets an explicit **Open over HTTP**
  toolbar button. Certificate errors and public sites never get it. Nothing falls back on its own. Details:
  `Bug Tracker.md` BUG-136.
- PASS: compile RED then GREEN; typecheck/lint/build; units 357/357; new `test:router-login` 6/6 (now in `npm test`
  after `test:https`); `test:https` 15/15 (first run 11/15 led to excluding certificate errors); `test:shell` 32/32;
  `test:accessibility` exit 0. Patch replay 0 applied. NOT RUN: full `npm test`, packaged tests, the real router.
- Release checklist: new manual row M14 (router login). Installed 0.1.13 does not have the fix; until a release,
  the owner can type `http://192.168.88.1`.
- **Owner PASS 16:37:** `npm start` from this branch (EXE confirmed as the worktree's Electron, no other instance):
  Open over HTTP loaded the home router login page, "HTTP · Not encrypted", Shield Strict. Owner: "it worked!". Completed
  login not stated. BUG-136 Verified/Closed. The restored tab is now saved as `http://192.168.88.1/` in the normal
  profile, so the installed 0.1.13 will open it directly too.
- Next: merge this branch to `main` (owner decision), then include it in the next release candidate and repeat M14
  there. Otherwise unchanged: 0.1.13 ordinary acceptance; BUG-128/133 Investigating.

## 2026-11-07 — Claude Code: 0.1.13 install kit built on USB; BUG-135 fixed

- Implementation `178e5d2` (BUG-135); this record and the hash are in the ensuing docs commit. Next free BUG-136.
- Owner asked for the 0.1.13 kit on `E:`. The documented command failed twice, nothing written: npm left `^` in the
  spaced `--out` (script line started with `npm`, double cmd escaping), then Node's recursive mkdir threw EPERM on
  the existing drive root. Fix: `ensureParentFolder()` in `release-common.mjs` for kit/bootstrap; `release:*` scripts
  run `node` directly with `prerelease:*` building. Details and evidence: `Bug Tracker.md` BUG-135.
- PASS: new test RED 3/3 then GREEN 3/3; typecheck/lint/build; units 353/353; `test:install` 20/20; patch replay 0.
- Kit `E:\VOID HORIZON Install Kit` built with the documented `npm run release:kit` command: 0.1.13, 78 files,
  bootstrap SHA-256 `a15038710a3b1b78770bdccbd53f8a663e5f8d26e8b216bfa235a63c86cc9665`. Read-only stick check PASS
  (hashes, manifest/sig vs share, starter, digest, `-ExtractOnly` authentication, installer bytes, no staging left).
  Inspection copy and check script are in the session scratchpad only. Owner's other `E:` folders untouched.
- **Owner PASS (later the same day):** installed from the kit on the other PC. Photo `PXL_20261107_191646142.jpg`
  (owner's Pictures, not in the repo): About 0.1.13 / Electron 45.2.2, share `\\DESKTOP-HOME\VoidHorizonUpdates`,
  checks on, "up to date (the share offers 0.1.13)" at 11:15:56, next 17:15:56. Share read from that PC works.
  Whether that check was Check now or the automatic one is not known; either way it read the share.
- NOT RUN: bootstrap ZIP to a drive root (same helper, unit-covered), full `npm test`, agent hash check on that PC.
- Next: the other PC's first real update arrives with the next published release (expect **Update ready**, then
  Restart). If it reports share-read `UNKNOWN` after a reboot, re-authenticate in Explorer (INSTALL.md step 3).
  Otherwise unchanged: 0.1.13 ordinary acceptance; BUG-128/133 Investigating.

## 2026-11-07 — Claude Code: INSTALL.md for another PC

- Incoming `main` / `ac53c28`, clean. Docs only; no source, package, share, install or Windows setting changed.
  This record is in the ensuing docs commit. Next free BUG-135; no new defect.
- New root `INSTALL.md` (owner asked for an install guide): check the share on the host, build a fresh kit
  (`npm run release:kit -- --build-label=rc-0-1-13-2026-11-04 ...`), connect the other PC to
  `\\DESKTOP-HOME\VoidHorizonUpdates` (Explorer credentials, Remember, `Test-Path`, `net use`), install from the
  kit, About checks, publish/update/rollback, troubleshooting, manual removal. README links it.
- Verified by reading only: share serves 0.1.13 (key `a317a262…2038`), `release\rc-0-1-13-2026-11-04` package and
  bootstrap exist, host name `DESKTOP-HOME`, installer prompts, check timing (60 s, 6 h), kit `README.txt`.
  Sizes: release 382 MB, bootstrap 34 MB. **No 0.1.13 kit was built**; the kit command is NOT RUN. Typecheck/lint/
  tests not rerun (docs only). Saved-credential persistence across reboot still not observed.
- Next: owner builds the kit on a USB stick and installs on the other PC; record the outcome. Otherwise unchanged
  from the entry below (0.1.13 ordinary acceptance; BUG-128/133 Investigating).

## 2026-11-04 — Codex: BUG-134 fixed and verified

- Incoming `main` / `8908bb2`, clean. Tooling change only; shipped browser 0.1.13 unchanged.
- `tools/blank-window-real.mjs`: count actual completed cycles; exit 1 for failed/incomplete
  runs and capture exceptions; report `passed`, `completedCycles`, `captureErrors`. Preserve
  requested `cycles`. Check destruction after waits and clear watcher in finally. Pixel darkness
  remains diagnostic so legitimate dark content does not cause false failures.
- `test/unit/blank-window-probe.test.ts`: actual extracted automatic branch, 4 tests / 11
  controlled scenarios, all RED before fix and GREEN afterward. Included in regular units.
  Typecheck/lint/build PASS. No full release rerun needed for this tooling-only change.
- Real Electron 45.2.2 smoke against disposable loopback fixture: 2/2 complete, no failure
  counters, `passed: true`, exit 0. Evidence `test-results/bug134-smoke.log`; no YouTube/owner
  profile used. Script patch via installed Python 3.15 direct path, replay no changes.
- BUG-134 Verified/Closed. Next free BUG-135. Implementation `129b9d1`; this hash record
  is in the ensuing docs commit. Working tree contains only that record update before commit.
- Next: ordinary 0.1.13 acceptance (morning/idle, long playback, installed taskbar restore).
  BUG-128/133 remain Investigating; BUG-113 separate fixture-startup investigation. No release
  bump, install, signing or publishing. Prior review below is historical where superseded.

## 2026-11-04 — Codex: independent review of Claude's window and YouTube work (current)

- Incoming `main` / `d830a8a`, clean. Implementation `b162da9` (BUG-132), `8475eba` (BUG-128),
  version `3e40e54` / 0.1.13, Electron 45.2.2. This review is in the ensuing docs commit.
- Findings and exact evidence: `docs/REVIEW-2026-11-04-WINDOW-YOUTUBE.md`. Window repair accepted
  for the reproduced minimized-layout failure; adSlots-only behavior accepted as an experimental
  mitigation, not a cause-level or durable refusal fix. No additional production regression established.
- **New BUG-134, Medium/Open, tooling:** the automatic window probe exits 0 for failed cycles
  and early closure with no completed cycles. Both actual-branch paths reproduced in an isolated
  VM (`test-results/codex-review-probe-exit.mjs`). Do not use exit status as PASS until repaired.
  Historical explicit 15-cycle summaries and separate asserting shell tests remain valid evidence.
- Fresh PASS: typecheck/lint/build, units 346/346, shell 32/32, media 13/13, YouTube regression 7/7.
  Unit command first failed in sandbox (279 PASS / 67 FAIL, TEMP and process restrictions), then
  passed outside sandbox. Share read UNKNOWN in sandbox, succeeded outside. Logs retained under
  `test-results/codex-review-2026-11-04-*`; do not report an entirely clean first run.
- Fresh read-only verification: local/UNC signatures and all 78 payloads match 0.1.13 candidate;
  installed `current` -> `app-0.1.13`, EXE/ASAR match ledger. No install/restart/publish/profile
  change or new live canary. Python WindowsApps alias inaccessible; no Python patch run.
- Current release-checklist pointer and BUG-128 next-step paragraph corrected. Next free BUG-135.
  BUG-128/133 stay Investigating; BUG-132 stays closed with installed taskbar check still pending.
- **Next engineering slice:** BUG-134 completion accounting, nonzero failure exit and isolated
  negative tests; keep dark-page/capture heuristics distinct. Meanwhile owner uses 0.1.13 normally
  over days including morning/idle, long videos, playlists and taskbar minimize/restore. Escalate
  actual recurrence, rather than replacing the blocker preemptively. BUG-113 is a later independent
  fixture-startup investigation. No source fix or release bump in this review; user edits absent.

## 2026-11-04 — Claude Code: 0.1.13 published and installed; watching for the refusal (current)

- Branch `main`, fix `8475eba`, version `3e40e54`; this record is in the ensuing docs commit. Nothing signed, published or installed by
  the agent. Next free BUG-134.
- `docs/RC-0-1-13-2026-11-04.md`: share verified local and UNC at 12:38, installed `current` → `app-0.1.13`, hashes match, `app-0.1.12`
  retained for rollback. All gates PASS on the first run.
- Owner's first report on 0.1.13: no ads, about 4 seconds of spinner, normal playback, no warning. Short so far, and no `full` control ran
  after the update. BUG-128 stays Investigating until ordinary signed-in use over days, including first use after hours away.
- Next: the owner reports only if something changes. A warning on 0.1.13 means this is not enough; go back to the owner's own-version
  idea, starting with what the owner's Brave actually runs. Do not sign out. BUG-133 has only appeared during a refusal.
- Open: taskbar minimize and restore on 0.1.12 or later not reported. Rollback from 0.1.13 not run.
- Resolved: the app not running after the 0.1.11 update was the owner closing it so it would not interfere with the tests. No defect.

## 2026-11-04 — Claude Code: 0.1.12 published and installed; BUG-133 opened

- Branch `main`; this record is in the ensuing docs commit. Next free BUG-134. Nothing signed, published or installed by
  the agent. Share verified local and UNC; installed `current` → `app-0.1.12`, hashes match; owner confirms rollback and return.
- **BUG-133:** in the refusal state the mini player has no X. Nothing owned names it. Static reading gives two untested
  candidates, in the tracker. Owner: toolbar Reload clears the box, and the warning appears at full size first. No fix.
- **BUG-128:** owner reports refusal all day with the checkbox on, starting before 0.1.12. Do not sign out. Owner proposes
  our own version of Brave's approach. The `full`, `field-ad-slots`, `full` bracket ran 10:52–10:54: refused, ad free at the
  start, refused. Long viewing 11:14–12:00: `field-ad-slots` on three videos totalling about 42 minutes, no warning, no ads seen;
  `full` straight after refused. Waiting on the owner's yes or no for 0.1.13, which narrows the default-off setting to `adSlots`
  only and keeps `full` as a source-only test mode. Not implemented. No engine change or copied rule is authorized.
- Open: owner has not reported taskbar minimize and restore on this package, nor whether the app closed by itself after the
  0.1.11 update.

## 2026-11-04 — Claude Code: 0.1.12 Electron 45.2.2 candidate gated; owner signing next

- Branch `main`, implementation/version HEAD `558d4b1`. This record and the canary row are in the ensuing docs commit.
  Installed and published are 0.1.11. Nothing signed, published or installed by the agent. Next free BUG-133.
- Candidate `rc-0-1-12-2026-11-04`: results, hashes, review and publish command in `docs/RC-0-1-12-2026-11-04.md`. All
  gates PASS. The remaining-bug gate failed first with BUG-113 (`open-bugs-Bk3OuS`, first `host marker never`) and passed
  on an unchanged rerun (`open-bugs-ASfE5X`). Do not report it as first-run clean.
- BUG-128 on Chromium 156.0.8078.80 is unknown. No gate can show it; do not claim better or worse. Do not sign out.
- Next: owner publishes. Then adapt ignored `test-results/verify-release-state-2026-11-04.mjs` to 0.1.12 and verify local
  and UNC share and installed EXE/ASAR. Owner updates through About → Check now. Keep rollback to 0.1.11. Then ordinary
  signed-in use is the real test of this runtime, including minimize and restore from the taskbar.

## 2026-11-04 — Claude Code: 0.1.11 published and installed; Electron 45.2.2 next

- Owner published 0.1.11 and updated this PC ("upgraded"). Verified PASS: local and UNC signature, all 78 files
  match the candidate, installed `current` → `app-0.1.11`, EXE/ASAR match. Rollback 0.1.10 retained. Second PC and
  exact-package behavior not checked. Helper: ignored `test-results/verify-release-state-2026-11-04.mjs`.
- Owner approved moving to Electron 45.2.2 as its own release; candidate 0.1.12 follows. See newer docs for its state.

## 2026-11-04 — Claude Code: 0.1.11 candidate gated; owner signing next

- Branch `main`, implementation/version HEAD `18a9694`. This record and the canary row are in the ensuing docs
  commit. Owner on the fixed source: "it stayed fine, prepare 0.1.11". BUG-132 closed on that plus automated
  evidence. Open: BUG-128 Investigating, BUG-129 Open. Next free BUG-133.
- Candidate `rc-0-1-11-2026-11-04`: every gate PASS on the first run, no reruns. Results, hashes and commands:
  `docs/RC-0-1-11-2026-11-04.md`. Nothing signed, published or installed by the agent; installed and share are
  still 0.1.10. The owner enters the key passphrase locally, never in chat. Real clipboard and manual acceptance
  NOT RUN.
- Next: owner runs the publish command in that ledger. Then verify local and UNC share against the candidate (copy
  the ignored `test-results/verify-release-state-2026-11-01.mjs`, check its pinned values first). Owner updates
  through About → Check now at a playback stop; read-only compare installed EXE/ASAR. Keep rollback to 0.1.10.
- Electron stays 45.0.0; 45.2.2 exists. Owner decision pending, separate review and gates.

## 2026-11-04 — Claude Code: BUG-132 root cause found and fixed in source

- **Supersedes the entry below where they differ.** Cause: a minimized window reports 0x0 content bounds and
  layout applied them to the views; restore raises no `resize`. Occlusion withdrawn: the owner reproduced it with
  that feature disabled. Details and verification: `Bug Tracker.md` BUG-132.
- Fix: `tools/patches/BUG-132_minimized_layout.py`; regression in `test/shell/run.ts`, seen failing first. No
  version bump, no release, installed 0.1.10 still has the bug. Status Fixed — awaiting verification.
- PASS: typecheck, lint, build, units 345/345, shell 32/32, media 13/13, restore 9/9; real YouTube 15 of 15 cycles
  at 0x0 before, 0 of 15 after. NOT RUN: full `npm test`, package gate, owner taskbar check on the fixed build.
- Next: owner checks with `npm start` (all VOID HORIZON windows closed first, or the launch only forwards to the
  old process). Include minimized and merely covered. If good, owner decides on a release (full gates, as 0.1.10).
- `tools/blank-window-real.mjs` is the useful instrument for this class of bug. `tools/blank-window-probe.mjs` has
  no layout code, so it cannot show this bug. Its overnight comparison is no longer needed.

## 2026-11-04 — Claude Code: BUG-132 blank window opened; overnight probe ready

- Branch `main`, incoming docs HEAD `baae4b5`, version 0.1.10 `26d29ec`. Clean at startup. This record
  is in the ensuing commit. No product code changed. Next free BUG-133. BUG-128 unchanged.
- Owner report with screenshots: after long background time (overnight here) everything below the title
  bar is `#080d12` until a resize. Details and evidence: `Bug Tracker.md` BUG-132.
- Not reproduced. `tools/blank-window-probe.mjs` (throwaway profile, data: pages, pixels read in memory)
  shows occlusion is active in production, and content returned after short cover, memory pressure,
  minimize and a real GPU crash. Root cause not established; occlusion is a candidate, not a finding.
- Suites all disable occlusion, so they cannot catch this. Do not read a green suite as evidence here.
- 08:38–08:45 update: owner reproduces it in minutes behind a maximized window. Live read
  (`tools/blank-window-state.ps1`): window in front, renderers `Idle`, GPU process never restarted. Cause
  still not established. The `-Nudge` run gave no result (see BUG-132); the script now guards against that.
- Next: owner launches installed browser with `--disable-features=CalculateNativeWinOcclusion` and repeats
  the habit; confirm the switch with the state script. Interpretation is in BUG-132. Then fix with full gates
  and an audio check. Overnight `--watch` comparison stays available but is no longer the first step.
- Verification: probe eslint and `npm run typecheck` PASS; watch self-test both ways; owner start commands
  tested for start only. Units, native suites, overnight run NOT RUN.
- Probe note: display colour profile shifts sampled colours (0,255,120 reads 0,255,48), so it matches by
  dominant channel. First-run `BLANK` verdicts were that classifier bug, not the defect.
- Rule slip: one scratch shell command this session contained a heredoc, against owner rule 1. Nothing from
  it was committed. Its `cat >` hung and left an empty `%TEMP%\x`, now removed; if a file of that name existed
  it was emptied, which cannot be ruled out. Owner told.

## 2026-11-02 — Claude Code: BUG-128 refusal recurred; player-data report added

- Branch `main`, incoming docs HEAD `509b77f`, version 0.1.10 `26d29ec`, diagnostic tooling
  `ba2373c`. Clean at startup. This record is in the ensuing docs commit. No owner-profile contents
  were read, only install and profile file times. BUG-128 stays Investigating; next BUG-132.
- Owner screenshots 05:12–05:14: unchecked shows an ad, checked shows the warning, one video.
  Installed `current` read 0.1.10 at 05:19 with no process left, so running build unconfirmed.
- Brave photo shows **Allow all trackers & ads**, 0 blocked, another video: not a blocking
  control. Do not record "Brave blocks and plays" from it.
- **06:28 update: the report caught a refusal.** `full`, removal on: initial data OK plus enforcement
  key plus ad fields, warning at 3 s, player `ERROR`. The earlier flag lead is dead and hours away are
  not required. Details:
  `docs/PLAN-YOUTUBE-PARITY.md#first-refusal-caught-by-the-report-november-2-0628-local`.
- **06:41 result:** Off load has `enforcement: initial=1` and no warning; On reload has the same data
  categories and the warning at 6 s. Enforcement data alone does not trigger it here; removal is the
  leading trigger. 06:50 Off: clip paused at 0:00 then gone, normal video paused, no warning, so watching an
  ad was not needed there.
- **06:57–07:00 bracket:** box on, one video: `full` warns at 4 s, `field-ad-slots` no warning with content
  playing and no ads reported, `full` warns at 5 s; enforcement `initial=1` in all three. Candidate, not a
  fix. No shipped or default change. Next: repeat the bracket on other videos, then ordinary viewing under
  `field-ad-slots` across several days. Morning order: Brave, `field-ad-slots`, then `full`. If it holds, ask
  the owner about shipping `adSlots`-only behind the same default-off setting (full gates and a release).
  Still open: why `full` refuses only at times, which needs a `full` no-warning line. Research and YT-3 reading:
  `docs/PLAN-YOUTUBE-PARITY.md#same-page-comparison-november-2-0636-0642-local`. No code changed for
  this; pinned lists were read in the session scratchpad only.
- Requested comparison returned by 05:32: plain `npm start`, `full`, `field-ad-slots` and Brave
  with ads blocked (including Aggressive) all report ads blocked, no refusal. The warning had
  already stopped, so this is inconclusive. No terminal lines or per-run details were supplied.
- Owner lead: refusal on first use after hours away, two mornings running, clearing within
  minutes. Cached lists last written November 1 19:44, so a list update did not end it. What
  ends it is unknown. Each morning gives about one attempt. Evidence and procedure:
  `docs/PLAN-YOUTUBE-PARITY.md#owner-results`.
- Owner approved and the source-only player-data report is in. Patch
  `tools/patches/BUG-128_playability_diagnostic.py` replays with zero changes. Flagged runs only;
  packaged and flagless runs do no extra work. Production removal, defaults, schema, lists and the
  installed 0.1.10 are unchanged. Not a fix, and not yet seen against a real refusal.
- Verification: typecheck/lint/build PASS; units 345/345 (339 + 6 new) exit 0;
  `npm run test:youtube-regression` 7/7 stages (57 focused units; variants 7/7), evidence
  `test-results/youtube-regression/2026-11-02T13-50-00-865Z/`. Full `npm test`, packaged gate and
  live canary NOT RUN. Audio continuity is covered by the existing fixture step under a flagged run.
- Owner: VOID HORIZON closed both nights; recalls opening at 05:19, first capture clock 05:12:45.
  Which build showed the warning is unresolved (plan has the marker readings).
- Next, owner-agreed, after the owner has slept: Brave first with ads blocked, then
  `npm start -- --bug128-variant=full` with the checkbox on. If the warning appears, no changes or
  restart; reload about once a minute, note when it clears, keep every terminal line. Interpret with
  the plan's table. No warning is a result, not a fix. Confirm the warning in plain words before
  recording a refusal. Keep video identifiers out of the repo; do not sign out (BUG-129).

## 2026-11-01 — Codex: second-PC 0.1.10 update owner-confirmed

- Branch `main`, incoming docs HEAD `6fc8d85`, implementation/version `26d29ec`.
  Clean at startup. This outcome is in the ensuing docs commit. Docs-only checks;
  no source change/tests rerun, agent install/restart or network-policy change.
- Owner confirms the second PC's Explorer check prompted for Windows credentials.
  After instructions to authenticate locally and retry Check now, owner reports:
  "Ok done! Now we're updated fully!" Record owner manual PASS for second-PC
  delivery from photographed 0.1.8 to published 0.1.10. Do not leave this incident
  pending or duplicate it as a new application defect. No new bug ID; next BUG-132.
- Primary-PC 0.1.10 current/EXE/ASAR and signed local/UNC share/all 78 payloads
  were independently verified in the preceding turn. Second-PC success is owner
  report, without agent remote hash verification. Full behavior matrix, remote
  rollback and stored-credential persistence across reboot/sign-out remain NOT RUN.
  Why reauthentication was needed is unknown. Credentials stayed in Windows.
- Updated README/tracker/UPDATES/release ledger to reflect recovered access and
  completed second-device update. Actual app behavior/defaults remain unchanged;
  BUG-128 Investigating, BUG-129 Open, BUG-131 upstream closed, other dispositions
  unchanged. Do not sign out of working Google sessions.
- Daily-app rebuild/publication/delivery task is complete for the confirmed scope.
  Next ordinary-use work remains observing YouTube ads/refusal/playback; no forced
  extra test session or speculative default/hook change. Preserve recorded manual
  limits and distinguish owner reports from direct file/process verification.

## 2026-11-01 — Codex: primary installed 0.1.10 verified; second-PC share error

- Branch `main`, incoming docs HEAD `40840aa`, implementation/version `26d29ec`.
  Clean at startup. This diagnosis/delivery evidence is in the ensuing docs commit.
  Docs only, no tests rerun, production change, publication, install or restart by agent.
- Owner photo `PXL_20261102_014938576.jpg` (not copied): second PC About shows
  0.1.8 / Electron 45.0.0, `\\DESKTOP-HOME\VoidHorizonUpdates`, automatic checks on,
  share-read UNKNOWN, last checked November 1 17:49 local. No download established.
  `readBounded` in share-ops.ts emits this from fs.open failure, before manifest
  signature/version checks. No concrete OS/network/authentication cause yet.
- Recheck host with ignored `node test-results/verify-release-state-2026-11-01.mjs 0.1.10`:
  signed local/UNC share, exact inventory/all 78 files match tested candidate.
  SMB share exists with Everyone Read, LanmanServer running. No settings changed.
  Primary current now → app-0.1.10; EXE `5a45f020...30741c`, ASAR
  `cd063e4a...4169c` match candidate. Prior 0.1.9 snapshot was before this update.
  Does not imply second-PC SMB access or owner behavior acceptance.
- Asked owner asynchronously to open configured UNC path on the second PC using
  Win+R and report folder/credentials/error. Pending answer. October 26 had the
  same displayed error and recovered after Windows auth/UNC correction; historical
  lead only. Current docs/UPDATES.md has the stepwise recovery; no password/guest/
  firewall/security weakening, credentials stay in Windows.
- Next: use second-PC Explorer result. Credentials prompt → owner authenticates
  locally, then retries app Check now. Network/access error → exact Windows text/
  code needed. Explorer/manifest readable but app fails → bound a worker-context
  probe, preserving owner profile/processes; no speculative updater code change.
  No new product defect/ID established; next BUG-132. BUG-128/129 unchanged.

## 2026-11-01 — Codex: owner published 0.1.10; share verification PASS

- Branch `main`, incoming docs HEAD `8c28d81`, implementation/version `26d29ec`.
  Clean at startup. This publication evidence/handoff ships in the ensuing docs
  commit. No code changes/tests rerun; no agent publication/install/restart.
- Owner ran the exact `release:publish` command. Live share now offers 0.1.10;
  publishedAt `2026-11-02T01:38:58.542Z` (November 1 local). Independent read-only
  helper `node test-results/verify-release-state-2026-11-01.mjs 0.1.10` PASS:
  correct signature/key and same manifest through `C:\VoidHorizonUpdates` and
  `\\DESKTOP-HOME\VoidHorizonUpdates`; exact inventory and all 78 files match
  signed sizes/hashes AND `rc-0-1-10-2026-11-01` candidate bytes. Report:
  `test-results/share-state-0.1.10-2026-11-01.json` (ignored).
- Installed current still → app-0.1.9 at verification; EXE/ASAR equal the October
  31 candidate. No claim of installed 0.1.10 or owner acceptance. README/tracker
  and release ledger now reflect actual publication. Existing gates/hashes remain
  recorded under `26d29ec`; only docs changed. Git diff checks PASS.
- Next: owner opens the installed daily app's About → Check now, downloads 0.1.10,
  and explicitly restarts when ready to interrupt playback. Then compare installed
  version/current/EXE/ASAR against tested candidate; owner checks retained settings
  and playback. Rollback should retain 0.1.9. Do not sign out (BUG-129). BUG-128
  Investigating, BUG-129 Open, next BUG-132; all other dispositions unchanged.

## 2026-11-01 — Codex: latest daily-app 0.1.10 candidate gated; local signing next

- Branch `main`, implementation/version HEAD **`26d29ec`**, incoming `5ade22c`.
  This final evidence/handoff is in the ensuing docs commit, not its own hash.
  Initial tree clean. No unrelated edits. Nothing signed/published/installed by
  the agent; the owner has been given the exact release command and must enter
  the encrypted key's passphrase locally, never in chat. No extra approval flow.
- Fresh candidate `release\rc-0-1-10-2026-11-01\VOID HORIZON-win32-x64`, companion
  `rc-0-1-10-2026-11-01-fixture`, bootstrap ZIP beside production folder.
  Version 0.1.10, Electron 45.0.0. Existing 0.1.9 artifacts preserved. Release
  contains current YT tooling but no change to production YouTube field selection,
  checkbox default, runtime, dependencies or lists. Packaged ignore remains tested
  by policy units; do not imply the diagnostic flags select a mode in the daily app.
- All automated gates PASS: current typecheck/lint/build; full/production audits 0;
  installed dependency inventory; full `npm test` with
  `VOID_HORIZON_SKIP_CLIPBOARD=1` (339 units + 614 native PASS lines; repeated child
  evidence included); `npm run test:youtube-regression` 7/7 stages (51 units + 47
  native); `npm run test:open-bugs -- --build-label=rc-0-1-10-2026-11-01 --repeat=10`
  20/20 groups, 10 lifecycle repetitions and package 91/91; `npm run test:e2e-update`
  6/6. No repeated failures and no new product bug. Existing dependencies reused,
  no clean install claimed; no dependency resolution changed.
- Live source Strict canary on `26d29ec`: 5 PASS, 0 FAIL/INCONCLUSIVE; 60.7–61.6
  seconds of content each, no ad/refusal observed, removal explicitly opted in,
  signed out. Report `test-results/youtube-canary/2026-11-02_012858.json` (UTC;
  November 1 local), isolation sibling: owner process lists empty/unchanged,
  generated profile deleted. Lists read-only from owner cache. Canaries use
  approved list, fresh profile, muted audio. No owner login/profile mutation.
- Final archive inspection: 82 modules/13 curated assets byte-match, no tests in
  production, public key correct, both PE versions 0.1.10, bootstrap 7 entries/6
  matching payloads and correct provenance. All 5 artifact hashes unchanged after
  every gate. Exact hashes/commands: `docs/RC-0-1-10-2026-11-01.md`.
  Evidence: ignored `test-results/rc-0-1-10-*`,
  `test-results/open-bugs-9IneE0/report.json`,
  `test-results/youtube-regression/2026-11-02T01-21-27-149Z/summary.json`.
- Real clipboard deliberately skipped; physical dialogs, Explorer, exact-build
  manual/signed-in acceptance NOT RUN. Automated E2E uses TEMP labels 0.1.0/0.1.1
  with current source and temporary keys; not owner-device 0.1.9→0.1.10 evidence.
  No owner processes were stopped. Sandbox failures for Python/Git/network checks
  were rerun with escalation, without weakening app security or installer hashes.
- At prepublication inspection installed `current` → `app-0.1.9`; EXE/ASAR match
  October 31 candidate. Signed share 0.1.9, all 78 files verified via local and UNC
  paths. Don't trust older "0.1.8 published" summaries as current. Shared private
  key/passphrase never read/exported by this session.
- Next: owner runs `npm run release:publish -- --build-label=rc-0-1-10-2026-11-01 --share="C:\VoidHorizonUpdates"`
  in their own PowerShell. Once published, independently verify signature/exact
  inventory/every payload on local and UNC paths against candidate (ignored helper
  `node test-results/verify-release-state-2026-11-01.mjs 0.1.10`). Then owner uses
  installed About → Check now, downloads and explicitly restarts at a suitable
  playback stop. Read-only compare installed current/version/EXE/ASAR to candidate;
  owner checks settings and playback separately. Keep rollback to 0.1.9.
- BUG-128 Investigating, BUG-129 Open, BUG-131 upstream closed; BUG-021 accepted
  upstream, BUG-113/115 recurrence work and BUG-125–127 owner behavior acceptance
  as previously recorded. Next ID BUG-132. Don't sign out of Google.

## 2026-11-01 — Codex: prepare latest daily-app 0.1.10 rebuild

- Branch `main`, incoming HEAD `5ade22c`, clean at startup. Owner requests latest
  daily app rebuild and notes the share may be old. Read-only checks verify both
  installed and signed local/UNC share **0.1.9**, all 78 share payload hashes and
  installed EXE/ASAR equal the October 31 candidate. No owner browser processes
  were returned by the startup process inventory. No profile contents read.
- Bump only app/lock metadata to **0.1.10** so the updater can offer a higher
  version. Patch `tools/patches/release_0_1_10_version.py` applies then replays
  with zero changes. No runtime/dependency/list/default changes. Latest YT-2a
  source diagnostics stay ignored when packaged; no adSlots-only migration.
- Baseline typecheck/lint PASS; full/production npm audits 0 after retry outside
  network-restricted sandbox; dependency inventory PASS; 0.1.10 build PASS.
  Candidate label `rc-0-1-10-2026-11-01`. Existing candidates preserved.
- This preparation ships in the ensuing local version commit. Full source,
  focused YouTube, package, repeated native, E2E and live canary gates next.
  Real clipboard deliberately skipped; exact-candidate manual checks NOT RUN.
  Encrypted signing key needs owner passphrase in their terminal after gates;
  no signature/publication/install yet. Ledger: `docs/RC-0-1-10-2026-11-01.md`.
- BUG-128 Investigating, BUG-129 Open, BUG-131 closed upstream; other outstanding
  dispositions unchanged. No new bug ID; next BUG-132. Preserve working Google
  sign-in, owner files/profiles and audio. Do not stop owner processes.

## 2026-11-01 — Claude Code: long-play sessions recorded; no ads in either (current)

- Branch `main`, implementation/tooling HEAD `75b8481`. Docs-only update in the ensuing
  commit; no source change and no tests rerun. Nothing pushed. Next free BUG-132.
- Owner ran one `field-ad-slots` and one `full` session at about 16:00: multiple videos,
  `removal=on`, no full refusal reported. Startup wait lasts a few seconds and does not
  always recur on reload. Owner attributes it to YouTube detecting ad blockers; unverified.
- Owner confirms **no ads in either session**, with some videos watched for 20–30 minutes
  (not split by session). Mode and which session had waits are unknown. Now two long-play sessions per arm with no ads or refusal; the last refusal
  evidence is still 10:52, so this cannot rank refusal risk. Counts and how to read them are
  in [owner results](docs/PLAN-YOUTUBE-PARITY.md#owner-results). Zeros under `field-ad-slots`
  mean "left in place", so its counts cannot be compared field by field with `full`.
- Next stays owner-driven: alternate the two modes in ordinary viewing until a refusal
  appears or the owner stops. No agent action is pending on this round.
- Say "test mode" to the owner, not "arm": the term was not clear to them. BUG-128 stays
  Investigating. No default change, no Google sign-out (BUG-129).

## 2026-11-01 — Claude Code: BUG-131 closed as upstream; Codex's last session checked

- Branch `main`, incoming HEAD `0c9c8a4`, implementation/tooling HEAD `75b8481`. Clean at
  startup. Docs-only update in the ensuing commit; no source change. Nothing pushed.
- Reviewed `0c9c8a4` and `75b8481`: docs-only scope confirmed, saved gate evidence matches
  the report (7/7 stages, 51 units, 47 native checks), patch replay is a no-op. Fixed two
  doc gaps: the plan's long-play procedure now records startup waits, and the old tracker
  note listing BUG-128 as Fixed now says it returned to Investigating.
- BUG-131 **Verified/Closed (automated) as upstream.** The line appears in stock Electron
  45.0.0 with no VOID HORIZON code (5/8), at `0c9c8a4` (4/8) and before YT-2a at `661d5f1`
  (4/8), all on YouTube home in fresh throwaway profiles; `https://example.com/` 0/8. Cause
  unknown, harmlessness unproven, clustering by round unexplained. Next free BUG-132.
- Useful for later probes: `--user-data-dir=<path>` is honored on source runs, so the source
  app can run without the owner's profile. Piped stderr does capture Chromium ERROR lines.
- PASS before the docs edits: `npm run build`, `typecheck`, `lint`, `test:unit` 339/339.
  After them: `git diff --check`. NOT RUN: `test:youtube-regression`, full `npm test`,
  packaged gate, live canary, signed-in or packaged BUG-131 check. These probes loaded the
  public YouTube home page signed out, and no watch page. No owner profile access.
- Polite `taskkill` did not close the app in the runs that allowed it 6 s, so probes ended
  with a forced stop. Not investigated and not logged as a defect. The two restart attempts
  followed that forced stop and requested no page, so a restored tab was not tested.
- BUG-128 stays Investigating. Next task unchanged and owner-driven: alternate
  `field-ad-slots` and `full` in ordinary viewing per the plan, recording ads, refusals,
  waits and watch time. No default change, no Google sign-out (BUG-129).

## 2026-11-01 — Codex: startup spinner clears; owner reports continued ad-free playback

- Branch `main`, incoming HEAD `7993962`, implementation/tooling HEAD `75b8481`.
  Clean at startup. This clarification ships in the ensuing docs commit; no
  source changes, new bug ID, tests rerun, profile access or publication.
- Owner screenshot `Screenshot 2026-11-01 153054.png`: spinner at 0:00 and
  "Experiencing interruptions?" notice. Owner confirms this clears and content
  plays; reports the same behavior in Brave and no ads since this morning's YT
  slices. Strict is visible **in this capture**. Checkbox and launch arm are not
  visible; do not infer them or retroactively assign Strict to earlier sessions.
  No delay duration, new per-load counts or agent live reproduction. Screenshot
  and video/account identifiers are not copied into the repository.
- Classify as a transient startup wait followed by successful playback. Do not
  record a new refusal/persistent stall or assert that YouTube deliberately
  causes this delay. Earlier Off-control ads and the 10:52 refusal remain intact.
  BUG-128 stays Investigating, next BUG-132. README/tracker/parity plan updated;
  docs diff checks only. Prior automated PASS remains scoped to `75b8481`.
- Next task remains broader ordinary-use comparison of the two arms, with ads,
  refusals, waits and sustained playback recorded separately. No default change,
  speculative hook expansion or Google sign-out.

## 2026-11-01 — Codex: recover YouTube regression gate; both long-play runs clean

- Branch `main`, incoming HEAD `a1ee9cd`, latest test/tooling implementation
  **`75b8481`**. This handoff is included in the ensuing docs commit, not in that
  implementation hash. Tree was clean after `75b8481` before this handoff/tracker
  update; next agent rechecks Git. Nothing pushed, published, signed or installed.
- Incoming unfinished work was three untracked files: `scripts/test-youtube-regression.mjs`,
  `test/youtube/lifecycle.ts`, `tools/patches/youtube_regression_command.py`.
  Recovered all three; no unrelated incoming edits. Initial typecheck passed;
  initial lint caught missing `URL` import in the runner. Extended the recovered
  Python patch to fix the import and add `test:youtube-regression` to package.json;
  apply then no-op replay verified. No production source/default/dependency changes.
- Owner confirms the commands used for the 20-minute sessions were
  `npm start -- --bug128-variant=field-ad-slots` and
  `npm start -- --bug128-variant=full`. Checkbox stayed on. For **each** session the
  owner explicitly reports no ads, no refusal warning and smooth playback. Exact
  times/video differences, terminal counts and effective mode/list bytes were not
  supplied; Strict was the requested prior procedure, not freshly confirmed.
  README, tracker and parity plan record this scoped owner evidence. It does not
  explain the 10:52 refusal or establish which arm avoids it.
- New command: `npm run test:youtube-regression`. Builds and runs 51 focused units,
  rules 12/12, player 14/14, variants 6/6, and lifecycle 5/5 each for default/no arm,
  `full`, `field-ad-slots`. Lifecycle covers cold On, nine On/Off/On reloads, six
  same-document transitions with initial/parse/fetch/JSON-XHR, real server-observed
  synthetic slot/control requests, site Off, advancing started audio, isolation
  and owned contents destruction. Slot consumers model fixtures, not live YouTube.
  Runner rejects nonzero/timeouts, absent completion markers or missing/invalid
  fresh reports, and retains timestamped logs. Separate from `npm test`.
- Automated PASS: `npm run typecheck`; `npm run lint` after import fix;
  `npm run test:youtube-regression` (includes build/setup), **7/7 stages**,
  **51 focused units + 47 native checks**;
  `node --test --test-reporter=dot "out/test/unit/**/*.test.js"` exits 0
  (339 existing tests); patch replay zero changes; `git diff --check`.
  Evidence: ignored `test-results/youtube-regression/2026-11-01T23-23-29-612Z/`.
  Full `npm test`, packaged gate and live canary NOT RUN this milestone.
- Windows/Node 24.19.0/npm 11.17.0/Git 2.55.0/Python 3.15.1;
  Electron lock remains 45.0.0. Local Git identity verified as required.
  Sandbox process creation failed with Windows access denied; checks ran after
  escalation. No TLS/sandbox/runtime weakening. Tests used loopback servers and
  fresh temporary profiles (`void-horizon-yt-lifecycle-*`, retained for inspection);
  no live YouTube, owner-profile access or setting/list/account changes by the agent.
  October 31 candidate unchanged.
- BUG-128 **Investigating**, BUG-129/131 Open; BUG-021 accepted upstream,
  BUG-113/115 recurrence work and BUG-125–127 delivery checks remain as recorded.
  No new product defect/ID; next free **BUG-132**. Tooling is not a BUG-128 fix.
- Next: continue alternating `field-ad-slots`/`full` during ordinary long playback
  across different videos, keeping existing account/list/cookie policy constant.
  Record duration and ads/refusals/stalls separately without video/account IDs.
  On a refusal retain only bounded diagnostic lines, owner reload once on the same
  arm, then compare the other arm on that video. Accept a narrower production
  candidate only with repeated evidence and explicit documented limits. Do not
  sign out (BUG-129), change defaults, expand response hooks speculatively or
  count synthetic PASS as a live refusal fix. Reproduce offline coverage with
  `npm run test:youtube-regression`.

## 2026-11-01 — Claude Code: first `full` run corrected; long-play comparison running

- Branch `main`, implementation HEAD `6e9bba5`. Docs-only update in the ensuing commit;
  no source change and no tests rerun. Nothing pushed. Next free BUG-132.
- **Correction:** the owner confirms YouTube's warning never appeared in the first `full`
  run. Earlier handoff entries below saying it reproduced the refusal are wrong.
  **No YT-2a run has shown a refusal.** The last refusal evidence is the 10:52 capture.
- BUG-128 stays Investigating; that capture is not revoked. In owner reports, "blocked"
  has meant ads blocked. Ask directly whether the warning appeared before recording one.
- Owner is running the long-play comparison now and will report PowerShell log lines.
  Next agent: read [owner results](docs/PLAN-YOUTUBE-PARITY.md#owner-results), record the
  per-arm pre-roll, mid-roll and refusal counts, then decide on `adSlots`-only. Do not
  ship it or change defaults before that. Do not sign out of Google (BUG-129).

## 2026-11-01 — Claude Code: reload round has no refusal; long-play comparison next

- Branch `main`, implementation HEAD `6e9bba5`. Docs-only update in the ensuing commit;
  no source change and no tests rerun. Nothing pushed. Next free BUG-132.
- Owner round 3, 14:06–14:30, Strict: ads when off, no ads when on, no refusal reported.
  11 On loads per arm, all after an Off load, because all six runs began Off. A cold On
  start followed by reloads remains untested. The reload lead is not supported.
- Combined rounds 1–3, one video, startup only: no startup ad in 15/15 On loads for each
  of `field-ad-slots` and `full`. Mid-rolls, other videos and refusal risk are unknown.
- Correction: the BUG-131 link to the removal setting is withdrawn. The line appeared
  in 6/6 round 3 runs that began Off. Its 2 absences were the earlier control runs.
- Open owner question: confirm whether the first `full` run really showed YouTube's
  warning. "Blocked at the start" was resolved through a multiple-choice answer, and its
  counts resemble later no-refusal runs. If not, the last refusal evidence is 10:52.
- Do not ship `adSlots`-only or change defaults yet. Next: owner runs the long-play
  comparison in [owner results](docs/PLAN-YOUTUBE-PARITY.md#owner-results).
  Do not sign out of Google (BUG-129).

## 2026-11-01 — Claude Code: Strict round has no refusal; reload round next

- Branch `main`, implementation HEAD `6e9bba5`. Docs-only update in the ensuing commit;
  no source change and no tests rerun. Nothing pushed. Next free BUG-132.
- Owner round 2, 13:39–13:46, Strict visible, seven cold starts on one video: no startup
  ad with `field-ad-slots` (3/3) or `full` (3/3), Sponsored ad in the unchecked control,
  no refusal anywhere. Combined with round 1: `field-ad-slots` 4/4 and `full` 4/4 no
  startup ad, control 2/2 ad. Startup only; mid-rolls and other videos are untested.
- Lead, untested: refusals so far came from attempts with explicit reloads, and the
  round 2 procedure omitted reloads. Do not ship `adSlots`-only or change defaults yet:
  its value depends on whether it avoids the refusal `full` can trigger.
- BUG-131 evidence now 12/12 with removal on at start, 0/2 with it off. Cause unknown.
- Next: owner runs the six-start reload round in
  [owner results](docs/PLAN-YOUTUBE-PARITY.md#owner-results), recording each load.
  Do not sign out of Google (BUG-129).

## 2026-11-01 — Claude Code: round 1 has no refusal; Strict round next

- Branch `main`, implementation HEAD `6e9bba5`. Docs-only update in the ensuing commit;
  no source change and no tests rerun. Nothing pushed.
- Owner round 1, 13:23–13:33, seven starts on one video, Balanced visible. No refusal
  anywhere, including the closing `full`, so refusal isolation is **inconclusive**.
  The 10:51 refusal capture shows Strict; the mode during the earlier `full` refusal was
  not recorded. Neither mode nor elapsed time is established as the explanation.
- New hypothesis only: startup ad absent exactly when `adSlots` was removed from initial
  data (`field-ad-slots`, `surface-initial`, `full`) and present otherwise. Single
  attempts; two no-ad captures show content queued, not playing. Do not change defaults
  or shipped removal on this. Details in
  [owner results](docs/PLAN-YOUTUBE-PARITY.md#owner-results).
- New BUG-131 (Low, Open): Chromium logs a rejected `blink.mojom.WidgetHost` message at
  source startup; no reported symptom, cause unknown. Next free BUG-132. BUG-128 stays
  Investigating.
- Next: owner restores Strict and runs the seven-start order in the plan, pressing play
  when needed and watching 30 seconds. Accept only with `full` refusing in that round.
  Do not sign out of Google (BUG-129).

## 2026-11-01 — Claude Code: owner `full` run reproduces refusal; arm round next

- Branch `main`, implementation HEAD `6e9bba5`. Docs-only update in the ensuing commit;
  no source change and no tests rerun. Nothing pushed. Next free BUG-131.
- Owner ran `--bug128-variant=full` in the signed-in source profile and confirms
  YouTube refused playback on the reloads with removal on. Exact times and video were
  not recorded. Counts per On load: `initial` one each; `parse` final 14/8/14 of
  `adPlacements` and `playerAds`, `adSlots` 0; `response` 0. A fourth load started off
  and was toggled on live, with its outcome not recorded.
- `surface-response` is skipped for reload attempts: it removed nothing. In-page
  navigation is untested. No cause is established; the repeating parse is unexplained.
- Next: owner runs [the round in the plan](docs/PLAN-YOUTUBE-PARITY.md#owner-results),
  with a mid-round unchecked control and a closing `full`. Agent signed-in access: none.
  Do not sign out of Google (BUG-129).

## 2026-11-01 — Claude Code: YT-2a isolation tooling; owner comparison next

- Branch `main`, implementation HEAD `6e9bba5`, incoming HEAD `bb67550`, clean at
  startup. This entry ships in the ensuing docs commit. Nothing pushed; no owner
  profile, list, setting, install, publication or signing action. App 0.1.9, Electron
  45.0.0; startup baseline build/typecheck/lint PASS, units 331/331.
- Added source-only `--bug128-variant=<arm>` with seven fixed arms: `full`,
  `field-placements`, `field-player-ads`, `field-ad-slots`, `surface-initial`,
  `surface-parse`, `surface-response`. Key files: `youtube-policy.ts`,
  `youtube-preload.ts`, `cosmetics.ts`, `main.ts`. Patch
  `tools/patches/BUG-128_yt2a_pruning_variants.py` replays as a no-op.
- Decisions: an arm only narrows removal. The checkbox and existing gates still
  decide whether anything is removed, avoiding the October 31 forced-override
  confusion; unchecked is the Off control. All arms install the same hooks. Stdout
  shows arm, checkbox state at load and per-surface integers only.
- Production difference: one more sync IPC on approved player origins, answering
  null. The counts channel has no listener without an arm (asserted in player
  fixture). No new `webRequest` listener. Packaged ignore is unit-tested only.
- Observation, not a finding: hooks install even with the setting Off, so the
  November 1 Off attempt had them and showed an ad. Hook presence alone was not
  sufficient there. One attempt, and the refusal is intermittent.
- PASS: build, typecheck, lint; `npm run test:unit` 339/339; native via
  `node node_modules/electron/cli.js out/test/youtube/<file>.js`: `variants.js` 6/6,
  `player.js` 14/14. Before a one-line preload change that only limits the count
  baseline read to diagnostic runs (those gates rerun after it): `youtube/run.js` 12,
  `spike/run.js` 87, `private/run.js` 12 PASS lines, each exit 0. Logs ignored
  `test-results/yt2a-*`. New stage `npm run test:youtube-variants` is in `npm test`.
- NOT RUN: full `npm test`, packaged gate, live canary, owner signed-in comparison.
  Fixtures do not reproduce YouTube's refusal; nothing shows which arm avoids it.
- BUG-128 stays Investigating, cause unknown. BUG-129 Open, BUG-021 accepted,
  BUG-113/115 recurrence work, BUG-125–127 delivery checks pending. No new defect;
  next free BUG-131. The 0.1.9 candidate is unchanged and remains unpublished by this
  work; it predates this tooling. Do not sign out of Google (BUG-129).
- Next: owner runs [the procedure](docs/PLAN-YOUTUBE-PARITY.md#yt-2a-refusal-isolation)
  in the existing signed-in source profile, starting with
  `npm start -- --bug128-variant=full` and a reload to see which surfaces qualify.
  Accept: repeated shuffled attempts with controls, recording ad, refusal and playback
  separately. Then choose YT-2b/YT-3 from that evidence, or call it inconclusive.

## 2026-11-01 — Codex: owner Off/ad versus On/refusal; BUG-128 Investigating

- Branch `main`, incoming HEAD `d2669eb`, implementation/tooling HEAD `c1ec84a`.
  Clean at startup. This is a docs/evidence milestone in the ensuing commit; no
  source, dependency, profile, settings, release artifact, install, publication,
  signing or push action. No unrelated edits or screenshot copies.
- Owner supplied `Screenshot 2026-11-01 105133.png` (10:51 local) and `105219.png`
  (10:52): experimental removal Off shows a sponsored pre-roll at 0:02 / 0:15;
  On shows YouTube's ad-blocker refusal. EasyList on is owner-reported, outside the
  visible panel. Both show Strict, Shield On for youtube.com, third-party cookie
  blocking checked/active since launch, and the same watch address. No URL, title,
  account identity, payload or screenshot body retained. Signed-in normal browsing
  is the requested task context, not an agent-authenticated session.
- Owner follow-up confirms normal `npm start`, no `--bug128-pruning` argument,
  and a page reload after each checkbox change. Exact binary/version hashes and
  list bytes were not independently captured. This confirmation ships in the
  ensuing docs commit; no tests rerun for the docs-only update.
  Brave and VOID screenshots do not establish the same cross-browser video. Do
  not declare one field/hook sufficient to cause refusal or cookie policy causal.
- BUG-128 is now **Investigating** for signed-in compatibility. The independent
  default-off mitigation (`087fb28`) remains implemented; the October 31 On
  successes and candidate automated gates remain historical, not revoked or proof
  of current signed-in ad prevention. Added the recurrence to the tracker,
  README, YOUTUBE-ADS, parity plan and 0.1.9 ledger. No new ID; next BUG-131.
- Next slice changes to **YT-2a refusal isolation** before YT-2b response-text/
  endpoint expansion. Implement a developer-only fixed field/surface matrix with
  full Off/current On controls, exact scope/policy, no arbitrary scripts or raw
  payload export. Prove native response semantics/isolation/audio with fixtures,
  then repeated owner comparisons in the existing signed-in source session.
  Hold cookie/list settings constant initially. No fresh sign-in (BUG-129),
  hidden-warning workaround, automatic reload of started media or generic scriptlets.
- Verification this milestone: documentation diff/consistency checks only; no
  tests rerun because behavior is unchanged. Prior YT-1 code evidence remains
  build/typecheck/lint PASS, units 331/331, native player 14/14, signed-out canary
  5 PASS with zero observed ads/refusals and successful profile deletion. That
  signed-out result does not contradict owner signed-in refusal. BUG-129 Open,
  BUG-021 accepted, BUG-113/115 Investigating; BUG-125–127 delivery checks pending.

## 2026-11-01 — Codex: YT-1 Brave comparison tooling; signed-in gate pending (current)

- Branch `main`, current tooling implementation HEAD `c1ec84a` (initial tooling
  `fe22321`), incoming HEAD
  `25d83aa`, app 0.1.9/Electron
  45.0.0/Ghostery 2.20.1. No incoming edits. YT-1 is test/research-only; no `src/`,
  dependency, schema, default setting, production-package or release-share changes.
  Final evidence/handoff ships in the ensuing docs commit; this entry is not its
  own hash. No unrelated edits; the next agent rechecks Git at startup.
- Added `docs/PLAN-YOUTUBE-PARITY.md`: five slices, paired owner comparison,
  licensing/source/deployment distinctions, no generic downloaded scripts or
  speculative engine swap. The October 31 0.1.9 candidate remains untouched.
- `test/youtube/parity-upstream.ts`: seven HTTPS source pins with commit and byte
  SHA-256; optional fetch rejects redirects, omits credentials, bounds time/size,
  verifies before UTF-8 parsing, never executes or retains source bodies. Counts
  active/commented scriptlet names but does not resolve conditionals/aliases,
  exceptions or installed Brave components. Both Brave SABR calls are commented.
- Actual-hook synthetic probes establish unchanged response text and additional
  `get_watch`/resolve-url/playlist JSON boundaries, alongside supported player/next
  JSON pruning. Text followed by the hooked global JSON.parse may still be pruned.
  These are known scope limits, not proof of BUG-128's signed-in refusal cause.
- `test/youtube/player-paths.ts` adds fixed aggregate endpoint categories to the
  test-only canary's existing pipeline observer. No URL/query/body/account data in
  the new field; counts capped, detached snapshots, per-video reset. No response
  consumption inference and no new webRequest listener/preload/debugger/page hook.
- PASS: `npm run build`, `npm run typecheck`, `npm run lint`; new units 8/8;
  `node --test --test-reporter=dot "out/test/unit/**/*.test.js"` 331/331, exit 0
  under normal user permissions (`test-results/yt1-units.log`). Native
  `node node_modules/electron/cli.js out/test/youtube/player.js` 14/14, exit 0:
  real endpoint observation, ad-break server absence, normal/private/restore/popup,
  native response semantics, site Off and audio continuity. Log
  `test-results/yt1-native-player-cli.log`. A direct GUI invocation gave exit 0
  without output/fresh results and is NOT evidence; supported CLI run establishes PASS.
- Offline and `--verify-upstream` audits PASS, seven pinned files byte-match;
  ignored `test-results/youtube-parity-{offline,upstream}.json`. Patch
  `tools/patches/youtube_parity_observation.py` applies nine hunks then replays no-op.
  Repo-local identity set/verified; sandbox restriction required normal-user .git access.
- First live Strict run ended after four PASS plays with no final report; not a
  completed run and no crash cause assigned. No Electron process remained. The
  exact generated profile from its log was removed after absolute parent/name and
  reparse-point checks. Complete retry PASS exit 0 with `-NoRerun -SkipBuild`:
  5 PASS / 0 FAIL / 0 INCONCLUSIVE, 60.8–61.8 content seconds/play, experimental
  removal on; no ad/refusal observed. Logs `yt1-live-canary.log` (partial) /
  `yt1-live-canary-retry.log` (complete), ignored reports
  `test-results/youtube-canary/2026-11-01_183751.json` and `.isolation.json`.
  Zero signed-in cookie-name counts; owner process lists empty/unchanged and
  generated profile deleted. Lists read-only: EasyList 202611010335, other two
  202611010338. Launch label `fe22321+dirty` includes the owner-pin refinement
  committed as `c1ec84a`; production source unchanged. The automatic canary row
  ships in the final docs commit.
- New live endpoint rows contain only desktop watch/mainFrame allow (one/video).
  No other classified route was observed in events attributed to those contents;
  do not infer absent API traffic or consumption paths from this. No missing
  signed-in path identified. Native positive controls prove API counts work on
  actual attributed fixture requests.
- Owner screenshots establish Brave 1.98.63/Chromium 156.0.8078.80 and the visible
  optional-list choices. Owner reports one signed-in Brave startup with no ads;
  normal content/signed-in menu are visible. No account identity, video identifier
  or screenshot body copied into repo. Later owner says regular YouTube/normal
  blocking; the Shields popup capture is blank so its exact label is not independently
  readable. Other blockers/components and paired current-source VH comparison
  remain pending. See the plan for exact scope; screenshots remain outside repo.
- Refined renderer source pin to official `v1.98.63` core revision
  `cc92146ef17860a4511f7de658b078128dbaad53`, independently verified SHA-256;
  seven-source online audit, offline audit, rebuild/typecheck/lint and focused 8/8
  PASS after refinement. Owner-pin Python patch applies then replays no-op. The
  screenshot refinement shipped in `c1ec84a`; final handoff ships in the ensuing
  docs commit. Packaged
  delivery NOT RUN; no runtime behavior changed.
- No new product defect reproduced; BUG-128 and BUG-129 statuses unchanged.
  Next free BUG-131; BUG-021 accepted, BUG-113/115 recurrence work, BUG-125–128
  installed checks pending as before. No owner profile copied/modified by tests,
  sign-in attempts, process termination, signing, publication, installation or push.
- Next: perform owner paired comparison on the current signed-in source build
  with EasyList on and experimental removal Off/On plus explicit owner reloads;
  record ads/refusal/playback separately. YT-2 is a bounded text/additional-route
  candidate; choose observed paths before changing playback. Keep signed-out
  automation distinct from signed-in acceptance and preserve existing account state.

## 2026-10-31 — Codex: 0.1.9 candidate fully gated; owner publication next (current)

- Branch `main`, implementation HEAD `661d5f1`, previous docs HEAD `1913e4a`.
  App 0.1.9/Electron 45.0.0. This entry, final ledger/tracker/README and automatic
  canary summary row ship in the ensuing docs commit. Nothing pushed.
- Owner source checkbox comparison complete: 12:08 normal-start On/content/no
  startup ad observed; 12:11 same-window Off/reload returns pre-roll. Prior forced-on
  control also played; earlier refusal is not consistently reproduced. Source
  acceptance does not establish installed 0.1.9 acceptance or universal blocking.
- Fresh immutable label `rc-0-1-9-2026-10-31`, companion `-fixture`, bootstrap.
  Includes BUG-125/126/127/128 and BUG-130 dev-tool overrides (glob 14.0.3,
  minimatch 11.0.3). Direct/runtime pins and production dependency entries unchanged.
- PASS exit 0: clean install 190 packages, setup, dependency inventory, fixed audit
  0; typecheck/lint/build; full clipboard-skipped npm test, 323 units + 607 native
  PASS lines (includes repeated fresh-process child). Repeat=10 open-bug gate
  20/20 groups first run; packaged 91/91 (71 native). Report
  `test-results/open-bugs-1zIFkR/report.json`. E2E 6/6 uses current-source TEMP
  version labels 0.1.0/0.1.1 with throwaway key/share/profile. BUG-113/115 not seen.
- Live canary on clean `1913e4a`: Strict, experimental removal opted in, signed out,
  owner-cache rules read-only; 5 PASS/0 FAIL/0 INCONCLUSIVE, 61.0–61.7 content
  seconds per play, no ad/refusal observed during run. Report
  `test-results/youtube-canary/2026-10-31_193452.json` and `.isolation.json`:
  signed-in cookie counts 0, owner process lists empty/unchanged, profile deleted.
  Approved video list unchanged. Real clipboard NOT RUN throughout.
- Final ASAR/bootstrap inspections PASS: 82 modules/13 assets byte-match, expected
  public key/version/main, no test/canary in production; both PE metadata 0.1.9;
  bootstrap 7 entries/6 payload byte-matches. All 5 hashes match initial inspection.
  Ledger `docs/RC-0-1-9-2026-10-31.md`; ignored scripts/logs `test-results/rc-0-1-9-*`
  and `inspect-rc-0-1-9*`. Version/BUG-130/diagnostic-label patches replay no-op.
- BUG-130 Verified/Closed for automated tooling evidence, fix `661d5f1`.
  BUG-125–128 remain Fixed — awaiting owner installed verification. BUG-129 fresh
  Google sign-in Open, BUG-021 accepted upstream, BUG-113/115 recurrence work.
  Next free BUG-131. No new product defect in the gates.
- Real installed `current` still app-0.1.8 and real update share still offers
  0.1.8 (read-only observation). No agent install/restart/publish/signing, no
  owner profile edits or process termination. Initial clean-install DLL lock was
  resolved after owner closed source window; clean install completed afterward.
- Next: owner signs/publishes the concrete candidate using command in ledger;
  passphrase only in local prompt. Then independently verify Ed25519 signature,
  exact inventory/all payloads via local and UNC share against tested candidate,
  followed by owner About/update/restart/version and BUG-125–128 installed checks.
  Do not silently install or infer those checks from fixture/ASAR evidence. Real
  clipboard, physical dialogs/Explorer, real UNC/offline share, Narrator/DPI and
  manual M1–M13 remain NOT RUN. Preferences schema 7 caveat documented in ledger.

## 2026-10-31 — Codex: 0.1.9 full source PASS; repeat/package/E2E/canary next

- Branch `main`, implementation HEAD `661d5f1`, app 0.1.9/Electron 45.0.0. Full
  `VOID_HORIZON_SKIP_CLIPBOARD=1 npm test` PASS exit 0: units 323/323 and 607
  native PASS lines (includes a fresh-process child repeated by its parent stage).
  Real clipboard NOT RUN. Log ignored `test-results/rc-0-1-9-source.log`.
- Candidate production/companion/bootstrap already built and inspected with this
  code/toolchain: all 82 modules/13 assets match, bootstrap 7 entries/6 payloads
  match. Initial hashes in draft `docs/RC-0-1-9-2026-10-31.md`; final hashes pending.
  Candidate was built before this full gate, against the same compiled source;
  package gate/final inspection must re-establish freshness after the rebuild.
- BUG-130 fixing hash now recorded (`661d5f1`); audit 0, clean install 190.
  Source owner on/off acceptance complete (12:08/12:11), details in ledger.
- Next: open-bug repeat=10 with label `rc-0-1-9-2026-10-31`, update E2E, current
  live canary, final hashes/bootstrap. No publication/install. All remaining gates
  honestly PENDING in the ledger. This entry and draft evidence ship in ensuing
  docs commit. Next free BUG-131; bug statuses otherwise unchanged.

## 2026-10-31 — Codex: BUG-130 audit remediation; 0.1.9 gates running

- Branch `main`, prep HEAD `413c532`, app 0.1.9. Owner closed source browser on
  request after first `npm ci` hit locked Electron DLL; retry succeeded. No process
  terminated by agent. An initial process inventory failed to reveal the lock;
  clean installation alone established it. Dependencies now fully restored.
- New BUG-130: 15 moderate audit findings via two newly published glob/minimatch
  advisories, production audit 0. Exact overrides glob 14.0.3/minimatch 11.0.3;
  lock also changes dev-only path-scurry and adds @isaacs/nonrecursive-glob-match.
  Direct/runtime pins and production dependency entries unchanged. Next ID BUG-131.
- Verification: clean install 190 packages, setup/ls PASS, fixed full audit 0,
  typecheck/lint/build PASS, units 323/323 PASS. Patch replay no-op. Logs ignored
  `test-results/bug130-*`. Fix ships in ensuing coherent commit; record hash later.
- Fresh candidate label `rc-0-1-9-2026-10-31` production/companion/bootstrap builders
  PASS. Inspection PASS: 82 modules/13 assets byte-match, version/key correct,
  bootstrap 7 entries/6 payload byte-matches. Initial hashes in ignored inspection
  JSON. Full source/native, repeated groups/package, E2E and live canary must
  still finish; do not infer complete release from builder success.
- Owner source acceptance: 12:08 normal startup checkbox On content/no startup ad,
  12:11 same window Off/reload returns ad. Earlier forced-on also played; refusal
  intermittent/unresolved, not a proven sufficient consequence of pruning alone.
- No signing/publishing/install performed. BUG-125–128 source fixes awaiting
  package/delivery evidence, BUG-130 awaiting packaging validation. BUG-129 Open,
  BUG-021 accepted, BUG-113/115 recurrence investigations. No owner data copied.

## 2026-10-31 — Codex: source checkbox owner acceptance complete; preparing 0.1.9

- Branch `main`, incoming HEAD `3bb8f06`, clean. Owner 12:11 confirms same normal
  window, experimental removal off then reload: startup ad returns. Screenshot
  shows unchecked choice, Strict, active list names and short pre-roll. Combined
  with 12:08 on/content success this completes scoped source checkbox acceptance.
  Refusal recurrence/all-ad blocking are not established. Screenshot stays outside repo.
- Preparing version 0.1.9 for BUG-125/126/127/128 with unchanged dependency/runtime
  pins, fresh label `rc-0-1-9-2026-10-31`. Version patch uses exact anchors and must
  replay no-op. The ensuing prep commit includes this evidence and version bump.
- Source implementation `087fb28`, three download fixes `3c62542`/`1a21fb5`/`3985eff`.
  BUG-128 remains Fixed — awaiting package/installed verification; source owner
  on/off checks PASS. BUG-129 Open, BUG-021 accepted, BUG-113/115 recurrence work;
  next free BUG-130.
- Next: clean install/setup/audit/typecheck/lint/full source gate (real clipboard
  excluded), build fresh production/companion/bootstrap, inspect actual inventories
  and hashes, repeat open-bug/package gate, E2E update and current live canary.
  Native windows warned to owner; disposable profiles only. Read-only main-process
  inventory before dependency installation returned empty. No owner process closed,
  no settings/profile edits. No signing/publication/install authorization inferred.
  Record actual gate outcomes in the final candidate ledger/handoff before delivery.

## 2026-10-31 — Codex: actual checkbox-on owner playback PASS; off comparison next

- Branch `main`, incoming HEAD `37a15ed`, clean. Docs-only owner-evidence update
  in ensuing commit. No application, settings, profile or installed-file changes.
- Owner 12:08 says normal startup with experimental YouTube removal checked on,
  startup ads blocked. Screenshot `Screenshot 2026-10-31 120855.png` visibly shows
  checkbox on, Shield On for youtube.com, Strict, content and an audio indicator.
  EasyList on remains the requested configuration, outside the visible capture.
- Actual-checkbox on step is owner manual PASS for this playback attempt, without
  a reported diagnostic override. This joins the 12:02 forced-on success and 12:06
  normal-start ad observation. No universal blocking or deterministic refusal
  cause inferred. Screenshots remain outside repository.
- Next: in the same normal no-override run, owner turns experimental removal off,
  leaves EasyList on, reloads and reports content/ad/refusal. Then proceed to current
  live canary and 0.1.9 release gates. BUG-128 stays Fixed — awaiting verification
  through final comparison/delivery; BUG-129 remains Open, next free BUG-130.
- README, tracker and YOUTUBE-ADS updated; docs diff check before commit. No tests
  rerun for this docs-only observation; code baseline remains review build/lint/
  typecheck PASS and 12/12 focused units (full review units 323/323). Nothing pushed.

## 2026-10-31 — Codex: normal-start pre-roll observed; checkbox test next (current)

- Branch `main`, incoming HEAD `4d66868`, clean at startup. Docs-only owner-evidence
  update in ensuing commit; no source, settings, profile or installed-file changes.
- Owner 12:06 follow-up says normal startup, ad immediately. Screenshot
  `Screenshot 2026-10-31 120606.png` shows reported pre-roll paused 0:00 / 0:10.
  Requested setup was normal `npm start`, EasyList on, experimental removal off.
  The panel is closed, so checkboxes are not independently visible. Content
  playback after the ad is NOT established by this screenshot. Image stays outside repo.
- Combined evidence: forced-on at 12:02 played with no ads observed; normal launch
  at 12:06 offered an ad. This is consistent with default-off behavior, not proof
  of a deterministic refusal cause or complete owner acceptance. BUG-128 remains
  Fixed — awaiting verification. Next free BUG-130; other statuses unchanged.
- Next: in this normal no-override run, owner confirms EasyList remains on, enables
  experimental removal, explicitly reloads, and reports content/ad/refusal. Then
  off/reload comparison. Follow with current canary/0.1.9 gates after acceptance.
- README, tracker and YOUTUBE-ADS updated. No tests rerun for docs-only evidence;
  prior typecheck/lint/build and focused units 12/12 remain the code baseline.
  Diff check performed before commit. Nothing pushed.

## 2026-10-31 — Codex: forced-on control plays; normal-launch acceptance next (current)

- Branch `main`, incoming HEAD `1c95fb5`, clean. Docs-only update in the ensuing
  commit; no code, settings, profile or installed-file changes.
- Owner 12:02 screenshot/report: EasyList on, experimental video-ad removal off,
  playback works and no ads observed. Screenshot visibly confirms content/audio
  indicator and EasyList checked; experimental checkbox state is owner-reported.
- Owner explicitly confirmed `npm start -- --bug128-pruning=on` launched this test.
  The override wins over the checkbox, so effective pruning was on. Forced-on
  control completed: playback/no ads observed, not refusal. Earlier deterministic
  causal claims are unsupported; README/tracker/YOUTUBE-ADS now reflect that.
  No-override/off and checkbox on/off checks remain pending.
  Read-only filtered process query (normal access after sandbox CIM
  refusal) returned no running main VOID HORIZON/Electron process. No command-line
  browsing URLs or account data captured. Screenshot not copied into repository.
- Tracker and YOUTUBE-ADS preserve the successful owner play without concluding
  universal ad prevention, a causal proof or closure. BUG-128 remains Fixed —
  awaiting verification; next free BUG-130, other bug statuses unchanged.
- Next: owner closes the forced-on window, runs `npm start` without arguments,
  confirms the experimental choice off and EasyList on, then tests playback. Then
  finish the no-override setting on/off
  checks with explicit reloads. Continue current live canary and 0.1.9 release gates
  afterward. Existing review checks: typecheck/lint/build PASS, focused units 12/12;
  no tests rerun for this docs-only observation. Diff check performed before commit.

## 2026-10-31 — Codex: review corrections complete; signed-in control next (current)

- Owner authorized proceeding in review order. Branch `main`, incoming HEAD
  `a13d808`, clean at startup. App implementation remains `087fb28`, version 0.1.8.
  This entry and corrections ship in the ensuing milestone commit.
- Updated README, BUG-128 tracker entry and YOUTUBE-ADS to distinguish historical
  0.1.8 workaround/311-unit evidence from the implemented opt-in setting. Removed
  the obsolete "No fixing commit" claim; source forced-on control remains pending,
  so pruning is the leading cause rather than a completed causal isolation.
- Variant A now says "opt-in diagnostic: EasyList on, pruning forced on", not
  "production". Matrix help matches. Historical report bytes remain unchanged.
  Patch `tools/patches/BUG-128_review_variant_labels.py` applied then replayed no-op
  with explicit Python 3.15 path (WindowsApps alias unavailable in sandbox).
- Verification: typecheck/lint/build PASS, focused diagnostics/preferences units
  **12/12 PASS**, exit 0. The preceding inspection independently passed full units
  **323/323** on Claude's code. No app behavior changed in this corrections milestone.
  `git diff --check` PASS. No GUI, canary, owner-profile or release actions performed.
- Added an ordered owner acceptance checklist to docs/YOUTUBE-ADS.md. Next is an
  owner-operated source run `npm start -- --bug128-pruning=on` with EasyList on;
  report plays / ads / refusal. Then close it and run `npm start` without override
  to check the normal off choice, followed by on/off with explicit reloads.
  A forced-on run cannot validate checkbox behavior because it overrides the choice.
  No sign-out/new sign-in required. Saving preferences writes schema 7; installed
  0.1.8 then preserves the file but uses defaults until upgraded, as already disclosed.
- Do not infer owner acceptance from unit or signed-out pilot results. After the
  owner results, run current live canary and 0.1.9 release gates for BUG-125–128.
  Signing/publication and owner installation remain pending. BUG-129 Google fresh
  sign-in remains Open; BUG-021 accepted, BUG-113/115 recurrence investigations.
  Next free BUG-130. Nothing pushed.

## 2026-10-31 — Claude Code: BUG-128 fixed in source (opt-in YouTube video-ad removal) (current)

- Branch `main`, nothing pushed. Diagnostics commits `992f289`, `d797a58`, `37d566f`
  (canary refusal = FAIL, variants A–F, signed-in matrix driver, developer-only
  `--bug128-pruning=off|on` switch ignored when packaged). Fix commit: **`087fb28`**.
  This entry, tracker, README, YOUTUBE-ADS and YOUTUBE-CANARY ship in the docs commit.
- Evidence:
  - Signed-out canary, production variant: 5/5 played, 0 refused, 0 ads.
  - Signed-in owner checks: installed 0.1.8 refused; source run with pruning forced
    off and EasyList on played, and video ads returned.
  - The signed-in throwaway matrix was blocked: Google refused the fresh sign-in
    (**BUG-129**, Open).
  - **Control pending:** `npm start -- --bug128-pruning=on`, expected to refuse.
- Fix (owner decision, "own switch, default off"): Shield panel **Remove YouTube
  video ads (experimental)**.
  - Off by default; EasyList no longer gates pruning.
  - Per profile; live via mode observers, no reload, audio continues.
  - Private windows copy it at open.
  - Preferences **schema 7** (`removeYouTubeVideoAds`); older files read it as off.
  - Validated `youtube-video-ads` command and `youtubeAds` state.
  - The Layer 2 canary and the packaged check opt in explicitly.
  - Patches: `tools/patches/BUG-128_youtube_ads_setting.py` and
    `BUG-128_youtube_ads_setting_tests.py`; both replay as no-ops.
- Verification (automated):
  - typecheck/lint/build PASS; units **323/323**.
  - Native suites listed in the tracker PASS.
  - Packaged `bug128-ytads-2026-10-31` **91/91**; production EXE SHA-256
    `DF42B71973315232B8C0AF375685AA6E80BD5971252095D9090399A99B955C17`.
  - `$env:VOID_HORIZON_SKIP_CLIPBOARD='1'; npm test`: exit 0, **323/323 units +
    607 native PASS lines, 0 FAIL** (clipboard NOT RUN). Log
    `test-results/bug128-ytads-npm-test.log` (ignored). The first full run failed on
    `test:scheduled`, which hardcoded schema 6. It and save-as now use
    `PREFERENCES_SCHEMA`.
  - NOT RUN: live canary with the setting on, owner signed-in acceptance,
    installed 0.1.9.
- Correction: an earlier 318/318 unit count this session came from a stale `out/`
  (typecheck only, no build). The rebuilt run exposed 6 stale test expectations,
  which were fixed before the commit.
- Caution for the owner: a source build that *changes* a setting saves
  `preferences.json` as schema 7 (shared profile folder). Installed 0.1.8 then
  treats the file as newer: it leaves the file untouched but runs with default
  settings (Balanced, no site exceptions, default search/download folder), and
  doesn't save changes, until 0.1.9 is installed. Nothing is lost. Looking without
  changing anything writes nothing.
- Next:
  - Owner acceptance: the control, then a source run with no switch (setting off,
    EasyList on, plays), then the setting on and off.
  - Then a 0.1.9 release with BUG-125/126/127/128.
  - BUG-129 needs an owner decision.

## 2026-10-31 — Codex: YouTube/EasyList playback refusal documented

- Branch `main`; startup/implementation HEAD `fbb0fa6`, working tree clean at
  startup. This entry, README, tracker and YOUTUBE-ADS changes ship in the ensuing
  docs commit. No application code, dependency, installed file or preference edits.
- Caught up: 0.1.8 published and owner-verified; BUG-125/126/127 are source fixes
  awaiting a 0.1.9 release. The earlier partial 0.1.8 chat state is superseded.
  Read-only installed `current` targets app-0.1.8; EXE product/file metadata 0.1.8.
- Owner October 31 08:11 screenshots: EasyList off + Strict/other two lists on
  shows YouTube content; EasyList on shows YouTube's ad-blocker playback refusal.
  Owner reports no video ads when off. Sponsored sidebar card remains visible.
  Logged **BUG-128 (Medium, Investigating)**; next ID **BUG-129**. Screenshots and
  account/watch data were not copied into the repo.
- Main finding: EasyList toggle is profile-wide, private windows snapshot list
  choices when opened, and off skips list downloads. `cosmetics.ts` also disables
  authored player pruning when EasyList is absent. Thus the toggle changes network,
  CSS and player behavior together; no individual rule/hook is proven responsible.
  There is no per-site per-list control; site Shield Off is broader. Workaround
  documented with global cost, explicit-reload/audio warning and restoration steps.
- Verified: Node 24.19.0, npm 11.17.0, Git 2.55.0; local Git identity correct.
  WindowsApps `python` alias could not execute in this sandbox; no Python needed
  for the small docs edits. Package/lockfile remain 0.1.8/Electron 45.0.0.
  `npm run typecheck`, `npm run lint`, `npm run build` PASS. First sandbox unit run
  245 pass/66 fail (temporary-file rename/certificate restrictions). Identical suite
  with normal filesystem access PASS **311/311**, exit 0, using explicit read-only
  `VOID_HORIZON_FILTER_CACHE=C:\Users\Owner\AppData\Roaming\VOID HORIZON\filters`.
  Cached coverage passes EasyList 202610310225, EasyPrivacy 202610310221, Fanboy
  202610310217; exact verified hashes in ignored `test-results/youtube-coverage.json`.
  Logs `test-results/bug128-units*.log`. Offline PASS does not establish live fix.
- No native/live canary/package/release gates run; no owner-window navigation,
  closure, sign-in, profile mutation or settings changes. No repair claimed.
  EasyList upstream overview/reporting guidance checked; no upstream issue posted.
- Next concrete task: investigate BUG-128 with identical validated list bytes in
  a disposable profile, independently varying EasyList rules and player pruning,
  then network versus CSS if needed. Reproduce actual refusal before choosing a
  narrow fix; signed-out canary alone cannot close this signed-in report. Do not
  hide the warning or silently weaken protection. Follow with deterministic tests
  and affected owner playback acceptance. Open BUG-021 (accepted), BUG-113,
  BUG-115, BUG-128; BUG-125/126/127 remain awaiting release verification.

## 2026-10-28 — Claude Code: BUG-125/126/127 fixed in source for 0.1.9 (current)

- Branch `main`; implementation HEAD **`3985eff`**, nothing pushed. Logged in
  `cb9c1b5` (the three review observations, owner asked to fix them for 0.1.9).
  This entry, tracker, README and ARCHITECTURE ship in the ensuing docs commit.
- **BUG-125** `3c62542`: `DownloadHistoryStore.flush()` writes only when the
  normalized rows change; live rows persist `received: 0`.
- **BUG-127** `1a21fb5`: history keeps `\\server\share\` file paths; device
  namespaces, dot segments, streams and folder shapes still dropped.
- **BUG-126** `3985eff`: async `reveal()`. A missing file with a reachable root
  clears the path, with an explanation (persisted). An unreachable root keeps the
  path and says it is unavailable. `download-reveal` is now awaited in `BrowserShell`.
- Verification (automated): each new check RED on old code, then GREEN;
  typecheck/lint/build PASS; `$env:VOID_HORIZON_SKIP_CLIPBOARD='1'; npm test`
  **916/916** (311 units + 605 native; PASS-line count unchanged from 0.1.8 since
  native checks extend existing stages), exit 0. Log
  `test-results/bug125-127-npm-test.log` (ignored). Patch replays all no-op.
- `test/packaged/` has no expectation touched by these fixes (checked: no reveal,
  no share path, no live-byte persistence assertion).
- NOT RUN: packaged/installed 0.1.9, real Explorer, a real network-share Downloads
  folder or offline share, real clipboard, M1–M13, Narrator/DPI.
- Open: BUG-021 (accepted), BUG-113, BUG-115; BUG-125/126/127 Fixed — awaiting
  verification. Next free **BUG-128**.
- Next: when the owner asks, bump to 0.1.9 and run the release gates as for 0.1.8.
  Installed checks for the owner then: a deleted file's Show in folder explains
  itself; a long download leaves `downloads.json` untouched until it finishes.

## 2026-10-28 — Claude Code: 0.1.8 published, installed, owner-verified

- Branch `main`; implementation/candidate HEAD **`86f1083`**, docs through `de9a050`;
  this entry ships in the ensuing docs commit. No source changes since.
- Owner published `rc2-0-1-8-2026-10-28` (publishedAt 2026-10-28T23:32:57.799Z).
  Read-only verification PASS through local and UNC share: signature, version,
  78 files / 399,828,778 bytes equal the candidate. Installed `current` →
  app-0.1.8; EXE/ASAR equal the candidate. Report `test-results/rc2-0-1-8-publication.json`.
- Owner screenshots on installed 0.1.8: BUG-123 and BUG-124 **Verified/Closed**;
  BUG-122 row persists after restart (owner manual PASS). Screenshots not copied.
- Open: BUG-021 (accepted upstream), BUG-113, BUG-115. Next free **BUG-125**.
- Still NOT RUN: real OS clipboard, hands-on M1–M13, physical dialogs/Narrator/DPI,
  other-browser import of exported bookmark HTML, a deliberate owner rollback with
  0.1.8. Earlier review observations (download-history write churn, Show in folder
  for deleted files, UNC history paths) remain unlogged candidates.
- Next: owner chooses the next work; no release task remains for 0.1.8.

## 2026-10-28 — Claude Code: 0.1.8 candidate rc2-0-1-8-2026-10-28 gated

- Branch `main`; candidate HEAD **`86f1083`** (version bump `138027c`, fixes
  `25c8d6a` BUG-123, `fede709` BUG-124). This entry, the ledger, tracker/README and
  the automatic canary row ship in the ensuing docs commit. Dependencies/runtime
  unchanged (Electron 45.0.0). Owner requested the build.
- Automated PASS, exit 0: clean `npm ci` (189), setup, `npm ls`, audit 0,
  typecheck/lint/build; `$env:VOID_HORIZON_SKIP_CLIPBOARD='1'; npm test` **914/914**
  (309 + 605) on `138027c`; open-bug gate on rc2 **20/20**, package **91/91**
  (`test-results/open-bugs-UcW565`); E2E **6/6**; canary **5 PASS** on clean
  `86f1083`. Inspection: 82 modules + 13 assets byte-match, no test code, BUG-123/124
  code present, key unchanged, bootstrap 7 entries; hashes unchanged after gates.
- First label `rc-0-1-8-2026-10-28` failed its package group: the companion check in
  `test/packaged/daily-features.ts` still expected the pre-BUG-123 deep-URL
  completion (missed in the fix). Test-only `86f1083`, rebuilt as rc2; production
  EXE/ASAR identical across labels. rc-0-1-8 left on disk; never publish it.
- Agent mistake during bootstrap: Bash quoting wrote a first ZIP to a stray
  `release$L\` folder; that folder (only the ZIP) was removed and the bootstrap
  rebuilt at the intended path. Only the rc2 bootstrap hash counts.
- Read-only: installed `current` → app-0.1.7; share offers 0.1.7. Nothing signed,
  published or installed; owner profiles untouched.
- Next: owner runs
  `npm run release:publish -- --build-label=rc2-0-1-8-2026-10-28 --share="C:\VoidHorizonUpdates"`
  locally (passphrase prompt; never in chat), then About → Check now → Restart and
  the three checks in [the ledger](docs/RC-0-1-8-2026-10-28.md). After publication,
  verify the signed share against the rc2 hashes (as for 0.1.7). BUG-123/124 stay
  Fixed — awaiting verification until the owner checks; next free BUG-125.

## 2026-10-28 — Claude Code: BUG-123 and BUG-124 fixed in source

- Branch `main`; implementation HEAD **`fede709`** (BUG-124), after `25c8d6a`
  (BUG-123). This entry and the fixing hashes ship in the ensuing docs commit.
  Source version still 0.1.7; dependencies/runtime unchanged. Nothing packaged.
- Owner screenshot 15:46: installed 0.1.7 shows saved DOCX (111,303 B) and PDF
  (13,264 B) copies as Completed rows. BUG-122 owner manual PASS for the row;
  persistence after restart NOT RUN. Screenshot not copied into the repo.
- **BUG-123** `25c8d6a`: `HistoryStore.complete()` is site first. No path character
  after the host → only `origin/` candidates; an input equal to a visited site returns
  null; with a path character → most recent full URL. RED unit on old code; the first
  GREEN caught a scheme-regex backtracking flaw, fixed in the uncommitted script.
- **BUG-124** `fede709`: create/rename refusals become `LibraryState.folderNotice`
  shown in `#bookmark-folder-note`; field `maxlength` 80; field clears only when the
  folder list changed. RED native (maxlength 160) on old UI.
- Automated PASS, exit 0: typecheck, lint, build, units **309/309**, native
  `test:autocomplete` **11/11**, `test:bookmark-folders` **6/6**, `test:library`
  **9/9**, `test:accessibility` **90/90**. Logs (ignored) `test-results/bug123-*`,
  `test-results/bug124-*`. Patch scripts rerun no-op; `git diff --check` PASS.
  Full `npm test`, open-bug repeat runner, packaged, E2E and canary NOT RUN.
- Both bugs are Fixed — awaiting verification; next free **BUG-125**. Open:
  BUG-021 (accepted), BUG-113, BUG-115.
- Next: cut **0.1.8**. Clean install, full source gate, new labeled production/
  companion/bootstrap, open-bug/package/E2E/canary gates, then the owner signs and
  publishes. Owner checks: type `you` → `youtube.com` (not the last video);
  `youtube.com/w` → last watched page; a duplicate folder name explains itself.
  Also confirm a saved document row survives a restart (BUG-122).

## 2026-10-28 — Claude Code: review of Codex's 0.1.6/0.1.7 work

- Branch `main`; incoming HEAD **`15eddc7`**, clean; local identity verified.
  Toolchain: Node 24.19.0, npm 11.17.0, Git 2.55.0, Python 3.15.1. No source edits.
- Reviewed implementation diffs `76ff7c0` (reopen), `e3e3b2a` (history completion),
  `9a943e0` (folders/export), `fcbc3a9` (pause/resume + download history),
  `9c5ee48` (BUG-122) and the 0.1.6/0.1.7 release commits.
- Automated PASS, exit 0: `npm run typecheck`, `npm run lint`, `npm run build`,
  `npm run test:unit` **308/308**. Native suites, packaged, E2E and canary NOT RUN in
  this review (no windows opened). Codex's recorded 912/912 and package 91/91 not
  re-derived here.
- New **BUG-123** (Medium, Open): history completion fills the newest deep URL
  (`you` → `youtube.com/watch?v=…&t=42`, `duck` → past `?q=` search), and Enter
  accepts it. Reproduced with a temporary-directory `HistoryStore` probe. The native
  autocomplete expectation encodes this; a fix must change it. New **BUG-124** (Low,
  Open): folder create/rename refusals show only "Browser command failed."; name
  field `maxlength` 160 vs 80-character rule. Next free **BUG-125**.
- Checked without finding a defect: closed-tab capture/Stay/private exclusion and
  Ctrl+Shift+T precedence; bookmark schema-2 load/repair/backup and escaped export;
  download history redaction, single-normal-window owner adoption, interrupted
  restore and BUG-122 `startedAt`/provenance persistence.
- Observations, not logged as defects: `downloads.json` is rewritten about once per
  second while any transfer reports progress; restored completed rows whose file was
  deleted still offer Show in folder (click fails generically); history paths on UNC
  folders drop to empty after restart. Rolling back to ≤0.1.5 after a folder edit
  hides all bookmarks (documented; current rollback target 0.1.6 reads schema 2).
- Still NOT RUN overall (from Codex's ledger): owner hands-on acceptance of 0.1.7
  (BUG-122 synthetic PDF/DOCX save, four features after restart), real OS clipboard,
  M1–M13 manual checks, physical dialogs/Narrator/DPI, other-browser import of the
  exported HTML, actual owner update/rollback with 0.1.7.
- Next: fix BUG-123 (source + native expectation + units), then BUG-124; both need
  a new versioned release (0.1.8) to reach the installed copy. This entry ships in
  the ensuing docs commit.

## 2026-10-28 — Codex: 0.1.7 published and verified (current)

- Branch `main`; incoming/implementation HEAD **`befc973`**, clean at startup.
  User explicitly requested packaging and publication. App 0.1.7, Electron 45.0.0;
  dependencies/runtime unchanged. No application-source edits in this milestone.
- Fresh immutable label **`rc-0-1-7-2026-10-28`**, companion `-fixture`, bootstrap.
  Includes BUG-122 `9c5ee48`; all 82 modules + 13 curated assets byte-match source,
  no tests/canary in production; companion has seven document-save checks.
  Bootstrap seven entries/six byte-matched payloads, expected public key/version.
- PASS exit 0: `npm ci` (189 packages), `npm run setup:electron`, `npm ls --depth=0`,
  `npm audit --json` (0), typecheck/lint, `$env:VOID_HORIZON_SKIP_CLIPBOARD='1'; npm test`
  **912/912** (308 units + 604 native, includes build). Native fixtures only;
  real clipboard skipped. Production/companion/bootstrap builders PASS.
- `npm run test:open-bugs -- --build-label=rc-0-1-7-2026-10-28 --repeat=10`:
  **20/20 groups PASS first run**, ten lifecycle repetitions, package **91/91**
  (71 native). Fresh `test-results/open-bugs-PGjQcq/report.json`. BUG-113/115 did
  not recur. `npm run test:e2e-update`: **6/6 PASS**, TEMP real-package update/
  rollback with throwaway key/share and preserved fixture profile; version labels
  0.1.0/0.1.1 both use current source. No actual owner update acceptance inferred.
- Live canary **5 PASS / 0 FAIL / 0 INCONCLUSIVE**, exit 0, automated; approved
  five-video list unchanged, 61.4–61.6 content seconds/play, no ad observed in this
  run. Clean source `befc973`; owner process lists empty before/after and unchanged;
  disposable profile deleted. Report `test-results/youtube-canary/2026-10-28_201715.json`
  and isolation JSON; automatic row in YOUTUBE-CANARY.md.
- Candidate evidence committed as **`4cdfdec`**, the current HEAD before this final
  publication documentation commit. Signed publication **VERIFIED**, publishedAt
  **2026-10-28T20:27:51.476Z**. Independently verified owner-key Ed25519 signature,
  version/runtime, exact inventory and all **78 files / 399,826,658 bytes** against
  the tested production candidate via both `C:\VoidHorizonUpdates` and
  `\\DESKTOP-HOME\VoidHorizonUpdates`; manifest/signature bytes identical. Report
  ignored `test-results/rc-0-1-7-publication.json`; hashes in the release ledger.
  User authorized publication. No passphrase accessed/captured by the agent.
- Temporary launcher first hit Get-FileHash error before publication; scratch
  precheck changed to .NET hashing. A second launcher marker returned exit 1;
  signed publication subsequently completed locally. Do not infer success/failure
  from that marker or retry publication: live signed share/file checks PASS.
- Read-only baseline: owner installed `current` → `app-0.1.6`; share offers 0.1.6.
  No owner browser running before canary. Old 0.1.6 candidate hashes unchanged.
  Final read-only installed observation: `current` now targets **app-0.1.7**;
  installed EXE/ASAR match the tested/published candidate exactly. No agent install,
  restart or owner-window close. Owner profiles, accounts, documents, clipboard and
  media were not used or altered by fixtures. Do not infer hands-on acceptance
  from disk hashes, and do not restart/close a browser for this task.
- BUG-122 remains Verified/Closed for automated evidence; owner acceptance NOT RUN.
  BUG-021 accepted upstream; BUG-113/115 recurrence investigations; next **BUG-123**.
  No new product defect. Remaining installed/native/manual checks are in the ledger.
- Ledger: [RC-0-1-7-2026-10-28.md](docs/RC-0-1-7-2026-10-28.md); ignored logs
  `test-results/rc-0-1-7-*`. Version patch rerun no-op; all five artifact hashes
  unchanged after gates; bootstrap reverified; diff check PASS.
  Intended final changes are this handoff, README/tracker and release/verification
  docs only; no unrelated edits. This handoff belongs to the ensuing publication
  docs commit; recheck Git rather than infer its hash.
- Next: owner checks About 0.1.7, saves a synthetic PDF/DOCX, verifies one Completed
  row with actual saved path/bytes and history persistence after restart. Real
  clipboard/native dialogs, M1–M13 and actual owner update/rollback flow evidence
  remain NOT RUN. No automated release work remains for this publication.

## 2026-10-28 — Codex: version bumped to 0.1.7 (current)

- Branch `main`; incoming 23cc8e3, clean. User requested a version bump only.
  `package.json` and both root version fields in `package-lock.json` now 0.1.7;
  dependencies/runtime and BUG-122 implementation `9c5ee48` unchanged.
- `tools/patches/release_0_1_7_version.py`: 3 hunks; rerun no-op. Parsed manifest/
  lock agreement PASS; `npm run typecheck`, `npm run lint`, `npm run build` PASS,
  exit 0; `git diff --check` PASS. No new native tests needed for metadata only.
- This handoff is included in the ensuing version-bump commit. Intended dirty
  files before it: package/lock, patch script, README/tracker/HANDOFF; no unrelated
  edits. Owner install/share/profiles untouched. Nothing packaged or published.
- BUG-122 retains its source/preview verification scope; BUG-021/113/115 unchanged,
  next BUG-123. Full 0.1.7 source/package/E2E/canary release gates NOT RUN.
- Next release task: clean install, full source gate, new labeled 0.1.7 production/
  companion/bootstrap, native/package/E2E/canary verification and final hashes;
  owner signing/publication/install follows. Preserve published 0.1.6 artifacts.

## 2026-10-28 — Codex: BUG-122 verified, ready for next release (current)

- Branch `main`; implementation HEAD **`9c5ee48`**. Final verification/tracker/
  handoff are in the ensuing docs commit. Incoming 95cbbed was clean; no unrelated
  edits. Source app version remains 0.1.6; runtime/dependencies unchanged.
- Cached viewer saves now register Completed rows in the owning DownloadManager
  after successful file placement. Filename/path/size are taken from the saved
  file; original redacted source/initiator retained in ViewerDocument. The existing
  normal history writer/private memory list handles them. No new request, IPC,
  hook, file-content scan or automatic app opening. Built-in cached PDF Save also
  creates exactly one row. Merely previewing stays cache-only; cancelled/failed/
  late closed-tab saves add no Completed record. Original-byte PDF exports keep
  their existing one-record manager path.
- RED: local PDF save returned 0 rows, expected 1. GREEN: new shared regression
  **7/7**, viewer **26/26**, PDF popup/export **22/22**, downloads **15/15**, Save As
  **22/22**, private **12/12**, download-resume **6/6 + fresh-process child**, units
  **308/308**, typecheck/lint/build PASS. Each native fixture uses temporary files/
  profiles; native dialogs, Explorer and external apps are stubbed. Audio advances.
- Separate Windows preview label **bug122-document-history-2026-10-28** and its
  `-fixture`: **91/91 PASS**, including seven new ASAR document-history checks;
  all **82 modules + 13 assets** byte-match source, runtime/fuses/licenses pass.
  No test code in production. Native expected count now 71 (was 64), total 91.
- BUG-122 Verified/Closed for automated source/preview evidence. Owner installed
  acceptance NOT RUN. Next free **BUG-123**; BUG-021/113/115 unchanged.
- Read-only share latest.json now offers **0.1.6**. Original immutable 0.1.6 RC
  EXE/ASAR hashes remain a64a9a0d…bdcf0 / 13535b9b…50dd. No owner install/profile,
  media, documents, bank page, account, release key, share or shortcut changed.
  Do not copy personal screenshots/documents into the repo.
- NOT RUN for this bounded fix: full `npm test`, open-bug repeat runner, real OS
  clipboard, E2E update/rollback, live canary, real dialog/app acceptance or owner
  installed verification. Earlier 0.1.6 release results retain their scope. The
  current change is not a freshly gated signed release.
- Ledger: [VERIFY-BUG-122-2026-10-28.md](docs/VERIFY-BUG-122-2026-10-28.md). Logs
  ignored under `test-results/bug122-*`; all BUG-122 patch reruns no-op, diff check
  PASS. Before final docs commit only this ledger/README/tracker/handoff are dirty.
- Next concrete task: if delivering the fix to the installed browser, cut **0.1.7**
  (or another version above 0.1.6), clean install + full source/release/package/
  E2E/canary gates, new immutable label, then owner signing/publication/update.
  Never republish 0.1.6 or overwrite its RC. After delivery, owner saves a synthetic
  PDF/DOCX, verifies one Completed row/path/bytes and persistence after restart.

## 2026-10-28 — Codex: BUG-122 document save history fix, native verified

- Incoming `main` 95cbbed, clean. Owner reported cached documents saving without
  Downloads records; no personal screenshot, document, bank URL or account data
  copied into the repo. Source confirms saveViewerCopy bypassed the manager.
- RED local PDF reproduces 0 rows after a successful save. Main-only completed
  copy registration now records actual saved filename/path/bytes and the original
  redacted provenance, using existing bounded normal/private records. No request
  is repeated, no new IPC/hook, no automatic external-app action. PDF's own cached
  Save follows this path; original-byte exports already use the manager once.
- Typecheck/lint/build and 308/308 units PASS. New source regression 7/7; viewer
  26/26, PDF popup/export 22/22, downloads 15/15, Save As 22/22, private 12/12,
  download-resume 6/6 + fresh-process child PASS. All synthetic/temp fixtures;
  dialogs, Explorer and external apps stubbed. Clipboard not accessed.
- Shared regression is wired into source tests and the companion package. Native
  package expected count 64 → 71 (overall 84 → 91); separate label
  `bug122-document-history-2026-10-28` built with source version still 0.1.6.
  It is a fix preview, not a publishable replacement of the immutable 0.1.6 RC.
  Packaged verification pending; logs `test-results/bug122-*`.
- BUG-122 Fixed — awaiting verification; next BUG-123. BUG-021/113/115 unchanged.
  This entry accompanies the ensuing fix commit; fixing hash goes in next docs.
- Owner install/share/profile/media untouched. Do not publish/replace 0.1.6;
  delivery needs a newly versioned release (0.1.7 or later). Next: finish preview
  package verification, final ledger/handoff, then owner acceptance after delivery.

## 2026-10-28 — Codex: 0.1.6 fully gated, owner signing next (current)

- Branch `main`; implementation/candidate HEAD **`9cb231a`**. The final ledger/
  handoff/canary row are included in the ensuing documentation commit; no packaged
  app files change in that commit. Incoming a2afb27 was clean; no unrelated edits.
- App **0.1.6**, runtime Electron **45.0.0**, dependencies unchanged. Version bump
  plus six companion-ASAR feature checks; production features are the four prior
  commits. Candidate label **rc-0-1-6-2026-10-28**; do not rebuild over it.
- Automated PASS, all on this source/artifact set:
  - Clean `npm ci` (189 packages), setup, typecheck/lint/build, live audit 0.
  - `$env:VOID_HORIZON_SKIP_CLIPBOARD='1'; npm test`: **905/905**, exit 0,
    in one run (308 units + 597 native). Clipboard explicitly NOT RUN.
  - `npm run test:open-bugs -- --build-label=rc-0-1-6-2026-10-28 --repeat=10`:
    **20/20 groups**, first run, package **84/84**. Report
    `test-results/open-bugs-8xSfun/report.json`; no BUG-113 recurrence.
  - Separate initial `test:packaged` also **84/84**. New ASAR checks prove reopen
    shortcut/menu + Shield, history inline/clear, folder backup/move/export,
    Pause/Resume exact bytes/ZoneId/audio, inert saved records/clear and private
    exclusion. Dialog answers are stubbed; no physical acceptance inferred.
  - `npm run test:e2e-update`: **6/6**, real temporary packages/helper/key/share/
    install. Its version labels 0.1.0/0.1.1 both use this code, not owner versions.
  - Documented Windows PowerShell canary with `-SkipBuild`, approved list unchanged:
    **5 PASS / 0 FAIL / 0 INCONCLUSIVE** on clean `9cb231a`. Each played 60.7–61.6
    content seconds; no ad observed during this run. Profile deletion verified,
    owner browser absent before/after; row recorded automatically. Report
    `test-results/youtube-canary/2026-10-28_175458.json`.
- Inspection after every gate: production ASAR byte-matches all **82 app modules
  + 13 assets**; no fixture/canary code. Owner public key unchanged. Bootstrap has
  7 entries and all 6 payloads match source; provenance 0.1.6. All five production/
  companion/bootstrap hashes equal the initial hashes. Ledger:
  [RC-0-1-6-2026-10-28.md](docs/RC-0-1-6-2026-10-28.md).
- Read-only baseline: installed current → app-0.1.5; EXE/ASAR equal the recorded
  0.1.5 candidate; local share latest.json still offers 0.1.5. No installed window,
  owner profile, private key, release share or real shortcut changed. Tests used
  disposable profiles/install roots. No publication or install.
- Open BUG-021 (accepted/upstream), BUG-113 and BUG-115 (recurrence investigations).
  No new defect; next free BUG-122. Their non-recurrence does not close them.
- NOT RUN: real OS clipboard, hands-on M1–M13/physical input/Narrator/DPI/native
  export-dialog acceptance, other-browser HTML import, signed actual-device
  0.1.5 → 0.1.6 update/rollback or owner acceptance of 0.1.6.
- Next concrete action is the **owner's signing/publication command** below. It
  prompts for the private-key passphrase locally; never request it in chat. Then
  installed About → Check now → Restart, confirm version and try all four features.
  Check folders/download history after restart. Active downloads do not resume
  automatically. After using folders, old 0.1.5 preserves schema 2 but cannot show
  it; return to 0.1.6 to view it again. Do not wipe/replace the profile.

```powershell
cd "C:\Void Horizon"
npm run release:publish -- --build-label=rc-0-1-6-2026-10-28 --share="C:\VoidHorizonUpdates"
```

Logs are ignored `test-results/rc-0-1-6-*`. Release patches rerun no-op. Final
`git diff --check` PASS. Before the final docs commit the only working-tree changes
are the release/feature docs, tracker/handoff and automatically appended canary row;
recheck Git after that commit.

## 2026-10-28 — Codex: 0.1.6 candidate prepared, broad gates pending

- Incoming `main` a2afb27, clean. Source feature code remains fcbc3a9; version is
  bumped to 0.1.6 in package/lock root only. Dependency/runtime pins unchanged.
- New `test/packaged/daily-features.ts` adds six actual ASAR feature checks to the
  companion. Package builder includes it only in the fixture; expected native
  count 58 → 64, overall package 78 → 84. Patch `release_0_1_6.py` and follow-up
  fixture polish are idempotent. This entry ships in the ensuing prep commit.
- Clean `npm ci`/setup/build PASS; live audit 0, typecheck/lint PASS, units 308/308.
  Both packages and bootstrap built under rc-0-1-6-2026-10-28 (no existing output
  replaced). Initial `npm run test:packaged -- --build-label=rc-0-1-6-2026-10-28`
  **84/84 PASS**, including all four features, private exclusion and audio.
- Read-only inspection: all 82 app modules + 13 curated assets byte-match; no
  test/canary code in production; owner public key matches. Bootstrap has 7 entries,
  all 6 payloads byte-match, provenance 0.1.6. Hashes in the candidate ledger.
- NOT FINISHED: fresh full source, repeat/open-bug group, E2E and live canary.
  Logs `test-results/rc-0-1-6-*`. No publication/install/profile/account action.
  Owner browsers were not running at startup. Installed 0.1.5 left untouched.
- Open BUG-021/113/115; next BUG-122. Next: finish all release gates serially,
  record truthful results, re-hash unchanged artifacts and leave signing to owner.

## 2026-10-28 — Codex: all four features complete, final source gate

- Branch `main`. Latest implementation HEAD **`fcbc3a9`**; earlier feature commits
  `76ff7c0` reopen, `e3e3b2a` history completion and `9a943e0` folders/export.
  This handoff and the verification ledger are in the ensuing docs commit.
- Final `npm run typecheck`, `npm run lint`, `npm run build`: automated PASS.
  `$env:VOID_HORIZON_SKIP_CLIPBOARD='1'; npm test`: **905/905 PASS**, exit 0,
  in one complete run (308 units + 597 native). Log (ignored):
  `test-results/features-full-source.log`. Clipboard NOT RUN; it was not touched.
  Additional fresh-process child establishes saved download records, zero restart
  requests, explicit Reveal and metadata Clear that keeps file bytes.
- All feature patch scripts rerun as no-op; `git diff --check` PASS. Dependency
  pins/lockfile unchanged. Incoming tree was clean; no unrelated edits existed.
  The working tree before this final docs commit contains only README/tracker/
  HANDOFF/ledger changes; recheck Git after the commit.
- [Feature ledger](docs/FEATURES-2026-10-28.md) records behavior, schema transitions,
  exact focused gates, privacy boundaries and release limitations. Screenshots of
  folder controls and paused downloads inspected; they are ignored test evidence.
- Private tabs are not remembered; private history/bookmarks/download metadata do
  not enter normal stores. All tests used temporary profiles/download destinations.
  Owner install and profiles untouched; source still 0.1.5. Nothing published.
- Open: BUG-021 (owner-accepted upstream limitation), BUG-113 and BUG-115
  (recurrence investigations, no new evidence here). Next free **BUG-122**.
  No new product defect discovered. Full gate passed without those known fixture
  recurrences; this does not close them.
- NOT RUN: packaged verification of these four features, live canary, real OS
  clipboard, physical keyboard/Narrator/DPI/native export-dialog acceptance,
  other-browser import of the export, signed install/update/rollback and owner
  acceptance of a new release. Existing installed 0.1.5 evidence keeps its scope.
- Next concrete task: prepare **0.1.6** (or another version above 0.1.5). Rebuild
  both labeled packages, verify all new modules/assets and new feature behaviors in
  the package, then run native/package/E2E/canary gates. Never rebuild over the
  published 0.1.5 candidate. Owner controls signing/publication/install. Test normal
  bookmark schema-2 folders across restart and consider older-build rollback
  compatibility; old versions preserve that schema but cannot display it.

Reproduce from `C:\Void Horizon`: `npm run typecheck`, `npm run lint`, then
`$env:VOID_HORIZON_SKIP_CLIPBOARD='1'; npm test` (build included). For focused reruns
after a build: `npm run test:reopen`, `npm run test:autocomplete`, `npm run
test:bookmark-folders`, `npm run test:download-resume`. Native suites open test
windows; leave those fixture windows open. No OS clipboard authorization inferred.

## 2026-10-28 — Codex: download pause/resume and history (milestone 4)

- Implementation HEAD before this commit: `9a943e0` (bookmark folders/export).
  New DownloadItem Pause/Resume preserve owner checks, actual byte counts, Ask
  destinations and existing lifecycle cleanup. No extra request hooks.
- Production normal startup attaches DownloadHistoryStore before any windows;
  private managers reject it. Atomic coalesced `downloads.json` (schema 1) keeps
  100 records / 90 days, with sanitized labels, times/counts and local completed
  paths. No raw retry URL/auth/resume metadata persists. New processes restore
  inert rows; unfinished/unplaced transfers are Interrupted, not auto-resumed.
- UI: Pause/Resume, start time, persistence/error notice and Clear finished records
  (keeps files and live transfers; pending Save again recovery stays). Cleared
  metadata has no backup; damaged copies remain until explicit Clear. Status
  write-error transitions republish. Source remains version 0.1.5; installed copy
  and owner profiles untouched. No publication, install or live canary.
- Typecheck/lint/build PASS; history units 2/2; native download-resume 6/6 plus
  fresh-process child PASS, downloads 15/15, save-as 22/22, folder 11/11 PASS.
  Range-capable and no-range servers complete byte-exact; ZoneId=3 and audio
  timeupdate progress survive. A new test's initial currentTime assertion wrapped
  on looped audio; corrected to count timeupdate events before rerun.
- Full `$env:VOID_HORIZON_SKIP_CLIPBOARD='1'; npm test` is running, log
  `test-results/features-full-source.log`. Already 308/308 units and native through
  Strict pass. Do not treat the incomplete whole run as PASS until the next entry.
  All `tools/patches/feature_*.py` reruns are no-op; `git diff --check` PASS.
- BUG-021/113/115 unchanged; next BUG-122. This entry ships with the ensuing
  download feature commit. Next: finish full gate and final documentation commit.

## 2026-10-28 — Codex: bookmark folders/export (milestone 3)

- History completion implementation `e3e3b2a`. New named one-level bookmark folders,
  create/rename/delete, per-bookmark move selector and folder filter. Delete unfiles
  bookmarks rather than removing them. Up to 200 folders with bounded hostile text.
- Schema 1 reads without writes; first folder edit writes schema 2 and backs up the
  prior file. Future schemas stay read-only. Existing import remains flat/Unfiled.
- Owner-bound HTML export uses Windows Save As and the existing safe placement
  helpers; escaped UTF-8 Netscape links/folders, ZoneId=3, no renderer path input.
  Cancel/late answers after close write nothing. Private windows have no exporter.
- Typecheck/lint/build PASS. Relevant units 21/21; native bookmark-folders 5/5,
  library 9/9, import 15/15 PASS. Dialog answers stubbed; physical Windows dialog and
  importing the export in other browsers NOT RUN. Screenshot inspected locally.
- No product defect found; BUG-021/113/115 unchanged, next BUG-122. Installed
  owner profile untouched. This entry is included in the ensuing folder commit.
  Next: download pause/resume and local persistent history; final combined gates.

## 2026-10-28 — Codex: history completion (milestone 2)

- Reopen implementation `76ff7c0`; typecheck/lint/build and native 4/4 PASS.
- HistoryStore.complete uses most recent unexpired URL prefixes after bookmark
  matches. No lookup writes/network; private windows have no library. The existing
  stale reply/selection/edit controller is reused. Clear/remove take effect immediately.
- Typecheck/lint/build PASS; new retention/deletion unit 1/1; native
  `npm run test:autocomplete` 11/11 PASS (includes real history submission, zero
  requests/writes while typing, Clear history, audio and private isolation).
- No new defect; open BUG-021/113/115, next BUG-122. Installed app untouched.
  This entry is in the ensuing history feature commit. Next: folders/export.

## 2026-10-28 — Codex: four requested daily-use features (milestone 1)

- Incoming `main` c0a5cbc, clean. Read Claude's handoff and actual source/lockfile.
  0.1.5 installation is recorded by Claude; no new owner-profile access or install.
- Reopen: `closed-tabs.ts`, TabManager native-close callback, BrowserShell,
  validated IPC, Ctrl+Shift+T and brand-panel entry. Normal-window memory only,
  last 25 HTTP(S) addresses; private/internal/credential/separate-network excluded.
  Native Stay does not create an entry; reopen uses restore autoplay restrictions.
- Baseline typecheck/lint/build PASS; unrestricted units 300/300 PASS. Restricted
  unit run failed temporary filesystem/junction fixtures (environment); do not
  classify those sandbox failures as app defects.
- New units 2/2, native `npm run test:reopen` 4/4 PASS. Test profiles are temporary;
  real clipboard not accessed. Lint correction and final gates recorded next.
- Open BUG-021 (accepted), BUG-113 and BUG-115 (recurrence investigations).
  Next free BUG-122. Next milestones: history completion, folders/export,
  download pause/resume and persistent history, then combined source gates.
  This entry ships with the ensuing feature commit; source version stays 0.1.5.

## 2026-10-28 — Owner installed 0.1.5 (current)

- Read-only check: `current` → app-0.1.5; installed exe `28f5607f…54a4` and app.asar
  `d32ab946…193f` equal `rc-0-1-5-2026-10-28`. Helper: `updated 0.1.5 (previous 0.1.4)` at
  09:26:56 local; app-0.1.4 kept for rollback; the share offers 0.1.5. The BUG-120 user agent
  now ships in the installed copy. Owner bank re-check on the installed copy: NOT RUN (not reported).

## 2026-10-28 — Claude Code: BUG-118 and BUG-121 fixed, BUG-113 marker

- Owner said 0.1.5 was published and installed, then asked for the suggested order. A read-only
  check at 08:57 found otherwise: `\\DESKTOP-HOME\VoidHorizonUpdates\latest.json` still offers
  0.1.4 (no `releases\0.1.5`), and the installed `current` → app-0.1.4, with exe/asar equal to
  `rc-0-1-4-2026-10-28`. No VOID HORIZON was running. Reported to the owner; nothing published
  or installed by the agent.
- **BUG-113** (still Investigating): `BUG-113_lock_host_marker.py`. First-statement
  `FIXTURE_LOCK_HOST` and `tasklist` state in the timeout message; evidence path exercised once
  with a scratch sleep copy. 30 standalone helper starts (15 during a package copy): no stall.
- **BUG-121** Verified/Closed: `BUG-121_menu_key_resend.py`. The failing log has no
  context-menu event for the closing tab, so the test resends Shift+F10 once only when no event
  arrived. Dropped-key path check 15/15 with one logged resend; 6 unmodified runs 15/15.
- **BUG-118** Verified/Closed: `BUG-118_bootstrap_out_resolve.py`. `path.resolve` on `--out`;
  RED reproduced against the 0.1.5 package into the scratchpad, GREEN exit 0; install 20/20.
- Gate (Brave and VOID HORIZON not running): typecheck/lint PASS, units 300/300, full source
  **880/880** in one run, exit 0 (real clipboard NOT RUN). Every suite count matches the 0.1.5
  gate except install +1. Logs: `test-results/bug113-121-118-*`, `bug121-*`, `bug118-*`.
- No `src`, `assets` or package change: the gated 0.1.5 candidate's files are unaffected.
  NOT RUN: `test:open-bugs`, packaging and E2E (no packaged file changed). The BUG-113 marker
  only shows on a recurrence.
- Open: BUG-021 (accepted), BUG-113, BUG-115. Next free **BUG-122**.
- Next: owner publishes `rc-0-1-5-2026-10-28` (command in the 0.1.5 entry below) and updates.
  The next `test:open-bugs` first run is where a BUG-113 recurrence would show its marker.

## 2026-10-28 — Claude Code: 0.1.5 candidate rc-0-1-5-2026-10-28 gated

- Owner asked for 0.1.5. Version bump `65aa2a3` (patch `release_0_1_5_version.py`; lockfile
  consistent). App change vs 0.1.4: `0930ef7` (BUG-120 plain Chromium user agent) only.
- Gates (Brave and VOID HORIZON not running):
  - `npm ci` (189 packages, Electron 45.0.0, pins unchanged), audit 0, typecheck/lint PASS.
  - Source **879/879** in one run (clipboard NOT RUN). BUG-121 did not recur.
  - Packages + bootstrap, all exit 0. Read-only inspection PASS (payloads, versions, all 78
    compiled files, UA fix present, no test/canary code). The inspector script was scratch only;
    its checks are listed in the ledger.
  - Remaining-bug runner, first run 3/20: **BUG-113** again (`open-bugs-9dQxHA`). The unchanged
    rerun was **20/20**, packaged **78/78** (`open-bugs-owuB7X`).
  - E2E **6/6**. Canary **5 PASS** on a clean `65aa2a3`.
  - Hashes re-taken after all gates are unchanged. Ledger: [docs/RC-0-1-5-2026-10-28.md](docs/RC-0-1-5-2026-10-28.md).
- NOT RUN: real clipboard, signing/publication, installed 0.1.4 → 0.1.5, owner bank check on the
  installed copy, M1–M13.
- Open: BUG-021 (accepted), BUG-113, BUG-115, BUG-118, BUG-121. Next free **BUG-122**.
- Next: owner runs `npm run release:publish -- --build-label=rc-0-1-5-2026-10-28
  --share="C:\VoidHorizonUpdates"`, then About → Check now → Restart. After that: the BUG-113
  first-statement marker, the BUG-121 focus wait, and BUG-118 (`path.resolve` on `--out`).
  This handoff is in the ensuing docs commit.

## 2026-10-28 — Claude Code: BUG-120 owner-verified; source gate and canary (current)

- Implementation HEAD `0930ef7` (BUG-120 fix). The owner's KeyBank retry via `npm start`
  advanced: **BUG-120 Verified/Closed**.
- Gate (Brave and VOID HORIZON not running; `VOID_HORIZON_SKIP_CLIPBOARD=1`):
  - `npm test` stopped in `test:text-editing`: `Editing fixture condition timed out` at the
    closing-tab Shift+F10 `menu()`, after 6 stages passed. Logged as **BUG-121** (Low, Open,
    test reliability). Three standalone reruns: 15/15 each.
  - The 12 suites after it, run individually in `npm test` order: all exit 0 (clipboard NOT RUN).
  - Total **879/879** = 0.1.4's 875 + 1 unit (Codex's BUG-120 commit) + 2 units + 1 shell stage.
    Every other suite count matches the 0.1.4 log.
  - Logs (git-ignored): `test-results/gate-bug120-*`.
- YouTube canary (Windows PowerShell 5.1 command): **5 PASS / 0 FAIL / 0 INCONCLUSIVE**,
  automated, profile deleted. The row recorded itself, so **BUG-119 is Verified/Closed**. The
  row says `0930ef7+dirty` because of an uncommitted Bug Tracker edit; no source was dirty.
- NOT RUN: real clipboard, packaging/native/packaged gates, E2E update, signing/publication.
  The installed 0.1.4 lacks the fix.
- Open: BUG-021 (accepted), BUG-113, BUG-115, BUG-118, BUG-121. Next free **BUG-122**.
- Next: if the owner wants the fix installed, cut 0.1.5 (version bump, `npm ci`, full gate,
  packages + bootstrap, `test:open-bugs` repeat, E2E, canary), following
  docs/RC-0-1-4-2026-10-28.md. This handoff is in the ensuing docs commit.

## 2026-10-28 — Claude Code: BUG-120 standard Chromium user agent (owner-approved)

- Incoming main 41930d6, clean. Baseline typecheck/lint/build PASS, units 298/298.
- New `src/main/user-agent.ts` (pure `standardUserAgent`/`isStandardUserAgent`).
  `applyAppHardening()` sets `app.userAgentFallback` before ready, so every session, private
  profile and worker inherits it. The fixture server records the received User-Agent; a new
  shell stage checks the headers, page, worker and private session. Patch
  `tools/patches/BUG-120_standard_user_agent.py` (rerun 0). Docs: README top note and
  Troubleshooting, ARCHITECTURE website-view security, BANK-COMPATIBILITY owner check.
- Verification: typecheck/lint/build PASS; units **300/300**; shell **31/31**, RED with the line
  removed from compiled output only; spike 87, private 12, strict 12, youtube 12,
  youtube-player 12, https 15, permissions 12 (all exit 0).
- NOT RUN: full `npm test` (clipboard is owner-gated), the YouTube canary (opens a visible
  window; ask the owner to close Brave first), packaging, and the owner's KeyBank retry, which
  is the real verification. BUG-120 is Fixed — awaiting verification; if the retry still
  stalls, `git revert` the fix commit and reopen Investigating.
- Policy: no further disguise (JS environment, client hints, synthetic input) to get past a
  site's fraud or bot checks.
- Next: owner retry via `npm start` (close the installed copy first). If PASS: full gate +
  canary, then a 0.1.5 candidate. Next free BUG-121. The handoff is in the fix commit.

## 2026-10-28 — Claude Code: BUG-120 submit path traced (no code change)

- Incoming main af85202, clean. Read the site's public AO bundles as text (scratch, not
  committed). The confirm button's two POSTs swallow errors, so a failure leaves the dialog
  open, as the owner reports. Details and the UA hypothesis are in BUG-120 and docs/BANK-COMPATIBILITY.md.
- NOT RUN: an Akamai acceptance comparison (the agent's tool policy refused it as bot-check
  probing) and any click-time evidence. No source, Shield or UA change. No tests are needed
  for a docs-only change.
- Owner decision pending: whether VOID HORIZON should send a standard Chromium UA, dropping
  the `Electron/x` and app tokens, as Brave/Chrome do. If yes: set `app.userAgentFallback`
  before ready (covers every session, private and workers), add a unit/shell test for the
  string, rerun the full gate + YouTube canary, then the owner retries KeyBank.
- Open BUG-120 (High, Investigating); next free BUG-121. This handoff is in the ensuing docs commit.

## 2026-10-28 — Codex: bank compatibility investigation, BUG-120

- Incoming main 5e9be2c, clean. Source and installed current both 0.1.4. Owner reports KeyBank review confirmation stalls; Brave advances. Owner also tried Shield off and cookies allowed: still fails. Personal fields are not recorded.
- No cause fix. Public landing-page-only probe twice reports HTTP2 -337 with Shield allow; HTTP/1.1 comparison inconclusive. Does not establish the button-failure cause.
- Added test-only public probe and owner-operated mode with DevTools; parent creates and deletes a temp profile after Electron exits. No automatic form action. docs/BANK-COMPATIBILITY.md covers commands and redaction.
- Baseline typecheck/lint/build PASS; host units 298/298. Sandboxed unit failures were environmental native-process/junction restrictions. Interactive mode and signup progression remain NOT RUN. No release, install, profile or Shield changes.
- Open BUG-120 (High, Investigating); next free BUG-121. Earlier open bugs retained. Next: owner supplies redacted click-time Console error; local fake-data reproduction then targeted fix. This handoff is included in the ensuing diagnostic commit.


## 2026-10-28 — Claude Code: 0.1.4 candidate rc-0-1-4-2026-10-28 gated (current)

- Owner asked for 0.1.4. Version bump `90e2158` (patch `release_0_1_4_version.py`; lockfile
  consistent). App change vs 0.1.3: `7f1c170` (Download image / Copy image). Later commits are
  test/docs only (no packaged file changes): `7572946`, `47cf379`.
- Gates:
  - `npm ci` with 0 vulnerabilities, Electron 45.0.0, pins unchanged; typecheck/lint and audit 0.
  - Source **875/875** (clipboard NOT RUN).
  - Packages + bootstrap; inspection PASS (image menu and BUG-116 present, no canary code).
  - Native/package first run 19/20: packaged count stale (**BUG-117**, my miss in `7f1c170`;
    fixed `7572946`, Verified/Closed). Rerun on the same packages **20/20**, packaged **78/78**.
  - E2E **6/6**. Canary **5 PASS** (owner browser not running). Its row failed to record on a
    BOM (**BUG-119**, fixed `47cf379`); the row was recorded from the run's own evidence.
  - The bootstrap builder refused cleanup with a forward-slash `--out` (**BUG-118**, Open).
    Workaround: use a backslash path.
  - Ledger and hashes: [docs/RC-0-1-4-2026-10-28.md](docs/RC-0-1-4-2026-10-28.md); release
    docs via `rc_0_1_4_2026_10_28_docs.py`.
- Canary invocation note: the documented `powershell` command is Windows PowerShell 5.1.
  Earlier sessions evidently started it from PowerShell 7, which writes no BOM.
- NOT RUN: OS clipboard (incl. Copy image), signing/publication, installed 0.1.3 → 0.1.4, owner
  checks on real sites, M1–M13.
- Open: BUG-021 (accepted), BUG-113, BUG-115, BUG-118, BUG-119 (awaiting a full 5.1 canary
  run). Next free **BUG-120**. This handoff is in the ensuing docs commit.
- Next: owner runs `npm run release:publish -- --build-label=rc-0-1-4-2026-10-28
  --share="C:\VoidHorizonUpdates"`, then About → Check now → Restart, and right-clicks a
  website picture → Download image. After that: BUG-118 fix (`path.resolve` on `--out`), then the
  BUG-113 first-statement marker.

## 2026-10-28 — Claude Code: Download image / Copy image

- Owner screenshot: right-clicking a website image showed only Copy / Select all, so
  pictures could not be downloaded. Implementation **`7f1c170`** (patch
  `image_download_menu.py`, rerun 0):
  - `imageItems()` in `src/main/text-edit-policy.ts` builds the menu entries. `TextEditing`
    adds them above the edit items for `mediaType === 'image'` on website (`isWebUrl`) pages.
  - **Download image** calls `contents.downloadURL(srcURL)` on the image's tab, which goes
    through the normal `will-download` path (Shield, folder, Ask, panel).
  - **Copy image** goes through the new `TextEditingBackend.copyImage` seam (native
    `copyImageAt`). Fixtures refuse it.
- Verification: baseline before the change was build/typecheck/lint PASS and units 295/295.
  After: typecheck/lint/build PASS, units **297/297**, `test:text-editing` **15/15** (3 new
  stages: GIF/PNG/extensionless-JPEG byte-exact as `cat.gif`/`dot.png`/`photo.jpg`; Copy image
  hits the clicked element; a Shield-blocked image shows as interrupted with no server
  request), `test:downloads` 15/15, `test:shell` 30/30. There was no separate RED run: before
  the change, the menu had no image entries (owner screenshot).
- NOT RUN: full `npm test`, `test:clipboard` (real Copy image), packaged/installed check. The
  owner's installed 0.1.3 lacks the feature until a 0.1.4 release.
- Known gaps (in the README): no Referer on the image request, and no Open image in new tab or
  Copy image address.
- Open: BUG-021 (accepted), BUG-113, BUG-115. Next free **BUG-117**. This handoff is in the
  ensuing docs commit.
- Next: if the owner wants it on the device, cut 0.1.4 (version bump, full gates, canary;
  ask the owner to close Brave first). Otherwise, the BUG-113 first-statement marker.

## 2026-10-27 — Owner verified BUG-114 Return on the device

- Second attempt with the reopen: 0.1.3 → 0.1.2 (16:49:36) → reopen → About showed the rollback
  line and Return to 0.1.3 → confirmed (16:50:09) → helper `updated 0.1.3 (previous 0.1.2)` at
  16:50:17. Read-only check: `current` → app-0.1.3, exe/asar equal the candidate, app-0.1.2 kept.
  **BUG-114 Verified/Closed.**
- Records: ledger, RC-CHECKLIST U5, README (patch `owner_bug114_return_2026_10_27.py`, rerun 0),
  tracker. The owner's open tab address in the screenshot was not recorded.
- Open: BUG-021 (accepted), BUG-113, BUG-115. Next free **BUG-117**.
- Next: the BUG-113 first-statement marker (split PowerShell start from File.Open).

## 2026-10-27 — Owner installed 0.1.3; BUG-116 closed

- Owner published `rc-0-1-3-2026-10-27`; 0.1.2 → 0.1.3 at 16:44:02. Read-only checks: `current`
  → app-0.1.3, kept app-0.1.2 and app-0.1.3, exe/asar equal the candidate.
- Owner screenshots:
  - 16:44:09: update line and Use previous version (0.1.2) without a reopen. **BUG-116
    Verified/Closed.**
  - 16:44:42: rollback to 0.1.2 PASS, no Return (0.1.2 not reopened).
  - 16:44:50: Check now re-downloaded 0.1.3 (the stale 0.1.2 side effect, now observed).
  - The owner restarted into 0.1.3 at 16:44:56.
- BUG-114 Return still NOT RUN on the device. Retry: Use previous version (0.1.2) → close and
  reopen → Return to 0.1.3 → Restart.
- Records: ledger, RC-CHECKLIST U5, README (patch `owner_0_1_3_install_2026_10_27.py`, rerun 0),
  tracker.
- Open: BUG-021, BUG-113, BUG-114 (device check pending), BUG-115. Next free **BUG-117**.
- Next: the BUG-114 retry (owner), then the BUG-113 first-statement marker.

## 2026-10-27 — Claude Code: 0.1.3 candidate rc-0-1-3-2026-10-27 gated

- Owner asked for 0.1.3 with Brave closed. Version bump `e19b89a` (patch
  `release_0_1_3_version.py`; lockfile consistent). App changes vs 0.1.2: `54e8e6c` (BUG-116).
- Gates:
  - `npm ci` with 0 vulnerabilities, Electron 45.0.0, pins unchanged; typecheck/lint and audit 0.
  - Source **870/870** (clipboard NOT RUN).
  - Packages + bootstrap; inspection PASS (BUG-116/114/112 present, no canary code).
  - Remaining-bug first run FAIL at save-recovery (BUG-113, same signature); unchanged rerun
    **20/20**, packaged **75/75**.
  - E2E **6/6**; canary **5 PASS** (owner browser not running).
  - Ledger and hashes: [docs/RC-0-1-3-2026-10-27.md](docs/RC-0-1-3-2026-10-27.md); release
    docs via `rc_0_1_3_2026_10_27_docs.py`.
- NOT RUN: OS clipboard, signing/publication, installed 0.1.2 → 0.1.3, BUG-114/116 device
  checks, M1–M13.
- Next: owner runs `npm run release:publish -- --build-label=rc-0-1-3-2026-10-27
  --share="C:\VoidHorizonUpdates"`, then About → Check now → Restart. Confirm right away
  (no reopen) that About shows the "Updated to 0.1.3" line and Use previous version (0.1.2)
  (BUG-116). Optional BUG-114: switch back to 0.1.2, reopen once, Return to 0.1.3, Restart.
  Then the BUG-113 first-statement marker.

## 2026-10-27 — Claude Code: BUG-116 fixed

- The updater now re-reads the helper result and the kept folders once the waiting helper
  reports, and again before Check now, Return and Use previous version. After an update the
  kept previous version comes from the helper's result. Use previous version never quits for
  a removed version. Patch `BUG-116_reread_after_helper.py` (15 hunks; rerun 0).
- Verification: typecheck/lint PASS; units **295/295**; app-update **9/9** (new BUG-116 stage,
  RED against HEAD's updater: timed out at previous 0.1.0); full source **870/870**, exit 0,
  clipboard NOT RUN. Real-helper device behavior NOT RUN (needs 0.1.3).
- Open: BUG-021, BUG-113, BUG-114 and BUG-116 (both awaiting device verification), BUG-115.
  Next free **BUG-117**.
- Next: cut **0.1.3** (version bump, candidate gates, canary; ask the owner to close Brave
  first), owner signs and updates 0.1.2 → 0.1.3. Then About should show "Updated to 0.1.3"
  and Use previous version (0.1.2) without relaunching (BUG-116). The BUG-114 check is
  0.1.3 → previous 0.1.2 → reopen if Return is missing (0.1.2 lacks the BUG-116 fix) →
  Return to 0.1.3.

## 2026-10-27 — Owner installed 0.1.2; BUG-116 logged

- Owner published `rc-0-1-2-2026-10-27`; the installed copy updated 0.1.0 → 0.1.2 at 15:58:55.
  Read-only install checks (no profile opened):
  - `current` → `app-0.1.2`, kept folders app-0.1.0 and app-0.1.2.
  - Exe/asar SHA-256 equal the candidate.
  - Helper log: `updated 0.1.2 (previous 0.1.0)`, then `removed app-0.1.1`.
- Owner screenshot 15:59:01: About 0.1.2 · Electron 45.0.0 (owner PASS), but **Use previous
  version (0.1.1)**. Logged **BUG-116**: the updater reads kept folders and the helper result
  only in its constructor, before `markStarted()`, so it always sees the pre-update state.
  It also means a rolled-back version shows no Return until relaunch (inferred from the code).
- Records: ledger, RC-CHECKLIST U5, README (patch `owner_0_1_2_install_2026_10_27.py`,
  rerun 0 hunks), tracker (summary table refreshed: it still listed closed BUG-108).
- Open: BUG-021, BUG-113, BUG-114 (awaiting device verification), BUG-115, BUG-116. Next free
  **BUG-117**.
- Next: fix BUG-116 (re-read after the helper finishes; refuse a missing previous folder) with
  a regression, then 0.1.3. The BUG-114 device check needs a relaunch after switching back.

## 2026-10-27 — Claude Code: 0.1.2 candidate rc-0-1-2-2026-10-27 gated

- Owner asked for 0.1.2 with Brave closed. Version bump `8639f47` (patch
  `release_0_1_2_version.py`; lockfile consistent). App changes vs 0.1.1: `22e8456` (BUG-114).
- Gates:
  - `npm ci` with 0 vulnerabilities, pins exact, Electron 45.0.0; typecheck/lint and audit 0.
  - Source **868/868** (clipboard NOT RUN).
  - Packages + bootstrap; inspection PASS (updater/shell byte-match, BUG-114/112 present,
    no canary code).
  - Remaining-bug first run FAIL at save-recovery (BUG-113, now with evidence: PID created
    at 0 ms, silent for 10 s); unchanged rerun **20/20**, packaged **75/75**.
  - E2E **6/6**; canary **5 PASS** (owner browser running, untouched).
  - Ledger and hashes: [docs/RC-0-1-2-2026-10-27.md](docs/RC-0-1-2-2026-10-27.md).
- Correction caught while writing the ledger: Return is UI in the version switched back
  *to*. On the owner's PC an update 0.1.0 → 0.1.2 keeps only app-0.1.0 and app-0.1.2 (the
  helper prunes 0.1.1), so Use previous version would go to 0.1.0, which lacks Return. The
  owner must **not** test rollback on 0.1.2. BUG-114 device verification waits for 0.1.3.
  The docs say so (patch `rc_0_1_2_2026_10_27_docs.py`).
- NOT RUN: OS clipboard on the candidate, signing/publication, installed 0.1.0 → 0.1.2
  update, M1–M13. Owner's installed copy is currently 0.1.0 (rolled back).
- Open: BUG-021 (accepted), BUG-113, BUG-114 (awaiting device verification), BUG-115. Next
  free **BUG-116**. This handoff is in the ensuing docs commit.
- Next: owner runs `npm run release:publish -- --build-label=rc-0-1-2-2026-10-27
  --share="C:\VoidHorizonUpdates"`, then About → Check now → Restart → confirm 0.1.2 ·
  Electron 45.0.0. After the release: the BUG-113 first-statement marker.

## 2026-10-27 — Claude Code: BUG-114 Return after rollback; BUG-115 logged

- The owner tested **Use previous version** on the installed copy: it worked (0.1.0 /
  Electron 44.9.3, tabs and playback fine). They could not go back: the updater skips a
  rolled-back version by design. My earlier instruction ("Check now to return") was wrong.
  Logged **BUG-114**.
- Workaround given (not yet run by the owner; `current` still → app-0.1.0): close the
  browser, then rerun `scripts\start-install.ps1` with the rc2 bootstrap and digest
  `4055418b…f7c8`. It verifies the kept app-0.1.1 against the signed release and only
  re-points `current`.
- Owner said "Y" (taken as: implement the fix, since the install state showed the installer
  was not run). Implementation **`22e8456`**: About **Return to <version>** after an
  owner-chosen rollback, confirmed, then the normal verified download path (kept folder
  re-hashed) and Restart. Automatic checks still skip; `reverted` is never re-offered.
  New IPC command `app-update-return`. Patch `BUG-114_return_after_rollback.py`.
- Verification: units 294/294, app-update **8/8** (new stage with the real worker), full
  source **868/868** (clipboard NOT RUN). E2E not extended. BUG-114 is Fixed — awaiting
  verification: it needs a release above 0.1.1.
- First full attempt stopped at media "video ready media-a" (also 1 of 3 repeats). Clean-HEAD
  worktree control 0/8 vs 2/9 with the change, which is not meaningful. The owner reports
  Brave was open. Logged **BUG-115** (Investigating, test reliability) with stage/focus
  diagnostics (`BUG-115_media_ready_evidence.py`, in the ensuing commit). Scratch worktree
  `media-control-wt` in the session scratchpad was used for the control (git worktree
  registered; remove with `git worktree remove` if it lingers).
- Open: BUG-021 (accepted), BUG-113, BUG-114 (awaiting delivery), BUG-115. Next free
  **BUG-116**.
- Next: if the owner wants Return on the device, cut **0.1.2** (version bump, full gates,
  canary, owner signs). Until then, the installer rerun is the way back to 0.1.1.

## 2026-10-27 — Owner installed 0.1.1; BUG-108 closed

- The owner published `rc2-0-1-1-2026-10-27` and the installed copy updated itself. Read-only
  install checks (no profile opened):
  - `current` → `app-0.1.1`.
  - Installed exe/asar SHA-256 equal the candidate (`15f61b29…a981`, `17472d90…1de0`).
  - `update-result.json`: `updated 0.1.1 (previous 0.1.0)` at 12:46:22 local; the new
    version reported its start; `install.json` keeps the home share with checks on.
- Owner screenshots:
  - 12:46:43: bookmark completion in the installed window (`c` → `claude.com`).
  - 12:47:44: About shows 0.1.1 · Electron 45.0.0, the update time and 0.1.0 kept.
  - **BUG-108 Verified/Closed** (owner manual PASS).
- Docs: tracker, RC-CHECKLIST U5 row and the candidate ledger. Patch
  `tools/patches/owner_0_1_1_install_2026_10_27.py` (rerun 0 hunks). No code changed.
- Still NOT RUN: device rollback (About → Use previous version (0.1.0), then back to 0.1.1),
  saved-tab/playback confirmation after the update, second-device update, M1–M13 owner
  matrix, OS clipboard on the installed copy.
- Open: BUG-021 (accepted), BUG-113 (test fixture). Next free **BUG-114**. This handoff is
  in the ensuing docs commit.

## 2026-10-27 — Claude Code: 0.1.1 candidate rc2-0-1-1-2026-10-27 gated

- Owner asked to rebuild the 0.1.1 candidate after BUG-112 and run the gates. Implementation
  HEAD **`1cb2834`** (app code = `16b22f1`; later commits are tests/docs only). Ledger,
  hashes and exact commands: [docs/RC-0-1-1-2026-10-27.md](docs/RC-0-1-1-2026-10-27.md).
- Results:
  - `npm ci` with 0 vulnerabilities, pins exact, Electron 45.0.0; typecheck/lint and live
    audit 0 PASS.
  - Source **867/867** on the clean install (real clipboard NOT RUN).
  - First label `rc-0-1-1-2026-10-27`: remaining-bug gate FAIL at save-recovery (file-lock
    fixture never ready = **BUG-113**, second occurrence, Investigating). Controls 40/40
    ready in about 200 ms. Diagnostics added; deadline unchanged. Do not ship that label.
  - While reviewing the runner I found my BUG-112 change had made the blank-popup gate
    expect 29 shell checks; corrected to 30 (`1cb2834`).
  - `rc2-0-1-1-2026-10-27`: exe/asar byte-identical to the first build; bootstrap
    inspection PASS (owner key `a317a262…2038`); remaining-bug **20/20 groups** with
    packaged **75/75**; E2E **6/6**; YouTube canary **5 PASS** (automated, owner browser
    not running).
- Patch scripts: `BUG-112_open_bug_shell_marker.py`, `BUG-113_lock_readiness_diagnostics.py`,
  `rc_0_1_1_2026_10_27_docs.py` (all rerun with 0 hunks). Generated packages/logs are
  git-ignored.
- NOT RUN: OS clipboard on the candidate, signing/publication, actual-device 0.1.0 → 0.1.1
  update/restart/rollback, M1–M13 owner matrix. No owner files, install, share, key or
  shortcut touched.
- Open: BUG-021 (accepted), BUG-108, BUG-113. Next free **BUG-114**. This handoff is in
  the ensuing docs commit.
- Next: the owner reviews the ledger and runs
  `npm run release:publish -- --build-label=rc2-0-1-1-2026-10-27 --share="C:\VoidHorizonUpdates"`
  in their own terminal. Then Check now → restart → saved tabs/completion/playback →
  Use previous version once, and record the results to close BUG-108.

## 2026-10-27 — Claude Code: BUG-112 fixed

- Incoming `main` / `3952a95`, clean. Implementation commit **`16b22f1`**: `BrowserShell.open()`
  treats its own window being closed or closing during startup as a normal close (exit 0),
  not `main.ts`'s startup-failure `app.exit(1)`. `initializing` still guards saved tabs.
  The launcher suite waits for real startup (the fresh profile's `session.json`), requires
  exit 0, and adds an end-to-end early-close case. The shell suite adds a deterministic
  regression. Patch `tools/patches/BUG-112_close_during_startup.py` (rerun 0 hunks).
- Evidence: RED repro 5/5 exit 1; RED shell/launcher with the product change set aside;
  GREEN shell 30/30, launcher 7/7 ×3, repro 5/5 exit 0; full source **867/867**, exit 0,
  real clipboard NOT RUN (`test-results/bug112-*.log`). Package/E2E NOT RUN; `src/` changed,
  so the next release candidate must be rebuilt and package-gated.
- BUG-112 Verified/Closed. Open: BUG-021 (accepted), BUG-108. Next free **BUG-113**. This
  handoff is in the ensuing docs commit.
- Next: the 0.1.1 release candidate needs rebuilding with `16b22f1` (the earlier
  `electron45-final-2026-10-26` package predates it). Then run the package/E2E gates and
  the YouTube canary on it, and the owner signs/publishes.

## 2026-10-27 — Owner-run full source gate after the YouTube checks

- Owner ran `npm test` at `4144f7a` with their installed VOID HORIZON open and pasted the
  output: **877/877 PASS** (294 units, 87 spike, 496 other native). The real clipboard
  suite ran (12/12, backup restored). Layer 1 YouTube coverage passed on the downloaded
  lists 202610271750. Counted from the pasted per-suite summaries; no log file is saved.
- New **BUG-112** (Open, low): the launcher suite printed `startup failed … loading
  void://browser/index.html` (`main.ts` → `app.exit(1)`), yet "normal window close" passed.
  The test closes as soon as a window exists and never checks the exit code. Cause is
  inferred, not reproduced. Fix proposed in the tracker, not implemented. Next free
  **BUG-113**.
- Later: the Layer 2 canary ran at `ddbbd0a` (clean) **with the owner's browser open**:
  **5 PASS / 0 FAIL / 0 INCONCLUSIVE**. Owner PID 6496 had the same start time before and
  after; the profile was deleted; zero sign-in cookies. The owner watched and confirmed
  all five (no ads, all played). The row is relabeled **owner-confirmed** in
  `docs/YOUTUBE-CANARY.md`. Report `test-results/youtube-canary/2026-10-27_184651.json`.
  The YouTube checks feature is complete for desktop. Android stays not applicable here.
- Next: fix BUG-112 (the launcher test waits for UI ready and asserts exit 0; consider
  treating "closed during startup" as a normal quit). Then continue the 0.1.1 release
  order, running the canary on that candidate.
- "FIXTURE WINDOW CLOSED during after BUG-070" in Save As is normal teardown; it appears
  in every recent full-run log.

## 2026-10-27 — Claude Code: YouTube ad regression checks

- Incoming `main` / `ae924e8`, clean; local identity verified (`jass3n1337` /
  `53981802+trilogydg503@users.noreply.github.com`). Node 24.19.0 / npm 11.17.0 / Python 3.15.1. Baseline:
  typecheck/lint/build PASS, units 282/282. No product (`src/`) code changed.
- Commits: `9acff15` Layer 1 (offline coverage check), `e40c6f7` Layer 2 (live canary),
  `00fbc2c` first run record, routines and the release-absence regression. This handoff
  is in the ensuing docs commit; its own hash is omitted.
- **Layer 1** `test/unit/youtube-coverage.test.ts` (in `npm run test:unit`). Cases are in
  `test/youtube-coverage/cases.ts`, each citing the bundled list and exact rule line.
  They run through `HorizonShield.decide`/`cosmeticsFor` against the bundled lists and
  the installed browser's downloaded lists (`%APPDATA%\VOID HORIZON\filters`, read only
  via `FilterCache.load`; override `VOID_HORIZON_FILTER_CACHE`; skipped = NOT RUN when
  absent). Pruning is VOID HORIZON's authored `youtube-preload.ts`, not a list scriptlet:
  there are no YouTube `+js` rules and the engine produces 0 scriptlets. It is proven on
  the sanitized `test/fixtures/youtube-player-response.json`. RED control: a synthetic
  cache without `||youtube.com/pagead/` and `youtube.com##yt-overlay-product-sticker`
  failed and named both cases in both modes.
- **Layer 2** `tools\canary\Invoke-YouTubeCanary.ps1` → `test/youtube/canary.ts` (Electron,
  test-only, never packaged; regression checks `src/` and the packager). It runs in a TEMP
  `void-horizon-youtube-canary-*` profile only (other paths refused, exit 2) and deletes it
  afterwards. It requests no single-instance lock, mutes audio (`--mute-audio` + muted
  tab), stays signed out and reads Shield's log via `pipeline.addObserver`. It plays each
  video once for about 60 s. On FAIL it updates lists into the throwaway profile and
  reruns once. Unit-tested verdict logic: `test/youtube/canary-verdict.ts`.
- **First run, automated:** owner approved 5 videos (`approved-by-owner: 2026-10-27`).
  Result **5 PASS / 0 FAIL / 0 INCONCLUSIVE**, about 61 s played each, 0 ad-endpoint
  requests allowed (doubleclick/ptracking/pagead blocked). Report
  `test-results/youtube-canary/2026-10-27_182421.json`, row in `docs/YOUTUBE-CANARY.md`.
- **NOT RUN:** isolation with the owner's VOID HORIZON open (it was closed before the run;
  the process-snapshot query was validated on a live process); owner-confirmed watching;
  full `npm test`, package and E2E (test/docs-only change). Android/GeckoView parts are
  not applicable to this repository.
- Verification: typecheck/lint/build PASS; `npm run test:unit` **294/294**; refusal paths:
  unapproved list → NOT RUN exit 3, non-TEMP profile → exit 2 with no report. Both patch
  scripts rerun with 0 hunks. No new defect; next free **BUG-112**. Open: BUG-021
  (accepted), BUG-108.
- Next: rerun the canary once **with the owner's VOID HORIZON open** and the owner watching,
  and record it as owner-confirmed. Then continue the release order above (sign/publish
  0.1.1, installed update/rollback, M1–M13), running the canary on that candidate.

## 2026-10-26 — Codex: Electron 45.0.0 / app 0.1.1 automated candidate PASS (current)

- Incoming `main` / `1e2cab0`, clean; repository-local identity configured and
  effective `.git/config` values verified. Owner authorized stable **45.0.0**,
  superseding the earlier first-point-release wait. Official release October 20,
  announcement October 21; live npm version/integrity verified. Node 24.19.0 /
  npm 11.17.0; Windows 11. No other dependency resolutions changed.
- Implementation **`8be5c71`**: app **0.1.1** / Electron **45.0.0**, plus
  **BUG-110** product fix. Two RED HTTPS runs showed `loadURL` resolving before
  certificate failure, leaving trusted status at Development preview. TabManager
  now observes main-frame `did-fail-load`, excluding aborts/subframes/forgotten
  tabs; TLS stays refused. Native HTTPS 15/15 includes actual failed-child
  negative control and zero server-observed wrong-certificate/hostname requests.
- Test commit/pre-handoff HEAD **`e068476`**: **BUG-111**, private Share assertion
  ran before asynchronous renderer publication. Existing bounded wait now checks
  the same visible notice; no production UI/deadline change. Three focused runs
  7/7 each PASS, then final full source PASS. Both bugs Verified/Closed. All three
  Python patch scripts rerun with zero hunks. Fixing hashes recorded in tracker
  in the ensuing docs commit, which includes this handoff; its own hash omitted.
- Runtime review: preloads use no removed shims; display capture stays denied;
  ASAR I/O and popup isolation reviewed. Internal beforeunload emitter retained,
  interactive veto moved from JS to C++; native cycles verify compatibility.
  No sandbox/TLS/IPC/permission weakening, profile migration or media restart.
- **Final automated PASS:** clean `npm ci`/Electron setup; typecheck/lint/build;
  `$env:VOID_HORIZON_SKIP_CLIPBOARD='1'` then `npm test` **853/853**, exit 0
  (282 units + 87 spike + 484 other checks; HTTPS 15, Share 7, installer 19,
  autocomplete 9, media 13, accessibility 90). Live audit zero advisories;
  installed direct pins and actual runtime 45.0.0 match; diff/check PASS.
- `npm run test:open-bugs -- --build-label=electron45-final-2026-10-26 --repeat=10`
  **20/20 groups PASS**, exit 0, zero NOT RUN; includes real native Save As/
  overwrite, locked-file recovery, ten lifecycle runs/240 immediate Stay/Leave
  cycles and package **75/75**. Report `test-results/open-bugs-cCMsW1/report.json`.
  All **77 app modules + 13 curated assets** byte-match current source/build.
- `npm run test:e2e-update` **6/6 PASS**, exit 0: two actual production packages,
  TEMP share/install/profile, throwaway key, utility-process verified download,
  restart and rollback. Both fixture versions use 45.0.0/current source; this does
  not prove actual-device 44.9.3 → 45.0.0 migration or real profile preservation.
- **Retained failures:** initial full runs found BUG-110 then BUG-111, fixed above.
  First native run `open-bugs-D9JT6P` stopped 3 PASS/1 FAIL/16 NOT RUN when the
  PowerShell file-lock fixture never reported ready within its unchanged 10 s.
  Three unchanged controls ready in 223/219/224 ms; unchanged Save As 22/22 and
  complete native/package repeat PASS. Cause unproven, no product defect assigned,
  no timeout/negative assertion relaxed. Some optional screenshots unavailable;
  no fresh owner visual acceptance inferred. Sandbox process-start refusals were
  tool/environment failures; reported gates used approved execution.
- **Final local candidate:** `release\electron45-final-2026-10-26\VOID HORIZON-win32-x64`,
  app bytes from `8be5c71`; `e068476` changes only tests/docs. Companion has the
  `-fixture` label. Bootstrap alongside production verifies exact inventory,
  all six source-byte hashes, version, reviewed Node pin and existing public key.
  Hashes/commands/full evidence: `docs/ELECTRON45-2026-10-26.md`.
  Earlier `electron45-2026-10-26` outputs predate BUG-110 and **must not ship**.
- Open **BUG-021** remains upstream Blocked/owner-accepted: 45.0.0 observation
  probe still shows hidden/UI/child promises pending after >=1.3 s, denial intact,
  13/13 media PASS. **BUG-108** stays Open until signed installed delivery;
  packaged completion already passes. BUG-065 remains Closed; next free **BUG-112**.
- Only disposable data used. No owner profile/files/sign-in, existing installation,
  home share, private key, shortcut, clipboard or Windows settings changed. No
  signing/publication/owner install. Generated packages/logs ignored, not committed.
- **Next:** owner signs/publishes exact 0.1.1 final label (command in ledger; enters
  their own passphrase), then verifies actual-device update → explicit restart →
  rollback with saved state and installed completion. Refresh USB kit after
  publication. Complete exact-candidate M1–M13 plus clipboard/external editor,
  many-tab/scroll and bookmark/media checks, then personal stable sign-off.
  All remain NOT RUN on this candidate; earlier owner passes retain their scope.
- No incoming owner edits. Before final handoff commit, only intended docs dirty;
  expected post-commit tree clean, verified after committing. Next agent rechecks Git.

## 2026-10-26 — Claude Code: BUG-065 closed by owner acceptance (current)

- Incoming `main` / **`6975fb8`**, clean; local identity verified. No product code
  change. The plan change, patch script, docs and this handoff ship in one commit;
  its own hash is omitted. Recheck Git.
- Owner asked to "either find a resolution or just accept it." Re-read the original
  UTF-16 log. In cycle 14 the trace shows prompt (leftover Leave), will-prevent-unload,
  native completion true and destroyed, with no harness `close called`. Only
  `TabManager.closeTab` produces that signature. Its callers are the tab ×/middle
  click, Ctrl+W and window close (`closeAll`). Nothing closes a tab on a timer.
  Most probable cause: outside input on the visible test window. Not proven.
  **Verified/Closed by owner acceptance.** Follow-up: the owner confirms unexpected
  test-window closes were theirs and now leaves the PC alone while tests run.
- `test/open-bugs/plan.ts` marks BUG-065 CLOSED (patch
  `tools/patches/BUG-065_owner_disposition.py`, rerun is a no-op). The ten-run lifecycle
  gate, close-source tracing and attribution controls are kept. A traced recurrence
  gets a **new** bug ID with its recorded caller.
- Verification: `npm run typecheck`, `npm run lint` PASS; `npm run test:unit`
  **282/282 PASS**. Native/full source NOT RUN (no window-opening tests for a
  plan/docs-only change). New defects none; next free **BUG-110**.
- Open: BUG-021 Blocked (owner-accepted), BUG-108 Open. Release order step 4 is done.
  Next: wait for Electron 45's first point release, then migrate and run the gates.
  Then ship a higher signed version and close BUG-108 in the installed copy.

## 2026-10-26 — Owner second-PC share and installed update-check PASS

- Incoming `main` / **`6f23064`**, clean; repository-local identity verified. Latest
  fixture implementation remains `1878380`; no implementation change. This acceptance
  record and synchronized release docs are in the ensuing docs commit; recheck Git.
- Owner photos show the initial share-read `UNKNOWN` failure, then a Run entry missing
  the UNC prefix, then Windows network credentials with the corrected UNC, Explorer
  share contents, and finally installed About → Check now success. The final photo
  (`PXL_20261026_231044724.jpg`) displays **0.1.0 / Electron 44.9.3**, correct home
  share, checks On, **up to date (share offers 0.1.0)**, checked **4:10:35 PM** with
  next check 10:10:35 PM. **Owner manual PASS:** second-PC share/current-version check.
  Photos viewed as supplied, not copied; no credentials requested or retained.
- Read-only host checks: share exists, Everyone Read, server service/listener active,
  local UNC manifest read PASS. Public Wi-Fi and disabled standard SMB-In rule were
  observed, but complete firewall port-filter inspection needed administrator access.
  No network/security/account changes made; successful second-PC authentication/check
  does not establish those earlier host observations as the cause. Host account name/
  type read only to guide the owner; password entered by the owner in Windows.
- Updated README, tracker (BUG-105 follow-up; remains Closed), U5/runbook, bootstrap,
  RELEASE, RC checklist and current evidence. No new defect, next free **BUG-110**. BUG-021
  remains technically Blocked/accepted personally; BUG-065 Investigating; BUG-108 Open.
- Fresh `npm view electron@45 version --json` still returns only `"45.0.0"`. Keep the
  agreed point-release wait. Earlier source **852/852** retains its scope; no repeated
  runtime tests for this docs-only acceptance record. Documentation diff/check PASS.
  New package, E2E, higher-version update/restart/rollback, saved-credential persistence,
  unattended scheduled check and final-candidate manual matrix NOT RUN.
- Next: after the first Electron 45 point release, review/migrate and run fresh clean
  install/source/package/E2E gates; resolve or explicitly disposition BUG-065; gate a
  higher signed version, verify installed completion and real update/restart/rollback,
  then exact-candidate manual acceptance/stable sign-off. No further second-PC check
  is needed for the current-version connectivity slice. Owner files/profiles/install,
  share contents, key and shortcuts unchanged by the agent. Pre-handoff HEAD `6f23064`;
  only intended docs dirty before the ensuing commit, no incoming edits.

## 2026-10-26 — Codex: open-bug recheck and release-gate reconciliation (current)

- Incoming `main` / **`7c88f49`**, clean; no owner edits. Local identity set and
  effective `.git/config` origin verified as `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`.
  Pre-handoff HEAD remains **`7c88f49`**; latest fixture implementation is `1878380`.
  No implementation changes this session. This handoff and verification record ship
  in the ensuing docs commit; its own hash is deliberately omitted. Recheck Git.
- **BUG-065 Investigating:** original failure and production close/native-completion
  handling reviewed. Full-source beforeunload 5/5 and **ten extra native runs, 5/5
  groups each**, PASS (240 immediate Stay/Leave cycles plus retained form/audio,
  concurrent/window-close and disposal checks). All per-run logs retained. Three
  deliberate-close attribution controls PASS; those expected child failures prove
  tracing, not a historical recurrence. No unexpected destruction or causal fix.
- **BUG-021 Blocked, personal-use limitation already accepted:** fresh observation-only
  probe still reports hidden/trusted-UI/child promises pending after >=1.3 s; fullscreen
  denial intact, media 13/13 PASS. Upstream #37719 remains closed as not planned. Keep
  the owner disposition and recheck on the runtime upgrade; do not weaken permissions.
- **BUG-108 Open:** read-only installed EXE/ASAR check confirms 0.1.0 without the
  completion preload channel; the autocomplete preview contains it. Install metadata
  still enables checks on the UNC home share. No profile was read/opened. Live
  `npm view electron@45 version --json` still returns only `"45.0.0"`; official release
  notes checked. Preserve the first-point-release wait; no 0.1.1 preparation on 44.9.3.
- **Automated verification:** `npm run typecheck`, `npm run lint` PASS;
  `$env:VOID_HORIZON_SKIP_CLIPBOARD='1'` then `npm test` **exit 0, 852/852 PASS**
  (282 units + 87 spike + 483 other checks, including installer 19/19, autocomplete
  9/9, media 13/13 and accessibility 90/90). Build runs inside `npm test`.
  `npm audit --json` zero advisories; `npm ls --depth=0` matches pins; `git diff --check`
  PASS. Extra controls, ten repeats and the observation probe are separate totals.
  Node 24.19.0 / npm 11.17.0 / Python 3.15.1; Electron/package/lockfile unchanged.
- **Evidence:** [VERIFY-OPEN-BUGS-2026-10-26.md](docs/VERIFY-OPEN-BUGS-2026-10-26.md),
  `test-results/catchup-2026-10-26-{full-source,probes,controls,fullscreen,installed}.log`,
  all ten `catchup-2026-10-26-beforeunload-{01..10}.log`. Scratch probe helpers are
  ignored local evidence, not fresh-checkout commands. Initial archive-inspection
  path/module mistakes were corrected; no app defect arose. Initial sandbox startup
  failed before any command; successful execution used approved escalation.
- **Docs corrected:** RC checklist and U5 steps no longer call second-device installation
  pending; its owner PASS already existed. RELEASE now carries the owner's scoped
  preview-completion PASS instead of NOT RUN. README/tracker/release docs link current
  evidence and the ordered gate. Historical package/manual results retain their scope.
- **NOT RUN:** clean dependency reinstall, new package, real-package update E2E, OS
  clipboard, owner manual matrix or second-PC interaction. Only disposable test profiles;
  no owner files/profile data, installed app, share, keys, shortcuts, or Windows settings
  changed. No publishing/signing/install action. New defects none; next free **BUG-110**.
- **Next concrete task:** on the second PC, About VOID HORIZON → **Check now**; record
  share reachability/result (its USB-kit installation/browsing already has owner PASS).
  After the agreed first Electron 45 point release: review/migrate, clean install and
  source/package/E2E gates; resolve or explicitly disposition BUG-065; build/gate a higher
  signed version containing completion; owner verifies installed update/restart/rollback
  and completion to close BUG-108; finish exact-candidate M1–M13 plus added editing/tab/
  media checks, then personal stable sign-off. No owner decision inferred.
- Before the final docs commit, only the intended seven documentation files are dirty;
  no incoming owner edits. Expected post-commit tree clean; verify rather than assume.

## 2026-10-25 — Codex: open-bug evidence and close-source attribution (current)

- Incoming `main` / `104e7f2`, clean; no owner edits. Local identity set/verified
  as `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`. Implementation HEAD **`1878380`**
  (fixture diagnostics and initial disposition docs). Final verification/handoff
  updates ship in the ensuing docs commit; recheck Git at next startup.
- **BUG-065 Investigating:** original cycle 14 shows Leave/native completion/destruction
  during media arming, before the cycle requested a close. No caller was captured.
  `test/beforeunload/run.ts` now traces close-command/manager/contents call stacks,
  timestamps/identity, native UI/page input and key modifiers. Caught failures persist
  unique ignored JSON traces. No production code, close policy, delay or prompt change.
  Patch `tools/patches/BUG-065_close_attribution.py`, zero-change rerun PASS.
- New `node out/test/beforeunload/controls.js`: **3/3 PASS**, each child deliberately
  closes through main/native Ctrl+W/IPC and must exit 1 with the correct source and
  destroyed-media assertion. Those expected child failures are diagnostic controls;
  they do not reproduce the historical cause. Normal suite **5/5 PASS** after change.
- **BUG-021 upstream Blocked, now owner-accepted for personal use.** Current bounded
  native probe: hidden/UI/child promises pending after >=1.3 s, denial intact,
  **13/13 media PASS**, exit 0. Live upstream #37719 remains closed as not planned.
  Preserve denial; recheck on runtime migration. Acceptance is no technical fix.
- **BUG-108 Open:** owner explicitly chose to keep the Electron 45 first-point-release
  wait. Live `npm view electron@45 version --json` returns only 45.0.0. Keep 0.1.0 /
  44.9.3; no publication, install, package, key, shortcut or owner-profile change.
- Typecheck/lint/build PASS before/after; baseline units **282/282**, beforeunload
  **5/5**. Full source **852/852 PASS**, exit 0: 282 unit + 87 spike + 483 other
  checks, including accessibility 90/90, installer 19/19, autocomplete 9/9, media 13/13.
  Command: `$env:VOID_HORIZON_SKIP_CLIPBOARD='1'` then `npm test`; log
  `test-results/bug065-1025-full-source.log`. No BUG-065 recurrence. The three diagnostic
  controls and earlier observation-only media probe are separate targeted results.
  The previous full 864/864 result below retains its earlier real-clipboard scope.
  Initial sandbox process launches were denied; reported PASS runs used approved
  execution outside that sandbox. No product defect was attributed to those denials.
- Evidence/commands: [VERIFY-OPEN-BUGS-2026-10-25.md](docs/VERIFY-OPEN-BUGS-2026-10-25.md).
  Fixture profiles only. Packaging, update E2E, owner manual matrix and real OS clipboard
  NOT RUN this session. New defects: none. Next free **BUG-110**.
- Next: capture a real BUG-065 recurrence with the new trace, or obtain an explicit
  owner release disposition without claiming a cause. After Electron 45's first point
  release, review/migrate, run source/package/E2E gates and ship a higher signed version
  containing completion; verify it in the installed copy to close BUG-108.
- Before final handoff commit: implementation HEAD `1878380`; only intended docs
  updates dirty. No owner edits. This final evidence/handoff ships in the ensuing
  docs commit, whose own hash is intentionally omitted; next agent rechecks Git.

## 2026-10-25 — Claude Code: first green full source gate since a58c0dd (current)

- Branch `main`; implementation HEAD **`e5c1edb`** (BUG-109). This handoff and the fixing
  hash ship in the ensuing docs commit. No owner edits; tree otherwise clean.
- Owner asked for the full `npm test`. First run (`bug107-full-source.log`) passed every
  suite through updates, then `test:scheduled` failed its media check. Repeats: fail,
  pass, pass. **BUG-109** (test defect): the 2 s fixture tone loops, so `currentTime >`
  across a scheduled update fails when the position wraps. It now counts `timeupdate`,
  plus unpaused/audible; page-marker no-reload check unchanged. Scheduled 6/6 repeats PASS.
- **Full `npm test`, real clipboard included: exit 0, 864/864 PASS** (282 units + 87
  spike + 495 native; installer 19/19, autocomplete 9/9, clipboard 12/12 with backup
  restored and verified). Log `test-results/bug109-full-source.log`. Typecheck/lint PASS.
- Other suites compare looped-tone `currentTime` across short operations; none has
  failed. If one does, apply the same `timeupdate` pattern.
- NOT RUN: `test:e2e-update`, packaging (app code unchanged since `a58c0dd`).
- Open: BUG-021 Blocked, BUG-065 Investigating, BUG-108 Open; next free **BUG-110**.
- **Owner manual PASS (9:33):** preview launched by full path; `y` completed to
  `youtube.com` on the real profile. BUG-108 stays Open only until a signed release
  above 0.1.0 carries completion to the installed copy.

## 2026-10-25 — Claude Code: BUG-107 fixed, BUG-108 logged

- Branch `main`; implementation HEAD **`0fd2db6`** (BUG-107 fix). This handoff and the
  fixing hash ship in the ensuing docs commit. Tree otherwise clean; no owner edits.
- **BUG-107 Verified/Closed (automated).** Cause: Node inherits PowerShell 7's
  `PSModulePath`; a `powershell.exe` 5.1 child picks PowerShell 7's Core-only
  `Microsoft.PowerShell.Utility` manifest, cannot load it, and `Get-FileHash` is missing.
  PowerShell 7 strips its paths only when it launches `powershell.exe` itself, so the
  owner's interactive window works. `install.ps1` now hashes with .NET SHA256.
  `test/install/run.ts` runs every child with a fake Core-only Utility manifest first and
  asserts it hides the command. RED 5 PASS + original failure; GREEN **19/19**; units
  **282/282**; typecheck/lint/build, idempotent patch rerun, `git diff --check` PASS.
  NOT RUN: full `npm test`, `test:e2e-update`, packaging (they open windows / app unchanged).
- **BUG-108 Open (Low).** Second owner screenshot (8:35) was again the installed 0.1.0:
  pid 3716 `...\Programs\VOID HORIZON\current\VOID HORIZON.exe`, parent `explorer.exe`,
  marker written 8:34:44. Owner's bookmark `https://www.youtube.com/` is visible and
  matches `you`. Completion exists only in the uninstalled preview until a signed
  release above 0.1.0. Owner preview test still NOT RUN.
- Open: BUG-021 Blocked, BUG-065 Investigating, BUG-108 Open; next free **BUG-109**.
- Next: owner closes all VOID HORIZON windows and runs the preview by its full path to
  confirm completion on the real profile; with owner OK, run full `npm test` (opens
  windows) to get the first green full-source gate since `a58c0dd`.

## 2026-10-25 — Claude Code: owner "no autocomplete" report was the installed 0.1.0

- Branch `main`, incoming `8568fe9`, clean; local identity verified. No code changed;
  implementation HEAD remains **`a58c0dd`**. This note ships in a docs commit.
- Owner screenshot (8:29:55 AM) typed `you` with no completion. Read-only evidence: the
  installed copy wrote `update-started.json` (version 0.1.0, pid 13584) at 8:29:35 AM, which
  only an installed launch does. Desktop, Start-menu and taskbar shortcuts all target the
  installed `current\VOID HORIZON.exe`. Installed `app.asar` lacks `horizon:complete-address`;
  the `autocomplete-2026-10-25` preview ASAR contains it. Not a product defect; no bug ID.
- `docs/VERIFY-AUTOCOMPLETE-2026-10-25.md` now gives an absolute preview path and warns that
  the shortcuts open 0.1.0. Owner preview acceptance remains **NOT RUN**. No profile read,
  app launch or window opened by the agent. Next free **BUG-108**; BUG-107 still next.

## 2026-10-25 — Bookmark inline address completion

- Branch `main`, incoming `c9cb00a`, clean; local Git identity verified. Implementation
  HEAD **`a58c0dd`**; the final gate record is in the ensuing docs commit. No incoming
  owner edits. Current tracked changes are the intended verification/docs updates.
- Owner requested inline completion from saved bookmarks. `src/main/bookmark-completion.ts`
  matches saved HTTP(S) URL prefixes (bare host and omitted `www.` supported), favors
  HTTPS/shorter URLs, keeps path casing and the exact saved destination. `ui-ipc.ts`
  adds a bounded, owner/main-frame-only local lookup. Private windows return null;
  history/titles never supply predictions. No network/disk write on typing.
- `src/ui/address-completion.ts` selects the added suffix; Enter/Go submits, Right/
  End/Tab accepts, typing replaces it, delete removes it and Escape dismisses it
  before the next Escape cancels the edit. Paste/undo/composition inputs are left
  alone; tab drafts and async generation/caret/focus checks reject stale replies.
  Accepted destinations retain canonical URL metadata across tab switches.
- New native suite `npm run test:autocomplete` (in `npm test`) **9/9 PASS**; matching
  units **5/5 PASS**. Checks include advancing audio, actual local server requests,
  Shield/cosmetics on submitted URLs, edits/selection/focus/tab drafts, stale replies,
  malformed/website IPC denial and private isolation. `autocomplete-inline.png`
  inspected: the suffix is visibly selected. UI-only capture does not establish the
  native composed page appearance or owner keyboard/screen-reader acceptance.
- `npm run typecheck`, build, tracked-code lint PASS. **BUG-106** reproduces baseline
  plain lint failure on four errors in generated evidence helpers; fixed by ignoring
  `test-results/**`. Plain `npm run lint`, idempotent rerun and diff review PASS.
  Feature patch: `tools/patches/bookmark_autocomplete.py` (22 hunks); lint patch:
  `tools/patches/BUG-106_ignore_generated_evidence.py` (1). Generated helpers untouched.
- Full source (`VOID_HORIZON_SKIP_CLIPBOARD=1`) **exits 1 at final `test:install`**,
  newly tracked **BUG-107**. All preceding gates PASS: **282 units + 551 other
  checks = 833**. Installer authentication controls pass 5 checks, then the first
  positive install fails because `Get-Sha256` cannot resolve `Get-FileHash` in the
  child Windows PowerShell context. A separate `npm run test:install` repeats the
  failure. Standalone Windows PowerShell resolves the standard Utility function
  before/after JSON parsing; exact install-context cause remains unknown. No
  installer source changed in this feature and no check was bypassed. Failed logs:
  `test-results/autocomplete-{full-source,install-repeat}.log`. Do not claim the
  full source command passed. Real OS clipboard explicitly NOT RUN.
- Fresh labeled Windows package verification **75/75 PASS**, exit 0:
  `npm run test:packaged -- --build-label=autocomplete-2026-10-25`. All **77 app
  modules + 13 assets** byte-match; new ASAR lookup/inline/submit check passes.
  Build commands: `node scripts/package-windows.mjs --build-label=autocomplete-2026-10-25`
  and the same with `--fixture`. Logs `test-results/autocomplete-{package-build,packaged}.log`.
  Production/fixture folders: `release/autocomplete-2026-10-25` and `-fixture`.
  Package gate includes 55 native checks. Production EXE SHA-256:
  `2faf59f91baa7886ecba68692fe327b1557fa0a9209ecc8e50c42ea0ba0b3c65`.
- Release remains 0.1.0 / Electron 44.9.3; no version/key/dependency/schema change,
  publication, share write, install, shortcut change or owner-profile/clipboard access.
  Fixtures use `%TEMP%/void-horizon-autocomplete-*`; only fixture contents destroyed.
- Open **BUG-021 Blocked**, **BUG-065/107 Investigating**; **BUG-106 Verified/Closed**;
  next free **BUG-108**. Installation on both PCs is owner PASS; signed real upgrade/
  restart/rollback and final candidate-specific owner acceptance remain. The recorded
  Electron 45 first-point-release wait is preserved; runtime availability not checked
  this feature session. Tracked changes entering the final docs commit are only
  the intended README/tracker/handoff/release/evidence updates; no unrelated edits.
  This handoff ships in that ensuing docs commit; recheck Git at next startup.
  Next: diagnose BUG-107 using the retained failing installer context, add a regression
  and obtain a green installer gate. Owner can try `you` for a saved YouTube
  bookmark in the preview after closing older copies. Full scope and commands:
  `docs/VERIFY-AUTOCOMPLETE-2026-10-25.md`.

## 2026-10-25 — Owner installs from the USB kit on the second PC (current)

- Branch `main`, incoming `ce03826`, clean; implementation HEAD remains **`3cfc31c`**.
  This acceptance record is in the ensuing docs commit. No code changed.
- Owner screenshots: kit launcher run from `E:\Void Horizon\release\rekey-2026-10-24\
  VOID HORIZON Install Kit` authenticated the bootstrap, installed 0.1.0 (Electron 44.9.3)
  from the kit's `updates`, recorded `\\DESKTOP-HOME\VoidHorizonUpdates` for later checks,
  fingerprint `a317a262…2038`. The owner chose install Yes, checks Yes, and replaced an existing
  Desktop shortcut to a source-tree `electron.exe`. Installed browser shown loading YouTube
  with Horizon Shield Strict. **BUG-105 Verified/Closed (owner manual PASS).**
- Not shown: About/Check now on that PC, so whether it can reach the share is unknown. If it
  cannot, updates there come from a newer kit. `npm view electron@45 version` still **45.0.0**;
  the Electron 45 point-release wait continues and 44.9.3 stays pinned.
- Open: **BUG-021 Blocked**, **BUG-065 Investigating**; next free **BUG-106**. U5 remaining:
  real version >0.1.0 update/restart/rollback. Plain `npm run lint` still trips on untracked
  `test-results/` helpers (see previous entry).

## 2026-10-24 — Claude Code: BUG-105 USB install kit for the second PC (current)

- Branch `main`, incoming `9eae0c7`, clean; local identity verified. Implementation
  HEAD **`3cfc31c`**; this handoff and the BUG-105 fixing hash are in the ensuing docs
  commit. Node 24.19.0 / npm 11.17.0 / Python 3.15.1.
- Owner's second PC (repo copy at `E:\Void Horizon`) ran the documented bootstrap
  command: authentication/extraction succeeded, then `install.ps1` failed with a raw
  `Resolve-Path` error because `\\DESKTOP-HOME\VoidHorizonUpdates` was unreachable.
  Owner asked for an easy install that carries the update folder. Logged **BUG-105**
  (Medium). Why that PC cannot reach the share was not diagnosed (no access to it).
- Fix: `install.ps1` refuses an unreachable share with directions, and `-UpdateShare`
  (default `-Share`) is what `install.json` records. The starter's `-Destination` is now
  optional (fresh `%LOCALAPPDATA%\VoidHorizonBootstrap-<id>`) and it passes `-UpdateShare`
  on. New `npm run release:kit` / `scripts/release-kit.mjs`. Patch script
  `tools/patches/BUG-105_offline_install_kit.py`. Only bootstrap/starter scripts changed;
  the app package (ships only `update-helper.ps1`) and published 0.1.0 are untouched;
  no republish, version bump or private-key use.
- **Real kit:** `release\rekey-2026-10-24\VOID HORIZON Install Kit` (ignored, 84 files,
  425.8 MiB), built with `node scripts/release-kit.mjs --build-label=rekey-2026-10-24
  --share="C:\VoidHorizonUpdates" --update-share="\\DESKTOP-HOME\VoidHorizonUpdates"
  --out=<that folder>`, exit 0. New bootstrap SHA-256
  **`221dd7dc4cb5fd105e124d02e1fa998fe38dc29f78495c06baf49ddee725ee64`**, fingerprint
  `a317a262…2038`. Read-only check (scratchpad script: kit starter `-ExtractOnly`, bundled
  verifier on `updates`, Get-FileHash per file): signature PASS, 78/78 hashes, installer/
  starter bytes equal source. Logs `test-results/kit-{real-build,real-check}.log`.
- **Automated:** RED (`--test-only`) failed on the raw Resolve-Path output as expected.
  GREEN `npm run test:install` **18/18** (15 + 3 BUG-105), `npm run test:unit` **277/277**,
  typecheck/build PASS, patch rerun idempotent, `git diff --check` PASS. Logs
  `test-results/kit-{baseline-install,red-install,green-install,unit}.log`.
- **Discrepancy:** plain `npm run lint` fails at baseline on four `no-undef` errors in
  the untracked Codex evidence helpers `test-results/check-published-release.mjs` and
  `check-rekey-artifacts.mjs`; HANDOFF entries recorded lint PASS. Tracked source passes
  `npx eslint . --ignore-pattern "test-results/**"`. Helpers left untouched; consider
  adding `test-results/` to the ESLint ignores or fixing their globals.
- NOT RUN: double-clicking the `.cmd`, any install on the other PC, full `npm test`
  and package/E2E suites (no app source changed). No install, profile, share, ACL, key,
  shortcut or Windows setting touched on this PC. Open **BUG-021 Blocked**, **BUG-065
  Investigating**, **BUG-105 Fixed — awaiting verification**; next free **BUG-106**.
- **Next owner step:** copy the kit folder to USB, double-click `Install VOID HORIZON.cmd`
  on the other PC, answer the prompts, open the installed copy and use About -> Check now.
  If the share is still unreachable there, About should report it; that is expected.
  Report the transcript to close BUG-105 and the other-device part of U5. Real version
  update/restart/rollback still waits for a version >0.1.0 (Electron 45 point release).

## 2026-10-24 — Owner accepts installed update check and saved-tab/bookmark restore (current)

- Branch `main`, incoming **`17d1934`**, clean. Implementation/asset HEAD remains
  **`744111e`**; this owner-acceptance record and synchronized docs are included in
  the ensuing docs commit. No code/package/key/profile change or unrelated edit.
- In response to the installed Desktop -> About/Check now/restore check, owner
  reports: "Everything is there! Update works and bookmark and saved tabs are there".
  **Owner manual PASS:** installed first-launch/update-check and bookmark/saved-tab
  restore on this PC's 0.1.0 `rekey-2026-10-24` installation. No screenshot or exact
  About text supplied; retain that observation scope rather than inventing details.
- Prior live read-only metadata/shortcut/EXE/ASAR and signed-share evidence identify
  this install and remain in the entries below. No owner profile was inspected by
  the agent. This report does not establish history/cookie/login details, every
  M1–M13 gate, a new version download/restart/rollback, or another device.
- README, Bug Tracker, UPDATES, RC checklist, RELEASE and INSTALL-BOOTSTRAP now mark
  this PC's first-install/check/restore slice complete. U5 still needs another
  device and a real higher-version update/restart/rollback. Published 0.1.0 must
  not be overwritten/re-published and no key regeneration is needed.
- **Fresh runtime availability:** `npm view electron@45 version` still returns
  **45.0.0**. Preserve the recorded wait for its first point release; Electron stays
  44.9.3. No dependency/source change and no redundant broad tests. Documentation
  review and `git diff --check` PASS. No new defect; **BUG-021 Blocked**, **BUG-065
  Investigating**, next free **BUG-105**.
- **Next concrete slice:** install on another owner Windows device using a trusted
  independently transferred starter, new bootstrap ZIP and independently obtained
  digest from `docs/INSTALL-BOOTSTRAP.md`; verify that device reaches the UNC share,
  explicitly choose automatic checks/shortcuts, and test About/Check now there.
  Profiles remain per device, not synced. After an Electron 45 point release exists,
  review/migrate/build/gate a version >0.1.0 and use it for the real update/restart/
  rollback acceptance; finish candidate-specific hands-on gates and bug dispositions
  before stable sign-off. No owner choices inferred and no publication, installation,
  UI/profile opening, clipboard or Windows-setting action by the agent this turn.

## 2026-10-24 — Owner installation on build PC confirmed (current)

- Branch `main`, incoming **`8afcdda`**, clean; implementation/asset HEAD remains
  **`744111e`**. This installation evidence and updated operational docs are in the
  ensuing docs commit. No source code, key or package changed; no unrelated edits.
- Owner supplied the completed authenticated-bootstrap installer transcript:
  version **0.1.0**, Electron **44.9.3**, replacement fingerprint `a317a262…2038`,
  share **`\\DESKTOP-HOME\VoidHorizonUpdates`**. Owner explicitly answered Yes to
  install, automatic checks and replacement of the existing Desktop source shortcut.
  Installer reported Desktop + Start-menu shortcuts and successful installation.
- **Read-only PASS:** production `findInstallation` called against the installed
  current executable returns installed=true, active app-0.1.0, UNC share above,
  checks=true and previous="". No older installed version exists for rollback yet.
  Current junction resolves to the expected application folder under
  `%LOCALAPPDATA%\Programs\VOID HORIZON`.
- Installed EXE SHA-256 **`8ba04219a65767ce91c571095236d3cb2cbaec9c228378bb80752b3267a39d48`**;
  ASAR **`10ed8d4eb32f58136535856b7682ba414a153c7bcfdce332e2d55c8f2eee30ac`**.
  Both match the tested `rekey-2026-10-24` package. COM shortcut metadata readback
  confirms Desktop and Start-menu links target the install's `current\VOID HORIZON.exe`.
  No shortcut Save, install, app launch, profile access or clipboard action by agent.
- Exact evidence approach: `node --input-type=module -e` importing production
  `findInstallation`, `Get-FileHash` for installed/package EXE+ASAR, read-only
  `WScript.Shell.CreateShortcut` target inspection with no Save; native command exit 0.
  No broad regression repeated for documentation/evidence-only work. Prior source,
  unit, installer and package gates retain their specific build/date scope.
- README, UPDATES, RC checklist, RELEASE and INSTALL-BOOTSTRAP now record build-PC
  installation completed and preserve other-device/real-update acceptance as pending.
  The published version is already 0.1.0: do not regenerate keys or republish it.
- **Next owner check:** open the installed Desktop shortcut, click VOID HORIZON at
  top left -> About VOID HORIZON. Confirm version 0.1.0, the UNC share above and
  automatic checks On; click Check now and confirm up-to-date. Confirm expected
  saved state without resetting anything. Actual first-launch/About/state behavior
  is NOT RUN until reported. No rollback is expected on this first install.
- Then independently transfer the trusted starter/new ZIP/digest to another owner
  device and verify its UNC access/install. Future version >0.1.0 (planned Electron
  45 point-release migration) supplies real update/restart/rollback acceptance.
  Device access outside this PC, physical/manual gates and daily-driver sign-off
  remain pending. Open **BUG-021 Blocked**, **BUG-065 Investigating**; next free
  **BUG-105**, no new defect. Private key/passphrase/profiles and Windows settings
  untouched by agent; user-performed installation/shortcut choices are recorded.

## 2026-10-24 — Owner publication verified; installation next (current)

- Branch `main`, incoming **`ba486b4`**, clean; current implementation/asset HEAD
  **`744111e`**. Only this publication evidence/operational-doc update is dirty for
  the ensuing docs commit. No application code, key or package changed.
- Owner reported completing publication. Verified actual share read-only rather
  than treating the fingerprint report alone as success: 0.1.0 (Electron 44.9.3),
  published **`2026-10-24T22:19:55.013Z`**, replacement fingerprint
  **`a317a26214a085990b259234d4ff907916a782a50e0e7271988d7528f8892038`**.
- **PASS:** production `readManifest` verifies Ed25519 before parsing; all **78
  files / 411,710,708 bytes** match their signed sizes/SHA-256 and the tested
  `rekey-2026-10-24` package, with exact file membership and bundled-key match.
  Manifest remains unchanged through the read. Build-PC UNC access to the signed
  manifest **PASS** at `\\DESKTOP-HOME\VoidHorizonUpdates`. This is not a second-
  device or remote-network result. Evidence: ignored local helper
  `test-results/check-published-release.mjs`, report `rekey-1024-published.json`;
  command `node test-results/check-published-release.mjs`, exit 0.
- The new private key/passphrase pairing is now established by a genuine valid
  signature from the owner's publication, without the agent opening that private
  key or learning the passphrase. No further key generation or 0.1.0 publication
  is needed. Never delete/replace the manifest to bypass key/version checks.
- README/UPDATES/RC checklist/RELEASE/INSTALL-BOOTSTRAP record publication complete,
  retaining device install/update/restart/rollback as NOT RUN. The bootstrap doc
  includes a concrete build-PC install command with the trusted local starter,
  verified ZIP digest and a unique destination. No code changed; no broad tests
  repeated. Existing unit/installer/package gates retain their recorded scope.
- **Next owner action:** follow `docs/INSTALL-BOOTSTRAP.md` -> Install on this build
  PC after publication, or independently transfer the starter/ZIP/digest to another
  device and use its New device section. Installer prompts decide install, automatic
  checks and shortcut replacement; no owner answer is inferred. Then verify the
  installed copy's About panel reports 0.1.0, the UNC share and update state. Record
  actual prompts, saved-state behavior and remote-device access. Future releases
  must exceed 0.1.0; the planned Electron 45 point-release migration remains next
  for delivering a real update/restart/rollback acceptance run.
- Open **BUG-021 Blocked**, **BUG-065 Investigating**, next free **BUG-105**;
  no new defect or manual acceptance inferred. No install, profile opening, share
  write, private-key access, clipboard action, push or Windows setting change by
  the agent. Owner publication is the only new share state, verified read-only.

## 2026-10-24 — Owner key replacement rebuilt and verified (current)

- Branch `main`, incoming `1a911fc`. Only incoming edit was the owner's replacement
  `assets/update/release-public-key.pem`; user explicitly confirmed the key change
  and authorized rebuilding. Latest implementation/asset HEAD **`744111e`**. This
  handoff is included in the ensuing docs commit; only HANDOFF is dirty before it.
  Local Git identity verified. No private key/passphrase was read, tested or logged.
- New fingerprint **`a317a26214a085990b259234d4ff907916a782a50e0e7271988d7528f8892038`**.
  Old `8bdd7bdd…a6ea` artifacts remain unchanged. Repository public key, production
  ASAR, fixture ASAR and authenticated bootstrap all byte-match the replacement key.
  No silent key rotation or installed-profile migration was attempted.
- Current package label **`rekey-2026-10-24`**, app **0.1.0**, Electron **44.9.3**.
  Read-only share backing-folder inspection before and after the build found it
  empty, so no version bump or live-share write was needed. Recheck before publish
  if state changes. Earlier builds are historical and still pin the previous key.
- **PASS, exit 0:** `npm run typecheck`, `npm run lint`, `npm run build`,
  `npm run test:unit` **277/277**, `npm run test:install` **15/15**, including explicit
  authenticated-bootstrap replacement and old-key rejection. No application source,
  dependencies, profile schema or runtime changed. Earlier full source **834/834**
  is October 24 evidence before this public-key replacement; E2E **6/6** retains
  October 23 scope. Broad source/E2E were not repeated for this asset-only rebuild.
- Fresh production and fixture built with
  `node scripts/package-windows.mjs --build-label=rekey-2026-10-24` and the same
  command with `--fixture`. `npm run test:packaged -- --build-label=rekey-2026-10-24`
  **74/74 PASS**, exit 0: all **75** modules + **13** curated assets match current
  source, executed runtime/fuses/native fixtures verified. Production EXE SHA-256
  **`8ba04219a65767ce91c571095236d3cb2cbaec9c228378bb80752b3267a39d48`**.
- Bootstrap built with `node scripts/release-bootstrap.mjs --build-label=rekey-2026-10-24`
  and `--out=C:\Void Horizon\release\rekey-2026-10-24\install-bootstrap.zip` (quote
  that argument in PowerShell). ZIP SHA-256
  **`b6f9c1a7635f16587951bfc4113682b4951bd087418169b300d4a86404c9fb16`**.
  Actual trusted starter authentication/extraction PASS with `-ExtractOnly` into
  `release/rekey-2026-10-24/bootstrap-inspected`. Inspection matches installer,
  verifier/parser/license bytes to source and portable Node to the reviewed pin.
- Ignored evidence: `test-results/rekey-1024-{unit,install,package-build,fixture-build,
  bootstrap-build,bootstrap-auth,packaged}.log`, `rekey-1024-artifacts.json`.
  Local inspection helper `check-rekey-artifacts.mjs` initially used POSIX ASAR entry
  paths and failed lookup; corrected to Windows `path.join`, inspection PASS. No
  product defect was inferred from that diagnostic error. Native commands used
  command-local Windows PowerShell module path; clipboard was skipped/untouched.
- README/RELEASE/RC checklist/UPDATES/INSTALL-BOOTSTRAP now name the replacement-key
  candidate and correct digest, retain historical evidence, and separate publication
  from build success. No new product defect allocated; open **BUG-021 Blocked**,
  **BUG-065 Investigating**, next free **BUG-105**. Electron point-release wait remains.
- **Next concrete owner action:** from this repo run
  `npm run release:publish -- --build-label=rekey-2026-10-24 --share="C:\VoidHorizonUpdates"`
  and enter the NEW passphrase locally. This is the first real private-key pairing/
  decryption/signature check after the owner rotation; it was not simulated as PASS.
  If the share now has a release/manifest, stop and reconcile key/version rather than
  overwriting/deleting anything. Then install using this label's new authenticated
  bootstrap and independently obtained digest/starter (`docs/INSTALL-BOOTSTRAP.md`).
- Nothing published/pushed; owner private key, profiles/sign-ins, downloads, clipboard,
  share/ACL/firewall, shortcuts and old packages untouched by this session. Fixtures
  use disposable keys/profiles; Windows Recent entries were not cleared. Actual new
  passphrase, owner install prompts, remote SMB/device and hands-on gates remain NOT RUN.

## 2026-10-24 — Codex: personal stable exit gates; BUG-103/104 (current)

- Branch `main`, incoming `3f31afa`, clean; no incoming owner edits. Latest
  maintenance implementation HEAD **`06508c2`**. This handoff and fixing-hash record
  are included in the ensuing docs commit; recheck Git at startup. Only those two
  intended docs are dirty before that commit. Local identity set/verified per AGENTS.
- Owner asked what remains to leave development preview and authorized continuation.
  `docs/RC-CHECKLIST.md` now leads with the actual personal-device exit gates:
  complete U5; agreed Electron 45 point-release migration; hands-on acceptance on
  that candidate; resolve/explicitly accept the two low-severity limitations; record
  exact stable sign-off. Public distribution/licensing and Windows Authenticode are
  separate decisions. Existing manual PASS reports retain their build/date scope.
- **BUG-103 Verified/Closed:** online audit found Undici 7.30.0 through optional
  `@electron/get@5.1.0` (Electron/Packager toolchain), three advisories including high
  GHSA-xjj6-f33q-929c. `npm update undici --package-lock-only --ignore-scripts` changes
  only its version/URL/integrity to compatible 7.30.1. Direct pins unchanged; no
  downloaded adversarial response or invented exploit evidence. Undici is absent
  from the candidate dependency inventory. This does not upgrade embedded Node/
  Electron HTTP implementations (build Node reports embedded Undici 7.29.0).
- **BUG-104 Verified/Closed:** operational README/U5/checklist commands selected
  packages before BUG-098/101/102. They now select `bug101-2026-10-23`, require a
  new version if 0.1.0 already exists, and publish from the local backing folder
  while clients use the read-only UNC share. Historical records remain labelled.
- Live read-only Windows evidence: `Get-SmbShare -Name VoidHorizonUpdates` maps to
  `C:\VoidHorizonUpdates`; `Get-SmbShareAccess` grants Everyone Allow Read. The backing
  folder is empty; no `latest.json`. Remote-device reachability/NTFS behavior is not
  inferred from this. No share, ACL, firewall, drive mapping or publication changed.
- Registry `npm view electron version` / `npm view electron@45 version` and official
  Electron release listings still return **45.0.0**; preserve the owner's wait for
  its first point release. Electron stays **44.9.3**, app version **0.1.0**.
- **Automated PASS:** baseline typecheck/lint/build and units **277/277**; clean
  `npm ci` **189 packages**, `npm run setup:electron`, typecheck/lint, complete
  `npm test` **834/834** (277 unit + 557 native, exit 0; build included), then
  `npm run test:packaged -- --build-label=bug101-2026-10-23` **74/74**, exit 0.
  Fresh `npm audit --json` **0 advisories**, `npm ls undici` **7.30.1**;
  `git diff --check` PASS. Native commands used command-local `PSModulePath =
  C:\Windows\System32\WindowsPowerShell\v1.0\Modules` and
  `VOID_HORIZON_SKIP_CLIPBOARD=1`. Real clipboard **NOT RUN**, untouched.
- Logs (ignored): `test-results/release-1024-baseline-unit.log`,
  `release-1024-ci-retry.log`, `release-1024-full.log`, `release-1024-packaged.log`,
  `release-1024-audit-final.json`. The first clean-install attempt failed with
  Windows EPERM unlinking `node_modules/electron/dist/d3dcompiler_47.dll`; no browser
  process was found, no process killed/permissions changed, retry passed. Initial
  sandbox PowerShell launch was denied; approved native execution supplied evidence.
- Existing package/ZIP remain unchanged; full archive/source freshness revalidated.
  EXE SHA-256 `1CFFF6C59EE03B0ADFACBDF647B1409451F75D49E9E003A00A27E62D4D2ECE93`;
  bootstrap SHA-256 `c21da1fe9d0e9bcc14b2168b0343d17c2e8b77ab7c9b1e7f8cb11b56b75ea0b5`.
  E2E **6/6** retains October 23 scope, not rerun for this toolchain-only resolution.
- Open: **BUG-021 Blocked**, **BUG-065 Investigating**. Next free **BUG-105**.
  No speculative lifecycle fix or broad old-patch replay. Owner profiles/sign-ins,
  private key, clipboard, files and existing packages preserved; disposable fixtures
  only. No push or publish. Native fixture Recent entries were not cleared.
- **Next concrete action (owner, U5):** from this repo, run
  `npm run release:publish -- --build-label=bug101-2026-10-23 --share="C:\VoidHorizonUpdates"`
  and enter the passphrase locally. Recheck destination version/collision first if
  state changed; never overwrite 0.1.0. Then use `docs/INSTALL-BOOTSTRAP.md` on a
  device, obtaining the trusted starter and ZIP digest independently. Record actual
  install prompts, selected update choice and saved-state behavior. Future 0.1.1
  should deliver the planned Electron 45 migration after its point release, then
  verify real update/restart/rollback and M1–M13 on that exact candidate. Passphrase,
  real SMB/device acceptance, physical DPI/Narrator/sleep and real clipboard remain
  owner observations; none was inferred from the automated PASS.

## 2026-10-23 — Claude Code: review of Codex BUG-098/099/100; BUG-101/102 (current)

- Branch main, incoming `19464f7`, clean, no owner edits. Latest implementation commit
  **`98e41f7`**; this entry and the closing tracker/release records go in the ensuing docs
  commit. Node 24.19.0 / npm 11.17.0 / Python 3.15.1; local identity verified.
- Review: BUG-098 bootstrap/verifier, BUG-099 activity/throttle and BUG-100 test seam hold up.
  Remaining note: text-editing fixture keeps a `CHECK [fixture paste availability]` log line
  (diagnostic evidence; harmless).
- **BUG-101 (Medium) Verified/Closed:** every `"value"`-wrapped child argument broke when the
  value ended in `\` (Windows parsing reads `\"` as a quote). Real effects: first install from
  a mapped drive root (`Z:\`) or `\\PC\Share\` refused ("Expected absolute share and snapshot
  paths"); Restart to update from a drive-root install (`-InstallRoot D:\`) quit without
  starting the new version; helper `--user-data-dir` ending in `\` corrupted. Trailing
  backslashes now doubled in `install-from-share.ps1`, `launchHelper`, `update-helper.ps1`.
  Dev-only `create-desktop-launcher.ps1` quotes the same way; unchanged (repo is never a drive root).
- **BUG-102 (Low) Verified/Closed:** `start-install.ps1` resolved relative `-Destination`
  against .NET's process folder, not the PowerShell location.
- Patch `tools/patches/BUG-101_102_child_argument_paths.py` (`--test-only` for RED). Guards
  added to `BUG-097_bound_release_copies.py` (had aborted on replay since BUG-099),
  `BUG-098_install_regressions.py`, `updates_u4_helper_launch.py`; all four replay as no-ops.
  **Do not replay every patch script in the real tree:** a blanket replay rewrote
  package.json (duplicate script keys) and seven `tools/patches/phase*.json`; those files were
  restored to HEAD and the tree verified identical to its pre-replay diff. Use a clone.
- RED: `bug101-install-red.log`, `bug101-helper-red.log` (helper bound `InstallRoot='C:" -Version …'`),
  `bug101-102-install-red.log`. GREEN: install **15/15**, helper **9/9**, units 277/277,
  typecheck/lint/build PASS, native app-update 7/7, E2E 6/6.
- **Full `npm test` PASS 834/834** (277 unit + 557 native = 553 + 4 new), clipboard NOT RUN
  (`VOID_HORIZON_SKIP_CLIPBOARD=1`), `test-results/bug101-full.log`.
- Fresh **`bug101-2026-10-23`** production/fixture package **74/74** (75 modules + 13 assets,
  helper byte-match), E2E **6/6**. EXE SHA-256
  `1CFFF6C59EE03B0ADFACBDF647B1409451F75D49E9E003A00A27E62D4D2ECE93`; `install-bootstrap.zip`
  SHA-256 `c21da1fe9d0e9bcc14b2168b0343d17c2e8b77ab7c9b1e7f8cb11b56b75ea0b5`, owner key
  `8bdd7bdd…a6ea`; authenticated/extracted to `bootstrap-inspected`, installer byte-matches source.
  Logs `bug101-{package-build,package-fixture-build,bootstrap-build,packaged,package-e2e,bootstrap-auth}.log`.
- Open: BUG-021 Blocked (upstream), BUG-065 Investigating. Next free **BUG-103**.
- Next (owner U5, `docs/INSTALL-BOOTSTRAP.md`): use the `bug101-2026-10-23` candidate and
  bootstrap; share the folder, publish (check the live share version first; nothing has been
  published by agents), install on a device with the digest transferred independently. Real
  SMB, mapped drives, drive-root installs, prompts and OS clipboard remain NOT RUN. Owner
  profiles, keys, share, firewall and drive mappings untouched; nothing published or pushed.

## 2026-10-23 — Final ordered-bug acceptance

- Branch main. Incoming `bd827c2` was clean; local milestones **`6cc34e7` BUG-098**,
  **`3b9b9e0` BUG-099**, **`9e25c0d` BUG-100**. Latest implementation/test HEAD is
  `9e25c0d`; this final handoff/evidence/fixing-hash record goes in the ensuing docs
  commit. Only intended docs were dirty before it; no incoming owner edits existed.
- **BUG-098/099/100 Verified/Closed.** First-install root is now independently
  authenticated ZIP + trusted starter, followed by pinned-key Ed25519 verification
  before parsing/copying. Portable Node official hash/license pinned, no destination
  Node install or owner private-key access. A verified local snapshot drives copies.
  The starter itself must come independently from the trusted build PC/repository.
- BUG-099 has real copy/hash activity and monotonic 250 ms IPC throttling, plus one
  completion; production idle limit remains 60 seconds. Controlled 800 ms tests
  reproduce/fix share/reuse/existing false-idle cases and retain stalled cancellation.
  No measured slow-SMB claim. BUG-100 is test-only clipboard availability isolation;
  native readonly/focus/ownership checks and OS clipboard failsafes remain unchanged.
- **PASS:** typecheck/lint/build; complete `npm test` **830/830** (277 unit + 553 native),
  `test-results/bug98-100-final-full.log`; real OS clipboard NOT RUN. Installer 13/13,
  editing 12/12, updater 7/7, helper 7/7, media 13/13, accessibility 90/90. First
  broad attempt failed the now-reproduced BUG-100; both original failure logs remain.
- Fresh **bug-fixes-final-2026-10-23** production/fixture package gate **74/74 PASS**,
  all 75 app modules + 13 assets match, helper/fuses/runtime verified. E2E **6/6 PASS**
  begins with authenticated bootstrap installation, updates 0.1.0 → 0.1.1, restarts
  with the same disposable profile, then rolls back. Logs `bug98-100-final-{packaged,e2e}.log`.
- Current candidate `release/bug-fixes-final-2026-10-23/VOID HORIZON-win32-x64/VOID HORIZON.exe`,
  version 0.1.0, Electron 44.9.3. EXE SHA-256
  `9B9ED2012CB9D5AA48FC94A5A1ACDBB47CE45484A2F0EDE9790E2BFC244FA6BC`.
  Bootstrap ZIP sibling `install-bootstrap.zip`, independently obtained SHA-256
  `0eff1056e69e5204a9e042e79badd5f9e111dd3d58376c8efcd49c11d32ab3ca`.
  Real ZIP authentication/extraction PASS (`bug098-final-bootstrap-auth.log`),
  inspected under the ignored release folder. Older candidates/ZIPs preserved.
- **BUG-065 Investigating:** 10 more complete native repeats PASS, including 240
  immediate Stay/Leave cycles; every log retained (`bug065-current-run01..10.log`,
  summary `bug065-current-repeat.log`). No recurrence or cause: do not close on PASS.
- **BUG-021 Blocked:** observation-only native media fixture reports all hidden/UI/
  child promises pending after >=1.3 s, while fullscreen stays denied; media 13/13.
  `bug021-current-probe.log`, generator `bug021-probe.py`. Upstream #37719 read live,
  still closed as not planned. No permission weakening or runtime change.
- Next free **BUG-101**. Next concrete owner milestone is U5 using
  `docs/INSTALL-BOOTSTRAP.md`: trusted starter and ZIP digest obtained independently,
  actual SMB/device/prompt acceptance. Check the real share version before publishing;
  if 0.1.0 already exists, bump/build/gate a newer release instead of overwriting it.
  No live share/device status was inferred. For BUG-065 capture the existing bounded
  creation/input/navigation/destruction trace at the next recurrence; no speculative fix.
- Owner profiles/sign-ins/private key/files/share/firewall untouched; nothing published
  or pushed. All installations/keys used for tests are disposable. Real OS clipboard,
  real SMB/devices, prompts/passphrase and broader owner acceptance remain NOT RUN.
  Native save/launcher fixtures may leave Recent entries; none were cleared. Recheck
  Git at startup. See `docs/VERIFY-BUG098-099.md` for exact commands/evidence/scope.

## 2026-10-23 — BUG-098 first, then BUG-099 (milestone notes)

- Incoming `bd827c2`, clean, branch main. Owner requested logical bug order: close
  the high-severity first-install authentication gap, then reproduce/fix slow-transfer
  progress, then revisit older BUG-065; BUG-021 remains an upstream limitation.
- BUG-098 source now uses an independently authenticated bootstrap ZIP: trusted
  `start-install.ps1` and separately obtained SHA-256 authenticate the complete ZIP
  before executing anything. Bundles official-hash-pinned Node 24.19.0 win-x64,
  complete Node license, verifier/parser and the selected package's public key.
  Signature verification precedes parsing/copying; a verified local snapshot drives
  bounded installer copies. Ambient Node loader variables are removed only for the
  child and restored in its parent. Node installation on the destination is unnecessary.
- New build command `npm run release:bootstrap -- --build-label=<label> --out=<absolute-new.zip>`;
  no private key, live share write or publish. The starter itself must be trusted
  independently (e.g. repository/build-PC USB copy); no self-authentication claim.
  Current publish writes a fail-closed legacy install.ps1. Old share scripts/packages
  retain their original behavior. See `docs/INSTALL-BOOTSTRAP.md` before owner U5.
- Typecheck/lint/build PASS; installer **13/13 PASS** including the ambient-loader
  control; complete units **273/273 PASS**. `test-results/bug098-install-final.log`
  and `bug098-unit.log` contain current evidence; no full current-source PASS claimed yet.
- New Python patch scripts replay-safety checked before the milestone commit. Incoming
  owner profiles/keys/files/sign-ins/share/firewall left alone; only disposable fake
  releases, keys, TEMP ZIPs/shortcuts/installs are used. No fake executable is launched.
- Next: verify and commit BUG-098, then BUG-099 with a controlled idle deadline and
  real throttled file streams; retain stalled-transfer refusal and size/hash controls.
  Next free BUG-100. Final source/package/E2E gates and fixing hashes follow later.

### BUG-099 follow-through

- BUG-098 milestone **`6cc34e7`** is committed. BUG-099 reproduced with the real
  AppUpdater watchdog and shared production throttle, an explicit in-process worker
  adapter and throttled file streams over signed TEMP releases. Test deadline 800 ms,
  real chunks every 100 ms; production remains 60 s. Red: 3 active cases falsely time
  out, stalled control passes. Green: **4/4**, plus signed-size/hash/mutation **5/5**.
- Copy/hash chunks now report actual activity; monotonic 250 ms IPC throttle plus a
  single completion. No fake keepalive timer or deadline relaxation. Existing-version
  verification and local reuse are covered; stalled-after-first-byte still times out
  and removes staging. `test-results/bug099-{red,green}.log`.
- Typecheck/lint/build PASS; complete native source run now in progress with OS clipboard
  skipped. Package/E2E and fresh bootstrap artifact follow; no current full PASS yet.
- Afterwards investigate older BUG-065 with bounded native repeats and retain all logs;
  do not close it without a cause. BUG-021 upstream issue #37719 was read live and is
  still closed as not planned; keep denial enforced and record current fixture evidence.

### Verification blocker found and fixed — BUG-100

- Initial full gate reached text editing then failed first Paste (native canPaste=false,
  simulated clipboard nonempty); standalone reproduces. No OS clipboard contents were
  inspected/changed. BUG-100 allocated, next free **BUG-101**.
- Only the test's canPaste availability flag now follows its simulated clipboard and
  native isEditable. Other native flags/ownership/readonly/safety checks remain. New
  unavailable-format negative control; all existing assertions retained. Editing
  **12/12 PASS**; source/ASAR share the fixture. Production editing code unchanged.
- Logs: `bug98-99-full.log`, `bug100-editing-repro.log`, `bug100-editing-green.log`.
  A complete clean rerun is required; no full PASS inferred from this targeted repair.
- Real bootstrap inspection was authenticated successfully, then moved into
  `release/bug-fixes-2026-10-23/bootstrap-inspected` (generated parser in test-results
  was outside tsconfig and triggered lint). Only our new artifact moved. No lint rule
  weakened. Fresh final fixture package must include the BUG-100 correction.

## 2026-10-23 — Codex review of Claude's signed updater; recovery/copy fixes

- Branch `main`, incoming **`2c8504c`**, clean; fixes **`839ddf9`**, native assertion
  correction **`306a720`** (latest implementation/test HEAD before final docs).
  Reviewed updater work from `fa2cb2b`
  through the owner-key 0.1.0 build; public key, dependency pins and runtime unchanged.
  Node 24.19.0/npm 11.17.0, explicit Python 3.15.1 interpreter. Local Git identity
  reads correctly; sandbox writes to .git need native approval. No incoming user edits.
- **BUG-096:** reproduced a Windows-invalid executable leaving `current` on the new
  version. Helper now catches switch/start exceptions, restores/relaunches the working
  version and reports recovery failure honestly. Native helper 7/7 PASS.
- **BUG-097:** reproduced 2 MiB read/copied for a signed three-byte file. Streaming now
  enforces the signed size before writing excess bytes, verifies copied local reuse,
  and bounds installer copies/aggregate size. Units 5/5, installer 9/9 PASS.
- **BUG-098 Open:** unchanged repository installer accepts substituted exe bytes and
  a changed unsigned manifest with the original key fingerprint. Installed-app update
  signature verification remains enforced. Installer/doc trust claims corrected;
  cryptographic bootstrap fix still required. See `docs/AUDIT-UPDATER-2026-10-23.md`.
- Typecheck/lint/build PASS; seven new Python patch scripts replay as no-ops. Initial
  sandbox tests failed filesystem operations; initial native broad run ultimately
  failed installer Get-FileHash autoload because of inherited PowerShell 7 modules.
  For native test commands set command-local `$env:PSModulePath =
  'C:\Windows\System32\WindowsPowerShell\v1.0\Modules'`. No OS setting changes.
- Final full `npm test` **PASS, exit 0, 821/821 executed** (273 unit + 548 native),
  `test-results/codex-updater-audit-final.log`; real OS clipboard NOT RUN
  (`VOID_HORIZON_SKIP_CLIPBOARD=1`). A prior broad run failed a stale exact-message
  updater assertion; test-only `306a720` corrects it, native updater 7/7 PASS, then
  the complete rerun passed. No product fault was hidden as a test-harness change.
- Fresh production/fixture packages built under `updater-audit-2026-10-23`; package
  **73/73 PASS**, all 74 app modules + 13 assets byte-match, helper byte-match and
  fuse readback PASS. SHA-256 `5ADAE313E9B9BC9F9FA48E1F3B5C5FD8A374BC0894D1FA5FB5447C54F208936A`.
  `npm run test:e2e-update` **6/6 PASS, exit 0**: real production 0.1.0 → 0.1.1,
  every signed file verified, helper restart with the same isolated profile, then
  rollback to 0.1.0. Logs: `codex-updater-audit-packaged.log` and
  `codex-updater-audit-e2e.log` under test-results. This entry and final results go
  in the ensuing docs commit; prior to it only intended audit docs are dirty.
  Older packages remain unchanged and lack these fixes.
- Open items: BUG-098; BUG-099 Investigating (source finding: per-file progress can
  trigger the 60-second idle deadline during a slow live transfer; timed reproduction
  NOT RUN); BUG-021 upstream Blocked, BUG-065 Investigating.
  BUG-096/097 Verified/Closed by source/native/package evidence. Next free **BUG-100**. Owner U5
  sharing/publish/device installs remain unverified; do not treat the first-install
  fingerprint as authentication. Next concrete task: independently authenticated
  bootstrap + signature verification before executing/copying release code; reject
  the BUG-098 tamper, permit genuine fresh install and explicit key replacement.
- Only TEMP fixture installs/keys/shortcuts used; fake malicious exe never launched.
  Owner keys/share/profiles/sign-ins/files/firewall left alone; no publishing or push.
  Native save/launcher fixtures can leave fixture names in Windows Recent items;
  no owner Recent items were cleared. Real SMB/device/passphrase/manual gates NOT RUN.
  Recheck Git at the next session; this handoff is included in the ensuing docs commit.

## 2026-10-23 — Claude Code: U5 owner steps 1–2 done; release 0.1.0 built

- Owner ran the firewall cleanup (12 rules removed; read-only check: 0 left for the
  project folder), created `C:\VoidHorizonUpdates` and ran `npm run release:keygen`
  (fingerprint `8bdd7bddb7f3ddc139dcbfacd578a95d167ba4eb1e36171a8c788fa25eb0a6ea`, private
  key encrypted in `%APPDATA%\VOID HORIZON Release Signing`). **Folder not yet shared**
  (`Get-SmbShare` finds none); build PC name `DESKTOP-HOME`.
- Committed `assets/update/release-public-key.pem`; version 0.1.0 via
  `tools/patches/release_0_1_0_version.py` (package.json + lockfile root; `npm ci --dry-run` OK).
- PASS: typecheck, lint, build, units 271/271; `release-0-1-0` production + fixture package
  gate **73/73** (74 modules, 13 curated assets incl. the key; bundled fingerprint matches);
  exe SHA-256 `E75DBB7BD095F5EC6933FB5D96A806A8E0311E5F081614ABA6FF49D111B1F219`.
- Next (owner): share the folder (Everyone: Read), `npm run release:publish -- --build-label=release-0-1-0 --share="C:\VoidHorizonUpdates"`,
  then `install.ps1` from `\\DESKTOP-HOME\VoidHorizonUpdates` on each device. Real share,
  publish prompt and installer prompts are NOT RUN until then. Next free BUG-096.

## 2026-10-23 — Claude Code: updater U4 (end to end on real packages), BUG-095

- Branch `main`, incoming `0a3f842` (U3). Patches `tools/patches/updates_u4_e2e.py`
  (test-only `--out-dir/--version/--release-key` for package-windows; restarts keep an
  explicit `--user-data-dir` via helper `-UserDataDir`) and `updates_u4_helper_launch.py`
  (BUG-095). All twelve updater patches replay as no-ops. New `test/e2e-update/run.ts`,
  npm `test:e2e-update` (separate from `npm test`).
- **BUG-095 new, Verified/Closed:** a detached powershell.exe never ran the restart helper,
  so Restart would only quit. Exported `launchHelper` uses a synchronous trampoline.
- Two earlier E2E failures are explained, not product faults: run 2 — the owner closed the
  test window (owner confirmed); run 1/3 — BUG-095 (no helper log; browser exited code 0).
  The test now keeps evidence in `test-results/e2e-update-evidence` on failure.
- PASS: full `npm test` before the fix **816/816 executed** (271 unit + 545 native; real
  clipboard **NOT RUN**, `VOID_HORIZON_SKIP_CLIPBOARD=1`, owner at the PC), log
  `test-results/u3-full-npm-test.log`; after the fix: typecheck, lint, units 271/271,
  `test:app-update` 7/7, `test:update-helper` 6/6, `test:install` 7/7,
  `test:e2e-update` **6/6**; fresh `updater-2026-10-23` package gate **73/73**, SHA-256
  `5855C6F8B3FE4704C667F11360F1863911B8612D136C58F7AB23BCF13699B864`. That package has no
  release key yet (About says it cannot verify updates); it is a verification build, not
  the release.
- Owner still to do: firewall cleanup (`scripts/remove-old-firewall-rules.ps1 -Remove`,
  admin); U5 in `docs/UPDATES.md` (create the share, `release:keygen`, then an agent
  commits the key and builds `release-0-1-0`; owner publishes and installs). Electron 45
  (still no 45.0.x) ships afterwards as the first real update. Next free **BUG-096**.

## 2026-10-23 — Claude Code: updater U3 (in-app updates, restart helper)

- New `src/main/update/{install-config,share-ops,share-worker,app-updater,setup}.ts`,
  `scripts/update-helper.ps1`, tests `test/app-update/{helper,run}.ts`, units
  `update-install-config`/`update-share-ops`. Existing files changed only through
  `tools/patches/updates_u3_{shared_types,wiring,ui,packaging,fixture_node,test_chain,about_accessibility}.py`;
  all ten updater patches replay as no-ops.
- Behaviour: brand label opens **About VOID HORIZON**; normal window only; commands need
  the open panel; checks opt-in via install.json; utility process (killable, 45 s check /
  60 s idle download); Restart/rollback via native confirm when audio or private windows;
  helper spawned at `will-quit` with absolute Windows PowerShell path. Packaged gate gains
  one check (helper byte-match; 72 → 73 expected); accessibility 17 → 18 per scale and the
  open-bugs focus regex updated with it.
- PASS: typecheck, lint, build; units **271/271**; `test:install` 7/7, `test:update-helper`
  6/6, `test:app-update` 7/7, `test:shell` 29/29, `test:accessibility` 90/90. Full `npm test`
  and package gate NOT RUN yet (U4 runs them with real packages). Next free BUG-095.

## 2026-10-23 — Claude Code: updater U2 (install from share)

- New `scripts/install-from-share.ps1` (publish copies it to the share as `install.ps1`),
  shared `test/update/fixtures.ts`, `test/install/run.ts`; npm `test:install` added to
  `npm test` (`tools/patches/updates_u2_install_suite.py`); release test moved to the
  shared fixtures (`updates_u2_shared_fixtures.py`). All four updater patches replay clean.
- Findings fixed during development: shortcuts report long names (8.3 TEMP mismatch;
  junction path itself is kept — scratchpad probe), and PowerShell passes `$null` to
  `File.Replace` as `""` (use `[NullString]::Value`).
- PASS: typecheck, lint, units 263/263, `test:install` **7/7**, TEMP left empty.
  Full `npm test` not rerun for this milestone (no app source change yet).
- Next: U3 in-app updater (utility process, Updates panel, restart helper, rollback).

## 2026-10-23 — Claude Code: updater U1 (signed manifests, keygen, publish)

- Branch `main`, incoming `fa2cb2b` (design). Order agreed with the owner: the updater
  is built now on 44.9.3, and the Electron 45 migration (still no 45.0.x) ships later as
  the first real update through it. Design: `docs/UPDATES.md`.
- New: `src/main/update/manifest.ts` (Ed25519 verify before parse, exact/bounded fields,
  safe relative paths, strictly-newer versions), `scripts/release-common.mjs`,
  `release-keygen.mjs` (passphrase-encrypted PKCS#8 key in
  `%APPDATA%\VOID HORIZON Release Signing`, public key to `assets/update/`),
  `release-publish.mjs` (package metadata from `app.asar`, bundled key must match,
  share re-hash, temp+rename). npm `release:keygen`/`release:publish` via
  `tools/patches/updates_u1_release_scripts.py` (replays clean).
- PASS: typecheck, lint, build; units **263/263** (8 new). No key generated yet: the
  owner runs `npm run release:keygen` in U5. Interactive hidden prompt NOT RUN.
- Next: U2 `scripts/install-from-share.ps1` + junction layout, then U3 in-app updater.

## 2026-10-23 — Claude Code: BUG-056/058 owner acceptance; firewall cleanup script

- Branch `main`, incoming `c5270fb` (clean). Owner ran the RC-CHECKLIST procedure on
  `prerelease-2026-10-21` with the normal profile after a guarded backup: Runs 1–3
  "no cache errors" (stderr logs 0 bytes), and "everything looks good! Nothing is
  different with the browser when opening it up". Positive control (throwaway TEMP
  profile, pre-fix `youtube-xhr-2026-10-11`, script kept in session scratchpad only)
  captured `Unable to move the cache: Access is denied. (0x5)` on its secondary launch,
  so the capture method works. **BUG-056/058 Verified/Closed**; gate metadata via
  `tools/patches/open_bug_owner_reopen_status.py` (2 hunks; replay = 0 applied).
  Typecheck/lint/build PASS, `open-bug-gates` units 2/2.
- New `scripts/remove-old-firewall-rules.ps1`: preview lists the 12 Public inbound Allow
  rules (TCP+UDP × 6 pre-fix programs under the project folder); `-Remove` refuses
  without administrator rights (verified) and only matches program paths inside the
  project. The owner runs the removal; agents do not change firewall settings.
- Owner decisions: app updates come from a **share on the home network** (no GitHub,
  no cloud) and are verified with **our own free signing key**. Design next in
  `docs/UPDATES.md`. Open bugs: BUG-021 Blocked, BUG-065 Investigating; next free BUG-095.

## 2026-10-23 — Claude Code: review of Codex `167cdae`/`182792e`; owner steps clarified

- Branch `main`, incoming `182792e` (clean). Reviewed Codex's open-bug suite and docs;
  evidence files exist (`test-results/open-bugs-uIbNeB/report.json`: 20 PASS, 0 FAIL,
  0 NOT RUN, runtime 44.9.3, candidate hash `1931fa2a…185f`). Rerun here: typecheck,
  lint, build PASS; `npm run test:unit` **255/255**. Full `npm test` not rerun (docs only).
- Read-only `Get-NetFirewallApplicationFilter`: Allow rules exist only for the six
  pre-fix paths listed in BUG-058 (dev `electron.exe`, `0.0.1`, `fixture`, `rc-b4ee3bf`,
  two Oct 11–12 `-fixture` builds); none for any later build, including
  `prerelease-2026-10-21`. Consistent with no prompt since the fix; not the owner's
  visual observation, so BUG-058 status unchanged. No rule changed.
- Docs fixed: `PROFILE-BACKUP.md` step 4 pointed at the old `youtube-xhr-2026-10-11`
  build; `RC-CHECKLIST.md` "Still to do (owner)" still listed M5 (now gate-covered) and
  had no exact steps. It now has a numbered BUG-056/058 procedure with stderr capture.
- `npm view electron`: 45-x-y still **45.0.0**. Owner-visible remaining work: the
  BUG-056/058 procedure; then Electron 45 when 45.0.x exists; the two update-delivery
  answers (feed location, verification method) are still unanswered. Next free BUG-095.

## 2026-10-23 — Final Codex verification and owner acceptance

- Implementation HEAD **`167cdae`**, branch `main`; incoming tree had no user edits.
  This entry, final test results and BUG-041 disposition text ship in the ensuing
  docs/acceptance commit. No app source, dependency pins or candidates changed.
- **Final PASS:** `npm test`, exit 0, **787/787** (255 unit + 532 native), real
  clipboard 12/12 restored; five accessibility scales 85/85, HTTPS 14/14, startup
  7/7 with zero cache errors, sockets 2/2, launcher 6/6. Full log
  `test-results/open-bugs-full-source.log`. Separate open-bug suite **20/20**,
  package **72/72**; evidence/scopes in `docs/OPEN-BUG-GATES.md`.
- Owner answered **"Accept the harness attribution"** for BUG-041 after reviewing
  the controlled activation-loss/emulation result. BUG-041 now Verified/Closed;
  metadata-only patch `open_bug_acceptance_status.py` replays clean. BUG-064/071
  already close via authorized substitute fixtures; BUG-083 advisory withdrawn.
- **Four remaining:** BUG-021 upstream Blocked; BUG-065 Investigating (no recurrence
  in ten new repeats; improved ID/lifecycle trace retained); BUG-056/058 Fixed —
  awaiting the original normal-profile reopen/first-launch prompt observations.
  Owner explicitly says they have **not checked both on this build**. No manual
  PASS inferred. No new product defect; next free **BUG-095**.
- **Next concrete step:** at a convenient owner stop, use existing
  `prerelease-2026-10-21` normally, reopen and launch again while running; record
  zero cache-access errors, retained saved state and whether first launch showed a
  Firewall prompt. Preserve owner data; do not reset/repair caches speculatively.
  Electron remains exactly **44.9.3** until the agreed 45.0.x point release exists
  (live tags still 45.0.0 only). Then review breaks, migrate, rerun full source plus
  these gates and build a newly labeled package for the broader M1–M13 acceptance.
  Installer/feed/signing/opt-in personal multi-device app updates follow that work.
- Local-only commits; nothing pushed. Fixture-only tests, no owner profile,
  credential, account, firewall or display-setting access/change. Recent items may
  contain native Save As fixture names; none were deleted. Recheck Git at startup.

## 2026-10-23 — Codex: owner-approved remaining-bug acceptance suite

- Branch `main`, incoming `dd9fc27`, clean; repository-local identity already
  matches `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`. Windows 11 x64, Node
  24.19.0 / npm 11.17.0 / Python 3.15.1; exact Electron 44.9.3 pin unchanged.
  No incoming user edits. This entry accompanies the suite implementation commit;
  its hash and the full source regression go in the ensuing docs commit.
- Owner clarified **personal browser on own devices**; no profile sync/public
  publishing implied. Owner approved remaining-bug tests and a live advisory
  lookup. Original popup/attachment sites are forgotten; owner explicitly accepted
  another site or a suite instead. This authorizes the deterministic fixtures.
- Added `npm run test:open-bugs -- --build-label=prerelease-2026-10-21 --repeat=10`:
  serial source/production startup, idle listener snapshot, real Save As Yes/No/
  Cancel, Ask-off blob/ZoneId, save recovery, scripted popup, controlled focus,
  permissions, lifecycle stress, fullscreen denial, package archive/runtime gate.
  Unique retained logs/report; nonzero exits/timeouts/missing fresh markers fail;
  failure stops subsequent GUI gates and records NOT RUN. Optional label omitted
  means source only; repeats 1–50. `test:open-bugs:native` is the focused native case.
- Native test uses **unstubbed English Windows 11 dialogs**, exact PID-scoped
  Win32 controls and marked disposable TEMP existing-file targets. No global keys,
  clipboard or owner file. Windows DirectUI Yes/No controls here have ID 0; UIA
  patterns were unavailable, so native control messages replaced that trial driver.
  Windows short/long TEMP names are compared by realpath. OS Recent items may
  contain fixture names; none are deleted. Original audio/document remain alive.
- `test/open-bugs/focus.ts` proves the proposed BUG-041 activation mechanism with
  a true negative (outline lost; same control/geometry), then emulation restoring
  the ring while still inactive. `test/beforeunload/run.ts` now captures tab/wc/owner
  IDs, input, navigation and renderer-loss/destruction before arming. No product
  lifecycle change, timeout relaxation, forced media resume or swallowed failure.
- **PASS:** typecheck/lint/build; new plan units 2/2; open-bug gates **20/20**;
  native 4/4, recovery 22/22, shell 29/29, focus control + accessibility 17/17,
  ten beforeunload runs (240 immediate Stay/Leave cycles plus other checks), media
  13/13; package **72/72**, all 68 modules + 12 assets match. Evidence in
  `docs/OPEN-BUG-GATES.md`, `test-results/open-bugs-uIbNeB/report.json`.
  Candidate SHA-256 stays `1931FA2A…185F`; no new package needed (no app changes).
- **Advisory:** approved live `npm audit --json` exits 0, zero advisories.
  GHSA-hp3w-g68c-fv3c was withdrawn October 22 (verified on GitHub); BUG-083
  closed, packaged CLI closure exclusions retained. BUG-064/071 closed using the
  authorized substitute fixtures; fixes remain `66d7b34` / `347046a`.
- **Remaining five:** BUG-021 upstream Blocked; BUG-065 Investigating (no recurrence;
  original cause unknown); BUG-041 attribution, BUG-056 original-profile reopen,
  BUG-058 first-launch prompt observation retain their original acceptance limits.
  No new product defect; next free **BUG-095**. Broader M1–M13 manual acceptance
  remains separate; no account/site/owner-profile proof inferred from fixtures.
- Baseline first hit sandbox `spawn EPERM`; approved rerun was interrupted during
  the user's continue turn after private 12/12, so no full baseline PASS claimed.
  New helper development failures were driver/control/path issues, not app bugs.
  Full `npm test` is the next verification step for this test-only milestone.
- **Runtime next:** public npm tags + official release list still show latest
  45.0.0, 44-x-y 44.9.3, no 45.0.x point release. Preserve the recorded wait decision.
  Once available: review 45 breaks, pin/clean-install/build, run full source,
  `test:open-bugs`, fresh package gate and Windows manual gates. Existing screen
  capture denial is tested; do not grant `display-capture` on media grants. Review
  preloads and ASAR fd/stat behavior. Installer/feed/signing/opt-in updates follow.
- All fixtures are disposable; owner profiles/sign-ins/files/firewall/OS settings
  untouched. Nothing pushed. Recheck Git; do not replay historical patch scripts.

## 2026-10-23 — Claude Code: owner decision on runtime and app updates

- Branch `main`, incoming `5efc180` (clean); local identity verified. Inspection plus this
  docs entry only; no source, package or candidate change. Tests not rerun (nothing shipped
  changed). `npm view electron dist-tags`: 44-x-y **44.9.3** (pinned), latest **45.0.0**,
  still no 45.0.x point release.
- **Owner decision:** VOID HORIZON is a personal browser installed on the owner's several
  devices (not public distribution). Owner wants app auto-updates and agreed this order:
  1. Owner's remaining short gates on `prerelease-2026-10-21` (below).
  2. Electron 45 migration once a 45.0.x point release exists.
  3. Hosting/signing/license decisions for multi-device delivery.
  4. Installer plus signed, opt-in app updates.
- **Step 1 (owner, short list):** BUG-056 (normal launch twice, no cache errors, state kept),
  M2 (first launch shows no prompt), M5 remainder (Ask off, `Zone.Identifier` ZoneId=3,
  claude.ai attachment), BUG-064 (Save As onto an existing file), BUG-071 (the original
  site's scripted popup shows `about:blank`, not "New tab"), BUG-041 (accept or reject the
  harness attribution). The full M1–M13 pass moves to the Electron 45 candidate to avoid
  doing it twice; earlier passes keep their own build scope.
- **Electron 45 static review** (breaking-changes page, read 2026-10-23): no use of the
  removed sandboxed-preload shims (`Buffer`, `setImmediate`, `events`/`timers`/`url`) in our
  preloads or `@ghostery/adblocker-electron-preload` dist; `nodeIntegrationInSubFrames:
  false`; no `safeStorage`/`contentTracing`. Action item: screen capture now reaches
  `setPermissionRequestHandler` as `display-capture` (was `media`); `src/main/permissions.ts`
  default-denies unknown permissions, so it fails closed, but add a check and decide on an
  explicit prompt. Also check the ASAR fd/`fs.stat` symlink change against packaged reads.
- **Step 4 notes:** today's `@electron/packager` folder build cannot self-update. Needs an
  installer format (Squirrel.Windows built-in `autoUpdater`, or NSIS + `electron-updater`),
  a feed host the owner chooses (no public repo implied), verified update integrity (signing
  or a pinned app-side signature check), opt-in disclosed checks, and apply-on-user-restart
  only (Audio is King). Profiles stay per device; this is not profile sync (AGENTS rule 8).
- Open bugs unchanged; next free **BUG-095**. Nothing pushed.

## 2026-10-21 — Claude Code: catch-up on Python 3.15.1; patch replay guards

- Branch `main`, incoming `3464b02` (clean); local identity verified. Toolchain: Node
  24.19.0, npm 11.17.0, Git 2.55.0, **Python 3.15.1** (owner upgrade; 3.14.7 still
  installed). Baseline: build/typecheck/lint PASS, `npm run test:unit` **253/253**.
- Runtime recheck: `npm view electron dist-tags` → 44-x-y still **44.9.3** (pinned),
  latest 45.0.0 (no 45.0.x yet; adoption stays a separate migration). `npm outdated`:
  only majors plus eslint 10.13.0/typescript-eslint 8.72.0 (dev, not shipped). `npm audit`:
  same 3 moderate BUG-083 nodes, 0 high/critical. No dependency change.
- **Python 3.15 impact: none.** Python is used only by `tools/patches/*.py`,
  `tools/update_baseline.py` and `tools/import_notices.py` (not by `npm test`); all use
  explicit UTF-8/byte I/O. A replay of all 202 patch scripts in a throwaway clone
  (scratchpad harness, `-W default`, capture scripts excluded) gives **0 differences**
  between 3.15.1 and 3.14.7 and no warnings. `update_baseline.py` was not run (network).
- **Tooling hazard found (not a product bug, no tracker ID):** five scripts silently
  re-inserted code when replayed on today's tree. Worst: `BUG-089_text_editing.py` added
  a second `TextEditing` and a duplicate `onContents` key to `browser-shell.ts`; also
  `share-02_test_chain`/`phase3g_performance` (duplicate npm keys, second `test:share`),
  `BUG-040_saved_permission_review`/`permission_accessibility` (duplicate checks). Fixed by
  `tools/patches/replay_guards_2026_10_21.py`: `patchlib.already_applied(name, markers)`
  plus a marker guard in each. Rerun with the guarded scripts: 134 clean no-ops, **no
  script writes anything**; the rest abort before writing (`phase1a.py` via assert).
  The "replay only the script at hand" rule still applies.
- No product source, package or candidate change: `prerelease-2026-10-21` (72/72,
  SHA-256 `1931FA2A…185F`) stays current. Full `npm test`/packaged gates not rerun (no
  shipped code changed). Open bugs unchanged; next free **BUG-095**. Nothing pushed.
- Next: owner RC manual checks M1–M13 on the current candidate plus BUG-056/058/064/071
  gates; Electron 45 migration once a 45.0.x point release exists.

## 2026-10-21 — Final pre-release fixing record

- Implementation HEAD **`0ad034a`** on `main`: Electron 44.9.3, BUG-094 verified closed,
  BUG-066 closed (environmental, harness proves cause). Source 785/785, package
  `prerelease-2026-10-21` 72/72, soak PASS. Only this entry and the tracker's fixing
  hashes enter the ensuing docs commit. Nothing pushed; next free BUG-095.

## 2026-10-21 — Claude Code: automated pre-release work (Electron 44.9.3, BUG-094, BUG-066)

- Branch `main`, incoming `12a0a7d` (clean). Owner request: runtime/dependency recheck,
  fresh benchmarks, soak/crash recovery, BUG-065/066 investigation. This entry rides in
  the implementation commit; its hash goes in the next docs commit. Nothing pushed.
- **Runtime:** pinned Electron **44.9.3** (security backports, electron#55149) and tldts
  7.4.19 (PSL data); clean `npm ci`, `npx electron --version` v44.9.3. Electron 45.0.0
  (released today) deliberately not adopted; separate migration. Beforeunload internal
  emitter identical 44.9.0 vs 44.9.3. Audit: same 3 moderate BUG-083 nodes.
  The owner had a bare `electron.exe` image viewer (`Pictures\ClaudeCode.webp`, generic
  `Electron` profile) locking the runtime; the owner closed it. Not VOID HORIZON.
- **BUG-094 new, Verified/Closed:** crashed tabs were silent blanks. Now Crashed label,
  "Page stopped working" and Reload (F5) guidance; RED/GREEN shell check; soak asserts it.
- **BUG-066 Closed (environmental):** netlogs prove `ERR_NETWORK_CHANGED` from Windows
  IP/Wi-Fi changes (~9 min cadence here). HTTPS suite keeps a rolling netlog and reruns
  once only with proof (`scripts/retry-on-network-change.mjs`, exit 75).
  **BUG-065** stays Investigating: 50/50 repeats + 3 full runs clean.
- **Clipboard suite fixes:** Chromium "copied from" metadata formats are dropped; an
  unrestorable clipboard reports NOT RUN instead of stopping `npm test` (it did once).
- **Final gates:** typecheck/lint/build; full `npm test` **785/785** (253 unit + 532
  native, clipboard 12/12 restored, HTTPS 14/14); fresh `prerelease-2026-10-21` package
  **72/72** on 44.9.3; soak PASS; benchmarks PASS. Ledger: `docs/PRERELEASE-2026-10-21.md`.
- **Current automated candidate:**
  `release\prerelease-2026-10-21\VOID HORIZON-win32-x64\VOID HORIZON.exe`, SHA-256
  `1931FA2A7D3D636CDF635EB6CD11C2B2AB501500A58A371CD78441761BC3185F`. Older packages kept.
- New tools: `tools/soak-lifecycle.mjs`, `tools/repeat-suite.ps1`. Patches:
  `BUG-066_network_change_evidence.py`, `BUG-094_explain_crashed_tabs.py`,
  `clipboard_refusal_not_run.py` (all replay clean).
- Unresolved: BUG-021/083 Blocked; BUG-041/056/058/064/071 await original owner gates;
  BUG-065 Investigating. Next free **BUG-095**. Next: owner runs RC manual checks M1–M13
  on this exact build plus BUG-056/058/064/071 gates; then the distribution decisions.

## 2026-10-19 — Final BUG-093 fixing record

- Implementation HEAD **`119572c`** on `main`; BUG-093 verified closed (source 783/783,
  `tab-strip-2026-10-19` package 72/72). Only this entry and the tracker's fixing hash
  enter the ensuing docs commit. Nothing pushed; next free BUG-094. The next agent
  rechecks Git rather than inferring this docs commit's hash.

## 2026-10-19 — Claude Code: BUG-093 every tab can be closed

- Branch `main`, incoming `3181a0b` (clean). Owner screenshot: with many tabs the
  far-right tab is cut off and cannot be closed. This entry accompanies the BUG-093
  implementation commit; its hash goes in the next docs commit. Nothing pushed.
- **Root cause:** `src/ui/accessibility.css` (`03d892c`) set `.tab { flex-shrink: 0 }`,
  so tabs never shrank; `browser.ts` never scrolled the selected tab into view and the
  strip ignored the wheel. **Fix** (`tools/patches/BUG-093_reachable_tab_strip.py`):
  `.tab { flex: 0 1 auto }` (90 px minimum kept), selected tab `scrollIntoView` when it
  or the tab count changes, wheel scrolls `#tabs` sideways, middle-click closes a tab.
- **PASS:** `tools/tab-strip-probe.mjs` RED baseline (12/24 tabs overflow, active × hidden,
  wheel inert) → GREEN; new shell check RED first, then shell 28/28 with real mouse
  wheel, middle-click and far-right × clicks and continuing audio; typecheck/lint/build;
  full `npm test` **783/783** (252 unit + 531 native, accessibility 85/85, clipboard
  12/12 restored); fresh `tab-strip-2026-10-19` package **72/72**.
- **Current automated candidate:**
  `release\tab-strip-2026-10-19\VOID HORIZON-win32-x64\VOID HORIZON.exe`, SHA-256
  `986183C343E1C626FB7C6EB45780B34C04E27C4D8E2B3FB4ED659022B4CC439E`. Older packages kept.
- Not established: owner hands-on use, touchpad sideways gestures, high-DPI visual
  review of narrower tabs (automated accessibility scales pass). Nine older unresolved
  entries remain; next free **BUG-094**.

## 2026-10-19 — Claude Code: bookmarks open in a new tab (owner request)

- Branch `main`, incoming `88385c2` (clean). Owner: "when you goto bookmarks and pick
  one, it opens a new tab instead of writing over current tab." Feature request, not a
  defect, so no Bug Tracker ID (next free remains BUG-093). This entry rides in the commit.
- `browser-shell.ts` `bookmark-open`: if the active tab is not an untouched new tab
  (`isFreshTab`), run `new-tab` first, then the unchanged address-bar `navigate`
  (HTTPS preference, policy, Shield). Same reuse rule as a second launch (`reveal`).
  History **Open** deliberately still uses the current tab. Patch:
  `tools/patches/bookmarks_open_new_tab.py` (`--test-only` adds just the regression).
- **PASS:** new library checks RED first (`bookmark-tab-red.log`: "a bookmark opens in
  an added tab"), then library **9/9**: a new active tab opens while the current playing
  page keeps its URL, page marker (no reload) and advancing audio; an untouched new tab
  is reused. Import 15/15; typecheck/lint/build; full `npm test` **782/782** (252 unit +
  530 native, clipboard 12/12 with restore verified); fresh package
  `bookmark-tabs-2026-10-19` **72/72**, 68 modules + 12 assets match. Logs
  `test-results/bookmark-tab-*`.
- **Current automated candidate:**
  `release\bookmark-tabs-2026-10-19\VOID HORIZON-win32-x64\VOID HORIZON.exe`, SHA-256
  `A5ECDF95F18CC63BB19A354C237C177D3EDA25EB7CAF64A088B2454D0667A923`. Older packages kept.
- Owner's clipboard held a different image this run (2,054,212 bytes); backup and
  pixel-verified restore passed. Owner/manual check of the new bookmark behavior is
  NOT RUN. Nothing pushed. Next: owner tries the candidate; then the original RC gates.

## 2026-10-19 — Claude Code: owner-approved real clipboard suite

- Branch `main`, incoming `8cd2e3b` (clean). Owner approval quoted: "Add in the test
  suite to do the clipboard test. My approval". This entry rides in the ensuing commit.
- New `npm run test:clipboard` (in `npm test` after text editing): `test/clipboard/
  {guard,plan,checks,run}.ts`. It backs up first, refuses copied files/private raw
  formats/multiple items before any write (`plan.ts`, unit-tested), uses sentinels,
  and restores in `finally`, verifying text exactly and images by decoded pixels. Logs
  contain format names/sizes only. `$env:VOID_HORIZON_SKIP_CLIPBOARD = "1"` → NOT RUN.
  Gate added via `tools/patches/clipboard_suite_gate.py` (replays clean).
  `tools/clipboard-format-probe.mjs` is a read-only format/size probe.
- **PASS:** typecheck/lint/build; units **252/252**; clipboard **12/12** (Ctrl+C/X/V,
  Ctrl+Shift+V, Insert/Delete, rich HTML, menu, site copy handler, cross-origin
  frame, address bar, private, PowerShell round trips, audio, restore); skip path
  NOT RUN; full `npm test` **780/780** (252 unit + 528 native), exit 0. Ledger:
  `docs/VERIFY-CLIPBOARD-2026-10-19.md`. Logs `test-results/clipboard-*`.
- Safety notes: the first format probe ran without a temp `userData`; no files in
  `%APPDATA%\VOID HORIZON` or `%APPDATA%\Electron` changed (checked by timestamp);
  probe fixed. The owner's clipboard (a PNG) was restored after each of the 4 runs;
  Chromium re-encodes PNG bytes (size changed once, pixels identical). Two harness
  failures (fixture `const` collision; OOPIF key routing) were fixed; no product bug.
- No product source change; `page-shortcuts-2026-10-19` (72/72) stays current. The
  packaged gate does not run real-clipboard checks. Human external-editor acceptance
  remains NOT RUN. Agents running `npm test` while the owner works may set the skip
  variable; otherwise the suite briefly owns the clipboard. Next free BUG-093.

## 2026-10-19 — Final BUG-092 fixing record

- Implementation HEAD **`7564a49`** on `main`: BUG-092 verified closed; source
  766/766, `page-shortcuts-2026-10-19` package 72/72. Tree clean after that commit;
  only this entry and the tracker's fixing hash enter the ensuing docs commit. Nothing
  pushed. Nine older unresolved entries remain; next free BUG-093. The next agent
  rechecks Git rather than inferring this docs commit's hash.

## 2026-10-19 — Claude Code: audit of Codex work since `cfc3d6e`; BUG-092 fixed

- Branch `main`, incoming `8c10790`, clean at start; local Git identity verified,
  Node 24.19.0 / npm 11.17.0 / Python 3.14.7. Baseline typecheck/lint/build PASS,
  units 250/250, native text editing 10/10, blob popups 8/8, share 7/7. This entry
  accompanies the BUG-092 implementation commit; its hash goes in the next docs commit.
- **Audited:** runtime/dependency maintenance (`a111fe2`), clean links (`b993430`),
  owned blob popups (`be23e94`), text editing (`76251d0`), selection CSS (`b03a7a2`),
  launcher setup (`d1d5263`), packaging closure and their tests/docs. Blob admission,
  clean-link rules, library-only packaging and selection CSS look correct.
- **New BUG-092 Medium, Verified/Closed:** `text-editing.ts` canceled every editing
  shortcut in `before-input-event`, so websites never saw Ctrl+Z/Y/A/C/X/V, Ctrl+Shift+V/Z
  or Insert/Delete keydowns (breaks web-app undo, editor Select all, terminal Ctrl+C).
  Fix removes the keyboard hook; Chromium's native Windows key bindings run after the
  page, as in Chrome. Context menus, private disclosure and stale-target refusal unchanged.
  Patch `tools/patches/BUG-092_page_owned_edit_shortcuts.py` (28 hunks, replays clean).
- **PASS:** probe `tools/bug092-page-edit-keys-probe.mjs` RED before (page 0/11, app
  11 dispatches) / GREEN after (page 11/11, app 0, native Select all/Undo/Redo work);
  new native check RED before / GREEN after; text editing 11/11; production menu
  probe; typecheck/lint/build; full `npm test` **766/766** (250 unit + 516 native),
  exit 0; fresh `page-shortcuts-2026-10-19` package **72/72**, 68 modules + 12 assets
  match. Logs `test-results/bug092-*`. Exact ledger: `docs/VERIFY-PAGE-SHORTCUTS-2026-10-19.md`.
- **Current automated candidate:**
  `release\page-shortcuts-2026-10-19\VOID HORIZON-win32-x64\VOID HORIZON.exe`,
  SHA-256 `A0012E72CB5435825E62D7371C6EED01CE7BB03C2B3C71209E6DF4F117DB0B2C`.
  Older packages retained. README/RELEASE/RC current-candidate pointers updated.
- **Not established:** native Ctrl+C/X/V/Ctrl+Shift+V defaults after a page releases
  the key (deliberately not automated; owner clipboard untouched) and real third-party
  web apps. Owner should recheck copy/paste with an external editor on this build.
- **Tooling note (not a product bug):** four older Codex patch scripts
  (`BUG-084_packaged_runtime_guard`, `BUG-085_packaged_clean_links`,
  `BUG-087_regression_gates`, `BUG-089_editing_gates`) abort on replay with nothing
  written because later patches changed their count/script anchors. Safe, but they are
  no longer replayable; future gate-count patches should match a pattern or be guarded.
- No owner profile, clipboard, files, active media, OS settings or global Git config
  touched; nothing pushed. Nine older unresolved entries unchanged; next free **BUG-093**.
  Next: owner copy/paste recheck on this build, then the original reopen/cache/prompt
  (BUG-056/058) and Save As/Save again (BUG-064) acceptance and remaining RC gates.

## 2026-10-18 — Final launcher recovery fixing record

- Implementation HEAD **`d1d5263`**, branch `main`: BUG-091 verified closed;
  Desktop link reinstalled/metadata verified, Electron restored, pins recovered.
  Typecheck/lint/build PASS; units 250/250, viewer 26/26, launcher 6/6 PASS.
- Tree clean after implementation. Only this handoff and fixing hash in Bug Tracker
  enter the ensuing docs commit. No unrelated edits or push. Existing selection
  package remains unchanged; known BUG-083 moderate source advisory remains.
- Owner profile untouched. Double-click VOID HORIZON on Desktop. Original normal-
  profile reopen/cache, Save As/Save again and RC/manual gates remain next.
  Nine older unresolved entries remain; next free BUG-092.

## 2026-10-18 — Desktop launcher reinstalled after npm audit force cycle (BUG-091)

- Incoming `main` / `f874da3`; owner ran npm ci and audit fix --force twice.
  Dirty manifest/lockfile each only changed Mammoth 1.13.0 to ^1.13.0; no unrelated
  edits. Owner asks to restore build/Desktop launcher and provide clear instructions.
  Preserved incoming diff in ignored `launcher-recovery-owner-diff.patch`. Narrow
  Python patch restores exact reviewed pins; lockfile now matches incoming HEAD.
- Actual Desktop shortcut was present with correct target/arguments/icon, but
  `node_modules/electron/dist/electron.exe` was absent. Packaged selection build
  still exists. Electron CLI lazily installs a missing binary; direct shortcuts
  cannot. Logged **BUG-091 Low**, now **Verified/Closed**: launcher:desktop now runs
  setup:electron before build/shortcut creation. README distinguishes fresh
  installation from repairing a correct existing link. Both recovery patches
  applied and replayed unchanged. No runtime/dependency upgrade or audit suppression.
- Ran `npm ci`, `npm run setup:electron`, `npm run build`, typecheck and lint:
  **PASS**. `npm run test:unit` **250/250 PASS**, `npm run test:viewer` **26/26 PASS**
  (real DOCX/Markdown/PDF), `npm run test:launcher` **6/6 PASS** with an isolated
  profile and normal fixture window close. Final lint PASS. Source/native suites
  serialized; no rebuild while tests read output. Full source/package gates were
  not rerun; prior 765/765 and 71/71 keep their pre-recovery candidate scope.
- Actual Desktop link **reinstalled and verified** using updated
  `npm run launcher:desktop`. Existing .lnk moved to a uniquely named backup under
  ignored test-results first; report `launcher-recovery-desktop.json` records it.
  Readback confirms Desktop/VOID HORIZON.lnk targets the restored Electron executable,
  argument is exactly the quoted project, working directory is C:\Void Horizon,
  icon is the supplied .ico and executable exists. Owner profile not launched.
  One-time repair script/logs live only under test-results; no Desktop backup deletion.
- Fresh `npm audit --json`: **3 moderate, 0 high, 0 critical**. These are the known
  Mammoth/argparse/sprintf-js dependency nodes for BUG-083's upstream residual;
  source install is not advisory-free. Force changed to obsolete Mammoth and back;
  do not repeat it. Upstream sprintf-js advisory still has no patched release.
  Existing package excludes the unused CLI closure, as previously verified.
  `npm fund` is optional sponsorship information, not an installation/payment step.
- Current packaged selection executable remains intact; freshly read SHA-256
  **95340FA06B6D96D9E29A08213C03E488E8AC40E0B59B8BCDDDB2D5FE3EF162AB**.
  No package rebuilt. Product app source is unchanged; only launcher npm command,
  two patch tools and recovery docs change in this milestone. Local Git identity
  reverified; nothing pushed. Implementation hash is recorded in the ensuing docs
  commit rather than self-referencing this commit. Generated evidence stays ignored.
- No browser profile, clipboard, downloads, owner documents, active media, OS
  trust/proxy/defaults or global Git config touched. Nine older unresolved entries
  unchanged; next **BUG-092**. Owner may double-click VOID HORIZON on Desktop.
  At a convenient playback stop, close an older running build first so single-
  instance forwarding does not reuse it. Next acceptance remains original reopen/
  cache/prompt, Save As/Save again and remaining RC/manual gates.
- Fresh install when Desktop link is missing: `cd "C:\Void Horizon"`, `npm ci`,
  `npm run launcher:desktop`. Repair an existing correct shortcut after npm ci:
  `npm run setup:electron`, `npm run build`, then double-click it. Do not delete
  profiles or run audit fix --force. Logs/JSON under `launcher-recovery-*` record
  exact results. Actual owner normal-profile launch/visual acceptance is untested.

## 2026-10-18 — Final BUG-090 fixing record

- Current implementation HEAD **`b03a7a2`** on `main`; source **765/765**, fresh
  selection package **71/71**, typecheck/lint/build PASS. BUG-090 verified closed;
  nine older unresolved entries remain, next BUG-091. Nothing pushed.
- Tree was clean after implementation. Only this handoff, Bug Tracker fixing hash
  and selection ledger change in the ensuing docs commit. Candidate path/hash and
  owner clipboard acceptance boundaries remain as recorded below. No unrelated
  owner edits. The docs commit's own hash is intentionally not embedded here.
- Next: original production reopen/cache/prompt and Save As/Save again acceptance,
  followed by the remaining RC gates. Preserve owner apps/media; record observed
  results and keep untested steps separate from the supplied LibreOffice PASS.

## 2026-10-18 — BUG-090 selection repair verified; fresh Windows candidate

- Branch `main`, incoming `45dfe00` with clean tree. Owner evidence/baseline
  checkpoint **`f097aa9`** commits the reported clipboard PASS and safe selection
  reproducer. This entry is included in the ensuing implementation commit;
  fixing hash is recorded in the next docs commit. Nothing pushed.
- Owner says "Copy and paste works!" Screenshot `2026-10-18 073901` shows VOID
  HORIZON new-tab text in LibreOffice Writer. Scoped external-editor transfer PASS;
  exact running executable/hash, shortcuts, reverse transfer, rich/plain formats
  and private mode are unconfirmed. Screenshot stays in its original folder.
- Same screenshot shows toolbar labels copied with content. Logged **BUG-090 Low**,
  now **Verified/Closed**: `src/ui/browser.css` makes trusted header/fullscreen
  controls, buttons and selects unselectable, retaining native input selection.
  Welcome/panel text remains selectable; copy URLs through the address bar. Website
  and viewer contents have separate styles. No editing backend, permission, IPC,
  dependency, lockfile, network hook or schema changes.
- `tools/selection-scope-probe.mjs --probe-style` reproduces incoming native
  Ctrl+A contamination without clipboard access. New shared source/ASAR regression
  fails before CSS fix and passes after; verifies native new-tab selection excludes
  controls and address Select all/Copy/Cut/Paste survive via the safe seam.
  Initial synthetic address draft omitted an input event; corrected fixture now
  produces it like typing. Not a product defect. Two BUG-090 Python anchor patches
  applied/replayed unchanged and expected packaged native count is 52.
- Verification: `npm run typecheck`, `npm run lint`, `npm run build` PASS;
  `npm run test:text-editing` **10/10**; full `npm test` **765/765**, exit 0
  (**250 unit + 515 native**). Includes accessibility **85/85**, website/OOPIF/
  Markdown editing, stale-target refusal, private cleanup and advancing audio.
  Both `node scripts/package-windows.mjs --build-label=selection-2026-10-18`
  and same with `--fixture` PASS. Fresh
  `npm run test:packaged -- --build-label=selection-2026-10-18` **71/71 PASS**,
  exit 0; **68 app modules + 12 assets** byte-match. No source/test edits after
  frozen full build/package staging. Static packaging overlapped source tests;
  native source/package suites serialized. Logs/retained JSON: `selection-*`.
- New current automated candidate:
  `release\selection-2026-10-18\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
  SHA-256 **`95340FA06B6D96D9E29A08213C03E488E8AC40E0B59B8BCDDDB2D5FE3EF162AB`**.
  Keep whole folder; `-fixture` test-only. Older builds retained. Owner PASS does
  not establish physical selection/formats or candidate-wide acceptance for this
  newer package. Original RC/manual gates remain; no daily-driver claim.
- No owner profile, clipboard, documents, active apps/media, mail/printer or OS
  trust/proxy/defaults touched. TEMP/loopback fixtures only; clipboard methods
  blocked, defaults canceled and Copy/Cut/Paste use an in-memory seam. Native
  Select all/Undo/Redo remain real. No fresh install/audit/benchmark in this slice.
  No unrelated owner edits. Intended source/tests/patches and current docs only;
  generated artifacts stay ignored.
- Nine older unresolved entries remain: BUG-021/083 Blocked, BUG-065/066
  Investigating (no recurrence), BUG-041/056/058/064/071 original owner verification
  gates. Next free **BUG-091**. Next concrete checks: at a convenient playback stop,
  normal production reopen with retained state/no cache errors or unexpected launch
  prompt (BUG-056/058), then original failed Save As/Save again with retained bytes
  and cancel safety (BUG-064), plus remaining M5/RC checks. Record observations,
  not inferred passes. Native clipboard formats, physical menu/DPI and source-site
  popup label acceptance retain their separate scope. See
  `docs/VERIFY-SELECTION-2026-10-18.md` and `docs/RC-CHECKLIST.md`.

## 2026-10-18 — Owner clipboard PASS; BUG-090 selection polish underway

- Incoming `main` / `45dfe00`, clean tree; local Git identity/toolchain/pins checked.
  Owner says "Copy and paste works!" and supplies `Screenshot 2026-10-18 073901.png`:
  VOID HORIZON new-tab text appears in LibreOffice Writer. Record a scoped external-
  editor copy/paste PASS; exact running executable/hash, reverse direction, input
  method, formats/private mode are not established. Screenshot stays in its original
  folder, not copied into repository. No clipboard or live owner app was touched.
- Screenshot also reveals copied browser toolbar labels. Logged **BUG-090 Low,
  Investigating**; next **BUG-091**. New TEMP-only `tools/selection-scope-probe.mjs`
  reproduces via native Ctrl+A with clipboard methods blocked. Its temporary CSS
  control removes toolbar labels while preserving welcome text. Incoming typecheck
  PASS (`test-results/selection-baseline-typecheck.log`). Next: scoped control
  selection styles, native content/input regression, full source and fresh package.
- This checkpoint records owner evidence/baseline only. No production change yet.
  Older nine unresolved entries and remaining RC gates retain their scope. Original
  clipboard formats/physical menu/DPI gates remain; test seams are not manual passes.

## 2026-10-18 — Final BUG-089 fixing record

- Current implementation HEAD **`76251d0`** on `main`; source **764/764** and new
  text-editing Windows package **70/70 PASS**, typecheck/lint/build PASS. BUG-089
  verified closed for the missing menu; next BUG-090. Nothing pushed.
- Tree was clean after that implementation commit. Only this handoff, the fixing
  hash in Bug Tracker and the editing verification ledger change in the ensuing
  docs commit. No unrelated owner edits; candidate bytes/hash remain unchanged.
  The next agent rechecks Git rather than inferring the docs commit's own hash.
- Real Windows clipboard transfers/formats and physical menu/DPI/Narrator checks
  remain manual acceptance, followed by the older RC gates. See the milestone
  below and `docs/VERIFY-TEXT-EDITING-2026-10-18.md` for exact boundaries and build.

## 2026-10-18 — Native text editing delivered; BUG-089 verified closed

- Branch `main`; incoming implementation/docs HEAD `17cee09`, clean at start.
  Baseline checkpoint **`bf3ddcc`** records the missing menu before the feature
  milestone. This handoff is included in the ensuing implementation commit;
  fixing hash is recorded in the next docs commit. Nothing pushed.
- `src/main/text-edit-policy.ts` and `text-editing.ts` add static native editing
  menus, exact Ctrl+C/X/V/A/Z/Y, Ctrl+Shift+V/Z and Insert/Delete alternatives.
  BrowserShell/TabManager attach one controller to trusted UI and adopted contents.
  Context flags control menu enabled state; live owned focused frame/root/URL and
  active-tab checks refuse stale commands. Navigation, tab switch, crash, contents
  or owner destruction dismiss pending actions and detach handlers. No clipboard
  polling/storage/page bridge/IPC privilege or new network hooks. Private menus
  and indicator tooltip disclose the shared Windows clipboard.
- Verification: baseline repro retained; `npm run build`, `npm run typecheck`,
  `npm run lint` PASS. Focused unit command (`node --test` on the two new compiled
  unit files) **5/5**; `npm run test:text-editing` **9/9**. Complete `npm test`
  **764/764**, exit 0 (**250 unit + 514 native**). Serialized native suites include
  background audio, private isolation, cross-origin right-click, native context
  flags and actual Select all/Undo/Redo. Copy/Cut/Paste use a main-only in-memory
  seam plus global throwing native clipboard guards/canceled clipboard defaults.
- Additional `node node_modules/electron/cli.js tools/text-editing-native-menu.mjs`
  PASS: production backend/real menus show/close twice, native Copy/Paste methods
  bind correctly to spies, dismissed callbacks refuse action, and owner destruction
  closes the menu. No physical menu selection or OS clipboard data round trip.
  Initial early-input timeout fixed by waiting for fixture load/focus; not a product
  defect. Final lint after adding this probe PASS. The two new source/gate Python
  patches were run twice and replayed unchanged; both probes are standalone tools.
- Both `node scripts/package-windows.mjs --build-label=text-editing-2026-10-18`
  and the same with `--fixture` PASS. Frozen compiled source unchanged during full
  run/package staging. `npm run test:packaged -- --build-label=text-editing-2026-10-18`
  **70/70 PASS**, exit 0: **68 app modules + 12 assets** match; fuses/notices,
  protection, ASAR conversion, production startup/cookies, downloads/media/private
  gates pass. Logs/retained JSON under `test-results/text-editing-*`; prior BUG-087
  package JSON retained separately. Native source/package suites were serialized.
- Current automated candidate:
  `release\text-editing-2026-10-18\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
  SHA-256 **`FC4D4CC9A2BDAC91A86A3E883024900CEF40CF455E092F1EC62B8FD29A3EF8BE`**.
  Keep whole folder; `-fixture` test-only. Older candidates and owner-accepted
  `doc-toolbar-2026-10-15` preserved. No dependencies/lockfile changes, fresh install,
  runtime audit or benchmarks in this milestone. Existing source advisory remains.
- BUG-089 verified closed for missing menus; next **BUG-090**. Nine older unresolved
  entries remain: BUG-021/083 Blocked, BUG-065/066 Investigating (no recurrence),
  BUG-041/056/058/064/071 retain their original owner verification gates. No fresh
  owner/manual acceptance or daily-driver recommendation is inferred.
- Owner files/profile/clipboard, active browsers, mail/printer and OS trust/proxy/
  defaults untouched. TEMP profiles/loopback only. No unrelated owner edits; intended
  source/tests/patch tools and README/tracker/architecture/release/RC/plan/evidence/
  handoff documents make up this milestone. Generated packages/logs stay ignored.
- Next concrete task: use the current production candidate with a disposable
  profile and harmless owner-chosen text to validate transfers to/from an external
  Windows editor, rich/plain formats, password/readonly and focused child fields,
  physical mouse/keyboard menu selection/placement and DPI/Narrator. Record PASS,
  FAIL or NOT RUN in the editing/RC ledgers. Direct PDF-plugin copying and arbitrary
  custom editors remain unverified. Then resume the older RC/manual gates before
  expanding office formats. Exact evidence: `docs/VERIFY-TEXT-EDITING-2026-10-18.md`;
  remaining scope: `docs/PLAN-TEXT-EDITING.md`.

## 2026-10-18 — BUG-089 baseline checkpoint; text-editing gates running

- Incoming `main` / `17cee09`, clean at start. Reproduced missing editing context
  menus as BUG-089: zero app handlers despite a native editable keyboard-menu event.
  Native Ctrl+A works; baseline canceled clipboard keys, so it does not claim native
  Ctrl+C/X/V were broken. Next free **BUG-090**. Safe baseline probe supplies a
  no-op clipboard backend when replayed after the new controller exists.
- This focused checkpoint commits only the bug record, baseline probe and handoff.
  Intended editing code/tests/docs remain dirty: native control dispatch, owned
  frame/menu lifetime, private disclosure, five unit and nine native focused checks
  PASS; typecheck/lint/build PASS. Full source gate is currently running and new
  production/fixture artifacts are staged. Complete the full and ASAR gates before
  closing BUG-089 or naming the new candidate current. No unrelated owner edits.
- Main-only in-memory clipboard/menu seams and throwing native clipboard guards
  preserve the owner's OS clipboard. No owner profile/files, real printer/mail or
  OS settings touched. Detailed evidence is being written to
  `docs/VERIFY-TEXT-EDITING-2026-10-18.md`; original manual acceptance remains distinct.

## 2026-10-18 — Final BUG-087 fixing record

- `main` implementation HEAD **`be23e94`**: BUG-087 verified closed, source
  **750/750**, blob-popup Windows candidate **61/61**, typecheck/lint/build PASS.
  Text editing plan committed separately as **`80f0498`**. Nothing pushed.
- Tree was clean after the implementation commit. Only this handoff, BUG-087's
  fixing-hash/evidence-path record and its verification ledger change in the
  ensuing docs commit; no unrelated owner edits. Candidate path/hash, exact
  commands and safety/manual boundaries remain in the milestone below.
- Nine unresolved bugs, next ID **BUG-089**. Text copy/cut/paste is planned next,
  with current-behavior reproduction and stubbed clipboard tests first. Original
  owner/RC gates remain open. No suite running or new owner/manual acceptance.
  The next agent rechecks Git; this entry is included in the ensuing docs commit.

## 2026-10-18 — BUG-087 verified; text copy/paste planned

- Branch `main`; incoming code/docs `8554f68`, text editing plan committed during
  this work as **`80f0498`**. This entry accompanies the ensuing BUG-087
  implementation commit; fixing hash is recorded in the following docs commit.
  All dirty files belong to this milestone; no unrelated owner edits or push.
- **Fix:** new `src/main/blob-popup.ts` defers blob adoption/showing until the
  first cancellable native navigation. Exact target/session, unchanged opener top
  frame, live owned initiating frame and matching blob origin are required.
  `TabManager` consumes one app gesture, caps pending candidates at eight and
  applies hardened preferences before creation. Five-second deadline, failure/
  owner/opener cleanup and deferred close bound temporary contents. No internal
  production hook, referrer guess, page bridge or sandbox/TLS relaxation.
- Chromium suppresses `guest.opener` for child-site blobs, so that supported
  property alone did not solve attribution. The native navigation initiator works
  even with noopener/noreferrer. Chromium's own WindowProxy suppression remains.
  Discovery spike uses an internal event only in its isolated fixture; production
  uses supported APIs. Source and evidence in
  [BUG-087 verification](docs/VERIFY-BLOB-POPUPS-2026-10-18.md).
- **PASS:** baseline typecheck and new-runtime RED reproduction; repaired original
  top/child probe GREEN; five policy/lifecycle units; focused native blob **8/8**;
  `npm run typecheck`, `npm run lint`, `npm run build`; complete approved `npm test`
  **750/750** (245 unit + 505 native), exit0. PDF22/22, viewer26/26, media13/13,
  Save As22/22, blob8/8, accessibility85/85, HTTPS14/14, startup7/7 zero cache errors,
  sockets2/2 zero idle endpoints, launcher6/6. Logs `test-results/bug087-*`.
  Both Python patch scripts replay unchanged. Initial spike/foreign-refusal wait
  errors were corrected fixture issues, not new product defects.
- Shared native/ASAR checks cover actual top/child/noopener documents, first-request
  blocking and isolation, Chromium foreign-blob refusals and separate actual native
  cancellation of a same-origin frame from another view before blob scripts,
  opaque/gesture denial, repeated teardown, private disposal and advancing audio.
  Tests use synthetic input plus frame-local gesture dispatch; no physical click
  or original owner-site/direct child-PDF acceptance is inferred.
- **New package PASS:** static production/fixture builds and
  `npm run test:packaged -- --build-label=blob-popups-2026-10-18` **61/61**, exit0.
  All **66 modules +12 assets** match; actual runtime Electron44.9.0 / Chromium
  152.0.7977.167 / Node24.22.0 verified. Fuses/notices, advisory closure exclusion,
  production startup/cookies, ASAR workers/PDF/blob checks, private five-backend
  cleanup, download bytes/ZoneId and advancing audio pass. Raw JSON retained as
  `bug087-packaged-results.json`; preceding result retained as `bug085-packaged-results.json`.
  Static packaging overlapped source tests; all GUI suites ran sequentially.
- **Current automated candidate:**
  `release\blob-popups-2026-10-18\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
  SHA-256 `216DDF3B632950D8E8AD2CC8543D7BB4A3CC8CC90C372E74DA91334C90ADC2CC`.
  Keep complete folder; `-fixture` test-only. Prior clean-links/maintenance/owner-
  accepted toolbar packages retained. No suite left running at this milestone.
- BUG-087 verified closed. **Nine unresolved**: BUG-021 upstream Blocked;
  BUG-041/056/058/064/071 awaiting original owner gates; BUG-065/066 Investigating
  (no new recurrence); BUG-083 upstream source-install advisory Blocked, packaged
  mitigation verified in `a111fe2`. **Next free ID BUG-089.** No dependency changes
  or new advisory/currentness audit, clean install or benchmark in this slice.
- **Next planned feature:** [text editing](docs/PLAN-TEXT-EDITING.md). First reproduce
  actual existing shortcuts/context menus, then implement focused selected-text
  copy/cut/paste, native menus and correct owned field/frame targeting; keep explicit
  clipboard actions separate from origin-granted website reads. Use stubbed automated
  clipboard/edit seams, source/ASAR/accessibility/media checks and later explicit
  owner Windows round trips. The plan is delivered; clipboard controls are not
  implemented by this milestone. Original owner/RC gates still precede any release/
  daily-driver recommendation.
- Safety: disposable TEMP profiles/files and loopback only; no real owner clipboard,
  profile, files, mail/printer/active browser, OS trust/proxy/defaults or global Git
  config touched. No owner/manual acceptance, physical sleep/DRM/printer/input,
  real clipboard/mail, fresh-runtime performance or Brave comparison claimed.

## 2026-10-18 — Text editing plan checkpoint; BUG-087 verification running

- Owner requested tackling BUG-087 and planning real text copy/paste. Added
  [PLAN-TEXT-EDITING](docs/PLAN-TEXT-EDITING.md) and its README roadmap entry:
  shortcuts, native context menus, focused owned frames/fields, plain-text option,
  permission/privacy boundaries, stubbed automated and real Windows acceptance.
  This is planned text editing, not an implemented clipboard milestone.
- Incoming `main` HEAD `8554f68`; this focused planning commit contains these
  three docs only. Intended BUG-087 code/tests remain dirty and the full source
  gate is running after focused units/native checks passed. No owner edits.
  Continue verification and update the candidate/bug/fixing records before closing
  BUG-087. No real clipboard, mail, printer or owner profile has been touched.

## 2026-10-18 — Final fixing records and handoff

- `main` implementation HEAD **`b993430`** closes BUG-085; prior maintenance is
  **`a111fe2`** (BUG-084/088 closed, BUG-083 packaged mitigation). Both milestones
  are committed locally; nothing pushed. Tree was clean after the implementation
  commit. Only this handoff, BUG-085's fixing-hash record and its verification
  ledger change for the ensuing docs commit; no unrelated owner edits.
- Final source **737/737**, new clean-links Windows package **53/53**, typecheck/
  lint/build PASS. Candidate path/hash, exact commands, retained older packages,
  safety and evidence boundaries are in the milestone below. No suite left running.
- Ten unresolved entries, next free **BUG-089**. Next: safe BUG-087 initiating-frame
  popup investigation on Electron 44.9.0, then original owner/RC acceptance.
  No fresh manual acceptance or new-runtime performance result is claimed.
  The next agent rechecks Git; this entry is included in the ensuing docs commit.

## 2026-10-18 — BUG-085 clean-link milestone

- Branch `main`, incoming HEAD **`a111fe2`** (verified runtime/dependency milestone).
  This entry accompanies the ensuing BUG-085 implementation commit; its fixing
  hash will be recorded in the next documentation commit. All edits are intended
  for this milestone or the prior fixing-hash record. No unrelated owner changes,
  no push, no profile/schema/security-policy changes. Recheck Git at next startup.
- **Delivered:** YouTube/youtu.be cleaning removes reviewed `si,pp,feature` and
  generic tracking keys, preserving all unknown functional parameters, repeated
  keys, empty values, fragments, search/destination/embed/time/playlist semantics.
  Actual committed/saved source URL remains main-owned, clean preview explicit;
  Amazon behavior unchanged. BUG-085 verified closed. See
  [verification](docs/VERIFY-CLEAN-LINKS-2026-10-18.md).
- **PASS:** `npm run typecheck`, `npm run lint`, final `npm run build`;
  two new unit regressions RED then six sharing units GREEN; native Share **7/7**;
  original audit sharing probe all4 expected outcomes (`bug085-probes.json`, older
  audit red retained). Approved full `npm test` **737/737**, exit0: **240 unit +
  497 native**. Log `test-results/bug085-full.log`. PDF22/22, viewer26/26, media13/13,
  Save As22/22, accessibility85/85, HTTPS14/14, startup7/7 zero cache errors,
  idle sockets2/2 zero endpoints, launcher6/6. No new product defect surfaced.
- Native new Share cases use saved-but-unloaded URLs, the actual UI/IPC and
  clipboard/mail stubs installed before windows. No YouTube request, real clipboard
  or mail handler is used. Loaded loopback/private/document and hostile-payload
  controls remain. Started background audio advances and stays audible throughout.
- **New package PASS:** production and fixture builds with label
  `clean-links-2026-10-18`; `npm run test:packaged -- --build-label=clean-links-2026-10-18`
  **53/53**, exit0, actual ASAR link cleaner regression, all65 modules+12 assets
  match, fuses/notices, production restart/cookies, ASAR conversion, private five-
  backend cleanup, downloads/ZoneId and audio. Runtime matches Electron44.9.0 /
  Chromium152.0.7977.167 / Node24.22.0. Logs use `bug085-*`. Final build includes
  the ASAR-only regression added while source tests ran; application code unchanged
  after the source run began. All3 BUG-085 Python patches replay unchanged.
- **Current automated candidate:**
  `release\clean-links-2026-10-18\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
  SHA-256 `A5A511A281D7AD255E6388683FEF90FC556F10906392F280F2632E9848AA6995`.
  Keep whole folder; `-fixture` test-only. Older maintenance/owner-accepted toolbar
  packages preserved. No new owner/manual acceptance or runtime benchmark inferred.
- **Remaining:** BUG-087 Open; BUG-083 upstream source-install advisory Blocked,
  packaged mitigation verified in `a111fe2`; older eight unresolved unchanged
  (BUG-021 Blocked; BUG-041/056/058/064/071 awaiting original owner gates;
  BUG-065/066 Investigating, no recurrence here). Ten unresolved overall;
  **next free ID BUG-089**. No native suite remains running.
- **Next concrete slice:** BUG-087 safe initiating-frame attribution. Current
  Electron44.9.0 `HandlerDetails` (`electron.d.ts:22551`) has URL, frame name,
  features, disposition, referrer and post body, with no initiating frame ID.
  Investigate supported browser-validated ownership/origin evidence; never use
  page-provided referrer or accept a blob just because some child shares its origin.
  Reproduce on the new runtime with the audit popup probe, then require owned-child,
  foreign-blob/opaque/gesture/private/media regressions before relaxing any refusal.
  If sufficient attribution is unavailable, document that runtime limitation.
  Follow with original owner Save As/startup and remaining RC/manual release gates.
- Disposable TEMP profiles/files and loopback only; no owner profile, active
  playback/browser, files, printer/mail, OS network/trust/default or global Git
  configuration touched. No new manual clipboard/mail/phone/DRM/physical sleep,
  fresh-runtime benchmark or Brave comparison. The old audit timings retain scope.

## 2026-10-18 — Verified runtime/dependency maintenance

- Branch `main`, incoming implementation/docs HEAD `0d86ce0`. This entry accompanies
  the ensuing maintenance implementation commit; recheck Git for its hash. All
  dirty files belong to this milestone, no unrelated owner edits. Nothing pushed.
- Electron 44.9.0 / Chromium 152.0.7977.167 / Node 24.22.0 and markdown-it 15.0.3
  pinned exactly; npm-generated lockfile. Reviewed upstream sources in
  [maintenance ledger](docs/MAINTENANCE-2026-10-17.md). BUG-084/088 verified closed.
- BUG-083 packaged mitigation: new version-pinned library-only production closure
  excludes Mammoth's unused CLI/argparse edge and sprintf-js, including nested-copy
  bypass prevention. Only staged CLI metadata adjusted, original library unchanged;
  notices/inventory disclose it. Three closure tests and actual ASAR checks prove
  absence while DOCX/Markdown still work. Upstream source-install advisory remains
  **Blocked** (one advisory, three moderate nodes, zero high/critical); no downgrade
  or fake npm audit repair. BUG-085/087 Open. Older eight unresolved unchanged;
  eleven unresolved overall, next free ID **BUG-089**.
- PASS: `npm ci`, `npm run setup:electron`, `npm run typecheck`, `npm run lint`,
  `npm run build`; focused closure/converter **8/8**; approved `npm test`
  **734/734** (238 unit + 496 native), exit 0. Logs use
  `test-results/maintenance-2026-10-17-*`. PDF22/22, viewer26/26, media13/13,
  beforeunload5/5, accessibility85/85, HTTPS14/14, startup7/7 (zero cache errors),
  idle sockets2/2 (zero endpoints), launcher6/6. All three new Python patch scripts
  replay without edits. Final build includes test-only ASAR path normalization.
- Fresh production and fixture packaging PASS; `npm run test:packaged --
  --build-label=maintenance-2026-10-17` **52/52**, exit0, all65 modules+12 assets
  match, actual executed runtime verified. Artifact dependency absence, fuses/
  notices, production startup/cookies, ASAR workers/PDF, private storage cleanup,
  downloads/ZoneId and advancing audible media PASS. New guard rejects older
  vulnerable dependency archive as expected red; historical pass stays historical.
- Candidate: `release\maintenance-2026-10-17\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
  SHA-256 `BC0048AC908AD9223C63CD8E57AB2B887F73660494083FCCD4B5DA86355AFE84`.
  Whole folder required; `-fixture` test-only. Older owner-accepted doc-toolbar
  package retained. No new owner/manual acceptance or upgraded-runtime benchmark;
  original Save As/printer/mail/physical sleep/DRM/Brave and RC gates remain distinct.
- Safety: serialized native suites, disposable TEMP profiles/files, loopback only.
  No owner data/clipboard/printer/mail/active browser, OS trust/proxy/defaults or
  global Git config touched. No native suite remains running at this milestone.
- Next concrete slice: BUG-085 conservative clean-link semantics. Preserve search,
  redirect, embed and unknown functional query parameters; only reviewed tracking
  keys removed. Add unit/native Share regressions preserving audio, full source
  and fresh labeled package gates. BUG-087 follows only with browser-validated
  initiating-frame attribution; never use untrusted referrer or admit foreign blobs.

## 2026-10-17 — Final audit handoff

- Audit milestone is committed as **`64aaec4`** on `main`. Browser implementation
  remains `0aeb7db`; existing production remains `doc-toolbar-2026-10-15`.
  Tree was clean after that commit. Before this ensuing final docs commit, only
  this handoff and BUG-086's fixing-hash record are changed. No other owner edits.
  The next agent must recheck Git rather than infer this docs commit's own hash.
- Complete evidence and next task are in the audit entry below and
  [AUDIT-2026-10-17](docs/AUDIT-2026-10-17.md). Final typecheck/lint/build PASS,
  source **730/730**, existing Windows package **52/52**, default runtime/startup
  benchmarks PASS. No final native suite is left running; no package/profile repair
  or functional fix was performed. No clean dependency install or new owner/manual
  acceptance is claimed.
- BUG-086 is closed in `64aaec4`. BUG-083/084/085/087 remain Open, alongside the
  eight earlier unresolved entries; next free ID **BUG-088**. Runtime/dependency
  maintenance and conservative clean-link/embedded-origin popup repairs come next,
  followed by a fresh candidate and the remaining owner gates. Nothing pushed.

## 2026-10-17 — Full Windows audit, new BUG-083 through BUG-087

- **Branch/base:** `main`, incoming `cfc3d6e`, initially clean. Latest browser
  implementation remains `0aeb7db`. Audit tools/docs are the only intended edits;
  this entry accompanies the ensuing audit commit. No unrelated owner edits,
  dependency/lockfile/schema/browser changes or new packages. Nothing pushed.
- **Delivered:** [full audit and ordered remaining work](docs/AUDIT-2026-10-17.md),
  five bug records, current candidate reconciliation in README/RELEASE/RC,
  fresh performance snapshot in `docs/PERFORMANCE.md`, and two reproducible tools.
- **New open findings:** BUG-083 moderate sprintf-js advisory through Mammoth's CLI
  dependency tree (three moderate nodes, one advisory, no confirmed viewer exploit);
  BUG-084 Electron 44.7.2 is behind registry/official stable 44.9.0 and the newer
  Chromium patch level; BUG-085 clean-link rewriting drops YouTube search/redirect
  parameters; BUG-087 an embedded origin's blob popup is compared with the top-page
  origin. BUG-086 stale latest-package documentation is corrected/closed.
  **Next free ID BUG-088.** Do not apply npm's suggested Mammoth 0.3.29 downgrade.
- **Automated PASS:** final `npm run typecheck`, `npm run lint`; approved `npm test`
  **730/730** (234 unit + 496 native), exit 0, including clean build. All five
  accessibility scales 17/17, startup 7/7 with zero captured cache errors, idle socket
  probe 2/2 with zero endpoints, launcher 6/6. Log: `test-results/audit-2026-10-17-full-approved.log`.
  The initial sandbox run passed 186/234 units and failed 48 on TEMP/persistence/
  fixture access; it did not reach native stages. That is environment evidence,
  not 48 product bugs; the approved rerun resolves the baseline.
- **Windows package PASS:** existing `doc-toolbar-2026-10-15` **52/52**, exit 0,
  `audit-2026-10-17-packaged.log`; all 65 compiled app modules and 12 assets match.
  Fuses/notices, production restart/cookies, ASAR workers/PDF original saving,
  private five-backend isolation/cleanup, downloads/ZoneId and media pass. Native
  suites ran sequentially. No package rebuilt or old folder modified.
- **Current production:** `release\doc-toolbar-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
  SHA-256 freshly matches `64BEA50B8267F1333B71A073D62DCE1FF07E95BCE8B3554D40C9059BFE40EBD6`.
  Keep the whole folder. Owner acceptance remains `cfc3d6e`; `-fixture` is test-only.
- **Probes:** `node tools/audit-2026-10-17.mjs` reproduces two clean-link failures
  with two preservation controls; library load does not load argparse/sprintf-js,
  while the direct advisory primitive throws RangeError as described. Native
  `node node_modules/electron/cli.js tools/audit-2026-10-17-popups.mjs` reproduces
  child-blob refusal with top-frame success. It uses real input activation plus a
  frame-local scripted click/userGesture fallback for OOPIF routing; not a physical
  user click or original-site PDF test. Initial probe failures were corrected
  harness issues, not additional product defects. Logs/JSON use the audit prefix.
- **Benchmarks PASS:** default `npm run bench:runtime`, then `npm run bench:startup`,
  exit 0. Server-observed protection and continuous started audio pass. Tab command
  p50/p95 5.8/6.8 ms; Shield decision 3.6/6.8 microseconds. Fresh/reused startup load
  p50 1000.2/988.1 ms, p95 1122.9/2868.6 ms; working set p50 865.2/866.0 MiB, six
  processes, two seconds after load. Warm OS cache, n=8 each; no Brave comparison,
  no regression/budget verdict. Runtime-harness memory is separately labeled in
  PERFORMANCE. Retained raw files: `audit-2026-10-17-perf{-startup,}-results.json`.
- **Fresh dependency checks:** `npm ls --depth=0` PASS; `npm audit --json` exits 1
  (one underlying advisory, three moderate nodes, zero high/critical); `npm outdated
  --json` exits 1 (newer versions exist). No clean `npm ci`. Upstream citations and
  reachability distinctions are in the report. Runtime pins remain unchanged.
- **Environment/safety:** Windows 11 Pro 10.0.26300 x64; Ryzen AI 9 365, 23.1 GiB;
  Node 24.19.0/npm 11.17.0, Electron 44.7.2/Chromium 152.0.7977.149. Node OS query
  succeeds; sandbox CIM query and Python WindowsApps alias fail. Git local identity
  verified as required. No ACL/global config/network trust/proxy/firewall/default-
  browser changes. Disposable TEMP profiles, fixture files and loopback only; no
  owner profile, files, clipboard, real mail/printer or active browser touched.
  UI-view fixture captures were visually reviewed; not a composed native/manual pass.
- **Still unresolved:** BUG-021 upstream Blocked; BUG-041/056/058/064/071 awaiting
  their original owner gates; BUG-065/066 Investigating (no new recurrence in this
  full PASS; do not close on that basis); BUG-083/084/085/087 Open. Twelve unresolved
  entries overall. Existing owner reports remain scoped to their named candidate/
  flow. No new physical/manual Windows acceptance, long soak or clean install.
- **Next concrete slice:** review/pin current supported Electron and safely resolve
  the advisory footprint; repair clean-link semantics and owned initiating-frame
  blob policy without relaxing arbitrary-blob/referrer/IPC/sandbox checks. Add focused
  regressions, run full source and fresh labeled production/fixture package gates,
  then finish M2/M5 and BUG-064 original Save again/native-picker acceptance at an
  owner-chosen playback stop. More office formats follow those gates. Full remaining
  daily-use/distribution backlog and acceptance boundaries are in the audit report.

## 2026-10-15 — Owner accepts BUG-081/082 build

- `main`, incoming `96a4797`, clean; implementation HEAD still `0aeb7db`. This entry
  ships in the ensuing docs commit.
- Owner tested `release\doc-toolbar-2026-10-15` with the real usda.gov sample PDF:
  "we are good!" The screenshots show Download / Open in app / Print on one row
  inside the header at a narrow window. Open in app opened the saved
  `pdf-sample_0 (2).pdf` in the owner's PDF app.
- **Recorded as manual PASS;** BUG-081 and BUG-082 are Verified/Closed. Not shown in
  the screenshots: the print dialog and the PDF tab label (the tab strip was scrolled),
  so those rest on the owner's statement. Not inferred: printer output, private mode.
- Cosmetic observation, not tracked as a bug: at very narrow widths with document
  actions, the security / URL / message labels shrink to one or two characters plus
  an ellipsis. A possible polish is to hide them below a minimum width.
- Open/investigating set unchanged (BUG-021 Blocked; BUG-041/056/058/064/071 awaiting;
  BUG-065/066 Investigating). **Next free ID BUG-083.** Next task is unchanged: the
  release/manual evidence ledger and the BUG-064 original recovery check (see below).

## 2026-10-15 — Claude Code: document toolbar (BUG-081) and PDF tab names (BUG-082)

- **Branch:** `main`. Incoming `8ceb9ac`, clean. **Implementation HEAD:** `0aeb7db`.
  This handoff ships in the ensuing docs commit and does not reference its own hash.
  Local identity verified (`jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`); nothing pushed.
- **Owner report:** "Open in App button works!" Recorded as manual PASS for Open in app
  on the owner's build; no other path inferred. The owner's screenshot shows Download
  above Open in app, and Print cut off under the page with only its tooltip visible.
  The active PDF tab is titled `a01a89ae561…`.
- **BUG-081 (fixed, awaiting owner check):** `#viewer-tools` shrank as a flex item and
  wrapped into a column 87 px tall, crossing the 132 px header (red log
  `test-results/bug081-red-geometry.log`). Fix in `browser.css` / `index.html` /
  `browser.ts`:
  - The group is a no-wrap row; primary actions come first.
  - Text labels share leftover space.
  - Narrow rows hide the Shield list detail at ≤1100 px and tighten spacing at ≤900 px.
  - A group that still cannot fit (Markdown below ~780 px) scrolls sideways (mouse wheel, Tab).
- **BUG-082 (fixed, awaiting owner check):** PDFium titled untitled viewer PDFs after the
  URL's last segment, i.e. the cache token. `BrowserShell.tabTitle` shows the document
  name when the title is empty, the URL or the token (red log `test-results/bug081-red.log`).
- **Automated PASS:** `npm run typecheck`, `npm run lint`; `npm run test:viewer` 26/26
  (`bug081-viewer.log`); `npm test` **730/730**, exit 0 (**234 unit + 496 native**,
  accessibility 17/17 at all five scales), `test-results/bug081-full.log`. The new geometry
  check uses the owner's toolbar (EasyList + EasyPrivacy, Bookmarks/History) at
  1280–640 px for PDF and Markdown, including a real mouse-wheel event.
  Both patch scripts replay zero changes; `git diff --check` PASS.
- **Packaging PASS:** `node scripts/package-windows.mjs --build-label=doc-toolbar-2026-10-15`
  (+ `--fixture`), `bug081-package.log`. `npm run test:packaged -- --build-label=doc-toolbar-2026-10-15`
  **52/52 PASS**, exit 0, `bug081-packaged.log`: 65 modules + 12 assets byte-match.
- **Production:** `release\doc-toolbar-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe`,
  SHA-256 `64BEA50B8267F1333B71A073D62DCE1FF07E95BCE8B3554D40C9059BFE40EBD6`.
  Keep the whole folder. `-fixture` is test-only. Older packages are unchanged.
- **NOT RUN:** owner check of the new build; the real usda.gov PDF in the new build;
  physical printer output; Windows display scaling other than the fixture's forced
  scales. No owner profile, files, clipboard or playback touched; TEMP profiles and
  loopback only.
- **Bugs:** BUG-081/082 Fixed — awaiting verification. Existing gates unchanged
  (BUG-021 Blocked; BUG-041/056/058/064/071 awaiting; BUG-065/066 Investigating).
  **Next free ID BUG-083.**
- **Next:** at a playback stop, close the old build and launch the production folder
  above. Open a PDF link (e.g. the usda.gov sample), then click Download so the long
  "Saved a copy" message shows. Acceptance:
  - Download / Open in app / Print sit in one row and Print opens the print dialog.
  - The tab reads the file name.
  - Resizing the window narrower never hides Print.
  - Audio in another tab keeps playing.

  Then close BUG-081/082 and continue the release/manual evidence ledger below.

## 2026-10-15 — Final original-PDF save handoff

- **Branch:** `main`. **Implementation HEAD:** `ad332a6`. Owner viewing/printing
  acceptance: `c8cdd3c`. This final evidence/handoff ships in the ensuing docs commit;
  it intentionally does not reference its own hash. Before that commit, only the
  intended final docs are dirty. No unrelated user edits left behind. Next agent
  must recheck Git. Local commits work with approved Git access and required local
  identity; no global identity/ACL changes, reset, history rewrite or push.
- **Delivered:** BUG-076 component ORIGINAL-byte export, DownloadManager ownership
  integration, trusted/native Save paths and unit/native/ASAR regressions. Print
  remains as previously owner-accepted. Fixed source is in `pdf-export.ts`,
  `pdf-controls.ts`, `downloads.ts`, `browser-shell.ts`; patch scripts accompany
  edits. Architecture and [exact verification](docs/VERIFY-PDF-ORIGINAL-2026-10-15.md)
  explain API review, privilege boundaries, original-only/first-component scope,
  100 MiB cap, deadlines and object-URL lifetime. No dependency/lockfile changes.
- **Automated PASS:** `npm run typecheck`, `npm run lint`, `npm run build`;
  `npm run test:pdf-popups` 22/22 (`bug076-native-verified.log`);
  final `npm test` **729/729**, exit 0 (**234 unit + 495 native**),
  `test-results/bug076-full.log`. Red reproduction remains in `bug076-red.log`:
  two server requests instead of one before the fix. Native evidence includes
  original bytes/ZoneId, native Save, Ask/cancel, HTTP/POST, iframe replacement,
  17 MiB multi-block export, private cleanup and audible advancing playback.
- **Packaging PASS:** `node scripts/package-windows.mjs --build-label=pdf-original-save-2026-10-15`
  and same with `--fixture`, `bug076-package.log`.
  `npm run test:packaged -- --build-label=pdf-original-save-2026-10-15`
  **52/52 PASS**, exit 0, `bug076-packaged.log`, `packaged-results.json`:
  all **65 app modules + 12 assets** byte-match, fuses/notices, production
  instance/startup/cookies, ASAR workers/viewer/original PDF saving, downloads,
  private storage and media. Source run finished before packaged native execution.
- **Production:** `release\pdf-original-save-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
  SHA-256 `766BD973AD25A571C767D27E99FD3BC6372A745FBA046A69F08E914446A8E35D`.
  Keep the whole folder. `-fixture` is test-only; older packages retained unchanged.
  No owner-profile launch or active-playback interruption performed.
- **Bugs:** BUG-076 Verified/Closed in `ad332a6`; owner report closes BUG-072/073/075.
  BUG-021 remains upstream Blocked; BUG-041/056/058/064/071 await their existing
  manual gates; BUG-065/066 remain Investigating. **Next free ID BUG-081**, unchanged.
  No implication that synthetic passes close those older owner/investigation gates.
- **NOT RUN:** original owner-site Save/native picker appearance, detailed printer
  or private-mode manual results beyond the owner's report, new clean install,
  live dependency/advisory audit, benchmark/Brave comparison. No actual printer
  invoked by fixtures. Runtime component internals require upgrade revalidation.
- **Safety:** tests only use disposable TEMP profiles/files and loopback servers.
  Explicit private downloads remain, as documented. No owner files/profile,
  clipboard, credentials, OS network/trust/firewall settings or ACL changes.
- **Next concrete task:** complete the remaining release/manual evidence ledger
  before adding another viewer format. At a convenient playback stop, close the
  old build, launch the production folder above, repeat the original PDF flow and
  Download with Ask on: cancel once, then save and open the copy. Acceptance:
  displayed PDF/printed output remains correct, saved copy opens correctly, no
  expired-link failure, existing files protected and audio uninterrupted in another
  tab. Record the actual mode/dialog/output and result without inferring untested
  paths. Continue the remaining RC gates/BUG-064 original recovery check afterward.
  XLSX/PPTX still show Can't preview; no new format work claimed.

### Patch replay evidence

All 28 relevant scripts ran sequentially via `python tools/patches/<name>.py`;
each reported zero changes, followed by `git diff --check` PASS. Exact stems:

- `BUG-063_cache_reuse_bound`, `BUG-063_native_recovery_regression`,
  `BUG-070_save_queue_bound`, `BUG-070_native_queue_regression`.
- `BUG-073_pdf_popup_controls`, `BUG-073_blank_commit`,
  `BUG-073_pdf_fixture_completion`, `BUG-073_pdf_regression_command`, `BUG-073_pdf_review`.
- `BUG-074_native_pdf_save_intent`, `BUG-075_pdf_control_probe`, `BUG-075_pdf_controller_print`.
- `BUG-077_viewer_transfer_bound`, `BUG-077_native_transfer_limit`,
  `BUG-078_native_pdf_source_control`, `BUG-079_defer_preview_cancel`,
  `BUG-080_pdf_fixture_readiness`, `catchup_2026_10_15_patch_replay`.
- `BUG-076_component_original_export`, `BUG-076_embedded_save_regression`,
  `BUG-076_export_lifetime`, `BUG-076_native_save_paths`, `BUG-076_native_block_coverage`,
  `BUG-076_controls_regressions`, `BUG-076_component_replacement`,
  `BUG-076_packaged_regression`, `BUG-076_install_deadline`, `BUG-076_replay_guards`.

## 2026-10-15 — BUG-076 original-byte embedded PDF save milestone

- `main`, incoming owner-acceptance commit `c8cdd3c`; previous implementation
  `3c1df56`. This entry ships with the ensuing BUG-076 implementation commit.
  Intended source/tests/docs/patch scripts are dirty until that commit; no unrelated
  owner edits, profiles or playback touched. Local Git identity is verified;
  approved Git writes work, with no global config, ACL change or push.
- Reproduced BUG-076 with an expiring no-store embedded PDF: Save makes two HTTP
  requests instead of one (`test-results/bug076-red.log`). Fixed component-only
  original-byte export in `pdf-export.ts`, routed through the existing download
  manager. No original-URL fallback, new request hook, website IPC or dependency.
  Existing cached viewer saves and Print are preserved.
- Bounded original-copy export: 100 MiB total, engine-bounded initial block then
  4 MiB blocks, five-second block/install and 30-second overall deadlines, one
  export at a time, late-departure discard and object-URL revocation. First PDF
  component only; annotation/edited saves retain upstream behavior. Revalidate
  internal component APIs on runtime upgrades. See ARCHITECTURE for exact authority.
- Windows 11 / Electron 44.7.2 / Chromium 152.0.7977.149; Node 24.19.0, npm 11.17.0,
  Python 3.14.7. Lockfile/pins unchanged. `npm run typecheck`, `npm run lint` PASS;
  build in final `npm test` PASS. **729/729 source PASS**, exit 0: **234 unit + 495
  native**, `test-results/bug076-full.log`. Ten new units cover malformed/oversize,
  authority, timeout, lifetime and revocation boundaries. Native PDF **22/22 PASS**,
  including actual component Save, trusted Download, Ask/cancel, one-time HTTP/POST,
  replacement, 17 MiB multi-block bytes, ZoneId=3, private cleanup and advancing audio.
- Production and test-only companion builds PASS for `pdf-original-save-2026-10-15`;
  fresh packaged gate is running. All 28 related patch scripts replay zero changes;
  `git diff --check` PASS. BUG-076 remains Fixed — awaiting verification until the
  package result. Next ID BUG-081. No new bug ID allocated.
- All native fixtures use TEMP profiles and loopback servers. No owner profile,
  saved files, clipboard, OS network/trust/firewall settings or actual printer used.
  Owner's viewing/printing PASS is recorded below; no original-site Save acceptance
  inferred. Next: finish the package gate, close BUG-076 if successful and record
  implementation hash, candidate path, final evidence and remaining manual gates.

## 2026-10-15 — Owner confirms PDF viewing and printing; BUG-076 continuation

- Incoming `main` / `39e527a`, clean. Owner reports: “pdf viewing works and so does
  the printing. just tested all good now!” Recorded manual PASS for the reported
  PDF viewing/printing behavior, closing BUG-072/073/075. Do not infer printer type,
  destination, normal/private mode, Save As or expiring embedded-document coverage.
- Required local Git identity is verified from `.git/config`; approved writes work.
  Initial `npm run typecheck`, `npm run lint`, `npm run build` PASS. Dependency pins
  and prior verified `pdf-queue-2026-10-15` package remain unchanged at this milestone.
- This owner-acceptance entry ships in the ensuing docs commit; implementation HEAD
  is still `3c1df56`. No owner files/profile/playback or OS settings touched.
- Continue BUG-076: reproduce an embedded one-time HTTP PDF Save with server counts,
  then review the pinned component's bounded original-byte export. Required evidence:
  one request, identical saved bytes/Windows marking, cancellation, private cleanup,
  unchanged started audio, unit/native/full source and fresh packaged gates.
  Next free ID stays BUG-081; existing unrelated open/investigating gates remain.

## 2026-10-15 — Codex: final verified catch-up handoff

- **Branch:** `main`. **Implementation HEAD:** `3c1df56`. This final evidence/handoff
  is included in the ensuing docs commit; it intentionally does not reference its
  own hash. Before that commit the only changes are intended documentation updates.
  No unrelated owner edits remain uncommitted. Recheck Git status at next startup.
- **Commits work:** repository-local identity set/verified correctly; approved Git
  writes succeed. Normal sandboxed `.git` writes still deny access. Never changed
  global identity or filesystem ACLs. Nothing pushed.
- **Implementation commits:** `b8ab811` BUG-063 cache-reuse bound; `ab4ae0d` BUG-070
  unanswered Save As admission; `3c1df56` completes/reviews the incoming PDF popup,
  embedded rendering, trusted Download/Print/Ctrl+P and overflow work, plus native
  BUG-078/079 fixes and BUG-080 fixture readiness. Incoming dirty work is preserved
  in these commits, rather than discarded or overwritten.

### Final verification — automated PASS, Windows 11 Pro 10.0.26300

Environment: Node 24.19.0, npm 11.17.0, Git 2.55.0.windows.3, Python 3.14.7;
Electron 44.7.2 / Chromium 152.0.7977.149. Dependency lockfile/pins unchanged.

| Exact command/check | Result/evidence |
| --- | --- |
| `npm run typecheck`; `npm run lint`; build in `npm test` | PASS, exit 0 after final code and fixture correction |
| `npm test` | **713/713 PASS**, exit 0: **224 unit + 489 native**, `test-results/catchup-final-verified-full.log` |
| Relevant full-run suites | updates 6/6, Save As 22/22, viewer 25/25, PDF popup 16/16, accessibility 85/85, media 13/13, HTTPS 14/14, instance 7/7, startup 7/7 (zero cache errors), sockets 2/2, launcher 6/6 |
| `node scripts/package-windows.mjs --build-label=pdf-queue-2026-10-15` | PASS, new production folder; `catchup-package.log` |
| Same command with `--fixture` | PASS, separate test-only companion |
| `npm run test:packaged -- --build-label=pdf-queue-2026-10-15` | **51/51 PASS**, exit 0; `catchup-packaged.log`, `packaged-results.json`; all **64 modules + 12 assets** byte-match, fuses/notices, production launch/cookies/startup, ASAR workers/viewer/downloads/ZoneId/private storage/media |
| All 18 cache/queue/PDF/follow-up Python patches | Replay zero changes; no output/source drift |
| `git diff --check`; final PDF/toolbar captures | PASS; actual rendering and corrected toolbar visually inspected |
| Real original website, Windows Save As appearance, physical/Windows PDF printer output | **NOT RUN**; printer dispatch/dialog answers stubbed in native fixtures |
| New clean install, live advisory/latest-version audit, benchmark/Brave comparison | **NOT RUN**, no dependency changes/currentness claim |

Initial sandboxed test was BLOCKED by spawn EPERM. Approved baseline ran and found
the hidden cached-PDF Print button. A real oversize fixture then found BUG-079's
native observer-reentrancy fatal; deferred cancellation fixes it. The first combined
full run timed out before a popup existed while independent package windows ran;
BUG-080 now waits for exact URL/loading/onclick readiness and uses existing test-only
focus emulation. The final full run ran alone and passed. Earlier failed logs are
retained; neither failure nor an assertion count with a native fatal is called PASS.
No sandbox/TLS/permission setting was weakened.

### Candidate, bugs and next action

Production: `release\pdf-queue-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
SHA-256 **`3DAC822E08BE456DD4FA7C407C1FD9898CF5EB61CD177BDB1FC58B8BFBF31643`**.
Keep the whole folder; `-fixture` is not distributable. Older packages remain intact.
No app installed/launched against the owner's normal profile or active playback.

Closed with relevant evidence: BUG-063/070/074/077/078/079/080. **BUG-073** awaits
the original site; **BUG-075** awaits actual printer output; **BUG-076 Open** remains
for Save of embedded HTTP PDFs whose one-time URL has expired. Earlier BUG-021
upstream Blocked; BUG-041/056/058/064/071/072 owner gates and BUG-065/066 investigations
remain. Passing this run alone does not close those older owner/investigation gates.
**Next free ID: BUG-081.**

Next owner check, at a playback stop: close the old build, launch the new production
folder, repeat the original loading-popup PDF flow in normal/private windows, save
the PDF and test actual Windows/physical printing. No original-site fix is inferred
from synthetic fixtures alone. Next engineering slice: BUG-076, reviewed bounded
capture/export of original embedded PDF bytes; acceptance requires one server-observed
HTTP/POST response, correct saved bytes/ZoneId, no refetch, private cleanup and audio.
All tests here use disposable TEMP profiles/files and loopback servers; no owner
profile, Downloads, clipboard, credentials, OS trust/proxy/DNS/firewall or ACL changes.

## 2026-10-15 — Codex: catch-up, Git restored, cache/queue/PDF native verification

- Owner asked to catch up, check commits and continue. Incoming `main` / `d87c9c7`
  contained the two prior uncommitted cache/PDF slices. Reviewed and retained them;
  no reset, owner-file deletion, push, profile change or OS/ACL setting change.
- Git still denies metadata writes inside the sandbox; approved `require_escalated`
  commands work. Required local identity was set and effective origin verified as
  `.git/config`: `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`. No global identity change.
- Coherent commits so far: **`b8ab811`** BUG-063 cache read bound, **`ab4ae0d`** BUG-070
  per-window unanswered Save As admission bound. PDF milestone and final evidence
  follow in ensuing commits; this entry does not claim a clean tree yet.
- Current environment: Windows 11 Pro 10.0.26300, Node 24.19.0, npm 11.17.0, Git
  2.55.0.windows.3, Python 3.14.7; pinned Electron 44.7.2 / Chromium 152.0.7977.149.
  Lockfile/dependency pins unchanged; no fresh registry/advisory/latest-version claim.

### Delivered and verified slices

- BUG-063 native update gate **6/6 PASS**, all 224 incoming unit tests PASS:
  oversized cache repair, rule swap, restart/rollback and started audio. Closed.
  `docs/VERIFY-CACHE-2026-10-15.md` records the reviewed cache milestone.
- BUG-070 **Save As 22/22 PASS**: at most eight unanswered initial Save As choices
  per window, including completed transfers. Refusal occurs before staging/dialog
  allocation, shows an interrupted row, preserves pending bytes/choices, and resumes
  after an answer. Existing 8-active/100-row bounds remain. The initial server request
  may have happened before admission. Native test covers 105 refusals, independent
  normal/private owners, visible explanation, cleanup and loop-safe audible media.
  `docs/VERIFY-SAVE-QUEUE-2026-10-15.md`; closed.
- Incoming PDF source now runs natively: **16/16 PASS**, original viewer **25/25 PASS**.
  Delayed HTTP, blob top/frame/direct popups render to PDFium 100%, save original bytes
  from one server response, preserve parent/isolation and dispose private contents.
- BUG-075 catch-up: the first full run failed because cached PDFium hides its toolbar
  Print button. Fixed script targets only the loaded component's current print
  controller. Native Print/Ctrl+P dispatch passes; only the printer action is stubbed.
  **Physical/Windows output remains NOT RUN**, and BUG-075 awaits that manual check.
- BUG-077 now has a real chunked 101 MiB transfer test. It exposed **BUG-079**: inline
  `DownloadItem.cancel()` in `updated` triggers Chromium's observer-reentrancy fatal.
  One deferred owned-item cancellation fixes it; final native rerun is clean, settles
  and removes partial bytes with a visible limit, no refetch. Both bugs closed.
- Visual native PDF/toolbar captures inspected. **BUG-078** removed an unusable
  Markdown View source control for native PDFs (`null` viewer state); native
  assertions pass across four routes. Closed. All 17 patch scripts replay zero-change.
- BUG-073 still awaits the owner's original website flow. **BUG-076 Open** remains
  a separate embedded HTTP/expiring-URL Save limitation; no fetch-once claim for it.

### Verification and active delivery work

- `npm run typecheck`, `npm run lint`, `npm run build`: PASS after all code changes.
- Initial sandboxed `npm test`: BLOCKED `spawn EPERM`; approved rerun executes normally.
  `catchup-2026-10-15-full.log`: 224 units and suites through viewer passed; stopped
  at cached-PDF Print. It is a RED baseline, not a complete pass.
- `npm run test:save-as`: final **22/22 PASS**, exit 0;
  `test-results/catchup-queue-verified.log`. Earlier fixture-only issues corrected:
  capture the owner ID before window destruction, preserve previously retained
  unrelated fixture files when checking staging cleanup.
- `npm run test:pdf-popups`: final **16/16 PASS**, exit 0;
  `test-results/catchup-pdf-verified.log`, no observer-reentrancy fatal. Prior
  `catchup-pdf-final.log` has the fatal and is not accepted despite completed checks.
- Full final `npm test`: running, `test-results/catchup-final-full.log`.
- New production + companion label `pdf-queue-2026-10-15`: packaging in progress;
  existing folders are refused/preserved. Packaged native gate still pending.
- `git diff --check`: PASS. No claim of full/package completion until final entry.

Only fresh TEMP profiles, loopback servers and fixture files used. No owner's real
website, Downloads, clipboard, audio or app-data profile was accessed. New test windows
and fixture audio only. Original-site/Save As/real printer acceptance remains manual.
Open list is in Bug Tracker; next free ID **BUG-080**. BUG-021 remains upstream Blocked;
BUG-065/066 investigations and previous owner release gates remain. After final
source/package acceptance, next slice is BUG-076 bounded embedded-PDF original-byte
capture/export, tested with a one-time HTTP/POST response and no refetch.

## 2026-10-15 — Codex: full source audit and PDF popup follow-up (native/commit blocked)

- **Owner request:** catch up, audit, track bugs, fix a website opening a new loading
  page instead of its PDF, with Download and Print. Screenshot/site details were not
  copied into source/logs. Actual private website flow was not accessed or reproduced.
- **Branch/HEAD:** `main` / `d87c9c7`; latest committed product remains `f1fa00c`.
  Initial tree was clean. A separate concurrent BUG-063 fix appeared while auditing;
  its cache module, update tests, five units, two patch scripts and shared docs were
  retained. This entry supersedes the earlier cache handoff's next-ID/current-tree
  statements, without rewriting its historical evidence.
- **Working tree:** dirty, uncommitted and unstaged. PDF source changes: `tabs.ts`,
  `navigation-policy.ts`, `pdf-controls.ts` (new), `browser-shell.ts`,
  `document-viewer.ts`, shared browser types/parser and trusted UI; package scripts;
  new `test/pdf-popups/run.ts`, two unit files, seven PDF patch scripts; README,
  Bug Tracker, architecture, viewer plan, audit, release/checklist and this handoff.
  Plus the preserved independent BUG-063 files named in the next entry. No reset,
  deletion of owner edits, push or change to existing candidate folders.
- **Commits:** none. Local identity is already correct; setting it fails config-lock
  access and staging named PDF files fails `.git/index.lock` (128). Do not claim a
  milestone/docs commit. This handoff itself is uncommitted. No approval bypass used.

### Delivered source behavior and limits

- Contextual same-origin HTTP(S) blob top-level/popup navigation; opaque/local/other
  origins and special networks stay refused. Gesture-gated popup admission unchanged.
  One blank-popup grant survives its blank commit and binds to its document navigation.
- Native embedded PDF stream children are admitted only beneath/from the exact
  browser-created component document, alongside the existing cached-PDF allowance.
  Live component discovery drives trusted **Download PDF / Print PDF** controls;
  multi-PDF tabs use the first component. PDFs use their own Print control.
- **Print / Ctrl+P** for ordinary pages; native dialog, completion/cancel feedback,
  no silent printing. Pending cached documents cannot print an empty wrapper.
- An explicit native PDF save reserves one supported component source URL for that
  contents/item/five seconds, preventing recent page interaction from opening another
  document viewer instead of saving. Uses the normal download/Ask path. Cached-viewer
  Download still copies original bytes and maintains the existing Windows zone handling.
- **BUG-077:** claimed transfers cancel past 100 MiB observed/updated total; final
  completion is checked, partial bytes removed, waiters settled and a safe explanation
  rendered without automatic refetch. Real Chromium oversize transfer remains unrun.
- **BUG-076 Open:** embedded HTTP PDF Save can refetch an expired/one-time URL. Do not
  claim fetch-once embedded saving; solve via original response capture or a reviewed
  bounded component byte-export path. Generated blob and cached-document paths differ.
- No request hook, remote bridge, sandbox/TLS flag, profile schema or dependency pin
  change. No page reload/seek/resume action added. Native playback continuity remains
  a test gate, not established here by unchanged source alone.

### Exact verification and artifacts

Windows environment: Node 24.19.0 / npm 11.17.0 / Git 2.55.0.windows.3 / Python 3.14.7;
Electron pin 44.7.2. No fresh current-version claim: registry query blocked.

| Command/check | Actual result |
| --- | --- |
| `npm run typecheck`; `npm run lint`; `npm run build` | final PASS; source checked again after PDF changes; delivery build log retained |
| `node --test --test-isolation=none out/test/unit/pdf-controls.test.js out/test/unit/navigation-policy.test.js out/test/unit/viewer-format.test.js out/test/unit/hook-ownership.test.js out/test/unit/viewer-transfer.test.js` | **30/30 PASS**, exit 0; `audit-2026-10-15-targeted-delivery.log` |
| `node --test --test-isolation=none 'out/test/unit/**/*.test.js'` | **223 PASS / 1 BLOCKED** (runner FAIL), exit 1; `audit-2026-10-15-unit-delivery.log`; OpenSSL spawn EPERM in TLS fixture |
| Baseline `npm test` | BLOCKED at isolated unit child spawn; native suites not reached |
| `npm run test:pdf-popups`; `npm run test:viewer` | BLOCKED before startup, process -2147483645; Electron install-directory ACL check denies sandbox access |
| Seven PDF patch scripts | replay zero changes; guards account for subsequent patch extensions |
| `node scripts/package-windows.mjs --build-label=pdf-audit-v2-2026-10-15` | PASS, exit 0; `audit-2026-10-15-package-delivery.log` |
| Same packaging command with `--fixture` | PASS, exit 0; companion is test-only |
| `npm run test:packaged -- --build-label=pdf-audit-v2-2026-10-15` | Three static checks PASS: **64 modules + 12 assets** byte-match, fuses, notices/provenance. Native primary launch blocked spawn EPERM, exit 1; not a packaged PASS |
| Hidden direct prior audit companion via `Start-Process -Wait` | -2147483645, same runtime-directory ACL fatal, no native JSON. Earlier direct GUI shell apparent exit 0 had no evidence and is not PASS |
| `npm audit --json` | offline npm config yields zero; not fresh advisory evidence |
| `npm audit --json --offline=false`; `npm view electron version` | BLOCKED by restricted network/proxy and uncached registry; retain prior advisory notes |
| `git diff --check` | PASS |
| `git add -- <named PDF files>` | BLOCKED index.lock permission denied; no commit |

New production review build (unverified):
`release\pdf-audit-v2-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
SHA-256 **`30C891204BE57CEA6454C2F1EA9D912FC57E6E17CC10233F6789E30252F74F1E`**.
Keep the whole folder; `-fixture` is test-only. Prior exploratory `pdf-audit-*` output
and all older owner packages are retained. This build includes concurrent BUG-063.
Previously verified candidate remains `share-2026-10-15`; no native acceptance of new
source is claimed. Detailed audit: `docs/AUDIT-2026-10-15.md`.

### Bugs, safety and next task

- New **BUG-073/074/075/077 Fixed — awaiting verification**, **BUG-076 Open**; next free
  **BUG-078**. BUG-063 awaiting native verification, BUG-070 Open, BUG-065/066
  Investigating; earlier manual/upstream gates remain. No new bug closed from unit proof.
- All tests use disposable TEMP profiles/files and loopback servers. No owner's
  profile, downloads, browsing page, audio or OS proxy/DNS/trust/firewall setting touched.
  One attempt to grant read access only to a copied test runtime was denied; **no ACL
  change**. No runtime security flags weakened. Existing release folders left intact.
- **Next:** with writable Git and functional native sandbox access, inspect the dirty
  PDF + independent cache work, run build/typecheck/lint, targeted units, native PDF
  popup/viewer/update/media/accessibility and full `npm test`; rebuild both packages
  and rerun their full gate. The new PDF suite requires real PDFium load progress 100%,
  server-observed one-time HTTP/POST and blob routes, original bytes saved, Print/Ctrl+P
  dispatch (printer action stubbed), isolated private disposal and fresh audible audio
  events. Inspect its new captures; none was produced as current visual evidence here.
- At a normal playback stop, test the owner's real new-page PDF flow, Download/Save As
  and Windows/physical printing. Solve BUG-076 before promising one-time embedded PDF
  saving. Make focused verified code commits, then tracker hash/handoff docs commit.
  Do not treat old package results or a successfully built archive as a launch PASS.

## 2026-10-15 — Codex: BUG-063 cache-reuse bound (source fix; native/commit blocked)

- **Task:** execute the previous handoff's next slice, BUG-063. BUG-070 remains the
  following slice; no unrelated features added. Incoming `main` / **`d87c9c7`** was
  clean. Latest committed product implementation is **`f1fa00c`**. HEAD is unchanged:
  **no new commit**; `.git` is read-only in this session. Local identity already reads
  `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`; attempts to set it locally failed with
  config-lock permission denial. Never changed global identity or bypassed permissions.
- **Working tree:** intended edits to `src/main/shield/filter-cache.ts`,
  `test/updates/run.ts`, README, Bug Tracker, ARCHITECTURE and this handoff; new
  `test/unit/filter-cache-reuse.test.ts` and the two `tools/patches/BUG-063_*.py` scripts.
  All remain **uncommitted/unstaged**. No incoming owner edits to preserve; nothing
  reset, discarded, pushed or packaged. Existing release candidates remain unchanged.
- **Change:** before cache reuse hashing, `lstat` must report a regular file within
  16 MiB and of the incoming byte length. Oversized/mismatched/link entries skip reuse
  and use existing atomic temp/fsync/rename writes. Valid hash-matching files are reused.
  Failed replacement preserves old bytes/current rules and removes its temp file.
  Directory junctions are not traversed or removed; Windows may refuse replacing one,
  causing a reported failed update. This follows startup's pre-read metadata approach;
  it does not claim protection against concurrent local filesystem mutation.
- **Regressions:** five new units observe actual cache reads/renames in TEMP directories
  (oversize, valid/corrupt, simulated file-symlink metadata, real directory junction,
  refused write). File symlink creation itself is not required/tested. Native update
  fixture now seeds an oversized hash-named file while audio plays; its existing new
  request/restart/rollback checks remain. No production media/lifecycle/hook change.

### Verification (Windows 11, Node 24.19.0, npm 11.17.0; pins unchanged)

| Exact command/check | Result |
| --- | --- |
| Baseline `npm run typecheck`, `npm run lint`, build within `npm test` | automated PASS; `test-results/bug063-baseline-*.log` |
| `npm test` | BLOCKED at unit child spawn `EPERM`, exit 1; native suites not reached |
| `npm run build` | final automated PASS, exit 0; `bug063-final-build.log` |
| `npm run typecheck` | final automated PASS, exit 0; `bug063-final-typecheck.log` |
| `npm run lint` | final automated PASS, exit 0; `bug063-final-lint.log` |
| `node --test --test-isolation=none out/test/unit/filter-cache-reuse.test.js` | incoming RED 2 PASS / 3 FAIL; fixed GREEN 5/5 PASS; `bug063-red.log`, `bug063-green.log` |
| `node --test --test-isolation=none out/test/unit/filter-cache-reuse.test.js out/test/unit/filter-updates.test.js out/test/unit/audit-recovery.test.js` | final automated PASS 33/33, exit 0; `bug063-final-updates-unit.log` |
| Each of 41 compiled unit files run separately as `node --test --test-isolation=none <file>` | 213 PASS / 1 BLOCKED (reported FAIL): TLS certificate test cannot spawn OpenSSL (`EPERM`); 40 files pass. `bug063-unit-files.log`, normalized `bug063-unit-files-readable.log` |
| `node tools/audit-cache-reuse.mjs` | PASS, exit 0; **0 oversized bytes read**, correct 57-byte replacement; `bug063-audit-green.log` |
| `npm run test:updates` | BLOCKED before app startup, exit -2147483645; Electron's directory ACL check denies its sandbox token access; `bug063-native-command.log` |
| `python tools/patches/BUG-063_cache_reuse_bound.py`; `python tools/patches/BUG-063_native_recovery_regression.py` | PASS; second runs zero hunks applied |
| `git diff --check` | PASS |
| `git add -- <five named implementation/test/patch files>` | BLOCKED creating `.git/index.lock`: Permission denied; no commit made |
| Native media/restart/panel, full source, new package/ASAR/manual checks | NOT VERIFIED this session; no native PASS or new candidate claimed |

The first lint run caught an unsafe overloaded `bind` in the new test; corrected and
final lint passes. The first combined broad in-process unit attempt overlapped a rebuild
and produced a missing-manifest failure plus the TLS spawn block; that run is invalid
as a product baseline and is retained in `bug063-units-in-process.log`. Final targeted
33/33 and separate-file 213/214 reruns did not overlap any build and pass cache recovery.
Logs are ignored. No dependency/lockfile/runtime/profile schema change, clean install,
audit, benchmark or live list fetch required for this slice.

### Remaining work / safety

- **BUG-063 Fixed — awaiting verification**, not closed: native update/media acceptance
  is blocked. BUG-021 Blocked; BUG-041/056/058/064/071/072 awaiting verification;
  BUG-070 Open; BUG-065/066 Investigating. Next free **BUG-073**, no new ID allocated.
- Tests used only new TEMP fixtures/loopback. No owner profile, downloads, playback,
  OS/ACL/firewall settings, sandbox flags, other-project files or credentials touched.
  The Electron diagnostic proposes an ACL command; **it was not executed**.
- **Next concrete task:** in a session with working Electron sandbox access and writable
  Git metadata, review these nine files, run typecheck/lint/build, targeted units,
  `npm run test:updates` (expect 6 checks), full `npm test`, and fresh labelled package
  gates. Require no reuse reads for oversized/link paths, correct replacement, unchanged
  blocking after restart/rollback, and uninterrupted started audio. Then make a focused
  BUG-063 commit with docs/tests/scripts, record its hash in the tracker in the ensuing
  handoff commit, and only then proceed to BUG-070's native all-pending admission bound.
  Current packaged candidate is still `release/share-2026-10-15/VOID HORIZON-win32-x64/VOID HORIZON.exe`
  and does **not** contain this uncommitted fix. Recheck actual Git status at startup.

## 2026-10-15 — Claude Code: session end (upgrade, viewer, sharing)

- Branch `main`; latest implementation **`f1fa00c`** (page sharing); this entry is in the
  ensuing docs commit. Session commits in order: `3b12bb6` plan docs, `4d4c2fd` Electron
  44.7.2, `347046a` BUG-071, `7d50718` candidate docs, `a6d6c95` viewer part 1, `8d0c189`
  BUG-072/PDF, `5a155af` Markdown/DOCX + packaging, `29cadd6` docs, `f1fa00c` sharing.
  Nothing pushed; no owner profile, Downloads folder, clipboard, playback or OS setting
  touched (TEMP profiles, loopback servers, stubbed clipboard/mail/print/save dialogs).
- **Final verification (Windows 11 Pro 10.0.26300, Node 24.19.0, Electron 44.7.2 /
  Chromium 152.0.7977.149):** typecheck/lint/build PASS; `npm test` **680/680** PASS, exit 0
  (`test-results/share-full.log`); `npm run test:packaged -- --build-label=share-2026-10-15`
  **51/51** PASS, exit 0. All 18 session patch scripts replay as no-ops. `npm audit`: the
  documented CLI-only `sprintf-js` moderate advisory (3 entries) only.
- **Candidate:** `release\share-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe`
  (SHA-256 in RELEASE.md). Older candidates retained for rollback.
- **Owner checks (NOT RUN by automation):** at a playback stop, close the old build, launch
  the candidate: (1) the screenshot's popup flow shows `about:blank` / "Blank page"
  (BUG-071); (2) open a real PDF link → document tab with Chromium's viewer (BUG-072);
  (3) a CSV/DOCX/Markdown link → document tab, Download keeps the file in
  `Downloads\VOID HORIZON`; (4) ⤴ Share on an Amazon product and a YouTube video → paste
  the copied and clean links; scan the QR. Print and Open in app with real Windows apps too.
- Open bugs: BUG-021 Blocked; BUG-041/056/058/064/071/072 awaiting verification; BUG-063,
  BUG-070 Open; BUG-065/066 Investigating. Next free **BUG-073**.
- Known gaps: embedded (subframe) PDFs blank; XLSX/PPTX not rendered; no Windows share
  sheet; YouTube current-time sharing not offered.
- **Next recommended slice:** BUG-063 (cache-reuse size bound) then BUG-070 (pending Save As
  admission bound) — the long-standing resource follow-ups — or embedded-PDF handling if
  the owner prefers features.

## 2026-10-15 — Claude Code: document viewer parts 1–4 candidate

- Commits: `a6d6c95` viewer part 1 (cache, routing, trusted toolbar, text, "Can't preview");
  `8d0c189` BUG-072/PDF part (built-in PDFium viewer from the cache, narrow extension-frame
  allowance, PDF header rule in the pipeline's single `onHeadersReceived`); `5a155af`
  Markdown/DOCX (markdown-it 15.0.2, mammoth 1.13.0, DOMPurify 3.4.17 in an isolated hidden
  renderer, worker limits, ZIP checks, Load images / View source) + packaging fix for nested
  production dependencies and licence files. This entry is in the ensuing docs commit.
- **Verification (Windows 11, Electron 44.7.2):** typecheck/lint/build PASS; `npm test`
  **669/669** PASS, exit 0 (204 unit + 465 native; viewer 25/25); packaged
  `viewer-2026-10-15` **51/51** PASS incl. new ASAR viewer check. `npm audit`: 3 moderate =
  one `sprintf-js` advisory via mammoth's CLI-only `argparse` 1.0.10, not loaded by the app
  (README licensing notes). All session patch scripts replay as no-ops (explicit guards).
- Findings fixed before commit (red logs kept): startup `about:blank` grant
  (`viewer1-full.log`), grant spent by an unrelated download during a pending navigation
  (`viewer1-full2.log`), patch-script re-insertion on replay (restored, guarded).
- Candidate `release\viewer-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe`
  (SHA-256 in RELEASE.md). Earlier candidates retained.
- Open: BUG-071/072 Fixed — awaiting owner verification; embedded (subframe) PDFs blank;
  XLSX/PPTX not rendered; manual print / Open in app / PDF-viewer Print NOT RUN.
  Next free **BUG-073**.
- **Next:** page sharing slice (`docs/PLAN-SITE-SHARING.md`, owner scope: share the current
  page's link, e.g. Amazon product / YouTube video).

## 2026-10-15 — Claude Code: Electron 44.7.2 + BUG-071 candidate

- Owner decisions: viewable documents open in the viewer by default with Download as
  the option; "site sharing" = page sharing (Amazon/YouTube links); build in logical order.
- **`4d4c2fd`** upgrade to Electron **44.7.2** (Chromium 152.0.7977.149, Node 24.21.0).
  Upstream v44.7.0...v44.7.2 reviewed; BUG-004's internal `-before-unload-fired` emitter
  byte-identical. Full source `npm test` **631/631** PASS, exit 0.
- **`347046a`** BUG-071 fix (Fixed — awaiting owner verification): red shell run reproduced
  the screenshot (`{address:'', security:'New tab'}`), green 27/27; full **632/632** PASS.
- Candidate **`release\electron-4472-2026-10-15\VOID HORIZON-win32-x64\VOID HORIZON.exe`**,
  SHA-256 `41170BEE…51C3` (full in RELEASE.md); fixture companion test-only. `npm run
  test:packaged -- --build-label=electron-4472-2026-10-15` **50/50** PASS, exit 0. First
  package attempt used an invalid label (dots) and wrote nothing; retained log only.
- Owner check: at a playback stop, close the old build, launch this candidate, repeat the
  popup flow from the screenshot; expect `about:blank` + "Blank page · no web address".
- Next: document viewer sub-slice 1 (routing, cache, toolbar, text, "Can't preview").
  Draft patch scripts `tools/patches/viewer-0*.py` are uncommitted work in progress.

## 2026-10-15 — Claude Code: catch-up, roadmap and BUG-071

- Branch `main`, incoming `aa2f2be`, tree clean; local identity `jass3n1337` /
  owner email verified. Node 24.19.0, npm 11.17.0, Git 2.55.0.windows.3, Python
  3.14.7. No VOID HORIZON/Electron process was running. Latest product implementation
  remains **`66d7b34`**, latest test HEAD `be16a41`. This entry is in the ensuing docs
  commit; its own hash is omitted. **No source, test, dependency or lockfile change.**
- **Baseline (Windows 11, automated):** `npm run typecheck`, `npm run lint`,
  `npm run build` PASS, exit 0; `npm run test:unit` **192/192** PASS, exit 0. Logs
  `test-results/catchup-2026-10-15-{typecheck,lint,build,unit}.log`. Native suites,
  full `npm test` and packaged gates NOT RE-RUN (no code changed since the 631/631 and
  50/50 runs). `npm view electron version`: **44.7.2** (pinned 44.7.0).
- **Owner screenshot → new BUG-071 Open (Medium):** a script-opened `about:blank` popup
  showing site-written content is labelled "New tab" with an empty address field
  (`src/ui/browser.ts:42/58/71`). Source-confirmed only; native repro NOT RUN. No
  screenshot or tab titles stored. Next free **BUG-072**.
- **Owner-requested slices recorded (not implemented):** document viewer —
  `docs/PLAN-DOCUMENT-VIEWER.md` (owner brief kept intact, plus catch-up engineering
  notes and proposed sub-slices: backbone/text → PDF → Markdown → DOCX); site sharing —
  `docs/PLAN-SITE-SHARING.md` (Electron `ShareMenu` is macOS-only, so a trusted Share
  panel with copy link/local QR/email link; interpretation needs owner confirmation).
  README Planned lists both.
- Key catch-up finding for the PDF sub-slice: `isAllowedSubframeNavigation` currently
  refuses `chrome-extension:` frames and website views don't set `plugins`, so the
  built-in viewer needs a narrowly scoped allowance; all PDF behavior is unverified.
- Open bugs unchanged otherwise: BUG-021 Blocked; BUG-041/056/058/064 awaiting
  verification; BUG-063/070/071 Open; BUG-065/066 Investigating.
- **Recommended order:** (1) Electron 44.7.2 upgrade + revalidation (previous handoff's
  next slice; the viewer's PDF evidence must be gathered on the final pin), bundling
  the small BUG-071 fix with a red/green popup fixture; (2) document viewer sub-slice 1
  (viewer cache, routing, trusted toolbar with marked Save, plain text, "Can't preview");
  then PDF, Markdown, DOCX; (3) site sharing; BUG-063/070 resource follow-ups between.
- Owner decisions pending: whether previewable documents open in the viewer by default
  (and how that interacts with "Ask where to save each file"); site-sharing scope.

## 2026-10-14 — Codex: final verified save-retry handoff

- Branch `main`; incoming `b58a171` with related uncommitted BUG-064 draft/docs/tests
  and BUG-065/066 investigation records. Reviewed and continued that work; no unrelated
  edits identified, nothing reset/discarded/pushed. Repository-local identity verified.
  Latest product **`66d7b34`**; harness **`6994c7d`** and latest implementation/test
  HEAD **`be16a41`**. Tree clean immediately before these final documentation edits;
  this handoff/hash/candidate record is in the ensuing docs commit, whose own hash is
  omitted. Recheck actual Git status at next startup.
- Delivered **Save failed / Save again… / Show retained file** after Windows refuses
  a selected destination. Original bytes/NTFS origin marking remain, save retry uses
  fresh owner-bound consent without a second request, and cancel/window/private closure
  preserve them. Ownership/substitution guards and started audio/document checks pass.
  Retained `.vhpart` files remain after exit; controls/rows are memory-only. No lock
  bypass, permission changes, forced app closure, reload or media resume action.
- New BUG-067 Verified/Closed: original open retained-save row was pruned at the
  100-record boundary; real Chromium red/green test proves idle rows are pruned instead.
  BUG-068/069 Verified/Closed: looping media evidence now uses real event progression;
  optional screenshots have a three-second deadline and cannot write late/stale images.
  New **BUG-070 Open**: source-confirmed pending Save As admission is still unbounded
  when every record has staging; large native queue reproduction NOT RUN, no owner
  resource failure inferred. Next free **BUG-071**. All entries/hash records updated.
- **Final candidate:** `release\save-retry-final-2026-10-14\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
  Keep its whole folder. The `...-fixture` companion is test-only; all older outputs,
  including the first failed-media-check pair, are preserved. Production app modules
  did not change after the full source gate. Runtime/dependencies/lock/profile schemas
  unchanged. README/ARCHITECTURE/RELEASE/RC checklist name the final candidate; historical
  owner/manual results are retained without attributing them to this new binary.
- **Automated Windows 11 verification**, Node 24.19.0 / npm 11.17.0 / Electron 44.7.0:
  - `npm run typecheck`, `npm run lint`, `npm run build`: final PASS, exit 0;
    `catchup-2026-10-14-{typecheck,lint,build}-delivery.log`.
  - `npm test *> test-results/catchup-2026-10-14-full-final.log`: PASS, exit 0,
    **631/631** (192 unit + 439 native, 0 FAIL/INCONCLUSIVE), including 100–200% scale,
    beforeunload 5/5, HTTPS 14/14, media, storage, first-request protection and launcher.
  - That full run precedes only the remaining **test-only** loop evidence correction;
    final `npm run test:save-as` **21/21 PASS**, exit 0 (`...-save-as-delivery.log`).
    Initial affected folder **11/11**, capture units **3/3** PASS; final package repeats
    actual folder/media/private/marking checks. No later production-module change.
  - `node scripts/package-windows.mjs --build-label=save-retry-final-2026-10-14` and
    the same command with `--fixture`: PASS; final build logs retained.
  - `npm run test:packaged -- --build-label=save-retry-final-2026-10-14`: **50/50 PASS**,
    exit 0 (`...-packaged-final.log`). All **57 app modules + 12 assets** byte-match;
    production startup/storage/cookies, ASAR locked blob save/cancel/unlock/marking/audio,
    private disposal, first-request blocking and directory controls pass.
  - All eighteen BUG-064/066/067/068/069 patch scripts replay zero changes;
    `git diff --check` PASS. Clean install/benchmark NOT REPEATED (pins unchanged).
  - `npm audit --json`: **0 advisories / 157 packages**, exit 0 (`...-audit.json`).
    `npm view electron version`: **44.7.2**; current candidate is 44.7.0, not latest.
- Failed baseline loop comparison, optional capture timeout, BUG-067 red assertion
  and first packaged loop comparison are retained in ignored logs. Missing hidden
  captures are marked NOT CAPTURED; they are not visual evidence. Tests use fresh TEMP
  profiles/downloads and loopback-only servers. No owner profile, downloads, running
  browser/playback, firewall/OS settings, credentials or other project source touched.
- **Manual NOT RUN:** actual new Save again/native picker presentation and original
  owner overwrite refusal recovery; cross-volume/non-NTFS, remaining M2/M5 and original
  BUG-056 owner reopen. BUG-064 remains Fixed — awaiting this original acceptance.
  BUG-021 Blocked upstream; BUG-041/056/058 await owner verification; BUG-063/070 Open;
  BUG-065/066 Investigating. Two passing beforeunload runs and final HTTPS PASS do not
  establish those earlier causes. No daily-driver/Brave-equivalence claim.
- **Next concrete code slice:** upgrade to verified stable Electron 44.7.2, review
  upstream changes/internal beforeunload completion marker, pin/reinstall/setup and
  rerun typecheck/lint/build, native close/media/HTTPS, full source and fresh packaged
  gates. Update actual runtime/Chromium evidence and retain older rollback packages.
  Then BUG-063: metadata/type/16 MiB bound before cache reuse hashing; red/green observer
  controls must prove oversize/link bytes are never read and valid incoming data replaces
  corrupt entries atomically, preserving update/restart/rollback and playing media.
  BUG-070 needs a native all-pending queue boundary/admission test in a later slice.
- **Owner next check:** at a convenient playback stop, close the old build and launch
  final production; Ctrl+J, Ask on, harmless same-name download. Confirm replacement or
  Save failed; Save again after releasing the file/choosing another destination. Cancel
  retains bytes. Do not modify ACLs or force-close apps. Existing folder/M2/M5 checks remain.

## 2026-10-14 — Codex: final loop-safe package evidence

- Latest product implementation is `66d7b34` (BUG-064/067), harness repairs
  `6994c7d` (BUG-068/069). Full `npm test` PASS **631/631**, exit 0, 192 units +
  439 native, zero FAIL/INCONCLUSIVE (`catchup-2026-10-14-full-final.log`).
- First new package run failed on another BUG-068 looping-time comparison in the
  BUG-064 ASAR probe. Corrected the remaining source Save As/ASAR comparisons to
  real media events; no production module changed. Final affected Save As 21/21,
  typecheck/lint/build and fresh package **50/50** PASS, exit 0. This test-only
  completion is in the ensuing commit; final handoff will record its actual hash.
- Candidate `release\save-retry-final-2026-10-14\VOID HORIZON-win32-x64\VOID HORIZON.exe`;
  both final builds PASS, all 57 app modules + 12 assets byte-match. Earlier packages
  retained; `...-fixture` is test-only. Native picker answers remain stubbed; the
  original owner refusal/Save again acceptance and existing manual gates NOT RUN.
- All eighteen BUG-064/066/067/068/069 patch scripts replay zero changes; diff check
  PASS. Final source/package logs retained under ignored `test-results`; all tests
  use new TEMP profiles/files and loopback servers, no owner data or playback actions.
- `npm audit --json`: 0 advisories/157 packages. Runtime stays Electron 44.7.0;
  `npm view electron version` now returns **44.7.2**, released 2026-10-14 with upstream
  backports. Runtime upgrade/revalidation is the next maintenance slice; do not call
  current pins latest. Final candidate docs/hash record are the remaining session work.

## 2026-10-14 — Codex: retained Save again implementation milestone

- Latest committed implementation is harness repair `6994c7d`; this section is in
  the ensuing BUG-064/067 product commit, whose own hash is omitted. Incoming
  save-retry draft is reviewed, completed and included, rather than discarded.
- Completed BUG-064: destination refusal reports Save failed, retains bytes and
  NTFS marking, opens an owner-bound Save again dialog with fresh replacement
  consent, never redownloads, survives cancel/window/private disposal, rejects
  substituted retained files and preserves started audio/document identity.
  Rows/retry controls remain memory-only; retained files remain after exit.
- New BUG-067 red/green actual Chromium boundary protects an open retry at 100
  download records. Native source Save As 21/21 PASS; folder 11/11 PASS; capture
  units 3/3; typecheck/lint/build PASS. All BUG-064/066/067/068/069 patch scripts
  replay zero changes; diff check PASS. BUG-068/069 fixing hash is `6994c7d`.
- Full final `npm test` is still running (`catchup-2026-10-14-full-final.log`).
  New production and companion `save-retry-2026-10-14` builds PASS; native package
  verification awaits the full suite. `npm audit --json`: 0 advisories/157 packages.
  No dependency/lock/runtime/profile-schema change, clean install or bench rerun.
- Commit covers remaining related product/tests/scripts/docs and BUG-066's already
  drafted truthful HTTP-stage diagnostics. The tree will be rechecked before final
  handoff. No unrelated edits identified; TEMP/loopback fixtures only, older packages
  retained. No owner profile/files/playback or firewall/OS settings action.
- BUG-064 Fixed — awaiting original owner acceptance; BUG-067 Verified/Closed.
  BUG-065/066 remain Investigating; final passing rerun alone cannot explain them.
  BUG-063 Open, BUG-021 Blocked, BUG-041/056/058 awaiting owner verification;
  next free BUG-070. Next: finish full/package gates and final candidate docs/handoff.

## 2026-10-14 — Codex: catch-up and verification-harness repairs

- Incoming `main`/`b58a171` had BUG-064 product/test/docs drafts and twelve patch
  scripts uncommitted. Reviewed and preserved that work; no unrelated owner edit
  identified or discarded. Local identity verified; Node 24.19.0/npm 11.17.0,
  Git 2.55.0.windows.3, Python 3.14.7, Electron 44.7.0. Pins/lockfile unchanged.
- Baseline typecheck/lint PASS. `npm test` (build included) exited 1 on the final
  folder-audio comparison: a two-second looping WAV timestamp is not monotonic.
  New BUG-068 corrects the harness with real timeupdate events and final fresh,
  unpaused/audible activity. No production media preferences/seek/resume changed.
- New BUG-069: incoming hidden Save As fixture stalled in optional capture until
  120-second suite timeout. `test/capture.ts` now bounds a request to 3 seconds,
  stops without stacking requests, removes stale artifacts and logs NOT CAPTURED.
  A late-result unit proves it cannot write an image after returning failure.
- Verification: `npm run build`, `npm run typecheck`, `npm run lint` PASS;
  `node --test out/test/unit/capture.test.js` 3/3; source `test:download-folder` 11/11;
  `test:save-as` 21/21 after the pending BUG-067 product fix. Logs prefixed
  `test-results/catchup-2026-10-14-`, capture unit `catchup-BUG-069-unit.log`.
  Failed baseline/red attempts retained. Full final source/package gates pending.
- BUG-067 red control (`catchup-BUG-067-red-control.log`, exit 1) proves the incoming
  pruner removes an open retained-save row at 100 records. The pending fix excludes
  choosing records; real original-dialog placement now passes with one transfer,
  intact destination bytes/ZoneId and exactly 100 rows. Product changes belong to
  the next BUG-064/067 milestone, not this harness-only implementation commit.
- Tree remains dirty with incoming BUG-064 product drafts, BUG-066 diagnostics,
  BUG-067 fix/regression/scripts and architecture docs. This handoff is in the
  ensuing harness commit; its own hash is deliberately omitted. No push/reset,
  owner profile/download/playback or Windows setting action. TEMP/loopback only.
- BUG-068/069 Verified/Closed for their harness defects. BUG-064/067 await final
  gates; BUG-065/066 Investigating, BUG-063 Open; BUG-021 Blocked; BUG-041/056/058
  Fixed — awaiting owner verification. Next free BUG-070. Next: finish the running
  full suite and labeled Windows packages, update candidate docs and commit product.

## 2026-10-13 — Codex: BUG-064 overwrite refusal reproduction milestone

- Incoming `main`/`97d6b34`, clean; local identity/toolchain verified. Owner supplied
  screenshots of Windows replacement confirmation then EPERM/default-folder completion.
  No document contents, private filename/path, chat/account URL or screenshot copied.
- New **BUG-064 Investigating**, next free **BUG-065**. Source reproduction uses
  `test/fixtures/file-lock.ts`: hidden PowerShell owns a read-sharing handle on a
  named disposable TEMP fixture; Windows denies replacement. Existing normal-file
  overwrite still works. The owner's precise permission/lock cause is unknown.
- Baseline typecheck/lint/build PASS; path/consent tests PASS and Save As **17/17** PASS
  (`bug064-baseline-*.log`). `npm run test:save-as` with the new regression fails
  as intended on incoming code: desired save-failed, actual completed after EPERM
  fallback (`bug064-native-red.log`). The reproduction is included in the ensuing
  focused test commit, not presented as a green feature gate.
- Product save-retry implementation remains uncommitted for the next fix milestone;
  do not interpret this as a clean tree. Focused source draft already passes 18/18
  after waiting for the actual enabled control between retry clicks; first draft
  test timed out on a still-disabled renderer button, preserved in the first green log.
- Next: finish Save failed/retained bytes/Save again ownership, private/late-close and
  no-redownload regressions; full source/package gates and new labeled candidate. Do
  not force-remove original files, bypass locks/change ACLs or reload owner playback.

## 2026-10-13 — Codex: audited download-folder milestone

- Branch `main`, incoming `1a3b813`, clean; no owner edits. Local identity applied/
  verified. Audit implementation **`3ddad57`** fixes BUG-060/061. Latest implementation
  **`7831693`** (`feat: choose and persist the default download folder`). Working tree
  was clean immediately after that commit; this final hash/handoff update is in the
  ensuing docs commit, whose own hash is deliberately omitted. Recheck Git at startup.
  Nothing pushed/reset/discarded/published; no unrelated user edits left behind.
- Delivered **Downloads → Change folder… / Reset to default**. Paths come from an
  owner-bound native directory dialog and are validated in main; IPC carries no path.
  Normal schema-6 preferences apply before first transfer. Older schemas load unchanged
  and are backed up at first save; 512 KiB read/write cap includes path/Unicode overhead.
  Older binaries leave schema 6 readonly and use defaults; use the new candidate.
  Private choices are independent/unsaved, avoid recent documents and clear on disposal.
  Existing files/active transfers/Save As staging/fallback keep original destinations.
  Invalid/unavailable custom folders fail visibly without recreation or silent fallback;
  Reset restores Windows Downloads/VOID HORIZON. No page reload or media control action.
- Key files: `download-folder.ts`, `downloads.ts`, `preferences.ts`, `main.ts`,
  `browser-shell.ts`, shared command/state parser, UI `browser.ts`/`index.html`.
  Shared `test/download-folder/checks.ts` runs actual source/ASAR transfers, NTFS marking,
  picker ordering, normal restart, failed saves, private disposal, late answers,
  minimum geometry and audio continuity. Five folder units include junction refusal.
- Candidate **`release\download-folder-2026-10-12\VOID HORIZON-win32-x64\VOID HORIZON.exe`**;
  keep the whole folder. The `-fixture` folder is test-only; older outputs preserved.
  Executable SHA-256 `1CF0C058D6B57E5608F2393596A346A6439E8FC5F0C1BD170BFDA49990A50452`.
- Windows automated verification, Node 24.19.0 / Electron 44.7.0:
  - `npm run typecheck`, `npm run lint`, `npm run build`: PASS, exit 0. Final lint
    also passes with the cache probe (`download-folder-lint-with-probe-final.log`).
  - `npm test *> test-results/download-folder-full-final.log`: **626/626 PASS**,
    **exit 0**, explicit `download-folder-full-final-exit.txt`: 191 units + 435 native,
    including 87 spike/0 INCONCLUSIVE and folder **11/11**. Retained media/private/
    unsaved/HTTPS/permissions/storage/restore/launcher/startup/socket/accessibility gates.
  - First expanded full run stopped on scheduled test's stale schema-5 assertion;
    it now requires schema 6 and the complete repeat passes. First new harness read
    a destroyed private-window ID/closed UI view (BUG-062), corrected by capture-before-
    close and repeated-cleanup guard; focused 10/10, expanded source/ASAR 11/11 PASS.
    Failed/red logs remain ignored and are not accepted as PASS.
  - `node scripts/package-windows.mjs --build-label=download-folder-2026-10-12`, then
    the same command with `--fixture`: PASS, no overwrite; `download-folder-{package,
    fixture}-build.log`.
  - `npm run test:packaged -- --build-label=download-folder-2026-10-12`: **49/49 PASS**,
    **exit 0** recorded in `download-folder-packaged-exit.txt`; all **57 app modules +
    12 assets** byte-match source/build. Actual production restart/storage/cookies and
    ASAR native folder/media/player/NTFS/private cleanup pass. No fixture in production.
  - Audit red controls 4/4 fail on incoming modules; recovery/retention 9/9, library
    7/7 and updates 5/5 PASS before feature; final source/package retain fixes.
  - `npm audit --json`: **0 advisories/157 packages**, exit 0. Runtime/production/
    packaging pins current per outdated query; newer dev compiler/types/lint patch
    recorded in audit, no dependency/lockfile changes. Clean install/bench NOT REPEATED.
  - All six new Python patches replay 0 changes; `git diff --check` PASS. UI-only
    minimum-size capture inspected: new controls readable/reachable.
- [Full audit](docs/AUDIT-2026-10-12.md): security/IPC/profile/Shield/download/storage/
  lifecycle/dependency/package review. BUG-060/061 Verified/Closed (`3ddad57`), BUG-062
  closed harness defect. New **BUG-063 Open, Low**: cache update/reuse hashes oversized
  existing list files before checking size. `node tools/audit-cache-reuse.mjs` reproduces
  **16 MiB + 1** synchronous read then correct replacement, on a guarded new TEMP cache;
  ignored `audit-cache-reuse.json`. Not an established remote exploit/OOM/audio failure.
- Existing open: BUG-021 Blocked, BUG-041/056/058 Fixed — awaiting verification;
  BUG-063 Open. **Next free BUG-064**. BUG-058 new companion side passes; owner no-prompt
  acceptance and original BUG-056 owner reopen remain pending.
- Safety: new TEMP profiles/downloads and loopback fixtures only. No owner profile,
  Downloads folder, running process/playback, firewall/settings, credentials or other
  app sources touched. Real new folder-picker appearance/selection **NOT RUN** (answers
  stubbed); original manual M2/M5 and new owner acceptance remain. No daily-driver claim.
- Next concrete task: BUG-063 regular-file/16 MiB bound before reuse hashing; red/green
  observer controls must prove oversized/link contents are never read while correct
  incoming bytes replace corruption atomically. Rerun update/restart/rollback/media and
  typecheck/lint/build; rebuild/verify a new candidate if app code changes. Manual next:
  at a convenient playback stop, close old build, launch new production, Ctrl+J → Change
  folder, choose a harmless local folder, download a small file, then Reset and confirm
  the next file uses Windows Downloads/VOID HORIZON. Retain BUG-056/M2/M5 checks.

## 2026-10-12 — Codex: audit recovery milestone

- Incoming `main`/`1a3b813`, clean; no owner edits. Local Git identity applied/verified.
- Audited source/security/storage/download/Shield/lifecycle/package boundaries and
  current dependency state; [audit](docs/AUDIT-2026-10-12.md). Baseline all 606 checks
  PASS; numeric final shell status not recovered from initial yielded call. Final
  feature suite will record it. Typecheck/lint PASS, audit 0 advisories/157 packages.
- New BUG-060/061 reproduced red (4 failing tests) and fixed: history retries confirmed
  disk deletion before saving later visits; filter manifest reads capped at 64 KiB.
  `src/main/history.ts`, `src/main/shield/filter-cache.ts`, `audit-recovery.test.ts`,
  idempotent `tools/patches/audit_2026_10_12_recovery.py`. Focused units 9/9, native
  library 7/7, updates 5/5, typecheck/lint/build PASS, exit 0. Bugs Verified/Closed.
- Implementation is in the ensuing focused commit; next handoff records its hash.
  The uncommitted new `src/main/download-folder.ts` belongs to the next feature slice
  and is deliberately excluded from this audit commit. No runtime/dependency changes.
- Next: finish the owner's Downloads default-folder Change/Reset request, normal
  persistence/private isolation, safe unavailable paths, no active-download moves;
  full suite and new labeled package/fixture gates. Existing BUG-021/041/056/058 remain;
  next free BUG-062. TEMP fixtures only; no owner profile/Downloads/process changes.

## 2026-10-12 — Claude Code: catch-up, M2 firewall prompt identified, BUG-058/059

- Branch `main`; incoming `22a064d`, clean. Implementation commit **`a86402d`**
  (`fix: BUG-058 loopback-only test fixtures and BUG-059 HTTPS wait`). This handoff
  and the tracker hash record are in the ensuing docs commit; its own hash is omitted.
  Nothing pushed. Local identity verified (`jass3n1337` / repository-local email).
  Toolchain: Node 24.19.0, npm 11.17.0, Git 2.55.0.windows.3, Python 3.14.7.
- **Discrepancy:** the previous handoff said the owner's uncommitted
  `docs/RC-CHECKLIST.md` edit stayed dirty. At startup the file was byte-identical to
  HEAD (blob `147d10a`), rewritten 21:46, two minutes after `22a064d`; no stash. Who
  restored it is unknown; the edit (older 17:52 M12/586 evidence) is gone. With no
  pending owner edit, the checklist now names the current candidate
  `startup-cache-2026-10-12`, BUG-056 Fixed — awaiting, and 606/606.
- Baseline before changes: typecheck/lint/build PASS; full `npm test` **600/600**
  (`claude-2026-10-12-full.log`), matching Codex.
- **M2 answered (read-only firewall listing):** 12 inbound Allow rules (TCP+UDP,
  Public) for `electron.exe`, `release\0.0.1`, `release\fixture`, `rc-b4ee3bf` and three
  `-fixture` packages; none for the production builds the owner browses with. The
  prompt is the Windows Defender Firewall prompt, raised by fixtures binding `::`.
- **BUG-058 (Medium, Fixed — awaiting verification):** `test/fixtures/loopback.ts`
  serves `127.0.0.1` + same port on `::1`. A first IPv4-only attempt (never committed)
  failed `test:private` deterministically: measured in Electron, Chromium tries `::1`
  first and adds ~300 ms per connection on fallback. The TLS fixture keeps its original
  `127.0.0.1`-only bind (it never bound a wildcard): with `::1` the HTTPS suite stalled
  in 3 of ~20 runs vs 0/10 IPv4-only; cause not isolated (Node TLS client 900/900 and a
  Chromium stress had no losses through the handoff). Regressions: static listener
  scan + helper unit, endpoint classifier unit, `test:sockets` in `npm test`.
- **Product socket evidence (not a defect):** idle browser 0 endpoints. A
  permissionless `RTCPeerConnection` page: 2 ephemeral UDP binds on `0.0.0.0`/`::`
  plus, in 1 of 3 snapshots, the mDNS responder on UDP 5353; no TCP listener; page sees
  only an mDNS-named candidate. Chromium default (as Chrome/Brave). Documented in README
  Troubleshooting / ARCHITECTURE. A WebRTC IP-handling setting is an **owner decision**,
  not implemented. `npm run probe:sockets` (not in `npm test`: may prompt on a new exe).
- **BUG-059 (Low, Verified/Closed):** HTTPS `basic()` asserted `frame-ok.png` arrival
  order; now waits for all six resources, then named asserts. 10/10 A/B runs PASS.
- Verification on final tree: typecheck/lint/build PASS; full `npm test`
  **606/606 PASS** (182 unit + 424 native, 0 FAIL/INCONCLUSIVE; `bug058-full.log`);
  `npm run probe:sockets` 3/3; both patch scripts replay 0 changes; `git diff --check`
  PASS. **NOT RUN:** freshly labeled fixture package + `test:packaged` (existing fixture
  packages still hold the old bind), clean install, audit (no dependency change).
- Safety: firewall rules only read, never changed. Tests used fresh TEMP profiles; no
  owner profile, process or playback touched. Scratch diagnostics stayed in the session
  scratchpad; temporary `out/` instrumentation was removed by the rebuild.
- Open: BUG-021 Blocked; BUG-041, BUG-056, BUG-058 Fixed — awaiting verification.
  Next free **BUG-060**.
- Next concrete task: owner launches `release\startup-cache-2026-10-12` production
  normally, then again (BUG-056; M2: expect no prompt; Cancel is safe if one appears
  on a WebRTC page), then M5 Ask off/ZoneId/claude.ai. Optional owner cleanup of the
  12 firewall rules (README Troubleshooting, needs admin approval). At the next real
  candidate build, build the labeled fixture companion and run `test:packaged` to
  close BUG-058's package side; confirm no firewall prompt appears during it.

## 2026-10-12 — Codex: final startup milestone handoff

- Branch `main`; incoming `a5aca0c`. Probe milestone **`0d1a445`**; latest
  implementation **`9cb810e`** (`fix: BUG-056 exit secondary before native cache startup`).
  This handoff/hash record is in the ensuing docs commit, whose own hash is omitted.
  After it, only the owner's saved **`docs/RC-CHECKLIST.md`** edit remains dirty;
  its SHA-256 is unchanged from startup. Nothing pushed or discarded.
- Delivered: secondary startup exits before native GPU-cache collision after lock
  forwarding. Normal windows, beforeunload, persistent stores, private disposal and
  media behavior remain in their existing paths. Bounded fixture output and real
  server storage/blocking checks cover cold/immediate/reused/overlapping/simultaneous
  starts and dormant restore. BUG-057 repairs the new probe's ready-window close.
- Candidate: **`release\startup-cache-2026-10-12\VOID HORIZON-win32-x64\VOID HORIZON.exe`**.
  Keep the whole production folder; `...-fixture` is test-only. Older folders remain.
  Product runtime/dependencies/lockfile/profile schemas unchanged. No cache repair,
  profile migration, GPU disabling, Windows settings or owner's playback action.
- Exact automated verification on Windows 11 / Node 24.19.0 / Electron 44.7.0:
  - `npm run typecheck`, `npm run lint`, `npm run build`: final **PASS**.
  - `npm test *> test-results/bug056-full.log`: **PASS**, exit 0, **600/600**
    (178 unit + 87 spike/0 INCONCLUSIVE + 335 native). This full pass preceded the
    final test-only BUG-057 close repair; no product module changed afterward.
  - `node out/test/startup-cache/close-control.js`: final **2/2 PASS**,
    `bug057-close-control.log/json` (early taskkill status 0 leaves process running;
    PID/title-bound helper waits for a fresh delayed hidden window and closes normally).
  - `npm run test:startup-cache *> test-results/bug057-source-green.log`: final
    **7/7 PASS**, zero cache errors, complete output after close repair.
  - `node scripts/package-windows.mjs --build-label=startup-cache-2026-10-12` and
    `node scripts/package-windows.mjs --fixture --build-label=startup-cache-2026-10-12`:
    **PASS**, new folders, no overwrite (`bug056-package-build.log`, `bug056-fixture-build.log`).
  - `npm run test:packaged -- --build-label=startup-cache-2026-10-12 *> test-results/bug056-packaged.log`:
    **38/38 PASS**, all 56 app modules + 12 assets match current build; actual primary/
    secondary startup/storage, cookies, media, NTFS downloads and private cleanup.
  - `npm audit --json *> test-results/bug056-audit.json`: **0 advisories/157 packages**.
  - All five new Python patches rerun **0 changes**, `git diff --check` **PASS**.
  - Sandbox process-spawn EPERM: same commands with subprocess approval PASS;
    application sandbox/TLS/ACL unchanged. Original red runs preserved; old package
    fails the desired cache regression. Failed first final-probe close retained under
    `bug057-first-failure.json`, not accepted as PASS. Control-draft assumptions were
    corrected before verification; no owner process was terminated.
- Manual NOT REPEATED: owner profile/cookies/logins, actual Windows prompt/Save As,
  physical devices/sleep/DPI/Narrator; prior owner evidence remains historical.
  Clean install and performance/Brave comparison NOT REPEATED (no dependencies changed).
- Bugs: **BUG-056 Fixed — awaiting verification** of the original owner reopen;
  reproduced overlap mechanism is automated source/package verified. **BUG-057
  Verified/Closed**, fixture defect. **BUG-021 Blocked**, **BUG-041 Fixed — awaiting
  owner attribution acceptance**. Next free **BUG-058**.
- Documentation differences: README's stale YouTube "acceptance pending" bullet
  corrected and latest executable link updated. The incoming checklist edit restores
  older 17:52 M12/586 evidence; it is deliberately untouched. Later 21:47 M12/590
  evidence stays in README/manual acceptance/HANDOFF; reconcile that owner edit when
  its intent is known. New candidate evidence is recorded separately here and in RELEASE.
- Next concrete task: at a convenient playback stop, close the old browser and launch
  the production candidate above normally, then launch it once more. Acceptance:
  no cache errors, retained saved state, no unexpected reload/audio interruption.
  Do not repeat the already completed backup. A primary-only cache recurrence needs
  scoped owner-supplied error/path evidence; never wipe storage. Then finish M2 prompt
  type and M5 Ask off/ZoneId/claude.ai; these remain release gates. No daily-driver claim.

## 2026-10-12 — Codex: BUG-056 source/package fix and BUG-057 probe repair milestone

- Branch `main`; reproduction/probe commit **`0d1a445`**. Source fix is in the
  ensuing implementation commit; final handoff will record its hash. Owner's saved
  `docs/RC-CHECKLIST.md` edit remains unstaged and untouched (SHA-256
  `9DD3B3665BA0D8642C3F2AFDC966F6D8DA4085C519F072FE1B67B6F8E9A167D2`). No push.
- `src/main/main.ts`: only lock-losing startup uses supported `app.exit(0)` after
  forwarding. `app.quit()` deferred shutdown formerly permitted shared native GPU
  cache initialization in that windowless process. Primary shutdown/unsaved/profile/
  private handlers untouched. No cache, storage path, ACL, GPU setting or hook change.
- Bounded probe recognizes persistent-cache sharing failures too. `test:startup-cache`
  requires complete output and zero errors; wired into source and actual production
  package gates. Fixed probe metadata has neutral outcome labels; diagnostics can
  still record reproductions. Python anchor patches rerun idempotently.
- Typecheck/lint/build PASS. Full `npm test *> test-results/bug056-full.log` exit 0,
  **600/600**: 178 unit, 87 spike (0 INCONCLUSIVE), 335 other native, including startup
  7/7 and all media/unsaved/private/DPI/HTTPS/restore/launcher checks. The unchanged
  old package fails the desired cache assertion (red); fixed source captures zero.
  First probe-label/comment-only follow-up timed out closing the dormant window
  after 5 PASS/zero cache errors (`bug056-final-source-probe.log`); BUG-057 logged.
  Native control proves taskkill can report 0 before HWND readiness while the fixture
  stays alive. Reused PID/title-bound `WindowProbe.cs` in `close-window.ps1` to wait
  for/post WM_CLOSE and record bounded helper output. Controls 2/2, final repaired
  source startup 7/7 and actual production package startup 7/7 PASS. BUG-057 closed
  as harness defect; exact HWND state of first failure was not captured. Early
  control drafts assumed first stdout chunk/return code, corrected before acceptance.
  Final typecheck/lint/build and all patch replays PASS.
- `npm audit --json *> test-results/bug056-audit.json`: 0 advisories/157 packages.
  Dependencies/runtime/lockfile unchanged; no repeat clean install required.
- New production/companion label `startup-cache-2026-10-12` built successfully;
  old packages preserved. Package gate **38/38 PASS** (`bug056-packaged.log`), all
  56 app modules/12 curated assets byte-match, audio/download/private backends intact.
  Full source 600/600 preceded the final test-only close repair; affected native
  source/package gates rerun after it. No owner-profile reads/process kills/playback
  actions. All fixture data
  lives in fresh TEMP profiles or ignored reports; test children only are closed.
- BUG-056 Fixed — awaiting verification (original owner reopen only pending);
  BUG-021 upstream/Blocked; BUG-041 awaiting owner attribution acceptance. No distinct
  new product defect attributed; BUG-057 Verified/Closed, next BUG-058.
  Next: record implementation hash and candidate link in final handoff, then owner
  confirms original reopen/secondary launches and M2/M5 gates. No new backup needed.

## 2026-10-12 — Codex: BUG-056 disposable startup reproduction milestone

- Branch `main`, incoming `a5aca0c`; owner edit `docs/RC-CHECKLIST.md` preserved.
  That edit restores older 17:52 M12/586 evidence; current README/acceptance history
  retains the later 21:47 M12/590 evidence. Do not silently overwrite the owner file.
- Local Git identity applied/verified; Windows 11, Node 24.19.0, npm 11.17.0,
  Git 2.55.0.windows.3, Python 3.14.7. No dependency/runtime/lockfile changes.
- Baseline typecheck/lint/build PASS, units 175/175 and unchanged production packaged
  instance 7/7 PASS. Sandbox spawn EPERM rerun with subprocess approval PASS.
- Added `test/startup-cache/run.ts`, bounded output helper/3 passing units and
  `probe:startup-cache`; [method/evidence](docs/STARTUP-CACHE.md). Probe source and
  unchanged package each PASS 6 behavior checks, reproduce 6 disk/GPU error lines
  only in secondary launches; one also names GPUPersistentCache with sharing error.
  Cookie/local-storage/server-observed protection and dormant restore are intact.
  This reproduces a mechanism, not the owner's exact earlier process state.
- Open BUG-021 Blocked, BUG-041 Fixed — awaiting verification, BUG-056 Investigating;
  next BUG-057. No new distinct product defect found. Only fresh TEMP profiles,
  ignored bounded fixture reports; no owner data/process/playback touched.
- Next: prove a secondary-only supported immediate exit avoids native cache startup,
  preserving forwarding, storage and primary/media shutdown. Source fix requires
  full checks and a separate labeled production/companion package; retain old builds.
  This checkpoint is included in the ensuing test milestone commit.

## 2026-10-11 — Codex: 21:47 backup/reopen evidence and cache-error triage

- Branch `main`, incoming **`042507a`**, initially clean. Latest implementation
  **`6fb5121`** (package verifier); production code/package **`adf5f82`**. This
  handoff is included in the ensuing docs commit; its own hash is omitted. Only
  README, Bug Tracker, this handoff and three release/acceptance docs changed.
  No incoming saved edits, push, dependency, runtime or package change.
- Repository-local identity reapplied and verified: `jass3n1337` /
  `53981802+trilogydg503@users.noreply.github.com`; no global change. `.git` writes needed escalation.
  Toolchain: Node 24.19.0, npm 11.17.0, Git 2.55.0.windows.3, Python 3.14.7.
- Supplied screenshot shows grouped `. { ... }` profile backup with `>>` prompts,
  one backup success, Explorer command, production launch without profile override,
  Saved tabs, Bookmarks and Shield On. Owner reports bookmarks/history all there.
  **BUG-055 closed** with this interactive evidence plus prior disposable refusal/
  copy checks. **M12 PASS for recorded saved state**; tally **11 PASS, 2 partial**
  (M2 prompt type and M5 Ask off/ZoneId/claude.ai). No backup completeness or website
  cookie/login inspection. "No user data loaded" is ambiguous; optional clarification
  requested, no reply received at handoff. Saved websites are deliberately dormant;
  open a saved tab explicitly to navigate. If the owner means missing logins, treat
  that as new evidence to investigate, not as already verified cookie survival.
- **BUG-056 Investigating (Low):** screenshot console reports disk cache access
  denied and GPU cache creation failure while the app runs. Root cause, exact path,
  recurrence and functional impact unknown. Reviewed production startup/single-instance
  lock, persistent `horizon` partition and Electron's documented sessionData paths.
  No cache deletion/relocation, GPU switch, ACL change or stderr suppression.
- Documentation discrepancy corrected: README/RC latest full count was still 586;
  preceding Claude handoff/log records **590/590** on `4505643` (four verifier units
  added). Historical 586 production-slice evidence remains labeled. Full suite was
  not rerun this turn; source/package unchanged.
- Fresh automated verification:
  - `npm run typecheck`, `npm run lint`, `npm run build`: **PASS**.
  - `npm run test:unit *> test-results/catchup-2026-10-11-unit.log`: **175/175 PASS**.
  - `npm run test:restore *> test-results/catchup-2026-10-11-restore.log`: **9/9 PASS**,
    including zero automatic restored-page requests, explicit protected navigation,
    media activation, corrupt-file recovery, private exclusion and Stay behavior.
  - `npm run test:instance -- "--packaged-exe=C:\Void Horizon\release\youtube-xhr-2026-10-11\VOID HORIZON-win32-x64\VOID HORIZON.exe" *> test-results/catchup-2026-10-11-instance.log`:
    **7/7 PASS**, production startup/forwarding/idle pruning/normal restart/crash recovery.
  - Initial sandbox runs: unit `spawn EPERM`, native Electron install-dir ACL refusal.
    Same commands rerun with escalation PASS; no ACL mutation. NOT product regressions.
  - `git diff --check`: **PASS**. Full package gate, clean install, online audit and
    new manual device/download/prompt checks **NOT REPEATED**.
- Safety: tests use their own TEMP profiles and local fixture server; no owner
  profile read/write, backup execution, process termination or playback control.
  Read process IDs/names only during test execution; that snapshot does not prove
  which processes were running at the screenshot's earlier cache failure. Screenshot
  stays in place; no personal bookmark/page/account data copied or committed.
- Open: **BUG-021 Blocked**, **BUG-041 Fixed — awaiting verification**, **BUG-056
  Investigating**. Next free **BUG-057**. Prior YouTube/DRM/filter limitations unchanged.
- Next concrete task: add bounded successful-launch stderr capture to a disposable
  production startup probe; compare cold/reused/immediate/overlapping launches for
  BUG-056, identify actual cache path and failure before changing storage. Acceptance:
  reproducible evidence or clearly labeled no-reproduction, no owner-profile mutation,
  preserved cookies/local storage, Shield before first request and media continuity.
  Owner M2/M5 steps remain in `docs/RC-CHECKLIST.md`; do not repeat M12 backup.

## 2026-10-11 — Claude Code: owner 17:48–17:52 results

- Branch `main`, incoming `5e728a3`, clean. Docs-only; this handoff is in the ensuing
  docs commit. No code/package/profile change, no new bug ID (next **BUG-056**).
- Four VOID HORIZON screenshots viewed in place. Checklist now **10 PASS** (M1, M3,
  M4, M6, M7, M8, M9, M10, M11, M13), **3 partial** (M2, M5, M12), no FAIL.
  - M5 overwrite **PASS** in VOID HORIZON: 50 MB ZIP 52,445,335 bytes complete, then
    Windows "already exists… replace it?" from the app's "Save download as" dialog.
  - M6 PASS by owner report (closing a playing tab stops the sound).
  - M12: History 112/112, bookmarks and Balanced mode intact after the reopen; the
    window showed only a New tab. Earlier screenshots today show saved-tab restore
    working, so ask whether tabs were open at close before suspecting a defect.
  - M2: owner says a prompt appears on each new build and they click Allow. "Allow"
    suggests a Windows Defender Firewall prompt rather than SmartScreen, which would
    mean Chromium opened a listening socket (for example mDNS/discovery). Unconfirmed;
    if it is the firewall prompt, investigate under BUG-056 what listens and whether
    it can be disabled. Denying inbound access should not affect normal browsing.
- Open question for the owner: the 17:52 History shows Dailymotion
  `video/xblqpye` visited at 17:50, the same video that was playing in the private
  window at 17:39. A 17:50 timestamp is a new visit after the relaunch, most likely in
  a normal window; if it was opened in a private window, that is a privacy defect
  to log at once. Automated five-backend private cleanup still passes.
- Open: BUG-021 Blocked; BUG-041 and BUG-055 Fixed — awaiting verification.
- Next: owner answers M2 prompt type, M12 tabs-at-close and the 17:50 entry, then
  M5 Ask off/ZoneId/claude.ai.

## 2026-10-11 — Claude Code: owner 17:26–17:45 results; BUG-055 backup guide

- Branch `main`, incoming `6379c74`, clean. Fix commit **`9b67346`** (docs-only
  defect). This handoff is in the ensuing docs commit; its hash is omitted. No push,
  no code/package/profile change; the owner's real profile was never accessed.
- Eight owner screenshots viewed in place, not copied; unrelated personal/page
  details not recorded. Results in `docs/RC-CHECKLIST.md` section B and the
  follow-up table in `docs/MANUAL-ACCEPTANCE-2026-10-11.md`:
  **PASS** M1, M3, M4, M7, M8, M9, M10, M11, M13; **partial** M5, M6, M12;
  **NOT RUN** M2; no FAIL.
- Honesty notes: the 17:33 "won't overwrite" screenshots are **Brave** on chatgpt.com
  (Brave's tab strip, lion icon and "wants to save" dialog), so the overwrite step is
  not established for VOID HORIZON. M11's History check is by owner report only.
  M12's backup is shown, but a reopen after the backup is not yet reported.
- `router.lan/` → `https://router.lan/` failed with the toolbar "Page could not load"
  message and a blank page. This is the designed behavior (HTTPS only, no automatic HTTP
  fallback) plus the documented limited error UX; no bug. A future in-page error with
  an explicit "Open over HTTP" action would make this clearer; it's a feature, not a defect.
- **BUG-055** (Low, Fixed — awaiting verification): the 17:45 screenshot shows
  Windows PowerShell running each pasted backup line at its own prompt, so a guard's
  `throw` could not stop `Copy-Item`. The step-2 block is now one dot-sourced `. { }`
  block with no blank lines. A scratchpad check (not shipped) passes parse, refuse and
  copy cases against throwaway `APPDATA`/`USERPROFILE`. Interactive paste NOT RUN by
  the agent. This turns the earlier handoff's "observation" into a tracked defect.
- Verification: prose-only changes; tests/build not rerun. The full suite from the
  previous entry stays the baseline (590/590 on `4505643`). `git diff --check` PASS.
- Open: BUG-021 Blocked, BUG-041 and BUG-055 Fixed — awaiting verification. Next
  **BUG-056**.
- Next for the owner: in VOID HORIZON, the M5 overwrite with Ask on, Ask off,
  `Zone.Identifier` and claude.ai; M6 close a playing tab; M12 reopen after backup;
  M2 note any Windows prompt. The next backup paste should show `>>` lines (BUG-055).

## 2026-10-11 — Claude Code: catch-up review of Codex work; RC checklist reconciled

- Branch `main`, incoming `4505643`, clean; local identity verified
  (`jass3n1337` / repository-local email). Latest implementation remains `6fb5121`;
  production package/code `adf5f82`. Docs-only turn. This handoff is included in the
  ensuing docs commit; its own hash is omitted. No push, no package/profile change.
- Reviewed every Codex commit since `e70d73b`: early YouTube player-data preload
  (`youtube-preload.ts`, `youtube-policy.ts`, sync policy handler in `cosmetics.ts`,
  `SiteExceptions` observers), subframe cosmetics (`frame-cosmetics.ts`, attached in
  `TabManager` before navigation), labeled package builds, the 56-module/12-asset
  freshness gate, the rule audit tool and all new docs. No new product defect found;
  no bug ID allocated; next stays **BUG-055**. Isolation flags, IPC sender/frame
  validation and the single `webRequest` owner are unchanged.
- Observations, not defects (no evidence of user impact):
  - The YouTube preload sends one synchronous IPC on every top-level http(s) page
    load, not just YouTube; non-player origins get `null`. Cheap today, but a busy
    main process would delay first script on every site. If timing work resumes,
    pre-filter in the preload on the fixed origins plus `.localhost` fixtures.
  - `PROFILE-BACKUP.md` relies on `throw` in a pasted multi-line block to stop
    `Copy-Item`. If a console runs pasted lines one by one, the guards would not
    stop later lines (worst case: a backup of a running profile, never a delete).
    Wrapping guards and copy in one `& { ... }` block would make it paste-proof.
- **RC checklist reconciled.** Codex left `docs/RC-CHECKLIST.md` untouched because
  Typedown showed unsaved edits; Git showed no saved change at session start and the
  owner asked for the update. Section B now carries the recorded owner evidence from
  `MANUAL-ACCEPTANCE-2026-10-11.md`: **PASS** M1, M7, M8, M9, M10, M13; **partial**
  M3, M4, M5, M6, M11; **NOT RUN** M2, M12; no FAIL. Nothing promoted beyond the
  reports/screenshots. Remaining owner steps are listed at the top of section B.
  The M12 inline backup snippet (no running-process guard) was replaced by a link
  to `PROFILE-BACKUP.md`. README, RELEASE and the acceptance notes no longer say the
  checklist is untouched. Typedown was still running; if it still holds the old
  buffer, reload rather than save over the reconciled file.
- Verification on Windows 11 / Node 24.19.0 / npm 11.17.0, Git 2.55.0, Python 3.14.7:
  - `npm run typecheck`, `npm run lint`, `npm run build`: PASS.
  - `npm run test:unit`: **175/175 PASS** (`claude-catchup-unit.log`).
  - `npm test *> test-results/claude-catchup-full.log`: exit 0, **590/590**
    (175 unit + 415 spike/native PASS lines, 0 FAIL/INCONCLUSIVE): the prior 586
    plus Codex's four freshness units, now run in one full pass on HEAD.
  - `git diff --check`: PASS. Package, `npm ci`, audit not rerun (no code/dep change).
- Open: BUG-021 upstream/Blocked; BUG-041 Fixed — awaiting owner acceptance of the
  harness attribution (Narrator PASS does not settle it). Next **BUG-055**.
- Next: owner finishes the listed partial/NOT RUN gates (M12 backup/reopen first);
  record each result individually and log any FAIL under BUG-055.

## 2026-10-11 — Codex: manual reports and clearer M12 profile backup notes

- Branch `main`, incoming `c7cf204`, clean; local identity verified. Latest
  implementation remains `6fb5121`; production package/code `adf5f82`. Only docs
  change in this turn. This handoff is included in the ensuing docs commit; its
  own hash is omitted. No push, runtime/profile/package changes or new bug ID.
- Owner confirms icon in all requested appearances; Narrator works; physical
  sleep/wake preserves paused YouTube until Play; scaling works; fullscreen exits
  through Exit, Escape and F11. Viewed two referenced 16:56 scaling images in
  place; exact scaling percentages/runtime hashes not captured. Other supplied
  images establish readable Strict Shield with 10 page/161 window blocks and
  downloaded lists dated 13:38 UTC, and expected bare `router.lan` search behavior.
  `router.lan/` is direct navigation; no address defect is established.
- First ZIP image was Brave; owner then supplied 17:10 explicit VOID HORIZON
  evidence: Ask where to save enabled, ZIP completed at 5,216,156/5,216,156 bytes,
  Show in folder and matching file visible in Explorer. ZIP/extraction reported
  working. Overwrite prompt, Ask off, ZoneId and claude.ai remain separate manual
  steps, not inferred from a completed transfer screenshot.
- New `docs/MANUAL-ACCEPTANCE-2026-10-11.md` records named M1–M13 evidence and
  scoped PASS/partial/unreported outcomes. `docs/RC-CHECKLIST.md` was shown open
  with unsaved Typedown edits; deliberately left byte-for-byte untouched despite
  clean Git state, to preserve that editing session. Reconcile only after owner
  saves it. No screenshots copied or unrelated page/account details recorded.
- New `docs/PROFILE-BACKUP.md` explains M12 in plain steps: close normal/private
  browser windows, open ordinary PowerShell, guard running packaged processes and
  source/destination paths, copy the normal profile into a unique timestamped user
  folder, open it in Explorer, then relaunch normally and inspect saved state.
  Defines every variable/flag, what is included, failure behavior and the distinct
  backup/reopen checks. No actual owner backup was run or private sessions retained.
  No restoring/deleting/moving original files or automatic process kill.
- README and release notes link to both documents. Existing verification baseline
  read from prior logs: 175/175 units and 31/31 package gate; last full production
  suite 586/586. Tests/build/package not repeated for prose-only changes. Markdown
  diff and PowerShell example syntax are checked before commit; no examples execute
  against the owner's profile.
- BUG-021 remains upstream/Blocked; BUG-041 Fixed — awaiting explicit acceptance
  of historical harness attribution. BUG-053/054 closed; next BUG-055. No new
  product defect from these reports. Remaining manual work: M12 backup/reopen,
  VOID HORIZON Save As overwrite/ZoneId/Ask off, private close/history and audio
  tab/mode/close transitions; precise remaining matrix is in the acceptance notes.

## 2026-10-11 — Codex: complete packaged application freshness and RC ledger

- Branch `main`, incoming `c636af9`, initially clean. Owner long-play acceptance
  was recorded first in **`51fc1b3`**, closing BUG-053. No incoming source edits;
  phase prompt/screenshots untouched. Repository-local identity verified. The
  release-test implementation HEAD is **`6fb5121`** (`test: verify every packaged
  application module and asset`). Tree was clean after that commit; only final
  hash/evidence docs are dirty now. This handoff is included in the ensuing docs
  commit, whose own hash is omitted. Nothing pushed; next agent rechecks Git.
- No response to the optional next-milestone choice arrived during the work;
  proceeded with the stated release-readiness default. Audited dependencies and
  the package gate, without extending working player hooks or changing the browser.
- Added plain Node `test/packaged/freshness.ts`, imported by the package runner.
  Independently inventories all main/shared/UI compiled JS, UI HTML/CSS and curated
  icon/filter/license metadata. Compares ASAR membership and bytes; missing/stale
  files and unexpected entries in app-owned roots fail before launch. Source symlinks,
  unsafe list filenames and duplicate inventory fail. Error output names files only.
  The old 15-module subset is replaced. Actual archive matches **56 modules + 12
  assets**. Dependency bytes/runtime executable are outside this new gate; existing
  locked packager, fuse and license checks remain. Helper is not shipped in either ASAR.
- Four `test/unit/package-freshness.test.ts` cases deliberately stale previously
  unchecked modules/UI/icon/list bytes, remove expected/add extra files and corrupt
  filter filename/inventory data. TEMP fixture cleanup resolves/verifies its owned
  directory prefix before deletion. Python anchor patches are atomic/idempotent.
- Updated RC checklist from obsolete 550/29 evidence to current production 586/31
  and verifier results; M13 YouTube owner PASS, M6/M11 partial owner evidence.
  Manual physical/device/dialog/sleep/reader/profile gates remain explicit. Current
  candidate is `adf5f82` production package at `release/youtube-xhr-2026-10-11`.
  New `docs/RELEASE-AUDIT-2026-10-11.md` records audit scope, upstream evidence,
  real verification and limitations. README/release/architecture updated.
- Exact fresh verification on Windows 11 / Node 24.19.0 / npm 11.17.0:
  - `npm run typecheck`, `npm run lint`, `npm run build`: PASS before/after changes.
  - Startup `npm run test:youtube-player`: **12/12 PASS**, ignored
    `test-results/youtube-acceptance-baseline.log`.
  - `node --test out/test/unit/package-freshness.test.js`: **4/4 PASS**.
  - `npm run test:unit *> test-results/release-full-freshness-unit.log`: exit 0,
    **175/175 PASS** (171 retained + 4 new).
  - `npm run test:packaged -- --build-label=youtube-xhr-2026-10-11 *> test-results/release-full-freshness-packaged.log`:
    exit 0, **31/31 PASS**. Full 68-file production ASAR proof plus production
    launch/restart/cookie and native player/CSS/media/download/private cleanup.
  - `npm audit --json`: **0 advisories/157 packages**, fresh read-only online query.
    `npm outdated --json`: only dev TypeScript 7.0.2 / Node types 26.6.5 newer.
    `npm view` latest agrees for Electron 44.7.0, three Ghostery 2.20.1 packages,
    tldts 7.4.18, htmlparser2 12.0.0, packager 20.3.0, ASAR 4.3.1, fuses 2.1.3.
    No install/version/lockfile change. Audit artifacts ignored in test-results.
  - Patch replay and `git diff --check`: PASS.
  - Full `npm test`/clean install/new package build **NOT REPEATED**: test-only
    Node runner change, all production modules/assets already byte-proven unchanged.
    Last full production suite **586/586**, prior labeled rebuild PASS. Do not
    advertise 590 full checks from adding four units to the historical full count.
- Open BUG-021 upstream/Blocked, BUG-041 Fixed — awaiting verification (owner
  attribution acceptance pending). BUG-053/054 closed. Next **BUG-055**, no new
  product defect found. Freshness coverage gap was a release-test improvement.
- Safety: no package move/rebuild, dependency update, owner process kill, login
  automation, profile access/import, data capture, page reload, publishing or
  Desktop/Downloads/proxy/DNS/certificate change. Tests use disposable profiles.
  The owner's working production package and playback continue unchanged.
- Next coherent task: owner checks native fullscreen/Escape, tab/mode/close audio
  transitions and paused-media physical sleep/wake (RC M6/M7/M8), then actual Save
  As/overwrite and private close/history controls. Record named gates individually,
  without inferring all acceptance from YouTube. Device/sleep/login actions remain
  owner-driven. Investigate any failure under the next ID before broad new features.

## 2026-10-11 — Codex: owner normal/private long-play acceptance

- Branch `main`, incoming `c636af9`, clean; local identity verified. No owner source
  edits. Viewed both supplied screenshot paths in place; images not copied into repo.
- Owner confirms long normal and private playback with no ads. Screenshots at
  16:29:35/16:29:46 show signed-out Private, Shield On, at 17:26/28:49 and signed-in
  normal Strict at 18:11/27:41, normal content and audio indicators. **BUG-053
  Verified/Closed** for the original watch-page report. Specific ad opportunities,
  running commit/list versions and universal prevention were not established.
- Current code/package remains `adf5f82`, source 586/586 and package 31/31 evidence
  from the prior milestone. This turn startup typecheck/lint/build and isolated
  player fixture **12/12 PASS**, log `youtube-acceptance-baseline.log`. No production
  code change or new package required for this acceptance update. Phase prompt intact.
- Continuing into release readiness: RC checklist is stale (550/29 vs current
  586/31). Online npm audit returns zero advisories/157 packages; pinned runtime,
  Ghostery, parser/site engine and package-tool versions match registry latest.
  Dev-only TypeScript 7.0.2 and @types/node 26.6.5 are available; pinned TypeScript
  6.0.3 and Node 24 types remain unchanged pending a separate toolchain review.
- Release verification currently compares only 15 selected app files. Next coherent
  slice extends byte/membership checks to all shipped application modules/assets,
  updates the RC ledger and records actual package proof. No browser/profile changes.
- Open BUG-021 upstream/Blocked and BUG-041 Fixed — awaiting verification; next
  BUG-055. Embedded/unsupported player shapes and stitched/creator ads remain gaps.
  No login automation, profile import, owner playback control, data capture or push.
  This acceptance record is committed separately before the next verified milestone.

## 2026-10-11 — Codex: owner confirmation and native JSON-XHR coverage

- Branch `main`, incoming `fd03ae4`, clean; local identity verified. No incoming
  owner edits. The phase prompt and supplied screenshot files remain untouched.
  Implementation HEAD **`adf5f82`** (`feat: cover native YouTube JSON-XHR player
  responses`). Tree was clean after that commit; only this final hash/evidence
  documentation is dirty now. This handoff is included in the ensuing docs commit;
  its own hash is omitted. Nothing pushed. Next agent rechecks Git.
- Owner supplied a 15:54 local screenshot and said “confirmed no more ads”. It
  shows signed-in Strict normal video playback, an audio tab indicator and no
  visible sponsored card. Record **owner manual PASS for this attempt**; no copied
  image or owner profile access. BUG-053 remains Investigating for private/signed-out
  playback and later mid-roll opportunities. No universal blocking claim.
- `shield/youtube-preload.ts` now wraps only the native XHR `response` getter.
  Captured native responseType/readyState/responseURL getters require completed
  JSON at the same-origin exact player/next endpoint. It reuses bounded recognized
  player-field pruning and the existing top-frame origin/ownership/EasyList/site
  policy. No constructor/open/send/event changes, response cloning/cache, new
  listener, page bridge, payload logging, dependencies or downloaded code. Loading,
  abort/nulls, invalid receivers, native text errors, headers/status and captions
  stay native. EasyList/site policy still affects future reads without reloading.
- `test/unit/youtube-xhr.test.ts`: three self-contained function/VM cases for
  endpoint/type/state scope, current policy, frozen data, request reuse and native
  getter/method semantics. Fixture adds actual native JSON-XHR decisions and server
  evidence in normal/private Balanced/Strict, cold/live Off/on, plus compatibility.
  The packaged companion verifies server absence and live Off/on from actual ASAR.
- The initial compatibility assertion expected stable JSON identity across awaits.
  An independent unmodified Chromium control reproduced distinct objects, so the
  final native regression compares with an unowned control rather than asserting a
  stronger contract. No app defect established, no new bug ID allocated. Diagnostic
  probe source was removed; logs remain ignored, no private data. Initial command
  sandbox blocked Chromium/Node workers; approved unsandboxed commands allowed the
  normal Chromium renderer sandbox to run. No production security flags/ACL changed.
- `scripts/package-windows.mjs` and `test/packaged/run.ts` accept the same optional
  `--build-label`; 1–48 lowercase letters/digits/hyphens starting with a letter.
  Default paths/refusal behavior unchanged. Invalid traversal labels rejected in
  both. New production/companion outputs are `release/youtube-xhr-2026-10-11` and
  `release/youtube-xhr-2026-10-11-fixture`; older packages were neither moved nor
  overwritten and no owner process was killed or reloaded.
- Verification on Windows 11 / Node 24.19.0 / Electron 44.7.0:
  - Startup typecheck/lint PASS; native baseline launch BLOCKED by command sandbox
    (`youtube-xhr-baseline.log`). Previous `582/582` is historical, not a new baseline.
  - `npm run typecheck`, `npm run lint`, `npm run build`: PASS.
  - Focused `node --test out/test/unit/youtube-player.test.js out/test/unit/youtube-xhr.test.js`:
    10/10 PASS; `npm run test:youtube-player`: 12/12 PASS (`youtube-xhr-green.log`).
  - `npm test *> test-results/youtube-xhr-full.log`: exit 0, **586/586** (171 unit,
    87 spike / 0 inconclusive, 328 other native). Includes audio/media, private
    cleanup, Windows DPI scales, HTTPS blocking/isolation, instance and launcher.
  - `node scripts/package-windows.mjs --build-label=youtube-xhr-2026-10-11` and the
    same command with `--fixture`: PASS (`youtube-xhr-package-build.log`).
  - `npm run test:packaged -- --build-label=youtube-xhr-2026-10-11`: exit 0,
    **31/31** (5 archive/cookie, 7 production instance, 19 native), log
    `youtube-xhr-packaged.log`. Fifteen production modules byte-match compiled
    source, including the updated preload. Actual ASAR JSON-XHR server absence,
    live Off/on, audio, download and private cleanup gates PASS.
  - Python patches use exact anchors, preserve UTF-8/newlines, atomic writes and
    rerun idempotently; all four rerun PASS. `git diff --check` PASS.
- Open bugs unchanged: BUG-021 upstream/Blocked, BUG-041 Fixed — awaiting
  verification, BUG-053 Investigating. BUG-054 closed; next **BUG-055**. Embedded
  player hooks, unsupported schemas and server/creator-integrated ads remain gaps;
  the experimental main-world Electron API needs timing/media retesting on upgrades.
- Safety: disposable TEMP fixture/test profiles, synthetic player data and ignored
  logs only. No owner login automation/import, account/cookie/body capture, profile
  wipe, Desktop/Downloads/proxy/DNS/certificate change or publishing. Runtime,
  dependency lock and licensed filter baseline unchanged. Keep complete packages.
- Next: at a convenient playback stop, close older browser builds and launch the
  new labeled production executable. Test a longer video signed in and in Private +
  with actual sound/picture, background audio and any later ad opportunities. Record
  absent opportunities as INCONCLUSIVE. If playback breaks, use explicit site Off
  and an explicit Reload; never silently disable Shield or reload started audio.
  Do not broaden pruning or add embedded support without isolated origin/frame,
  site-policy and media evidence. Owner confirmation covers the one supplied attempt.

## 2026-10-11 — Codex: early player-data behavior and BUG-054 sync-reply repair

- Branch `main`, incoming `54e75f3`, initially clean. No owner edits; the supplied
  phase prompt remains unchanged; screenshot was not copied into the repo. Local identity verified
  from the actual repository. Implementation HEAD **`f95a159`** (`feat: add bounded
  early YouTube player-data filtering`). Tree was clean after that commit; only this
  final hash/evidence documentation is dirty now. This handoff is included in the
  ensuing docs commit; its own hash is omitted. Nothing pushed. Next agent rechecks Git.
- Added authored `shield/youtube-preload.ts` and `youtube-policy.ts`. The existing
  `cosmetics.ts` installer owns one read-only sync policy channel: registered website
  top frame, real origin equals URL origin, exact HTTPS www/m.youtube.com, protected
  session, active EasyList, top-site exception. Nonqualifying frames get null; the
  production entry adds no fixture origins. Only main test bootstraps can supply
  explicitly bounded HTTP `.localhost` origins. No new privileged page app API.
- The sandboxed preload's fixed function runs via experimental
  `contextBridge.executeInMainWorld` before inline page scripts. It supports initial
  ytInitialPlayerResponse, recognized JSON.parse objects and exact same-origin
  player/next Response.json. Only own configurable ad arrays are removed from
  recognizable player schemas, one wrapper/at most 32 array entries, no deep paths,
  logging or downloaded code. Native Response objects/status/headers/body and JSON
  arguments/revivers/errors remain native. Text-XHR JSON.parse is covered; native
  responseType=json XHR, embedded players, unknown shapes and stitched media are not.
- `SiteExceptions` now provides change observers. The isolated preload holds the
  unprivileged returned toggle privately; main sends booleans on mode/list/exception
  changes. EasyList/site Off stops future pruning, rollback/on resumes; no reload,
  play/pause, speed/seek/Skip or polling. Subscribers are one pair per contents and
  removed on destruction; private sessions stay independent. Deleted prior data
  cannot be reconstructed, so explicit Reload is needed for already-consumed data.
- **BUG-054 Verified/Closed:** the first sync handler draft assigned null before
  validating, which immediately sent the reply and prevented activation. Native
  diagnostics established matching owned URL/origin and registered preload. The
  fix computes reply locally and assigns once in finally. Red first-inline failure,
  green actual fixture ad-selection absence and native ASAR execution are recorded.
  BUG-053 remains **Investigating**: real pre/mid-roll and screenshot card acceptance
  are not established. BUG-021 upstream/Blocked and BUG-041 Fixed — awaiting
  verification remain unchanged. Next **BUG-055**.
- Exact automated verification on Windows 11 / Node 24.19.0 / Electron 44.7.0:
  - Incoming typecheck/lint/build PASS; full baseline `npm test` **564/564** PASS,
    log `test-results/youtube-player-baseline.log`.
  - Timing spike: standalone compile with TypeScript `--ignoreConfig` into ignored
    scratch, then Electron: PASS (`youtube-player-timing.log`). Current equivalent
    command after build: `node node_modules/electron/cli.js out/test/youtube/timing.js`.
    Proves first nonce-script timing, private returned toggle and no Node/IPC globals.
  - `npm run test:youtube-player`: **11/11** PASS. Initial/fetch/text-XHR selections
    never reach the fixture ad-slot route; Off/unowned/embedded/other-origin controls
    do. Includes real Response metadata, captions, live modes/list/Off, cold Off,
    native clicked popup, dormant restore, SPA and advancing background audio.
  - Final `npm test *> test-results/youtube-player-full.log`: exit 0, **582/582**
    (168 unit, 87 spike / 0 inconclusive, 327 other native including 11 player).
    Seven new units cover exact origins, bounded data, frozen/accessor/cyclic objects,
    revivers/errors, response scope/resolution and exception-observer disposal.
  - `npm run typecheck`, `npm run lint`, `npm run build`: PASS; build repeated after
    source-comment clarification. Python anchor patches rerun idempotently; diff check PASS.
  - Both `node scripts/package-windows.mjs` and `--fixture`: PASS. Old stopped outputs
    preserved in `release/before-player-2026-10-11-0.0.1` and `...-fixture`, with
    absolute workspace-path and running-process guards before moving.
  - `npm run test:packaged *> test-results/youtube-player-packaged.log`: exit 0,
    **31/31** (5 archive/cookie, 7 production instance, 19 native). Fifteen production
    modules byte-match source, including policy/preload/exception code. Native ASAR
    early data hook, Off/on, frame CSS, private cleanup, audio and download gates PASS.
- Interim verification failures retained: fixture compile lacked the second explicit
  policy argument before the red signature patch; standalone tsc needed ignoreConfig;
  generated scratch JS confused lint and was removed by exact owned-file paths.
  Prototype sync-reply failure is BUG-054. Popup Enter never delivered a page click;
  final native mouse test uses actual hit-tested bounds and retries only absent clicks,
  then asserts exactly one click. None of these failed attempts count as PASS.
- Live signed-out structural probe after the change at 22:36 UTC: actual HTTPS player,
  paused readyState 4 video, no sampled ad elements. Exit 0/private storage cleared.
  **INCONCLUSIVE** for pre/mid-roll prevention; no user-started playback. Evidence
  `test-results/youtube-player-live.log`, latest `youtube-live-structure.json`.
  Signed-in/out owner-observed sound/picture, pre/mid-roll opportunities and same-
  account/video/network/time Brave comparison **NOT RUN**. No daily-driver claim.
- Safety: only disposable TEMP fixture/private profiles, synthetic data and ignored
  logs. No owner login automation/profile import, cookies/account/body capture,
  Downloads/Desktop/system proxy/DNS/certificate change or publication. New behavior
  is authored locally; no copied GPL source body, added dependency/filter source or
  new bundle license. Chromium/engine/lockfile unchanged. Production package remains
  `release/0.0.1/VOID HORIZON-win32-x64/VOID HORIZON.exe`; keep its complete folder.
- Next: owner closes an old build and tests the screenshot video signed in, Strict
  + EasyList on, then repeats in Private + with actual sound/picture and background
  playback. Record ad opportunities as observed/INCONCLUSIVE, not counter proof.
  Inspect only minimal isolated structural evidence for the sponsored card if it
  remains. If playback breaks, use explicit YouTube site Off for future data and an
  explicit Reload; never silently disable global protection or auto-reload audio.
  Do not close BUG-053 from fixture passes/no-ad samples. Next code slice, if evidence
  warrants it: native JSON-XHR or unsupported player shape handling with the same
  bounded data, licensing, origin and media gates; no broad media/API blocks.

## 2026-10-11 — Codex: YouTube first slice; frame CSS and rule evidence

- Branch `main`, incoming `e70d73b`. Initial owner work: untracked
  `docs/PHASE-YOUTUBE-ADS.md`, preserved byte-for-byte and included as the requested
  phase contract. No other incoming edits. Local Git identity verified.
  Implementation HEAD **`2a12004`** (`feat: add validated frame cosmetics and
  YouTube rule evidence`). Working tree was clean after that commit; only these
  final evidence/hash docs are dirty now. This handoff is included in the ensuing
  docs commit; its own hash is omitted. Nothing pushed. Next agent rechecks Git.
- Added `src/main/shield/frame-cosmetics.ts` and one adoption hook in `tabs.ts`.
  Owned HTTP(S) frames get bounded hostname/base CSS after load through fixed
  unprivileged CSSOM code. Actual frame/top URLs, top-site exception and a document
  race guard apply. No Node/IPC bridge or downloaded scriptlets, changed isolation
  flags, network listeners, page reloads, seeks, playback tricks or added timers.
  Frame CSS is author-origin and page-overridable; generic frame DOM discovery and
  shadow-root styling remain unavailable. Existing top-frame CSS behavior is unchanged.
- Rule audit: bundled hashes verify. Independently fetched approved HTTPS sources
  were version 202610112140 at 21:51 UTC, with the same relevant YouTube rule shapes.
  Neither set has YouTube scriptlets. `generichide` is not network/site Off. Player
  APIs remain allowed and can carry ad placements; counts do not prove prevention.
  Exact owner-cache bytes were not read. No new dependency, bundled rules or license.
- `test/youtube/run.ts` adds 12 native cases using real rules with explicit loopback
  hostname/port translation plus independent production-host assertions. Two units
  check JSON data escaping and document races. ASAR companion adds actual native
  frame CSS/CSP/exception/isolation/network checks and current production readback.
  `docs/YOUTUBE-ADS.md` records tradeoffs, boundaries and the next player timing spike.
- Automated Windows 11 / Node 24.19.0 / Electron 44.7.0 verification:
  - Incoming `npm run typecheck`, `npm run lint`, `npm run build`: PASS.
    Incoming full `npm test`: PASS **550/550** (`youtube-baseline.log`). First sandbox
    attempt failed process spawning (`EPERM`), then elevated fixture execution passed.
  - Final typecheck/lint/build: PASS. `npm test *> test-results/youtube-full.log`:
    exit 0, **564/564** (161 unit, 87 spike / 0 inconclusive, 316 other native;
    YouTube 12, accessibility 85, launcher 6). Two targeted CSS units also PASS.
  - `node scripts/package-windows.mjs` and `--fixture`: PASS after preserving old
    release folders. `npm run test:packaged *> test-results/youtube-packaged.log`:
    exit 0, **30/30** (5 archive/fuse/license/cookie, 7 production instance, 18 native).
    Eleven production modules byte-match source, including tabs/frame CSS.
  - `node tools/youtube-audit.mjs` and `--latest`: PASS, isolated reports only.
    Python anchor scripts rerun idempotently; `git diff --check`: PASS.
  - Earlier focused development attempts failed (fixture random-port translation,
    unsupported subframe preload, wrong UI-ready label, and a live-probe typing
    error that stopped build). The partially compiled run is not accepted evidence.
    Final full successful build/suite supersedes these; no product bug closure inferred.
- Live signed-out structural probe at 22:04 UTC: reached real HTTPS YouTube/player,
  video paused/readyState 0, no sampled ad elements. **INCONCLUSIVE** for pre/mid-roll
  blocking. Final standard-public-video probe at 22:07 UTC also reached the player;
  video paused with readyState 4 and no sampled ad elements, still INCONCLUSIVE.
  Both exited 0 and cleared their private sessions. Logs `youtube-live.log` and
  `youtube-live-standard.log`; the latest structural JSON is the latter result.
  No user-started playback, sign-in or payload capture. The committed probe
  defaults to a standard public video; optionally pass `--video-id=<11-character ID>`.
  Signed-in/out owner-observed sound/picture and pre/mid-roll acceptance NOT RUN.
- Bugs: **BUG-053 Investigating** (owner screenshot shows Strict/current lists plus
  player ad and sponsored card; exact selector/player path unknown). BUG-021 remains
  upstream/Blocked; BUG-041 remains Fixed — awaiting verification. Next **BUG-054**.
- Safety: TEMP fixture/private profiles only; owner profile/Downloads/credentials,
  Desktop shortcut and system proxy/DNS/certificate settings untouched. Screenshot
  was viewed but not copied into the repo. Prior packages preserved under
  `release/before-youtube-2026-10-11-0.0.1` and `...-fixture`; no owner package process
  was running when archived. Current production: `release/0.0.1/VOID HORIZON-win32-x64/VOID HORIZON.exe`.
  Tests/diagnostics/build outputs stay ignored. Keep the entire packaged folder.
- Next task: BUG-053 player-data timing spike. Evaluate a fixed, reviewed top-frame
  main-world operation (Electron's experimental `contextBridge.executeInMainWorld`)
  before page initialization. Audit and license a minimal JSON/fetch/XHR pruning
  behavior set; model only bounded paths/exact sites/endpoint conditions as data.
  Prove initial/SPA/ad-state transitions, normal/private/Off/list rollback, legitimate
  video controls and uninterrupted audio with fixtures before enabling on real pages.
  Do not wholesale execute uAssets or Ghostery resource bodies. Inspect the reported
  sponsored card's minimal structural DOM in an isolated profile when an opportunity
  occurs. Real sound/picture and nondeterministic opportunities need honest manual
  acceptance; never close BUG-053 from this first slice or from a no-ad sample.

## 2026-10-11 — Claude Code: BUG-052 attributed to harness OS-activation dependency; closed

- Branch `main`, incoming `ba47a28`, initially clean; no unrelated owner edits.
  Implementation HEAD **`74b6e8d`** (`test: BUG-052 …`). This handoff and the tracker
  hash record are in the ensuing docs commit; its own hash is omitted. Local identity
  verified (jass3n1337 / repository-local email). Nothing pushed. Next agent rechecks Git.
- Cause: the outline in the trusted UI comes only from `:focus-visible`. Chromium stops
  matching `:focus`/`:focus-visible` while the window is not OS-active, but
  `document.activeElement` is unchanged. So if Windows activated any other window
  between the keystroke and the measurement, the check got "focus contained, outline
  none". A scratch probe (same shell/fixture, TEMP profile) proved it: after keyboard
  Block, focus lands on `inspector-toggle` (top 669 / bottom 700 / viewport 729, outline
  solid). Activating a second window gives `:focus` false, `hasFocus` false and outline
  `none` with focus and geometry unchanged. Re-activation restores it, and CDP focus
  emulation keeps it. Evidence `test-results/bug052-activation-probe.json` (ignored;
  probe script was scratch, not committed). The window that took activation in the
  original run is unidentified because that run captured no activation state.
- Product cleared: replacement focus in `PanelFocus.update` is deterministic. Main
  focuses the website view only on navigate/activate/fullscreen-exit commands, not on
  permission revoke. No product file changed.
- Fix (test-only): `emulateFocusedPageForTests()` in `test/harness.ts`, called once in
  the accessibility suite. The forced-colors check reuses the session (detaching would
  end the emulation). Website-view focus theft stays detectable: the BUG-041 loop and the
  BUG-052 check assert `tab.contents.isFocused() === false`. Diagnostics add
  `focusVisible`, `hasFocus`, window/UI/website focus. Patches
  `tools/patches/BUG-052_activation_regression.py` (red), `BUG-052_focus_emulation.py`.
- Verification on Windows 11 / Node 24.19.0 / Electron 44.7.0:
  - Baseline typecheck/lint/build PASS before changes; PASS again after.
  - Red: `node node_modules/electron/cli.js out/test/accessibility/run.js --test-scale=1`
    16 PASS / 1 FAIL, new regression `{"ok":false,"id":"panel-toggle","outline":"none",
    "hasFocus":false}` (`test-results/bug052-red.log`). Green: 17/17 (`bug052-green.log`).
  - Full `npm test`: PASS, exit 0, **550/550** (159 unit, 87 spike / 0 inconclusive,
    304 native; accessibility 85/85, launcher 6/6). Log `test-results/bug052-full.log`.
  - Patch scripts rerun idempotently. Packaged build unchanged; `test:packaged` NOT
    rerun (no product/packaged-test change), and prior 29/29 stays the package evidence.
- **BUG-052 Verified/Closed** (test harness). **BUG-041 Fixed — awaiting verification**:
  same assertion shape and mechanism, but its failure captured no outline/activation
  data, so the link rests on the mechanism alone. Still open: **BUG-021 upstream/Blocked**.
  **Next free BUG-053.**
- Safety: TEMP fixture profiles only; the probe's extra window was test-owned and closed.
  No owner profile, Desktop shortcut, clipboard, downloads or system settings touched.
- Next task: the owner decides on BUG-041 closure, then runs the manual RC gates in
  `docs/RC-CHECKLIST.md` (real dialogs/icons/SmartScreen, devices, suspend/wake,
  Narrator, real-site compatibility). Optionally rebuild the package and rerun
  `npm run test:packaged` to put the candidate on the current HEAD.

## 2026-10-11 — Codex: BUG-049/051 verified; BUG-052 remains investigating

- Branch `main`, incoming `b115fae`, initially clean; no unrelated owner edits.
  Product fix **`d6c19b2`**, launcher verification **`bbb1c64`**, diagnostic-only
  HEAD **`bce1d61`**. This final evidence/handoff is in the ensuing docs commit;
  its own hash is omitted. Only intended docs are dirty at this edit. Next agent
  rechecks Git. Local identity verified; nothing pushed.
- BUG-049 now writes history expiry/count pruning on startup, retains pending
  changes after failed saves and retries on flush. The failure notice explains
  that pruned/removed visits may remain on disk. Unchanged valid files and newer
  read-only schemas stay untouched. Key files: `src/main/history.ts`, new retention
  units, production-entry instance regression and packaged instance count.
- BUG-051 launcher tests use exact guarded quoted fresh-TEMP-profile arguments,
  including a path with spaces. Real Desktop shortcut and production launcher
  script unchanged. Test-only PID-bound `WindowProbe.cs` finds hidden native
  windows and closes them normally; forced cleanup cannot count as PASS.
  Added `npm run test:launcher` to the full chain. One earlier hidden fixture was
  identified by its exact TEMP-profile GUID and closed normally; no owner process
  touched. Dependencies/lockfile unchanged; package scripts only were updated.
- Exact automated verification on Windows 11 / Node 24.19.0 / Electron 44.7.0:
  - `npm run typecheck`, `npm run lint`, `npm run build`: PASS.
  - Retention units: 4 FAIL / 1 PASS before repair, then 5/5 PASS; related library
    units together 18/18 PASS. Logs `test-results/bug049-red.log`, `bug049-green.log`.
  - `npm run test:instance`: 7/7 PASS, including actual production-entry idle
    restart disk pruning with no automatic website requests (`bug049-instance.log`).
  - Launcher `-IsolationOnly`: 3/3 PASS; `npm run test:launcher`: 6/6 PASS, actual
    isolated Windows launch, expiry removal and normal close. Guard rejects the
    old unisolated and extra-address arguments before any app launch.
  - `npm test *> test-results/bug049-051-full-final.log`: PASS, exit 0,
    **545/545** (159 unit, 87 spike / 0 inconclusive, 299 native including launcher 6).
    Accessibility **80/80** at scales 1/1.25/1.5/1.75/2. Native suites sequential.
  - `node scripts/package-windows.mjs`, then
    `node scripts/package-windows.mjs --fixture`: PASS; log
    `test-results/bug049-051-package-build.log`.
  - `npm run test:packaged *> test-results/bug049-051-packaged.log`: PASS, exit 0,
    **29/29** (5 archive/fuse/license/cookie, 7 actual production instance, 17 native
    companion). Nine production modules byte-match source. Prior download, private
    storage cleanup, NTFS zone marking and started-audio continuity gates retained.
  - `node tools/audit-2026-10-11.mjs`: PASS for BUG-048/049/050;
    log `test-results/bug049-051-probe.log`. Anchor patches rerun idempotently PASS;
    guard patch invariant detection corrected after later patches extended it.
- First full `npm test` attempt **FAIL**, not erased: Site permissions keyboard
  Block focus visibility at 100% (15/16), logged **BUG-052 Low Investigating**.
  `test-results/bug049-051-full.log` and `bug052-first-accessibility-1.json` retained.
  Diagnostic commit `bce1d61` reports control/rectangle/outline/panel state without
  changing waits or acceptance. Three serial isolated CLI-wrapped runs 16/16 each
  (48) and the final full repeat passed. Cause unknown; no product focus fix and
  no closure. Initial direct GUI invocations returned early; stale copied artifacts
  were discarded and no checks counted from those attempts.
- Current package: `release\0.0.1\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
  Keep the entire folder and close an older browser before launching. Prior outputs
  preserved under `release\before-bug049-051-0.0.1` and
  `release\before-bug049-051-fixture`; older archives remain. Package hashes recorded
  in ignored `test-results/bug049-051-package-hashes.json`.
- **BUG-049/051 Verified/Closed**; BUG-048/050 remain closed. Open:
  **BUG-021 upstream/Blocked**, **BUG-041 Investigating**, **BUG-052 Investigating**.
  **Next free BUG-053**. No new clean install, online dependency review or performance
  measurements this slice; previous unchanged-dependency evidence remains historical.
  Real dialogs/icons/SmartScreen, devices, suspend/wake, real-site compatibility and
  Narrator/manual release gates NOT RUN. No daily-driver recommendation.
- Safety: all native profiles are disposable TEMP fixtures; synthetic files/logs
  stay ignored. No owner profile, actual Desktop shortcut, downloads, clipboard,
  proxy/DNS/cert/DPI settings or credentials accessed. No destructive Git operations.
- Next task: investigate BUG-052 under full-suite sequencing with the enriched
  diagnostics; establish focus target/bounds and timing before changing product code.
  Compare BUG-041 only if evidence links the failures. Acceptance requires a proven
  cause, relevant regression and verified fix, not closure from a green repeat.
  Owner manual RC gates in `docs/RC-CHECKLIST.md` remain required for release acceptance.

## 2026-10-11 — Codex: new BUG-052 focus failure under investigation

- Implementation/test HEAD `bbb1c64`; product history fix remains `d6c19b2`.
  First full `npm test` exited 1 in accessibility at 100%: Site permissions saved
  grant Block leaves focus contained, but its rectangle/outline visibility assertion
  fails (15/16 at this scale). Other four scales and later suites were not reached.
  Log retained as `test-results/bug049-051-full.log`; original JSON copied to
  `bug052-first-accessibility-1.json`. This is a different assertion from BUG-041.
- Allocated **BUG-052 Low Investigating**, **next free BUG-053**. No product cause
  established. Diagnostic-only change names focused control, bounds/outline,
  connected state, panel scroll/bounds and viewport. No assertion relaxation or
  additional waits. `tools/patches/bug052_focus_diagnostics.py`; typecheck/lint/build PASS.
- Three serial isolated `node node_modules/electron/cli.js out/test/accessibility/run.js --test-scale=1`
  runs PASS 16/16 each, total 48. Logs/JSON `bug052-isolated-1` through `-3`.
  Initial direct GUI-executable invocations returned before test completion; their
  immediate copies were stale and discarded. Remaining fixture was allowed to
  exit before the real serial probes; no results counted from those attempts.
- Full-chain repeat with diagnostics and packaged gates are in progress. Source
  and packaged app modules did not change for this diagnostic-only addition.
  Do not call the first full run a PASS or close BUG-052 from isolated results.
  Ensuing focused diagnostics commit includes tracker/README/handoff updates.

## 2026-10-11 — Codex: BUG-051 safe launcher verification milestone

- History implementation HEAD **`d6c19b2`**; full source chain running. BUG-051
  test fix gives only the disposable `.lnk` exact quoted fresh-profile arguments.
  Prelaunch guard rejects default unisolated/extra-navigation args and altered
  runtime/working-directory/icon. No production launcher-creation changes.
- Preflight 3/3 and full launcher 6/6 PASS; proof of actual fixture launch/pruned
  history and normal close. Added `test:launcher` npm command and full-chain gate.
  Scripts only changed; dependencies and lockfile unchanged.
- A hidden launch cannot rely on .NET MainWindowTitle/CloseMainWindow. New test-only
  WindowProbe.cs enumerates only the launched PID's titled window, even when hidden,
  and posts normal WM_CLOSE. Forced cleanup would fail the test, not count as PASS.
- BUG-051 Verified/Closed; fixing hash will be recorded in final evidence commit.
  BUG-049 awaiting full/package verification. BUG-041 Investigating, BUG-021
  upstream/Blocked; next BUG-052. No additional product defect. Fixtures/logs ignored;
  no owner profile/desktop shortcut/clipboard touched. Ensuing focused test commit.

## 2026-10-11 — Codex: BUG-049 source milestone

- Branch main, incoming `b115fae`, initially clean. History startup pruning now marks
  pending changes and saves immediately. Failed writes remain pending for flush,
  including startup invalid-entry repairs, and explain possible retained disk data.
- Five new retention tests: four red first, then 5/5 PASS; related library tests
  18/18 PASS. Source instance suite 7/7 PASS verifies actual production idle restart
  deletes expiry from disk without opening saved websites. Typecheck/lint/build PASS.
- BUG-049 Fixed — awaiting verification; full-suite/package gates pending. New
  test/packaged count includes seven production instance checks. No dependency changes.
- BUG-051 work is intentionally excluded from this history commit: dirty test-only
  launcher guard/hidden-window probe plus npm scripts and Python patches. Preflight
  rejects the old shortcut before launching; isolated full launcher 6/6 PASS.
  A first hidden launch exposed .NET MainWindowTitle/CloseMainWindow limitations;
  the test now enumerates and closes only the launched PID's hidden titled window.
  The one earlier orphaned fixture was identified by exact TEMP-profile GUID and
  closed normally, without touching owner processes.
- BUG-041 Investigating, BUG-021 upstream/Blocked, next BUG-052. No new product defect
  ID; failed startup repair retry is the same pending-write cause covered by BUG-049.
  No owner profile/desktop shortcut/downloads/clipboard accessed. No source reset/push.
  This handoff accompanies the ensuing history implementation commit; recheck HEAD.

## 2026-10-11 — Codex: BUG-048/050 verified in source and rebuilt Windows packages

- Branch `main`, incoming `4600a04`, clean tree; no unrelated owner edits. Focused
  implementation commits: **`784f8e2`** (BUG-048 Save As filename consent) and
  **`da26a3c`** (BUG-050 saved library capacity). Implementation HEAD is `da26a3c`.
  This final handoff/evidence is included in the ensuing docs commit; its own hash
  is deliberately omitted. At this edit only intended docs are dirty; next agent
  rechecks Git. Nothing pushed.
- BUG-048: the manager disables replacement when sanitization changes the selected
  filename; placement independently checks unchanged names. Normalized collisions
  preserve the existing file and save a numbered copy. Exact-name replacement,
  late placement collisions, cancellation, staging cleanup, NTFS Internet-zone
  marking and advancing background audio all passed.
- BUG-050: bookmark/history reader and writer cap is now 32 MiB, sufficient for
  5000 entries at maximum supported URL/title lengths, including JSON/UTF-8
  expansion. Atomic writes check bytes before changing the file or backup. Valid
  files above the old caps now reopen; imports use the same bound. README describes
  explicit recovery from previously set-aside originals without a silent merge.
- Key files: `src/main/downloads.ts`, `download-path.ts`, `bookmarks.ts`, `history.ts`,
  `json-file.ts`; new consent/capacity unit tests; `test/save-as/run.ts`; expanded
  `test/packaged/native.ts` and production ASAR module comparisons. Python anchor
  patch scripts committed and rerun idempotently. Dependencies/lockfile unchanged.
- Exact automated verification:
  - `npm run typecheck`, `npm run lint`, `npm run build`: PASS.
  - `node --test --test-isolation=none out/test/unit/library-capacity.test.js`: 4/4
    PASS. Three capacity tests were red before fix; import/backup/count refusal,
    real history writer/title update/restart and atomic byte rejection covered.
  - `node --test --test-isolation=none out/test/unit/download-path.test.js out/test/unit/download-consent.test.js`:
    7/7 PASS. `npm run test:save-as`: 17/17 PASS, including new real-transfer
    regression proven red first. Logs `test-results/bug048-red.log`, `bug048-green.log`,
    `bug050-red.log`. Picker answers stubbed; no claim of native presentation PASS.
  - `npm test *> test-results/bug048-050-full.log`: PASS, exit 0, **533/533**:
    154 unit, 87 spike / 0 fail/inconclusive, 292 native. Accessibility 80/80 at
    scales 1/1.25/1.5/1.75/2; BUG-041 did not recur. All suites ran sequentially.
  - `node scripts/package-windows.mjs` then `node scripts/package-windows.mjs --fixture`:
    PASS using that full-suite build, log `test-results/bug048-050-package-build.log`.
    New production and companion outputs contain current compiled modules.
  - `npm run test:packaged *> test-results/bug048-050-packaged.log`: PASS, exit 0,
    **28/28**: 5 archive/cookie checks, 6 actual-production instance checks, 17
    native ASAR checks. Nine production modules byte-match source output; both new
    regressions pass inside ASAR, and all prior storage/audio/download gates remain.
  - `node tools/audit-2026-10-11.mjs *> test-results/bug048-050-probe.log`: PASS
    for BUG-048 and both BUG-050 stores; explicitly REPRODUCED for BUG-049.
    Script outcome labels are authoritative; exit 0 alone does not close BUG-049.
  - `git diff --check`: PASS. Final docs-only commit follows this entry.
- First unit-run attempt in command sandbox hit spawn EPERM; isolation-none unit
  mode works. Native/full/package checks ran outside that command sandbox with
  fresh fixture profiles, without weakening Chromium security or TLS. The first
  full attempt stopped at the obsolete 4 MiB import expectation; that test now
  matches the new capacity contract and the complete final run passed.
- Previous production/companion folders preserved at
  `release\before-bug048-050-0.0.1` and `release\before-bug048-050-fixture`, after
  verifying absolute targets stayed under release and no processes used them.
  Current app: `release\0.0.1\VOID HORIZON-win32-x64\VOID HORIZON.exe`.
  Keep its whole folder; close older browser instances before owner launch.
  Hashes recorded in ignored `test-results/bug048-050-package-hashes.json`.
- **BUG-048/050 Verified/Closed.** Open BUG-049 (disk history expiry), BUG-051
  (unsafe legacy launcher test). BUG-041 Investigating, BUG-021 upstream/Blocked.
  **Next free ID BUG-052. No additional defect discovered in this implementation.**
- NOT RUN: new manual native-dialog/SmartScreen/icon/device/suspend-wake/real-site
  checks, performance remeasurement, repeated clean install or online dependency
  review (prior same-day evidence remains, dependencies unchanged). Legacy launcher
  regression deliberately NOT RUN. No daily-driver recommendation.
- Safety: no owner profile, real desktop shortcut, downloaded files or clipboard
  accessed/changed. Native fixtures use TEMP profiles/downloads and local origins;
  synthetic audit fixtures stay under ignored `test-results`. Generated packages
  and logs are ignored; none committed. No Windows proxy/DNS/certificate/DPI changes.
- **Next concrete slice: BUG-049 and BUG-051.** Seed 91-day-old and excess valid
  history, open and flush without browsing, then assert disk pruning as well as
  visible pruning; verify failed writes/newer schemas stay safe. Give only the
  test shortcut a fresh explicit profile, assert its arguments before launch,
  then verify launch/normal close and overwrite refusal without touching the real
  desktop shortcut. Keep audio/private/persistence gates passing; rebuild if
  product code changes. Manual RC gates remain separately tracked.

## 2026-10-11 — Codex: BUG-050 source fix milestone

- Branch main, incoming BUG-048 fix **`784f8e2`**. Library readers and writers now
  share a 32 MiB bound covering 5000 supported records. The atomic writer measures
  serialized UTF-8 before touching files/backups; import uses the same capacity.
- Four capacity regressions PASS, including ordinary bookmark saves, full import,
  oversized valid backup recovery, history visits/title updates/flush/restart and
  rejected-byte-limit preservation. Three regressions failed on the old product.
  Typecheck/lint/build PASS; full suite and new packaged gates are in progress.
- Existing import test expected refusal at the obsolete 4 MiB cap; updated to the
  new contract. First full attempt stopped at this assertion, not a runtime defect.
- Added companion ASAR tests for both bugs and byte comparisons for the production
  bookmark/history/atomic-write modules. Package rebuild/verification pending.
  README explains explicit recovery of previously set-aside oversized originals;
  no automatic merge or owner-profile reads. Dependencies/lockfile unchanged.
- BUG-048/050 Fixed — awaiting verification. BUG-049/051 Open, BUG-041 Investigating,
  BUG-021 upstream/Blocked. Next BUG-052. No unrelated incoming edits existed.
  This entry accompanies the ensuing library milestone; final verification will
  record its implementation HEAD in a separate docs commit.

## 2026-10-11 — Codex: BUG-048 source fix milestone

- Branch main, incoming `4600a04`, initially clean. First implementation milestone
  disables replacement after filename sanitization in downloads and placement.
  Normalized collisions now preserve the existing file and save a numbered copy.
- New regression failed on actual Electron/NTFS transfer before fix, then Save As
  17/17 and download units 7/7 PASS. Typecheck/lint/build PASS. Picker stubbed;
  native appearance NOT RUN and rebuilt-package verification pending.
- BUG-048 Fixed — awaiting verification; BUG-050 next, with three failing capacity
  regressions already added but intentionally excluded from this milestone's commit.
  BUG-049/051 Open, BUG-041 Investigating, BUG-021 upstream/Blocked. Next BUG-052.
- Audit probe now checks repaired BUG-048 while reproducing outstanding BUG-049/050.
  Historical audit outcomes below describe the original build, not current source.
- No owner profile, clipboard, downloads, Windows settings or prior packages touched.
  This handoff is part of the ensuing implementation commit; recheck HEAD/tree.

## 2026-10-11 — Codex: full audit, BUG-048–051 and remaining release work

- Branch `main`, incoming `4601e9c`, clean tree. Latest audit/evidence commit
  **`08292f9`** (`docs: audit browser and track BUG-048 through BUG-051`). Product
  implementation remains `6be07c2`; existing package/companion are unchanged.
  Tree clean immediately after the audit commit. This handoff is included in the
  ensuing docs commit; its own hash is deliberately not embedded here. At this
  edit only HANDOFF is dirty. Next agent rechecks Git. Nothing pushed.
- Scope was catch-up/full audit/track defects, not implementation of fixes. Reviewed
  source/security/storage/lifecycle/Shield/packaging paths and current owner/manual
  evidence. Added `docs/AUDIT-2026-10-11.md` with prioritized remaining work and
  `tools/audit-2026-10-11.mjs` with isolated production-method reproductions.
  Updated README/tracker/ARCHITECTURE/RELEASE/RC truthfulness and acceptance state.
- **New Open bugs:**
  - **BUG-048 High:** native Save As selects a nonexistent fullwidth filename;
    sanitization changes it to an existing ASCII file. Actual `DownloadManager.decide`
    infers `replace: true`, and placement overwrites the different file. Reproduced
    on fixture bytes; native dialog UI NOT RUN. Consent must bind to the exact final path.
  - **BUG-049 Medium:** startup prunes expired/excess valid history only in memory;
    an idle close leaves those records on disk. Reproduced one visible / two disk entries
    after `flush()`, including a 91-day-old visit.
  - **BUG-050 High:** ordinary bookmark/history writes have no serialized-size check.
    Valid long URLs/titles under the count cap yield 1730 bookmarks / 4,197,019 bytes
    and 3455 visits / 8,388,777 bytes. Both report saved, then reopen empty. Two bookmark
    toggles also oversize its backup. Originals are set aside; do not delete them.
  - **BUG-051 Medium, test safety:** launcher regression's `.lnk` has no profile override,
    so it opens the owner profile. Static call-path evidence; deliberately NOT RUN.
- Prior **BUG-041** remains Investigating; no recurrence in this full run's 80/80
  accessibility checks. **BUG-021** remains upstream/Blocked. Upstream issue #37719
  is closed for inactivity/not planned, not an actively tracked fix; local runtime
  evidence establishes the current limitation. BUG-046/047 stay Verified/Closed.
  **Next free ID BUG-052. No new bug is fixed by this audit.**
- Exact verification:
  - `npm run typecheck`, `npm run lint`, `npm run build`: automated PASS. Initial
    probe lint needed explicit Buffer/console imports; corrected and final lint passed.
  - `npm test *> test-results/audit-2026-10-11-full-unsandboxed.log`: automated PASS,
    exit 0, **527/527** (149 unit, 87 spike / 0 inconclusive, 291 other native checks).
    Every suite ran, including lists/cookies and all five accessibility scales.
  - `npm run test:packaged *> test-results/audit-2026-10-11-packaged.log`: automated
    PASS, exit 0, **26/26** on existing production and companion outputs. Archive/fuse/
    source-module comparisons, actual production launches and all five private backends.
  - `node tools/audit-2026-10-11.mjs`: twice exits 0 with **REPRODUCED** BUG-048/049
    and both BUG-050 stores. This is evidence of defects, not acceptance PASS.
    Output `test-results/audit-2026-10-11-findings.json`; unique fixture folders retained.
  - `npm audit --json` outside command sandbox: online PASS, zero advisories in
    157 packages (prod/dev). Live `npm view` returns pinned Electron 44.7.0,
    Ghostery 2.20.1, tldts 7.4.18, htmlparser2 12.0.0. `npm ls --all --depth=0` PASS.
  - `git diff --check` and staged check PASS. Required repository-local identity
    set/verified, no global config changes.
  - First sandboxed full/package attempts hit `spawn EPERM`; unchanged commands
    outside command sandbox pass. Logs retained as `audit-2026-10-11-full.log` and
    `audit-2026-10-11-packaged-sandbox.log`. No application sandbox/TLS/ACL changes.
    Version queries initially hit offline-only npm cache; live retry succeeded.
  - Clean install, package rebuild, performance remeasurement, Brave comparison and
    additional manual checks NOT RUN. Dependencies/product unchanged and same-day
    prior clean-install evidence exists. Legacy launcher NOT RUN because BUG-051.
- Safety: no owner profile read/write, owner Downloads/clipboard, certificate store,
  proxy/DNS/display change, remote Git operation, package move/delete or process
  termination outside isolated harness processes. Audit fixtures live only under
  ignored fresh `test-results/audit-2026-10-11-*`; native suites use disposable
  `%TEMP%/void-horizon-*` profiles/local servers. No owner edits were present or touched.
- **Next concrete task:** fix BUG-048 and BUG-050 before expanding features. Start
  with failing desired-behavior regressions using the audit cases, then preserve exact
  overwrite consent and writer/reader round-trip compatibility (UTF-8/JSON byte bounds,
  backup integrity, recoverable existing oversized files). Fix BUG-049 disk pruning in
  the persistence slice; isolate launcher test for BUG-051. Source changes use reviewed
  idempotent Python patch scripts per companion habits, without heredocs.
- Acceptance: typecheck/lint/build, new regressions and full source chain PASS; preserve
  earlier package outputs, rebuild production/companion, packaged regressions PASS for
  replacement/metadata and saved-library restart/recovery. No silent file loss,
  owner-profile fixture access, playback reload or weakened isolation. Existing audit
  script asserts the broken behavior, so after a fix it should fail until deliberately
  migrated to fixed-behavior regression evidence; do not label that expected failure
  a new product defect.
- After fixes, complete remaining RC owner checks on the rebuilt candidate. Earlier
  M3/M8 evidence is dated `b4ee3bf`; other manual results are partial and current Ask-on
  ChatGPT download is confirmed. Remaining items include exact-target overwrite/Ask off,
  media mode-change/close, origin strip/F11, Windows scaling/Narrator, private history
  exclusion and backed-up ordinary-profile continuity. Broader codecs/DRM, real embedded
  login/payment paths, public TLS, cross-drive/non-NTFS and long-session performance are
  still unverified. Licensing/signing/installer/binary-update choices remain public-
  release work. The audit report lists optional features separately; no daily-driver sign-off.

## 2026-10-11 — Codex: packaged private-storage backend verification

- Branch `main`, incoming `a7285e9` (owner closure docs), clean before this slice.
  Product implementation remains `6be07c2`; prior packaged verification `1c4411f`.
  No owner edits, profile reads, owner-download writes or remote Git actions.
- **Latest implementation/verification HEAD:** `bb7216c`
  `test: verify packaged private storage isolation and cleanup`. Tree clean after
  that commit; this hash/candidate record is included in the ensuing docs commit,
  whose own hash is not embedded here. Only these intended docs are dirty at this
  final handoff edit. Nothing pushed; next agent rechecks Git.
- Added `test/packaged/private-storage.ts`: positively populate and read cookies,
  local storage, IndexedDB records, Cache Storage response bytes and service workers.
  Prove same-origin isolation among normal and two private windows. Close/destroy,
  call production disposal, and read the retired session with a sandboxed fixture-
  only view, avoiding new DB/cache creation during the empty check. Cookie/handler/
  private-row removal, saved file/ZoneId retention, other-window storage and normal
  media/document continuity are checked. Second private session clears independently.
- Wired into `test/packaged/native.ts` and its expected result count in `run.ts`.
  `scripts/package-windows.mjs` copies the helper only into the explicit companion
  staging branch. Archive verification now byte-compares production profile/pipeline
  modules as well as download modules with compiled source. No production source,
  runtime, dependency or profile-schema change; no new privileged bridge or probe IPC.
- Exact verification (automated PASS):
  - `npm run typecheck`, `npm run lint`, `npm run build`: PASS after final changes.
  - `npm run test:private`: 12/12; real window/keyboard, storage, cleanup and media.
  - `npm run package:fixture`: PASS; `npm run test:packaged`: final PASS, exit 0,
    26/26 (5 archive/cookie, 6 production instance, 15 native companion).
    `test-results/packaged-results.json` identifies the successful disposable paths.
  - `python tools/patches/packaged_private_storage.py`: replay 0 applied / 6 present.
    `git diff --check`: PASS.
  - Full source `npm test` NOT repeated: preceding source baseline 527/527 and
    unchanged product modules, with relevant private/packaged checks rerun here.
    Clean install/audit NOT repeated: unchanged dependency lockfile/runtime.
- Harness mistakes retained: first new probe referred to `view.webContents` after
  destruction, which Electron clears; capture the contents first. Second run passed
  empty-storage checks but compared looped audio currentTime across a wrap; replace
  that comparison with advancing timeupdate count, unpaused/audible state and stable
  document identity. Both corrected before final PASS; no product cause attributed.
- Preserved prior companions as `release\rc-1c4411f-fixture`,
  `private-storage-first-fixture` and `private-storage-loop-fixture`. Resolved move
  paths were checked under `C:\Void Horizon\release`; matching processes were checked
  before every move. No overwrite or deletion. Production `release\0.0.1` stayed
  untouched and can remain running. Fixtures use only `%TEMP%\void-horizon-*` and
  loopback sites; no Windows certificates, proxy, owner files or settings changed.
- Bugs: BUG-046/047 Verified/Closed on the owner's 11:50 confirmation; BUG-021
  upstream/Blocked; BUG-041 Investigating (accessibility case not rerun). No new
  product defect; next free ID BUG-048. README/ARCHITECTURE/RELEASE/RC evidence updated.
- Next concrete task: finish remaining manual RC checks with the owner: M5 overwrite
  and Ask off; M6 mode change during real media and close-stops-sound; M7 origin-strip
  visibility/F11; M9 Windows scaling; M10 Narrator; M11 normal-history check after
  private close; M12 backed-up ordinary profile. Public licensing, installer/signing,
  DRM and a documented Brave comparison remain separate unresolved release gates.
  Do not imply daily-driver sign-off. Reproduce automated gate with a build, fresh
  preserved companion output, `npm run package:fixture`, then `npm run test:packaged`.

## 2026-10-11 — Codex: owner closes BUG-046/047; next packaged privacy gate

- Branch `main`, incoming `89d414f`, clean; latest implementation/verification
  `1c4411f`, product fix `6be07c2`. This owner-result entry is in the ensuing docs
  commit. No source or dependency change and no repeat of the just-passed suites.
- Owner says "confirmed working; lets move on". Screenshot 11:50 shows ChatGPT
  generated `AGENTS.md` completed at 29,993/29,993 bytes with Ask on, page-origin
  attribution, Show in folder and no misleading Retry/error. BUG-046/047 now
  Verified/Closed. Combined evidence: manual real-site result plus source 527/527
  and packaged 22/22 from the previous slice. M5 partial PASS only; Ask off,
  overwrite/metadata and claude.ai recheck remain unevidenced.
- Open BUG-021 upstream/Blocked, BUG-041 Investigating. Next free ID BUG-048.
  No new product defect. README, tracker, RELEASE and RC checklist reflect closure.
- `git diff --check` PASS; docs-only change, no source tests rerun. Git identity
  remains repository-local and verified. No owner profile/files/browser touched.
- Moving to packaged private-storage backend verification: populate cookies,
  local storage, IndexedDB, Cache Storage and a service worker in a private window;
  prove isolation from a second private/normal session; close/dispose, then attach a
  sandboxed test-only probe to the retired in-memory session and inspect emptiness.
  Preserve saved private downloads and the normal profile; no production probe IPC.
  Acceptance: real ASAR companion checks all backends and cleanup handlers, existing
  packaged source-module identity/isolation/blocking/media/download checks still pass.

## 2026-10-11 — Codex: ChatGPT download report and rebuilt BUG-046/047 package

- Branch `main`; incoming HEAD `7649dfe`, clean tree. No owner edits, profile reads,
  owner-download writes, remote Git actions or runtime/dependency changes.
- **Latest verification implementation HEAD:** `1c4411f`
  `test: verify BUG-046/047 in rebuilt Windows package`. Tree clean after that commit.
  This hash record and the candidate update are in the ensuing documentation commit;
  its own hash is deliberately not embedded here. At this handoff edit, only those
  intended docs are dirty. Next agent rechecks Git; nothing was pushed.
- Owner screenshot 11:32 reproduces BUG-046/047 on ChatGPT: web-origin blob attachment
  refused by the old HTTP(S)-only manager; unusable Retry shown. These are already
  tracked, not new IDs. Product source fix remains `6be07c2`. Next free ID BUG-048.
- Added packaged regressions in `test/packaged/native.ts` for blob/data exact bytes,
  initiator/source labels and NTFS `ZoneId=3`, page-file Save As/cancel (answer stubbed),
  hidden/refused Retry for cancelled page files, and a cancelled HTTP transfer that
  completes after a trusted Retry click and a second server-observed request.
  `test/packaged/run.ts` byte-compares production download modules to compiled source,
  guarding against a fixed companion accompanying a stale production package.
  Patch `tools/patches/download_package_verification.py`: replay 0 applied / 5 present.
- Required local identity set/verified: `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`.
  Sandbox `.git` writes needed escalation; no global identity changes.
- New Windows production and companion outputs built with `node scripts/package-windows.mjs`
  and `node scripts/package-windows.mjs --fixture` after a successful build. Existing
  `release\0.0.1` had already been archived to `rc-b4ee3bf` before this session.
  We preserved the old companion as `release\rc-b4ee3bf-fixture`, after checking its
  resolved paths stayed under the release directory. No binary overwrite or deletion.
- Read-only process check later found an old `rc-6100a81-fixture` executable running
  without fixture arguments; it was left untouched. Owner was told to use production
  `release\0.0.1\VOID HORIZON-win32-x64\VOID HORIZON.exe`, never a fixture folder.
  Close an old normal browser before relaunching so the profile lock cannot forward
  to an old running process. README/RELEASE explain this distinction.
- Verification (automated PASS unless explicitly noted):
  - `npm run typecheck`, `npm run lint`, `npm run build`: PASS, repeated after the final
    fixture correction. No production code changed during this session.
  - `npm run test:downloads`: 15/15; `npm run test:save-as`: 16/16.
  - `npm test *> test-results/codex-download-package-full.log`: PASS, exit 0, 527/527
    (149 unit, 87 spike / 0 INCONCLUSIVE, 291 other native checks). BUG-041 did not recur.
  - `node scripts/package-windows.mjs`, `node scripts/package-windows.mjs --fixture`:
    PASS for fresh production/first companion. Corrected companion rebuilt with
    `npm run package:fixture`; first companion retained as `codex-downloads-first-fixture`.
  - `npm run test:packaged`: final PASS, exit 0, 22/22 (5 archive/cookie, 6 production
    instance, 11 native companion). `test-results/packaged-results.json` names the
    successful disposable directory and both executable paths.
  - `python tools/patches/download_package_verification.py`: 0 applied / 5 already present.
    `git diff --check`: PASS.
  - Clean dependency install/audit NOT repeated: lockfile/dependencies unchanged;
    same-day previous `npm ci` and online audit evidence is in the prior handoff.
  - Real ChatGPT/claude.ai download and native Save As appearance NOT RUN by this agent.
  Sandboxed native launches hit a Windows AppContainer install-directory ACL restriction;
  rerun outside the command sandbox passed, without ACL or application sandbox changes.
  One initial new-test compile failed on the overloaded Save As stub signature; corrected
  before packaging. The first archive check used forward slashes rather than Windows ASAR
  paths and failed; corrected. The first HTTP fixture assumed a broken socket finalized
  the DownloadItem; it timed out. Final fixture explicitly cancels a partial transfer,
  then clicks Retry. Both were harness corrections, with no attributed product defect.
  The full source suite preceded these packaged-only corrections; final typecheck/lint/
  build and packaged checks ran afterwards. No additional full source rerun was needed.
- Open: BUG-046/047 Fixed — awaiting owner recheck; BUG-021 upstream/Blocked;
  BUG-041 Investigating. No new product defect found in the download paths.
  The packaged app remains an unsigned development preview; broader RC manual gates,
  DRM, screen readers, mixed-DPI checks and public-release decisions remain incomplete.
- Next concrete owner check: close the old browser, launch production `release\0.0.1`,
  download the ChatGPT `AGENTS.md` attachment again from the page with Ask on, then off;
  also retry a claude.ai generated file. Expect completed nonempty files and no page-file
  Retry. HTTP Retry must still create a fresh request. Do not retry an old blob row.
  Native dialog appearance and real-site success still need owner evidence.

## 2026-10-11 — Session 21, part 5 (Claude Code): owner M5/M7–M11, BUG-046/047

- **State:** `main`, nothing pushed. **Latest implementation HEAD:** `6be07c2`
  `fix: BUG-046/047 save page-generated downloads; Retry only for web files`. This entry
  and the tracker hash records are in the ensuing docs commit.
- **Owner results on packaged `b4ee3bf`** (screenshots 11:06, 11:08, 11:11 plus notes):
  - **M7 → partial PASS:** Esc exits fullscreen (origin-strip visibility not reported).
  - **M8 → PASS:** after sleep/wake the video returns paused; nothing auto-plays.
  - **M9 → partial PASS:** page zoom works to 500%; Windows display-scaling change not shown.
  - **M11 → partial PASS:** private window badge and title; YouTube there shows *Sign in*
    (normal-profile login not shared). History check after closing not shown.
  - **M5 → FAIL** on `b4ee3bf`: claude.ai file downloads refused (BUG-046) and Retry
    offered but failing (BUG-047). Ask where to save was on.
  - **M10:** the owner could not find Narrator; steps explained. Still NOT RUN.
- **BUG-046 (Medium):** `blob:` from a web origin and `data:` downloads now use the
  same manager (reservation, Ask mode, ownership, private separation), labelled
  "Generated by the page at <origin>"; Chromium writes `ZoneId=3` (verified).
  **BUG-047 (Low):** `DownloadState.retryable`; Retry hidden and refused with "download it
  again from the page" for non-web sources. Both Fixed — awaiting verification.
- **Verification (automated PASS):** red first (the blob check timed out on the old manager);
  typecheck/lint/build; unit download-path 6/6; downloads 15/15; Save As 16/16 (Ask mode
  with a claude.ai-style blob); full `npm test` exit 0, **527/527** (149 unit, 87 spike /
  0 INCONCLUSIVE, 291 native). Log `test-results\claude-s21-bug046-047-full.log`.
- **Next:** when the owner closes the app, rename `release\0.0.1` → `release\rc-b4ee3bf`
  (and the fixture folder), rebuild from `6be07c2`, run `test:packaged`, then the owner
  retries a claude.ai download (M5) with Ask on and off. Next free ID BUG-048.

## 2026-10-11 — Session 21, part 4 (Claude Code): more owner results on `b4ee3bf`

- **Owner evidence:** screenshots 2026-10-11 11:03 (two), packaged `b4ee3bf`, normal
  profile, Strict mode, **Block third-party cookies (experimental) on** ("On in every
  window since this launch"). The owner reports full video and sound working across
  tab switching.
- **RC updates (manual, owner):**
  - **M3 → PASS.** YouTube watch page: panel shows `On for youtube.com`, Strict, lists
    downloaded 2026-10-11 13:38 UTC, **30 blocked on this page / 66 in this window**.
    YouTube and claude.ai stay usable. (Sites were YouTube and claude.ai rather than two
    news sites.)
  - **M6 → partial PASS.** The YouTube tab shows the ♪ audible marker while claude.ai is
    the active tab; the owner confirms playback and sound continue across switching.
    Changing Balanced↔Strict during playback and close-stops-sound are not shown.
  - **M7:** not evidenced ("full video" is ambiguous); still NOT RUN.
- **New real-site evidence for the cookie opt-in:** with third-party cookie blocking on,
  YouTube and claude.ai sign-ins work (both top-level first-party). Embedded third-party
  sign-ins, comments and payment frames remain untested on real sites.
- **No new defects.** Next free ID BUG-046.

## 2026-10-11 — Session 21, part 3 (Claude Code): owner results on candidate `b4ee3bf`

- **State:** `main`, nothing pushed. Implementation HEAD unchanged at `b4ee3bf`; this entry
  and the tracker closures are in the ensuing docs commit.
- **Owner evidence:** three screenshots (2026-10-11 10:55, 10:56, 10:57) of packaged
  `release\0.0.1` built from `b4ee3bf`, launched with the **normal profile** (the notice
  names downloaded lists). The owner reports "all working good so far" and signed in to
  YouTube in that profile.
- **RC results recorded (manual, owner):**
  - **M1 icon:** title bar and taskbar correct in all screenshots; Explorer correct in the
    earlier run. Alt+Tab not shown. **Partial PASS.**
  - **M3 Shield on real sites:** narrow window shows `Horizon Shield · On` in full;
    maximized YouTube shows `On · EasyList + EasyPrivacy`, signed in, page usable, no
    ads visible on the home feed. Panel count and a second site not shown. **Partial PASS.**
  - **M4 address bar:** `node.js` → DuckDuckGo search. `3.14`, `example.com`,
    `router.lan/` not shown. **Partial PASS.**
  - **M12 ordinary profile:** launched, blank saved tab returned as a plain new tab,
    downloaded lists and a bookmarked page present. No profile backup was taken first,
    and nothing indicates lost data. **Partial PASS.**
  - M2, M5–M11: **NOT RUN** (covered only by the owner's general "all working" report).
- **Bugs:** BUG-044 and BUG-045 **Verified/Closed** on that evidence; BUG-043 gains a
  manual PASS. Open: BUG-041 Investigating, BUG-021 Blocked. Next free ID BUG-046.
- **Next:** the owner continues with M6/M7 on YouTube (play a video, switch tabs, change
  Balanced↔Strict, fullscreen and Esc), then M5, M8–M11. Agent fallback task unchanged:
  `blob:`/`data:` downloads.

## 2026-10-11 — Session 21, part 2 (Claude Code): owner RC run, BUG-044/045, rebuilt candidate

- **State:** `main`, nothing pushed. **Latest implementation HEAD:** `b4ee3bf`
  `fix: BUG-044/045 blank restored tabs and readable Shield state`. This entry and the
  tracker/checklist updates are in the ensuing docs commit.
- **Owner run of packaged `6100a81`:** launched by double-clicking the exe, so with the
  real `%APPDATA%\VOID HORIZON` profile (no backup taken first; nothing destructive
  happened). The screenshot showed the correct icon in Explorer, title bar and taskbar
  (M1 still for the owner to record, including Alt+Tab), and two defects:
  - **BUG-044 (Low):** a saved blank tab restarted as "Saved · New tab" with Open saved
    tab. Fix: `BrowserShell` recreates `about:blank` entries as fresh tabs. Red-first
    regression in `test/restore/run.ts`.
  - **BUG-045 (Medium):** at ≤800 px the Shield button read "Horizon Shield · O…". Fix:
    state span + detail span; narrow windows hide only the detail. New accessibility
    check measures the state glyphs plus an ellipsis at 640 px. Its first version
    ignored the ellipsis and passed on the old UI; corrected, then red at every scale.
  - Both: Fixed — awaiting verification (owner re-check in the new package, M3/M12).
- **Verification (automated PASS):** typecheck/lint/build; restore 9/9; accessibility
  80/80; shell 26/26, preferences 5/5, strict 12/12, private 12/12; full `npm test`
  exit 0, **523/523** (148 unit, 87 spike / 0 INCONCLUSIVE, 288 native). Log
  `test-results\claude-s21-bug044-045-full.log`. One intermediate accessibility run was
  invalid (my TypeScript name clash broke the build); fixed before any recorded result.
- **Rebuilt candidate `b4ee3bf`:** previous outputs renamed to `release\rc-6100a81` and
  `release\rc-6100a81-fixture` (not deleted; no packaged process running).
  `package:windows`, `package:fixture` PASS; `test:packaged` **19/19**; BUG-043/044/045
  code confirmed inside `resources\app.asar`. `docs/RC-CHECKLIST.md` updated to this
  candidate; M3 and M12 now also cover BUG-045 and BUG-044.
- **Bugs:** BUG-044/045 Fixed — awaiting verification; BUG-041 Investigating (no
  recurrence); BUG-021 Blocked. **Next free ID BUG-046.**
- **Next:** the owner runs RC checks M1–M12 on `release\0.0.1` (built from `b4ee3bf`), using
  the throwaway `--user-data-dir` profile except M12. Then close BUG-044/045 or reopen
  with evidence. Agent fallback task unchanged: `blob:`/`data:` downloads.

## 2026-10-11 — Session 21 (Claude Code): BUG-043 address bar, Phase 4b release-candidate checklist

- **State:** `main`, nothing pushed. Incoming clean at `d191e37`; no owner edits.
  - Identity verified: `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com` (local only).
  - Toolchain unchanged: Node 24.19.0 / npm 11.17.0, Python 3.14.7, Git 2.55.0.windows.3.
  - **Latest implementation HEAD:** `6100a81`
    `fix: BUG-043 search bare dotted words instead of opening them as hosts`.
    The tree was clean after it apart from this session's docs. This entry, the tracker
    hash record, `docs/RC-CHECKLIST.md`, README and RELEASE edits are in the ensuing
    docs commit, whose own hash is not embedded.
- **Baseline (incoming `d191e37`):** typecheck/lint PASS; full `npm test` PASS, exit 0,
  **517/517**, matching the previous handoff. No doc/code discrepancy in the product.
  `npm view`: electron 44.7.0, Ghostery 2.20.1, tldts 7.4.18, htmlparser2 12.0.0,
  packager 20.3.0 are all current; no upgrade required.
- **Bug review:** read main/tabs/shell/IPC/address/navigation/pipeline/cosmetics/
  permissions/downloads/fullscreen/page tools/updater/transport/storage/import/UI.
  - **BUG-043 (Medium, Verified/Closed, `6100a81`).** Bare `word.word` was always a
    host: `3.14 → https://3.0.0.14/` (IPv4 shorthand), `node.js`/`index.html` → dead
    hosts. Now a bare host opens only if it is a complete IP, `localhost`/`*.localhost`,
    has a known ICANN/private suffix (existing `tldts`), or a port/path makes it explicit
    (`router.lan/`). Everything else is searched. Patch
    `tools/patches/BUG-043_address_search_heuristic.py` (4 hunks, replay 0 applied);
    regression in `test/unit/browser.test.ts`.
  - No other defect found. Noted as documented limits, not bugs: `blob:`/`data:`
    downloads are refused; a single-label `intranet:8080` reports an unsupported scheme.
- **Phase 4b — release-candidate checklist (`docs/RC-CHECKLIST.md`):** candidate record,
  automated gates with this candidate's results, owner manual checks M1–M12 (icon,
  SmartScreen, real sites, address bar, Save As, media, fullscreen, sleep/wake, DPI,
  Narrator, private window, ordinary profile) with exact PowerShell. All manual checks
  use a throwaway `--user-data-dir` profile except M12, which starts with a copy-only
  backup of `%APPDATA%\VOID HORIZON`. Licensing decisions for public distribution are
  listed as owner decisions. README and RELEASE link it.
- **Verification (automated PASS unless marked):**
  - After the fix: typecheck/lint/build; `npm run test:unit` 148/148; `test:shell` 26/26
    (twice); `test:https` 14/14; `test:instance` 6/6.
  - Previous outputs moved aside (renamed, not deleted): `release\phase4a-final-d191e37`
    and `release\phase4a-final-d191e37-fixture`. No packaged process was running.
  - `npm run package:windows`, `npm run package:fixture`: PASS. `npm run test:packaged`:
    **19/19** at `6100a81`. Log ignored: `test-results\claude-s21-packaged.log`.
  - `npm audit` online: 0 advisories (157 packages).
  - `npm ci` (clean) then full `npm test`: PASS, exit 0, **518/518** (148 unit,
    87 spike / 0 INCONCLUSIVE, 283 native). Log: `test-results\claude-s21-final.log`.
  - **NOT RUN:** RC manual checks M1–M12 (need the owner at the machine).
- **Session slip, corrected:** a bulk replay of *every* `tools/patches/*.py` modified 9
  tracked files (duplicated `package.json` script keys, a duplicated accessibility
  check, regenerated `capture_*` JSON). It ran after the final test run; I inspected the
  diffs and restored exactly those files with `git restore`. The historical scripts
  (Phase 1–3 captures, early BUG/phase scripts) are **not** replay-safe on today's tree.
  Replay only the script for the change at hand, never the whole folder.
- **Bugs:** BUG-043 Verified/Closed. BUG-041 Investigating (no recurrence in 2 more full
  runs). BUG-021 upstream/Blocked. **Next free ID BUG-044.**
- **Safety:** only `%TEMP%\void-horizon-*` fixture profiles and the scratchpad probe. No
  owner profile, Downloads, clipboard, devices, certificates or remote Git touched.
- **Next concrete task:**
  1. Owner runs `docs/RC-CHECKLIST.md` M1–M12 on `release\0.0.1` and records results here.
     Any FAIL gets a tracker ID and blocks the candidate.
  2. Agent work that needs no owner input: `blob:`/`data:` downloads (README "not yet").
     Acceptance: a page-generated `<a download>` blob and a data URL save through the
     existing manager (ask/default modes, safe names, `ZoneId=3` where Windows applies
     it), refused from trusted UI and unregistered contents, private windows isolated,
     regressions in `test:downloads`, full `npm test`.

## 2026-10-11 — Codex Phase 4a: unsigned Windows x64 package and verification

- Branch `main`; incoming tree clean at `9d36676`; no owner edits or remote Git actions.
  Repository-local identity was set and its effective values verified.
- **Latest implementation HEAD:** `83d052f`
  `feat: start Phase 4 with verified unsigned Windows packaging`.
  BUG-042 is separately committed as `5ff376a`. The tree was clean after `83d052f`;
  this final handoff record is included in the ensuing docs commit, whose own hash
  is deliberately not embedded. Recheck Git on the next session; nothing was pushed.
- Delivered `scripts/package-windows.mjs`: pinned Packager 20.3.0 / ASAR 4.3.1 /
  fuses 2.1.3, explicit staging allowlist, no output overwrites, supplied icon and
  `asInvoker`, offline bundled filters, full dependency/runtime/filter notices.
  Production ASAR excludes fixtures, app source maps, profiles and development tools.
  Electron npm installer dependencies are excluded from the shipped runtime closure.
- Executable fuses disable RunAsNode, NODE_OPTIONS, Node inspect arguments and extra
  file-protocol privileges; enable ASAR-only loading and embedded integrity validation.
  The production entry, sandbox/TLS, permission defaults and request-hook ownership
  are preserved. Workers work directly inside ASAR; no privileged test bridge added.
- Exact preferred-source commits for 12 unmodified MPL modules are checked in at
  `assets/licenses/MPL-SOURCES.json`. `npm run licenses:refresh` explicitly queries
  registry metadata; builds use the reviewed snapshot and fail on missing/version
  mismatches. Compiled npm archives alone are not described as preferred source.
- Artifact: `release\0.0.1\VOID HORIZON-win32-x64\VOID HORIZON.exe`, unsigned;
  keep the entire folder together. No installer, signing, publishing or binary updater.
  Normal default profile is `%APPDATA%\VOID HORIZON`, shared with development.
- Tests: `test/packaged/run.ts` / `production-cookies.ts` use the actual production
  executable for 6 instance/blocking/restore/crash checks and 2 saved-cookie checks.
  `native.ts` is in a separate companion package, with 8 worker/isolation/cosmetic/
  audio/download/private checks. Archive/fuse/license checks add 3: **19 total**.
- Verification (automated PASS unless marked):
  - `npm ci`: clean install succeeds, 157 packages installed.
  - `npm run typecheck`, `npm run lint`, `npm run build`: PASS.
  - Incoming `npm test`: PASS, 517 checks. Final `npm test`: PASS, exit 0, 517 checks
    (147 unit, 87 spike / 0 INCONCLUSIVE, 283 other native checks), after serialized
    setup. Log `test-results\phase4a-final-full.log`.
  - `npm run package:windows`, `npm run package:fixture`: PASS on Windows x64.
  - Final `npm run test:packaged`: PASS 19/19, including all preferred-source notices.
    Results `test-results\packaged-results.json` and `packaged-instance-results.json`;
    companion results are under its fresh temporary fixture directory.
  - Online `npm audit --json`: 0 advisories, including dev dependencies.
    `npm view electron version`: 44.7.0 (no runtime upgrade required).
  - All current patch scripts replay with 0 hunks; `git diff --check` PASS.
- Failures retained, with no fabricated fixes: clean-install BUG-042 extraction race
  fixed/verified; a later private HTTPS `ERR_NETWORK_CHANGED` failed one full run,
  then final HTTPS 14/14 and full chain passed unchanged. A rebuilt companion twice
  returned Windows Node `spawn UNKNOWN`; no JS output on direct diagnostics, matching
  archive-integrity hashes on readback, fresh output rebuilt successfully. Only
  diagnostic fixture PIDs 2104 and 31612 were stopped. No product cause established.
- Profile/fixture safety: all launches override user data before browsing; only local
  fixture sites and `%TEMP%\void-horizon-instance-*` / `void-horizon-packaged-*` data.
  Downloads use disposable destinations and preserve NTFS `ZoneId=3`; no owner
  profile, Downloads, clipboard, devices, Windows trust store or network settings used.
  Normal default-path readback does not open that profile. Generated packages and logs
  remain ignored; earlier build outputs were moved aside, not deleted.
- Remaining: BUG-021 upstream/Blocked; BUG-041 Investigating (no recurrence here);
  next free ID BUG-043. Manual icon/taskbar/SmartScreen/Save As, screen readers,
  mixed-DPI, real services/DRM/suspend/devices, full private backend reinspection and
  public licensing/distribution gates remain NOT RUN. No daily-driver recommendation.
- Next concrete slice: manual packaged Windows acceptance and release-candidate
  checklist. Verify ordinary closed-profile launch without changing existing data,
  native Save As/overwrite appearance, taskbar icon and mixed-DPI, user-started media
  through actual suspend/resume; record PASS/NOT RUN honestly. Review license choice
  and source availability before any public distribution. See `docs/RELEASE.md` for
  exact build/launch/fixture commands, non-overwrite behavior and rollback strategy.

## 2026-10-11 — Codex catch-up and BUG-042 (Phase 4a in progress)

- Incoming `main` was clean at `9d36676`; repository-local identity matches the owner.
- Reviewed current docs, source, lockfile and upstream packaging APIs. Incoming
  typecheck/lint/full `npm test` PASS: 517 checks, no BUG-041 recurrence.
- Clean-install review found BUG-042: parallel unit processes race Electron 44's lazy
  extractor. `pretest:unit` now serializes `setup:electron`; fresh `npm ci` then
  `npm test` passes all 147 unit cases without the collision. Patch replay is a no-op.
- The later clean-install full run passed through accessibility 75/75 and inspector
  10/10, then failed private HTTPS with `ERR_NETWORK_CHANGED`; final rerun pending.
- BUG-042 implementation is in the ensuing focused commit. Other Phase 4a packaging
  files remain intentionally uncommitted at this milestone; no owner edits existed.
- Phase 4a already has an unsigned Windows x64 package and 16 passing packaged checks;
  final audio and production saved-cookie checks are being added. A separate fixture
  package keeps downloads/profiles in `%TEMP%`; the production ASAR contains no tests.
- A rebuilt fixture twice failed Node spawn with `UNKNOWN`; direct hidden diagnostics
  produced no JS output. Only those two owned processes (2104, 31612) were stopped.
  Rebuilding into a fresh output restored execution. Cause not attributed; do not
  claim a product fix. Older generated outputs remain ignored under `release/`.
- BUG-021 remains upstream/Blocked; BUG-041 remains Investigating. Next ID BUG-043.
- Continue the current Phase 4a work, complete packaged verification and release docs,
  rerun the full suite, then make its own implementation and final handoff commits.

## 2026-10-11 — Session 20, part 3 (Claude Code): opt-in third-party cookie blocking (Phase 3m)

- **State:** `main`, nothing pushed. Incoming clean at `05424d5`.
  - **Latest implementation HEAD:** `20402b4`
    `feat: add opt-in experimental third-party cookie blocking`.
  - The tree was clean after that commit. This entry is in the ensuing docs commit.
- **Investigation:** a throwaway probe (scratchpad only, not committed) ran against a
  loopback server recording `Cookie` headers. On Electron 44.7.0 / Chromium 152:
  - **Default:** cross-site frames and subresources send and set cookies; storage is
    already partitioned.
  - **`ForceThirdPartyCookieBlocking`:** no effect.
  - **`--test-third-party-cookie-phaseout`:** blocks sending and setting in persistent
    and in-memory sessions. Top-level cross-site navigation keeps its cookies.
  - **Storage Access:** a granted request still yields no cookies, so there is no
    per-site exception route.
  - **Session API:** there is none in Electron 44.

  The full table is in ARCHITECTURE "Third-party cookie opt-in".
- **Owner decision (asked this session):** an opt-in toggle, off by default, labelled
  experimental.
- **Delivered:**
  - Shield panel → **Block third-party cookies (experimental)**: keyboard operable,
    normal window only.
  - Saved as preferences **schema 5** `blockThirdPartyCookies`; schema 1–4 load it as off
    without a rewrite.
  - `main.ts` now opens `PreferenceStore` **before app ready** and calls
    `applyThirdPartyCookiePolicy()` (new `src/main/cookie-policy.ts`, refuses after ready).
  - State is `{available, saved, active}` with four truthful statuses (on since launch /
    after restart / still on until restart / off). Private windows are read-only.
  - IPC is exact `block-third-party-cookies {enabled}`, with an open panel required.
  - No reloads, no header stripping, no per-site exception claimed.
- **Files:**
  - Source: `cookie-policy.ts`, main/shell/preferences/shared state, UI html/ts.
  - Tests: `test/cookies/run.ts` + `test/fixtures/cookie-server.ts` +
    `scripts/test-cookies.mjs` (two launches over one `%TEMP%\void-horizon-cookies-*`
    profile), `test/unit/cookie-preference.test.ts`.
  - Schema-5 expectation updates in existing tests.
  - Patch script `tools/patches/third_party_cookies.py`: 34 hunks plus a 13-line
    count-checked migration; replay applies 0.
  - Note: `phase3l_list_controls.py` can no longer replay on the current tree, because
    schema 4 was superseded. It still reproduces its own commit from `f09d054`.
- **Verification:**
  - typecheck/lint/build PASS; unit 147/147; `npm run test:cookies` off 2/2 + on 4/4;
    `npm run test:instance` 6/6; capture inspected.
  - Full `npm test` PASS, exit 0, **517 checks** (147 unit, 87 spike / 0 INCONCLUSIVE,
    26 shell, 5 beforeunload, 12 private, 13 downloads, 12 Strict, 5 preferences,
    5 updates, 7 scheduled, 8 lists, 12 permissions, 6 cookies, 7 library, 9 restore,
    8 page tools, 13 media, 15 import, 15 Save As, 75 accessibility, 10 inspector,
    14 HTTPS, 6 instance). Log: `test-results\claude-s20-cookies.log`.
  - **NOT RUN:** real-site breakage, HTTPS cross-site embeds, packaged Windows, future
    runtimes.
- **Runtime maintenance:** the switch is a Chromium *testing* switch. Every Electron
  upgrade must rerun `npm run test:cookies` (it fails if cookies reach the server again),
  alongside the BUG-004 beforeunload marker review.
- **Bugs:** no new defect. BUG-041 is Investigating with three consecutive full passes
  since the diagnostics. BUG-021 is upstream/Blocked. Next free ID **BUG-042**.
- **Next concrete task: Phase 4, packaged Windows verification.**
  - Choose a maintained packager after checking current versions (`npm view`) and docs.
  - Produce an unsigned local build that uses `assets\icons\void-horizon.ico`, with
    bundled filter lists, `PROVENANCE.json`/`NOTICE.md`, and third-party license
    notices (Electron/Chromium, Ghostery, tldts, htmlparser2).
  - Acceptance:
    - the packaged app launches on Windows 11 with Shield protecting the first request;
    - the fixture-equivalent smoke checks pass against the packaged binary (instance
      suite style);
    - the profile lives in app-data;
    - downloads keep Windows origin metadata;
    - the third-party cookie switch is honored when packaged;
    - README gains exact build/launch commands.
  - Keep code signing and auto-update out of scope unless the owner asks.

## 2026-10-11 — Session 20, part 2 (Claude Code): BUG-040 saved-permission review

- **State:** `main`, nothing pushed. Incoming clean at `19700c6`.
  - **Latest implementation HEAD:** `c9b8a0a`
    `fix: BUG-040 review and revoke saved permission Allows off-page`.
  - The tree was clean after that commit. This entry and the tracker hash record are in
    the ensuing docs commit.
- **Delivered:** Site permissions → **Allowed in this profile**.
  - Every saved Allow (≤500) is listed as plain text with a per-entry **Block**, also
    for pages that are not open.
  - New exact IPC `permission-revoke {top, origin, kind}`, accepted only with the Shield
    panel open. `PermissionController.revoke()` can only remove an existing choice and
    needs no live frame; granting stays page-bound.
  - Focus after a row disappears uses the existing `PanelFocus` index recovery.
  - Private windows list only their in-memory choices.
- **Files:** `src/shared/browser.ts`, `src/main/permissions.ts`,
  `src/main/browser-shell.ts`, `src/ui/{index.html,permissions.ts,permissions.css}`.
  - Tests: `test/permissions/run.ts` (12th check plus `permissions-grants.png`),
    `test/unit/permissions.test.ts` (revoke IPC shape), `test/accessibility/run.ts`
    (keyboard Block at five scales).
  - Scripts: `tools/patches/BUG-040_regression.py` and
    `BUG-040_saved_permission_review.py`; both replay with 0 applied.
- **Verification:**
  - Red first: `Timed out: BUG-040 off-page revoke`.
  - Then: typecheck/lint/build PASS; `npm run test:permissions` 12/12; permission unit
    8/8; `npm run test:accessibility` 75/75. Capture visually inspected.
  - Full `npm test` PASS, exit 0, **508 checks** (144 unit, 87 spike / 0 INCONCLUSIVE,
    26 shell, 5 beforeunload, 12 private, 13 downloads, 12 Strict, 5 preferences,
    5 updates, 7 scheduled, 8 lists, 12 permissions, 7 library, 9 restore,
    8 page tools, 13 media, 15 import, 15 Save As, 75 accessibility, 10 inspector,
    14 HTTPS, 6 instance). Log: ignored `test-results\claude-s20-bug040.log`.
  - NOT RUN: packaged Windows, manual screen readers, physical devices.
- **Bugs:**
  - BUG-040 is Verified/Closed (`c9b8a0a`).
  - BUG-041 is still Investigating: no recurrence in two consecutive full runs with the
    new diagnostics.
  - BUG-021 is still upstream/Blocked. Next free ID **BUG-042**.
- **Safety:** only `%TEMP%\void-horizon-permissions-*` fixture profiles; no owner data,
  devices, clipboard, location or remote Git.
- **Next concrete task:** third-party-cookie policy (AGENTS privacy requirement).
  - First check which Electron 44 controls actually exist (session APIs, Chromium flags,
    cookie partitioning) and how they behave against multi-origin loopback fixtures:
    server-observed `Cookie` headers on cross-site subresources and iframes, plus storage
    partitioning.
  - If a supported, verified control exists: add an explicit, saved, scoped default
    with a site-breakage exception route.
  - Otherwise: keep it labeled unsupported and document the evidence.
  - Never strip cookie headers indiscriminately.
  - After that: Phase 4 packaged-Windows verification.

## 2026-10-11 — Session 20 (Claude Code): catch-up review, BUG-038..041, Phase 3l per-list Shield choices

### Branch, incoming state and commits

- **Branch / incoming state:** `main`, clean at `152c9dc`; no owner edits. Nothing pushed.
- **Reviewed:** AGENTS, CLAUDE, README, tracker, the Codex Session 15–19 handoffs,
  ARCHITECTURE, the relevant source (permissions, schedule, updater/transport,
  private windows, preferences, UI), the lockfile and the toolchain.
- **Toolchain:** Node 24.19.0 / npm 11.17.0, Python 3.14.7, Git 2.55.0.windows.3 on
  Windows 11 Pro 10.0.26300.
- **Identity:** repository-local identity verified as `jass3n1337` /
  `53981802+trilogydg503@users.noreply.github.com`.
- **Baseline:** typecheck/lint PASS; full `npm test` PASS, exit 0, 489 checks. This
  matches Codex's Session 19 record; no doc/code discrepancy found.
- **Commits:**
  - `f09d054` `fix: BUG-038/039 truthful Shield notice and refused-command controls`
  - `7a4ab8e` `feat: add per-list Horizon Shield choices with provenance` (latest
    implementation HEAD)

  The tree was clean after `7a4ab8e`. This handoff is in the ensuing docs commit, whose
  own hash is not embedded.

### New bugs

- **BUG-038 (Low, Verified/Closed, `f09d054`).**
  - Defect: the new-tab notice said "bundled" after a downloaded update, and it offered
    list checks in private windows, which have none.
  - Red evidence: `test:updates` and `test:private` failed first.
  - Fix: the notice now names each list with its date and real origin.
- **BUG-039 (Medium, Verified/Closed, `f09d054`).**
  - Defect: after main refused a command, the UI kept the unapplied control value. The
    red case: Camera showed `allow` while the store at its 500-choice limit kept Block.
  - Fix: `command()` re-renders the last authoritative state, then shows the failure.
  - Regression: the new 11th check in `test:permissions`.
- **BUG-040 (Low, Open).** A saved Allow can only be revoked individually while its
  exact origin is live on the current page; otherwise only **Block all** works. Found by
  code reading. Proposed fix: a bounded list of saved Allows with per-entry Block.
- **BUG-041 (Low, Investigating).**
  - Symptom: in one full run, `shield: Tab… focus` failed once at 100% scale with "visible
    ring and scrolls into view".
  - Not reproduced: 10/10 standalone runs at 100%, standalone 75/75, and the final full
    run all pass.
  - The assertion now names the control index, id, rectangle and outline
    (`tools/patches/BUG-041_focus_diagnostics.py`).
  - Not attributed: neither product code nor test timing is established as the cause.

### Phase 3l: per-list Shield choices

**Delivered.** Shield panel → **Filter lists** (collapsed `<details>`, normal window only):

- A checkbox per approved list, with plain-text purpose, version, bundled/downloaded
  origin, approved source URL, license and attribution.
- The last ads/tracker list cannot be turned off; this is enforced in UI and main.
- Turned-off lists are neither parsed nor downloaded.
- Turning off the annoyance list makes Strict unavailable with that reason. A saved
  Strict choice returns via `applyEngineSet` when the list is on again.
- Private windows snapshot the normal choice at open and have no controls.

**Persistence.** Preferences schema 4 adds `disabledLists` (≤8 validated names).

- Schema 1–3 files load with every list on and are not rewritten on load.
- `main.ts` now opens preferences **before** `initializeShield`.

**Key files.**

- New: `src/main/shield/list-selection.ts`.
- Changed: updater (`setListEnabled`, `catalog`, per-list probes), startup, cache
  record provenance, schedule (ignores `select`), preferences, shared IPC/state, shell,
  UI html/ts/css.
- Tests: `test/lists/run.ts`, `test/unit/list-selection.test.ts`.
- `npm run test:lists` is in `npm test` after `test:scheduled`.

**Patch script.** `tools/patches/phase3l_list_controls.py` has 62 hunks plus a
count-checked migration of 13 test lines from the schema-3 shape.

- Applied to a pristine `f09d054` worktree, it reproduces the committed tree
  byte-for-byte. Replay: 0 applied.
- A first version was not replay-safe: a later refactor hunk rewrote an earlier hunk's
  output, and the migration clobbered hunk edits. Both were found by that worktree
  check and fixed before commit.

**Decisions.**

- EasyPrivacy gets its own compatibility probe (`google-analytics.com/analytics.js`).
  Checked against the bundled lists: each list blocks only its own probe. An
  EasyPrivacy update that stops blocking it is now refused.
- No custom subscriptions or source changes: the catalog stays the bundled
  `PROVENANCE.json` (easylist.to only). `PROVENANCE.json` names must now match
  `^[a-z0-9][a-z0-9-]{0,63}$`.

### Exact verification (automated PASS unless stated)

- `npm run typecheck`, `npm run lint`, `npm run build`.
- `node --test out/test/unit/list-selection.test.js`: 9/9. `npm run test:unit`: 144/144.
- `npm run test:lists`: 8/8 on its first run. Capture `test-results\lists-panel.png` was
  visually inspected at 640×400.
- Targeted after fixes: permissions 11/11, private 12/12, updates 5/5, shell 26/26,
  accessibility 75/75, scheduled 7/7, Save As 15/15.
- Accessibility loop: 10 standalone runs at 100% with 0 failures. The script is in the
  session scratchpad, not committed.
- **Full `npm test`, three runs:**
  1. exit 1 at `test:scheduled` (stale `schema, 3` expectation; test updated);
  2. exit 1 with the single BUG-041 accessibility failure;
  3. exit 0, **507 checks** (144 unit, 87 spike / 0 INCONCLUSIVE, 26 shell,
     5 beforeunload, 12 private, 13 downloads, 12 Strict, 5 preferences, 5 updates,
     7 scheduled, 8 lists, 11 permissions, 7 library, 9 restore, 8 page tools,
     13 media, 15 import, 15 Save As, 75 accessibility, 10 inspector, 14 HTTPS,
     6 instance).

  Logs are ignored: `test-results\claude-s20-{baseline,final,final2,final3}.log`.
- **NOT RUN:** packaged Windows, manual screen readers/mixed DPI, physical devices.

### Safety

- Only `%TEMP%\void-horizon-*` fixture profiles and a scratch git worktree (removed) were
  used.
- No owner or Brave profile, Downloads, clipboard, certificates, proxy/DNS, default
  browser, icon, dependency/lockfile, filter asset or remote Git was touched.
- Two shell slips were caught and stopped: an accidental stdin-waiting `python -` and one
  empty heredoc invocation that violated the NO HEREDOC rule. Neither changed any file;
  the remaining edits used Write/Edit/patch scripts.
- User edits left untouched: none.

### Next concrete task

**BUG-040: saved-permission review/revoke list.**

- In Site permissions, show a bounded plain-text list (≤500) of saved Allows:
  top → requesting origin · capability.
- Each entry gets a Block button with exact IPC `{top, origin, kind}`. Main revokes
  without needing a live frame; granting still requires the live page.
- Private windows: memory-only entries.
- Acceptance:
  - revoke of an off-page embedded grant denies a later real request;
  - hostile origins render as text;
  - keyboard/focus at five scales;
  - a full `npm test`.

**Then:** watch BUG-041 for a recurrence with the new diagnostics. Keep third-party
cookies, device choosers and packaged release as separate gates. BUG-021 remains
upstream/Blocked. Next free ID **BUG-042**. No daily-driver recommendation.

## 2026-10-11 — Session 19 (Codex): Phase 3k permission controls

- **Branch / incoming state:** `main`, clean at `8cfc597`; no owner edits and nothing
  pushed. Shared contract/docs, relevant architecture/source, lockfile, root-only AGENTS
  and toolchain reviewed. Node 24.19.0/npm 11.17.0, Python 3.14.7, Git 2.55.0.windows.3;
  Electron 44.7.0 / Chromium 152.0.7977.130 / embedded Node 24.21.0 on Windows 11 Pro
  10.0.26300. Repository-local identity configured/verified as `jass3n1337` /
  `53981802+trilogydg503@users.noreply.github.com`. **Latest implementation HEAD:** `8e19c5f`
  `feat: add origin-scoped site permission controls`. Tree clean after the implementation
  commit; this handoff/hash record belongs to the ensuing docs commit, whose own hash
  is not embedded. Recheck Git at next startup.
- **Delivered:** Horizon Shield → Site permissions: exact top/requesting origin Camera,
  Microphone, Location, Notifications and Read clipboard choices, initially Block.
  Real requests/checks consult the same controller; combined media needs both grants.
  Choices are explicit ahead of retrying a website action; no automatic prompt or
  pending callback. Top origin + live frame + active owned tab are revalidated by IPC.
  Contents register before navigation/popup adoption and detach on destruction. Only
  HTTPS/trustworthy loopback HTTP is eligible; opaque/inherited blank/blob and ambiguous
  opaque URL contexts deny. 64 displayed origins/500 retained grants are the caps.
- **Persistence/privacy:** separate schema-1 `permissions.json` and previous-valid backup,
  4 MiB bounded strict JSON and atomic saves. Invalid data is preserved then default
  deny; older backups are never restored because they can contain revoked Allows.
  Future schemas stay unchanged and disable Allow. Failed saves apply only this run,
  warning that old choices may return after restart. Normal storage loads before tabs;
  private controllers have no directory, start empty and clear after contents destruction.
  Retained private sessions keep deny handlers. Shell observers detach when closed.
- **Limits / decisions:** revoking blocks future requests; existing capture may continue
  until its tracks stop or the tab closes. No reload/forced stop interrupts unrelated
  audio. Embedded notifications are denied; null-content notification checks (including
  workers) require a self grant and an open matching registered top frame. Device
  choosers/MIDI/screen capture and unknown types stay denied. Existing fullscreen and
  sanitized clipboard-write policy remain. Real devices, OS location provider/privacy,
  toast delivery, screen readers/mixed DPI, packaged Windows remain NOT RUN.
- **Key files:** `permission-store.ts`, `permissions.ts`, `shared/permissions.ts`, profile/
  tab/main/shell wiring, strict shared IPC, new local renderer/styles and explicit trusted
  protocol assets. No dependency/lockfile/filter/icon changes. Python exact-anchor scripts
  `permission_controls.py`, `permission_attribution.py`, `permission_assets.py`,
  `permission_crash.py`, `permission_accessibility.py` replay 0 applied / 27, 5, 1, 5, 3 already present; UTF-8/newlines and
  atomic/idempotent behavior retained. New files used patch creation.
- **Defects:** BUG-034 missing permission renderer assets caused initial UI module 404;
  explicit map entries repair initialization without widening protocol/CSP. BUG-035
  initial 1 MiB read limit could reject its own valid 500-long-origin set; 4 MiB covers
  the schema maximum. BUG-036 first full-suite media crash failed on disposed `mainFrame`
  access during fullscreen leave publication; guarded reads publish empty deny-only
  context until navigation recovers. BUG-037 collapsed native details still exposed
  child rectangles to the focus inventory; explicit display:none on closed children
  restores honest visible-control enumeration. All four are Verified/Closed.
- **Exact verification — automated PASS:** incoming typecheck/lint/build and native
  `npm run test:spike` 87/87 / zero INCONCLUSIVE. Final typecheck/lint/build,
  `node --test out/test/unit/permissions.test.js` 8/8,
  `npm run test:permissions` 10/10, `npm run test:media` 13/13; `git diff --check` PASS.
  Native checks use real loopback network/pages and Chromium consent policy, synthetic
  devices (no fake permission UI), notification requests (no toast), location/clipboard
  checks (no owner reads), embedded/popup/opaque scope, normal pre-navigation reload,
  foreign/stale IPC and unregistered contents, private immutable normal files and four
  disposal cycles, Shield server-observed blocking, advancing unchanged PCM, native
  keyboard/minimum-size control capture, force-crash/recovery. Screenshot visually
  inspected at 200% Windows scaling. First full exit 1 is retained in BUG-036 evidence.
  Second full passed media but stopped at an obsolete accessibility selector excluding
  the new native details summary. Test inventory now includes it and adds keyboard
  grant/revoke/focus checks at every scale; that targeted run then exposed BUG-037's
  hidden-child rectangles, which were corrected. `npm run test:accessibility` now PASS
  75/75 (15 checks × 100/125/150/175/200% scales). Final full `npm test` PASS, exit 0:
  **135 unit, 87 spike / 0 INCONCLUSIVE, 26 shell, 5 beforeunload, 12 private,
  13 downloads, 12 Strict, 5 preferences, 5 updates, 7 scheduled, 10 permissions,
  7 library, 9 restore, 8 page tools, 13 media, 15 import, 15 Save As,
  75 accessibility, 10 inspector, 14 HTTPS, 6 instance — 489 total**.
  Full final fixture log is ignored `test-results/permissions-milestone-complete.log`;
  expected negative IPC/CSP/certificate refusals are not failures. No code changed
  during that final run; only final documentation/hash records follow its success.
- **Safety:** disposable `%TEMP%\void-horizon-permissions-*` profiles and fixtures only;
  ignored test-results log/JSON/UI capture. No owner/Brave profile, Downloads, clipboard,
  location, physical capture device, proxy/DNS/certificates/default browser, secrets or
  remote Git touched. Restricted Node tests hit spawn EPERM; approved test runs pass
  without changing ACLs. User edits left untouched: none. No daily-driver recommendation.
- **Next task:** per-list enabled/source controls and provenance, sharing the existing
  bounded updater/recovery pipeline. Acceptance: truthful active/disabled list state,
  explicit saved normal choices, private isolation, reviewed approved sources only,
  fresh offline baseline, actual network/cosmetic scope checks, failed update retention
  and unchanged started audio. Keep third-party-cookie verification, device choosers
  and packaged release as separate gates. BUG-021 remains upstream/Blocked; next free
  ID BUG-038; BUG-034/035/036/037 Verified/Closed.

## 2026-10-11 — Session 18 (Codex): Phase 3j scheduled Shield updates

- **Branch / incoming state:** `main`, clean at `1d878af`; no owner edits. Nothing
  pushed. **Latest implementation HEAD:** `cba0e93` `feat: add opt-in scheduled Shield updates`.
  Tree clean after that implementation commit; this handoff/hash record is included in
  the ensuing docs commit, whose own hash is not embedded. Recheck Git at next startup.
  Final full-suite verification is complete; repository-local identity verified as
  `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`.
  Shared AGENTS/README/tracker/handoff/CLAUDE, relevant architecture/source and lockfile
  reviewed; root AGENTS only. Windows 11 Pro 10.0.26300, Node 24.19.0/npm 11.17.0,
  Python 3.14.7, Electron 44.7.0 / Chromium 152.0.7977.130 / embedded Node 24.21.0.
- **Delivered:** optional normal Shield checkbox **Check lists automatically (daily)**,
  saved as schema-3 `autoUpdateLists` (default off). Older schema 1/2 choices remain
  intact and unmodified on load; first save backs up the original. Exact boolean-only
  IPC rejects sources/intervals/partitions; private shells have no controls or schedule
  history. The explicit normal choice is application-wide even with only private windows
  open. Existing private list snapshots stay unchanged; new private windows get updates.
- **Schedule:** one unreferenced timer and updater observer; one-minute due startup/resume
  grace, daily success/unchanged checks and 1/2/4/8/16/24-hour failure backoff. Manual
  operations share the busy gate and reschedule; rollback is respected for a day.
  Disable cancels future checks while already-started work finishes. Opt-out remains
  available when automatic work cannot run. Shutdown removes timer/observer/power hooks
  at will-quit, preserving scheduling if an earlier quit is cancelled by Stay.
- **Recovery/status:** `filters/schedule.json` + backup, bounded to 4 KiB and containing
  timestamps/count/result only; atomic saves, retained invalid originals, backup/default
  recovery, readonly future schema and visible run-only save errors. Protection/cache
  recovery remains independent. Shield shows next/last-success timing and actual error/
  operation results; unchanged checks are not presented as new versions. BUG-033 fixed
  successful checkedAt from operation start to completion; saved-set time follows parsing.
- **Key files:** new `shield/filter-schedule.ts` and `schedule-store.ts`; updater observer/
  timestamp integration; main lifecycle, normal window wiring, prefs/shared IPC/state and
  local Shield renderer/HTML. Native `test/scheduled/run.ts`, test-only clock, seven new
  schedule/storage/migration/IPC unit cases plus one BUG-033 download/parse time regression;
  older prefs/Save As expectations now schema 3. No dependency/lockfile/filter/icon changes.
  Atomic scripts `scheduled_updates.py` and `scheduled_opt_out.py` replay with no edits
  (0 applied / 53 and 3 enumerated already present; migrated assertion lines are skipped).
- **Exact verification — automated PASS:** baseline `npm run typecheck`, `npm run lint`,
  `npm run build`, `npm run test:updates` 5/5. Final typecheck/lint/build PASS;
  `node --test out/test/unit/filter-schedule.test.js out/test/unit/filter-update-time.test.js out/test/unit/preferences.test.js`
  PASS 23/23. `npm run test:scheduled` PASS 7/7, including real approved-source transport
  mapped to loopback, new rule at actual server, malformed/503/offline retry retention,
  advancing unchanged PCM audio, simulated resume, private snapshots, native keyboard/
  minimum-window control and normal reopening without ghost playback. UI-only
  `scheduled-panel.png` visually inspected after resize/scroll compositor settles at
  actual 200% scale. Full `npm test` PASS, exit 0:
  **127 unit, 87 spike / 0 INCONCLUSIVE, 26 shell, 5 beforeunload, 12 private,
  13 downloads, 12 Strict, 5 preferences, 5 updates, 7 scheduled, 7 library,
  9 restore, 8 page tools, 13 media, 15 import, 15 Save As, 70 accessibility,
  10 inspector, 14 HTTPS, 6 instance — 466 total**. Expected negative IPC/CSP/certificate
  refusals are not failures. `git diff --check` PASS; no generated artifacts are staged.
- **Safety / limits:** only `%TEMP%\void-horizon-scheduled-*` and unit fixture folders,
  ignored `test-results\scheduled-results.json`, UI capture and fixture-only full log.
  No owner/Brave profile, Downloads, clipboard, OS certificates/proxy/DNS/default browser,
  shortcut, secrets or remote Git touched. Restricted Node child execution hit spawn
  EPERM; approved native runs pass without changing ACLs. Physical suspend/resume and
  OS shutdown, manual screen readers/mixed DPI, packaged Windows, real-service media/DRM
  remain NOT RUN. Timer/power events are simulated; actual network/rules/pages are tested.
  This is not a daily-driver recommendation. User edits left untouched: none.
- **Bugs / next:** BUG-033 Verified/Closed; BUG-021 remains Blocked/upstream.
  Next free ID **BUG-034**. Next slice: origin-specific permission controls, including
  embedded requesting origins, explicit owner choices, private ephemeral grants, revoke
  behavior, strict IPC and actual native request/check regressions. Keep per-list source
  controls, packaged release and third-party-cookie policy as distinct later gates.

## 2026-10-11 — Session 17 (Codex): Phase 3i private-window controls

- **Branch:** `main`; nothing pushed. Incoming clean HEAD `af3d979`; no owner edits.
  **Latest implementation HEAD:** `054e971` `feat: add isolated private-window controls`.
  Tree clean after that implementation commit; this handoff/hash record is included in
  the ensuing docs commit, whose own hash is not embedded. Recheck Git at next startup.
- **Toolchain:** Windows 11 Pro 10.0.26300; Node 24.19.0, npm 11.17.0,
  Git 2.55.0.windows.3, Python 3.14.7; Electron 44.7.0 / Chromium 152.0.7977.130 /
  embedded Node 24.21.0. Repository-local identity verified as `jass3n1337` /
  `53981802+trilogydg503@users.noreply.github.com`. Root AGENTS only; shared docs/source/lockfile reviewed.
  Approved native Electron/Git access is used when the restricted environment blocks
  sandbox startup or metadata writes; no ACL or OS security settings are changed.
- **Delivered:** `Private +` and Ctrl+Shift+N from trusted UI/website views; private
  badge/native title/fullscreen identity and an honest new-tab disclosure. Each window
  has an independent protected in-memory session, blank startup and default Balanced,
  empty exceptions, DuckDuckGo and Ask off. No normal prefs/library/restore/updater
  store is passed. Downloads and inspector are window-scoped; saved files remain.
- **Lifecycle:** new `src/main/browser-windows.ts` owns normal/private shells, caps
  open/closing private windows at sixteen, waits for every session contents destruction
  before disposal and lets final app exit await cleanup. Closing normal leaves private
  browsing running; forwarded launches always reopen/reveal normal dormant tabs.
  Private windows get the current validated list catalog when opened; existing private
  windows keep their snapshot. Normal controls perform list checks/rollback.
- **Defects:** BUG-031 native red baseline retained `download handlers=1 exceptions=1
  pipelineInstalled=true`; repaired disposal gives `0 / 0 / false`. Download handlers,
  retained records/folder, request hooks, exceptions and observers are retired after
  storage/cache/auth/resolver clearing; Shield remains active throughout cleanup.
  A real fixture request during cache clearing verifies that boundary. BUG-032 emerged in full `npm test`: overlapping
  tab/window Stay→Leave destroyed the tab but left the window alive. Tab commands now
  join the window-close promise. The regression retries without a renderer round-trip.
  No close timeout, forced form discard, reload or play/pause/seek was introduced.
- **Files:** shared command/state types; browser shell, window manager, profiles,
  download manager and Shield pipeline/exceptions; trusted HTML/CSS/renderer;
  `test/private/run.ts`, one exact-command unit regression and strengthened beforeunload
  race check; `package.json` test chain; README, architecture and tracker. Atomic
  newline-preserving scripts: `tools/patches/private_windows.py` (32 hunks) and
  `BUG-032_window_close_completion.py` (5); `private_retirement_order.py` (1) records
  the final protected cleanup order. No dependency/lockfile/icon/filter changes.
- **Exact verification — automated PASS:** baseline and final code `npm run typecheck`, `npm run lint`,
  `npm run build` PASS. `npm run test:private` 12/12 PASS; six repeated destruction
  cycles per run. Fixed `for ($windowCloseRun = 1; $windowCloseRun -le 10; $windowCloseRun++) { npm run test:beforeunload; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }`
  PASS exit 0: 240 immediate Stay→Leave cycles plus concurrent/form/audio/window checks.
  First full `npm test` exited 1 at the newly logged BUG-032. After the window fix,
  full suite PASS 451; final cleanup-order improvement and actual blocked cleanup-request
  regression then passed targeted checks and a second full `npm test`, exit 0:
  **119 unit, 87 spike / 0 INCONCLUSIVE, 26 shell, 5 beforeunload, 12 private,
  13 downloads, 12 Strict, 5 preferences, 5 updates, 7 library, 9 restore, 8 page tools,
  13 media, 15 import, 15 Save As, 70 accessibility, 10 inspector, 14 HTTPS, 6 instance
  — 451 total**. Expected negative-control IPC/CSP/certificate refusals are not failures.
  All three patch replays PASS, 0 applied / 32+5+1 present; `git diff --check` PASS.
  BUG-031 and BUG-032 Verified/Closed, fixing commit `054e971`. Staged diff check PASS;
  specific files committed, with no generated artifacts or owner data.
- **Evidence/safety:** actual server-observed cold/popup blocking and cosmetics;
  separate cookies/local storage/IndexedDB/Cache Storage/service workers and explicit
  cleared-session probe; unchanged normal app files, separate defaults/IPC/downloads,
  Stay/Leave and advancing normal/private audio; normal reopening and minimum-size UI.
  `private-preview.png` visually inspected at actual 200% scale: private identity and
  launch controls readable/reachable. Windows rounds requested 640×400 content to
  641×401 DIP here. Private fixture profiles/downloads under `%TEMP%\void-horizon-private-*`;
  ignored `test-results\private-results.json` and fixture-only full-suite log/capture.
  Retired-session reuse exists solely in the test probe; production never reuses it.
  No owner/Brave profile, Downloads, credentials, clipboard, OS certificates/proxy/DNS,
  default browser, shortcut or remote repository touched. No user edits left untouched.
- **Limits:** Electron retains empty in-memory session objects until process exit;
  private mode does not hide network traffic or remove saved files/origin metadata.
  Beforeunload choices are stubbed. Manual native prompts, screen readers, physical
  suspend/resume, mixed-monitor DPI, real-service DRM/media and packaging NOT RUN.
  Default-deny permissions retain existing active fullscreen/gesture clipboard exceptions;
  third-party-cookie protection unsupported/unverified. BUG-021 remains Blocked/upstream.
  Next free ID **BUG-033**. No daily-driver recommendation or anonymity claim.
- **Next concrete task:** scheduled filter updates with the existing validated atomic
  update/rollback path. Acceptance: bounded schedule/backoff, accurate last-success/error
  status, no page reload or playback interruption, failed/malformed/offline updates keep
  last-known-good protection, deterministic timer/update regressions and full checks.
  Permission grant controls and packaged release verification remain separate slices.

## 2026-10-11 — Session 16 (Codex): BUG-004 completed beforeunload cancellation

- **Branch:** `main`; nothing pushed. **Latest implementation HEAD:** `8999c37`
  `fix: BUG-004 wait for completed beforeunload cancellation`. Tree clean after that
  fix commit; this handoff and tracker hash record are the only edits for the ensuing
  docs commit, whose own hash is not embedded. Recheck Git at the next session.
- **Incoming state:** clean at `1cabaa9`; no owner edits. Read shared instructions,
  README, tracker, handoff, CLAUDE and architecture/source. Root AGENTS only. Effective
  repository-local identity remains `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`.
  Toolchain: Windows 11 Pro 10.0.26300; Node 24.19.0, npm 11.17.0,
  Git 2.55.0.windows.3, Python 3.14.7; Electron 44.7.0 / Chromium 152.0.7977.130 /
  embedded Node 24.21.0. Dependencies and lockfile unchanged; no clean install needed.
  Initial typecheck/lint/build PASS; approved native baseline shell PASS 26/26.
- **Attributable failing evidence:** a new focused native fixture immediately awaits
  Stay then closes with Leave, without a renderer round trip. Original `closeTab()`
  fails on cycle 0: prompt Stay → public `will-prevent-unload` → close promise resolves
  → second close starts → native completion `false`; no second prompt or destruction
  until the 60-second test timeout tears down. A defer-only `setImmediate` experiment
  fails identically on cycle 2. These failures precede the final fix; a green full rerun
  alone was not used as evidence. The old shell's Leave prompt counter was misleading
  and now counts/asserts both choices. Early harness missing cosmetic registration
  and an uncloneable function result were corrected; neither was a product defect.
- **Root cause / fix:** `will-prevent-unload` fires before the renderer completes the
  dialog response. An immediate second native close joins the pending cancellation.
  `src/main/tabs.ts` now shares one pending promise per tab and observes pinned
  Electron's internal `-before-unload-fired` response. Strict `proceed === false`
  queues completion outside the native callback stack; Leave waits for destruction.
  Destruction, completion and synchronous native-close failure remove transient
  listeners/map entries and any queued immediate. Normal prompt handler remains.
  No page injection, app bridge, hook, TLS, reload, forced close, close timeout or
  playback operation added. Shield/runtime/preferences/filter assets/icon unchanged.
- **Runtime maintenance limit:** upstream C++/JS at Electron tag `v44.7.0` reviewed
  (links in ARCHITECTURE/tracker). The public API has no cancellation-complete event.
  The internal marker is intentionally confined to `closeTab()`, with no guaranteed
  future compatibility. Every runtime upgrade must review its upstream ordering and
  rerun beforeunload, shell/media/restore and full tests before acceptance. There is
  no timeout fallback that discards a form if this integration changes.
- **Regression / integration:** `test/beforeunload/run.ts` covers 24 immediate cycles,
  half direct main and half actual trusted UI IPC; both prompt choices/destruction;
  no retained transient close listener; duplicate in-flight calls sharing one prompt;
  three consecutive Stay choices retaining form/document and advancing PCM audio;
  overlapping tab/window Stay and Leave; owner destruction during close and harmless
  already-closed IDs. `npm run test:beforeunload` is in the full chain. README and
  ARCHITECTURE document behavior, command, evidence and runtime maintenance.
  `tools/patches/BUG-004_close_ordering.py` applies exact source anchors atomically,
  validates before writes, preserves UTF-8/newlines and replays idempotently.
- **Exact verification — automated PASS:** `npm run typecheck`, `npm run lint`,
  `npm run build`; `npm run test:beforeunload` 5/5. Stress command:
  `for ($bug004Run = 1; $bug004Run -le 10; $bug004Run++) { npm run test:beforeunload; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }`
  PASS, exit 0, all ten fresh-profile launches (240 immediate Stay→Leave cycles plus
  the other four checks per launch). Final `npm test` PASS, exit 0:
  **118 unit, 87 spike / 0 INCONCLUSIVE, 26 shell, 5 beforeunload, 13 downloads,
  12 Strict, 5 preferences, 5 updates, 7 library, 9 restore, 8 page tools, 13 media,
  15 import, 15 Save As, 70 accessibility, 10 inspector, 14 HTTPS, 6 instance — 438 total**.
  Expected negative-control IPC/CSP/certificate refusals are not failures.
  `python tools/patches/BUG-004_close_ordering.py` replay: 0 applied / 6 present.
  `git diff --check` and staged check PASS; specific files staged, no generated artifacts.
- **Execution / safety:** sandboxed baseline Electron hit its install-directory ACL
  restriction; approved outside-sandbox native runs passed without changing ACLs.
  Git metadata writes used approved access. Only disposable fixture profiles under
  `%TEMP%\void-horizon-beforeunload-*` and existing suite prefixes; ignored
  `test-results\beforeunload-results.json` contains check names/count/runtime, never
  owner browsing data. Trace is bounded to 80 phase/prompt/completion labels, in memory.
  No owner/Brave profile, Downloads, clipboard, OS certificates/proxy/DNS/default-browser,
  icon, desktop shortcut or remote repository touched. User edits left untouched: none.
- **Bugs / limits:** BUG-004 **Verified/Closed**, fixed in `8999c37`; BUG-021 remains
  **Blocked/upstream** (denied fullscreen promises). **Next free ID BUG-031**; no new
  product defect allocated. Native prompt choices are stubbed; manual dialog appearance,
  packaging, physical suspend/resume and real-network media/DRM remain NOT RUN.
  No daily-driver recommendation; internal completion-event maintenance remains required.
- **Next concrete task:** owner-facing private-window controls using the existing
  ephemeral profiles. Acceptance: visible private identity and launch/shortcut, protection
  before first navigation, no normal history/restore/preferences/permissions/exceptions
  or inspector sharing, contents destroyed before private storage disposal, saved downloads
  explained, user-started media preserved until explicit close, deterministic native
  normal/private isolation regressions, full checks and updated docs/commit. Do not open
  the owner's real profile for fixtures. Keep scheduled updates/permission grants/packaging
  as separate coherent slices.

## 2026-10-11 — Session 15 (Codex): Phase 3h trusted HTTPS verification

- **Branch:** `main`; nothing pushed. **Latest implementation HEAD:** `3439ba6`
  `test: verify HTTPS Shield and certificate isolation`. Earlier focused commit:
  `d663cab` `fix: BUG-030 preserve numeric benchmark sample types`. Tree clean after
  the implementation commit; this handoff is included in the ensuing docs commit,
  whose own hash is not embedded. Recheck Git at the next session.
- **Incoming state:** clean at `7e994dc`; no owner edits. Shared instructions/docs,
  architecture, current source, lockfile, nested-instruction inventory (root only),
  branch/history and toolchain reviewed. Repository-local identity configured/verified:
  `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`; no global change. Windows 11 Pro
  10.0.26300, Node 24.19.0, npm 11.17.0, Git 2.55.0.windows.3, Python 3.14.7;
  Electron 44.7.0 / Chromium 152.0.7977.130 / embedded Node 24.21.0.
- **Delivered:** `test/fixtures/server.ts` can serve the existing multi-origin pages
  over HTTPS, with URLs derived as HTTPS/WSS and an IPv4-loopback TLS listener.
  The original HTTP suites retain their behavior. `test/fixtures/tls.ts` generates
  a fresh two-day RSA/SHA-256 CA/leaf with OpenSSL supplied by Git for Windows (or PATH).
  Test-only website sessions accept only the pinned leaf, correct issuer/signatures,
  exact four fixture hostnames and valid dates. Other certificates use Chromium's
  normal verification. No OS trust-store write, global certificate override, production
  TLS change or production import. Verification caching makes the disposable process/
  session lifetime the boundary; resetting the callback alone is not claimed to clear it.
- **Evidence:** `test/https/run.ts` has 14 real-Electron scenarios: ordinary-session
  refusal; cold/new/dormant/persisted/private/popup first-request protection; cross-origin
  frames/redirects/WSS; HTTPS no-referrer source context; service-worker install/fetch;
  page/frame isolation; scoped exceptions/cosmetics; wrong leaf/hostname refusal and
  existing visible generic load-error UX; HTTPS-preferred submission and explicit HTTP
  labeling. Server-observed traffic establishes blocking and allowed delivery. Actual
  bundled Balanced/Strict lists block ad/annoyance paths, hide prompts without consent
  clicks and preserve started PCM audio/document identity across mode/tab changes.
  Private cookies stay isolated and are gone after destruction/disposal. The unit
  test also refuses wrong issuer/root, malformed PEM, deceptive hostnames and invalid dates.
- **Integration:** `npm run test:https` after a build; included in `npm test`.
  README prerequisites/commands/evidence and ARCHITECTURE's active HTTPS gap updated.
  No dependency/lockfile, production source, runtime preference, filter asset, icon,
  IPC/schema or request-hook ownership change. No clean install repeated because
  dependencies are unchanged. The historical performance baseline remains unchanged.
- **Exact verification — automated PASS:** `npm run typecheck`, `npm run lint`,
  `npm run build`; targeted `npm run test:https` 14/14; final full `npm test` rerun,
  exit 0: **118 unit, 87 spike / 0 INCONCLUSIVE, 26 shell, 13 downloads, 12 Strict,
  5 preferences, 5 updates, 7 library, 9 restore, 8 page tools, 13 media, 15 import,
  15 Save As, 70 accessibility, 10 inspector, 14 HTTPS, 6 instance — 433 total**.
  Expected IPC/CSP/certificate refusal logs are negative controls. `git diff --check`
  and staged check PASS. `python tools/patches/phase3h_https.py` replays with 0 applied /
  12 present; `python tools/patches/BUG-030_perf_sample_types.py` with 0 applied / 1 present.
- **Baseline correction:** incoming typecheck PASS, full `npm test` PASS 418, but lint
  FAIL with two unsafe-value errors in raw benchmark rounding. BUG-030 now uses typed
  numeric field names. Fixed-source typecheck/lint/build PASS; reduced
  `npm run bench:runtime -- --rounds=2 --decision-passes=20 --init-samples=1` PASS:
  protected loads, preserved audio/document and four rounded raw fields per sample.
  This short run is verification, not a replacement performance baseline. Sandboxed
  native launch hit the runtime ACL restriction; approved outside-sandbox execution
  succeeded. Git metadata/config writes also used approved access; no ACLs changed.
- **Failures retained honestly:** first post-change full run passed 118 unit/87 spike
  then recurred at **BUG-004**, `beforeunload: close, Leave
  (prompts=1 destroyed=false tabs=1)`. It never reached HTTPS. Final rerun passed
  without production changes; BUG-004 remains Investigating. That prompt count only
  counts Stay, since Leave's stub does not increment it; it does not prove whether
  the second prompt ran. Early HTTPS development failures were harness errors: a
  nonexistent `cdn/basic.html` route and click readiness. The corrected scoped control
  uses `cdn/frame.html`; native popup click delivery is checked before any resend.
- **Bugs:** BUG-030 Verified/Closed in `d663cab`; BUG-004 Investigating with new exact
  recurrence evidence; BUG-021 Blocked/upstream. **Next free ID BUG-031.** No other
  product defect identified. User edits left untouched: none in the incoming tree.
- **Safety/artifacts:** only fresh `%TEMP%\void-horizon-https-*`,
  `void-horizon-tls-unit-*`, reduced benchmark and existing fixture profiles. Generated
  keys/profiles remain there for inspection; none are committed. Ignored artifact:
  `test-results\https-results.json` (bounded check names/count/runtime). No owner/Brave
  profile, Downloads, clipboard, Windows certificates/proxy/DNS/default-browser,
  desktop shortcut or real browsing data touched. No publishing. Production launch/
  restart is exercised by the isolated instance suite, not the owner's launcher.
- **Limits / NOT RUN:** WSS endpoint records upgrades and returns 403; no full socket
  conversation claim. Test-pinned certificates do not prove public-root chain building,
  revocation, HTTP/2/3 or packaged TLS. Certificate UX remains generic. HTTPS benchmarks,
  real-network media/DRM, physical suspend, manual certificate/dialog/DPI/screen-reader
  appearance, packaging and Brave comparison remain NOT RUN. Scheduled list updates,
  permission grants and private-window launch controls remain outstanding. No daily-driver
  recommendation.
- **Next concrete task:** investigate BUG-004 before another lifecycle feature.
  Add bounded, nonpersonal phase evidence for both native prompt choices, page
  beforeunload delivery, `will-prevent-unload`, command completion and destruction;
  reproduce rapid Stay → second Close/Leave through the real trusted UI and direct
  shell path on isolated Windows fixtures. Do not treat the existing count as a second
  prompt count, add arbitrary production close timeouts, force destruction or skip forms.
  Acceptance: attributable reproduction/root cause, a minimal fix with a failing-before/
  passing-after regression, Stay preserving document/form/audio, Leave stopping contents,
  window-close/last-tab races intact, typecheck/lint/full tests/docs/focused commit.
  Then add owner-facing private-window controls using the already tested ephemeral profiles.
- **Reproduce:** from `C:\Void Horizon`: `npm run typecheck`, `npm run lint`, `npm test`.
  Targeted: `npm run build`, `npm run test:https`. For custom Git installs, put
  `openssl.exe` on PATH; the helper first checks `%ProgramFiles%\Git\usr\bin`.

## 2026-10-11 — Session 15 checkpoint (Codex): baseline repair, HTTPS in progress

- Incoming branch `main`, clean at `7e994dc`; no owner edits. Shared instructions/docs,
  relevant code/lockfile and toolchain reviewed. Local identity configured/verified;
  sandbox denied the first config write, approved retry succeeded. No global change.
- Baseline typecheck PASS, lint FAIL at benchmark raw rounding, full `npm test` PASS
  418 checks. BUG-030 fixes the two lint errors with typed numeric field names;
  Python patch replay is idempotent. Typecheck/lint/build PASS after correction.
- Reduced `npm run bench:runtime -- --rounds=2 --decision-passes=20 --init-samples=1`
  PASS: protected loads, started audio/document continuity and raw sample output.
  The sandboxed Electron launch failed ACL access; the approved unsandboxed retry passed.
- This checkpoint ships with the focused BUG-030 implementation commit. HTTPS fixtures,
  generator, tests and npm integration are in progress and intentionally unstaged;
  the end-of-session entry will supersede this checkpoint with final evidence/commit.
- BUG-004 Investigating (baseline did not recur), BUG-021 Blocked/upstream;
  BUG-030 Verified/Closed. Next free ID BUG-031. No owner profiles or Windows settings touched.

## 2026-10-10 — Session 14 (Claude Code): Phase 3g measured performance baseline

- **Branch:** `main`; nothing pushed. **Implementation HEAD:** `f12dcb1`
  `feat: add measured performance benchmark`. This handoff is in the ensuing docs commit;
  its own hash is not embedded. Incoming tree was clean at `a3a2e97`; no owner edits.
- **Inspection:** read AGENTS/CLAUDE/README/Bug Tracker/HANDOFF/ARCHITECTURE and the relevant
  source. Local identity verified (`jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`); no global
  change. Node 24.19.0, npm 11.17.0, Git 2.55.0.windows.3, Python 3.14.7; Electron 44.7.0 /
  Chromium 152.0.7977.130. Baseline before edits: typecheck/lint PASS, full `npm test`
  exit 0 with exactly the documented 414 checks. No doc/code discrepancy found.
- **Delivered:** `npm run bench` (= build + `bench:runtime` + `bench:startup`), not part of
  `npm test`. `test/perf/startup.ts` launches production `main.js` with isolated `%TEMP%`
  `--user-data-dir` profiles (fresh vs. reused, alternated; one discarded warm-up). It times
  spawn → first request / load signal at the server and reads process-tree memory via CIM
  (`scripts/process-tree-memory.ps1`). `test/perf/run.ts` (Electron) uses the production
  `initializeShield` with bundled lists and a real `BrowserShell` with normal-profile stores.
  It measures init, `decide()` per request, page loads for Balanced/Strict × inspector
  closed/capturing/paused, trusted-UI activation round trips and memory by process type.
  `test/perf/checks.ts` makes every timed load a server-judged protection check;
  `test/fixtures/perf-page.ts` uses paths probed against the **real bundled lists**. A started
  PCM tab must survive the run. `test/perf/stats.ts`: nearest-rank stats plus a non-personal
  environment record; `test/unit/perf-stats.test.ts` adds 4 unit tests, including a
  no-hostname/username/home/temp check.
- **Integration:** `FixtureServer` now records `ObservedRequest.time` (`performance.now()`)
  and serves `site/perf.html` and `cdn/perf-frame.html`; existing suites are unaffected. Patch:
  `python tools/patches/phase3g_performance.py` reports 0 applied / 5 already present on
  replay. **No production `src/` change**; no dependency, lockfile, list, hook, IPC or schema
  change. Inspector-open loads use `TabManager.navigate`, because the `navigate` command closes
  the Shield panel.
- **Verification — automated PASS:** typecheck, lint, build; final full `npm test` exit 0:
  **117 unit, 87 spike / 0 INCONCLUSIVE, 26 shell, 13 downloads, 12 Strict, 5 preferences,
  5 updates, 7 library, 9 restore, 8 page tools, 13 media, 15 import, 15 Save As,
  70 accessibility, 10 inspector, 6 instance — 418 total**. Expected IPC-rejection log lines
  are identical to the baseline (14). `npm run bench` PASS at `f12dcb1` (results record
  `uncommittedChanges: true`; only README/ARCHITECTURE were modified).
  Baseline: startup p50 828 ms to first request / 922 ms loaded; one-tab production tree
  864 MiB working set / 556 MiB private; loads 53–55 ms p50 in all five configurations;
  activation 5.5 ms; decisions 3.7 µs p50. Full tables are in `docs/PERFORMANCE.md`.
- **Findings, not bugs:** production main process holds both engines plus list texts; GPU
  process 250–530 MiB private at 200% scale; runtime-harness Browser memory is inflated
  by the fixture/harness (documented). One single 2,077 ms load in one dev run never recurred
  in about 240 later loads, so no bug was allocated and raw samples are now kept.
  BUG-004 Investigating (did not recur), BUG-021 Blocked/upstream. **Next free ID BUG-030.**
- **Safety/artifacts:** only fresh `%TEMP%\void-horizon-perf-*` / `-perf-startup-*` profiles
  and loopback fixtures, left for inspection; no owner/Brave profile, Downloads, clipboard
  or OS setting touched. Ignored results: `test-results\perf-results.json`,
  `perf-startup-results.json`. Windows open, and the test tone plays during runs.
- **NOT RUN / limits:** cold boot, HTTPS/real-network/heavy sites, paint/input latency,
  long-session growth, suspend, power state, packaged builds, Brave comparison. Timings come
  from a non-isolated desktop. No daily-driver recommendation.
- **Next coherent slice (recommended): trusted HTTPS fixtures.** This gate keeps recurring in
  every NOT RUN list. Add a test-only local CA/certificate scoped to the test session (never
  a global certificate bypass or production TLS change). Then repeat first-request blocking,
  frames, redirects, WebSockets (wss), service workers, HTTPS-preferred address parsing and
  certificate-error UX against HTTPS origins with server-observed requests. Alternatives
  that remain open: scheduled list updates, permission prompts, private-window launch
  controls, a main-process memory review (engine/list-text residency) using `npm run bench`
  to measure before/after.
- **Reproduce:** from `C:\Void Horizon`, run `npm run typecheck`, `npm run lint` and `npm test`,
  then `npm run bench`. Compare against `docs/PERFORMANCE.md` on the same machine only, and
  repeat runs before drawing conclusions.

## 2026-10-10 — Session 13 (Codex): Phase 3f bounded request inspector

- **Branch:** `main`; nothing pushed. **Implementation HEAD:** `b493678`
  `feat: add bounded Horizon Shield request inspector`. Tree clean after that commit.
  This handoff is included in the ensuing docs commit; its own hash is not embedded.
  Recheck Git next session. Incoming tree was clean at `8816ab5`; no owner edits.
- **Inspection:** reviewed shared instructions/docs, architecture, relevant source,
  lockfile, recent commits and nested-instruction inventory (root AGENTS only).
  Repository-local identity configured/verified from `.git/config` as `jass3n1337` /
  `53981802+trilogydg503@users.noreply.github.com`; no global identity change. Node 24.19.0, npm 11.17.0,
  Python 3.14.7, Git 2.55.0.windows.3; Windows 11 environment reports NT 10.0.26300.0.
  CIM edition query was denied; normal OS-version API worked. Electron 44.7.0 /
  Chromium 152.0.7977.130 / embedded Node 24.21.0 unchanged.
- **Delivered:** Horizon Shield → Open request inspector starts opt-in capture of
  subsequent decisions in this window's owned tabs, including background tabs.
  Newest 200 retained, with exact older-record eviction count; Pause/Resume and Clear.
  Opening/capture/settings never reload, play, pause or seek. Explicit Reload remains
  the owner's way to inspect initial-load requests. Capture is independent of actual
  once-per-request page/window blocked counters. Allowed means permitted by Shield,
  not delivered; exceptions/error actions are labeled as observed policy decisions.
- **Privacy/lifecycle:** main stores only scheme + registrable site, tab ID, time,
  enumerated action/type and safe bounded hostname rules. Full paths/queries/fragments,
  userinfo, extra subdomains and ports are omitted before buffering/IPC; IPs/local names
  get generic labels. Missing rules are unavailable; other representations withheld.
  Optimized engine rules are not original list lines; matching-list attribution is
  explicitly unavailable. No body/headers/referrer/page title/redirect target, disk,
  clipboard, export, service or saved setting. Private windows have separate labeled
  buffers. Close/panel/tab change, a popup hiding Shield and window destruction purge
  capture; closed tabs are pruned. Reopen is empty and unpaused.
- **Integration:** `src/main/shield/inspector.ts`, `src/shared/inspector.ts`, new local
  `src/ui/inspector.ts`/`.css`, shell/types/UI/protocol integration. Uses the shell's
  existing `PolicyPipeline.addObserver` subscription and 200 ms publication batching:
  no new observer, webRequest listener, timer or engine option. Sole hook ownership
  remains enforced. Trusted protocol allows seven exact assets with unchanged CSP;
  three exact IPC controls use existing sender/main-frame guards, no owner ID or path.
  Website privileges, dependencies/lockfile/filter assets/icon/storage schemas unchanged.
- **Verification — automated PASS:** `npm run typecheck`, `npm run lint`, `npm run build`,
  final full `npm test`, exit 0: **113 unit, 87 spike / 0 INCONCLUSIVE, 26 shell,
  13 downloads, 12 Strict, 5 preferences, 5 updates, 7 library, 9 restore,
  8 page tools, 13 media, 15 import, 15 Save As, 70 accessibility, 10 inspector,
  6 instance — 414 total**. Final full run rebuilt after every source/test change.
  Standalone `npm run test:inspector` PASS 10. Extra native 100% run:
  `& ".\node_modules\.bin\electron.cmd" "out/test/inspector/run.js" --force-device-scale-factor=1`
  PASS 10, verifies actual devicePixelRatio; full inspector run uses actual 200% scale.
  Both exercise native Space/Enter/Tab/Shift+Tab/Escape and 640×400 content geometry.
  `git diff --check` / staged checks PASS. No clean install repeated: dependencies unchanged.
- **Evidence:** real allowed/blocked fixture traffic, throwing observer cannot disable
  protection, 215 server-received requests with exactly 15 evictions, pause/clear with
  counters/protection intact, window/private separation, private destruction before
  session disposal, site exception restoration, popup purge and repeated window teardown
  without observer accumulation. Explicit second-window reload captures document/frame/
  image/script/WebSocket decisions and blocked redirect targets. Started first-window
  PCM audio/document marker remains unchanged through the controls and request bursts.
- **Development/baseline:** initial typecheck/lint/build and original unit/spike/shell
  checks passed before implementation. Initial existing 398-check command completed
  exit 0, but source HTML was edited late while its original compiled tests were still
  running; use the final rebuilt 414-check run as authoritative milestone evidence.
  First implementation typecheck caught an impossible narrowed-union comparison; fixed
  before native checks. No product defect found; no bug ID allocated. BUG-004 remains
  Investigating and did not recur; BUG-021 remains Blocked/upstream. **Next ID BUG-030.**
- **Safety/artifacts:** only fresh `%TEMP%\void-horizon-inspector-*` profiles and
  loopback fixtures; no owner/Brave profiles, Downloads, clipboard or OS settings touched.
  Scale flag/occlusion changes are test-process-only. Ignored artifacts:
  `test-results\inspector-results.json`, `inspector-<scale>-entries.png`,
  `inspector-<scale>-minimum.png`. Minimum captures at 100%/200% were visually inspected;
  captures are UI-only and black outside a panel is transparent native-view area.
  They are not composed-page or server-delivery proof. Initial older unsuffixed
  `inspector-minimum.png` remains an ignored development artifact.
- **Patch replay:** `python tools/patches/phase3f_inspector.py` reports
  `0 hunk(s) applied, 23 already present`; replay validates integration anchors before
  atomic writes and preserves UTF-8/newlines. New modules/tests are committed directly.
  README/ARCHITECTURE now describe actual capture, controls, commands and limitations;
  historical five-asset protocol wording is annotated (current count seven).
- **Limits/NOT RUN:** no inspector export or per-request list attribution; requests
  without owned webContents IDs, cosmetics and response-level details are not captured.
  Private-window launch controls, scheduled updates, permission grants, third-party
  cookie controls, trusted HTTPS fixtures, screen readers/real OS DPI/contrast changes,
  physical suspend, external media/DRM, packaging and Brave comparison remain outstanding.
  No daily-driver recommendation. User edits left untouched: none in the incoming tree.
- **Next coherent slice — measured performance:** create a repeatable isolated local
  benchmark for startup-to-usable UI, aggregate browser-process memory, tab activation/
  navigation responsiveness and request-decision overhead for Balanced/Strict and
  inspector closed/capturing/paused. Record hardware, OS/runtime/build, fixture/list
  versions, cold versus warm methodology, multiple samples and distributions. Keep
  blocking server assertions and started audio checks alongside measurements; no fake
  savings or single-run Brave claim. Any Brave comparison needs named version/settings
  and an explicitly separate test profile. Acceptance: reproducible PowerShell command,
  bounded nonpersonal result artifact, baseline distributions and explained limits,
  meaningful regressions/full tests, docs/local commit/handoff. HTTPS/permission/private
  launch/packaging gates remain separate; do not imply performance clears them.
- **Reproduce:** from `C:\Void Horizon`, `npm run typecheck`, `npm run lint`, `npm test`.
  Targeted: `npm run build`, `npm run test:inspector`. Owner manual follow-up:
  `npm start`, open Shield → inspector, explicitly Reload a test page, Pause/Clear/Close
  while audio plays; review native scrolling and keyboard focus. Core capture needs no
  API key/account/network service beyond the page's own requests.

## 2026-10-10 — Session 12 (Codex): Phase 3e accessibility and display scaling

- **Branch:** `main`; nothing pushed. **Implementation HEAD:** `03d892c`
  `feat: improve keyboard accessibility and display scaling`. The tree was clean
  after that implementation commit. This handoff and fixing-hash records are included
  in the ensuing docs commit; its own hash is not embedded. Recheck Git next session.
- **Incoming tree:** clean at `b5bbbfa`; no owner edits to preserve. Read shared docs,
  current source, architecture, package/lockfile and nested-instruction inventory.
  Local identity configured/verified as `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`,
  from `.git/config`; no global identity changes. Toolchain remains Windows 11 Pro
  10.0.26300, Node 24.19.0, npm 11.17.0, Python 3.14.7, Git 2.55.0.windows.3;
  Electron 44.7.0 / Chromium 152.0.7977.130 (embedded Node 24.21.0).
- **Delivered:** five panels share keyboard focus handling: complete enabled/visible
  Tab/Shift+Tab order and wrapping, visible rings, focus scrolling, Escape/close returning
  to their toolbar button, recovery after import/history/row changes. Shield now has a
  named close button. F6/Ctrl+L/Alt+D close a panel and select the address. Find close now
  returns to Find / Zoom instead of the website. Dialogs stay nonmodal; toolbar pointer
  controls remain usable, and no `aria-modal` claim is made. Tab changes/fullscreen keep
  their own focus. Browser tab buttons carry roles/selected state/roving tabindex;
  Left/Right/Home/End move focus, Enter/Space explicitly activate; close names include titles.
- **Layout/styles:** already-open Shield reclamps on resize. Panels wrap long text and
  scroll to focused controls. Local styles honor reduced motion and forced-color system
  palettes. Selected tab buttons alone use `forced-color-adjust: none` with explicit
  **system** Highlight/HighlightText, avoiding Chromium's conflicting button text backing.
  Other UI retains automatic forced-color adjustment. Website zoom and styling are unchanged.
- **Key files:** new `src/ui/accessibility.ts` / `.css`, integration in `browser.ts` and
  `index.html`, main shortcut changes in `browser-shell.ts`, two exact local allowlist
  assets in `ui-protocol.ts` (now five). New `test/accessibility/run.ts`,
  `scripts/test-accessibility.mjs`; `test:accessibility` is in `npm test`.
  No new IPC payload, website bridge/preload, request hook, background timer or storage
  schema. Dependencies/lockfile/runtime/filter assets/icon unchanged. ARCHITECTURE's
  former three-asset count is corrected; historical notes remain.
- **Bugs:** BUG-026 focus leakage/return, BUG-027 tab semantics/keys and BUG-028 existing-open
  resize reproduced failing on unmodified `b5bbbfa`, then fixed/Verified/Closed. Visual QA
  of new contrast styles found BUG-029 unreadable selected-tab text despite different
  computed foreground/background. Explicit background alone was insufficient; scoped
  adjustment fixed the actual rendered label. Pixel coverage supplements computed styles;
  100% and 200% captures were inspected. All four fixes are in `03d892c`.
  BUG-004 remains Investigating (did not recur); BUG-021 remains Blocked/upstream.
  **Next free ID: BUG-030.**
- **Verification — automated PASS:** `npm run typecheck`, `npm run lint`, `npm run build`;
  final full `npm test`, exit 0: **107 unit, 87 spike / 0 INCONCLUSIVE, 26 shell,
  13 downloads, 12 Strict, 5 preferences, 5 updates, 7 library, 9 restore,
  8 page tools, 13 media, 15 import, 15 Save As, 70 accessibility and 6 instance**
  (**398 total**). Accessibility runs 14 checks at each device scale 1/1.25/1.5/1.75/2,
  verifies devicePixelRatio and unchanged 100% UI/page zoom, tests both 640×400 content
  and outer-window geometry, native keyboard order/operation, focus return/recovery,
  actual accessibility-tree dialog/tab names, emulated forced colors/reduced motion,
  selected-tab painted pixels, playing PCM audio/document identity and server-observed
  Shield blocking. Actual native import answers are stubbed. Final standalone
  `node_modules/.bin/electron out/test/accessibility/run.js --test-scale=1` PASS 14 before
  the final full run. `git diff --check` and staged checks PASS.
- **Baseline/development evidence:** initial typecheck/lint/build PASS; sandboxed unit
  process spawning returned EPERM, not a product failure. The approved baseline full
  `npm test` PASS (328 checks). Initial new tests reproduced five panel failures,
  incorrect tab role and existing-open resize failure. An early geometry assertion
  incorrectly required Shield's top to be 132px (existing inset is 126px); corrected
  before classifying resize failure. Expanded native button/checkbox checks initially
  omitted Windows character events for Enter/Space; the harness now sends full key/char
  messages. Focus ancestry capture was corrected when removed rows no longer belonged
  to the panel after render. One full post-implementation run passed before visual QA
  exposed the remaining contrast backing; the final full run includes that fix/pixel test.
- **Patch replay:** `python tools/patches/phase3e_accessibility.py` reports
  `0 hunk(s) applied, 25 already present`; `python tools/patches/phase3e_focus_recovery.py`
  reports `0 hunk(s) applied, 2 already present`. Existing-source anchors validate before
  writes, preserve UTF-8/newlines and swap atomically. New modules/tests are checked in directly.
  No clean install repeated because dependencies are unchanged.
- **Safety/evidence:** `%TEMP%\void-horizon-accessibility-*` contains only test-generated
  profiles/bookmarks/files; fixtures remain for inspection. The five scale overrides are
  test-only subprocess switches; media preference emulation/debugger attachment is only
  on the isolated trusted renderer and is cleared/detached. Windows display/contrast,
  owner/Brave profiles, Downloads, clipboard, certificates, proxy/DNS/default browser and
  desktop shortcut were untouched. Results/captures stay ignored in `test-results`:
  `accessibility-<scale>.json`, `.png`, and `accessibility-<scale>-<panel>-contrast.png`.
  Captures show the UI view only; black outside a panel is transparency, not a composed
  website screenshot. Production-instance tests launch/close isolated profiles normally.
- **NOT RUN:** screen readers across native views, actual Windows contrast themes,
  OS DPI changes/mixed-monitor transitions, native dialogs, physical suspend, external
  media/DRM, true cross-volume/non-NTFS Save As, trusted HTTPS fixtures, packaging and
  Brave comparison. No daily-driver recommendation.
- **Next coherent slice — bounded Horizon Shield request inspector:** add a bounded,
  window-owned in-memory inspector through the existing pipeline observer; no new
  `webRequest` registration. Show observed decision/type and rule/list only where the
  engine supplies them; explicitly label unavailable source attribution. Redact credentials,
  queries/fragments/tokens before UI/export; private detail must never persist or enter
  normal exports. Clear/pause/close must dispose correctly, preserve actual counter
  definitions and never reload playing pages. Acceptance: real server-observed blocked
  and allowed requests, observer failure cannot disable Shield, caps/ownership/private
  isolation/redaction/focus/geometry and audio continuity, full tests/docs/local commit.
  Keep any export behind a preview; no remote diagnostics. Then measured performance.
  Scheduled updates, grant-permission UI, private-window controls and trusted HTTPS remain
  separate unfinished daily-driver gates.
- **Reproduce:** `npm run typecheck`, `npm run lint`, `npm test` from `C:\Void Horizon`.
  Targeted: `npm run build`, then `npm run test:accessibility` (native fixture windows,
  five test device scales; no Windows setting changes). Owner manual follow-up:
  `npm start`, open each panel with keyboard, Tab/Shift+Tab/Escape/F6, then review with
  a screen reader and Windows contrast/DPI settings of the owner's choosing.

## 2026-10-10 — Session 11 (Claude Code): Phase 3d download Save As

- **Branch:** `main`; nothing pushed. **Implementation HEAD:** `ecdc275`
  `feat: ask where to save downloads with owner-bound Save As`. This handoff and the
  tracker note are in the ensuing docs commit (its own hash is not embedded). The tree
  was clean before that commit and is clean after it. The next agent must recheck Git.
- **Incoming tree:** clean at `09b0241`; no owner edits. Local identity verified as
  `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`; no global changes. Baseline typecheck/
  lint/full `npm test` PASS (104 unit plus all 12 browser suites, matching Session 10).
  No dependency, lockfile, runtime or icon changes.
- **Delivered:** Downloads panel option **Ask where to save each file**, off by default.
  When it is on, `will-download` still synchronously reserves a path: an exclusive staging
  file `Unconfirmed <id>.vhpart` in the default folder. Shield, redirects and Chromium's
  quarantine are unchanged. The transfer starts there, and an owner-bound async
  `dialog.showSaveDialog(window)` opens, at most one per window, in order. Choice and
  transfer finish in either order; the file is placed when both are done. Cancel, a
  failed transfer, or the window closing keeps nothing, and late answers are ignored.
  Rows show "destination not chosen"; reveal is refused until the file is placed.
- **Why staging:** verified upstream that `setSavePath` only works synchronously in
  `will-download`. Electron's own fallback dialog cannot be validated or stubbed, and it
  bypasses `download-path.ts`. Electron's Windows save dialog always sets
  `FOS_OVERWRITEPROMPT`, which is the explicit overwrite consent this design relies on.
- **Safety:** the answer is revalidated in main (`chosenDestination`). Only drive-letter
  paths in existing real folders are accepted; UNC/`\\?\`/`\\.\` are refused, and
  names go through `safeDownloadName` (streams/reserved names rewritten and reported).
  Folders, links and other entries' reserved files are refused. Refusals or a thrown
  dialog fall back to the default folder with the reason in the row. `placeDownload`
  replaces only a file that was regular at answer time and still is. Otherwise it uses an
  exclusive hard link (same volume, Zone.Identifier travels) or an exclusive copy, numbering
  on `EEXIST`. Copies re-check and copy the zone stream and report `zoneKept`. Staging
  deletion checks the 64-bit file ID. IPC gains only `download-ask {enabled: boolean}`
  (exact keys); no path crosses IPC. No `webRequest` hooks were touched.
- **Persistence:** preferences **schema 2** adds `askDownloadDestination`. A schema-1 file
  loads with Ask off and is not rewritten on load. The first save writes schema 2 and the
  existing backup step keeps schema 1 as `preferences.backup.json`. Older builds see
  schema 2 as newer and leave it untouched. `main.ts` applies the choice before the first
  window. Private managers (`DownloadManager.install(session, 'private')`) are runtime-only,
  pass `dontAddToRecent` and never save. The last chosen folder is kept in memory per
  profile session.
- **Key files:** `src/main/downloads.ts`, `download-path.ts`, `preferences.ts`,
  `browser-shell.ts`, `profiles.ts`, `main.ts`, `src/shared/browser.ts`, `src/ui/*`,
  new `test/save-as/run.ts`, unit tests, `package.json` (`test:save-as` in the chain).
  Patch script: `python tools/patches/phase3d_save_as.py`, 48 anchored hunks against
  `09b0241`. Applied once; the rerun reports `0 applied, 48 already present`. The new suite
  file is checked in directly.
- **Verification (Windows 11 Pro 10.0.26300, Node 24.19.0, npm 11.17.0, Python 3.14.7,
  Electron 44.7.0 / Chromium 152.0.7977.130):** `npm run typecheck`, `npm run lint`
  PASS. Final full `npm test` PASS, exit 0: **107 unit, 87 spike / 0 INCONCLUSIVE,
  26 shell, 13 downloads, 12 Strict, 5 preferences, 5 updates, 7 library, 9 restore,
  8 page tools, 13 media, 15 import, 15 Save As, 6 instance**. Standalone
  `npm run test:save-as` passed 5 consecutive runs after the final test fix.
  `git diff --check` PASS. UI-only `test-results\save-as-panel.png` was inspected.
- **Development history:** early Save As runs failed intermittently. First, renderer
  queries for rows that were not rendered yet; publishes are batched at 200 ms. Second,
  a text substitution of mine produced `!el?.hidden === false`, which waits for the
  wrong state. Failure diagnostics, now kept in the suite, showed main and renderer
  state both correct. Both were test defects, fixed before commit; no product code
  changed for them.
- **Bugs:** no new product defects. BUG-004 Investigating (did not recur); BUG-021
  Blocked/upstream. **Next free ID: BUG-026.**
- **NOT RUN:** real Save As dialog appearance and its overwrite prompt; true cross-volume
  and non-NTFS (FAT/exFAT) destinations, since the copy path is forced on one NTFS volume;
  mapped network drives; DPI/high contrast/screen readers; packaged builds; trusted HTTPS
  fixtures; Brave comparison. No daily-driver recommendation.
- **Safety notes:** tests use `%TEMP%\void-horizon-save-as-*` (with a `chosen` folder) and
  `%TEMP%\void-horizon-place-*`; fixture files are left for inspection. No owner profile,
  Downloads folder, clipboard, Explorer, proxy/DNS/default-browser, ACL or certificate
  changes. The desktop launcher smoke was not repeated against owner data.
- **Next coherent slice:** Phase 3 accessibility/DPI pass. Keyboard order and focus return
  for every panel (including the new checkbox), visible focus rings, `prefers-reduced-motion`,
  forced-colors/high-contrast styles and 125–200% scale geometry at the 640×400 minimum.
  Add automated geometry/focus checks per panel. Record screen-reader/DPI manual checks
  separately as NOT RUN until done by the owner. After that: bounded request
  diagnostics (inspector) and measured performance. Phase 2 scheduled list updates,
  grant-permission UI, private-window controls and HTTPS fixtures remain outstanding
  before daily-driver gates. An optional small follow-up is a "Change default folder"
  control reusing `chosenDestination`.
- **Reproduce:** from `C:\Void Horizon`: `npm ci`, `npm run typecheck`, `npm run lint`,
  `npm test`. Targeted: `npm run build`, then `npm run test:save-as` (opens native fixture
  windows; dialog answers are stubbed). Manual: `npm start`, then Downloads (Ctrl+J) → tick
  **Ask where to save each file** → download any file → choose or cancel in Save As.

## 2026-10-10 — Session 10 (Codex): Phase 3c explicit bookmark HTML import

- **Branch:** `main`; nothing pushed. **Implementation HEAD:** `917a1d9`
  `feat: add explicit bookmark HTML import`. The implementation tree was clean
  before this handoff, fixing-hash updates and license whitespace normalization.
  They are included in the ensuing docs commit; its own hash is not embedded here.
  The final docs commit leaves the tree clean; the next agent must recheck Git.
- **Incoming tree:** clean at `0741643`; no owner edits to preserve. Startup read
  shared docs, architecture, source/lockfile and local identity. Baseline
  typecheck/lint/full `npm test` PASS (95 unit plus all Phase 3b suites). Local Git
  identity remains `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`; no global changes.
- **Delivered:** Bookmarks → **Import bookmark HTML…** selects one local `.html`/
  `.htm` Netscape export in an asynchronous owner-bound native picker. Preparation
  shows actual counts and up to 100 inert text rows before **Import and save**.
  Existing canonical URLs keep their titles; first occurrence wins within a file.
  Folders flatten and dates become import time. No source-profile/password import,
  resource fetch or automatic opening/reload. Private windows reject all import
  operations without launching a picker or touching normal files.
- **Boundaries/key files:** `bookmark-html.ts` tokenizes/decodes only in the worker
  path (`bookmark-import-worker.ts`), without a browser DOM or evaluation. Reads are
  regular-file only, strict UTF-8/BOM, bounded at 2 MiB plus one overflow byte;
  directories/symlinks/UNC/other extensions are refused. Export limits: 10,000 anchor
  entries, 5000 valid unique bookmarks. HTTP(S) without credentials is accepted;
  malformed/control-bearing/unsupported and `.onion`/`.i2p` URLs are skipped, never
  searched. Worker operation timeout is 10s, old-generation limit 64 MiB; completion/
  error/cancel/dispose clears timer/listeners and requests termination.
- **Transaction/lifecycle:** `BookmarkImporter` holds candidates only in window-local
  memory; exact IPC accepts Choose/Cancel or a UUID token, never paths/candidates.
  Cancel, panel/tab changes and owner destruction discard staging; revision checks
  ignore late picker/worker results. Counts recompute against current store state.
  `BookmarkStore.importEntries` revalidates, builds tentative entries/IDs, checks
  5000 total / 4 MiB serialized caps, then uses existing backup/fsync/atomic rename.
  Memory/IDs publish only on successful save; failure preserves previous disk/live
  state and reports failure. No schema migration or tab/session/Shield/audio changes.
- **Dependencies:** upstream API/license/npm metadata verified before installing
  **htmlparser2 12.0.0 (MIT)**. Its six-package closure is pinned in the updated
  lockfile. `docs/BOOKMARK_IMPORT_NOTICES.md` carries exact license wording with
  trailing whitespace normalized; `python tools/import_notices.py` refreshes it
  after a reviewed update and no-ops when current. Runtime/other dependencies/icon
  unchanged. Clean `npm ci` and `npm run setup:electron` PASS (audit reports zero
  vulnerabilities, not a security certification).
- **Bugs:** BUG-023 writable bookmark import disabled by read-only history; BUG-024
  bookmark saving notice incorrectly combined with history state; BUG-025 older IPC
  responses could overwrite newer authoritative UI events and leave Import disabled.
  All reproduced failing and Verified/Closed in `917a1d9`. Import `canChoose` is
  independent; notices use `bookmarksSaved` / `historySaved`. BrowserState snapshots
  now carry a monotonic per-window revision; renderer rejects older revisions and
  permits equal-revision local redraws. This counter is not persisted. A delayed
  choose acknowledgement after native cancellation deterministically guards BUG-025.
  BUG-004 remains Investigating (did not recur), BUG-021 remains Blocked/upstream.
  **Next free ID: BUG-026.**
- **Verification:** Windows 11 Pro 10.0.26300, Node 24.19.0, npm 11.17.0, Python 3.14.7;
  Electron 44.7.0 / Chromium 152.0.7977.130 (embedded Node 24.21.0).
  Final `npm run typecheck`, `npm run lint`, build and full `npm test` PASS, exit 0:
  **104 unit, 87 spike / 0 INCONCLUSIVE, 26 shell, 13 downloads, 12 Strict, 5 preferences,
  5 updates, 7 library, 9 restore, 8 page tools, 13 media, 15 import and 6 production
  instance/restart**. Standalone `npm run test:import` PASS 15 after all fixes.
  Nine new unit tests cover parser/encoding/byte/link/count/hostile URL/title limits,
  selected-file checks, atomic merge/failure/backup/recovery/newer-schema/ID behavior
  and exact IPC. Real native-window tests use actual worker/trusted IPC/UI and local
  server observations: no embedded fetch/injection, preview/save/cancel/stale/foreign
  attempts, 100-row cap, independent history state/messages, protected opening,
  playing audio/document identity, failed saves, private refusal, late picker results,
  teardown and 640×400 geometry/focus/scroll. Native picker responses are stubbed.
- **Evidence/history:** inspected UI-only `test-results\import-preview.png` shows
  plain hostile title text and accurate counts/confirmation. It excludes website views.
  An early full run timed out on the first preview. The initial harness-timing
  explanation was incomplete: bounded renderer diagnostics later proved main idle
  versus persistently disabled choosing UI (BUG-025). Ordered snapshots and an actual
  delayed-response regression fix that race; final full suites pass. The first staged
  check flagged two blank lines with upstream license trailing spaces; the ensuing
  docs commit normalizes whitespace without changing license words. Final diff checks
  and notice generator reruns pass. No product code changed after the final full run.
- **Patch replay:** `python tools/patches/phase3c_import.py` no-ops twice on the final
  reviewed tree; nine complete-file source/docs anchors captured against `0741643`.
  New modules/tests and lockfile are checked in directly. All BUG-023/024/025 scripts
  no-op after their fixes. Partial/foreign integration files abort before any product
  source/doc write. Capture only after reviewing current diffs; intermediate scripts
  were consolidated. Notice formatting has its own small atomic anchor patch.
- **Limits/safety:** manual native picker appearance, actual exports from each named
  browser, screen readers/DPI/high contrast, physical suspend, other codecs/DRM,
  trusted HTTPS fixtures, packaging/packaged metadata and a Brave comparison remain
  NOT RUN. No daily-driver recommendation. Tests use `%TEMP%\void-horizon-import-*`
  and existing isolated suites; fixture leftovers remain for inspection. No owner/
  Brave profile reads, real bookmarks imported, Downloads/clipboard/default-browser/
  ACL/proxy/DNS/certificate/OS sleep changes or unsolicited publishing. Native test
  execution and Git metadata access used approved sandbox escalation. No owner edits
  existed or were discarded. Desktop launcher smoke was not repeated against owner
  data; isolated production-instance tests verify launch/restore/close.
- **Next coherent slice — Phase 3d download Save As polish:** implement explicit
  owner-bound native destination selection with safe filename/path handling and clear
  cancellation. Renderer/page input must not supply arbitrary filesystem paths;
  existing files need explicit overwrite choice. Preserve default collision safety,
  cancel/retry ownership, private record isolation and actual Windows origin metadata;
  never auto-open executables or reload playing pages. Use isolated NTFS/local fixture
  transfers, hostile names/destinations, picker cancel/failure and audio continuity,
  then typecheck/lint/full tests/docs/commit. Manual dialog/package checks stay separate.
  Follow with accessibility/DPI, bounded request diagnostics and measured performance.
  Phase 2 scheduled updates, grant-permission UI, private-window controls and HTTPS
  coverage remain outstanding before daily-driver gates.
- **Reproduce:** from `C:\Void Horizon`, `npm ci`, `npm run setup:electron`,
  `npm run typecheck`, `npm run lint`, `npm test`. Targeted: `npm run build` then
  `npm run test:import`. It opens/resizes isolated native fixture windows; picker
  responses are stubbed and source HTML is test-generated. Development: `npm start`,
  Bookmarks (Ctrl+Shift+O) → Import bookmark HTML… → Preview → Import and save.

## 2026-10-10 — Session 9 (Codex): Phase 3b fullscreen and media lifecycle

- **Branch:** `main`; nothing pushed. **Implementation HEAD:** `be10079`
  `feat: add owned fullscreen and media lifecycle controls`. The implementation
  tree was clean before this handoff and the fixing-hash updates. They are included
  in docs commit `e5c9813`. The subsequent final documentation commit also repairs
  the docs replay and leaves the tree clean; its own hash is not embedded here.
  The next agent must recheck Git.
- **Incoming tree:** clean at `c68b48b`; no owner edits to preserve. Startup read
  AGENTS/README/tracker/handoff/CLAUDE/architecture, source and lockfile; baseline
  typecheck/lint/full tests passed. Local identity verified as `jass3n1337` /
  `53981802+trilogydg503@users.noreply.github.com`. Dependencies, lockfile and supplied icon unchanged.
- **Delivered:** `src/main/fullscreen.ts` owns native F11 and top-frame page
  fullscreen, active/visible ownership gates and disposable event handlers. F11
  retains ordinary chrome; page fullscreen clips trusted UI to a 40px origin/Exit
  strip with the website below. Escape/Exit restore controls and native bounds;
  leaving page fullscreen preserves a pre-existing F11 mode. Address focus,
  panels, tab switches/navigation/close and renderer crash exit page fullscreen
  without reloads or playback changes. Window maximization is restored.
- **Security:** both permission request/check handlers deny UI, unknown contents,
  hidden/minimized/dormant tabs and embedded frames. Chromium still requires the
  page gesture; automatic fullscreen and device/pointer/keyboard locks remain
  denied. Embedded-origin attribution is not implemented, including same-origin
  frame fullscreen. Exact trusted commands accept no tab/origin/code payload.
  Exit immediately reclaims chrome, then performs one fixed unprivileged DOM exit
  in isolated world 1004. No Node/IPC bridge, gesture, downloaded code or media DOM
  modification. Native HTML-leave plus weak operation tokens prevent stale exits
  from clearing a newer operation. No webRequest hooks or production throttle flags
  changed. `disableHtmlFullscreenWindowResize` lets the controller own window size.
- **Bugs:** BUG-020 normal toolbar inset in page fullscreen and BUG-022 direct
  owner destruction crash reproduced failing, fixed and Verified/Closed in
  `be10079`. Destruction removes tab ownership before fullscreen callbacks can
  resize/publish. BUG-021 remains **Blocked**, an upstream Electron pending denied
  fullscreen promise (issue #37719); no takeover occurs but later page requests
  can stall. Keep denial and bounded tests; do not grant/override APIs as a workaround.
  BUG-004 remains Investigating and did not recur. **Next free ID: BUG-023.**
- **Environment:** Windows 11 Pro 10.0.26300; Node 24.19.0, npm 11.17.0, Python 3.14.7;
  Electron 44.7.0 / Chromium 152.0.7977.130.
- **Verification:** final `npm run typecheck`, `npm run lint` PASS. Final full
  `npm test` PASS, exit 0 (includes build): **95 unit, 87 spike / 0 INCONCLUSIVE,
  26 shell, 13 downloads, 12 Strict, 5 preferences, 5 updates, 7 library, 9 restore,
  8 page tools, 13 media and 6 production instance/restart**. Standalone
  `npm run test:media` also passed 13 checks before the final token cleanup/full run.
  Media tests use real click/key input and native window operations, locally
  recorded VP8/Opus WebM plus PCM, frame/time advancement, server-observed Shield
  blocking and document identity. Checks cover gesture denial, F11/maximized bounds,
  origin/strip/Exit, nested F11, hostile DOM/keyboard overrides, hidden/UI/frame
  refusal, tab switches, find/zoom/panels/Stop, native minimize/restore, explicit
  Pause→Play, navigation, protected popup close, private cleanup, Stay, direct owner
  destruction, deliberate renderer crash and ten create/close cycles. Beforeunload
  Stay is a stubbed native choice; its dialog appearance is not a manual pass.
  `git diff --check` PASS. `python tools/patches/phase3b_media.py` and
  `python tools/patches/phase3b_docs.py` no-op on the final tree. A final docs replay
  caught a duplicate architecture section after adding verification inside its old
  replacement text. `phase3b_replay_fix.py` preserves the reviewed section, removes
  the exact duplicate and updates the full replacement anchor. Both repair and docs
  scripts then ran twice with zero hunks on repeat; no product code changed.
  Source replay captures
  nine complete-file old/new anchors against `c68b48b`, prevalidates all changes,
  preserves newlines and writes atomically; new modules/tests are checked in directly.
- **Visual evidence/limits:** separate `test-results\media-fullscreen-strip.png`
  and `media-fullscreen-video.png` inspected; not a composed native screenshot.
  An earlier silent video-only fixture paused while hidden with separate audio
  still playing; combined audible VP8/Opus passes. Do not claim all silent video
  keeps decoding or force resume. Manual native fullscreen/dialog/DPI/high contrast/
  screen readers, other codecs/DRM, actual OS suspend/resume, trusted HTTPS fixtures,
  packaged Windows/metadata verification and a Brave performance comparison are
  NOT RUN. No daily-driver recommendation. The owner-profile desktop launcher smoke
  was not repeated; isolated production-instance checks verify launch/restart/close.
- **Safety:** fixtures/profiles use `%TEMP%\void-horizon-media-*` and existing
  isolated suites. Canvas and a synthetic oscillator generate the clip without
  microphone/camera/display permissions or external media. Test-only native
  occlusion mitigation is confined to the existing harness. One hung media fixture
  was stopped after checking its exact command line; no unrelated process was
  killed. No owner/Brave profile, Downloads, clipboard, ACLs, certificates, proxy,
  DNS or OS sleep changes. Fixture leftovers remain for inspection because Electron
  holds handles until exit. Electron/Git sandbox restrictions used approved native
  execution and metadata access, without weakening production security.
- **Next coherent slice — Phase 3c explicit bookmark import:** provide a user-chosen
  local bookmark HTML import with bounded parsing, preview/counts, duplicate policy
  and explicit confirmation before atomic persistence. Treat URLs/titles as hostile;
  reject unsupported/private-network schemes and never turn them into clear-web search
  requests. Test malformed/oversized files, duplicate and hostile entries, recovery,
  profile/private isolation, Shield on opening and unchanged playing documents.
  No password import, silent Brave profile reads or default-browser changes. Update
  README/architecture/tracker and commit a verified milestone. Later slices still
  need download polish, accessibility/DPI, bounded diagnostics and measured performance.
  Phase 2 scheduled updates, grant-permission UI, private-window controls and HTTPS
  coverage remain outstanding before daily-driver gates.
- **Reproduce:** from `C:\Void Horizon`, run `npm run typecheck`, `npm run lint`,
  then `npm test`; targeted path is `npm run build` then `npm run test:media`.
  Media suite opens/resizes/minimizes native fixture windows. A development launch
  (`npm start`) supports F11, Escape and Find / Zoom → Window fullscreen; website
  top-frame Fullscreen API controls enter the dedicated origin/Exit layout.

## 2026-10-10 — Session 8 (Codex): Phase 3a native find and per-tab zoom

- **Branch:** `main`; nothing pushed. **Implementation HEAD:** `4c32d82`
  `feat: add native find and isolated per-tab zoom`. This handoff, its replay script
  and fixing hashes are included in the ensuing docs commit, whose own hash is not
  embedded here. The implementation tree was clean before these doc updates; the
  docs commit leaves it clean. The next agent must recheck Git.
- **Incoming tree:** clean at `d450e0d`; no owner edits to preserve. Local identity
  verified as `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`; no global changes.
  Dependencies, lockfile and supplied `.ico` unchanged.
- **Delivered:** focused `page-tools.ts` manages native find state, latest request
  correlation, cancellation, navigation/crash reset and listener disposal. The
  trusted **Find / Zoom** panel has query/case controls, actual match ordinals/totals,
  next/previous and zoom readback. Exact bounded IPC binds operations to the active
  owned tab. Ctrl+F/F3/Shift+F3/Ctrl+G, Enter/Shift+Enter, Escape and Ctrl+plus/minus/0
  work. Closing clears selection without activating page content; queries are local
  in-memory only and retained per tab until real navigation. Fresh/dormant tabs stay
  unrequested with tools disabled.
- **Zoom:** Electron 44 isolated mode is set at view creation, including popup views.
  25–500% steps persist across navigation in the same tab for this run; same-origin,
  new, popup and private tabs are independent. No restart zoom persistence. Browser
  chrome stays at 100%; native Ctrl+wheel events also route to the stepper, but the
  physical wheel path is NOT RUN. No remote DOM injections or preload bridge added.
- **Bugs:** BUG-018 repeated Ctrl+F advanced a match; BUG-019 long toolbar labels hid
  panel buttons at minimum width. Both reproduced red, fixed and Verified/Closed in
  `4c32d82`. Compact labels retain full Shield tooltip/accessibility text; the hidden
  welcome layout is removed during overlays to avoid needless document scrolling.
  BUG-004 remains Investigating (did not recur). **Next free ID: BUG-020.**
- **Environment:** Windows 11 Pro 10.0.26300; Node 24.19.0, npm 11.17.0, Python 3.14.7;
  Electron 44.7.0 / Chromium 152.0.7977.130.
- **Verification:** incoming `npm run typecheck`, `npm run lint`, `npm test` PASS
  (92 unit plus all previous suites). Final typecheck/lint/build PASS; final full
  `npm test` PASS: **93 unit, 87 spike / 0 INCONCLUSIVE, 26 shell, 13 downloads,
  12 Strict, 5 preferences, 5 updates, 7 library, 9 restore, 8 page tools and 6
  production instance/restart**. Standalone `npm run test:page-tools` passed after
  both fixes; final suite adds actual popup isolation and query-input checks.
  Native frame-inclusive matching, wrap/case/zero/literal results, shortcuts/refocus,
  stale results, ownership, dormant views, independent zoom/bounds/navigation, private
  tools, playing audio + document identity + Shield, twelve tab create/close cycles,
  toolbar geometry and keyboard scrolling at 640×400 are verified. `git diff --check`
  PASS. UI-only `test-results\page-tools-minimum.png` inspected; it does not capture
  composed website views. Replay `python tools/patches/phase3a_find_zoom.py` no-ops
  on the final source; eight full-file old/new patches captured against `d450e0d`.
  Docs/verification replay scripts also no-op after application.
- **Not run:** physical Ctrl+wheel/keypad input, manual native dialogs/DPI/high contrast/
  screen readers, fullscreen, real video codecs/DRM, suspend/resume, trusted HTTPS
  fixtures and packaged build. No Brave comparison benchmark or daily-driver claim.
  Desktop launcher smoke was not repeated because its harness uses the owner profile;
  isolated production-instance tests verify launch/restart/close instead.
- **Safety:** tests use `%TEMP%\void-horizon-page-tools-*`, bounded local fixtures
  and existing isolated suites. Only fixture files are left for inspection (Electron
  holds profile handles until exit). No owner/Brave profiles, Downloads, clipboard,
  Windows ACLs/certificate store/proxy/DNS changes. Standalone Electron hit the
  sandbox runtime ACL restriction and Git staging needed metadata access; approved
  commands ran outside that execution sandbox without weakening runtime security.
  README and architecture now distinguish Phase 3a from the remaining phase gates.
- **Next coherent slice — Phase 3b media/fullscreen:** add user-requested fullscreen
  routing/exit and verify browser chrome/page bounds on enter/exit, tab switches and
  close; keep audio playing through find, zoom, panels and native minimize/restore.
  Exercise explicit stop→play, fullscreen video and popup/tab teardown with deterministic
  fixtures and server-observed no-reload evidence. Track every new defect before its
  fix; run all suites. Separate actual video/DRM and manual suspend/DPI evidence from
  automated WAV checks. Follow with download/import/accessibility/diagnostics and
  measured performance slices. Phase 2 scheduled updates, grant-permission UI,
  private-window controls and HTTPS coverage remain outstanding before daily-driver gates.
- **Reproduce:** `cd "C:\Void Horizon"`, `npm run typecheck`, `npm run lint`,
  `npm test`. Targeted after build: `npm run test:page-tools`. `npm start` launches
  the preview; the existing Desktop shortcut uses this compiled build.

The rest of this file is historical; recheck Git before continuing.

## 2026-10-10 — Session 7 (Codex): Phase 2d dormant normal-session restore

- **Branch:** `main`; nothing pushed. **Implementation HEAD:** `1a3adbb`
  `feat: restore normal tabs without automatic playback`. This handoff and BUG-017's
  fixing hash are included in the ensuing documentation commit (its own hash is not
  embedded here). The implementation tree was clean before these two doc updates;
  the ensuing commit leaves it clean. The next agent must recheck Git.
- **Incoming tree:** clean; no owner edits to preserve. Dependencies, lockfile and
  supplied `.ico` unchanged. Repository-local identity set and verified as
  `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`; no global changes.
- **Delivered:** `session-restore.ts` and `main.ts` normal-profile wiring; strict
  versioned, bounded atomic snapshots of tab URL/title/order/selection. All restored
  tabs stay unloaded until explicit opening. UI shows Saved tabs, their addresses,
  **Open saved tab**, and recovery/save-error notices. Window close keeps the pre-close
  snapshot; individual close keeps a dormant successor unloaded. Private shells reject
  a SessionStore before creating a native window. No media state is persisted.
- **Decision:** BUG-017 reproduced native activation policy allowing muted video while
  audio/unmuted-video rejected. The earlier handoff's automatic active-tab load was
  therefore replaced by dormant startup, including the selected tab. Native activation
  policy remains on restored views; muted media may play after explicit website opening.
- **Environment:** Windows 11 Pro 10.0.26300 (reported by the spike), Node 24.19.0,
  npm 11.17.0, Python 3.14.7; Electron 44.7.0 / Chromium 152.0.7977.130.
- **Verification:** incoming `npm run typecheck`, `npm run lint`, `npm test`
  automated PASS (86 unit and all prior suites). Final `npm run typecheck`,
  `npm run lint`, `npm run build` automated PASS; final full `npm test`
  PASS (92 unit, 87 spike / 0 INCONCLUSIVE, 26 shell, 13 downloads, 12 Strict,
  5 preferences, 5 updates, 7 library, 9 restore, 6 production instance/restart).
  Two full implementation runs passed; the final run includes the close-successor/
  retry review. `node --test out/test/unit/session-restore.test.js`: PASS 6/6;
  `npm run test:restore`: standalone PASS 8/8 before the ninth failed-save check,
  then final full chain PASS 9/9. `python tools/patches/phase2d_session_restore.py`:
  PASS, zero changes on final source; consolidated plan against `3fb45a9` is kept
  with its capture tool. `git diff --check`: PASS. Restore ready/recovery
  UI-only screenshots inspected. Manual native dialogs/DPI, actual video codecs,
  fullscreen/suspend, trusted HTTPS fixtures and packaged build are NOT RUN.
  Desktop launcher smoke was not repeated because its existing harness uses the
  owner profile, which now could write/restore session state. Production launch and
  normal close were verified by the isolated instance suite instead.
- **Bugs:** BUG-017 Verified/Closed, fixed in `1a3adbb` with regressions.
  BUG-004 remains Investigating (did not recur). **Next free ID: BUG-018.**
- **Safety:** tests use `%TEMP%\void-horizon-restore-*` and `void-horizon-instance-*`;
  instance tests launch production only with an isolated `--user-data-dir` and terminate
  their own fixture processes. No owner/Brave profile, Downloads, clipboard, settings,
  certificate store, proxy or DNS changes. Execution sandbox blocked standalone child
  processes/native Electron access; those commands were rerun with approved execution
  access, without changing Electron's security preferences or Windows ACLs.
- **Docs corrections:** README's Phase 2a status and architecture's unimplemented
  bookmark/history statements were stale. Phase 2 is **not fully gated**: scheduled
  updates, permission grant UI, private-window controls and trusted HTTPS coverage remain.
- **Next concrete slice:** Phase 3 find-in-page and zoom, with trusted bounded commands,
  standard Ctrl+F/F3/Shift+F3/Ctrl+plus/minus/0 shortcuts, text-only results and escape/focus
  behavior. Verify real website matches, per-tab zoom bounds, hostile input and audio
  continuity; keep all existing suites passing. Follow with the outstanding Phase 2
  controls and HTTPS gate before any daily-driver claim.
- **Reproduce:** `cd "C:\Void Horizon"`, `npm run typecheck`, `npm run lint`, `npm test`.
  Targeted after build: `npm run test:restore`, `npm run test:instance`. `npm start`
  launches this development preview; existing Desktop shortcut uses the compiled build.

The rest of this file is historical; recheck Git before continuing.

## 2026-10-10 — Session 6, part 3 (Claude Code): BUG-001 closed, Phase 2c

- **Branch:** `main`; nothing pushed. **Implementation HEAD:** `38293e1`
  `feat: normal-profile bookmarks and history`. Part 3 commits: `80e02c9` (BUG-001 closed;
  owner's deletion of `assets/icons/make_icon.py` and the preview PNG committed at the
  owner's request), `38293e1`, then the docs commit carrying this handoff.
- **Working tree:** clean after the docs commit (first time this project; the owner's
  long-pending icon-tool deletions are now committed). No dependency changes.
- **BUG-001:** the owner said "delete bug 1… it wasn't needed". It is closed as obsolete,
  not erased: AGENTS.md requires keeping closed entries and never reusing IDs. The
  owner was told and can ask for physical removal.

### Delivered (Phase 2c)

- `json-file.ts`: shared bounded/strict versioned JSON read, atomic write with optional
  backup, and copy-aside. `preferences.ts` was ported onto it (behavior unchanged; its
  tests passed unchanged).
- `bookmarks.ts`: `bookmarks.json`, flat, ≤ 5000, HTTP(S) without credentials, sanitized
  titles, immediate writes with a backup, copy-aside recovery.
- `history.ts`: `history.json`, committed top-level visits only (`TabManager.onVisit`
  and `onTitle`), ≤ 5000 visits and 90 days, coalesced writes with flush on close and
  quit, writes only when dirty. **No backup by design** (privacy). Clear removes the
  file and set-aside copies.
- Shell: a single `panel` kind replaces the two booleans. ID-only library commands.
  Opening an entry reuses `navigate`. Panel lists are sent only while open.
  Private profiles are refused a library.
- UI: ☆/★ next to Go (Ctrl+D), Bookmarks (Ctrl+Shift+O) and History (Ctrl+H) panels,
  search, Open/Remove, two-step Clear, and notices on the new-tab page.

### Exact verification

| Command/check | Result |
| --- | --- |
| `npm run typecheck` / `npm run lint` / `npm run build` | automated PASS |
| `node --test out/test/unit/preferences.test.js` + `npm run test:preferences` after the port | automated PASS 14/14 + 5/5 |
| Final full `npm test` | automated PASS: 86 unit, 87 spike (0 INCONCLUSIVE), 26 shell, 13 downloads, 12 Strict, 5 preferences, 5 updates, 7 library, 4 instance |
| Library suite during development | Two failures caused by my own test, both fixed in the test: a stale search filter, and a port that Chromium refuses as unsafe (now a free, closed loopback port). One real wart found and fixed: `flush()` rewrote an unchanged history file; it now writes only when dirty |
| `test-results/library-bookmarks.png` | UI-only render inspected: hostile title is literal text, bidi override stripped, star filled |
| `powershell -NoProfile -ExecutionPolicy Bypass -File test/launcher/run.ps1` | automated PASS; owner profile has no `bookmarks.json`, `history.json` or `preferences.json` |
| `python tools/patches/phase2c_library.py` rerun | PASS, 0 applied (51 present) |
| Keyboard/screen reader/DPI of new panels, HTTPS fixtures, packaged build | NOT RUN |

### Observation, not a bug

`%APPDATA%\VOID HORIZON\filters\` appeared at 13:40:25 local (20:40:25Z) between checks.
It holds a valid downloaded set (EasyList/EasyPrivacy 202610102026, Fanboy 202610102036).
That Fanboy version is newer than the session's isolated live check fetched, and no
automated path writes the owner profile. This is consistent with the owner using
**Check for list updates** in the real app. It was left untouched; startup re-verifies it.

### Bugs and limits

- Open: **BUG-004** only (shell 26/26 in every run). **Next free ID: BUG-017.**
- Library limits: no folders, editing, import/export, sync or address-bar suggestions.
  History stores full URLs, including queries (local only; clearable). The panel shows
  ≤ 200 rows per query.
- Earlier phase patch scripts abort safely on rerun once later commits touch their lines
  (they are idempotent against their stated base).

### Next concrete task

**Phase 2 remainder — session restore for the normal profile.** Save open normal tabs
(URL, title, order, active tab) on change and close, through `json-file.ts`.
Acceptance: after a normal restart, tabs come back lazily. Only the active tab loads;
others load when selected, so no background media starts. Private tabs are never
written. A damaged file falls back to a single new tab with a notice. Restored
navigations go through `navigate`, so Shield protects first requests. Media never
autoplays because of a restore. Crash vs. normal-exit semantics are documented (a
restore prompt is optional). After that, Phase 2 is complete. Next would be Phase 3
(find/zoom, permission prompts, accessibility/DPI passes, bounded diagnostics) and the
outstanding trusted HTTPS fixture gate.

Reproduce: `cd "C:\Void Horizon"`, `npm ci`, `npm run typecheck`, `npm run lint`,
`npm test` (about 5–6 minutes; Electron suites open real windows).

## 2026-10-10 — Session 6, part 2 (Claude Code): Phase 2b

- **Branch:** `main`; nothing pushed. **Implementation HEAD:** `1758f30`
  `feat: manual Horizon Shield list updates with rollback`. Part 2 commits: `ada63ff`
  (single-instance lock), `1758f30` (list updates), then the docs commit carrying this
  handoff (its own hash not embedded).
- **Working tree:** after the docs commit, only the owner's unstaged deletions of
  `assets/icons/make_icon.py` and `assets/icons/void-horizon-preview.png`, untouched.
- **Identity/toolchain:** unchanged and verified (see part 1 below). **Dependency
  change:** `@ghostery/adblocker` 2.20.1 (MPL-2.0) is declared as an exact direct
  dependency. It was already installed transitively with the same integrity
  (`sha512-1ghCr…`). `npm view` confirmed 2.20.1 is current. The lockfile diff is one line.

### Delivered

- **Single-instance lock (`ada63ff`):** `main.ts` takes `requestSingleInstanceLock` before
  hardening, Shield, preferences or any session. A second launch forwards only `{target}`
  through `additionalData` and quits. The primary validates it in `launch.ts`, focuses
  its window and opens the target through the existing `navigate` command, reusing an
  untouched new tab. Launches during startup are queued (max 8).
- **Manual list updates (`1758f30`):** a Shield panel button (**Check for list updates**)
  and **Use previous lists**. The policy in `filter-updates.ts` allows approved
  `https://easylist.to` sources only. Redirects are validated hop by hop. Limits: 16 MiB,
  60 s per attempt, 2 attempts. Validation covers UTF-8, header, title, version (never
  older) and ≥ 10k lines. The set is all-or-nothing. Engines are parsed in a worker
  thread and run through compatibility probes. Files and the manifest are written
  atomically (`<userData>/filters/`) before `PolicyPipeline.replaceEngines` swaps
  references. There is no reload, and mode and exceptions are kept. Startup re-verifies
  downloads and falls back to the previous set, then to bundled, with a notice. The
  transport is `net.request` in an in-memory, cookie-less session.
- **Decisions backed by probes this session:**
  - Electron 44 `session.fetch` with `redirect: 'manual'` throws, and `'follow'` hides
    the final URL, so `net.request` is the transport.
  - Core `FiltersEngine` serialization is byte-identical to `ElectronBlocker`'s.
    Deserialize takes ~10 ms, against a ~550 ms main-thread parse for both engines.
- **UX fix found by the live check (before commit):** same-day list updates looked
  unchanged ("2026-10-10" → "2026-10-10"). The panel and messages now show the UTC
  version time.

### Exact verification

| Command/check | Result |
| --- | --- |
| `npm run typecheck` / `npm run lint` / `npm run build` | automated PASS |
| Final full `npm test` | automated PASS: 77 unit, 87 spike (0 INCONCLUSIVE), 26 shell, 13 downloads, 12 Strict, 5 preferences, 5 updates, 4 instance |
| Earlier full runs this part | PASS twice more. One run failed on a stale date regex in my own new unit test after the UTC-time change (fixed; not a product defect) |
| `npm run test:instance` red check (pre-lock `main.ts` via path-limited stash) | FAIL as expected at the second launch, whose process never exits; restored and green |
| `npm run test:updates` main-thread stall | 12 ms, 35 ms, 12 ms longest pause in three runs (asserted < 250 ms) |
| Live check, production policy + `electronTransport` → `https://easylist.to` (scratch script, isolated temp cache, no window) | PASS: EasyList/EasyPrivacy 202610102026 and Fanboy 202610102022 downloaded, verified and applied in 1.1 s; restart used them with no notice |
| `powershell -NoProfile -ExecutionPolicy Bypass -File test/launcher/run.ps1` | automated PASS; owner profile has no `filters` folder and no `preferences.json` afterwards |
| `test-results/updates-panel.png` | UI-only render inspected: list origins, buttons, status and disclosure legible; panel scrolls |
| `python tools/patches/phase2b_list_updates.py` rerun | PASS, 0 applied |
| `python tools/patches/phase2b_single_instance.py` rerun | ABORT, nothing written. Expected: `1758f30` changed a line in its new text. Scripts are idempotent against their stated base, not later commits (also true of `phase2a_preferences.py`) |
| Window focus/restore on second launch (visual), keyboard/screen reader/DPI of new panel controls, HTTPS fixtures, packaged build | NOT RUN |

### Safety, bugs and limits

- Suites use `%TEMP%\void-horizon-{instance,updates,lists,live-*}-*`. The instance suite
  launches the production app only with an isolated `--user-data-dir`. The only real
  network traffic was the one live check, three GETs to `easylist.to` (the approved source).
  No owner profile data, clipboard, Downloads folder, `.ico`, proxy/DNS/default-browser
  setting or Brave profile was touched.
- Open: **BUG-001**, **BUG-004** (shell 26/26 in every run this part). No new bugs.
  **Next free ID: BUG-017.**
- Limits: manual updates only (no schedule, no ETag/conditional requests, ~5 MiB per
  check). Updates are unavailable while Shield is unprotected. If the bundled Fanboy
  list fails its hash, it is not updatable that run. Per-list `fetchedAt` is approximate
  for carried-over lists. Scriptlets, `#?#`, iframe cosmetics, redirect-as-block and
  referrer-based `$csp` gaps are unchanged.

### Next concrete task

**Phase 2c — bookmarks and history for the normal profile** (the remaining Phase 2 items),
reusing the `PreferenceStore` patterns: versioned JSON or a bounded store under
`userData`, atomic writes, damaged-file copy-aside, private profiles excluded. Acceptance:
bookmark add/remove from the toolbar persists across restart. History records only
committed top-level navigations of the normal profile, capped and clearable. Titles and
URLs are rendered as text. No private-window entries ever reach disk. Recording never
reloads or interrupts media. Then session restore (no private tabs, no auto-playing
media). Optional follow-up: scheduled list checks using the existing updater, with an
explicit off switch and the same disclosure.

Reproduce: `cd "C:\Void Horizon"`, `npm ci`, `npm run typecheck`, `npm run lint`,
`npm test` (about 5 minutes; Electron suites open real windows).

## 2026-10-10 — Session 6 (Claude Code): Codex review, suite reliability, Phase 2a preferences

- **Branch:** `main`; nothing pushed. **Implementation HEAD:** `8508493`
  `feat: save normal-profile preferences with safe recovery`. Session commits: `1ee90b0`
  (BUG-014..016), `8508493` (Phase 2a), then the docs commit carrying this handoff and the
  tracker hash records. That commit's own hash is not embedded here.
- **Working tree:** after the docs commit, only the owner's unstaged deletions of
  `assets/icons/make_icon.py` and `assets/icons/void-horizon-preview.png` remain, untouched.
- **Identity/toolchain:** repository-local `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`
  verified. Windows 11 Pro 10.0.26300; Node 24.19.0; npm 11.17.0; Python 3.14.7;
  Electron 44.7.0 / Chromium 152.0.7977.130. No dependency or lockfile changes.

### Review of Codex Sessions 4–5

Read `downloads.ts`, `download-path.ts`, `profiles.ts`, the Strict changes in
`pipeline.ts`/`startup.ts`/`baseline.ts`, UI and tests. No product defects found.
Mode swaps change only engine references, and cosmetics read the live engine. Hooks stay
single-owner, IPC stays validated, and exceptions stay scoped. A filename probe on this Windows 11
build showed `CON .txt`, `nul .txt`, `CONIN$` and similar become ordinary files. There is no device
redirect, so no entry was filed. Stale doc corrected: the ARCHITECTURE status header still said Phase 1c.

### Delivered

- **BUG-014/015/016 (Verified/Closed, `1ee90b0`):** the session-start baseline failed.
  Full `npm test` failed 3 of 3 runs in this session. Root cause, from diagnostics: Chromium's
  native window occlusion marked every view of a visible, focused suite window `hidden`.
  Input was dropped (Strict popup click) and `capturePage` had no frame (`UnknownVizError`).
  A separate fixed 900 ms sleep raced the download-redirect check. Fixes, all test-only:
  `test/harness.ts` occlusion switches in all suites, `test/capture.ts` best-effort
  screenshots, an event-driven redirect wait on Shield's own block decision, and a Strict click-delivery
  proof with diagnostics. Production Chromium defaults are unchanged.
- **Phase 2a saved preferences (`8508493`):** `src/main/preferences.ts` saves the provider,
  Shield mode and site exceptions to `%APPDATA%\VOID HORIZON\preferences.json` (schema 1).
  Startup loads and applies them before the first navigation. Writes are atomic with
  `preferences.backup.json`. Damaged files are copied aside (newest five), then recovered from
  the backup or to protected defaults with a notice. Newer schemas are left untouched and
  nothing is saved. If copy-aside fails, nothing is written. Saved Strict without its list
  keeps Balanced, is explained and stays saved. Private profiles are refused a store. The UI
  says "Saved for this profile" only while saving works. Design table:
  `docs/ARCHITECTURE.md` → "Phase 2a saved preferences". Patch: `tools/patches/phase2a_preferences.py`
  (22 hunks against `1ee90b0`, rerun = 0 applied).

### Exact verification

| Command/check | Result |
| --- | --- |
| Baseline `npm test` at `5532edf` | **FAIL**: downloads `UnknownVizError` at screenshot; Strict never ran (unit 33, spike 87, shell 26 passed) |
| `npm run test:downloads` ×3 / `npm run test:strict` ×6 standalone at baseline | PASS each; failures appeared only in full chains |
| Full `npm test` after BUG-014 only | FAIL (BUG-015 redirect race); after BUG-015: FAIL ×3 at Strict popup click, with diagnostics showing all views `hidden` |
| Full `npm test` ×2 after occlusion switch | automated PASS: 35 unit, 87 spike, 26 shell, 13 downloads, 12 Strict |
| `npm run test:downloads` ×5 after BUG-015 | automated PASS 13/13 each |
| `npm run typecheck` / `npm run lint` / `npm run build` | automated PASS |
| Final full `npm test` with Phase 2a | automated PASS: 49 unit, 87 spike (0 INCONCLUSIVE), 26 shell, 13 downloads, 12 Strict, 5 preferences |
| `npm run test:preferences` ×3 (after screenshot added) | automated PASS 5/5 each |
| Production `main.ts` with isolated `--user-data-dir` + corrupt file (scratch probe) | PASS: window opened; bytes kept as `preferences.unreadable-*`; defaults written; normal close exited |
| `powershell -NoProfile -ExecutionPolicy Bypass -File test/launcher/run.ps1` | automated PASS; owner `preferences.json` still absent afterwards |
| Each new patch script rerun | PASS, 0 hunks applied |
| `git diff --check` / `--cached --check` | PASS |
| `test-results/preferences-notice.png` | UI-only render inspected: notice legible under the Shield notice |
| Keyboard/screen reader/DPI for notices, HTTPS fixtures, packaged build | NOT RUN |

### Safety, bugs and limits

- Preference tests use `%TEMP%\void-horizon-preferences-*`. The scratch production probe used
  `%TEMP%\void-horizon-mainprobe-*`. The owner's `%APPDATA%\VOID HORIZON` was only read by the
  launcher smoke (`about:blank`); no preferences file was created there. No clipboard,
  Downloads folder, `.ico`, proxy/DNS/default-browser setting or Brave profile was touched.
- Open: **BUG-001**, **BUG-004** (unchanged; the shell suite passed 26/26 in all 10 full runs this session, no hang).
  New BUG-014..016 Verified/Closed. **Next free ID: BUG-017.**
- Native occlusion is disabled only in tests. Whether it misfires for real users is unknown.
  If someone reports a visible but unresponsive page, check this first (BUG-016 "Remaining").
- No single-instance lock: two processes on one profile overwrite each other's saves (last
  write wins, each write atomic) and share the Chromium partition. Not reproduced as a defect.
- Provider is per window at runtime but saved globally; production opens one window.

### Next concrete task

**Phase 2b — single-instance lock, then safe in-app filter updates.**
1. `app.requestSingleInstanceLock()` in `main.ts`. A second launch focuses the existing window
   and opens its URL argument through the existing validated `navigate` path. Acceptance:
   a second process exits without touching the profile; a URL argument opens in the first
   window; tested with an isolated `--user-data-dir`.
2. Manual "Check for list updates" in the Shield panel. Reuse `update_baseline.py`'s rules in
   TypeScript: approved HTTPS sources only, size/time bounds, header/licence checks, a parse
   test off the hot path, an atomic swap into a profile cache and last-known-good rollback.
   The bundled baseline remains the floor. Acceptance: failed, oversized, malformed or
   partial downloads keep the working engine and are shown honestly. Fixtures serve lists
   locally; production TLS is never weakened. Engines swap via `PolicyPipeline` references
   with no page reload.
Keep bookmarks/history/restore as separate later slices. Trusted HTTPS fixtures remain an
independent gate.

Reproduce: `cd "C:\Void Horizon"`, `npm run typecheck`, `npm run lint`, `npm test`.
Electron suites open real windows. Expect about 4 minutes for the full chain.

## 2026-10-10 — Session 5 (Codex): Phase 1d Balanced/Strict Shield

- **Branch:** `main`; nothing pushed. **Implementation HEAD:** `c9f53dc`
  `feat: add Balanced and Strict Horizon Shield modes`; inspected base `f05840e`.
  Final handoff, BUG-013 fixing-hash record and historical timing clarification ship
  in the ensuing docs commit.
- **Working tree:** implementation/assets/tests/docs committed; final handoff/hash
  record pending the docs commit. The owner's deletions of `assets/icons/make_icon.py` and
  `assets/icons/void-horizon-preview.png` remain untouched and unstaged. They are
  intended to be the only dirty entries after the final docs commit.
- **Identity/toolchain:** repository-local `jass3n1337` /
  `53981802+trilogydg503@users.noreply.github.com` verified. Windows 11 Pro 10.0.26300; Node 24.19.0,
  npm 11.17.0, Python 3.14.7; Electron 44.7.0 / Chromium 152.0.7977.130.
  No new dependencies or lockfile changes.

### Delivered and decisions

- `baseline.ts` / `startup.ts`: default Balanced uses the unchanged EasyList and
  EasyPrivacy assets. Strict adds bundled, unmodified Fanboy's Annoyance List,
  reviewed against current upstream source/header/licence. Hash, upstream commit,
  per-list fetch time and attribution are in PROVENANCE/NOTICE. Optional corruption
  disables Strict with an error while preserving working Balanced; base failure
  retains explicit Quit/Browse without protection behavior.
- `pipeline.ts`: prebuilt mode catalog, engine/status reference selection without
  replacing session hooks or reloading pages. All windows of a profile update;
  private selection/exceptions stay separate. Modes reset to Balanced on restart.
- `shared/browser.ts`, `browser-shell.ts`, `src/ui/`: validated mode command,
  real active list state, disabled/error Strict state, compact toolbar label.
  Current requests use the chosen engine; existing CSS stays until explicit reload.
  Cookie-banner hiding does not reject consent and never clicks acceptance buttons.
- **BUG-013:** Shield panel clipped below a short window. Real regression measured
  bottom 561.83px vs viewport 401px with no scrolling. Height bound/overflow scrolling
  now pass at minimum size. No page lifecycle change.
- `tools/update_baseline.py --list fanboy-annoyance`: approved HTTPS-only single-list
  refresh; verifies preserved lists and keeps their bytes/hashes. Default refresh
  covers all three. The browser makes no filter-update requests yet.
- `tools/patches/phase1d_strict.py`/`.json`: 14 exact-file anchors against `f05840e`,
  all validated before atomic writes, idempotent and newline preserving. Capture
  script is preparation only. Intermediate task scripts were consolidated/removed.
  `BUG-013_shield_panel.py` remains a focused, idempotent fix script.

### Exact verification

| Command/check | Result |
| --- | --- |
| Baseline `npm test` before edits | automated PASS: 32 unit, 87 spike, 26 shell, 13 downloads |
| `npm run typecheck` / `npm run lint` / `npm run build` | automated PASS |
| Final `npm test` | automated PASS: 33 unit, 87 spike (0 INCONCLUSIVE), 26 shell, 13 downloads, 12 Strict = 171 checks |
| `npm run test:strict` before/after BUG-013 fix | geometry regression confirmed red, then 12/12 PASS |
| `python tools/update_baseline.py --list fanboy-annoyance` | PASS: licensed source fetched/validated, original two list hashes unchanged |
| `python tools/patches/phase1d_strict.py` | PASS: 0 hunks applied, all 14 already present |
| `python tools/patches/BUG-013_shield_panel.py` | PASS: 0 applied, all 3 already present |
| `powershell -NoProfile -ExecutionPolicy Bypass -File test/launcher/run.ps1` | automated PASS: fixture shortcut readback, overwrite refusal, actual Windows launch and normal close/exit |
| `test-results/strict-panel.png` | UI-only render inspected; readable mode/control/list content |
| Final read-only fixture process inventory | PASS: no strict/spike/shell/download Electron main processes remain |
| `git diff --cached --check -- . ':(exclude)assets/filters/*.txt'` | PASS for source/docs/patch plans; raw licensed lists retain upstream whitespace and are verified byte-for-byte by hashes instead |
| Manual composed window, keyboard/screen reader/DPI, HTTPS fixtures, packaged Windows | NOT RUN |

Strict evidence uses actual production lists and server-observed traffic: extra
annoyance requests stopped, baseline ad blocking retained, ordinary content allowed,
real cookie/notification CSS hiding without consent clicks, site Off remains scoped
through mode changes, private choice independent, new/popup first requests protected,
same-profile UI updates, no media interruption or page reload. Rejected unavailable
Strict retains active Balanced; unit tests simulate missing/tampered optional assets.
Single final fixture run: both-engine initialization 562.4 ms; heap after workload
86.4 MiB (GC-dependent, not a comparative/startup memory benchmark).

### Safety, bugs and remaining limits

- Fixture profiles use `%TEMP%/void-horizon-strict-*`; no owner profile, Downloads or
  clipboard was used by Strict tests. Launcher smoke used only `about:blank` in the
  normal profile and created its shortcut under ignored `test-results`, leaving the
  existing Desktop shortcut alone. Profiles/results remain for inspection and are
  ignored. Prior fixture suites retain their documented isolation. No changes to the
  `.ico`, Windows proxy/DNS/default-browser settings or Brave profile.
- Open: **BUG-001**, **BUG-004**. New **BUG-013** Verified/Closed in `c9f53dc`.
  Next free ID: **BUG-014**. BUG-004 did not reproduce;
  it remains Investigating.
- Shield limits: no saved modes/exceptions, in-app updates/rollback or inspector;
  no iframe cosmetics/scriptlets/extended selectors, redirect-as-block,
  referrer-based CSP injection. Strict can hide useful site widgets. No global Off
  mode, automatic consent handling or claims of universal ad blocking.
- HTTPS fixtures, packaging and daily-driver/release gates remain outstanding.

### Next concrete task

Begin **Phase 2 versioned profile preferences**: persist search provider, Shield
mode and scoped exceptions for the normal profile under platform app-data, with
bounded validation, atomic writes and migration backup/recovery. Acceptance: restart
restores valid preferences before navigation; corrupt/unknown schemas are explained
and recover safely without silent unprotected browsing; saved Strict with unavailable
optional filters keeps working Balanced and visibly explains the unavailable choice;
private profiles never read/write these settings; applying preferences preserves audio;
hostile inputs, recovery and startup ordering have meaningful tests and all suites pass.
Keep bookmarks/history/restore and in-app filter updates as separate slices.
Trusted HTTPS fixtures remain a required independent gate; never weaken production TLS.

Reproduce: `cd "C:\Void Horizon"`, `npm run typecheck`, `npm run lint`, `npm test`.
The existing development Desktop launcher uses the newly compiled build. Recheck Git,
this handoff and owner edits before continuing.

## 2026-10-10 — Session 4 (Codex): Phase 1c downloads and lifecycle guards

- **Branch:** `main`; nothing pushed. **Implementation HEAD:** `5e13cb8`
  `feat: add managed downloads and fix window teardown races`. This handoff and
  generated patch-plan newline correction ship in the ensuing documentation commit.
- **Working tree at handoff:** implementation committed; documentation/patch-plan
  correction pending this docs commit. The owner's deletions of
  `assets/icons/make_icon.py` and `assets/icons/void-horizon-preview.png` remain
  untouched and unstaged. After the docs commit those are the only intended changes.
- **Identity:** `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`, configured and verified
  repository-locally. No global identity changes.
- **Environment:** Windows 11 Pro 10.0.26300; Node 24.19.0; npm 11.17.0;
  Python 3.14.7; Electron 44.7.0 / Chromium 152.0.7977.130. No new dependencies
  or dependency-lockfile changes.

### Delivered and decisions

- `downloads.ts` / `download-path.ts`: one session handler attached before navigation,
  window/tab ownership, HTTP/HTTPS-only transfers through Chromium/Shield, sanitized
  Windows names, exclusive collision-safe reservation, eight active transfers and
  100 retained rows per window. Default destination: Windows Downloads/VOID HORIZON.
- `browser-shell.ts`, `shared/browser.ts`, `src/ui/`: Downloads panel, toolbar button
  and Ctrl+J, received/total bytes, redacted source and initiating origin, cancel,
  retry and explicit Show in folder. No file auto-opens; the page is never reloaded
  for panel/progress events. Retry is a fresh request, not a replay of POST data.
- `profiles.ts`: manager per session; private records are separate and forgotten at
  window close, while downloaded files stay on disk. Private UI remains planned.
- **BUG-011:** private storage disposal rejects live profile website contents; await
  `closeAll()`/destruction first. The early apparent storage hang overlapped BUG-012;
  no Electron storage-engine deadlock is claimed.
- **BUG-012:** late renderer callbacks no longer read destroyed window geometry/UI
  state. Download owner ID is captured while the native window exists. An uncaught
  Electron error dialog initially masked the exceptions and stalled fixtures;
  `test/downloads/run.ts` now fails on any uncaught exception.
- `tools/patches/phase1c.py` + `.json`: consolidated, exact-file anchors against
  inspected base `bd87761`; atomic/idempotent helper, source newline preservation.
  Transient diagnostic patch scripts were consolidated and removed. The capture
  tool is preparation only; the plan-newlines script corrects CRLF in generated JSON.
- README and ARCHITECTURE now describe actual downloads and correct stale statements
  that site exceptions/download handling were not implemented.

### Exact verification

| Command/check | Result |
| --- | --- |
| `npm run typecheck` | automated PASS |
| `npm run lint` | automated PASS |
| `npm run build` | automated PASS |
| `npm test` | final automated PASS: 32 unit, 87 spike (0 INCONCLUSIVE), 26 shell, 13 download checks |
| `npm run test:downloads` / `npm run test:shell` after guards | automated PASS: 13/13 and 26/26 |
| `powershell -NoProfile -ExecutionPolicy Bypass -File test/launcher/run.ps1` | automated PASS: shortcut readback, overwrite refusal, actual launch and normal close/exit |
| NTFS fixture `Zone.Identifier` readback | automated PASS: native `ZoneId=3`, unchanged by the app |
| `python tools/patches/phase1c.py` | PASS: 0 hunks applied, all 8 files already present |
| `test-results/download-panel.png` | UI-only render inspected; readable labels/controls, no composed native-window claim |
| `git diff --check` / staged check after newline correction | PASS; first milestone staging exposed CRLF in the new plan, corrected in docs follow-up |
| Manual Explorer selection, keyboard/screen reader/DPI, fullscreen/suspend, HTTPS fixtures, packaged downloads/metadata | NOT RUN |

The sandbox initially blocked Node test child processes (`spawn EPERM`); reruns with
child-process access passed. Diagnostics initially failed/hung due to the two recorded
lifecycle defects; early apparent PASS output is not the final evidence. Final suites
finish normally with exit 0 and no uncaught exceptions. Interrupted fixture processes
were stopped through their own execution sessions; a final read-only inventory found
no remaining spike/shell/download fixture Electron main processes.

### Safety, bugs and remaining limits

- Download fixtures use `%TEMP%/void-horizon-downloads-*`; paths and inert `.exe`/text
  payloads are temporary. No owner's Downloads directory or clipboard was touched.
  Fixture files/profiles remain for inspection; none are committed. Show in folder
  was stubbed. Launcher smoke used the normal profile only with `about:blank`.
- Open: **BUG-001**, **BUG-004**. New **BUG-011/012** Verified/Closed in `5e13cb8`.
  Next free ID: **BUG-013**. BUG-004 was not reproduced at its beforeunload step;
  do not close it based on the different forced-window teardown failure.
- Download limits: fixed destination, HTTP/HTTPS only, no Save As/pause/resume,
  restored records or direct file opening. Cancelled/failed files can leave an empty
  reservation/partial file. Packaged metadata and other filesystem types remain unverified.
- Shield gaps remain: no Strict/list updates/persisted exceptions/inspector,
  no iframe cosmetics/scriptlets/extended selectors, redirect-as-block,
  referrer-based CSP injection. HTTPS fixtures and daily-driver/release gates are pending.

### Next concrete task

Finish **Strict mode** with one reviewed, licensed annoyance filter list. Verify current
upstream licence/contents, bundle provenance/hashes, then implement actual Balanced/Strict
selection without silent Off or automatic media reload. Acceptance: deterministic
annoyance/cosmetic/network fixtures show the extra supported filtering, site exceptions
remain scoped, offline initialization works, audio continues, all suites pass. Clearly
say that hiding a cookie banner does not reject consent; do not auto-click acceptance.
Trusted local HTTPS fixtures remain a separate required verification gap before daily use.

Reproduce from PowerShell: `cd "C:\Void Horizon"`, `npm run typecheck`, `npm run lint`,
`npm test`; use `npm ci` only when reinstalling dependencies. The existing Desktop
launcher uses this newly compiled build. Recheck Git and user edits before continuing.

## 2026-10-10 — Session 3, part 2 (Claude Code): Shield controls

- **Branch:** `main`; nothing pushed. **Latest implementation commit:** `d043fa0`
  feat: Horizon Shield panel, per-site exceptions and blocked counters. This handoff
  ships in the docs commit after it.
- **Commits since part 1:** `971e3d5` (BUG-009 new-tab surface, BUG-010 default menu),
  `d043fa0` (Shield controls).
- **Working tree:** only the owner's two unstaged icon-tool deletions, untouched.

### Delivered

- **BUG-009:** new tabs were a white `about:blank` view over the dark new-tab surface,
  so the Shield notice was never visible. Found by a real-window screenshot;
  `shell-preview.png` only captures UI contents, so use real-window captures for
  visual checks. **BUG-010:** default Electron menu removed. Keyboard copy/paste still
  works (one-off probe).
- **Shield controls:** toolbar Shield button → panel showing per-page and per-window
  blocked counts, "Turn off for `<site>`" / "Turn back on", and an explicit Reload
  page. Exceptions are per profile, session-only, keyed by registrable domain (private
  suffixes separate) and matched by top-level document. No automatic reloads. The
  design is in `docs/ARCHITECTURE.md` → "Phase 1b Shield controls".
- Panel z-order: the UI view is raised above website views with a transparent backdrop
  while open. A popup/new view stacked above it is reported as panel closed.

### Verification

| Check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | automated PASS |
| `npm test` | automated PASS: unit 29/29, spike 87/87, shell 26/26 |
| `npm run test:shell` ×4 more | automated PASS, 26/26 each |
| BUG-009/010 regressions | red on unfixed source (path-limited `git stash` of `src/`), then green |
| `test/launcher/run.ps1` | automated PASS |
| Real-window screenshots: new tab, panel On, panel Off over a live fixture page | manual PASS (scratch, not checked in) |
| Screen reader / high contrast / DPI scaling other than 150% | NOT RUN |

**Owner-impact note:** a one-off copy/paste probe overwrote the owner's clipboard text
with "copied-by-keyboard". The restore failed because Electron 44's `clipboard.readText()`
returns a Promise. Do not write probes that touch the system clipboard.

### Bugs and limits

- Open: BUG-001 (Low), BUG-004 (Investigating; no recurrence in 9 more shell runs).
  Next free ID: **BUG-011**.
- Gaps: no Strict mode (no licensed annoyance list yet); exceptions aren't persisted;
  already-injected cosmetic CSS remains until reload after "Turn off"; no request
  inspector; plus the earlier Shield gaps (redirect-as-block, no scriptlets/`#?#`, no
  iframe cosmetics, referrer-based `$csp`).

### Next concrete task

Pick one, in this order of value:
1. **Phase 1c, basic safe downloads:** `will-download` handling per session with a
   visible download list (source, name, progress, cancel), a safe default folder,
   filename sanitising, no auto-open, and a check that Windows Mark-of-the-Web is kept.
   Acceptance: a fixture download completes with a sanitized name and can be cancelled;
   no executable is ever opened automatically.
2. **Strict mode:** evaluate the EasyList Cookie List and Fanboy Annoyances licences and
   contents; add via `update_baseline.py` as opt-in lists. A Strict toggle only once the
   extra list is real. Hiding a consent dialog is not consent rejection; say so.
3. **Phase 2 groundwork:** versioned profile storage to persist normal-profile exceptions.

Reproduce: `cd "C:\Void Horizon"`, `npm ci`, `npm test`.

## 2026-10-10 — Session 3 (Claude Code): Phase 1a review + Phase 1b Shield baseline

- **Branch:** `main`; nothing pushed.
- **Latest implementation commit:** `7556f0b` feat: bundle verified EasyList/EasyPrivacy
  Shield baseline. This handoff ships in the docs commit after it.
- **Session commits:** `3a92a4b` (BUG-005..007 fixes, BUG-004 diagnostics), `182fc11`
  (BUG-008 source context), `7556f0b` (baseline), then this docs commit.
- **Working tree:** the owner's deletions of `assets/icons/make_icon.py` and
  `assets/icons/void-horizon-preview.png` are still preserved, unstaged and untouched.
  Nothing else is dirty. The `.ico` is unchanged.
- **Local identity:** `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`, verified. No global changes.
- **Environment:** Windows 11 Pro 10.0.26300; Node 24.19.0; npm 11.17.0; Python 3.14.7;
  Electron 44.7.0 / Chromium 152.0.7977.130. No npm dependency or lockfile changes.

### Phase 1a review findings (all with red→green regressions)

- **BUG-004 (Investigating):** the shell suite hung once in ~17 runs at the beforeunload
  close step. It hasn't reproduced since, including 8 consecutive runs after the fixes.
  The timeout now prints the pending stage and live tab state. No production change.
  Next time it hangs, read `Shell tests timed out during: …`.
- **BUG-005:** closing the window while the last tab is closing reopened a tab or threw.
  Fixed.
- **BUG-006:** Escape in the address bar during a load stopped the page instead of
  discarding the edit. Fixed.
- **BUG-007:** status messages were window-global. They are now per tab.
- **BUG-008:** `$third-party`/`domain=` rules used the referrer, so on `no-referrer` pages
  and for all WebSockets those rules never matched. Shield now uses the requesting frame
  origin, or the parent frame's origin for subframe documents (probed: on Electron 44,
  `details.frame` is the navigating child). Then `initiatorOrigin`, then the referrer.
- Patch method: `tools/patches/patchlib.py` (anchor counts, idempotent, atomic) and one
  script per bug/milestone. Every script reruns as a no-op.

### Phase 1b delivered so far — real baseline

- `assets/filters/`: unmodified EasyList + EasyPrivacy `202610101521`, `PROVENANCE.json`
  and `NOTICE.md` (dual GPLv3+/CC BY-SA 3.0+, attribution). Refresh only with
  `python tools\update_baseline.py`; never hand-edit a list.
- `shield/baseline.ts` verifies hash, path, size, UTF-8 and header. `shield/startup.ts`
  plus `main.ts`: a failure shows a dialog defaulting to Quit. Only an explicit opt-in
  starts unprotected, and the UI then shows red "Shield · OFF".
- `ShieldStatus` lives in `BrowserState`; the toolbar shows "Horizon Shield · On ·
  EasyList + EasyPrivacy" and the new-tab surface shows the list date.
- `$redirect` matches are reported as **blocks**: the spike proved Electron refuses
  `data:` redirect stubs.

### Exact verification (this session, Windows, real windows)

| Command/check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | automated PASS |
| `npm run test:unit` | automated PASS, 24/24 |
| `npm run test:spike` | automated PASS, 87/87, 0 INCONCLUSIVE |
| `npm run test:shell` | automated PASS, 20/20 (19/19 ×8 before the baseline) |
| `npm test` | automated PASS (exit 0) |
| `powershell -NoProfile -ExecutionPolicy Bypass -File test/launcher/run.ps1` | automated PASS |
| Production app, toolbar read over test-only DevTools port (scratch probe, not checked in) | PASS: "Horizon Shield · On · EasyList + EasyPrivacy", UI ready ~750 ms |
| Each `tools/patches/*.py` from this session rerun | PASS, 0 hunks applied |
| `git diff --check` | PASS |
| Committed list blobs vs `PROVENANCE.json` SHA-256 | PASS |
| Failure dialog native appearance; HTTPS fixtures; DPI; packaged build | NOT RUN |

The production probe and launcher smoke used the normal `%APPDATA%\VOID HORIZON`
profile with `about:blank` only. Unit tests create `%TEMP%\void-horizon-baseline-*`
fixture roots.

### Bugs and limits

- Open: **BUG-001** (Low, owner tooling), **BUG-004** (Investigating). Next free ID: **BUG-009**.
- Gaps: no list updates or rollback (Phase 2); `$redirect` acts as a block; scriptlets and
  `#?#` are not run; no cosmetics in iframes; `$csp` still goes through Ghostery's
  referrer-based `onHeadersReceived`; rule attribution may show fused filters; no HTTPS
  fixtures yet.

### Next concrete task — rest of Phase 1b: Shield controls

1. **Counters** from `PolicyPipeline` observers, keyed by tab and reset per top-level
   navigation, plus a session total. Count `block` decisions only, once per request ID.
   Never count bytes.
2. **Per-site exceptions** ("Off for this site") keyed by tldts registrable domain of the
   top-level document, applied in `HorizonShield.decide` and `cosmeticsFor`. Exceptions
   cover network and cosmetic rules; the default stays protected. Session-only until
   Phase 2 adds profile storage. Show the exception visibly and offer a one-click restore.
   Changing an exception must **not** reload a playing tab (Audio is King); apply it to
   the next navigation and say so.
3. **Balanced/Strict:** Strict needs an annoyance list (licence check, e.g. EasyList
   Cookie/Fanboy Annoyances via `update_baseline.py`). Do not ship a Strict toggle
   without a real extra list.
4. **Shield panel** in the trusted UI (toolbar button). Show actual state, lists and dates,
   this tab's blocked count, the session total and the site exception toggle.
   Typed/validated IPC commands only.

Acceptance: spike/shell prove that an exception allows the fixture ad on that site only,
another site stays blocked, cosmetics stay scoped, counters match server-observed blocks,
Strict never acts as Off, and media keeps playing through exception changes.

Reproduce: `cd "C:\Void Horizon"`, `npm ci`, `npm test`.

## 2026-10-10 — Session 2 (Codex): Phase 1a trusted shell + desktop launcher

- **Branch:** `main`; nothing pushed.
- **Latest implementation commit:** `4300625` — feat: add Phase 1a trusted browser
  shell and desktop launcher. This final handoff/hash record is included in the ensuing
  documentation commit; that commit's own hash is intentionally not embedded here.
- **Working tree:** incoming owner deletions of `assets/icons/make_icon.py` and
  `assets/icons/void-horizon-preview.png` are preserved, unstaged. They will remain
  dirty after our commits. Rechecked after `4300625`: those are the only remaining
  owner changes. The `.ico` is unchanged. Generated builds/results ignored.
- **Local identity:** `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com`, set and verified
  repository-locally. Sandbox `.git` writes required escalation; no global changes.
- **Environment:** Windows 11 Pro 10.0.26300; Node 24.19.0; npm 11.17.0;
  Electron 44.7.0 / Chromium 152.0.7977.130. No dependencies or lockfile changes.

### Delivered behavior and decisions

- `src/main/browser-shell.ts`, `ui-protocol.ts`, `ui-ipc.ts`, `ui-preload.ts` and
  `src/ui/`: local VOID chrome, tab strip, address/search, back/forward/reload/stop,
  standard shortcuts and live browser event state. Remote pages retain all isolation
  flags and use their own protected profile. The UI session is ephemeral and separate.
- `src/shared/browser.ts`: typed state/commands and strict payload parsing. UI IPC
  requires the registered contents, its main frame and the exact trusted document;
  IDs belong to that shell. Website IPC, other frames and malformed calls are rejected.
- `src/main/address.ts`, `navigation-policy.ts`: HTTPS preference, explicit HTTP,
  submission-only DuckDuckGo/Bing search and special-network rejection/explanation.
  Search choice is session-only. Drafts survive page events; actual URL stays separate.
- `tabs.ts`: optional chrome inset, live event callbacks, input shortcuts,
  beforeunload-aware close and disposal. No reload on switch/provider change. Stay
  preserves a tab; Leave destroys it. Destruction removes entries and closes audio.
- `scripts/create-desktop-launcher.ps1`: no-admin development `.lnk` using the supplied
  icon, quoted root and local Electron binary. Refuses overwrites and verifies readback.
  **Created `VOID HORIZON.lnk` on the owner's Desktop.** This depends on the checkout;
  packaged app/installer remains planned. Test shortcut launch/normal exit also passed.
- Main/preloads build as CommonJS; browser renderer builds as ES module under `out/ui/`.
  Python patch script/plan retained at `tools/patches/phase1a.py` and `.json`; final plan
  is consolidated against `cc49408`, atomic per file and idempotent (zero-change rerun
  verified). `capture_phase1a.py` is a preparation tool, not an app dependency.
- Production Shield still has **zero real lists**, explicitly shown in UI and README.
  No pretend active mode/toggle/counters, no list updates or downloads UI added here.

### Exact verification and evidence

| Command/check | Result |
| --- | --- |
| `npm run typecheck` | automated PASS, main and UI configs |
| `npm run lint` | automated PASS |
| `npm run build` | automated PASS |
| `npm run test:unit` | automated PASS, 12/12 |
| `npm run test:spike` | automated PASS, 77/77; 0 FAIL, 0 INCONCLUSIVE |
| `npm run test:shell` | automated PASS, 17/17 |
| `npm test` | automated PASS, build/unit/spike/shell; final extra CSP/destruction checks then passed in targeted shell rerun |
| `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/create-desktop-launcher.ps1 -Destination test-results` | automated PASS, test shortcut creation/readback |
| `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/create-desktop-launcher.ps1` | PASS, requested Desktop shortcut created/read back |
| `powershell -NoProfile -ExecutionPolicy Bypass -File test/launcher/run.ps1` | automated PASS, creation, readback, overwrite refusal, actual launch and normal close/exit |
| `python tools/patches/phase1a.py` | PASS, consolidated plan rerun reports 0 files changed |
| `git diff --check` | PASS |
| `test-results/shell-preview.png` | Rendered capture inspected: readable VOID chrome and honest no-lists notice |
| Native beforeunload dialog appearance, shortcut/taskbar icon rendering, DPI | NOT RUN manually |
| HTTPS fixture, fullscreen/video, suspend/resume, packaged downloads/metadata | NOT RUN |

The first sandboxed `npm test` was blocked by Node `spawn EPERM`; the same tests pass
with child-process access outside that sandbox. Expected CSP/IPC rejection messages in
shell output are negative-control evidence, not test failures. The shell harness keeps
the app alive until asynchronous destruction assertions and JSON reporting complete.

### Bugs, limits and safety

- Open **BUG-001**: legacy generator path bug; generator is absent through owner
  deletion, preserved without restoration/regeneration. No new approval gate is inferred.
- **BUG-002** special-network navigation and **BUG-003** beforeunload/close lifecycle
  are Verified/Closed with regressions. Next free ID: **BUG-004**.
- Upstream gaps remain: top-frame cosmetics only, disabled scriptlets, referrer-derived
  network source context. Fix source context in 1b; keep pipeline hook ownership intact.
- Spike uses its existing `%TEMP%/void-horizon-spike-*` fixture profiles. Shell uses
  fresh `%TEMP%/void-horizon-shell-*`, retained for inspection. No owner-profile wipes.
  Launcher smoke used normal `%APPDATA%/VOID HORIZON` with `about:blank` only.
- Real lists/modes/exceptions/updates, managed downloads, private-window controls,
  bookmarks/history/restore and packaging are pending. No daily-driver claim.
- Documentation discrepancy corrected: prior README advertised a generator/prerequisite
  that is absent in the incoming tree. Historical Session 1's “clean” claim applies
  to its session only; current owner deletions remain dirty.

### Next concrete task — Phase 1b: operational Horizon Shield

Bundle a licensed reviewed EasyList/EasyPrivacy baseline with provenance and offline
initialization. Add honest Balanced/Strict/Off-for-site panel, scoped exceptions and
defined per-navigation/session counters without replacing pipeline listeners. Derive
request source from the initiating frame. Add trusted local HTTPS fixtures without
weakening production TLS. Acceptance: offline cold loads block server-observed requests;
cosmetics/exceptions are scoped; every new/private/popup tab stays protected; failed
initialization never silently presents active protection; shell/media regressions pass.
Keep safe scheduled/manual updates and atomic cache recovery in Phase 2 unless needed
to make that baseline reliable. Phase 1c: basic safe downloads. Packaging/icon installer
verification remains later; the development desktop launcher is delivered now.

Reproduce: `cd "C:\Void Horizon"`, `npm ci` when reinstalling dependencies, then
`npm run typecheck`, `npm run lint`, `npm test`; launcher test follows a build.

## 2026-10-10 — Session 1 (Claude Code): Phase 0 foundation + architecture spike

- **Branch:** `main` (no remote; nothing pushed)
- **Latest implementation commit:** `cc49408` feat: Phase 0 spike - isolated tabs with Horizon Shield
  (this handoff ships in the docs commit after it)
- **Working tree:** clean after the handoff commit. Ignored: `node_modules\`, `out\`, `test-results\`.
- **Local identity:** `jass3n1337` / `53981802+trilogydg503@users.noreply.github.com` (repository-local, verified).
- **Environment:** Windows 11 Pro 10.0.26300; Node 24.19.0; npm 11.17.0; Git 2.55.0.windows.3;
  Python 3.14.7. Electron 44.7.0 (Chromium 152.0.7977.130, Node 24.21.0).

### What changed

1. `bee7ad6` Foundation: Git init, `.gitignore`, README, Bug Tracker, HANDOFF, ARCHITECTURE,
   icon assets (owner-supplied; untouched).
2. `cc49408` Spike: TypeScript + Electron + `WebContentsView` + Ghostery engine.
   - `src/main/shield/`: `ghostery.ts` (only import point; undoes the import's
     security-warning side effect), `shield.ts` (decisions), `pipeline.ts` (sole
     `webRequest` owner, observers), `cosmetics.ts` (validated CSS-only IPC)
   - `src/main/profiles.ts`: protected normal/private sessions
   - `src/main/tabs.ts`: tab lifecycle, gesture-gated popups, navigation policy
   - `src/main/navigation-policy.ts`, `permissions.ts`, `hardening.ts`, `main.ts`
   - `test/fixtures/server.ts`, `test/spike/run.ts`, `test/unit/*`

### Key decisions (reasons in `docs/ARCHITECTURE.md`)

- **`ElectronBlocker.enableBlockingInSession` is not used.** It registers webRequest
  hooks directly and global, unvalidated IPC, and it runs scriptlets. The pipeline
  calls the engine instead.
- **TypeScript is pinned to 6.0.3**, not 7.0.2: `typescript-eslint` 8.71.1 supports only `<6.1.0`.
- **`@types/node` is pinned to 24.x** to match Electron's embedded Node 24.21.0.
- **Popups** become tabs via `createWindow`, which keeps `window.opener`. They need real
  input on the opener within 5 s.
- **Fixtures** use `*.localhost` hostnames (Chromium's native loopback), so there are no
  browser flags and no TLS changes.

### Verification (exact commands)

| Command | Result |
| --- | --- |
| `npm run typecheck` | automated PASS |
| `npm run lint` | automated PASS |
| `npm run build` | automated PASS |
| `npm run test:unit` | automated PASS, 9/9 |
| `npm run test:spike` | automated PASS, 77/77, 0 INCONCLUSIVE (3 consecutive runs) |
| `npm ci` then `npm test` | automated PASS (clean-install reproducibility; Electron binary lazily downloaded) |
| Launch `electron .` | smoke PASS: window "VOID HORIZON" opened; closed by script |
| Window/taskbar icon rendering, DPI | NOT RUN (manual) |
| HTTPS fixtures | NOT RUN (no trusted local test cert yet) |
| Media fullscreen, suspend/resume, video | NOT RUN |

### Bugs

- Open: **BUG-001** (Low): `make_icon.py` documented path/output root is wrong. It needs owner sign-off to fix.
- Next free ID: **BUG-002**. No app defects were found in the spike. Upstream limitations are
  recorded in `docs/ARCHITECTURE.md` → "Known gaps".

### Safety notes

- The spike writes a temporary profile to `%TEMP%\void-horizon-spike-*`. The next run deletes it.
- `npm start` uses `%APPDATA%\VOID HORIZON` (created during the smoke launch; contains no
  browsing data beyond `about:blank`).
- `npm start` has **zero filter rules**. Nothing in the app may present it as protection.
- No secrets, profiles, or logs are committed.

### Doc/code discrepancies found

- `assets/icons/make_icon.py` docstring says `tools\make_icon.py`; it lives in `assets\icons\` (BUG-001).
- `CLAUDE.md` patching rule targets "existing source files". Everything this session was
  new, so it was written with Write/Edit; no patch scripts exist yet in `tools\patches\`.

### Next task (recommended): Phase 1a — trusted browser shell

Build the trusted UI as a separate `WebContentsView` served from a restricted app protocol
(`void://`) with a strict CSP. Add a typed IPC layer that validates sender frame and payload,
an address bar with predictable input parsing (HTTPS preferred; `.onion`/`.i2p` explained, never
sent to search), a tab strip, back/forward/reload/stop, and standard shortcuts.

Acceptance criteria:
- UI IPC rejects calls from website tabs and subframes (automated test).
- The real URL is always visible, and page titles/favicons are treated as hostile input.
- Spike suite stays 77/77, and the hook-ownership guard still passes.
- README/ARCHITECTURE/HANDOFF updated; focused commit.

Then **Phase 1b**: bundled licensed EasyList/EasyPrivacy baseline (offline first run),
Balanced/Strict/Off-for-this-site, Shield panel with honest counters, HTTPS fixture, and
derive the rule source context from the initiating frame instead of the referrer.

Reproduce the baseline: `cd "C:\Void Horizon"; npm ci; npm test`
