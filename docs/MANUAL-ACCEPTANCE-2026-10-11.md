# Owner manual acceptance update — 2026-10-11, 16:52–17:10

These results come from the owner's explicit reports and supplied screenshots.
Screenshot files were viewed in place, not copied. The exact running executable
hash is not established by an image; the automated candidate remains the production
`adf5f82` build in `release/youtube-xhr-2026-10-11`, with its prior verification.

The RC checklist was shown open with unsaved edits in Typedown, so Codex left it
untouched. At the owner's request Claude Code reconciled these results into
[RC-CHECKLIST.md](RC-CHECKLIST.md) section B later on 2026-10-11; this record keeps
the per-gate evidence.

| Gate | Current owner evidence | Result |
| --- | --- | --- |
| M1 icon | Owner confirms icon in all requested methods. 17:00 screenshot shows the custom executable icon in Explorer; browser title/taskbar icons are also visible. | Owner manual PASS |
| M2 unsigned launch / SmartScreen | Browser has launched, but no explicit report of prompts or downloaded-copy behavior. | Prompt behavior NOT RUN/unreported |
| M3 Shield | Owner reports Shield working well. 17:01 screenshot shows Strict on the ad-heavy test site, 10 page / 161 window blocks and downloaded lists dated 2026-10-11 13:38 UTC. The toolbar state is readable at the shown narrow width. | Manual PASS for this site/state; requested two-news-site matrix remains partial |
| M4 address bar | Owner reports it works well. 17:04 tabs show searches for `3.14` and `node.js`, an Example Domain tab and a `router.lan` search. | Manual PASS for reported behavior; direct `router.lan/` case not shown |
| M5 downloads / Save As | Owner reports ZIP download/extraction works. The first 17:03 image was Brave. Follow-up 17:10 screenshot explicitly shows VOID HORIZON, Ask where to save enabled, completed ZIP at 5,216,156/5,216,156 bytes, Show in folder and the matching file in Explorer. Earlier ChatGPT generated-file/Ask-on success remains recorded. | Manual PASS for VOID HORIZON ZIP completion and reported extraction with Ask on; overwrite, Ask off and ZoneId checks remain unreported |
| M6 media/tab/mode lifecycle | Prior long normal/private playback PASS. New report also confirms explicit play after wake. | Partial; tab/mode transitions and close stopping audio remain unreported manually |
| M7 fullscreen | Owner confirms fullscreen and exit through Exit button, Escape and F11. | Owner manual PASS for reported fullscreen controls; origin-strip appearance not captured in supplied images |
| M8 sleep/wake | Owner confirms sleep/wake works and YouTube stays paused until they press Play. | Owner manual PASS |
| M9 display scaling | Owner confirms scaling works; 16:56:39 and 16:56:54 images show readable browser/video at markedly different sizes. | Owner manual PASS; exact scaling percentages not captured |
| M10 Narrator | Owner reports Narrator works; 16:52 screenshot shows Narrator onboarding over the browser. | Owner manual PASS by report; exact control announcements not transcribed |
| M11 private close/history | Prior visibly private/signed-out long playback PASS. No new close/history inspection report. | Partial; close/history step NOT RUN/unreported |
| M12 ordinary profile | Owner asks for clearer backup instructions. New [profile backup guide](PROFILE-BACKUP.md) explains copy, location, checks and normal-profile reopening. No backup was performed by the agent. | NOT RUN until owner backs up/reopens/checks |
| M13 YouTube | Prior owner long normal/private ad-free playback acceptance. | PASS; BUG-053 remains Verified/Closed |

## Follow-up, 17:26–17:45 (recorded by Claude Code)

Eight screenshots viewed in place, not copied; unrelated page, account and file
details are not recorded.

