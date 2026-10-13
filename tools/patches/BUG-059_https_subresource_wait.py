"""Wait for every expected HTTPS cdn resource before asserting them (BUG-059).

basic() waited only for the cdn WebSocket upgrade and allowed fetch, then asserted
that the subframe's frame-ok.png had already arrived. That ordering is not
guaranteed; faster ::1 connections (BUG-058) exposed it. The per-resource asserts
stay, so a genuinely missing request still fails with its own name.
"""
from patchlib import apply

apply('BUG-059_https_subresource_wait', [
    ('test/https/run.ts',
     "    await wait(() => paths(token, 'cdn').includes('upgrade:/ws') && paths(token, 'cdn').includes('http:/allowed-fetch'));\n"
     "    for (const resource of ['http:/ok.png', 'http:/frame.html', 'http:/frame-ok.png', 'http:/redirect'])\n",
     "    const expected = ['upgrade:/ws', 'http:/allowed-fetch', 'http:/ok.png', 'http:/frame.html', 'http:/frame-ok.png', 'http:/redirect'];\n"
     "    // Arrival order across connections/frames is not guaranteed; a timeout falls through to the named asserts.\n"
     "    await wait(() => expected.every((resource) => paths(token, 'cdn').includes(resource))).catch(() => undefined);\n"
     "    for (const resource of expected)\n"),
])
