"""Require the shipped ASAR's link cleaner to preserve destinations."""
from patchlib import apply

apply('BUG-085 ASAR clean-link control', [
    ('test/packaged/native.ts',
     "import { BrowserShell } from '../../src/main/browser-shell';\n",
     "import { BrowserShell } from '../../src/main/browser-shell';\nimport { cleanShareUrl } from '../../src/main/page-share';\n"),
    ('test/packaged/native.ts',
     "  pass('ASAR runtime uses the app-data default; only disposable fixture paths are opened');\n",
     "  pass('ASAR runtime uses the app-data default; only disposable fixture paths are opened');\n"
     "  for (const [raw, expected] of [\n"
     "    ['https://www.youtube.com/results?search_query=ambient+music&si=x', 'https://www.youtube.com/results?search_query=ambient+music'],\n"
     "    ['https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2F&si=x', 'https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2F'],\n"
     "    ['https://www.youtube.com/embed/abc?start=30&autoplay=0&si=x#part', 'https://www.youtube.com/embed/abc?start=30&autoplay=0#part'],\n"
     "    ['https://music.youtube.com/future?custom=one&custom=two&feature=share', 'https://music.youtube.com/future?custom=one&custom=two'],\n"
     "  ]) assert.equal(cleanShareUrl(raw!), expected);\n"
     "  assert.equal(cleanShareUrl('https://www.youtube.com/results?search_query=ambient+music'), undefined);\n"
     "  pass('ASAR clean links preserve YouTube search, redirect, embed and unknown functional queries');\n"),
    ('test/packaged/run.ts', '  assert.equal(native.passed, 33);\n', '  assert.equal(native.passed, 34);\n'),
])
