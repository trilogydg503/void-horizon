"""Record the owner's device verification of BUG-114 Return (2026-10-27, 0.1.3 -> 0.1.2 ->
reopen -> Return to 0.1.3 -> Restart) in the release checklist, the 0.1.3 ledger and README.

Run: python "tools\\patches\\owner_bug114_return_2026_10_27.py"  (idempotent)
"""
from patchlib import apply

RC_OLD = 'back to 0.1.3 via Check now in un-reopened 0.1.2, so BUG-114 Return is still NOT RUN on the device.**'
RC_NEW = (
    'back to 0.1.3 via Check now in un-reopened 0.1.2. Second attempt with the reopen: 0.1.2 showed Return to 0.1.3, '
    'confirmed, and the helper restarted into 0.1.3 (BUG-114 owner PASS, closed).**'
)

LEDGER_OLD = (
    '- **Device check of BUG-114, still NOT RUN** (the October 27 attempt skipped the reopen and\n'
    '  returned through Check now instead). Possible, because 0.1.2 has Return: Use previous version\n'
)
LEDGER_NEW = (
    '- ~~Device check of BUG-114~~: **owner PASS 2026-10-27, second attempt.** Switched back to\n'
    '  0.1.2 at 16:49:36, reopened. About showed "You switched back from 0.1.3 to 0.1.2 …" and\n'
    '  **Return to 0.1.3**; the owner confirmed (screenshot 16:50:09). The helper ran in update\n'
    '  mode at 16:50:16, `updated 0.1.3 (previous 0.1.2)`. Installed exe/asar equal the table\n'
    '  above, and app-0.1.2 is kept. In reopened 0.1.2 a plain check skips 0.1.3, so the ready\n'
    '  update came from Return. The first attempt skipped the reopen and returned through\n'
    '  Check now. The steps as written: Use previous version\n'
)

README_OLD = (
    '0.1.2 at once (BUG-116 verified). Rollback to 0.1.2 worked. Return was not exercised (0.1.2\n'
    'was not reopened).\n'
)
README_NEW = (
    '0.1.2 at once (BUG-116 verified). Rollback to 0.1.2 worked. After reopening 0.1.2, **Return\n'
    'to 0.1.3** brought it back to 0.1.3 (BUG-114 verified).\n'
)

apply('owner_bug114_return_2026_10_27', [
    ('docs/RC-CHECKLIST.md', RC_OLD, RC_NEW),
    ('docs/RC-0-1-3-2026-10-27.md', LEDGER_OLD, LEDGER_NEW),
    ('README.md', README_OLD, README_NEW),
])
