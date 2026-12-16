"""YouTube video-ad removal leaves "experimental" and is on by default (owner decision 2026-12-16).

The owner has used "Remove YouTube video ads" signed in on both PCs since 0.1.13 (2026-11-04) with no ads and no
ad-blocker warning (BUG-128 closed 2026-11-11), and every Layer 2 canary since 2026-10-31 passed. The label drops
"(experimental)", a fresh profile and files from before schema 7 read it as on, and a saved choice (on or off) is
kept, so no schema bump. The status text keeps a short note on what to do if YouTube's warning appears.

Run: python "tools\\patches\\youtube_ads_default_on.py"  (idempotent)
"""
import os
import sys

from patchlib import ROOT, apply

NAME = 'youtube_ads_default_on'

# Repeated identical text: every expected occurrence is replaced, with the count asserted (see CLAUDE.md).
# These lines are fresh profiles or files older than schema 7, which now read as on.
OLD_SAVED = "removeYouTubeVideoAds: false, theme: 'dark'"
NEW_SAVED = "removeYouTubeVideoAds: true, theme: 'dark'"
REPEATED = [
    ('test/unit/preferences.test.ts', OLD_SAVED, NEW_SAVED, 11),
    ('test/preferences/run.ts', OLD_SAVED, NEW_SAVED, 1),
    ('test/save-as/run.ts', OLD_SAVED, NEW_SAVED, 1),
    ('test/unit/cookie-preference.test.ts', OLD_SAVED, NEW_SAVED, 1),
    ('test/unit/list-selection.test.ts', OLD_SAVED, NEW_SAVED, 1),
]

