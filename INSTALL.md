# Installing VOID HORIZON on another PC

This guide puts VOID HORIZON on a second Windows 11 PC and links that PC to the
update share on the main PC. After that, each time you publish a new version on the
main PC, the other PC finds it, checks it and offers to update.

No administrator rights, Node, GitHub or cloud account are needed on the other PC.
All commands are PowerShell. Replace `DESKTOP-HOME` with your main PC's name (run `hostname` there to see it);
the rest can be copied as it is.

## How it works

| | Main PC (host, `DESKTOP-HOME`) | Other PC |
| --- | --- | --- |
| Holds | The source code, the signing key and the update share `C:\VoidHorizonUpdates` | An installed copy in `%LOCALAPPDATA%\Programs\VOID HORIZON` |
| Shared as | `\\DESKTOP-HOME\VoidHorizonUpdates`, **read only** for other PCs | Reads that share, never writes to it |
| Updates | You publish a new version to the share | Checks the share 60 seconds after start, then every 6 hours, or when you click **Check now** |

Each update is signed with your own release key. The other PC refuses any update
that is not signed by that key, any file whose hash does not match, and any version
that is not newer than the one it has. An update never installs itself mid-session:
it waits until you choose **Restart to update**.

Bookmarks, history, saved tabs and settings stay on each PC
(`%APPDATA%\VOID HORIZON`). This is not sync. Updates do not touch them.

The steps, in order:

1. Check the share on the main PC (once).
2. Make an install kit on the main PC and copy it to a USB stick.
3. Connect the other PC to the share (once).
4. Install from the kit on the other PC.
5. Later: publish on the main PC, update on the other PC.

---

## 1. Main PC: check the update share (once)

The share already exists. To confirm it is still there:

```powershell
Get-SmbShare -Name "VoidHorizonUpdates"
Test-Path "\\DESKTOP-HOME\VoidHorizonUpdates\latest.json"
```

The first line should show the path `C:\VoidHorizonUpdates`; the second should print
`True`. To see which version the share is offering:

```powershell
(Get-Content -Raw "C:\VoidHorizonUpdates\latest.json" | ConvertFrom-Json).version
```

Things the main PC needs for other PCs to reach it:

- The network is set to **Private**, with **Network discovery** and **File and printer
  sharing** on (Settings → Network & internet → your connection → Network profile
  type → Private).
- Share permission is **Everyone: Read** only. Do not give Change or Full Control.
- The PC is **on and awake** when the other PC checks for updates. If it is off, the
  other PC keeps working and simply reports that the share could not be read.

If the share is ever missing, the one-time setup (administrator, done by you) is in
[docs/UPDATES.md → Owner setup](docs/UPDATES.md#owner-setup-u5-step-by-step), step 1.

## 2. Main PC: make an install kit

An install kit is one folder that holds everything needed to install: a double-click
launcher, the trusted starter, an authenticated bootstrap and a verified copy of the
release that is on the share right now. The other PC installs from the kit, so the
install works even before it can reach the share.

Run this in `C:\void horizon`, with a USB stick plugged in. Change `F:` to the stick's
drive letter (it has been both `E:` and `F:`). The kit folder must not exist yet; the tool never overwrites one.
Run it in **PowerShell**: Git Bash mangles the `\\DESKTOP-HOME` backslashes and the tool refuses the share.

```powershell
npm run release:kit -- --build-label=rc-0-1-22-2026-11-23 --share="C:\VoidHorizonUpdates" --update-share="\\DESKTOP-HOME\VoidHorizonUpdates" --out="F:\VOID HORIZON Install Kit"
```

Run it from the folder that holds that build label's `release\` package (for 0.1.22, the
main checkout `C:\Void Horizon`).
It prints the version (0.1.24 at the time of writing), the number of files, the
bootstrap SHA-256 and the release key fingerprint. The kit is a little over 400 MB
(the 0.1.24 release is 382 MiB plus a 33 MiB bootstrap). Building straight onto the root of
a USB stick works since BUG-135 was fixed (November 7). To replace an older kit, rename
it first (for example `VOID HORIZON Install Kit (0.1.22, replaced 2026-11-24)`).

**Current kit (built November 28, 2026):** `D:\VOID HORIZON Install Kit` on the owner's
USB stick (its drive letter changes between plugs). VOID HORIZON 0.1.25 (Electron 45.5.0, filter scripts and the
uBlock filters list), 79 files, bootstrap SHA-256 `de6b099670d24e13ca9155899f898a6dd46940fe423e2368eaab2590c82d07c9`,
key fingerprint `a317a262…2038`, later updates `\\DESKTOP-HOME\VoidHorizonUpdates`. Checked on the stick
after building: every file matches the signed release, the manifest and signature match
the share, and the kit's own starter authenticated its bootstrap. Not yet used on another PC or in Windows Sandbox
([ledger](docs/RC-0-1-25-2026-11-28.md)). The 0.1.24 kit beside it was renamed, not deleted.
The 0.1.22 kit is renamed aside on the stick (`VOID HORIZON Install Kit (0.1.22, replaced 2026-11-24)`) and kept; the
owner decides whether to delete it. The older 0.1.21 and 0.1.20 kits were no longer on the stick on November 24.
Build a new kit after the next release is published.

