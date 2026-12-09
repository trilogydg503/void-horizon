"""BUG-147: the open-bug gate's blank-popup group (BUG-071) expected "Shell summary: 32 PASS", but tab rearrangement
(1dfb07e) added a 33rd shell stage, so a fully passing shell run was reported as FAIL and 15 groups never ran.

Run: python "tools\\patches\\BUG-147_open_bug_shell_marker.py"  (idempotent)
"""
from patchlib import apply

apply('BUG-147_open_bug_shell_marker', [
    ('test/open-bugs/plan.ts',
     "gate('blank-popup', ['BUG-071'], 'electron', 'shell/run', [], /Shell summary: 32 PASS/),",
     "gate('blank-popup', ['BUG-071'], 'electron', 'shell/run', [], /Shell summary: 33 PASS/),"),
])
