# Release-candidate checklist — VOID HORIZON

A candidate is a specific commit plus the unsigned package built from it. It is
accepted for the owner's own daily testing only after every automated gate passes
and the owner has recorded each manual check below as PASS, FAIL or NOT RUN.
NOT RUN is never PASS. This is not a public release: signing, an installer, a
binary updater and a public license are out of scope (see `docs/RELEASE.md`).

## Current candidate

**General release acceptance remains blocked by incomplete manual gates.**
The YouTube watch-page report **BUG-053 is Verified/Closed** with owner-confirmed
long normal/private playback at 16:29. Latest full production-source verification
is **586/586**, Windows package **31/31**. The subsequent release-test slice adds
four archive freshness units and compares **all 56 app modules and 12 curated
assets**, replacing the former 15-file subset. Browser code and package are unchanged.
BUG-041 remains Fixed — awaiting verification; its attribution needs owner acceptance.
Native picker answers remain stubbed. Earlier audit: [`AUDIT-2026-10-11.md`](AUDIT-2026-10-11.md).

| Field | Value |
| --- | --- |
| Version | 0.0.1, unsigned Windows x64 development preview |
| Product source fixes | `adf5f82` (native YouTube JSON-XHR); retains `f95a159` (early player data), `2a12004` (frame CSS) and preceding download/library/history fixes |
| Owner acceptance milestone | `51fc1b3` (BUG-053 normal/private long-play closure); supplied executable hash not independently established |
| Current package gate | Complete application freshness: 56 compiled modules and 12 curated assets; implementation commit recorded in HANDOFF |
| Earlier download verification milestone | `1c4411f` (`test: verify BUG-046/047 in rebuilt Windows package`); regressions retained and rerun in this candidate |
| Privacy verification milestone | `bb7216c` (`test: verify packaged private storage isolation and cleanup`); retained and rerun in current companion |
| Runtime | Electron 44.7.0 / Chromium 152.0.7977.130 |
| Built | 2026-10-11, Windows 11 Pro 10.0.26300, Node 24.19.0 / npm 11.17.0 |
| Package | `release\youtube-xhr-2026-10-11\VOID HORIZON-win32-x64\VOID HORIZON.exe` (keep the whole folder) |
| Previous candidates | `release\rc-b4ee3bf\` (owner run found BUG-046/047), `release\rc-6100a81\` (BUG-044/045), `release\phase4a-final-d191e37\`; preserved |

Current production package built and verified by Codex on 2026-10-11. Launch the
production executable above, after closing the previous browser. Folders named
`fixture` or ending in `-fixture` are automated test companions. Download page-generated
files again from the ChatGPT/claude.ai page; their old blob rows cannot be retried.

## A. Automated gates

Run from PowerShell in `C:\Void Horizon`. Use a fresh bounded build label for
new packages; the builder refuses existing outputs and leaves older folders intact.

```powershell
npm ci
npm run typecheck
npm run lint
npm test
node scripts/package-windows.mjs --build-label=next-rc
node scripts/package-windows.mjs --fixture --build-label=next-rc
npm run test:packaged -- --build-label=next-rc
npm audit
npm view electron version
```

| Gate | Current evidence (2026-10-11) |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | PASS |
| Full `npm test` | PASS 586/586 on the production slice (171 unit, 87 spike / 0 inconclusive, 328 other native); `youtube-xhr-full.log`. Not repeated for this verifier-only change; all unit and package gates rerun separately |
| `npm ci` clean install (157 packages) | PASS on `6100a81`; dependencies and lockfile unchanged since |
| Labeled production/fixture builds | PASS for `youtube-xhr-2026-10-11`; older outputs preserved, `youtube-xhr-package-build.log`. No rebuild needed for verifier-only code; existing packages read and launched with isolated profiles |
| `npm run test:packaged -- --build-label=youtube-xhr-2026-10-11` | PASS 31/31 with complete freshness gate; `release-full-freshness-packaged.log`. Retains production restart/cookie, native player/frame/audio/download/private storage cases |
| `npm run test:launcher` / `-IsolationOnly` preflight | PASS 6/6 real Windows fixture / 3/3 no-launch preflight; both guard profile isolation before launch |
| `npm run test:private` | PASS 12/12 for the packaged-privacy follow-up |
| Files inside `resources\app.asar` | All 56 compiled application modules and 12 curated assets byte-match current source/build, including HTML/CSS, icon, baseline filters/provenance/notices and MPL source metadata. Missing, stale and unexpected app files fail before native launch |
| Freshness regression cases | PASS 4/4: previously unchecked stale modules/UI/icon/list bytes, missing/extra files, filename bounds and duplicate list inventory |
| Entire `npm run test:unit` | PASS 175/175 (four new freshness cases plus 171 retained); `release-full-freshness-unit.log` |
| `npm audit --json` (online, includes dev dependencies) | PASS, 0 advisories in 157 packages, freshly queried; ignored `release-2026-10-11-audit.json`. Advisory absence does not prove browser security |
| Pinned versions vs `npm view` / `npm outdated --json` | Runtime, Ghostery, tldts, htmlparser2 and packager/ASAR/fuses match registry latest. Only dev TypeScript 7.0.2 and Node types 26.6.5 are newer; no install/migration performed |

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

Automated fixtures do not establish taskbar/SmartScreen appearance, real native
dialogs, devices or physical sleep/wake. Owner reports and supplied screenshots
provide evidence for named checks; unobserved steps stay **NOT RUN**. Unless a check says
otherwise, use a throwaway profile so your normal profile is never opened:

```powershell
$vh = "C:\Void Horizon\release\youtube-xhr-2026-10-11\VOID HORIZON-win32-x64\VOID HORIZON.exe"
$rc = Join-Path $env:TEMP "void-horizon-rc-manual"
New-Item -ItemType Directory -Force -Path $rc | Out-Null
& $vh "--user-data-dir=$rc" "https://example.com/"
```

Downloads still go to your normal `Downloads\VOID HORIZON` folder; use small,
harmless files. When finished, close every VOID HORIZON window, then remove the
throwaway profile:

```powershell
$rcCleanup = [IO.Path]::GetFullPath((Join-Path $env:TEMP "void-horizon-rc-manual"))
$rcTemp = [IO.Path]::GetFullPath($env:TEMP).TrimEnd('\') + '\'
if (-not $rcCleanup.StartsWith($rcTemp, [StringComparison]::OrdinalIgnoreCase) -or [IO.Path]::GetFileName($rcCleanup) -ne "void-horizon-rc-manual") { throw "Refuse cleanup outside the named test profile" }
Remove-Item -LiteralPath $rcCleanup -Recurse -Force
```

| # | Check | Steps | Expected | Result |
| --- | --- | --- | --- | --- |
| M1 | Icon | Look at `VOID HORIZON.exe` in Explorer, the title bar, the taskbar button and Alt+Tab. | Obsidian tile with the emerald→cyan horizon arc everywhere; never the default Electron icon. | NOT RUN |
| M2 | SmartScreen / unsigned launch | Launch the local build. Optionally, also copy the folder from a zip downloaded through a browser. | A local build starts without a prompt. A downloaded copy may show "Windows protected your PC"; record exactly what appears. Do not turn SmartScreen off. | NOT RUN |
| M3 | Shield on real sites | Open two ad-supported news sites, then the Shield panel. Also narrow the window to about half the screen. | Shield shows On with the bundled lists; the page count is above zero; pages remain usable. In a narrow window the button still reads `Horizon Shield · On` in full (BUG-045). Note any breakage and site. | NOT RUN |
| M4 | Address bar (BUG-043) | Type `3.14`, `node.js`, `example.com`, `router.lan/`. | The first two search; `example.com` opens over HTTPS; `router.lan/` tries that host. | NOT RUN |
| M5 | Save As and page-generated files (BUG-046/047) | Downloads → turn on "Ask where to save". Download a small file twice, saving onto the same name the second time. Download the ChatGPT/claude.ai generated attachment again from its page with Ask on, then off. | Native dialog; Windows asks before replacing; panel names a completed nonempty file and final path. Page-generated files have no Retry; request them again from the page. `Get-Content -LiteralPath "<saved file>" -Stream Zone.Identifier` shows `ZoneId=3`. | Partial manual PASS: ChatGPT generated file, Ask on, owner 11:50. Remaining steps NOT RUN; BUG-046/047 closed. |
| M6 | Media and tabs | Play audio/video on a real site, switch tabs, open the Shield panel, change Balanced↔Strict. | Playback continues; nothing reloads; closing the tab stops the sound (no ghost audio). | Partial owner PASS: long normal/private YouTube playback 16:29. Tab/mode transitions and closing sound remain NOT RUN for this manual gate; automated coverage passes. |
| M7 | Fullscreen | Make a video fullscreen, then press Esc. Also try F11. | The origin strip stays visible in page fullscreen; Esc returns to the window; playback continues. | NOT RUN |
| M8 | Sleep and wake | With media paused in a tab, Start → Power → Sleep, then wake the PC. | The window and tabs are intact; nothing auto-plays or reloads; media resumes when you press play. | NOT RUN |
| M9 | Display scaling | Move the window between monitors with different scaling (if you have them), or change Windows scaling. | Text and controls stay sharp and reachable; nothing is clipped at the minimum window size. | NOT RUN |
| M10 | Screen reader | Start Narrator (Ctrl+Win+Enter). Tab through the toolbar, tabs and Shield panel. | Tabs, the address bar and the Shield button state are announced with readable names. | NOT RUN |
| M11 | Private window | Ctrl+Shift+N, open a site, close the private window. | Private badge and title; afterwards the normal window's History has no entry for that site. | Partial owner PASS: visibly private/signed-out window with long playback, 16:29. Close/history inspection NOT RUN manually; automated five-backend cleanup passes. |
| M12 | Ordinary profile (your real profile) | Close every VOID HORIZON window. Back up the profile with the command below. Then launch `& $vh` (defined in the setup block above) with no `--user-data-dir`. | Your saved tabs, bookmarks, history and Shield choices appear unchanged; nothing is lost or reset. A saved blank tab returns as a plain new tab, not "Saved · New tab" (BUG-044). | NOT RUN |
| M13 | YouTube watch-page ads | Play a longer video signed in and signed out in Private, with Shield enabled. Observe ordinary playback, sponsored content and ads through the play interval. | Supported ads prevented without disrupting normal playback. Record actual opportunities and any regression; no universal claim. | Owner PASS: no ads during long normal/private play; screenshots 16:29:35/46 show private 17:26/28:49 and normal Strict 18:11/27:41. BUG-053 closed. Exact runtime/list versions and ad opportunities unmeasured. |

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
