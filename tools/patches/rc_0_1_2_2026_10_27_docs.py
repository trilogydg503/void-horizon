"""Point release docs at the gated rc-0-1-2-2026-10-27 candidate (BUG-114 Return) and state
precisely when Return exists: in the older version switched back *to*, from 0.1.2 on.

Run: python "tools\\patches\\rc_0_1_2_2026_10_27_docs.py"  (idempotent)
"""
from patchlib import apply

README_ANCHOR = '**October 27 — 0.1.1 candidate rebuilt and gated: `rc2-0-1-1-2026-10-27`.**'
README_NEW = (
    '**October 27 — 0.1.2 candidate gated: `rc-0-1-2-2026-10-27`** (supersedes 0.1.1 for\n'
    'signing). It adds BUG-114 **Return to <version>** after Use previous version. Clean install,\n'
    'audit 0, source **868/868**, native/package **20/20 groups** (unchanged rerun after a\n'
    'BUG-113 fixture stall), packaged **75/75**, E2E **6/6**, YouTube canary 5 PASS. Return\n'
    'appears only in a version that has it, so it can first be tried on a device after 0.1.3\n'
    '(roll back to 0.1.2). Do not test Use previous version on 0.1.2 with 0.1.0 as the previous\n'
    'version. See the [0.1.2 ledger](docs/RC-0-1-2-2026-10-27.md).\n'
    '\n'
    + README_ANCHOR
)
README_RETURN_OLD = (
    'the version you left; builds after 0.1.1 show **Return to X**, which re-verifies it first\n'
    '(BUG-114).'
)
README_RETURN_NEW = (
    'the version you left. If the version you switched back to is 0.1.2 or later, About shows\n'
    '**Return to X**, which re-verifies it first (BUG-114).'
)

RELEASE_ANCHOR = '**October 27 candidate (supersedes October 26 for signing):**'
RELEASE_NEW = (
    '**October 27, later — 0.1.2 candidate (supersedes 0.1.1 for signing):**\n'
    '`rc-0-1-2-2026-10-27`, adds BUG-114 Return after rollback. Source 868/868, native/package\n'
    '20/20 groups, packaged 75/75, E2E 6/6, canary 5 PASS. Ledger:\n'
    '[RC-0-1-2-2026-10-27.md](RC-0-1-2-2026-10-27.md).\n'
    '\n'
    + RELEASE_ANCHOR
)

UPDATES_OLD = (
    '(a mismatch is refused). Then **Restart** switches as for any update. A version that\n'
    '*failed to start* is never offered again. Copies at 0.1.1 or older lack the button; to\n'
)
UPDATES_NEW = (
    '(a mismatch is refused). Then **Restart** switches as for any update. A version that\n'
    '*failed to start* is never offered again. The button lives in the older version you\n'
    'switched back *to*, so it needs that version to be 0.1.2 or later. Note that an update\n'
    'keeps only the new and the updated-from folders, so "previous" is the version you updated\n'
    'from. Copies at 0.1.1 or older lack the button; to\n'
)

RC_ANCHOR = '**October 27 replacement candidate:** **rc2-0-1-1-2026-10-27**'
RC_NEW = (
    '**October 27, later — 0.1.2 candidate:** **rc-0-1-2-2026-10-27** (BUG-114 Return) supersedes\n'
    'rc2-0-1-1 for signing. Source **868/868**, native/package **20/20 groups**, package **75/75**,\n'
    'E2E **6/6**, canary **5 PASS**. [0.1.2 ledger](RC-0-1-2-2026-10-27.md).\n'
    '\n'
    + RC_ANCHOR
)

LEDGER_011_ANCHOR = '## Owner signing step\n'
LEDGER_011_NEW = (
    '**Superseded for signing** by [rc-0-1-2-2026-10-27](RC-0-1-2-2026-10-27.md) (BUG-114).\n'
    'The owner already published and installed this 0.1.1; the section below is history.\n'
    '\n'
    + LEDGER_011_ANCHOR
)

apply('rc_0_1_2_2026_10_27_docs', [
    ('README.md', README_ANCHOR, README_NEW),
    ('README.md', README_RETURN_OLD, README_RETURN_NEW),
    ('docs/RELEASE.md', RELEASE_ANCHOR, RELEASE_NEW),
    ('docs/UPDATES.md', UPDATES_OLD, UPDATES_NEW),
    ('docs/RC-CHECKLIST.md', RC_ANCHOR, RC_NEW),
    ('docs/RC-0-1-1-2026-10-27.md', LEDGER_011_ANCHOR, LEDGER_011_NEW),
])
