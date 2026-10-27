"""Point release docs at the gated rc2-0-1-1-2026-10-27 candidate (BUG-112 app fix);
mark electron45-final-2026-10-26 superseded for signing.

Run: python "tools\\patches\\rc_0_1_1_2026_10_27_docs.py"  (idempotent)
"""
from patchlib import apply

LEDGER = '[candidate ledger](docs/RC-0-1-1-2026-10-27.md)'

README_OLD = '**October 26 — Electron 45 candidate gated.**'
README_NEW = (
    '**October 27 — 0.1.1 candidate rebuilt and gated: `rc2-0-1-1-2026-10-27`.** It replaces\n'
    'the October 26 candidate for signing because BUG-112 changed application code (a window\n'
    'closed during startup now quits normally). Clean install, typecheck/lint, audit (0),\n'
    'source **867/867**, native/package **20/20 groups**, packaged **75/75**, update/rollback\n'
    'E2E **6/6** and the YouTube canary (5 PASS) all pass. OS clipboard on the candidate, signed\n'
    'publication and owner device checks remain NOT RUN. A first remaining-bug run hit the\n'
    'file-lock fixture timeout again (BUG-113, test fixture). See the ' + LEDGER + '.\n'
    '\n'
    '**October 26 — Electron 45 candidate gated.**'
)

RELEASE_OLD = '**October 26 runtime migration (supersedes the wait below):**'
RELEASE_NEW = (
    '**October 27 candidate (supersedes October 26 for signing):** `rc2-0-1-1-2026-10-27`,\n'
    'app 0.1.1 / Electron 45.0.0, adds the BUG-112 startup-close fix. Source 867/867,\n'
    'native/package 20/20 groups, packaged 75/75, E2E 6/6, YouTube canary 5 PASS. Hashes,\n'
    'commands and NOT RUN items: [RC-0-1-1-2026-10-27.md](RC-0-1-1-2026-10-27.md).\n'
    '\n'
    '**October 26 runtime migration (supersedes the wait below):**'
)

UPDATES_OLD = (
    'package 75/75 and TEMP real-package update/restart/rollback 6/6. Use the final\n'
    '`electron45-final-2026-10-26` label for owner signing; no new home-share release\n'
    'or owner installation has been made by the agent.\n'
)
UPDATES_NEW = (
    'package 75/75 and TEMP real-package update/restart/rollback 6/6. That label is now\n'
    'superseded: sign `rc2-0-1-1-2026-10-27` instead (BUG-112 fix; October 27 gates in\n'
    '[RC-0-1-1-2026-10-27.md](RC-0-1-1-2026-10-27.md)). No new home-share release or owner\n'
    'installation has been made by the agent.\n'
)

RC_OLD = (
    'supersede the earlier runtime-wait step in the\n'
    '[morning evidence](VERIFY-OPEN-BUGS-2026-10-26.md).\n'
)
RC_NEW = RC_OLD + (
    '\n'
    '**October 27 replacement candidate:** **rc2-0-1-1-2026-10-27** (app code `16b22f1`, BUG-112\n'
    'startup-close fix) supersedes electron45-final-2026-10-26 for signing. Clean install,\n'
    'audit 0, source **867/867**, native/package **20/20 groups**, package **75/75**, TEMP\n'
    'E2E **6/6**, YouTube canary **5 PASS**. OS clipboard on the candidate, signed delivery\n'
    'and the owner matrix remain NOT RUN. [Candidate ledger](RC-0-1-1-2026-10-27.md).\n'
)

E45_OLD = 'Next owner signing step, after reviewing this exact candidate:\n'
E45_NEW = (
    '**Superseded October 27:** sign `rc2-0-1-1-2026-10-27` instead, which adds the BUG-112\n'
    'fix ([candidate ledger](RC-0-1-1-2026-10-27.md)). The command below is kept as history.\n'
    '\n'
    'Next owner signing step, after reviewing this exact candidate:\n'
)

apply('rc_0_1_1_2026_10_27_docs', [
    ('README.md', README_OLD, README_NEW),
    ('docs/RELEASE.md', RELEASE_OLD, RELEASE_NEW),
    ('docs/UPDATES.md', UPDATES_OLD, UPDATES_NEW),
    ('docs/RC-CHECKLIST.md', RC_OLD, RC_NEW),
    ('docs/ELECTRON45-2026-10-26.md', E45_OLD, E45_NEW),
])
