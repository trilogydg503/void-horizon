"""Pin Electron 45.3.0 (latest stable, published 2026-11-10: Chromium 156.0.8078.96, V8 15.6.75.50, Node 24.22.2;
fixes renderer crashes from unbounded webRequest redirect loops, incorrect display of hidden windows on Windows, a
permission-handler crash after a destroyed <webview>, net.fetch upload hang; upstream Chromium/Dawn/V8 backports).
npm then updates the lockfile.

Run: python "tools\\patches\\electron_45_3_0.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('electron_45_3_0', [
    ('package.json', '    "electron": "45.2.3",', '    "electron": "45.3.0",'),
])
