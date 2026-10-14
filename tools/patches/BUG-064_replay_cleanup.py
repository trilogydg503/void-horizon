"""Remove only a duplicated test block inserted by replaying a parent after child edits."""
import sys
from patchlib import ROOT, apply

relative = 'test/packaged/native.ts'
text = (ROOT / relative).read_text(encoding='utf-8')
marker = "    stage = 'BUG-064 packaged locked replacement';"
count = text.count(marker)
if count == 1:
    print('BUG-064 replay cleanup: 0 changes, one test block')
    sys.exit(0)
assert count == 2, f'Expected only the observed duplicate, found {count}'
second = text.index(marker, text.index(marker) + len(marker))
end = text.index("    stage = 'packaged web Retry';", second)
apply('BUG-064 replay cleanup', [(relative, text[second:end], '')])
