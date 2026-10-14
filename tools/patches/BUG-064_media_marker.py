"""Use an actual per-document sentinel in the minimal media page, which has no pageMarker."""
import sys
from patchlib import ROOT, apply

source = (ROOT / 'test/save-as/run.ts').read_text(encoding='utf-8')
if 'window.__retrySaveMarker' in source and 'retryMedia.ticks' in source:
    print('BUG-064 real media document sentinel: 0 changes, later loop-safe evidence present')
    sys.exit(0)

apply('BUG-064 real media document sentinel', [
    ('test/save-as/run.ts', '''    const retryMedia = await evaluate<{ marker: number; time: number }>(retryAudio.contents, "({marker: window.pageMarker, time: document.querySelector('audio').currentTime})");''', '''    await retryAudio.contents.executeJavaScript('window.__retrySaveMarker = 1');
    const retryMedia = await evaluate<{ marker: number; time: number }>(retryAudio.contents, "({marker: window.__retrySaveMarker, time: document.querySelector('audio').currentTime})");'''),
    ('test/save-as/run.ts', "assert.equal(await evaluate(retryAudio.contents, 'window.pageMarker'), retryMedia.marker);", "assert.equal(await evaluate(retryAudio.contents, 'window.__retrySaveMarker'), retryMedia.marker);"),
])
