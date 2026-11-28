# Authenticated first installation (BUG-098)

An update share is a source of data, never the initial source of executable trust.
The trusted starter and the expected ZIP digest must come independently from the
trusted build PC/repository (for example a USB transfer). A digest or starter supplied
only by the same potentially compromised share provides no authentication.

The starter first copies the ZIP as bounded data into fresh local TEMP storage,
checks its independently supplied SHA-256, and only then extracts it. This authenticates
the installer, portable Node verifier/runtime, parser and pinned public key together.
The installer verifies Ed25519 over the exact manifest bytes before parsing them,
then uses a local verified snapshot for every bounded size/hash-checked file copy.
No browser profile, browser window or share-supplied program is opened during verification.

## Current replacement-key bootstrap — October 24

The owner replaced the signing key. Use **rekey-2026-10-24**, app version 0.1.0:

- ZIP: `release\rekey-2026-10-24\install-bootstrap.zip`.
- SHA-256 obtained on this trusted build PC:
  `b6f9c1a7635f16587951bfc4113682b4951bd087418169b300d4a86404c9fb16`.
- Pinned public-key fingerprint:
  `a317a26214a085990b259234d4ff907916a782a50e0e7271988d7528f8892038`.
- Package 74/74, installer/key-replacement 15/15, actual starter authentication/
  extraction and package/bootstrap key/source-byte comparisons PASS.

Older bootstraps and packages below still pin the old key; they cannot authenticate
releases signed by the replacement key. Obtain this new ZIP digest and the trusted
starter independently as described below. The owner has now published 0.1.0:
signature, all 78 files and build-PC UNC read access verify with this key.
Owner installation on this build PC is now complete: checks On, Desktop source
shortcut replaced and Start-menu shortcut created. Read-only metadata/EXE/ASAR/
shortcut checks PASS. Owner confirms the installed update check works and bookmarks/
saved tabs are present. Another device and real version upgrade/restart/rollback
remain NOT RUN.
Do not republish 0.1.0.

## Install kit: a device that cannot reach the share (BUG-105)

The installer used to read the release only from the share, so a device that could
not open `\\DESKTOP-HOME\VoidHorizonUpdates` failed with a raw `Resolve-Path` error.
An install kit is one folder carrying everything: a double-click launcher, the trusted
starter, a new authenticated bootstrap ZIP and a verified copy of the published release
(`updates\latest.json`, its signature and `releases\<version>`). The device installs
from the kit's copy and records the home share for later update checks.

**Current kit (built November 28, from the published 0.1.25):** `D:\VOID HORIZON Install Kit` on the owner's USB
stick (the stick's letter varies: `E:`, `F:`, now `D:`), from `rc-0-1-25-2026-11-28` (Electron 45.5.0, EasyList family
`202611232117`, uBlock filters `202611281629`). 79 files, 383.9 MiB release (423 MiB kit, 85 files), bootstrap SHA-256
`de6b099670d24e13ca9155899f898a6dd46940fe423e2368eaab2590c82d07c9`, key fingerprint `a317a262…2038`, later updates
`\\DESKTOP-HOME\VoidHorizonUpdates`. Read-only check on the stick PASS, 0 failures: starter equals source;
`latest.json` and signature equal the share's; ZIP digest in the launcher and README; README names 0.1.25; signature
PASS, only release folder 0.1.25, 79/79 files, none extra; the kit's own starter `-ExtractOnly` authenticated the
bootstrap (seven entries, `install.ps1` equals `scripts\install-from-share.ps1`). Clean-Windows install NOT RUN for
this kit. Not yet used on another PC. The 0.1.24 kit was renamed to `D:\VOID HORIZON Install Kit (0.1.24, replaced
2026-11-28)`, not deleted. [RC-0-1-25-2026-11-28.md](RC-0-1-25-2026-11-28.md).

**Previous kit (0.1.22, built November 23):** renamed on the stick to
`VOID HORIZON Install Kit (0.1.22, replaced 2026-11-24)`, not deleted; the owner decides. From `rc-0-1-22-2026-11-23` (Electron 45.4.1, bundled lists `202611232117`). 78 files,
381.5 MiB release (434.7 MB kit, 84 files), bootstrap SHA-256
`d071da3215bd0ef8aaa1976e54714b49ccbe0ea54d2af22604f96691d4ce6fa7`, key fingerprint `a317a262…2038`, later updates
`\\DESKTOP-HOME\VoidHorizonUpdates`. Read-only check on the stick PASS, 0 failures (same checks as below). **Clean-Windows
install PASS the same day** in Windows Sandbox: installed in 10 s, fixture ads blocked by server log, the new tab names
"EasyList 2026-11-23 (bundled)". Not yet used on another PC. [RC-0-1-22-2026-11-23.md](RC-0-1-22-2026-11-23.md).

