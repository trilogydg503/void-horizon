"""Consolidate this milestone's edits against the Phase 0 implementation.

Run once while preparing the milestone, before its implementation commit.
The resulting phase1a.json is an idempotent patch for the tracked Phase 0 files;
new milestone files are already delivered as source and need no replay patch.
"""
import json
import subprocess
from pathlib import Path

root = Path(__file__).resolve().parents[2]
paths = [
    'src/main/main.ts', 'src/main/tabs.ts', 'src/main/navigation-policy.ts',
    'test/unit/hook-ownership.test.ts', 'tsconfig.json', 'package.json',
]
changes = []
for name in paths:
    original = subprocess.check_output(
        ['git', 'show', f'cc49408:{name}'], cwd=root
    ).decode('utf-8').replace('\r\n', '\n')
    current = (root / name).read_text(encoding='utf-8')
    changes.append({'file': name, 'old': original, 'new': current})
target = Path(__file__).with_name('phase1a.json')
target.write_bytes((json.dumps({'changes': changes, 'files': []}, indent=2) + '\n').encode('utf-8'))
print(f'Consolidated {len(changes)} Phase 0 files into {target.relative_to(root)}')
