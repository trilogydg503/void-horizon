"""Capture the new failure controls without personal files or screenshots."""
import sys
from patchlib import ROOT, apply

current = (ROOT / 'test/save-as/run.ts').read_text(encoding='utf-8')
if current.count("path.join(ROOT, 'test-results/bug064-save-failed.png')") == 1:
    print('BUG-064 failure panel capture: 0 changes, capture present after renderer readiness')
    sys.exit(0)

apply('BUG-064 failure panel capture', [
    ('test/save-as/run.ts', "      assert.match(locked.detail, /Save again/);", "      assert.match(locked.detail, /Save again/);\n      await captureArtifact(ui, path.join(ROOT, 'test-results/bug064-save-failed.png'));"),
])
