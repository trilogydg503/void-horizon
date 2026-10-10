"""Repair the Phase 3b docs replay after adding final verification evidence.

The complete replacement must include the final verification paragraph; otherwise
the old heading still matches and a rerun appends the section again. Remove only
the exact duplicated block, preserving the reviewed original section.
"""
import ast
from pathlib import Path
from patchlib import apply

script = Path(__file__).with_name('phase3b_docs.py')
tree = ast.parse(script.read_text(encoding='utf-8'))
call = next(node.value for node in tree.body if isinstance(node, ast.Expr)
            and isinstance(node.value, ast.Call))
original_block = ast.literal_eval(call.args[1])[-1][2]
anchor = 'awaited in the harness before clicking newly revealed page controls.\n\n**Known limits.**'
replacement = '''awaited in the harness before clicking newly revealed page controls.

Final verification on Windows 11 Pro 10.0.26300 / Electron 44.7.0: typecheck/lint/build
and full `npm test` PASS (95 unit, 87 spike / 0 INCONCLUSIVE, 26 shell, 13 downloads,
12 Strict, 5 preferences, 5 updates, 7 library, 9 restore, 8 page tools, 13 media,
6 production instance/restart). BUG-020 layout and BUG-022 destruction order are
Verified/Closed with real Electron regressions. Source replay
`python tools/patches/phase3b_media.py` no-ops on the final reviewed tree.

**Known limits.**'''
# On a repair rerun, the script's captured block already includes verification.
# Remove the original unverified block only, never the reviewed verified section.
unverified_block = original_block.replace(replacement, anchor)
apply('phase3b_replay_fix', [
    ('tools/patches/phase3b_docs.py', anchor, replacement),
    ('docs/ARCHITECTURE.md', unverified_block, '## Phase 3a native page tools (Codex)'),
])
