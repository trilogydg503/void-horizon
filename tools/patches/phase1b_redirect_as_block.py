"""Phase 1b: report `$redirect` matches as blocks, which is what actually happens.

Verified in the spike on Electron 44: a webRequest redirect of a subresource to
Ghostery's empty data: resource is refused; the page sees the same error as a
blocked request. Named surrogate resources are not bundled. So the decision is
reported as 'block' (same rule), never as a neutralizing redirect.
"""
from patchlib import apply

SHIELD = 'src/main/shield/shield.ts'
SPIKE = 'test/spike/run.ts'

apply('Phase 1b redirect-as-block', [
    (SHIELD,
     "    if (redirect !== undefined) {\n"
     "      return { action: 'redirect', redirectURL: redirect.dataUrl, rule };\n"
     "    }\n",
     "    if (redirect !== undefined) {\n"
     "      // Electron refuses webRequest redirects to data: URLs (spike 'redirect-surrogate'), and no\n"
     "      // named surrogates are bundled: the request fails like a block, so report it as one.\n"
     "      return { action: 'block', rule };\n"
     "    }\n"),
    (SPIKE,
     "/** `$redirect`: never sent; Ghostery substitutes an empty data: resource (no named surrogates bundled). */\n",
     "/** `$redirect`: never sent. Electron refuses the data: surrogate, so the page sees a block. */\n"),
    (SPIKE,
     "  check(scenario, 'empty surrogate delivered to the page (script onload fired)', result === 'loaded', result);\n",
     "  check(scenario, 'redirect rule behaves as a block for the page (script onerror; no surrogate)', result === 'error', result);\n"),
])
