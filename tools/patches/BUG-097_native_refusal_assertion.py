"""Match the bounded-copy refusal shared by local reuse and share sources."""
from patchlib import apply

apply('BUG-097 native refusal assertion', [
    ('test/app-update/run.ts',
     r'/new\.txt on the share does not match the signed release; the update was refused\. The installed version is unchanged\./',
     r'/new\.txt does not match the signed release; the update was refused\. The installed version is unchanged\./'),
])
