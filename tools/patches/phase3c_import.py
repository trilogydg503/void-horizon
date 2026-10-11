"""Replay the final reviewed Phase 3c integration against 0741643, or no-op.

Includes BUG-023 and owner-facing docs. New modules/tests and the resolved
lockfile are checked in directly. Complete-file anchors reject foreign edits.
"""
import json
from pathlib import Path
from patchlib import apply
apply('phase3c_import', json.loads(Path(__file__).with_suffix('.json').read_text(encoding='utf-8')))
