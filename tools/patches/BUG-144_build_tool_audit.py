"""BUG-144: raise BUG-130's exact build-tool overrides past the advisories published after 2026-11-29.

glob 14.0.3 -> 14.0.7 (GHSA-qxr8-q827-836c affects 13.0.5-14.0.5).
minimatch 11.0.3 -> 11.0.10 (GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4, GHSA-hqmv-qgp3-jx75 affect <=11.0.7).
cross-spawn needs no override: its consumers' ranges (^7.0.6, ^7.0.1) already admit 7.1.2, so the lockfile is
refreshed with `npm update cross-spawn` (GHSA-ghv9-86vm-4v8m affects <7.1.0).
Development/release tooling only; `npm audit --omit=dev` was already 0.

Run: python "tools\\patches\\BUG-144_build_tool_audit.py"  (idempotent)
Then: npm install
      npm update cross-spawn
"""
from patchlib import apply

apply('BUG-144_build_tool_audit', [
    ('package.json', '    "glob": "14.0.3",', '    "glob": "14.0.7",'),
    ('package.json', '    "minimatch": "11.0.3"', '    "minimatch": "11.0.10"'),
])
