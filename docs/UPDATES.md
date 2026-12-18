# App updates from a home network share — design

Owner decisions (2026-10-23): VOID HORIZON is a personal browser installed on the
owner's own devices. Updates live on a **Windows share on the home network** (no
GitHub, no cloud, no hosted service) and are verified with **our own Ed25519
signing key** (no paid certificate). Profiles stay per device; this is not sync.

Status: **U1–U4 done** (signing/manifest module, release scripts, first-install
script, in-app updater with About panel, restart helper, end-to-end on real packages;
automated tests only). **U5 (your share, key and devices) is in progress**: the owner key
and 0.1.0 candidate exist. October 24 read-only `Get-SmbShare` confirms
`VoidHorizonUpdates` at `C:\VoidHorizonUpdates`; the owner has now published 0.1.0.
Its replacement-key signature and all 78 files (411,710,708 bytes) verify against
the tested package. Build-PC UNC access and owner installation on this PC PASS;
owner also confirms the installed update check works and bookmarks/saved tabs are
present. Second-device installation/browsing has owner PASS October 25; share
access and the installed current-version check have owner PASS October 26 after
the Windows credential flow. Real higher-version update/restart/rollback remains
NOT RUN. The SMB share grants
Everyone Read (no Change/Full Control).
The owner replaced the signing key on October 24. The current package and bootstrap
are **rekey-2026-10-24**, fingerprint
`a317a26214a085990b259234d4ff907916a782a50e0e7271988d7528f8892038`.
Units 277/277, installer/key-replacement 15/15, fresh package 74/74 and authenticated
bootstrap inspection PASS. Older packages/bootstraps still pin the previous key.
The app implements signed update checks/downloads and explicit restart/rollback for a
share installation. BUG-096/097 harden startup recovery and bounded copying in source;
older candidates retain their original code. **BUG-098 is verified fixed:** an
independently authenticated bootstrap verifies signatures
before installation changes. Use [INSTALL-BOOTSTRAP.md](INSTALL-BOOTSTRAP.md);
fingerprint display alone is not authentication. The trusted starter and ZIP digest
must come independently from the trusted build PC/repository.

Ordered-fix acceptance: **830/830 source**, **74/74 fresh packaged**, **6/6 real-package
authenticated-bootstrap/update/rollback E2E**, typecheck/lint/build PASS. Real OS clipboard
and owner SMB/device/manual gates NOT RUN. BUG-098/099 and test-harness BUG-100 are closed;
BUG-065 remains Investigating and BUG-021 upstream Blocked. Current artifact/evidence:
[VERIFY-BUG098-099.md](VERIFY-BUG098-099.md).

Earlier October 23 independent updater review: BUG-096 launch-exception recovery and BUG-097
bounded copies are fixed (`839ddf9`; test assertion follow-up `306a720`). Full source
**821/821 PASS** with OS clipboard NOT RUN; fresh `updater-audit-2026-10-23` package
**73/73**, real-package update/rollback E2E **6/6**. BUG-098 first-install authentication
remains Open; BUG-099 slow-file idle/progress behavior is Investigating with no timed
reproduction yet. [Audit and limits](AUDIT-UPDATER-2026-10-23.md).

## Trust model

| Threat | Answer |
| --- | --- |
| Someone on the LAN, or malware on another PC, writes files to the share | Every update is refused unless `latest.json` carries a valid signature from the owner's private key. Every file is checked against the SHA-256 listed in that signed manifest. |
| An old, correctly signed release is put back on the share (downgrade) | The app refuses any version that is not strictly newer than the installed one. Rollback is only a local, explicit owner action. |
| A file is corrupted in transit or the share disappears mid-copy | The copy goes to a fresh staging folder; size and hash must match exactly before it is used. A failure leaves the installed version untouched. |
| The share is offline or slow (laptop away from home) | Share access runs in a separate, killable utility process with a timeout; browsing, profile writes and Shield never wait for it. |
| The private key is stolen | It is stored encrypted with a passphrase the owner types for each publish. Recovery: make a new key and reinstall each device manually (documented below). |
| The very first install on a new device | Independently trusted start-install.ps1 verifies the bootstrap ZIP's independently obtained SHA-256 before extraction/execution. That authenticates the runtime, verifier, installer and key together. The installer then verifies the signed manifest before parsing/copying. The starter itself is a trust root obtained from the trusted build PC/repository, never only from the share. See INSTALL-BOOTSTRAP.md. |

