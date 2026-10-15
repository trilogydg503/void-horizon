"""Electron 44.7.2 upgrade: record the reverified internal beforeunload marker.

Upstream lib/browser/api/web-contents.ts and electron_api_web_contents.cc are
byte-identical between v44.7.0 and v44.7.2 (checked 2026-10-15).
"""
from patchlib import apply

apply('Electron 44.7.2 beforeunload marker note', [
    ('src/main/tabs.ts',
     "    // Electron 44.7.0 emits this internal marker after Chromium's response. It is\n",
     "    // Electron 44.7.2 emits this internal marker after Chromium's response (upstream\n"
     "    // emitter unchanged from 44.7.0, reverified 2026-10-15). It is\n"),
])
