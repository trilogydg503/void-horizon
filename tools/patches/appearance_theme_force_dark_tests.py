r"""Appearance theme and force dark, tests: preferences become schema 8.

Companion to appearance_theme_force_dark.py (source). New suites are separate new
files (test/unit/appearance-preference.test.ts, test/appearance/run.ts). This script:

- moves saved-preference expectations to schema 8 with `theme: 'dark', forceDarkPages: false`;
- adds the two keys to in-memory `store.values` expectations;
- moves "newer schema" fixtures from 8 to 9;
- keeps the schema-5 fixture in download-folder.test.ts free of schema-8 keys;
- adds `npm run test:appearance` to package.json and to `npm test` after test:media.
"""
from patchlib import ROOT, apply

PREFS_UNIT = 'test/unit/preferences.test.ts'
COOKIE = 'test/unit/cookie-preference.test.ts'
FOLDER = 'test/unit/download-folder.test.ts'
YOUTUBE = 'test/unit/youtube-ads-preference.test.ts'
PACKAGE = 'package.json'
FIXTURES = 'test/fixtures/server.ts'

OLD_TAIL = 'removeYouTubeVideoAds: false }'
NEW_TAIL = "removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false }"

# Saved-file expectations: every line holding both markers moves to schema 8 with the new keys.
SAVED_LINES = {
    PREFS_UNIT: 7,
    'test/preferences/run.ts': 1,
    'test/save-as/run.ts': 1,
    COOKIE: 1,
    'test/unit/list-selection.test.ts': 1,
}

# In-memory `store.values` expectations (no schema field) gain the new keys too.
VALUE_LINES = {
    PREFS_UNIT: 4,
}


def line_hunks(files, before, after):
    hunks = []
    for relative, expected in files.items():
        text = (ROOT / relative).read_bytes().decode('utf-8').replace('\r\n', '\n')
        old = [line for line in text.split('\n') if all(marker in line for marker in before)]
        done = [line for line in text.split('\n') if all(marker in line for marker in after)]
        if not old and len(done) >= expected:
            continue
        if len(old) != expected:
            raise SystemExit(f'Appearance tests: ABORT, nothing written. {relative}: {len(old)} line(s) {before}, expected {expected}')
        for line in old:
            hunks.append((relative, line, line.replace('schema: 7, ', 'schema: 8, ').replace(OLD_TAIL, NEW_TAIL)))
    return hunks


hunks = (line_hunks(SAVED_LINES, ('schema: 7, ', OLD_TAIL), ('schema: 8, ', NEW_TAIL))
         + line_hunks(VALUE_LINES, ('.values, {', OLD_TAIL), ('.values, {', NEW_TAIL))) + [
    (PREFS_UNIT,
     "  const future = JSON.stringify({ schema: 8, searchProvider: 'bing', newThing: true });\n",
     "  const future = JSON.stringify({ schema: 9, searchProvider: 'bing', newThing: true });\n"),
    (PREFS_UNIT,
     "  assert.match(store.notice, /newer VOID HORIZON \\(schema 8\\)/);\n",
     "  assert.match(store.notice, /newer VOID HORIZON \\(schema 9\\)/);\n"),
    (COOKIE,
     "  const future = JSON.stringify({ schema: 8, blockThirdPartyCookies: true });\n",
     "  const future = JSON.stringify({ schema: 9, blockThirdPartyCookies: true });\n"),
    (YOUTUBE,
     "  assert.equal(PREFERENCES_SCHEMA, 7); assert.equal(DEFAULT_PREFERENCES.removeYouTubeVideoAds, false);\n",
     "  assert.ok(PREFERENCES_SCHEMA >= 7); assert.equal(DEFAULT_PREFERENCES.removeYouTubeVideoAds, false);\n"),
    (YOUTUBE,
     "  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { ...V6, schema: 7, removeYouTubeVideoAds: true });\n",
     "  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { ...V6, schema: 8, removeYouTubeVideoAds: true, theme: 'dark', forceDarkPages: false });\n"),
    (YOUTUBE,
     "  const future = JSON.stringify({ schema: 8, removeYouTubeVideoAds: true });\n",
     "  const future = JSON.stringify({ schema: 9, removeYouTubeVideoAds: true });\n"),
    (FOLDER,
     "delete v5['downloadFolder']; delete v5['removeYouTubeVideoAds'];",
     "delete v5['downloadFolder']; delete v5['removeYouTubeVideoAds']; delete v5['theme']; delete v5['forceDarkPages'];"),
    (FOLDER,
     "    fs.writeFileSync(file, JSON.stringify({ schema: 7, ...DEFAULT_PREFERENCES, downloadFolder: '\\\\\\\\server\\\\share' }));\n",
     "    fs.writeFileSync(file, JSON.stringify({ schema: 8, ...DEFAULT_PREFERENCES, downloadFolder: '\\\\\\\\server\\\\share' }));\n"),
    (FOLDER,
     "    fs.writeFileSync(file, JSON.stringify({ schema: 8, downloadFolder: missing })); const future = fs.readFileSync(file);\n",
     "    fs.writeFileSync(file, JSON.stringify({ schema: 9, downloadFolder: missing })); const future = fs.readFileSync(file);\n"),
    (FIXTURES,
     "  'cdn/page-tools-frame.html': () => '<!doctype html><p>horizon</p>',\n",
     "  'cdn/page-tools-frame.html': () => '<!doctype html><p>horizon</p>',\n"
     "  // Appearance: plain light pages with no dark design, and one with its own dark design.\n"
     "  'site/appearance-light.html': (s, t) => `<!doctype html><meta charset=\"utf-8\"><title>Light fixture</title>\n"
     "<body style=\"margin:0;background:#ffffff;color:#000000\"><div style=\"height:100vh\">light ${t}</div>\n"
     "<button id=\"popup\" style=\"position:fixed;top:4px;left:4px\" onclick=\"window.open('${s.origin('cdn')}/appearance-light.html?t=${t}-popup')\">Popup</button></body>`,\n"
     "  'cdn/appearance-light.html': (_s, t) => `<!doctype html><meta charset=\"utf-8\"><title>Light popup fixture</title>\n"
     "<body style=\"margin:0;background:#ffffff;color:#000000\"><div style=\"height:100vh\">light ${t}</div></body>`,\n"
     "  'site/appearance-aware.html': (_s, t) => `<!doctype html><meta charset=\"utf-8\"><meta name=\"color-scheme\" content=\"light dark\"><title>Aware fixture</title>\n"
     "<style>body{margin:0;background:#ffffff}@media (prefers-color-scheme: dark){body{background:#123456}}</style><body><div style=\"height:100vh\">aware ${t}</div></body>`,\n"),
    (PACKAGE,
     '    "test:media": "electron out/test/media/run.js",\n',
     '    "test:media": "electron out/test/media/run.js",\n'
     '    "test:appearance": "electron out/test/appearance/run.js",\n'),
    (PACKAGE,
     '&& npm run test:media && ',
     '&& npm run test:media && npm run test:appearance && '),
]

apply('Appearance theme and force dark (tests)', hunks)
