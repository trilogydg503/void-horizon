"""Consolidate final Strict changes against inspected base f05840e.

Preparation only: review before rerunning after further source edits. The generated
plan excludes owner icon deletions, raw filter assets and the new Strict test module.
"""
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BASE = 'f05840e'
FILES = [
    'package.json', 'src/main/browser-shell.ts', 'src/main/main.ts',
    'src/main/shield/baseline.ts', 'src/main/shield/pipeline.ts',
    'src/main/shield/startup.ts', 'src/shared/browser.ts',
    'src/ui/browser.css', 'src/ui/browser.ts', 'src/ui/index.html',
    'test/fixtures/server.ts', 'test/unit/baseline.test.ts',
    'test/unit/browser.test.ts', 'tools/update_baseline.py',
]
plan = []
for relative in FILES:
    old = subprocess.check_output(['git', 'show', f'{BASE}:{relative}'], cwd=ROOT).decode('utf-8').replace('\r\n', '\n')
    new = (ROOT / relative).read_text(encoding='utf-8').replace('\r\n', '\n')
    if old != new:
        plan.append([relative, old, new])
directory = ROOT / 'tools/patches'
(directory / 'phase1d_strict.json').write_bytes((json.dumps(plan, indent=2, ensure_ascii=False) + '\n').encode('utf-8'))
loader = [
    '"""Apply final Strict mode and BUG-013 changes against f05840e.',
    '',
    'Exact-file anchors are validated together; UTF-8/newlines are preserved and',
    'writes are atomic/idempotent. New filter/test assets are checked in separately.',
    'Preparation is recorded in capture_phase1d.py.',
    '"""',
    'import json',
    'from pathlib import Path',
    'from patchlib import apply',
    '',
    "plan = json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf-8'))",
    "apply('phase1d Strict and BUG-013', plan)",
]
(directory / 'phase1d_strict.py').write_bytes(('\n'.join(loader) + '\n').encode('utf-8'))
# Only transient, newly authored task scripts; no owner files or recursive deletion.
for filename in ['phase1d_tests.py', 'phase1d_fixture_scope.py', 'phase1d_teardown_probe.py']:
    candidate = directory / filename
    if candidate.exists():
        candidate.unlink()
print(f'Captured {len(plan)} explicit file anchors against {BASE}; consolidated task patches')
