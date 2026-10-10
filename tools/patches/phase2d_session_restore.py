"""Replay the final Phase 2d source patch against 3fb45a9, or no-op on the final tree.

The plan covers existing source only. New restore modules/tests are checked in directly.
Complete-file anchors make partial/foreign trees abort before any write; patchlib preserves
UTF-8/newlines and replaces each file atomically after validating every anchor.
"""
import json
from pathlib import Path
from patchlib import apply

plan = Path(__file__).with_suffix('.json')
apply('phase2d_session_restore', json.loads(plan.read_text(encoding='utf-8')))
