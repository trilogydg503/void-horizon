"""Stop `eslint .` from linting Claude Code's own folder (.claude), which holds full worktree copies of the repository
under .claude/worktrees (about 2,300 extra files on 2026-12-02). Owner asked to exclude it. Source, tests, scripts and
tools are still linted.

Run: python "tools\\patches\\eslint_ignore_claude_worktrees.py"  (idempotent)
"""
from patchlib import apply

apply('eslint_ignore_claude_worktrees', [
    ('eslint.config.mjs',
     "  { ignores: ['out/**', 'node_modules/**', 'assets/**', 'release/**', 'test-results/**'] },",
     "  { ignores: ['out/**', 'node_modules/**', 'assets/**', 'release/**', 'test-results/**', '.claude/**'] },"),
])
