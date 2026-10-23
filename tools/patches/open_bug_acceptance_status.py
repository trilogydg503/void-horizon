"""Record the owner's explicit BUG-041 attribution acceptance in gate metadata."""
from patchlib import apply

apply('BUG-041 owner acceptance', [
    ('test/open-bugs/plan.ts',
     "  { bug: 'BUG-041', status: 'PARTIAL', reason: 'Controlled activation loss and focus-emulation regression tested; original failure had no activation trace, so exact attribution remains uncertain.' },",
     "  { bug: 'BUG-041', status: 'CLOSED', reason: 'Owner accepted the controlled harness attribution on October 23. Exact historical activation was not captured; production focus behavior is unchanged.' },"),
])