`--build-label` must be the package folder of the version on the share. For a later
release, use that release's label: it is the folder under `release\` named after the
version, for example `release\rc-0-1-14-<date>`, and it is recorded in the release
ledger `docs\RC-0-1-<n>-<date>.md`. If the label and the share do not match keys, the
tool refuses to make a kit.

The tool only reads the share, checks every copied file against the signed list and
never touches your signing key.

**Keep the kit under your control.** It is trusted because you made it on the main
PC and carried it on your own USB stick. Never put a kit on the update share, and
never run a kit that came from the share or from someone else.

> Older kit: `release\rekey-2026-10-24\VOID HORIZON Install Kit` still works, but it
> installs 0.1.0. The other PC would then need to update through the share before it
> has current fixes. A fresh kit is better.

## 3. Other PC: connect to the update share (once)

Do this before installing, so the installed copy can check for updates straight away.

1. Make sure both PCs are on the **same home network**, and that network is set to
   **Private** on the other PC too.
2. Press **Win+R**, type the path below **with both leading backslashes**, and press
   Enter:

   ```text
   \\DESKTOP-HOME\VoidHorizonUpdates
   ```

3. If Windows asks for credentials, enter a Windows account **on the main PC** and its
   password:
   - user name: `DESKTOP-HOME\<your main PC user name>`, or the Microsoft account email
     if you sign in to the main PC with one;
   - password: that account's **password**. A Windows Hello **PIN** does not work here.
   - Tick **Remember my credentials**, so the 6-hourly checks can read the share without
     asking again.
4. A folder with `latest.json`, `latest.json.sig`, `install.ps1` and `releases` opens.
   Close it. You do not need to copy anything from it, and you do **not** need to map a
   drive letter: VOID HORIZON uses the `\\DESKTOP-HOME\...` path directly.

To check from PowerShell on the other PC:

```powershell
Test-Path "\\DESKTOP-HOME\VoidHorizonUpdates\latest.json"
```

`True` means the share is reachable. If Explorer does not show a credentials box and
still refuses, this asks for the password and connects (put your main PC user name in
place of `<user>`):

```powershell
net use "\\DESKTOP-HOME\VoidHorizonUpdates" /user:"DESKTOP-HOME\<user>"
```

Do not turn off password-protected sharing or enable guest access to get past the
credentials box. Windows 11 refuses guest access to shares anyway.

Note: do this as the **same Windows user** that will run VOID HORIZON on the other PC.
Saved credentials belong to that user.

## 4. Other PC: install from the kit

1. Close any VOID HORIZON window that is already running on this PC.
2. Plug in the USB stick. Copy the whole `VOID HORIZON Install Kit` folder onto the PC
   (or run it straight from the stick).
3. Double-click **`Install VOID HORIZON.cmd`**.
4. Answer the questions:

   | Question | Answer |
   | --- | --- |
   | `Install VOID HORIZON?` | **Y** (or Enter) |
   | `Check \\DESKTOP-HOME\VoidHorizonUpdates for VOID HORIZON updates automatically? ...` | **Y** (or Enter) for automatic checks. **N** means you only update with **Check now**. |
   | `Replace the existing shortcut ...?` | Only shown if a `VOID HORIZON` shortcut already exists. **Y** if it is an old VOID HORIZON shortcut you want pointing at this install. The old one is backed up, not deleted. |

5. When it finishes it prints `Installed VOID HORIZON <version>` and whether automatic
   checks are on.

The installer verifies the signed release before it copies anything, checks every
file's size and SHA-256, and puts shortcuts on the Desktop and in the Start menu. The
shortcuts point at `...\VOID HORIZON\current\VOID HORIZON.exe`, so a taskbar pin keeps
working after every update.

