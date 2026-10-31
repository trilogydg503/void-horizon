r"""BUG-128 fix, tests: "Remove YouTube video ads" is its own setting, off by default.

Companion to BUG-128_youtube_ads_setting.py (source). Updates expectations that
assumed pruning follows EasyList or that preferences are schema 6:

- bug128 unit truth table: the setting, the site exception and an unprotected
  Shield decide; EasyList no longer does.
- Saved-preference expectations become schema 7 with `removeYouTubeVideoAds: false`;
  "newer schema" fixtures move from 7 to 8.
- youtube-coverage no longer reports an EasyList pruning gate.
- Native player suite: default off shows ads, the Shield panel checkbox turns it
  on (saved), private windows copy it, EasyList off keeps pruning, and switching
  it off/on during playback changes future decisions without reload or audio loss.
- Packaged player check and the Layer 2 canary turn the setting on explicitly.
"""
from pathlib import Path

from patchlib import ROOT, apply

DIAG = 'test/unit/bug128-diagnostics.test.ts'
COOKIE = 'test/unit/cookie-preference.test.ts'
FOLDER = 'test/unit/download-folder.test.ts'
PREFS_UNIT = 'test/unit/preferences.test.ts'
CASES = 'test/youtube-coverage/cases.ts'
COVERAGE = 'test/youtube-coverage/coverage.ts'
COVERAGE_TEST = 'test/unit/youtube-coverage.test.ts'
PLAYER = 'test/youtube/player.ts'
PACKAGED = 'test/packaged/player.ts'
CANARY = 'test/youtube/canary.ts'

# Saved-file expectations: every line holding both markers moves to schema 7 with the new key.
SAVED_LINES = {
    'test/unit/preferences.test.ts': 7,
    'test/preferences/run.ts': 1,
    'test/save-as/run.ts': 1,
    COOKIE: 1,
    'test/unit/list-selection.test.ts': 1,
}