HUNKS = [
    # --- Product: default, migration of older files, repair, label and status text.
    ('src/main/preferences.ts',
     ' * - Schema 7 adds "Remove YouTube video ads" (`removeYouTubeVideoAds`, BUG-128). Older files\n'
     ' *   read it as off: it used to follow EasyList, and YouTube refused playback for a signed-in account.\n',
     ' * - Schema 7 adds "Remove YouTube video ads" (`removeYouTubeVideoAds`, BUG-128). It was off by default while\n'
     ' *   YouTube\'s refusal for a signed-in account was investigated, and is on by default since 2026-12-16 (owner\n'
     ' *   decision). Older files never offered the choice and read it as on; a saved choice, on or off, is kept.\n'),
    ('src/main/preferences.ts',
     '  /** Opt-in YouTube player-data ad removal (schema 7, BUG-128); off by default. */\n',
     '  /** YouTube player-data ad removal (schema 7, BUG-128); on by default since 2026-12-16. */\n'),
    ('src/main/preferences.ts',
     "freeze('duckduckgo', 'balanced', [], false, false, [], false, null, false, 'dark', false);",
     "freeze('duckduckgo', 'balanced', [], false, false, [], false, null, true, 'dark', false);"),
    ('src/main/preferences.ts',
     "  const youtube = (record['schema'] as number) < 7 ? false : record['removeYouTubeVideoAds'];\n"
     "  if (typeof youtube !== 'boolean') problems.push('YouTube video ad removal reset to off');\n",
     "  const youtube = (record['schema'] as number) < 7 ? DEFAULT_PREFERENCES.removeYouTubeVideoAds : record['removeYouTubeVideoAds'];\n"
     "  if (typeof youtube !== 'boolean') problems.push('YouTube video ad removal reset to on');\n"),
    ('src/main/preferences.ts',
     "youtube === true, isAppTheme(theme)",
     "typeof youtube === 'boolean' ? youtube : DEFAULT_PREFERENCES.removeYouTubeVideoAds, isAppTheme(theme)"),
    ('src/main/shield/pipeline.ts',
     '  /** "Remove YouTube video ads" (BUG-128): separate from EasyList, off unless the owner turns it on. */\n',
     '  /** "Remove YouTube video ads" (BUG-128): separate from EasyList. The normal profile applies the saved choice\n'
     '   * (on by default since 2026-12-16) before its first navigation; a profile without preferences starts off. */\n'),
    ('src/main/shield/youtube-policy.ts',
     ' * Player pruning runs only for a player origin, when the owner turned on "Remove YouTube video ads",\n',
     ' * Player pruning runs only for a player origin, when "Remove YouTube video ads" is on (the default since 2026-12-16),\n'),
    ('src/ui/index.html',
     'aria-describedby="youtube-ads-status"> Remove YouTube video ads (experimental)</label>',
     'aria-describedby="youtube-ads-status"> Remove YouTube video ads</label>'),
    ('src/ui/browser.ts',
     "  const caution = 'While you are signed in to YouTube, YouTube may refuse playback with an ad-blocker warning when this is on.';\n",
     "  const caution = 'If YouTube shows an ad-blocker warning, turn this off and reload the page.';\n"),
    ('src/ui/browser.ts',
     "open pages are not reloaded. ${caution} Turn it off if that happens.`",
     "open pages are not reloaded. ${caution}`"),

    # --- Unit tests for the preference itself.
    ('test/unit/youtube-ads-preference.test.ts',
     '/** BUG-128: "Remove YouTube video ads" is preferences schema 7, off by default, with an exact IPC shape. */\n',
     '/** BUG-128: "Remove YouTube video ads" is preferences schema 7, on by default since 2026-12-16 (owner decision),\n'
     ' * with an exact IPC shape. A saved choice, on or off, is kept. */\n'),
    ('test/unit/youtube-ads-preference.test.ts',
     "test('defaults and schema-6 files read as off, without a notice or a rewrite; turning it on saves schema 7', () => {\n"
     "  assert.ok(PREFERENCES_SCHEMA >= 7); assert.equal(DEFAULT_PREFERENCES.removeYouTubeVideoAds, false);\n"
     "  const directory = folder(); const file = path.join(directory, 'preferences.json');\n"
     "  fs.writeFileSync(file, JSON.stringify(V6)); const bytes = fs.readFileSync(file);\n"
     "  const store = PreferenceStore.open(directory);\n"
     "  assert.equal(store.values.removeYouTubeVideoAds, false); assert.equal(store.notice, ''); assert.deepEqual(fs.readFileSync(file), bytes);\n"
     "  assert.equal(store.update({ removeYouTubeVideoAds: true }), true);\n"
     "  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { ...V6, schema: 8, removeYouTubeVideoAds: true, theme: 'dark', forceDarkPages: false });\n"
     "  assert.equal(PreferenceStore.open(directory).values.removeYouTubeVideoAds, true);\n",
     "test('defaults and schema-6 files read as on, without a notice or a rewrite; turning it off saves and stays off', () => {\n"
     "  assert.ok(PREFERENCES_SCHEMA >= 7); assert.equal(DEFAULT_PREFERENCES.removeYouTubeVideoAds, true);\n"
     "  const directory = folder(); const file = path.join(directory, 'preferences.json');\n"
     "  fs.writeFileSync(file, JSON.stringify(V6)); const bytes = fs.readFileSync(file);\n"
     "  const store = PreferenceStore.open(directory);\n"
     "  assert.equal(store.values.removeYouTubeVideoAds, true); assert.equal(store.notice, ''); assert.deepEqual(fs.readFileSync(file), bytes);\n"
     "  assert.equal(store.update({ removeYouTubeVideoAds: false }), true);\n"
     "  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { ...V6, schema: 8, removeYouTubeVideoAds: false, theme: 'dark', forceDarkPages: false });\n"
     "  assert.equal(PreferenceStore.open(directory).values.removeYouTubeVideoAds, false);\n"
     "  assert.equal(store.update({ removeYouTubeVideoAds: true }), true);\n"
     "  assert.equal(PreferenceStore.open(directory).values.removeYouTubeVideoAds, true);\n"),
    ('test/unit/youtube-ads-preference.test.ts',
     "test('a schema-6 file carrying the key early counts it as unknown and stays off', () => {\n"
     "  const directory = folder();\n"
     "  fs.writeFileSync(path.join(directory, 'preferences.json'), JSON.stringify({ ...V6, removeYouTubeVideoAds: true }));\n"
     "  const store = PreferenceStore.open(directory);\n"
     "  assert.equal(store.values.removeYouTubeVideoAds, false); assert.match(store.notice, /1 unknown setting\\(s\\) ignored/);\n"
     "});\n",
     "test('a schema-6 file carrying the key early counts it as unknown and reads the default (on)', () => {\n"
     "  const directory = folder();\n"
     "  fs.writeFileSync(path.join(directory, 'preferences.json'), JSON.stringify({ ...V6, removeYouTubeVideoAds: false }));\n"
     "  const store = PreferenceStore.open(directory);\n"
     "  assert.equal(store.values.removeYouTubeVideoAds, true); assert.match(store.notice, /1 unknown setting\\(s\\) ignored/);\n"
     "});\n"
     "\n"
     "test('a saved Off from before the default changed loads as off, without a notice or a rewrite', () => {\n"
     "  const directory = folder(); const file = path.join(directory, 'preferences.json');\n"
     "  for (const schema of [7, 8]) {\n"
     "    fs.writeFileSync(file, JSON.stringify({ ...V6, schema, removeYouTubeVideoAds: false, ...(schema === 8 ? { theme: 'dark', forceDarkPages: false } : {}) }));\n"
     "    const bytes = fs.readFileSync(file); const store = PreferenceStore.open(directory);\n"
     "    assert.equal(store.values.removeYouTubeVideoAds, false, `schema ${schema}`); assert.equal(store.notice, ''); assert.deepEqual(fs.readFileSync(file), bytes);\n"
     "  }\n"
     "});\n"),
    ('test/unit/youtube-ads-preference.test.ts',
     "test('a hostile saved value resets to off and is explained; a newer schema stays untouched and off', () => {\n",
     "test('a hostile saved value resets to the default (on) and is explained; a newer schema stays untouched', () => {\n"),
    ('test/unit/youtube-ads-preference.test.ts',
     "  assert.equal(repaired.values.removeYouTubeVideoAds, false); assert.match(repaired.notice, /YouTube video ad removal reset to off/);\n"
     "  const future = JSON.stringify({ schema: 9, removeYouTubeVideoAds: true });\n"
     "  fs.writeFileSync(file, future);\n"
     "  assert.equal(PreferenceStore.open(directory).values.removeYouTubeVideoAds, false);\n",
     "  assert.equal(repaired.values.removeYouTubeVideoAds, true); assert.match(repaired.notice, /YouTube video ad removal reset to on/);\n"
     "  const future = JSON.stringify({ schema: 9, removeYouTubeVideoAds: false });\n"
     "  fs.writeFileSync(file, future);\n"
     "  assert.equal(PreferenceStore.open(directory).values.removeYouTubeVideoAds, true);\n"),
    ('test/unit/youtube-ads-preference.test.ts',
     "  const store = PreferenceStore.open(directory); store.update({ removeYouTubeVideoAds: true });\n",
     "  const store = PreferenceStore.open(directory); store.update({ removeYouTubeVideoAds: false });\n"),
    ('test/unit/youtube-ads-preference.test.ts',
     "    assert.deepEqual(calls, [true]);\n",
     "    assert.deepEqual(calls, [false]);\n"),

    # --- Native player suite: a fresh profile starts On (as main.ts applies it); the Off checks and the
    # keyboard Off -> On step stay.
    ('test/youtube/player.ts',
     "import { PreferenceStore } from '../../src/main/preferences';\n",
     "import { applyShieldPreferences, PreferenceStore } from '../../src/main/preferences';\n"),
    ('test/youtube/player.ts',
     "  const preferences = PreferenceStore.open(app.getPath('userData'));\n",
     "  const preferences = PreferenceStore.open(app.getPath('userData'));\n"
     "  applyShieldPreferences(normal, preferences); // As main.ts does before any window or navigation.\n"),
    ('test/youtube/player.ts',
     "    // BUG-128: off by default. Ads stay in player data; network and cosmetic protection are unchanged.\n"
     "    assert.equal(normal.pipeline.removeYouTubeVideoAds, false); assert.equal(preferences.values.removeYouTubeVideoAds, false);\n",
     "    // On by default since 2026-12-16 (owner decision): a fresh profile applies it before the first navigation.\n"
     "    assert.equal(preferences.values.removeYouTubeVideoAds, true); assert.equal(normal.pipeline.removeYouTubeVideoAds, true);\n"
     "    await command({ action: 'shield-panel', open: true });\n"
     "    await wait(async () => /^On\\..*ad-blocker warning/.test(await status()));\n"
     "    // Off (BUG-128): ads stay in player data; network and cosmetic protection are unchanged.\n"
     "    await command({ action: 'youtube-video-ads', enabled: false });\n"
     "    await wait(() => !preferences.values.removeYouTubeVideoAds && !normal.pipeline.removeYouTubeVideoAds);\n"
     "    await command({ action: 'shield-panel', open: false });\n"),
    ('test/youtube/player.ts',
     "    await wait(async () => /^On\\..*signed in to YouTube/.test(await status()));\n",
     "    await wait(async () => /^On\\..*ad-blocker warning/.test(await status()));\n"),
    ('test/youtube/player.ts',
     "pass('default off keeps player ad data (network/CSS unchanged);",
     "pass('a fresh profile starts On; Off keeps player ad data (network/CSS unchanged);"),
    ('test/youtube/canary.ts',
     '  // "Remove YouTube video ads" (off by default since BUG-128), the setting it measures.\n',
     '  // "Remove YouTube video ads" (on by default since 2026-12-16), the setting it measures.\n'),
]