The same install from PowerShell, run inside the kit folder, is printed in the kit's
`README.txt` (it includes that kit's own SHA-256).

If Windows shows an "unknown publisher" or SmartScreen warning: the app is not signed
with a paid certificate. Continue only if this is the kit you made yourself in step 2.

### Check it worked

Open VOID HORIZON from the Desktop or Start-menu shortcut, then click the
**VOID HORIZON** label in the toolbar to open **About**. It should show:

- `Version 0.1.13 · Electron 45.2.2` (or whatever version the kit had);
- `Update share: \\DESKTOP-HOME\VoidHorizonUpdates`;
- a **Check now** button. Click it; it should say the installed version is up to date.

If About says the copy was **not installed from a share**, you opened a different copy
(for example from a `release` folder). Use the Desktop or Start-menu shortcut.

## 5. Later: publishing and updating

### On the main PC

When a new version is built and has passed its gates, you publish it to the share and
type your signing-key passphrase:

```powershell
npm run release:publish -- --build-label=<new label> --share="C:\VoidHorizonUpdates"
```

The exact command for each release is in its release ledger (`docs\RC-0-1-<n>-<date>.md`).
Publishing refuses a version that is not newer than the one on the share and never
overwrites an older release.

### On the other PC

Nothing to run. Within 6 hours of the next check (or straight away with **About → Check
now**):

1. It downloads and verifies the new version in the background. Browsing, audio and
   video carry on as normal.
2. The toolbar label changes to **VOID HORIZON · Update ready**.
3. When it suits you, open About and click **Restart to update to <version>**. If a
   tab is playing audio, it asks first. Your tabs come back after the restart.

If the new version fails to start within 60 seconds, the PC switches back to the
previous version by itself.

**Going back:** About → **Use previous version (<version>)** switches to the version you
updated from (it is kept on disk). About then offers **Return to <version>** to move
forward again. Automatic checks do not re-download a version you switched away from.

Updating on the main PC itself works the same way, because its installed copy also
reads the share.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| About: `The update share could not be read (UNKNOWN)` | Open `\\DESKTOP-HOME\VoidHorizonUpdates` in Explorer (step 3). If Windows asks for credentials, enter them, tick Remember, then click **Check now** again. Check the main PC is on and awake. |
| Explorer: "Windows cannot access \\DESKTOP-HOME\..." | Both PCs on the same network, both set to **Private**, file sharing on at the main PC. Check you typed both leading backslashes. Try `ping DESKTOP-HOME`. |
| VOID HORIZON installed, but Windows says it was blocked (Smart App Control, or "An Application Control policy has blocked this file") | That PC has **Smart App Control** on (Windows Security → App & browser control). It blocks programs without a Windows code-signing certificate, and VOID HORIZON has none (BUG-150). Install kits made after December 13, 2026 (evening) warn about this before installing. There is no exception for one app. Turning it off lowers protection for the whole PC, and Windows may not let you turn it back on, so decide that per PC. |
| Installer: `Close every VOID HORIZON window started from the install folder, then run this again.` | Close VOID HORIZON (check the taskbar and system tray) and double-click the installer again. |
| Installer reports `app-<version> is already installed and matches` | Nothing is wrong: it only repaired the shortcuts and the `current` link. |
| `npm run release:kit` says the kit folder already exists | Pick a new `--out` folder, or delete the old kit folder on the stick yourself first. |
| About: not installed from a share | You opened a copy outside the install. Use the Desktop/Start shortcut. |
| Updates never appear | About → automatic checks may be off; use **Check now**. Make sure a newer version was actually published (step 1 shows the share's version). |

If the other PC can never reach the share, the browser still works. Update it by
making a fresh kit on the main PC (step 2) and running it again (step 4); this keeps
your bookmarks and settings.

## Removing it from a PC

Close every VOID HORIZON window first (check the taskbar and system tray). Then either:

- **Settings → Apps → Installed apps → VOID HORIZON → Uninstall.** Installs made with a kit
  from December 18, 2026 or later are listed there. Older installs get the entry the next
  time you run a newer kit's `Install VOID HORIZON.cmd` (it repairs, nothing is re-copied).
- **The install kit:** double-click `Uninstall VOID HORIZON.cmd`. Use this on a PC whose
  install is broken or has no Settings entry yet.

Either way it lists what it will remove and asks first (Enter means no). It removes:

- the Desktop and Start menu shortcuts that open VOID HORIZON (other shortcuts stay);
- the versions in `%LOCALAPPDATA%\Programs\VOID HORIZON`, the `current` link, the update
  settings and logs, and the folder itself once it is empty;
- the Settings entry and the bootstrap folders that earlier kit installs left in
  `%LOCALAPPDATA%` (about 80 MB each).

It keeps anything else you put in the install folder, and shortcuts to other programs that
the installer once set aside (it asks about those). It refuses, removing nothing, while
VOID HORIZON is running or an update restart is still under way.

Your **profile** (bookmarks, history, saved sign-ins, settings) is in `%APPDATA%\VOID HORIZON`.
It is kept unless you answer **y** to "Also delete your profile?". Installing again later
reuses a kept profile. A taskbar pin stays; right-click it and choose **Unpin from taskbar**.

From PowerShell, the same as the Settings entry:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "$env:LOCALAPPDATA\Programs\VOID HORIZON\uninstall.ps1"
```

## More detail

- [docs/UPDATES.md](docs/UPDATES.md) — update design, trust model, rollback rules.
- [docs/INSTALL-BOOTSTRAP.md](docs/INSTALL-BOOTSTRAP.md) — the authenticated bootstrap,
  the install kit and installing without a kit.
- [README.md](README.md) — features, limits and the current release.
