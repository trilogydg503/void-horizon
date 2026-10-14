"""Use an actual per-document sentinel in the minimal media page, which has no pageMarker."""
from patchlib import apply

apply('BUG-064 real media document sentinel', [
    ('test/save-as/run.ts', '''    const retryMedia = await evaluate<{ marker: number; time: number }>(retryAudio.contents, "({marker: window.pageMarker, time: document.querySelector('audio').currentTime})");''', '''    await retryAudio.contents.executeJavaScript('window.__retrySaveMarker = 1');
    const retryMedia = await evaluate<{ marker: number; time: number }>(retryAudio.contents, "({marker: window.__retrySaveMarker, time: document.querySelector('audio').currentTime})");'''),
    ('test/save-as/run.ts', "assert.equal(await evaluate(retryAudio.contents, 'window.pageMarker'), retryMedia.marker);", "assert.equal(await evaluate(retryAudio.contents, 'window.__retrySaveMarker'), retryMedia.marker);"),
])
