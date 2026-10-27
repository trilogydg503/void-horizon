"""Record the owner's signed 0.1.0 -> 0.1.2 installed update (2026-10-27) and BUG-116 (About
offers a previous version the helper removes seconds later) in the release checklist, the
candidate ledger and README.

Run: python "tools\\patches\\owner_0_1_2_install_2026_10_27.py"  (idempotent)
"""
from patchlib import apply

RC_OLD = 'Device rollback (Use previous version) and second-device update remain NOT RUN |'
RC_NEW = (
    '**October 27, later: owner published rc-0-1-2-2026-10-27; the installed copy updated 0.1.0 → 0.1.2 '
    '(owner PASS: About shows 0.1.2 · Electron 45.0.0; installed exe/asar match the candidate). About '
    'offered Use previous version (0.1.1) although the helper removed app-0.1.1 a second later: BUG-116.** '
    'Second-device update remains NOT RUN |'
)

LEDGER_OLD = (
    '- Signed publication and installed update to 0.1.2. On the owner\'s PC the installed copy is\n'
    '  0.1.0 after the rollback test, so the update goes 0.1.0 → 0.1.2. Its recorded rolled-back\n'
    '  0.1.1 is not 0.1.2, so nothing is skipped. The helper keeps only the new and the\n'
    '  updated-from versions, so the kept `app-0.1.1` is removed and Use previous version will\n'
    '  offer **0.1.0**.\n'
)
LEDGER_NEW = (
    '- ~~Signed publication and installed update to 0.1.2~~: **owner PASS 2026-10-27.** The\n'
    '  owner published this label; the installed 0.1.0 updated to 0.1.2 at 15:58:55 local\n'
    '  (helper result `updated 0.1.2 (previous 0.1.0)`, then `removed app-0.1.1`). `current` →\n'
    '  `app-0.1.2`; kept folders are app-0.1.0 and app-0.1.2. Installed `VOID HORIZON.exe` and\n'
    '  `app.asar` hashes equal the table above. Owner screenshot 15:59:01: About shows 0.1.2 ·\n'
    '  Electron 45.0.0 and automatic checks on.\n'
    '- **New: BUG-116.** That same About offered **Use previous version (0.1.1)**. The updater\n'
    '  reads the kept folders and the helper result once, at startup, before it reports that it\n'
    '  started. The helper writes its result and removes app-0.1.1 only after that report. So\n'
    '  About names a removed folder and lacks the "Updated to 0.1.2" line until the next launch,\n'
    '  when it offers 0.1.0. Choosing it now would close the browser and the helper would refuse\n'
    '  (folder missing) without restarting it. Not destructive, but do not use it.\n'
)

STEP_OLD = (
    '2. **Do not** use **Use previous version (0.1.0)** on this release. 0.1.0 has no Return\n'
    '   button, so you would be stuck on 0.1.0 again. The Return button can first be tried after\n'
    '   the next release (0.1.3 → previous 0.1.2 → Return).\n'
)
STEP_NEW = (
    '2. **Do not** use **Use previous version** on this release. Until the next launch About\n'
    '   wrongly shows 0.1.1 (BUG-116); after it, 0.1.0. Neither has a Return button, so you would\n'
    '   be stuck on an older version again. Return can first be tried after the next release\n'
    '   (0.1.3 → previous 0.1.2 → Return); because of BUG-116, close and reopen VOID HORIZON\n'
    '   after switching back before looking for Return.\n'
)

README_OLD = 'version. See the [0.1.2 ledger](docs/RC-0-1-2-2026-10-27.md).\n'
README_NEW = (
    'version. See the [0.1.2 ledger](docs/RC-0-1-2-2026-10-27.md). **Owner installed it the same\n'
    'day** (0.1.0 → 0.1.2, hashes match). New BUG-116: right after an update, About can name a\n'
    'previous version the helper has just removed; it is correct after the next launch.\n'
)

apply('owner_0_1_2_install_2026_10_27', [
    ('docs/RC-CHECKLIST.md', RC_OLD, RC_NEW),
    ('docs/RC-0-1-2-2026-10-27.md', LEDGER_OLD, LEDGER_NEW),
    ('docs/RC-0-1-2-2026-10-27.md', STEP_OLD, STEP_NEW),
    ('README.md', README_OLD, README_NEW),
])