There is no Windows Authenticode signature, so Windows may still show an
"unknown publisher" warning the first time the installer is run from the share.
Updated files are copied by the app itself, so they carry no download mark and do
not trigger SmartScreen.

## Pieces

### On the build PC (this repository)

- `npm run release:keygen` — creates the Ed25519 key pair once. The private key is
  written as passphrase-encrypted PKCS#8 PEM to
  `%APPDATA%\VOID HORIZON Release Signing\release-signing-key.pem`, outside the
  repository and outside every browser profile. The public key goes to
  `assets/update/release-public-key.pem`, is committed, and is bundled into the app.
  The fingerprint (SHA-256 of the public key) is printed for comparison.
- `npm run release:publish -- --build-label=<label> --share=<share path>` — takes an
  existing, already-verified package folder, refuses a version that is not newer
  than the share's current `latest.json`, copies it to `releases\<version>\` on the
  share (never overwriting), hashes the copied files, writes `latest.json` and
  `latest.json.sig` to temporary names and renames them into place last.
- The owner bumps `package.json` `version` for each release (first installable
  release: **0.1.0**). Labels stay for local candidate folders.

### On the share

```
\\<build PC>\VoidHorizonUpdates\
  latest.json            signed manifest (UTF-8 JSON, at most 1 MiB)
  latest.json.sig        base64 Ed25519 signature over the exact bytes of latest.json
  install.ps1            legacy command refusal; never use share code to establish trust
  install-bootstrap.zip  optional data transfer; digest must be obtained independently
  releases\0.1.0\...     complete app folders, one per version; older ones kept
```

`latest.json`: `schema` 1, `product` `"void-horizon"`, `platform` `"win32-x64"`,
`version` (semver), `publishedAt`, `electron`, `keyFingerprint`, and `files`:
`{ path, size, sha256 }` for every file in the app folder. Paths are relative,
forward-slash, no `..`, no drive or `:`, unique ignoring case; at most 5,000 files,
each at most 1 GiB, total at most 4 GiB.

Share permissions (owner, once): other devices get **Read** only; only the build PC's
own account writes, locally. Agents never change sharing or firewall settings.

### On each device

```
%LOCALAPPDATA%\Programs\VOID HORIZON\
  install.json           { schema, share, checks } written by the installer
  current\               directory junction to the active app-<version> folder
  app-0.1.0\             previous version, kept for rollback
  app-0.1.1\             active version
```

Desktop and Start-menu shortcuts point at `current\VOID HORIZON.exe`, so taskbar pins
survive updates. Junctions need no administrator rights. The browser profile stays
`%APPDATA%\VOID HORIZON`, unchanged by installs and updates. A package started from
anywhere else (the repository `release` folder, the Desktop source launcher) has no
`install.json` and shows updates as "not installed from a share", never a working
switch.

## Update flow

1. **Check** (only if `install.json` `checks` is true, which the installer asks the
   owner about): 60 seconds after startup, then every 6 hours, plus a manual
   **Check now**. A utility process reads `latest.json` + `.sig` with a 30-second
   timeout, verifies the signature with the bundled public key *before* parsing JSON,
   validates every field, and compares versions.
