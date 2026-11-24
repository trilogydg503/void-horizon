"""Pin Electron 45.5.0 (latest stable; released 2026-11-24, npm `latest`). Chromium 156.0.8078.100 -> 156.0.8078.109
(#55883); Node.js 24.22.3 unchanged. Fixes: renderer crash in AudioParam.cancelAndHoldAtTime() with out-of-order
setValueCurveAtTime() automation (#55921); renderer crash with webFrame.setSpellCheckProvider (#56031);
dialog.showMessageBox() omitting `response` on an aborted signal (#55967); `prefers-contrast` ignoring the system
setting (#55986). Feature: macOS-only prefersAnimatedImagesStartPaused (#56021). No CVE IDs listed
(releases.electronjs.org). Nothing touches serial, permissions, sessions, webRequest or WebContentsView.

Run: python "tools\\patches\\electron_45_5_0.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('electron_45_5_0', [
    ('package.json', '    "electron": "45.4.1",', '    "electron": "45.5.0",'),
])
