"""Apply the consolidated downloads and BUG-011/012 source patch.

Whole-file anchors capture the final reviewed changes against bd87761, like Phase 1a.
The shared helper validates every anchor before writes, preserves UTF-8/newlines,
uses atomic replacement and detects already-applied files. New modules/tests are
checked-in source assets. Preparation is documented in capture_phase1c.py.
"""
import json
from pathlib import Path
from patchlib import apply

plan = json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf-8'))
apply('phase1c downloads and lifecycle guards', plan)
