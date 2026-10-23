# Back up your VOID HORIZON profile — M12

A profile is the folder containing your browser settings, bookmarks, history,
saved normal tabs and website data. The backup makes a second copy so you have
the original state available if a future update or profile test goes wrong.

Your normal profile lives at `%APPDATA%\VOID HORIZON`. `%APPDATA%` means your
Windows account's roaming AppData folder. This is different from `C:\Void Horizon`,
which holds the project, and from the `release` folder containing the browser app.

## 1. Close the browser first

At a convenient stopping point, close every VOID HORIZON window, including private
windows. Let the browser finish saving and exiting. If you launched with `npm start`,
close that browser too. Leave other programs open if you like.

Copying a closed profile avoids copying files while Chromium is changing them.
The command below checks for a running packaged VOID HORIZON process and stops
with a message if one remains. It never terminates a process.

## 2. Open PowerShell

Right-click Windows Start and choose **Terminal**. Use a PowerShell tab. You do
not need **Run as administrator**, and you can run these commands from any folder.

Copy the entire block below, paste it into PowerShell, and press Enter:

```powershell
. {
  $vhProfile = Join-Path $env:APPDATA "VOID HORIZON"
  $vhBackup = Join-Path $env:USERPROFILE ("VOID HORIZON profile backup " + (Get-Date -Format "yyyyMMdd-HHmmssfff"))
  if (Get-Process -Name "VOID HORIZON" -ErrorAction SilentlyContinue) { throw "Close every VOID HORIZON window, wait for it to exit, then try again." }
  if (-not (Test-Path -LiteralPath $vhProfile -PathType Container)) { throw "The normal profile was not found. Check whether you have only used a test profile." }
  if (Test-Path -LiteralPath $vhBackup) { throw "That backup folder already exists. Run the block again to choose a new timestamp." }
  Copy-Item -LiteralPath $vhProfile -Destination $vhBackup -Recurse -ErrorAction Stop
  Write-Host "Backup created at: $vhBackup"
}
```

The block is wrapped in `. { ... }` on purpose. PowerShell often runs pasted text one
line at a time; the wrapper makes it wait for the closing `}` and run everything as
one unit, so a failed check really stops the copy (BUG-055). While pasting you may see
`>>` at the start of lines; that is PowerShell waiting for the rest of the block.

Wait until PowerShell finishes and prints **Backup created at:** followed by a path.
If it prints a copy error, the backup may be incomplete; do not count that run as
successful. Keep the original profile intact and resolve the reported error.

## 3. Find the backup

The backup is placed in your Windows user folder, beside folders such as Downloads
and Pictures. Its name starts with **VOID HORIZON profile backup**, followed by a
timestamp. Each run creates a separate folder so earlier backups stay available.

In the same PowerShell tab, this opens the new backup folder in File Explorer:

```powershell
Invoke-Item -LiteralPath $vhBackup
```

Check that it contains copied files and folders. Keep it intact and private: profile
data can include browsing history and website sign-in information. The destination
is local; these commands do not upload anything.

## What each command does

| Part | Meaning |
| --- | --- |
| `. { ... }` | Runs the lines as one unit in your current PowerShell tab, so a failed check stops everything after it and `$vhBackup` is still available for step 3. |
| `$vhProfile` | Remembers the existing normal-profile folder. It does not change it. |
| `$vhBackup` | Chooses a new folder inside your Windows user folder. |
| `Get-Date` | Adds the date/time to the backup name so backups have different names. |
| `Join-Path` | Joins folder names correctly, including names containing spaces. |
| The three `if` checks | Stop if the packaged browser is running, the source is missing or the destination already exists. |
| `Copy-Item` | Copies the profile and all its subfolders; it leaves the original in place. |
| `-LiteralPath` | Treats the profile path exactly as written. |
| `-Recurse` | Includes files inside nested folders. |
| `-ErrorAction Stop` | Stops on a copy error instead of printing a success message afterward. |
| `Invoke-Item` | Opens the completed backup folder in Explorer. |

The backup does not include the browser executable or files saved to Downloads.
Private windows use temporary in-memory sessions; this is a backup of the normal
profile, not a way to preserve private browsing. It is intended for recovery on this
PC/account; website sign-in data may not transfer to a different account or computer.

## 4. Continue M12 with your ordinary profile

After the backup finishes, launch the production browser normally:

```powershell
& "C:\Void Horizon\release\prerelease-2026-10-21\VOID HORIZON-win32-x64\VOID HORIZON.exe"
```

That is the current candidate (October 23). For the BUG-056/058 reopen check, use the
step-by-step blocks in `RC-CHECKLIST.md` → "Still to do (owner)" instead.

Do not add `--user-data-dir` for this check; that option selects a different profile.
Confirm that your normal bookmarks, history and Shield settings are still there,
and that saved tabs return. Restored tabs stay unloaded until you open them.
The backup folder stays separate; the browser continues using the original profile.

Making a backup alone does not complete M12: the reopen-and-check step does.
Nothing in these instructions restores or overwrites your profile. If recovery is
needed later, keep both folders and arrange a deliberate restore while the browser
is closed, rather than merging files into a running profile.
