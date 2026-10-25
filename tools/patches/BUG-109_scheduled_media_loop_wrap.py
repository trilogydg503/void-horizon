r"""BUG-109: the scheduled-update suite fails intermittently on its media check.

test/scheduled/run.ts compared the fixture tone's currentTime before and after a
scheduled list update. The tone loops every two seconds, so whenever the update
takes long enough for the position to wrap, currentTime is smaller although
playback never stopped (2 of 4 runs on 2026-10-25). Count timeupdate events, as
test/packaged/private-storage.ts already does, and require the element to be
unpaused and audible; the page marker still proves there was no reload.
"""
from patchlib import apply

hunks = [
    ('test/scheduled/run.ts',
     "    const marker = await evaluate<number>(media.contents, 'window.pageMarker'); const time = await evaluate<number>(media.contents, \"document.querySelector('audio').currentTime\");\n",
     "    // The tone loops every two seconds, so currentTime can wrap during the update (BUG-109): count timeupdate events.\n"
     "    const marker = await evaluate<number>(media.contents, \"window.audioUpdates = 0; document.querySelector('audio').addEventListener('timeupdate', () => { window.audioUpdates++; }); window.pageMarker\");\n"),
    ('test/scheduled/run.ts',
     "    assert.equal(await evaluate(media.contents, 'window.pageMarker'), marker); assert.ok(await evaluate<number>(media.contents, \"document.querySelector('audio').currentTime\") > time);\n",
     "    assert.equal(await evaluate(media.contents, 'window.pageMarker'), marker); assert.ok(await evaluate<number>(media.contents, 'window.audioUpdates') > 0);\n"
     "    assert.ok(media.contents.isCurrentlyAudible() && !await evaluate<boolean>(media.contents, \"document.querySelector('audio').paused\"), 'audio kept playing');\n"),
]

apply('BUG-109 scheduled media loop wrap', hunks)
