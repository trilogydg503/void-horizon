"""Keep an in-flight retained Save again operation when pruning idle records."""
from patchlib import apply

apply('BUG-067 preserve choosing download records', [
    ('src/main/downloads.ts',
     'const index = records.findIndex((entry) => !entry.item && !entry.staging);',
     'const index = records.findIndex((entry) => !entry.item && !entry.staging && !entry.state.choosing);'),
])
