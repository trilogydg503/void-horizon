"""Apply final Strict mode and BUG-013 changes against f05840e.

Exact-file anchors are validated together; UTF-8/newlines are preserved and
writes are atomic/idempotent. New filter/test assets are checked in separately.
Preparation is recorded in capture_phase1d.py.
"""
import json
from pathlib import Path
from patchlib import apply

plan = json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf-8'))
apply('phase1d Strict and BUG-013', plan)
