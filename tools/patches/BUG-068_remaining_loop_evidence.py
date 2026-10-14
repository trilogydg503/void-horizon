"""Use real media-event progression in the remaining Save As/ASAR loop checks."""
from patchlib import ROOT, apply

changes = [
    ('test/packaged/native.ts', '''    await tab.contents.executeJavaScript('document.querySelector("audio").play()', true);''', '''    await tab.contents.executeJavaScript('window.packagedAudioTicks = 0; document.querySelector("audio").addEventListener("timeupdate", () => window.packagedAudioTicks++); document.querySelector("audio").play()', true);'''),
    ('test/packaged/native.ts', 'marker: number; time: number', 'marker: number; ticks: number'),
    ('test/packaged/native.ts', 'time: document.querySelector("audio").currentTime', 'ticks: window.packagedAudioTicks'),
    ('test/packaged/native.ts', 'playing.time > media.time', 'playing.ticks > media.ticks'),
    ('test/packaged/native.ts', 'afterRetryMedia.time > retryMedia.time', 'afterRetryMedia.ticks > retryMedia.ticks'),
    ('test/save-as/run.ts', '''    await retryAudio.contents.executeJavaScript("document.querySelector('audio').play()", true);''', '''    await retryAudio.contents.executeJavaScript("window.retryAudioTicks = 0; document.querySelector('audio').addEventListener('timeupdate', () => window.retryAudioTicks++); document.querySelector('audio').play()", true);'''),
    ('test/save-as/run.ts', '''    const retryMedia = await evaluate<{ marker: number; time: number }>(retryAudio.contents, "({marker: window.__retrySaveMarker, time: document.querySelector('audio').currentTime})");''', '''    const retryMedia = await evaluate<{ marker: number; ticks: number }>(retryAudio.contents, "({marker: window.__retrySaveMarker, ticks: window.retryAudioTicks})");'''),
    ('test/save-as/run.ts', '''      assert.ok(await evaluate<number>(retryAudio.contents, "document.querySelector('audio').currentTime") > retryMedia.time);''', '''      assert.ok(await evaluate<number>(retryAudio.contents, 'window.retryAudioTicks') > retryMedia.ticks);'''),
    ('test/save-as/run.ts', '''    await audio.contents.executeJavaScript("document.querySelector('audio').play()", true);''', '''    await audio.contents.executeJavaScript("window.saveAudioTicks = 0; document.querySelector('audio').addEventListener('timeupdate', () => window.saveAudioTicks++); document.querySelector('audio').play()", true);'''),
    ('test/save-as/run.ts', '''    const audioBefore = await evaluate<number>(audio.contents, "document.querySelector('audio').currentTime");''', '''    const audioBefore = await evaluate<number>(audio.contents, 'window.saveAudioTicks');'''),
    ('test/save-as/run.ts', '''    assert.ok(await evaluate<number>(audio.contents, "document.querySelector('audio').currentTime") > audioBefore);''', '''    assert.ok(await evaluate<number>(audio.contents, 'window.saveAudioTicks') > audioBefore);'''),
]

files = {}
for relative, old, new in changes:
    if relative not in files:
        before = (ROOT / relative).read_text(encoding='utf-8')
        files[relative] = [before, before]
    before, current = files[relative]
    expected = 4 if old in ('marker: number; time: number', 'time: document.querySelector("audio").currentTime') else 1
    if current.count(old) == 0 and current.count(new) == expected:
        continue
    assert current.count(old) == expected, f'{relative}: expected {expected} exact anchors for {old!r}'
    files[relative][1] = current.replace(old, new)
apply('BUG-068 remaining source and ASAR loop evidence', [(relative, before, after) for relative, (before, after) in files.items()])
