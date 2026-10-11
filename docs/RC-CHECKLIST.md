# Release-candidate checklist — VOID HORIZON

A candidate is a specific commit plus the unsigned package built from it. It is
accepted for the owner's own daily testing only after every automated gate passes
and the owner has recorded each manual check below as PASS, FAIL or NOT RUN.
NOT RUN is never PASS. This is not a public release: signing, an installer, a
binary updater and a public license are out of scope (see `docs/RELEASE.md`).

## Current candidate

| Field | Value |
| --- | --- |
| Version | 0.0.1, unsigned Windows x64 development preview |
| Commit | `b4ee3bf` (`fix: BUG-044/045 blank restored tabs and readable Shield state`) |
| Runtime | Electron 44.7.0 / Chromium 152.0.7977.130 |
| Built | 2026-10-11, Windows 11 Pro 10.0.26300, Node 24.19.0 / npm 11.17.0 |
| Package | `release\0.0.1\VOID HORIZON-win32-x64\VOID HORIZON.exe` (keep the whole folder) |
| Previous candidates | `release\rc-6100a81\` (owner run found BUG-044/045), `release\phase4a-final-d191e37\`; moved aside, not deleted |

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

| Gate | Result for `b4ee3bf` |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm run build` | PASS |
| Full `npm test` | PASS, exit 0, 523 checks (148 unit, 87 spike / 0 inconclusive, 288 native) |
| `npm ci` clean install (157 packages) | PASS on `6100a81`; dependencies and lockfile unchanged since |
| `npm run package:windows` and `npm run package:fixture` | PASS (fresh outputs) |
| `npm run test:packaged` | PASS 19/19 (archive, fuses, notices, instance, saved cookie choice, native fixture) |
| Fixes inside `resources\app.asar` | BUG-043, BUG-044 and BUG-045 code present |
| `npm audit` (online, includes dev dependencies) | PASS, 0 advisories in 157 packages |
| Pinned versions vs `npm view` | Current: electron 44.7.0, Ghostery 2.20.1, tldts 7.4.18, htmlparser2 12.0.0, packager 20.3.0 |

## B. Manual checks (owner, at the Windows machine)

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
| M5 | Save As dialog | Downloads → turn on "Ask where to save". Download a small file twice, saving onto the same name the second time. | Native dialog; Windows asks before replacing; the panel names the final path. `Get-Content -LiteralPath "<saved file>" -Stream Zone.Identifier` shows `ZoneId=3`. | NOT RUN |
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
