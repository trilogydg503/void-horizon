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

`router.lan` searching is expected. Use `router.lan/` or `https://router.lan/` to
request direct navigation; an unavailable local host may show a connection/DNS
error. It does not silently fall back to HTTP. No address-bar defect is established
by this screenshot.

No new product defect is established. BUG-021 remains upstream/Blocked; BUG-041
remains Fixed — awaiting verification of its probable harness attribution. Generic
Narrator/Shield success is not explicit acceptance of that historical attribution.
Next bug ID remains BUG-055. Browser code, profile, package and dependencies unchanged.
