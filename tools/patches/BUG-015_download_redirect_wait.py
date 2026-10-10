"""BUG-015: the download-redirect check raced a fixed 900 ms delay.

Wait for Shield's actual block decision on the redirect target (pipeline
observer) and the server-observed first hop, bounded by the suite's wait().
"""
from patchlib import apply

apply('BUG-015_download_redirect_wait', [
    ('test/downloads/run.ts',
     "    tab.contents.downloadURL(origin + '/redirect');\n"
     "    await delay(900);\n"
     "    assert.equal(seen.some((request) => request.includes('ads.localhost')), false);\n"
     "    assert.ok(downloads().length === 4 || latest().status === 'interrupted');\n"
     "    assert.ok(seen.some((request) => request.endsWith('/redirect')));\n",
     "    stage = 'download redirect';\n"
     "    // Wait for Shield's own decision on the redirect target, not a fixed delay (BUG-015).\n"
     "    let redirectBlocked = false;\n"
     "    const stopWatching = profile.pipeline.addObserver((event) => {\n"
     "      if (event.url.startsWith('http://ads.localhost:') && event.decision.action === 'block') redirectBlocked = true;\n"
     "    });\n"
     "    try {\n"
     "      tab.contents.downloadURL(origin + '/redirect');\n"
     "      await wait(() => redirectBlocked && seen.some((request) => request.endsWith('/redirect')));\n"
     "    } finally { stopWatching(); }\n"
     "    await delay(200);\n"
     "    assert.equal(seen.some((request) => request.includes('ads.localhost')), false);\n"
     "    assert.ok(downloads().length === 4 || latest().status === 'interrupted');\n"),
])
