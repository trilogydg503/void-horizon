"""Record the owner's signed 0.1.0 -> 0.1.1 installed update (2026-10-27) in the release
checklist and the candidate ledger. Rollback on the device is still pending.

Run: python "tools\\patches\\owner_0_1_1_install_2026_10_27.py"  (idempotent)
"""
from patchlib import apply

RC_OLD = 'automatic checks On. Real version upgrade/restart/rollback remains NOT RUN |'
RC_NEW = (
    'automatic checks On. **October 27: owner published rc2-0-1-1-2026-10-27; the installed copy '
    'updated 0.1.0 → 0.1.1 and restarted via the helper (owner PASS: About shows 0.1.1 · Electron 45.0.0, '
    '0.1.0 kept; installed exe/asar match the candidate; bookmark completion works, BUG-108 closed).** '
    'Device rollback (Use previous version) and second-device update remain NOT RUN |'
)

LEDGER_OLD = (
    '- Signed publication, actual-device update from installed 0.1.0 / Electron 44.9.3,\n'
    '  explicit restart, saved-state preservation and rollback (closes BUG-108 when completion\n'
    '  works in the installed copy).\n'
)
LEDGER_NEW = (
    '- ~~Signed publication, actual-device update and restart~~: **owner PASS 2026-10-27.**\n'
    '  The owner published this label; the installed 0.1.0 / Electron 44.9.3 updated to 0.1.1\n'
    '  at 12:46:22 local (helper result `updated 0.1.1 (previous 0.1.0)`). Installed\n'
    '  `VOID HORIZON.exe` and `app.asar` hashes equal the table above. Bookmark completion\n'
    '  works in the installed copy (owner screenshot), so BUG-108 is closed. The About panel\n'
    '  (owner screenshot 12:47:44) shows 0.1.1 · Electron 45.0.0, the update time, 0.1.0 kept\n'
    '  for Use previous version, and automatic checks on. Still NOT RUN:\n'
    '  saved-state confirmation after the update, playback, and device rollback.\n'
)

apply('owner_0_1_1_install_2026_10_27', [
    ('docs/RC-CHECKLIST.md', RC_OLD, RC_NEW),
    ('docs/RC-0-1-1-2026-10-27.md', LEDGER_OLD, LEDGER_NEW),
])
