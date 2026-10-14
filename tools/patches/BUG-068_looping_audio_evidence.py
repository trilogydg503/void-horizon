"""Observe real media updates without treating looping currentTime as monotonic."""
from patchlib import apply

apply('BUG-068 loop-safe folder media evidence', [
    ('test/download-folder/checks.ts', '''    await tab.contents.executeJavaScript("document.querySelector('audio').play()", true);''', '''    await tab.contents.executeJavaScript("window.folderAudioTicks = 0; document.querySelector('audio').addEventListener('timeupdate', () => window.folderAudioTicks++); document.querySelector('audio').play()", true);'''),
    ('test/download-folder/checks.ts', '''    const time = await evaluate<number>(tab.contents, "document.querySelector('audio').currentTime");''', '''    const ticks = await evaluate<number>(tab.contents, 'window.folderAudioTicks');'''),
    ('test/download-folder/checks.ts', '''    assert.ok(await evaluate<number>(tab.contents, "document.querySelector('audio').currentTime") > time); assert.ok(tab.contents.isCurrentlyAudible());''', '''    assert.ok(await evaluate<number>(tab.contents, 'window.folderAudioTicks') > ticks);
    // Require fresh progress at the end as well as progress across all operations.
    const finalTicks = await evaluate<number>(tab.contents, 'window.folderAudioTicks');
    await wait(async () => evaluate<boolean>(tab.contents, `window.folderAudioTicks > ${finalTicks} && !document.querySelector('audio').paused && !document.querySelector('audio').ended`));
    assert.ok(tab.contents.isCurrentlyAudible());'''),
])
