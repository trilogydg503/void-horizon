"""Move to Electron 45.2.2 as app 0.1.12. The lockfile is then updated by npm itself.

Run: python "tools\\patches\\electron_45_2_2.py"  (idempotent)
Then: npm install --package-lock-only --ignore-scripts
"""
from patchlib import apply

apply('electron_45_2_2', [
    ('package.json', '  "version": "0.1.11",', '  "version": "0.1.12",'),
    ('package.json', '    "electron": "45.0.0",', '    "electron": "45.2.2",'),
    ('src/main/tabs.ts',
     """    // Electron 45.0.0 retains this internal marker after Chromium's response;
    // its interactive veto moved to C++ (reviewed 2026-10-26). It is
    // intentionally isolated here and must be reverified on every runtime upgrade.
""",
     """    // Electron 45.2.2 retains this internal marker after Chromium's response;
    // its interactive veto is in C++ (reviewed 2026-11-04 against the v45.2.2 tag). It is
    // intentionally isolated here and must be reverified on every runtime upgrade.
"""),
])
