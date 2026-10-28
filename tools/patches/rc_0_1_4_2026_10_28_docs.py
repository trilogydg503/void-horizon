"""Point release docs at the gated rc-0-1-4-2026-10-28 candidate (Download image / Copy image).

Run: python "tools\\patches\\rc_0_1_4_2026_10_28_docs.py"  (idempotent)
"""
from patchlib import apply

README_OLD = (
    'the name gets the right extension (an extensionless JPEG URL saves as `photo.jpg`). Units\n'
    '297/297, text-editing 15/15, downloads 15/15, shell 30/30. The installed 0.1.3 does not have it\n'
    'until the next release (0.1.4).\n'
)
README_NEW = (
    'the name gets the right extension (an extensionless JPEG URL saves as `photo.jpg`). It ships in\n'
    '**0.1.4 candidate `rc-0-1-4-2026-10-28`**: clean install, audit 0, source **875/875**,\n'
    'native/package **20/20 groups**, packaged **78/78**, E2E **6/6**, YouTube canary 5 PASS. See\n'
    'the [0.1.4 ledger](docs/RC-0-1-4-2026-10-28.md). The installed 0.1.3 gets it after you sign\n'
    'and publish the candidate.\n'
)
README_TITLE_OLD = '**October 28 — Download image / Copy image (source only, not yet in an installed release).**\n'
README_TITLE_NEW = '**October 28 — Download image / Copy image; 0.1.4 candidate gated.**\n'

RELEASE_ANCHOR = '**October 27, evening — 0.1.3 candidate (supersedes 0.1.2 for signing):**\n'
RELEASE_NEW = (
    '**October 28 — 0.1.4 candidate (supersedes 0.1.3 for signing):**\n'
    '`rc-0-1-4-2026-10-28`, adds Download image / Copy image. Source 875/875, native/package\n'
    '20/20 groups, packaged 78/78, E2E 6/6, canary 5 PASS. Ledger:\n'
    '[RC-0-1-4-2026-10-28.md](RC-0-1-4-2026-10-28.md).\n'
    '\n'
    + RELEASE_ANCHOR
)

RC_ANCHOR = '**October 27, evening — 0.1.3 candidate:** **rc-0-1-3-2026-10-27** (BUG-116) supersedes\n'
RC_NEW = (
    '**October 28 — 0.1.4 candidate:** **rc-0-1-4-2026-10-28** (Download image / Copy image)\n'
    'supersedes rc-0-1-3 for signing. Source **875/875**, native/package **20/20 groups**, package\n'
    '**78/78**, E2E **6/6**, canary **5 PASS**. [0.1.4 ledger](RC-0-1-4-2026-10-28.md).\n'
    '\n'
    + RC_ANCHOR
)

LEDGER_013_ANCHOR = '## Owner signing step\n'
LEDGER_013_NEW = (
    '**Superseded for signing** by [rc-0-1-4-2026-10-28](RC-0-1-4-2026-10-28.md) (Download image).\n'
    'The owner already published and installed this 0.1.3; the section below is history.\n'
    '\n'
    + LEDGER_013_ANCHOR
)

apply('rc_0_1_4_2026_10_28_docs', [
    ('README.md', README_OLD, README_NEW),
    ('README.md', README_TITLE_OLD, README_TITLE_NEW),
    ('docs/RELEASE.md', RELEASE_ANCHOR, RELEASE_NEW),
    ('docs/RC-CHECKLIST.md', RC_ANCHOR, RC_NEW),
    ('docs/RC-0-1-3-2026-10-27.md', LEDGER_013_ANCHOR, LEDGER_013_NEW),
])
