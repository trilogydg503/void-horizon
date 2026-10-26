r"""BUG-065: record the owner's October 26 acceptance in the open-bug gate plan.

The single 2026-10-13 failure shows a beforeunload prompt, Leave and destruction of
the fixture tab during arm(), with no harness close call. Every product route to
that signature is TabManager.closeTab, reached only from the tab-strip close
button/middle click, Ctrl+W or a window close; none runs on a timer. No
recurrence in 80 dedicated runs or any later full-source run. The owner accepted it on October 26 without a proven
cause. The ten-run lifecycle gate stays as a regression guard.
"""
from patchlib import apply

hunks = [
    ('test/open-bugs/plan.ts',
     "  { bug: 'BUG-065', status: 'INVESTIGATING', reason: 'Stress passes cannot identify the historical destroyed-tab cause; failures retain lifecycle evidence.' },\n",
     "  { bug: 'BUG-065', status: 'CLOSED', reason: 'Owner accepted on October 26 without a proven cause. The single failure matches an external close (tab close input or window close); no product route closes a tab unprompted. The lifecycle gate and close-source tracing remain.' },\n"),
]

apply('BUG-065 owner disposition', hunks)