def check_repeated():
    """Validate every replace-all hunk before anything is written; return the pending file texts."""
    pending = {}
    for relative, old, new, expected in REPEATED:
        path = ROOT / relative
        raw = path.read_bytes()
        newline = '\r\n' if b'\r\n' in raw else '\n'
        text = raw.decode('utf-8').replace('\r\n', '\n')
        found = text.count(old)
        if found == 0 and text.count(new) >= expected:
            continue
        if found != expected:
            print(f'{NAME}: ABORT, nothing written. {relative}: "{old}" found {found} times, expected {expected}', file=sys.stderr)
            sys.exit(1)
        pending[path] = (text.replace(old, new), newline, found)
    return pending


def main():
    pending = check_repeated()          # exits before any write on a wrong count
    apply(NAME, HUNKS)                  # validates all unique anchors, then writes; exits before writing on error
    for path, (text, newline, found) in pending.items():
        temporary = path.with_name(path.name + '.patch-tmp')
        temporary.write_bytes(text.replace('\n', newline).encode('utf-8'))
        os.replace(temporary, path)
        print(f'  {path.relative_to(ROOT).as_posix()}: {found} repeated replacement(s)')
    print(f'{NAME}: {len(pending)} file(s) with repeated replacements written, {len(REPEATED) - len(pending)} already present')


if __name__ == '__main__':
    main()
