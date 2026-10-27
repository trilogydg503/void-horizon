"""Add the YouTube canary (Layer 1 + Layer 2) to the agent routines, the Electron
upgrade/filter maintenance steps and the release-candidate gate.

Run: python "tools\\patches\\youtube_canary_routines.py"  (idempotent)
"""
from patchlib import apply

CLAUDE_ROUTINE = (
    '## YouTube ad regression routine\n'
    '\n'
    '- Layer 1 runs in every `npm run test:unit` (`test/unit/youtube-coverage.test.ts`).\n'
    '  A failure names the YouTube case a list update lost. Treat it as a filter gap,\n'
    '  never as a reason to edit the case table to match a weaker list.\n'
    '- Layer 2 is on demand only:\n'
    '  `powershell -NoProfile -ExecutionPolicy Bypass -File ".\\tools\\canary\\Invoke-YouTubeCanary.ps1"`.\n'
    '  Run it before a release, after filter-list updates and in the test step of every\n'
    '  Electron runtime upgrade. It opens a visible muted window: warn the owner first.\n'
    '- The video list (`tools\\canary\\youtube-videos.txt`) is owner-gated. Never add,\n'
    '  replace or approve videos without the owner.\n'
    '- Label each recorded run automated, manual or owner-confirmed. INCONCLUSIVE is\n'
    '  never PASS, and PASS means "no ad seen in N plays", never "all ads blocked".\n'
    '- On FAIL, the script updates lists into the throwaway profile and reruns once.\n'
    '  A repeated FAIL becomes a Bug Tracker entry classified filter gap / upstream\n'
    '  unless the evidence shows our code, with the redacted JSON and screenshot.\n'
    '  Never weaken Shield or add a broad exception to make it pass.\n'
    '\n'
    '## Phase 0 — Foundation (greenfield start)\n'
)

RELEASE_ELECTRON_OLD = (
    '  `npm test` and these packaged checks. Specifically reverify BUG-004\'s internal\n'
    '  beforeunload completion marker and the experimental cookie switch.\n'
)
RELEASE_ELECTRON_NEW = RELEASE_ELECTRON_OLD + (
    '  Then run the live YouTube canary (`tools\\canary\\Invoke-YouTubeCanary.ps1`; the\n'
    '  player-data hook uses an experimental Electron API) and record its row in\n'
    '  [YOUTUBE-CANARY.md](YOUTUBE-CANARY.md).\n'
)
RELEASE_FILTER_OLD = (
    '  licensed texts and updated provenance. Run blocking/cosmetic/update/rollback\n'
    '  tests. App startup stays offline; scheduled filter checks require opt-in.\n'
)
RELEASE_FILTER_NEW = (
    '  licensed texts and updated provenance. Run blocking/cosmetic/update/rollback\n'
    '  tests, including the offline YouTube coverage check, then the live YouTube canary.\n'
    '  App startup stays offline; scheduled filter checks require opt-in.\n'
)

RC_ANCHOR = '| Personal stable sign-off |'
RC_ROW = (
    '| YouTube ad canary | Layer 1 (`npm run test:unit`) PASS on bundled and current downloaded lists; '
    'Layer 2 `tools\\canary\\Invoke-YouTubeCanary.ps1` on the candidate with the owner-approved list, '
    'row recorded in [YOUTUBE-CANARY.md](YOUTUBE-CANARY.md); FAIL handled per that page | '
    'See the run log in [YOUTUBE-CANARY.md](YOUTUBE-CANARY.md); INCONCLUSIVE is not PASS |\n'
    '| Personal stable sign-off |'
)

apply('youtube_canary_routines', [
    ('CLAUDE.md', '## Phase 0 — Foundation (greenfield start)\n', CLAUDE_ROUTINE),
    ('docs/RELEASE.md', RELEASE_ELECTRON_OLD, RELEASE_ELECTRON_NEW),
    ('docs/RELEASE.md', RELEASE_FILTER_OLD, RELEASE_FILTER_NEW),
    ('docs/RC-CHECKLIST.md', RC_ANCHOR, RC_ROW),
])