| Gate | Owner evidence | Result |
| --- | --- | --- |
| M3 | 17:27 Taboola News, Strict, 40 page / 134 window blocks; 17:39 Dailymotion normal Balanced 204 and private Strict 89 page blocks. | Owner PASS (three ad-heavy sites in total) |
| M4 | 17:31 `router.lan/` opened `https://router.lan/`, which failed with the toolbar "Page could not load" message and a blank page; no HTTP fallback. | Owner PASS; blank error area is the documented limited error UX, not a new defect |
| M5 | 17:29–17:30 200 MB ZIP with Ask on completed 209,979,281/209,979,281 bytes and copied to Documents. The 17:33 overwrite images (`… (1).md` suggestion) are **Brave** on chatgpt.com. | Partial; overwrite not established for VOID HORIZON |
| M6 | 17:39 two Dailymotion videos in normal and private windows, Balanced and Strict; owner reports no audio gaps. | Partial; close-tab-stops-sound unreported |
| M11 | Owner: Ctrl+Shift+N opens a private window and leaves no history (no screenshot possible of the check); 17:39 shows the private badge/title. | Owner PASS by report |
| M12 | 17:44–17:45 backup created, 22 items; screenshot shows each pasted line ran at its own prompt. | Partial (reopen after backup unreported); BUG-055 logged and guide fixed |

## Follow-up, 17:48–17:52 (recorded by Claude Code)

Four screenshots, all VOID HORIZON, viewed in place and not copied.

| Gate | Owner evidence | Result |
| --- | --- | --- |
| M2 | Owner: a Windows prompt appears on each new build or installer and they click Allow. Prompt type/wording not captured. | Partial; identify SmartScreen vs firewall prompt |
| M5 | 17:48 50 MB ZIP, Ask on, completed 52,445,335/52,445,335 bytes; second download into Downloads showed "Save download as" and "sample-50mb.zip already exists. Do you want to replace it?" | Overwrite PASS; Ask off, ZoneId, claude.ai still NOT RUN |
| M6 | Owner: closing a tab while audio or video plays stops the sound. | Owner PASS by report |
| M12 | 17:52 normal reopen: History 112/112 visits, bookmarks present, Shield On (Balanced). One New tab shown. | Partial; confirm whether tabs were open at close |

`router.lan` searching is expected. Use `router.lan/` or `https://router.lan/` to
request direct navigation; an unavailable local host may show a connection/DNS
error. It does not silently fall back to HTTP. No address-bar defect is established
by this screenshot.

At the 17:52 follow-up no new product defect was established. BUG-021 remains upstream/Blocked; BUG-041
remains Fixed — awaiting verification of its probable harness attribution. Generic
Narrator/Shield success is not explicit acceptance of that historical attribution.
Next bug ID remained BUG-055 at 17:10; the 17:45 follow-up allocated it to the
backup-guide defect, so the next free ID is BUG-056. Browser code, profile, package and dependencies unchanged.

## Follow-up, 21:47 (recorded by Codex)

The supplied screenshot shows PowerShell's corrected `. { ... }` backup block with
`>>` continuation prompts, one successful backup result, the Explorer command and
the production executable launch without a profile override. VOID HORIZON shows
several `Saved · …` tabs, the Bookmarks panel and Shield On. The owner reports that
bookmarks and history are all there. No screenshot or personal page/library details
were copied into the repository.

- **BUG-055 owner manual PASS / Verified/Closed:** interactive grouped paste is now
  established; earlier throwaway refusal/copy checks remain the guard evidence.
- **M12 owner PASS for backup/reopen and saved tabs/bookmarks/history/Shield state:**
  the saved-tab evidence resolves the earlier single-New-tab question. Saved sites
  deliberately remain unloaded until explicit opening. Website cookies/logins and
  byte-for-byte backup completeness were not inspected. The phrase "no user data
  loaded" is ambiguous; clarification requested, with no login-loss claim inferred.
- **BUG-056 Investigating:** console shows disk/GPU cache access denied at startup.
  Browser is running; this does not establish lost data or failed playback. Fresh
  isolated restore 9/9 and packaged production instance/restart 7/7 checks pass;
  they do not resolve the owner-profile error. No cache or profile changes applied.

Current manual tally: **11 PASS, 2 partial** (M2 and M5). BUG-021 remains Blocked,
BUG-041 awaiting verification; next free ID **BUG-057**. Browser code, dependencies
and production package remain unchanged.
