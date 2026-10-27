"""BUG-112 follow-up: the shell suite now has 30 checks (BUG-112 regression), so the
remaining-bug runner's blank-popup gate must require the fresh 30-check completion marker.

Run: python "tools\\patches\\BUG-112_open_bug_shell_marker.py"  (idempotent)
"""
from patchlib import apply

apply('BUG-112_open_bug_shell_marker', [
    ('test/open-bugs/plan.ts',
     "gate('blank-popup', ['BUG-071'], 'electron', 'shell/run', [], /Shell summary: 29 PASS/),",
     "gate('blank-popup', ['BUG-071'], 'electron', 'shell/run', [], /Shell summary: 30 PASS/),"),
])
