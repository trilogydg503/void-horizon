"""Guard five historical patch scripts that silently re-insert code on replay.

A 2026-10-21 replay of every script in a clean clone (Python 3.15.1 and 3.14.7,
identical results) found that these scripts no longer see their own text intact,
because later patches extended it, while their anchors still exist once. Replaying
them re-inserted blocks: a duplicate `onContents` key and a second TextEditing in
browser-shell.ts (BUG-089), duplicate package.json script keys and a second
`test:share` in the chain, and two duplicated accessibility checks.

patchlib gains `already_applied(name, markers)`: when every marker the script once
added is still present, the script reports that and exits 0 without writing.
"""
from patchlib import apply

GUARD_IMPORT = 'from patchlib import already_applied, apply\n'


def guard(script, name, markers):
    lines = ''.join(f'    ({path!r}, {marker!r}),\n' for path, marker in markers)
    return (f'tools/patches/{script}', 'from patchlib import apply\n',
            f'{GUARD_IMPORT}\nalready_applied({name!r}, [\n{lines}])\n')


apply('replay guards 2026-10-21', [
    ('tools/patches/patchlib.py', '\n\ndef apply(name, hunks):\n',
     '\n\ndef already_applied(name, markers):\n'
     '    """Exit 0 when every (relative path, marker) is present: later patches extended this one."""\n'
     '    for relative, marker in markers:\n'
     "        if marker not in (ROOT / relative).read_bytes().decode('utf-8'):\n"
     '            return\n'
     "    print(f'{name}: already present (extended by later patches); nothing written')\n"
     '    sys.exit(0)\n'
     '\n\ndef apply(name, hunks):\n'),
    guard('BUG-089_text_editing.py', 'BUG-089 native text editing', [
        ('src/main/browser-shell.ts', 'this.editing = new TextEditing('),
        ('src/main/tabs.ts', 'this.options.onContents?.(contents);'),
    ]),
    guard('BUG-040_saved_permission_review.py', 'BUG-040 saved permission review', [
        ('src/main/permissions.ts', 'revoke(top: string, origin: string, kind: PermissionKind): void {'),
        ('test/accessibility/run.ts', '// BUG-040: the saved-Allow list revokes by keyboard'),
    ]),
    guard('permission_accessibility.py', 'Permission accessibility', [
        ('test/accessibility/run.ts', 'Site permissions summary and choices support keyboard grant/revoke'),
    ]),
    guard('phase3g_performance.py', 'phase3g_performance', [
        ('test/fixtures/server.ts', "import { perfFrame, perfPage } from './perf-page';"),
        ('package.json', '"bench:runtime": "electron out/test/perf/run.js"'),
    ]),
    guard('share-02_test_chain.py', 'share test chain', [
        ('package.json', '"test:share": "electron out/test/share/run.js"'),
        ('package.json', 'npm run test:share &&'),
    ]),
])