**Previous kit (0.1.21, built November 19):** renamed on the stick to
`VOID HORIZON Install Kit (0.1.21, replaced 2026-11-23)`, not deleted; the owner decides.
From `rc-0-1-21-2026-11-19` (Electron 45.4.1). 78 files, 381.5 MiB
release (434.8 MB kit, 84 files), bootstrap SHA-256
`fe3f90d576ac7302e2a054968b9a00ea6c8e84706d9908985fecba9aba4294f5`, key fingerprint
`a317a262…2038`, later updates `\\DESKTOP-HOME\VoidHorizonUpdates`. Read-only check on the stick
PASS, 0 failures (all 78 files, manifest/signature equal to the share, starter equal to source, digest,
launcher line, `-ExtractOnly` authentication, installer bytes, seven bootstrap entries). Not yet used on another PC.
**Clean-Windows install PASS, November 23:** the stick (mounted as `F:`) was mapped read-only into Windows Sandbox,
and the kit's own launcher installed 0.1.21 there in 30 s. The installed copy launched, blocked fixture ads and reported
the unreachable share honestly. [VERIFY-SANDBOX-2026-11-23.md](VERIFY-SANDBOX-2026-11-23.md).

**Previous kit (0.1.20, built November 17):** renamed on the stick to
`E:\VOID HORIZON Install Kit (0.1.20, replaced 2026-11-19)`, not deleted; the owner decides. The
older 0.1.19 kit was no longer on the stick on November 19 (not removed by the agent).
From `rc-0-1-19-2026-11-16` (Electron 45.3.3). 78 files, 381.6 MiB
release (434.9 MB kit, 84 files), bootstrap SHA-256
`2e00ba0b99ab8aa7f68915837fe175e0989884af94ce3a6ab1a02e08d6281bfe`, key fingerprint
`a317a262…2038`, later updates `\\DESKTOP-HOME\VoidHorizonUpdates`. Read-only check on the stick
PASS (all 78 files, manifest/signature equal to the share, starter equal to source, digest,
`-ExtractOnly` authentication, installer bytes, seven bootstrap entries). Not yet used on another PC.

**Previous kit (0.1.18, built November 16 morning):** bootstrap SHA-256
`2bb4b000c36856c40d14b662be7d7d69c8abdc96ac6b3295a01b025bf0bd246d`; renamed on the stick to
`E:\VOID HORIZON Install Kit (0.1.18, replaced 2026-11-16)`, then deleted by the owner on 2026-11-16.

The two older kits below were **deleted from the stick on 2026-11-16 at the owner's request**; they are kept here as history.

**Previous kit (built November 13 from the published 0.1.17):** was
`E:\VOID HORIZON Install Kit (0.1.17, replaced 2026-11-16)`, from `rc-0-1-17-2026-11-13`
(Electron 45.3.2). 78 files, bootstrap SHA-256
`6bd0c87ab9687f465caa53e718e00c07b7ffd80d9e7c5aa51b0aa7ab5f7fb561`. Read-only check on the stick
PASS when built. Never used on another PC.

