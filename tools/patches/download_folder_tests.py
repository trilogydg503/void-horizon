"""Migrate existing expected writes to schema 6; retain genuine older-schema fixtures."""
from patchlib import ROOT, apply

hunks = []
for relative in ['test/unit/preferences.test.ts', 'test/unit/list-selection.test.ts',
                 'test/unit/cookie-preference.test.ts', 'test/preferences/run.ts', 'test/save-as/run.ts']:
    text = (ROOT / relative).read_text(encoding='utf-8')
    # Whole assertion lines are unique anchors. Older input fixtures remain unchanged.
    for line in text.splitlines():
        if 'assert.deepEqual(' in line and 'blockThirdPartyCookies:' in line and 'downloadFolder:' not in line:
            assert line.endswith(' });'), (relative, line)
            new = line.replace('schema: 5', 'schema: 6').replace(' });', ', downloadFolder: null });')
            hunks.append((relative, line, new))
    for line in text.splitlines():
        if 'const future = JSON.stringify({ schema: 6,' in line:
            hunks.append((relative, line, line.replace('schema: 6', 'schema: 7')))
    for old, new in [('newer VOID HORIZON \\(schema 6\\)', 'newer VOID HORIZON \\(schema 7\\)'),
                     ('the first save writes schema 5', 'the first save writes schema 6'),
                     ('the change saves schema 5', 'the change saves schema 6'),
                     ('saves schema 5 and updates', 'saves schema 6 and updates')]:
        if old in text:
            hunks.append((relative, old, new))
apply('download folder expected writes', hunks)