2. **Download**: into `staging-<random>\` under the install root, after a free-space
   check. A file whose path and SHA-256 match one in the active version is copied
   locally (after re-hashing it); everything else is read from the share. Each file's
   size and hash must match; only manifest-listed files are copied and missing files fail.
   Excess bytes are rejected during streaming before they can be written; local reuse
   is rehashed as copied too. The finished folder is
   renamed to `app-<version>\`. Nothing about the running browser changes.
   An `app-<version>\` that already exists is re-hashed; if any file differs or is
   missing (changed on disk, half deleted) it is set aside as a `staging-` folder and
   the release is copied again (BUG-157; 0.1.33 and older refused instead).
   Actual copy/hash chunks report activity with 250 ms IPC throttling; slow active files
   no longer look idle (BUG-099). The 60-second inactivity deadline remains and still
   kills stalled workers. Production does not use the shortened internal test deadline.
3. **Ready**: the toolbar and the Updates panel say "Version X is ready. Restart to
   finish." The browser never restarts on its own. Audio is King: if a tab is playing,
   **Restart now** first says so and asks for confirmation.
4. **Swap**: on the owner's Restart, the app starts the helper
   `resources\update-helper.ps1` *from the new, verified folder*, then quits through
   the normal path (beforeunload, saved session, private cleanup). The helper waits
   for that process to exit, repoints the `current` junction, starts the new version
   and writes the result to `install.json`. If the new version does not report a
   successful start within 60 seconds, or Windows throws while switching/launching,
   the helper restores `current` and relaunches the previous version. A recovery
   failure is reported without claiming the install was unchanged (BUG-096).

   **Handshake (BUG-156, from 0.1.34).** The app starts the helper *before* it closes
   its windows and passes a one-time `-Token`. The helper takes its lock, checks the
   version, writes `update-helper-ready.json` and waits. The app quits only after it
   sees that report (20 seconds). If no report arrives, the browser stays open and About
   says the update helper could not start (security software may have stopped the hidden
   Windows PowerShell); the app writes `update-helper-cancel.json` so a late helper stands
   down. As the app really quits (`will-quit`) it writes `update-go.json`; the helper
   switches only when that note carries its token, so a page that stayed open or a
   cancelled restart changes nothing. A go note still there at the next start (no helper
   running, older than 5 seconds) means the helper stopped as the browser closed; the
   app records a failed result, so About says the restart did not finish. A helper
   script without the handshake (0.1.33 and older, for example the update *to* 0.1.34
   run by 0.1.33) is still started at `will-quit`, as before.

   **Opening VOID HORIZON during a restart (BUG-156, from 0.1.35).**
   - While a restart helper holds `update-helper.lock`, a launch by hand (shortcut, taskbar) exits at once, before it
     takes the instance lock or opens anything. The new version's window appears by itself a moment later.
   - The helper starts each version with `--void-horizon-restart`, so its own starts are never turned away.
   - The quitting browser ignores a launch forwarded to it while it is restarting, since a new window would stop the
     quit.
   - If the version the helper started exits by handing over to a VOID HORIZON window that is already open, the helper
     waits for that window's start report instead of reverting.
5. **Cleanup**: keep the active and previous versions; remove older `app-*` and stale
   `staging-*` folders.

Rollback (owner, explicit): Updates panel → **Use previous version**, which runs the
same helper towards the kept folder. Older builds already treat newer profile schema
files as read-only, so a rollback cannot silently rewrite newer data.

The helper writes its result and removes old folders only after the started version reports
its start. From 0.1.3 the started version reads both again once the helper has reported
(and before Check now, Return and Use previous version), and Use previous version re-checks
the folder after its question, so it never closes the browser for a removed version
(BUG-116). In 0.1.2 and older, About shows the pre-update state until the next launch.

Return after a rollback (BUG-114, builds after 0.1.1): automatic checks never download a
version you switched back from. About shows **Return to <version>**. After a confirmation
it reads the share's signed release again and re-hashes every file of the kept folder
(a mismatch was refused up to 0.1.33; from 0.1.34 the folder is copied again from
the share, BUG-157). Then **Restart** switches as for any update. A version that
*failed to start* is never offered again. The button lives in the older version you
switched back *to*, so it needs that version to be 0.1.2 or later. Note that an update
keeps only the new and the updated-from folders, so "previous" is the version you updated
from. Copies at 0.1.1 or older lack the button; to
return there without a newer release, close VOID HORIZON and rerun the authenticated
bootstrap installer (it verifies the kept folder against the signed release and only
re-points `current`).

## First install on another device

Use the [authenticated bootstrap procedure](INSTALL-BOOTSTRAP.md). The trusted
starter and expected ZIP SHA-256 must come independently from the trusted build
PC/repository; the ZIP can travel as data over the share. No administrator rights
or Node installation are needed. The portable verifier checks Ed25519 before
manifest parsing or install changes, and copies use a verified local snapshot.

A device that cannot reach the share installs from a USB **install kit**
(`npm run release:kit`, BUG-105): `install.ps1 -Share` reads the kit's verified copy,
and `-UpdateShare` records the home share in `install.json` for later checks. See
[INSTALL-BOOTSTRAP.md → Install kit](INSTALL-BOOTSTRAP.md).

The share-root `install.ps1` is now a refusal directing users to that procedure;
never execute untrusted share scripts to establish trust. Old scripts/packages
are not retroactively fixed. The original substitution attack is refused by the
new bootstrap, while real installs/repair/key replacement are fixture-tested.

## Losing or replacing the key

Back up `release-signing-key.pem` and its passphrase somewhere offline (a USB stick).
Without them no new update is accepted. To replace a key: `npm run release:keygen --
--replace`, rebuild, publish, then authenticate a new bootstrap and reinstall on each device; installed apps
will refuse updates signed by the new key until reinstalled, by design.

## Milestones

| # | Deliverable | Exit evidence |
| --- | --- | --- |
| U1 | Manifest/signature module, keygen and publish scripts | **Done 2026-10-23.** `src/main/update/manifest.ts`, `scripts/release-{common,keygen,publish}.mjs`. `test/unit/update-manifest.test.ts` (7) and `release-scripts.test.ts` (1, real scripts on a TEMP share with a fake package): tampered byte, stranger key, wrong fingerprint, downgrade/equal version, traversal/device/stream/case/directory-collision paths, oversize, wrong passphrase, mismatched bundled key, tampered share manifest. The hidden terminal passphrase prompt is NOT RUN (no TTY in automation; piped input is tested) |
| U2 | Install script, junction layout, shortcuts | **Done 2026-10-23.** `scripts/install-from-share.ps1` (published as `install.ps1`). `npm run test:install` 7/7 (also in `npm test`): real keygen/publish/install into TEMP; hash-checked copy, `current` junction, `install.json`, Desktop/Start shortcuts that keep the `current\` path (probed: Windows expands only 8.3 names, not the junction), repair rerun, foreign shortcut kept, tampered file and `../` path refused with nothing left behind, real `current` folder never replaced, 0.1.1 keeps 0.1.0. Interactive prompts and a real `\\PC\share` path: NOT RUN (owner, U5) |
| U3 | In-app check/download/verify, Updates panel, restart and helper swap, rollback | **Done 2026-10-23.** `src/main/update/{install-config,share-ops,share-worker,app-updater,setup}.ts`, `scripts/update-helper.ps1` (packaged as `resources\update-helper.ps1`), About panel on the brand label. Units: install detection/config/results/commands (5), share ops (3, incl. same-length tamper, stranger key, publish-race retry, reuse of identical local files). `test:update-helper` 6/6 (real helper, compiled stand-in exe: update, early-exit revert, hang revert, rollback, browser not closing, missing version). `test:app-update` 7/7 (real shell, real utility process, playing audio never reloads/stops, tamper refused, opt-in automatic check, Not now changes nothing, private window warning and no updater, helper handed over once at will-quit). Accessibility 90/90 with the About panel. Mutation checks: hash, signature and `process.noAsar` removals each fail tests. Found in development: Electron's asar fs layer hides `app.asar` from the utility process unless `process.noAsar` is set. Real Restart into a packaged build: U4 |
| U4 | End-to-end on packages | **Done 2026-10-23.** `npm run test:e2e-update` **6/6** (not in `npm test`; builds two packages): real production packages 0.1.0/0.1.1 built into TEMP with a throwaway key, real publish + install.ps1, the installed packaged app's own utility process downloads and verifies 0.1.1 (app.asar included), Restart path via the product's `launchHelper` + window close, same TEMP profile, rollback. Found and fixed **BUG-095** (detached PowerShell never ran the helper). Restarts keep an explicit `--user-data-dir`. Full `npm test` 816 PASS with clipboard NOT RUN (before the BUG-095 fix; updater suites rerun after it). Package gate: see HANDOFF |
| U5 | Owner setup | Owner creates the share and key, publishes, installs on a second device, updates it |

The owner authorized Electron **45.0.0** on October 26, superseding the earlier
point-release wait. The prepared **0.1.1** candidate must pass fresh gates before
signed delivery to each device as an ordinary update. See the
[migration ledger](ELECTRON45-2026-10-26.md). Actual-device restart/rollback remains
an owner acceptance step; TEMP E2E evidence has its own scope.
Final October 26 automated gates PASS: source 853/853, native/package 20/20 groups,
package 75/75 and TEMP real-package update/restart/rollback 6/6. That label is now
superseded: sign `rc2-0-1-1-2026-10-27` instead (BUG-112 fix; October 27 gates in
[RC-0-1-1-2026-10-27.md](RC-0-1-1-2026-10-27.md)). No new home-share release or owner
installation has been made by the agent.

## Owner setup (U5), step by step

Steps marked **you** need your passphrase or administrator rights; an agent never types a
passphrase or changes Windows sharing. Everything else an agent can do and verify.

1. **You — create the share on the build PC** (administrator, once). Make the folder:
   ```powershell
   New-Item -ItemType Directory -Force -Path "C:\VoidHorizonUpdates" | Out-Null
   ```
   In File Explorer: right-click `C:\VoidHorizonUpdates` → Properties → Sharing → Advanced
   Sharing → tick **Share this folder**, share name `VoidHorizonUpdates` → Permissions →
   leave **Everyone: Read** only (untick Change and Full Control) → OK. Your network must be
   set to **Private** with file sharing on. The share path is then:
   ```powershell
   "\\$env:COMPUTERNAME\VoidHorizonUpdates"
   ```
2. **You — make the release key** (once), from `C:\Void Horizon`:
   ```powershell
   npm run release:keygen
   ```
   Type a passphrase of at least 12 characters twice. Copy the printed **Key fingerprint**
   somewhere you can read it on your other devices. Back up
   `%APPDATA%\VOID HORIZON Release Signing\release-signing-key.pem` and the passphrase to a
   USB stick.
3. **Agent** — commit `assets/update/release-public-key.pem`, set `package.json` version to
   0.1.0, build and gate the package (`release\release-0-1-0`). **Done 2026-10-23:** key
   fingerprint `8bdd7bddb7f3ddc139dcbfacd578a95d167ba4eb1e36171a8c788fa25eb0a6ea` (read back
   from the package's app.asar), package gate 73/73, exe SHA-256
   `E75DBB7BD095F5EC6933FB5D96A806A8E0311E5F081614ABA6FF49D111B1F219`.
   **Replacement-key rebuild, October 24:** `rekey-2026-10-24`, version 0.1.0,
   package 74/74; new fingerprint above, current hashes in [RELEASE.md](RELEASE.md).
4. **You — publish the current verified package** (type the passphrase).
   **Done October 24:** the owner published `rekey-2026-10-24` as 0.1.0 with the
   replacement key. Signature, all 78 release files and build-PC UNC access PASS.
   Do not rerun the example for 0.1.0; it is retained for reference. Next: step 5.
   The `release-0-1-0` build in step 3 is historical and predates BUG-098/101/102.
   Use **rekey-2026-10-24**, including the matching bootstrap in
   [INSTALL-BOOTSTRAP.md](INSTALL-BOOTSTRAP.md). First inspect the actual share's
   version. If 0.1.0 already exists, stop: an agent must bump, build and gate a newer
   version and its bootstrap. Never overwrite an existing version or delete the
   share's manifest to get past the publisher's signature/version checks.
   For an empty share, publish the verified 0.1.0 candidate from the build PC to its
   local backing folder. Device access stays read-only through the UNC share:
   ```powershell
   npm run release:publish -- --build-label=rekey-2026-10-24 --share="C:\VoidHorizonUpdates"
   ```
5. **Install on each device with the authenticated bootstrap**, including this one
   if you want it to update too: follow [INSTALL-BOOTSTRAP.md](INSTALL-BOOTSTRAP.md).
   **Done on the build PC October 24:** owner accepted installation, automatic
   checks On and Desktop shortcut replacement. Read-only install lookup confirms
   0.1.0, the UNC share, checks enabled and current -> app-0.1.0; EXE/ASAR match the
   tested package, Desktop/Start shortcuts target current. Owner subsequently
   confirmed the update check works and bookmarks/saved tabs are present. This
   accepts that first-launch/check/restore flow on this PC. **October 25: second-device
   installation/browsing is owner PASS via the USB kit.** **October 26: share access
   and installed About → Check now are owner PASS**, 0.1.0 current, share offers
   0.1.0, automatic checks On. A real higher-version upgrade/restart/rollback remains NOT RUN.
   Obtain the trusted starter and expected ZIP digest independently from this build PC.
   The legacy command executing install.ps1 directly on the share is no longer supported.
   The installer asks before replacing an existing Desktop **VOID HORIZON** shortcut.
   The owner chose Yes on this PC, so it now launches the installed copy through
   current. Choose No on another installation if you want to retain a foreign shortcut.
6. **Later releases** — an agent bumps the version and builds/gates `release-<x-y-z>`;
   you run step 4 with that label. Each device shows **VOID HORIZON · Update ready**;
   choose **Restart to update** when convenient.

### When the second PC asks for network credentials

Open the configured UNC path in Explorer, including both leading backslashes.
Enter an authorized Windows account on the share host and its password in the
Windows Security dialog; a Windows Hello PIN is not that account password.
Choosing **Remember my credentials** stores the choice in Windows for later access.
Then retry About → **Check now** under the same Windows user. Keep credentials out
of browser settings and shared logs. Do not disable password protection or guest
access policy to bypass authentication.

October 26 owner evidence: initial installed check reported a share-read `UNKNOWN`
error; Explorer reached the Windows credential dialog after correcting a Run entry
that omitted the UNC prefix. The owner subsequently showed the share contents and
the installed app's successful 0.1.0 current-version check. No network/firewall/account
setting was changed by the agent. Saved-credential persistence across sign-out/reboot
and an unattended six-hour check were not separately observed.

November 1 second-PC follow-up: owner photo `PXL_20261102_014938576.jpg`
(filename UTC; About shows November 1 17:49 local) shows installed 0.1.8 /
Electron 45.0.0, configured `\\DESKTOP-HOME\VoidHorizonUpdates`, checks enabled,
and `The update share could not be read (UNKNOWN)`; no download/update is established.
The code reports this at metadata file open, before signature/version checks.
The host's local and UNC paths independently verify signed 0.1.10, all 78 files
match the candidate, the SMB share exists and the server service is running.
The primary PC's installed current now targets app-0.1.10 and its EXE/ASAR hashes
match that candidate. These host checks do not establish remote access from PC 2.
No new application defect or specific network/authentication cause is established.

Next on **the second PC**: open `\\DESKTOP-HOME\VoidHorizonUpdates` in Explorer
using Win+R. If Windows requests credentials, authenticate in Windows using the
authorized host account, then retry **About → Check now** under the same Windows
user. If Explorer fails, retain its exact error text/code. If the folder opens
but the app still fails, confirm `latest.json` is readable there before escalating
to a bounded updater-process check. No account, firewall or sharing policy changes
have been made. The older October 26 recovery is a lead, not this run's diagnosis.

**November 1 outcome — owner manual PASS:** the second PC showed a Windows
credentials prompt. After the owner completed Windows authentication and retried,
they confirmed the update fully completed (0.1.8 → published 0.1.10). This resolves
the current share-access/update incident without an application patch or weakened
sharing policy. The original reason authentication was needed again is unknown.
No remote file-hash check, remote rollback, full behavior acceptance or saved-
credential persistence across sign-out/reboot was independently verified.