**Older kit (built November 7 from the published 0.1.13):** was
`E:\VOID HORIZON Install Kit (0.1.13, replaced 2026-11-13)`, from `rc-0-1-13-2026-11-04`. 78 files, 381.0 MiB release, bootstrap
SHA-256 `a15038710a3b1b78770bdccbd53f8a663e5f8d26e8b216bfa235a63c86cc9665`, key fingerprint
`a317a262…2038`, later updates `\\DESKTOP-HOME\VoidHorizonUpdates`. Read-only check on the
stick PASS (all 78 files, manifest/signature, starter, digest, `-ExtractOnly` authentication,
installer bytes). **Owner PASS November 7:** installed from it on the other PC; About shows
0.1.13 / Electron 45.2.2, the share, checks on, and a successful check at 11:15:56 local ("the
share offers 0.1.13"). A real higher-version update on that PC is still to come with the next
release. Owner walkthrough: [INSTALL.md](../INSTALL.md).
Building to a drive root needed the BUG-135 fix; older checkouts fail there.

**Oldest kit (built October 24 from the published 0.1.0):**
`release\rekey-2026-10-24\VOID HORIZON Install Kit` (84 files, 425.8 MiB).
Bootstrap SHA-256 `221dd7dc4cb5fd105e124d02e1fa998fe38dc29f78495c06baf49ddee725ee64`,
key fingerprint `a317a262…2038`, later updates `\\DESKTOP-HOME\VoidHorizonUpdates`.
Read-only check on the build PC PASS: kit starter authenticated and extracted the ZIP,
the bundled verifier accepted the signature, all 78 files match, installer and starter
bytes match source. **Owner PASS October 25:** installed from this kit on the second
PC (checks On, Desktop + Start-menu shortcuts, previous source-tree shortcut replaced)
and browsed with it. **Owner PASS October 26:** after the Windows network credential
flow, Explorer opened the share and installed About → Check now reported 0.1.0 up
to date (share offers 0.1.0), Electron 44.9.3, automatic checks On. Real higher-version
update/restart/rollback remains pending.

On the other device:

1. Copy the whole `VOID HORIZON Install Kit` folder to a USB stick on the build PC,
   then onto the other PC (or run it from the stick).
2. Double-click **`Install VOID HORIZON.cmd`** and answer its questions (install,
   automatic checks, replacing an existing shortcut). No administrator rights, Node
   or network connection are needed.

The same install from PowerShell, inside the kit folder:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File ".\start-install.ps1" -Archive ".\install-bootstrap.zip" -Sha256 "221dd7dc4cb5fd105e124d02e1fa998fe38dc29f78495c06baf49ddee725ee64" -Share ".\updates" -UpdateShare "\\DESKTOP-HOME\VoidHorizonUpdates"
```

If that PC cannot reach the share later either, the browser still works; **Check now**
in About reports that the share could not be used. Update it with a newer kit, or once
the share is reachable. To check reachability from that PC:
`Test-Path "\\DESKTOP-HOME\VoidHorizonUpdates\latest.json"`. Windows 11 refuses guest
access to shares, so the other PC may first need
`net use \\DESKTOP-HOME\VoidHorizonUpdates /user:DESKTOP-HOME\<build PC account>` (it
prompts for the password). Both PCs must also be on the same private network.

**Trust:** the kit is its own trust root because it carries the starter and the digest
together. It is trustworthy only because you built it on the build PC and carried it on
media you control. Never put a kit on the update share or run one taken from it.

Build a new kit after each publication (the output folder must not exist yet):

```powershell
npm run release:kit -- --build-label=rc-0-1-22-2026-11-23 --share="C:\VoidHorizonUpdates" --update-share="\\DESKTOP-HOME\VoidHorizonUpdates" --out="F:\VOID HORIZON Install Kit"
```

It reads only the published share, refuses a release not signed with the package's
key, re-hashes every copied file against the signed manifest, never overwrites a kit,
and never touches the private key. `install.ps1 -UpdateShare` and the starter's new
default `-Destination` (a fresh `%LOCALAPPDATA%\VoidHorizonBootstrap-<id>` folder) are
what make the one-click launcher possible. The older bootstrap ZIP above still works
for devices that can reach the share.

## Install on this build PC after publication (completed October 24)

Run from `C:\Void Horizon`. The starter and expected digest are already on the
trusted build PC; no transfer from the share is used to establish trust here.
The destination is unique; installation asks about automatic checks and shortcut
replacement. Existing owner choices are not inferred from the publication result.

```powershell
$bootstrap = Join-Path $env:LOCALAPPDATA ("VoidHorizonBootstrap-" + [guid]::NewGuid().ToString('N'))
powershell -NoProfile -ExecutionPolicy Bypass -File ".\scripts\start-install.ps1" `
  -Archive ".\release\rekey-2026-10-24\install-bootstrap.zip" `
  -Sha256 "b6f9c1a7635f16587951bfc4113682b4951bd087418169b300d4a86404c9fb16" `
  -Destination $bootstrap -Share "\\DESKTOP-HOME\VoidHorizonUpdates"
```

This command is retained for reference; the owner completed it on the build PC.
For another device, use the independent starter/digest transfer under New device
below. Do not rerun installation merely to check About or the current version.

## Build PC

After building/gating a production candidate, use that label and a new absolute ZIP path:

```powershell
npm run release:bootstrap -- --build-label=rekey-2026-10-24 --out="C:\Void Horizon\release\install-bootstrap-rekey-0-1-0.zip"
```

The builder refuses existing output. It takes the release public key from the selected
package and prints the ZIP's SHA-256 and the key fingerprint. It never reads the private
signing key and does not publish anything. Keep the printed SHA-256 independently
available on the new device. The ZIP itself can travel via the share or USB.

Transfer `scripts/start-install.ps1` from the trusted repository/build PC through an
independent trusted route, such as USB. The starter is the initial trusted code;
it cannot authenticate itself. Do not run a copy taken only from the untrusted share.
This is an explicit trust bootstrap, not Windows Authenticode signing.

The previous built/gated bootstrap is
`release\bug-fixes-final-2026-10-23\install-bootstrap.zip`.
SHA-256 obtained from this trusted build-PC run:
`0eff1056e69e5204a9e042e79badd5f9e111dd3d58376c8efcd49c11d32ab3ca`.
It passed actual authentication/extraction for inspection; real-package installation,
update and rollback passed with a disposable key/profile. Use this value through a
trusted channel; a copy supplied only by the share is not independent verification.
The application remains a local 0.1.0 candidate. Before publishing, inspect the live
share version; if 0.1.0 was already published, bump/build/gate a newer version instead
of overwriting it. Nothing was published or installed on an owner device here.

That ZIP and candidate predate BUG-101/102. Their installer refuses a share path ending
in a backslash (a mapped drive root such as `Z:\`), and their restart helper launch
breaks for a drive-root install. Its replacement at that time was the historical
candidate below; use the October 24 bootstrap above for the current key:

**Earlier bootstrap (includes BUG-101/102, previous key):**
`release\bug101-2026-10-23\install-bootstrap.zip`, SHA-256 from this trusted build-PC run
`c21da1fe9d0e9bcc14b2168b0343d17c2e8b77ab7c9b1e7f8cb11b56b75ea0b5`, pinned key
`8bdd7bddb7f3ddc139dcbfacd578a95d167ba4eb1e36171a8c788fa25eb0a6ea`. The fixed starter
authenticated and extracted it for inspection; its installer byte-matches source. Its app
package passed 74/74 and E2E 6/6. Transfer this digest independently, as above.

## New device

Copy the ZIP locally as data. Choose the actual trusted starter/ZIP paths, replace the
digest placeholder with the 64 hex digits obtained independently on the build PC, and
give the actual share path. No administrator rights or Node installation are needed:

```powershell
$trustedStarter = "C:\TrustedTransfer\start-install.ps1"
$archive = "C:\TrustedTransfer\install-bootstrap-rekey-0-1-0.zip"
$destination = Join-Path $env:LOCALAPPDATA ("VoidHorizonBootstrap-" + [guid]::NewGuid().ToString('N'))
powershell -NoProfile -ExecutionPolicy Bypass -File $trustedStarter -Archive $archive -Sha256 "REPLACE_WITH_64_HEX_DIGITS_FROM_TRUSTED_BUILD_PC" -Destination $destination -Share "\\DESKTOP-HOME\VoidHorizonUpdates"
```

The installer asks about installing, automatic checks, and replacing foreign shortcuts.
Existing app folders must match the verified release; real `current` folders are never
replaced. Profiles remain in `%APPDATA%\VOID HORIZON`. Node runs only from the authenticated
bundle, with ambient NODE_OPTIONS/NODE_PATH removed for that child and the trusted working
directory. Its 45-second verification timeout never changes an installation on failure.

For review without installation, the starter supports `-ExtractOnly` (omit `-Share`).
It still requires the independently trusted SHA-256. Destination must not exist and must
be local; expansion stages under TEMP and the final directory move must stay on that volume.
The authenticated directory remains for inspection or reuse. Removing it later does not
uninstall the browser or remove its profile.

The share-root `install.ps1` published by current tooling is a fail-closed instruction.
Never use that legacy command to establish trust. Old share scripts/packages are not
retroactively repaired; obtain the current trusted starter and bootstrap instead.

## Maintenance and key replacement

The ZIP includes a portable **Node 24.19.0 win-x64** verified against the official
`win-x64/node.exe` SHA-256, plus its complete license and bundled third-party notices.
The binary is copied from the build PC, never silently downloaded or installed. The
reviewed pin, license hash and source URLs live in `assets/update/bootstrap-node.json`.
The builder fails on a different Node binary/version or license. Review a new Node pin
explicitly when maintaining this installer; the browser's Electron pin is separate.

Primary sources: [official checksums](https://nodejs.org/download/release/v24.19.0/SHASUMS256.txt),
[Node verification API](https://nodejs.org/download/release/v24.19.0/docs/api/crypto.html#cryptoverifyalgorithm-data-key-signature-callback),
[complete license](https://github.com/nodejs/node/blob/v24.19.0/LICENSE).

A bootstrap may install future releases signed by its same pinned key. For an explicit
key replacement, generate the new key using the existing owner passphrase procedure,
build/gate a package containing its public key, and authenticate a new bootstrap via
the independent route. The old bootstrap refuses the new key. Reinstalling with the
new authenticated bootstrap keeps the profile and does not silently rotate trust.

## Evidence

`npm run test:install` uses disposable keys, fake packages and TEMP installs/shortcuts.
It covers altered bootstrap bytes, the original changed-exe/changed-hash/unchanged-key-
fingerprint attack, stranger/missing signatures, genuine installation/repair, bounded
copying, unsafe signed paths, aggregate limits and explicit key replacement. Fixture
executables are never launched. Real SMB, interactive prompts and owner devices remain
separate acceptance gates. Final commands/results are recorded in HANDOFF.
