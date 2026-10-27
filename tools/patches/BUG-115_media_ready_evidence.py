"""BUG-115: the media suite's first "video ready" wait intermittently times out with no
evidence. Record how far the fixture's Prepare handler got (click, audio resume, VP8
recording, clip loading) plus focus/visibility state when the unchanged 15 s wait fails.
Diagnostics only: deadline, click, assertions and fixture behavior are unchanged.

Run: python "tools\\patches\\BUG-115_media_ready_evidence.py"  (idempotent)
"""
from patchlib import apply

PAGE = 'test/fixtures/media-page.ts'
SUITE = 'test/media/run.ts'

apply('BUG-115_media_ready_evidence', [
    (PAGE,
     "window.pageMarker = Math.random(); window.videoReady = false; window.mediaError = '';\n",
     "window.pageMarker = Math.random(); window.videoReady = false; window.mediaError = ''; window.prepareStage = 'not clicked';\n"),
    (PAGE,
     "  const context = new AudioContext(); await context.resume();\n",
     "  window.prepareStage = 'clicked';\n"
     "  const context = new AudioContext(); await context.resume(); window.prepareStage = 'audio resumed';\n"),
    (PAGE,
     "  draw(); const timer = setInterval(draw, 65); recorder.start();\n",
     "  draw(); const timer = setInterval(draw, 65); recorder.start(); window.prepareStage = 'recording';\n"),
    (PAGE,
     "  video.src = source; await new Promise(",
     "  window.prepareStage = 'loading clip'; video.src = source; await new Promise("),
    (PAGE,
     "  window.videoReady = true;\n} catch(e)",
     "  window.videoReady = true; window.prepareStage = 'ready';\n} catch(e)"),
    (SUITE,
     "    await click(tab.contents, '#prepare');\n"
     "    await wait(async () => await evaluate(tab.contents, 'window.videoReady === true'));\n"
     "    assert.equal(await evaluate(tab.contents, 'window.mediaError'), '');\n",
     "    await click(tab.contents, '#prepare');\n"
     "    try { await wait(async () => await evaluate(tab.contents, 'window.videoReady === true')); }\n"
     "    catch (error: unknown) {\n"
     "      // BUG-115: record how far the fixture got; the deadline and assertions are unchanged.\n"
     "      const evidence = await evaluate<unknown>(tab.contents, \"({ stage: window.prepareStage, mediaError: window.mediaError, focused: document.hasFocus(), visibility: document.visibilityState, videoReadyState: document.getElementById('v').readyState })\")\n"
     "        .catch(() => 'page state unavailable');\n"
     "      console.error(`EVIDENCE [media] ${stage} ${JSON.stringify(evidence)} contentsFocused=${tab.contents.isFocused()} windowFocused=${shell.window.isFocused()}`);\n"
     "      throw error;\n"
     "    }\n"
     "    assert.equal(await evaluate(tab.contents, 'window.mediaError'), '');\n"),
])
