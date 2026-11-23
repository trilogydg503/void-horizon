# Clean-Windows install test in Windows Sandbox — 2026-11-23

First use of Windows Sandbox on the build PC (the owner enabled Windows Sandbox, Virtual Machine
Platform and Hyper-V on 2026-11-23). Purpose: install the owner's real 0.1.21 USB kit on a Windows
that has never had VOID HORIZON, Node, a profile or the update share, then use the installed copy.
The 0.1.21 kit was previously recorded as "not yet used on another PC".

Result: **automated PASS on every check below; no product defect found.** Next free BUG-139 (none allocated).

## Environment

| | |
| --- | --- |
| Host | Build PC, Windows 11 Pro 10.0.26300, `main` at `ccca031` (no source change in this session) |
| Guest | Windows Sandbox: Windows 11 Enterprise build 26100, PowerShell 5.1.26100.10068, user `WDAGUtilityAccount`, 2278×1362 at 200 % scaling (work area 1139×633 logical), vGPU default, NAT networking |
| Kit | `F:\VOID HORIZON Install Kit` (the owner's stick; it mounted as `F:` this session, recorded earlier as `E:`). Bootstrap SHA-256 re-hashed on the host: `fe3f90d576ac7302e2a054968b9a00ea6c8e84706d9908985fecba9aba4294f5` (matches the record) |
| Mapping | Only the kit folder was mapped into the sandbox, **read-only**. Nothing else on the stick was read or touched. The real profile, installed copy and update share were never mapped |
| Share | `\\DESKTOP-HOME\VoidHorizonUpdates` unreachable from the guest (`Test-Path` False: no saved credentials there) |

The harness (driver, two-origin fixture, DPI-aware screenshot/click helper, `.wsb` file) lived in the session
scratchpad. It is not checked in. Guest commands ran from the `.wsb` logon command and from `wsb exec --id <id> -r ExistingLogin`.

## Results

| Check | Result | Evidence |
| --- | --- | --- |
| Install with the kit's own `Install VOID HORIZON.cmd`, run from the read-only mapped kit (= running from the stick), answers Y / Y | PASS, 30 s | Output: bootstrap authenticated, "signed manifest was verified", `Installed VOID HORIZON 0.1.21 … app-0.1.21`, "Automatic update checks: on" |
| Install layout | PASS | `current` = junction to `app-0.1.21`; 78 files; `install.json` `{schema 1, share \\DESKTOP-HOME\VoidHorizonUpdates, checks true}` |
| Shortcuts | PASS | Desktop and Start-menu `VOID HORIZON.lnk` → `…\current\VOID HORIZON.exe`, working dir `current`, icon from the EXE |
| First launch from the Desktop shortcut | PASS | 5 processes at 25 s, GPU process `--gpu-recent-crash-count=0`; window fills the work area with caption buttons visible |
| Second launch with `http://127.0.0.1:8765/` | PASS | Forwarded to the running window; the explicit `http://` loaded, labelled "HTTP · Not encrypted" |
| Horizon Shield on a fresh profile, bundled lists, normal window | PASS | Fixture **server log**: page, same-origin and third-party allowed images requested; `/ads/banners/one.gif` (same origin) and `127.0.0.1:8766/ads/banners/two.gif` (third party) **never requested** (rule `/ads/banners/*$image`, bundled EasyList). Page self-report `ok1=loaded ok2=loaded ad1=not-loaded ad2=not-loaded` |
| Same fixture in a private window | PASS | Same server-log result; window shows the private-session notice |
| About on a PC that cannot reach the share | PASS | "Version 0.1.21 · Electron 45.4.1", share shown, checks on; 60 s after launch: "The update share could not be read (UNKNOWN). The installed version is unchanged. Last checked 1:16:57 PM. Next check 7:16:57 PM." |
| Real site over the guest's network (`https://www.cnn.com`) | PASS | Loads over HTTPS; Shield panel counts 13 on the page, 15 in the session (13 + the fixture's 2); consent dialog left alone (Balanced does not hide or click it) |
| Close with the window's X, relaunch from the Start-menu shortcut | PASS | 0 processes left after close; `session.json` held the CNN tab; relaunch restored it as "Saved tab · not loaded" (no autoplay) |
| Errors and crashes | PASS | No Application-log error/warning naming VOID HORIZON, Electron or node.exe since the sandbox booted; no Crashpad or CrashDumps files |

Host baseline in the same session (unchanged tree): `npm run typecheck` and `npm run lint` exit 0; `npm run build` exit 0;
`npm run test:unit` **367/367**.

## Corrections made during the run (harness, not product)

- Run 1: the driver started the kit launcher with `cmd /c "<path with spaces>"`, and `cmd` split it (`'C:\Kit\VOID' is not
  recognized`). Nothing was installed. Fixed with `cmd /d /c ""<path>""`; run 2 is the result above. A double-click
  from Explorer is not affected.
- The first screenshots seemed to show the window wider than the screen. A DPI-aware geometry probe showed the window
  exactly fills the work area (2278×1266 physical). The screenshot helper was DPI-unaware and captured only the
  top-left quarter. Not a defect; the helper was replaced.

## Observations (not defects)

- Fresh installs browse with EasyList/EasyPrivacy dated **2026-10-10** (bundled in `assets/filters`, last changed in
  `c9f53dc`), and **Check lists automatically (daily)** is off by default (documented, README "Horizon Shield"). A new
  PC keeps 44-day-old lists until its owner presses **Check for list updates** or enables the daily check. Refreshing
  the bundled baseline is a separate owner decision (licence/provenance review in `assets/filters/PROVENANCE.json`).
  **Same day:** the owner asked for the refresh. The bundled lists are now `202611232117` in source (branch
  `claude/filter-baseline-2026-11-23`), and they reach fresh installs with the next release and kit. See HANDOFF.
- About shows the raw reason code `(UNKNOWN)` for an unreachable share. It is documented in INSTALL.md
  Troubleshooting and the rest of the message is clear.
- The private window opens exactly on top of the normal window.

## NOT RUN

YouTube canary (owner-gated), media/audio playback (the sandbox's audio was not checked), downloads, a real
higher-version update from the share inside the guest (share unreachable by design), Light theme, Strict mode,
the packaged native suite inside the guest, and anything needing the owner's hands. Hyper-V VMs were not used. The
sandbox gives a clean OS per run, and a VM adds nothing for this check.
