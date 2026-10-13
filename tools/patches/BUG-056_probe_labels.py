"""Keep diagnostic wording independent of the tracker status and gate mode."""
from patchlib import apply

apply('BUG-056_probe_labels', [
    ('test/startup-cache/run.ts',
     ' * BUG-056 investigation. Plain Node launches the unchanged production app with\n'
     ' * a fresh TEMP profile. No owner profile, page automation bridge or storage repair.\n'
     ' * Kept separate from npm test: cache-error reproduction is evidence, not a fix.',
     ' * BUG-056 production startup probe with a fresh TEMP profile and no app bridge.\n'
     ' * Diagnostic mode records cache errors; --expect-clean is the source/package\n'
     ' * regression gate. No owner profile or storage repair.'),
    ('test/startup-cache/run.ts',
     "cacheErrorResult: errors.length ? 'observed; BUG-056 remains investigating' : incomplete ? 'inconclusive: truncated output' : 'not reproduced; BUG-056 remains investigating',",
     "cacheErrorResult: errors.length ? 'observed' : incomplete ? 'inconclusive: truncated output' : 'not observed',"),
])
