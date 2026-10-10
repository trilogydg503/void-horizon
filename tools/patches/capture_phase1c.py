"""Capture the consolidated Phase 1c patch against its inspected implementation base.

Preparation tool only. Do not rerun after changing Phase 1c without reviewing its diff.
No downloads, profiles, test output or owner icon changes are included.
"""
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BASE = 'bd87761'
FILES = [
    'package.json', 'src/main/browser-shell.ts', 'src/main/profiles.ts',
    'src/main/tabs.ts', 'src/shared/browser.ts', 'src/ui/index.html',
    'src/ui/browser.ts', 'src/ui/browser.css',
]
plan = []
for relative in FILES:
    old = subprocess.check_output(['git', 'show', f'{BASE}:{relative}'], cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
    new = (ROOT / relative).read_text(encoding='utf-8').replace('\r\n', '\n')
    if old != new:
        plan.append([relative, old, new])
target = ROOT / 'tools/patches/phase1c.json'
target.write_bytes((json.dumps(plan, indent=2, ensure_ascii=False) + '\n').encode('utf-8'))
print(f'Captured {len(plan)} explicit file anchors against {BASE}')
