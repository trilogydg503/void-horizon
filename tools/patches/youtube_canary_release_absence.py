"""Regression: canary/player-state automation never reaches release code or the production package.

Run: python "tools\\patches\\youtube_canary_release_absence.py"  (idempotent)
"""
from patchlib import apply

ANCHOR = "test('summary rows stay one Markdown table row', () => {"
NEW = (
    "test('canary automation is test-only: no release source or production package references it', () => {\n"
    "  const walk = (directory: string): string[] => fs.readdirSync(directory, { withFileTypes: true })\n"
    "    .flatMap((entry) => entry.isDirectory() ? walk(path.join(directory, entry.name)) : [path.join(directory, entry.name)]);\n"
    "  for (const file of walk(path.join(ROOT, 'src'))) {\n"
    "    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /canary|ad-showing|youtube-coverage/i, path.relative(ROOT, file));\n"
    "  }\n"
    "  // The production package copies only out/src/main and out/src/shared; fixture-only test files are listed explicitly.\n"
    "  const packager = fs.readFileSync(path.join(ROOT, 'scripts', 'package-windows.mjs'), 'utf8');\n"
    "  assert.doesNotMatch(packager, /out\\/test\\/youtube\\/canary|out\\/test\\/youtube-coverage|canary/);\n"
    "  assert.doesNotMatch(packager, /copy\\('out\\/test'/);\n"
    "});\n"
    "\n"
    + ANCHOR
)

apply('youtube_canary_release_absence', [
    ('test/unit/youtube-canary.test.ts', ANCHOR, NEW),
])
