"""Apply the reviewed Phase 1a source changes atomically and idempotently."""
import json
import os
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
plan_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).with_suffix('.json')
plan = json.loads(plan_path.read_text(encoding='utf-8'))
pending = {}
for item in plan['changes'] + plan['files']:
    target = root / item['file']
    original = target.read_bytes()
    newline = '\r\n' if b'\r\n' in original else '\n'
    text = pending.get(target, (original.decode('utf-8').replace('\r\n', '\n'), newline))[0]
    if 'content' in item:
        if text == item['content']:
            continue
        assert text.count(item['anchor']) == 1, f"Wrong file anchor: {target}"
        text = item['content']
    else:
        if item['new'] in text and (item['old'] not in text or item['old'] in item['new']):
            continue
        assert text.count(item['old']) == 1, f"Wrong hunk count: {target}: {item['old']}"
        text = text.replace(item['old'], item['new'])
    pending[target] = (text, newline)
for target, (text, newline) in pending.items():
    temporary = target.with_suffix(target.suffix + '.phase1a-tmp')
    temporary.write_bytes(text.replace('\n', newline).encode('utf-8'))
    os.replace(temporary, target)
    print(f"Patched {target.relative_to(root)}")
print(f"Phase 1a: {len(pending)} files changed")
