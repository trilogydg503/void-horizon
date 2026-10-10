"""Replay Phase 3a against d450e0d, or no-op on the final source tree.

Includes BUG-018/019 fixes. New modules/tests are checked in directly. Complete-file
anchors refuse partial or foreign trees before writing; patchlib preserves newlines
and uses atomic replacement. Do not recapture without reviewing the resulting plan.
"""
import json
from pathlib import Path
from patchlib import apply

apply('phase3a_find_zoom', json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf-8')))
