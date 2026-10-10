"""Replay final Phase 3b source against c68b48b, or no-op on the final tree.

Includes BUG-020 layout and BUG-022 destruction-order fixes. New modules/tests are
checked in directly. Complete-file anchors refuse foreign/partial trees before writing.
"""
import json
from pathlib import Path
from patchlib import apply
apply('phase3b_media', json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf-8')))
