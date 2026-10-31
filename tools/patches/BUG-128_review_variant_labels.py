"""Describe explicit diagnostic settings without claiming they are current defaults."""
from patchlib import apply

apply('BUG-128 review variant labels', [
    ('test/youtube/bug128-variants.ts',
     "label: 'production: EasyList on, pruning on'",
     "label: 'opt-in diagnostic: EasyList on, pruning forced on'"),
    ('tools/canary/Invoke-Bug128Matrix.ps1',
     'A  production: EasyList on, pruning on        D  EasyList cosmetic rules only, pruning off',
     'A  EasyList on, pruning forced on            D  EasyList cosmetic rules only, pruning off'),
])
