"""Point release docs at the gated rc-0-1-3-2026-10-27 candidate (BUG-116 fresh update state)
and the now-possible BUG-114 device check (0.1.3 -> previous 0.1.2 -> reopen -> Return).

Run: python "tools\\patches\\rc_0_1_3_2026_10_27_docs.py"  (idempotent)
"""
from patchlib import apply

README_ANCHOR = '**October 27 — 0.1.2 candidate gated: `rc-0-1-2-2026-10-27`** (supersedes 0.1.1 for\n'
README_NEW = (
    '**October 27 — 0.1.3 candidate gated: `rc-0-1-3-2026-10-27`** (supersedes 0.1.2 for\n'
    'signing). It adds BUG-116: right after an update or rollback, About shows the helper\'s\n'
    'result and the version actually kept, without a relaunch. Clean install, audit 0, source\n'
    '**870/870**, native/package **20/20 groups** (unchanged rerun after a BUG-113 fixture\n'
    'stall), packaged **75/75**, E2E **6/6**, YouTube canary 5 PASS. Updating 0.1.2 → 0.1.3 keeps\n'
    '0.1.2, which has Return, so BUG-114 can be checked on the device (reopen 0.1.2 once after\n'
    'switching back). See the [0.1.3 ledger](docs/RC-0-1-3-2026-10-27.md).\n'
    '\n'
    + README_ANCHOR
)

RELEASE_ANCHOR = '**October 27, later — 0.1.2 candidate (supersedes 0.1.1 for signing):**\n'
RELEASE_NEW = (
    '**October 27, evening — 0.1.3 candidate (supersedes 0.1.2 for signing):**\n'
    '`rc-0-1-3-2026-10-27`, adds BUG-116 fresh update state after a restart. Source 870/870,\n'
    'native/package 20/20 groups, packaged 75/75, E2E 6/6, canary 5 PASS. Ledger:\n'
    '[RC-0-1-3-2026-10-27.md](RC-0-1-3-2026-10-27.md).\n'
    '\n'
    + RELEASE_ANCHOR
)

RC_ANCHOR = '**October 27, later — 0.1.2 candidate:** **rc-0-1-2-2026-10-27** (BUG-114 Return) supersedes\n'
RC_NEW = (
    '**October 27, evening — 0.1.3 candidate:** **rc-0-1-3-2026-10-27** (BUG-116) supersedes\n'
    'rc-0-1-2 for signing. Source **870/870**, native/package **20/20 groups**, package **75/75**,\n'
    'E2E **6/6**, canary **5 PASS**. [0.1.3 ledger](RC-0-1-3-2026-10-27.md).\n'
    '\n'
    + RC_ANCHOR
)

LEDGER_012_ANCHOR = '## Owner signing step\n'
LEDGER_012_NEW = (
    '**Superseded for signing** by [rc-0-1-3-2026-10-27](RC-0-1-3-2026-10-27.md) (BUG-116).\n'
    'The owner already published and installed this 0.1.2; the section below is history.\n'
    '\n'
    + LEDGER_012_ANCHOR
)

apply('rc_0_1_3_2026_10_27_docs', [
    ('README.md', README_ANCHOR, README_NEW),
    ('docs/RELEASE.md', RELEASE_ANCHOR, RELEASE_NEW),
    ('docs/RC-CHECKLIST.md', RC_ANCHOR, RC_NEW),
    ('docs/RC-0-1-2-2026-10-27.md', LEDGER_012_ANCHOR, LEDGER_012_NEW),
])
