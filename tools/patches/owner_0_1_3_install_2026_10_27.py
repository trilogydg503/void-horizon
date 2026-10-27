"""Record the owner's signed 0.1.2 -> 0.1.3 installed update (2026-10-27): BUG-116 device PASS,
device rollback 0.1.3 -> 0.1.2 PASS, and the way back through a plain check in un-reopened
0.1.2 (the predicted BUG-116 side effect), so BUG-114 Return is still not device-verified.

Run: python "tools\\patches\\owner_0_1_3_install_2026_10_27.py"  (idempotent)
"""
from patchlib import apply

RC_OLD = 'Second-device update remains NOT RUN |'
RC_NEW = (
    '**October 27, evening: owner published rc-0-1-3-2026-10-27; 0.1.2 → 0.1.3 (owner PASS: About at once '
    'showed the update line and Use previous version (0.1.2), BUG-116 verified; exe/asar match). Device '
    'rollback 0.1.3 → 0.1.2 PASS; back to 0.1.3 via Check now in un-reopened 0.1.2, so BUG-114 Return is '
    'still NOT RUN on the device.** Second-device update remains NOT RUN |'
)

LEDGER_OLD = (
    '- Signed publication and the installed update 0.1.2 → 0.1.3. The kept folders become app-0.1.2\n'
    '  and app-0.1.3; app-0.1.0 is removed.\n'
    '- **Device check of BUG-116:** right after Restart, About on 0.1.3 should show "Updated to\n'
    '  0.1.3 on … 0.1.2 is kept for Use previous version." and **Use previous version (0.1.2)**,\n'
    '  without closing and reopening.\n'
)
LEDGER_NEW = (
    '- ~~Signed publication and the installed update 0.1.2 → 0.1.3~~: **owner PASS 2026-10-27.**\n'
    '  Updated at 16:44:02 local; kept folders app-0.1.2 and app-0.1.3. Installed exe/asar\n'
    '  hashes equal the table above (read-only check after the final restart).\n'
    '- ~~Device check of BUG-116~~: **owner PASS.** Screenshot 16:44:09, 7 s after the update and\n'
    '  without a reopen: "Updated to 0.1.3 on 10/27/2026, 4:44:02 PM. 0.1.2 is kept for Use\n'
    '  previous version." and **Use previous version (0.1.2)**.\n'
    '- Device rollback 0.1.3 → 0.1.2: **owner PASS** (About 0.1.2 · Electron 45.0.0, 16:44:42).\n'
    '  The owner did not reopen 0.1.2. As predicted for builds without the BUG-116 fix, it showed\n'
    '  no Return, and a Check now at 16:44:46 downloaded and verified 0.1.3 again (16:44:50).\n'
    '  The owner restarted into it (helper `updated 0.1.3 (previous 0.1.2)` at 16:44:56). This\n'
    '  is the BUG-116 side effect observed on the device, and the reason the reopen step exists.\n'
)

BUG114_OLD = (
    '- **Device check of BUG-114** (now possible, because 0.1.2 has Return): Use previous version\n'
)
BUG114_NEW = (
    '- **Device check of BUG-114, still NOT RUN** (the October 27 attempt skipped the reopen and\n'
    '  returned through Check now instead). Possible, because 0.1.2 has Return: Use previous version\n'
)

README_OLD = 'switching back). See the [0.1.3 ledger](docs/RC-0-1-3-2026-10-27.md).\n'
README_NEW = (
    'switching back). See the [0.1.3 ledger](docs/RC-0-1-3-2026-10-27.md). **Owner installed it\n'
    'the same day** (0.1.2 → 0.1.3, hashes match). About showed the update line and the kept\n'
    '0.1.2 at once (BUG-116 verified). Rollback to 0.1.2 worked. Return was not exercised (0.1.2\n'
    'was not reopened).\n'
)

apply('owner_0_1_3_install_2026_10_27', [
    ('docs/RC-CHECKLIST.md', RC_OLD, RC_NEW),
    ('docs/RC-0-1-3-2026-10-27.md', LEDGER_OLD, LEDGER_NEW),
    ('docs/RC-0-1-3-2026-10-27.md', BUG114_OLD, BUG114_NEW),
    ('README.md', README_OLD, README_NEW),
])
