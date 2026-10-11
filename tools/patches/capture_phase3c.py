"""Capture the reviewed Phase 3c integration and docs against the clean starting HEAD.

New modules/tests and dependency lockfile are checked in directly. Replay refuses
partial/foreign versions of the existing files before writing any source/doc file.
"""
import json
import os
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BASE = '0741643'
FILES = ('package.json', 'src/main/bookmarks.ts', 'src/main/browser-shell.ts',
         'src/shared/browser.ts', 'src/ui/browser.ts', 'src/ui/browser.css',
         'src/ui/index.html', 'README.md', 'docs/ARCHITECTURE.md')
hunks = []
for relative in FILES:
    old = subprocess.check_output(['git', 'show', f'{BASE}:{relative}'], cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
    new = (ROOT / relative).read_text(encoding='utf-8').replace('\r\n', '\n')
    if old != new:
        hunks.append((relative, old, new))
target = ROOT / 'tools/patches/phase3c_import.json'
temporary = target.with_name(target.name + '.tmp')
temporary.write_bytes((json.dumps(hunks, ensure_ascii=False, indent=2) + '\n').encode('utf-8'))
os.replace(temporary, target)
print(f'Captured {len(hunks)} reviewed complete-file patches against {BASE}.')

replay = '\n'.join([
    '"""Replay the final reviewed Phase 3c integration against 0741643, or no-op.',
    '',
    'Includes BUG-023 and owner-facing docs. New modules/tests and the resolved',
    'lockfile are checked in directly. Complete-file anchors reject foreign edits.',
    '"""',
    'import json',
    'from pathlib import Path',
    'from patchlib import apply',
    "apply('phase3c_import', json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf-8')))",
    '',
])
script = ROOT / 'tools/patches/phase3c_import.py'
raw = script.read_bytes()
current = raw.decode('utf-8').replace('\r\n', '\n')
if current != replay:
    if not current.startswith('"""Phase 3c integration: exact prevalidated anchors, atomic writes and newline preservation."""'):
        raise RuntimeError('Replay script differs from the original integration or final wrapper; inspect before replacing it.')
    newline = '\r\n' if b'\r\n' in raw else '\n'
    temporary = script.with_name(script.name + '.tmp')
    temporary.write_bytes(replay.replace('\n', newline).encode('utf-8'))
    os.replace(temporary, script)
    print('Consolidated final replay wrapper.')
