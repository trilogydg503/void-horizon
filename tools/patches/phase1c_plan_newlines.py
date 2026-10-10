"""Normalize the generated patch plan to LF and keep future captures byte-stable."""
import os
from pathlib import Path
from patchlib import apply

apply('phase1c capture newlines', [
    ('tools/patches/capture_phase1c.py', "target.write_text(json.dumps(plan, indent=2, ensure_ascii=False) + '\\n', encoding='utf-8')", "target.write_bytes((json.dumps(plan, indent=2, ensure_ascii=False) + '\\n').encode('utf-8'))"),
])
plan = Path(__file__).with_name('phase1c.json')
raw = plan.read_bytes()
normalized = raw.replace(b'\r\n', b'\n')
if normalized != raw:
    temporary = plan.with_name(plan.name + '.patch-tmp')
    temporary.write_bytes(normalized)
    os.replace(temporary, plan)
    print('phase1c plan: normalized physical lines to LF')
else:
    print('phase1c plan: LF already present')
