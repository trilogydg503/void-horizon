# Release-candidate checklist — VOID HORIZON

A candidate is a specific commit plus the unsigned package built from it. It is
accepted for the owner's own daily testing only after every automated gate passes
and the owner has recorded each manual check below as PASS, FAIL or NOT RUN.
NOT RUN is never PASS. This is not a public release: signing, an installer, a
binary updater and a public license are out of scope (see `docs/RELEASE.md`).

## Current candidate

**Acceptance remains blocked.** BUG-048/049/050/051 are Verified/Closed; latest full
source repeat **545/545** and rebuilt-package **29/29** PASS. First full attempt
failed a new focus assertion (BUG-052), since closed as a test-harness defect (OS window
activation) with full source **550/550** PASS; BUG-041 is Fixed — awaiting verification.
Remaining manual gates still require evidence.
See [`AUDIT-2026-10-11.md`](AUDIT-2026-10-11.md). Native picker answers remain stubbed.

| Field | Value |
| --- | --- |
| Version | 0.0.1, unsigned Windows x64 development preview |
| Product source fixes | `d6c19b2` (BUG-049 startup disk history retention); retains `784f8e2` (BUG-048), `da26a3c` (BUG-050) and BUG-046/047 |
| Current verification milestones | `bbb1c64` (BUG-051 guarded isolated launcher), `bce1d61` (BUG-052 diagnostics; no product focus fix) |
| Earlier download verification milestone | `1c4411f` (`test: verify BUG-046/047 in rebuilt Windows package`); regressions retained and rerun in this candidate |
| Privacy verification milestone | `bb7216c` (`test: verify packaged private storage isolation and cleanup`); retained and rerun in current companion |
| Runtime | Electron 44.7.0 / Chromium 152.0.7977.130 |
| Built | 2026-10-11, Windows 11 Pro 10.0.26300, Node 24.19.0 / npm 11.17.0 |
| Package | `release\0.0.1\VOID HORIZON-win32-x64\VOID HORIZON.exe` (keep the whole folder) |
| Previous candidates | `release\rc-b4ee3bf\` (owner run found BUG-046/047), `release\rc-6100a81\` (BUG-044/045), `release\phase4a-final-d191e37\`; preserved |

History/download/library package rebuilt and verified by Codex on 2026-10-11. Launch the
production executable above, after closing the previous browser. Folders named
`fixture` or ending in `-fixture` are automated test companions. Download page-generated
files again from the ChatGPT/claude.ai page; their old blob rows cannot be retried.

## A. Automated gates

Run from PowerShell in `C:\Void Horizon`. A fresh package needs the previous
`release\0.0.1` and `release\fixture` folders moved aside first; the builder never
overwrites them.

```powershell
npm ci
npm run typecheck
npm run lint
npm test
npm run package:windows
npm run package:fixture
npm run test:packaged
npm audit
npm view electron version
```

| Gate | Result for the rebuilt BUG-049/051 candidate |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | PASS |
| Full `npm test` | Latest PASS, exit 0, 550 checks (159 unit, 87 spike / 0 inconclusive, 304 native including accessibility 85 and launcher 6) after the BUG-052 harness fix; log `test-results/bug052-full.log`. Earlier: 545 PASS (`bug049-051-full-final.log`) after a first run FAIL on BUG-052 (`bug049-051-full.log`) |
| `npm ci` clean install (157 packages) | PASS on `6100a81`; dependencies and lockfile unchanged since |
| `node scripts/package-windows.mjs`, `node scripts/package-windows.mjs --fixture` | PASS after build; fresh outputs, older outputs preserved; log `test-results/bug049-051-package-build.log` |
| `npm run test:packaged` | PASS 29/29 (adds actual production idle history deletion, retains prior download/library/private/audio gates); log `test-results/bug049-051-packaged.log` |
| `npm run test:launcher` / `-IsolationOnly` preflight | PASS 6/6 real Windows fixture / 3/3 no-launch preflight; both guard profile isolation before launch |
| `npm run test:private` | PASS 12/12 for the packaged-privacy follow-up |
| Fixes inside `resources\app.asar` | Nine production download/UI/profile/pipeline/library/atomic-write modules byte-match compiled source; BUG-043–047 retained |
| `npm audit` (online, includes dev dependencies) | Prior same-day PASS, 0 advisories in 157 packages; not repeated, dependencies/lockfile unchanged |
| Pinned versions vs `npm view` | Prior same-day check: electron 44.7.0, Ghostery 2.20.1, tldts 7.4.18, htmlparser2 12.0.0, packager 20.3.0; no upgrade in this slice |

## B. Manual checks (owner, at the Windows machine)

Prior candidate `b4ee3bf` owner evidence remains in HANDOFF: M3 and M8 PASS;
M1/M4/M6/M7/M9/M11/M12 partial PASS; M2/M10 NOT RUN; M5 FAIL (BUG-046/047).
The 11:32 ChatGPT screenshot adds the same M5 failure to the claude.ai reproduction.
Owner recheck at 11:50 confirms ChatGPT's generated attachment completed (29,993
bytes) with Ask on, correct page attribution and no unusable Retry/error. BUG-046/047
are closed. M5 is partial PASS; Ask off, overwrite/marking checks and claude.ai are
still unevidenced. Results in the
table below describe the current rebuilt candidate; prior evidence is not silently
promoted to a new manual PASS.

Agents cannot see the taskbar, SmartScreen, native dialogs, real devices or sleep
and wake, so these stay **NOT RUN** until you record them. Unless a check says
otherwise, use a throwaway profile so your normal profile is never opened:

```powershell
$vh = "C:\Void Horizon\release\0.0.1\VOID HORIZON-win32-x64\VOID HORIZON.exe"
$rc = Join-Path $env:TEMP "void-horizon-rc-manual"
New-Item -ItemType Directory -Force -Path $rc | Out-Null
& $vh "--user-data-dir=$rc" "https://example.com/"
```

Downloads still go to your normal `Downloads\VOID HORIZON` folder; use small,
harmless files. When finished, close every VOID HORIZON window, then remove the
throwaway profile:

```powershell
Remove-Item -LiteralPath (Join-Path $env:TEMP "void-horizon-rc-manual") -Recurse -Force
```

| # | Check | Steps | Expected | Result |
| --- | --- | --- | --- | --- |
| M1 | Icon | Look at `VOID HORIZON.exe` in Explorer, the title bar, the taskbar button and Alt+Tab. | Obsidian tile with the emerald→cyan horizon arc everywhere; never the default Electron icon. | NOT RUN |
| M2 | SmartScreen / unsigned launch | Launch the local build. Optionally, also copy the folder from a zip downloaded through a browser. | A local build starts without a prompt. A downloaded copy may show "Windows protected your PC"; record exactly what appears. Do not turn SmartScreen off. | NOT RUN |
| M3 | Shield on real sites | Open two ad-supported news sites, then the Shield panel. Also narrow the window to about half the screen. | Shield shows On with the bundled lists; the page count is above zero; pages remain usable. In a narrow window the button still reads `Horizon Shield · On` in full (BUG-045). Note any breakage and site. | NOT RUN |
| M4 | Address bar (BUG-043) | Type `3.14`, `node.js`, `example.com`, `router.lan/`. | The first two search; `example.com` opens over HTTPS; `router.lan/` tries that host. | NOT RUN |
| M5 | Save As and page-generated files (BUG-046/047) | Downloads → turn on "Ask where to save". Download a small file twice, saving onto the same name the second time. Download the ChatGPT/claude.ai generated attachment again from its page with Ask on, then off. | Native dialog; Windows asks before replacing; panel names a completed nonempty file and final path. Page-generated files have no Retry; request them again from the page. `Get-Content -LiteralPath "<saved file>" -Stream Zone.Identifier` shows `ZoneId=3`. | Partial manual PASS: ChatGPT generated file, Ask on, owner 11:50. Remaining steps NOT RUN; BUG-046/047 closed. |
| M6 | Media and tabs | Play audio/video on a real site, switch tabs, open the Shield panel, change Balanced↔Strict. | Playback continues; nothing reloads; closing the tab stops the sound (no ghost audio). | NOT RUN |
| M7 | Fullscreen | Make a video fullscreen, then press Esc. Also try F11. | The origin strip stays visible in page fullscreen; Esc returns to the window; playback continues. | NOT RUN |
| M8 | Sleep and wake | With media paused in a tab, Start → Power → Sleep, then wake the PC. | The window and tabs are intact; nothing auto-plays or reloads; media resumes when you press play. | NOT RUN |
| M9 | Display scaling | Move the window between monitors with different scaling (if you have them), or change Windows scaling. | Text and controls stay sharp and reachable; nothing is clipped at the minimum window size. | NOT RUN |
| M10 | Screen reader | Start Narrator (Ctrl+Win+Enter). Tab through the toolbar, tabs and Shield panel. | Tabs, the address bar and the Shield button state are announced with readable names. | NOT RUN |
| M11 | Private window | Ctrl+Shift+N, open a site, close the private window. | Private badge and title; afterwards the normal window's History has no entry for that site. | NOT RUN |
| M12 | Ordinary profile (your real profile) | Close every VOID HORIZON window. Back up the profile with the command below. Then launch `& $vh` (defined in the setup block above) with no `--user-data-dir`. | Your saved tabs, bookmarks, history and Shield choices appear unchanged; nothing is lost or reset. A saved blank tab returns as a plain new tab, not "Saved · New tab" (BUG-044). | NOT RUN |

Backup for M12. It copies; it never moves or deletes your profile:

```powershell
$vhProfile = Join-Path $env:APPDATA "VOID HORIZON"
$vhBackup = Join-Path $env:USERPROFILE ("VOID HORIZON profile backup " + (Get-Date -Format "yyyyMMdd-HHmmss"))
if (Test-Path -LiteralPath $vhProfile) { Copy-Item -LiteralPath $vhProfile -Destination $vhBackup -Recurse }
```

## C. Owner decisions before any public distribution

These are decisions, not checks; nothing here is automated.

- **Application license.** `package.json` says `UNLICENSED`. Choose a license
  before sharing the package with anyone else.
- **Filter-list license choice.** EasyList lists are dual-licensed (GPLv3 or
  CC BY-SA 3.0). Pick one for redistribution; the bundled notices record both.
- **MPL source availability.** Ghostery modules are MPL-2.0. The package ships
  preferred-source links (`assets/licenses/MPL-SOURCES.json`); confirm that
  satisfies your distribution channel.
- **Signing, installer and updates.** Out of scope until you ask for them.

## D. Sign-off

Record results in `HANDOFF.md` under a dated entry: candidate commit, each
M-number with PASS, FAIL or NOT RUN, and any defects (logged in `Bug Tracker.md`
with the next free ID). A FAIL blocks acceptance until it is fixed and the
affected gates are rerun on a new candidate.
