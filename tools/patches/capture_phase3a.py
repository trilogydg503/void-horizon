"""Capture the final source delta against the Phase 3a starting commit."""
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BASE = 'd450e0d'
FILES = [
    'package.json', 'src/main/browser-shell.ts', 'src/main/tabs.ts',
    'src/shared/browser.ts', 'src/ui/browser.ts', 'src/ui/browser.css',
    'src/ui/index.html', 'test/fixtures/server.ts',
]
hunks = []
for relative in FILES:
    old = subprocess.check_output(['git', 'show', f'{BASE}:{relative}'], cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
    new = (ROOT / relative).read_text(encoding='utf-8').replace('\r\n', '\n')
    if old != new:
        hunks.append([relative, old, new])
target = ROOT / 'tools/patches/phase3a_find_zoom.json'
target.write_bytes((json.dumps(hunks, ensure_ascii=False, indent=2) + '\n').encode('utf-8'))
print(f'Captured {len(hunks)} complete-file patches against {BASE}.')