# In-memory `store.values` expectations (no schema field) gain the new key too.
VALUE_LINES = {
    'test/unit/preferences.test.ts': 4,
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
            raise SystemExit(f'BUG-128 setting tests: ABORT, nothing written. {relative}: {len(old)} line(s) {before}, expected {expected}')
        for line in old:
            hunks.append((relative, line, line.replace('schema: 6, ', 'schema: 7, ').replace(
                'downloadFolder: null }', 'downloadFolder: null, removeYouTubeVideoAds: false }')))
    return hunks


def saved_line_hunks():
    return (line_hunks(SAVED_LINES, ('schema: 6, ', 'downloadFolder: null }'),
                       ('schema: 7, ', 'downloadFolder: null, removeYouTubeVideoAds: false }'))
            + line_hunks(VALUE_LINES, ('.values, {', 'downloadFolder: null }'),
                         ('.values, {', 'downloadFolder: null, removeYouTubeVideoAds: false }')))


hunks = saved_line_hunks() + [
    # bug128 truth table
    (DIAG,
     "test('BUG-128: pruning follows EasyList unless a diagnostic override is given; the site exception always wins', () => {\n"
     "  const lists = ['EasyList', 'EasyPrivacy'];\n"
     "  assert.equal(playerPruningEnabled({ playerOrigin: true, lists, excepted: false }), true);\n"
     "  assert.equal(playerPruningEnabled({ playerOrigin: true, lists: ['EasyPrivacy'], excepted: false }), false);\n"
     "  assert.equal(playerPruningEnabled({ playerOrigin: true, lists, excepted: false, override: false }), false);\n"
     "  assert.equal(playerPruningEnabled({ playerOrigin: true, lists: ['EasyPrivacy'], excepted: false, override: true }), true);\n"
     "  for (const override of [undefined, true, false]) {\n"
     "    const extra = override === undefined ? {} : { override };\n"
     "    assert.equal(playerPruningEnabled({ playerOrigin: true, lists, excepted: true, ...extra }), false);\n"
     "    assert.equal(playerPruningEnabled({ playerOrigin: false, lists, excepted: false, ...extra }), false);\n"
     "  }\n"
     "});\n",
     "test('BUG-128: pruning follows the YouTube setting, not EasyList; site exception, unprotected Shield and origin always win', () => {\n"
     "  const base = { playerOrigin: true, excepted: false, unprotected: false };\n"
     "  assert.equal(playerPruningEnabled({ ...base, enabled: true }), true);\n"
     "  assert.equal(playerPruningEnabled({ ...base, enabled: false }), false);\n"
     "  assert.equal(playerPruningEnabled({ ...base, enabled: true, override: false }), false);\n"
     "  assert.equal(playerPruningEnabled({ ...base, enabled: false, override: true }), true);\n"
     "  for (const override of [undefined, true, false]) {\n"
     "    const extra = override === undefined ? {} : { override };\n"
     "    for (const blocked of [{ excepted: true }, { unprotected: true }, { playerOrigin: false }])\n"
     "      assert.equal(playerPruningEnabled({ ...base, enabled: true, ...blocked, ...extra }), false, JSON.stringify({ blocked, override }));\n"
     "  }\n"
     "});\n"),
    # Schema fixtures
    (COOKIE,
     "the change saves schema 6', () => {\n",
     "the change saves the current schema', () => {\n"),
    (COOKIE,
     "  const future = JSON.stringify({ schema: 7, blockThirdPartyCookies: true });\n",
     "  const future = JSON.stringify({ schema: 8, blockThirdPartyCookies: true });\n"),
    (FOLDER,
     "    fs.writeFileSync(file, JSON.stringify({ schema: 6, ...DEFAULT_PREFERENCES, downloadFolder: '\\\\\\\\server\\\\share' }));\n",
     "    fs.writeFileSync(file, JSON.stringify({ schema: 7, ...DEFAULT_PREFERENCES, downloadFolder: '\\\\\\\\server\\\\share' }));\n"),
    (FOLDER,
     "    fs.writeFileSync(file, JSON.stringify({ schema: 7, downloadFolder: missing })); const future = fs.readFileSync(file);\n",
     "    fs.writeFileSync(file, JSON.stringify({ schema: 8, downloadFolder: missing })); const future = fs.readFileSync(file);\n"),
    (PREFS_UNIT,
     "  const future = JSON.stringify({ schema: 7, searchProvider: 'bing', newThing: true });\n",
     "  const future = JSON.stringify({ schema: 8, searchProvider: 'bing', newThing: true });\n"),
    (PREFS_UNIT,
     "  assert.match(store.notice, /newer VOID HORIZON \\(schema 7\\)/);\n",
     "  assert.match(store.notice, /newer VOID HORIZON \\(schema 8\\)/);\n"),
    (PREFS_UNIT,
     "the first save writes schema 6 and keeps schema 1 as the backup",
     "the first save writes the current schema and keeps schema 1 as the backup"),
    ('test/scheduled/run.ts',
     "import { PreferenceStore } from '../../src/main/preferences';\n",
     "import { PREFERENCES_SCHEMA, PreferenceStore } from '../../src/main/preferences';\n"),
    ('test/scheduled/run.ts',
     "'utf8')) as { schema: number }).schema, 6);\n",
     "'utf8')) as { schema: number }).schema, PREFERENCES_SCHEMA);\n"),
    ('test/save-as/run.ts',
     "    pass('the real checkbox enables Ask for the profile, saves schema 6 and updates every window');\n",
     "    pass('the real checkbox enables Ask for the profile, saves the current schema and updates every window');\n"),
    (FOLDER,
     "    const v5: Record<string, unknown> = { ...DEFAULT_PREFERENCES }; delete v5['downloadFolder'];\n",
     "    const v5: Record<string, unknown> = { ...DEFAULT_PREFERENCES }; delete v5['downloadFolder']; delete v5['removeYouTubeVideoAds'];\n"),
    (PREFS_UNIT,
     "function fakeProfile(kind: 'normal' | 'private', status: ShieldStatus | undefined): PreferenceProfile & { modes: ShieldMode[] } {\n"
     "  const modes: ShieldMode[] = [];\n"
     "  return { kind, modes, pipeline: { exceptions: new SiteExceptions(), protectionStatus: status, setMode: (mode) => { modes.push(mode); } } };\n"
     "}\n",
     "function fakeProfile(kind: 'normal' | 'private', status: ShieldStatus | undefined): PreferenceProfile & { modes: ShieldMode[]; youtube: boolean[] } {\n"
     "  const modes: ShieldMode[] = [], youtube: boolean[] = [];\n"
     "  return { kind, modes, youtube, pipeline: { exceptions: new SiteExceptions(), protectionStatus: status, setMode: (mode) => { modes.push(mode); },\n"
     "    setRemoveYouTubeVideoAds: (enabled) => { youtube.push(enabled); } } };\n"
     "}\n"),
    # Coverage no longer claims an EasyList pruning gate
    (CASES,
     " * scriptlets are never run. It is enabled only while EasyList is active (`shield/cosmetics.ts`).\n",
     " * scriptlets are never run. Since BUG-128 it is its own opt-in Shield setting (\"Remove YouTube\n"
     " * video ads\", off by default), independent of EasyList (`shield/youtube-policy.ts`).\n"),
    (CASES,
     "export const PRUNING_GATE_LIST = 'EasyList';\n",
     ""),
    (COVERAGE,
     "import { COSMETIC_CASES, NETWORK_CASES, PRUNING_GATE_LIST, WATCH_URL, YOUTUBE_ORIGIN, type NetworkCase } from './cases';\n",
     "import { COSMETIC_CASES, NETWORK_CASES, WATCH_URL, YOUTUBE_ORIGIN, type NetworkCase } from './cases';\n"),
    (COVERAGE,
     "  /** The authored player-response pruning is enabled for this engine (EasyList active). */\n"
     "  readonly pruningEnabled: boolean;\n",
     ""),
    (COVERAGE,
     "  return { mode, lists: shield.lists, outcomes, failures: outcomes.filter((outcome) => !outcome.ok), droppedScripts,\n"
     "    // Mirrors the gate in shield/cosmetics.ts (`lists.includes('EasyList')`).\n"
     "    pruningEnabled: shield.lists.includes(PRUNING_GATE_LIST) };\n",
     "  return { mode, lists: shield.lists, outcomes, failures: outcomes.filter((outcome) => !outcome.ok), droppedScripts };\n"),
    (COVERAGE_TEST,
     "  for (const mode of coverage.modes) assert.equal(mode.pruningEnabled, true, `${coverage.label} ${mode.mode}: EasyList (pruning gate) is not active`);\n",
     ""),
    # Native player suite
    (PLAYER,
     "import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';\n",
     "import { PreferenceStore } from '../../src/main/preferences';\n"
     "import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';\n"),
    (PLAYER,
     "  const shell = new BrowserShell(ROOT, normal, startup.status), privateShell = new BrowserShell(ROOT, privateProfile, startup.status);\n",
     "  const preferences = PreferenceStore.open(app.getPath('userData'));\n"
     "  const shell = new BrowserShell(ROOT, normal, startup.status, preferences), privateShell = new BrowserShell(ROOT, privateProfile, startup.status);\n"
     "  const ui = shell.ui.webContents;\n"
     "  const command = (c: unknown): Promise<unknown> => js(ui, `window.horizon.command(${JSON.stringify(c)})`);\n"
     "  const status = (): Promise<string> => js<string>(ui, \"document.getElementById('youtube-ads-status').textContent\");\n"),
    (PLAYER,
     "    await shell.open(); await privateShell.open();\n"
     "    for (const [owner, mode, token] of",
     "    await shell.open(); await privateShell.open();\n"
     "    // BUG-128: off by default. Ads stay in player data; network and cosmetic protection are unchanged.\n"
     "    assert.equal(normal.pipeline.removeYouTubeVideoAds, false); assert.equal(preferences.values.removeYouTubeVideoAds, false);\n"
     "    const defaultTab = await load(shell, 'default-off');\n"
     "    assert.equal(await js(defaultTab.contents, 'window.firstHasAd'), true);\n"
     "    for (const phase of ['initial', 'fetch', 'xhr', 'json-xhr']) assert.ok(fixture.seen(`default-off-${phase}`), phase);\n"
     "    assert.equal(await js(defaultTab.contents, \"getComputedStyle(document.getElementById('sponsor')).display\"), 'none');\n"
     "    // The Shield panel checkbox (keyboard) turns it on, saves it and applies without a reload.\n"
     "    const defaultMarker = await js<number>(defaultTab.contents, 'window.pageMarker');\n"
     "    await command({ action: 'shield-panel', open: true });\n"
     "    await wait(async () => /^Off\\./.test(await status()));\n"
     "    assert.equal(await js(ui, \"document.getElementById('youtube-ads').disabled\"), false);\n"
     "    ui.focus(); await js(ui, \"document.getElementById('youtube-ads').focus()\");\n"
     "    ui.sendInputEvent({ type: 'keyDown', keyCode: 'Space' }); ui.sendInputEvent({ type: 'keyUp', keyCode: 'Space' });\n"
     "    await wait(() => preferences.values.removeYouTubeVideoAds && normal.pipeline.removeYouTubeVideoAds);\n"
     "    await wait(async () => /^On\\..*signed in to YouTube/.test(await status()));\n"
     "    assert.equal((JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'preferences.json'), 'utf8')) as { removeYouTubeVideoAds: boolean }).removeYouTubeVideoAds, true);\n"
     "    await delay(100);\n"
     "    assert.equal((await js<{ hasAd: boolean }>(defaultTab.contents, \"window.decide('/youtubei/v1/player','default-on-live')\")).hasAd, false);\n"
     "    assert.equal(fixture.seen('default-on-live'), false); assert.equal(await js(defaultTab.contents, 'window.pageMarker'), defaultMarker);\n"
     "    await command({ action: 'shield-panel', open: false });\n"
     "    // A private window copies the choice when it opens (browser-windows.ts calls copyProtectionTo then);\n"
     "    // one already open keeps its own copy. The open one is then set as a newly opened window would be.\n"
     "    assert.equal(privateProfile.pipeline.removeYouTubeVideoAds, false);\n"
     "    const laterPrivate = createPrivateProfile(balanced);\n"
     "    try { normal.pipeline.copyProtectionTo(laterPrivate.pipeline); assert.equal(laterPrivate.pipeline.removeYouTubeVideoAds, true); }\n"
     "    finally { await disposePrivateProfile(laterPrivate); }\n"
     "    privateProfile.pipeline.setRemoveYouTubeVideoAds(true);\n"
     "    pass('default off keeps player ad data (network/CSS unchanged); the panel checkbox saves On and applies live without reload; private windows copy it at open');\n"
     "    for (const [owner, mode, token] of"),
    (PLAYER,
     "    normal.pipeline.replaceEngines({ shield: disabled, status: startup.status }); await delay(100);\n"
     "    assert.equal((await js<{ hasAd: boolean }>(tab.contents, \"window.decide('/youtubei/v1/player','list-off')\")).hasAd, true);\n"
     "    normal.pipeline.replaceEngines({ shield: balanced, status: startup.status }, { shield: strict, status: startup.strict.status }); await delay(100);\n"
     "    assert.equal((await js<{ hasAd: boolean }>(tab.contents, \"window.decide('/youtubei/v1/player','rollback')\")).hasAd, false);\n",
     "    // BUG-128: pruning no longer follows EasyList; only the setting (or Off for this site) stops it.\n"
     "    normal.pipeline.replaceEngines({ shield: disabled, status: startup.status }); await delay(100);\n"
     "    assert.equal((await js<{ hasAd: boolean }>(tab.contents, \"window.decide('/youtubei/v1/player','list-off')\")).hasAd, false);\n"
     "    await command({ action: 'shield-panel', open: true }); await command({ action: 'youtube-video-ads', enabled: false });\n"
     "    assert.equal(preferences.values.removeYouTubeVideoAds, false); await delay(100);\n"
     "    assert.equal((await js<{ hasAd: boolean }>(tab.contents, \"window.decide('/youtubei/v1/player','setting-off')\")).hasAd, true); assert.ok(fixture.seen('setting-off'));\n"
     "    await command({ action: 'youtube-video-ads', enabled: true }); await command({ action: 'shield-panel', open: false });\n"
     "    normal.pipeline.replaceEngines({ shield: balanced, status: startup.status }, { shield: strict, status: startup.strict.status }); await delay(100);\n"
     "    assert.equal((await js<{ hasAd: boolean }>(tab.contents, \"window.decide('/youtubei/v1/player','rollback')\")).hasAd, false);\n"),
    (PLAYER,
     "    pass('live Off/on, EasyList disable/rollback, modes and SPA player assignments change future decisions without interrupting audio or reloading');\n",
     "    pass('live Off/on, EasyList disable (pruning kept), setting off/on, rollback, modes and SPA player assignments change future decisions without interrupting audio or reloading');\n"),
    # Packaged check and Layer 2 canary opt in explicitly
    (PACKAGED,
     "  const profile = createPrivateProfile(shield), shell = new BrowserShell(root, profile, startup.status);\n",
     "  const profile = createPrivateProfile(shield), shell = new BrowserShell(root, profile, startup.status);\n"
     "  // BUG-128: video-ad removal is opt-in; this check verifies the opted-in packaged path.\n"
     "  profile.pipeline.setRemoveYouTubeVideoAds(true);\n"),
    (CANARY,
     "  // A variant sets pruning explicitly (test-only override); otherwise it follows EasyList as in production.\n",
     "  // A variant sets pruning explicitly (test-only override); otherwise the canary opts in to\n"
     "  // \"Remove YouTube video ads\" (off by default since BUG-128), the setting it measures.\n"),
    (CANARY,
     "  if (mode === 'strict') profile.pipeline.setMode('strict');\n",
     "  if (mode === 'strict') profile.pipeline.setMode('strict');\n"
     "  profile.pipeline.setRemoveYouTubeVideoAds(true);\n"),
    (CANARY,
     "    bug128Variant: variant ?? null,\n",
     "    bug128Variant: variant ?? null, removeYouTubeVideoAds: variant?.pruning ?? profile.pipeline.removeYouTubeVideoAds,\n"),
]

apply('BUG-128 YouTube video ads setting (tests)', hunks)
