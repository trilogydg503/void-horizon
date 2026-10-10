"""Capture the final reviewed Phase 3b source against the starting commit."""
import json
import subprocess
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
BASE = 'c68b48b'
FILES = [
    'package.json', 'src/main/tabs.ts', 'src/main/permissions.ts', 'src/main/browser-shell.ts',
    'src/shared/browser.ts', 'src/ui/browser.ts', 'src/ui/browser.css',
    'src/ui/index.html', 'test/fixtures/server.ts',
]
hunks = []
for relative in FILES:
    old = subprocess.check_output(['git', 'show', f'{BASE}:{relative}'], cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
    new = (ROOT / relative).read_text(encoding='utf-8').replace('\r\n', '\n')
    if old != new:
        hunks.append([relative, old, new])
target = ROOT / 'tools/patches/phase3b_media.json'
target.write_bytes((json.dumps(hunks, ensure_ascii=False, indent=2) + '\n').encode('utf-8'))
print(f'Captured {len(hunks)} complete-file patches against {BASE}.')
