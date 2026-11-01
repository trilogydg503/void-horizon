"""Add test-only YT-1 endpoint counts without changing any production hook."""
from patchlib import apply

apply('YT-1 aggregate path observation', [
    ('test/youtube/canary.ts',
     "import { bug128Variant, variantRecords } from './bug128-variants';",
     "import { bug128Variant, variantRecords } from './bug128-variants';\nimport { PlayerPathTally } from './player-paths';"),
    ('test/youtube/canary.ts',
     '  let current: number | undefined;',
     '  let current: number | undefined;\n  let playerPaths = new PlayerPathTally();'),
    ('test/youtube/canary.ts',
     '    if (event.webContentsId !== current) return;\n    tally.total++;',
     '    if (event.webContentsId !== current) return;\n    playerPaths.observe(event.url, event.resourceType, event.decision.action);\n    tally.total++;'),
    ('test/youtube/canary.ts',
     "      tally = { total: 0, blocked: 0, adEndpoints: {}, examples: [], rules: {} };",
     "      tally = { total: 0, blocked: 0, adEndpoints: {}, examples: [], rules: {} };\n      playerPaths = new PlayerPathTally();"),
    ('test/youtube/canary.ts',
     'observation, requests: tally, ...(screenshot',
     'observation, requests: { ...tally, playerPaths: playerPaths.snapshot() }, ...(screenshot'),
    ('test/youtube/player.ts',
     "import { PlayerFixture } from '../fixtures/youtube-player';",
     "import { PlayerFixture } from '../fixtures/youtube-player';\nimport { PlayerPathTally } from './player-paths';"),
    ('test/youtube/player.ts',
     "  const privateProfile = createPrivateProfile(balanced); normal.pipeline.copyProtectionTo(privateProfile.pipeline);",
     "  const privateProfile = createPrivateProfile(balanced); normal.pipeline.copyProtectionTo(privateProfile.pipeline);\n"
     "  const paths = new PlayerPathTally();\n"
     "  const stopPaths = normal.pipeline.addObserver((event) => {\n"
     "    const url = new URL(event.url);\n"
     "    // Test-only origin mapping after an exact fixture origin check.\n"
     "    if (url.origin === fixture.origin()) paths.observe(`https://www.youtube.com${url.pathname}`, event.resourceType, event.decision.action);\n"
     "  });"),
    ('test/youtube/player.ts',
     "    assert.equal(await js(defaultTab.contents, \"getComputedStyle(document.getElementById('sponsor')).display\"), 'none');",
     "    assert.equal(await js(defaultTab.contents, \"getComputedStyle(document.getElementById('sponsor')).display\"), 'none');\n"
     "    assert.ok(paths.snapshot().some((row) => row.route === 'player' && row.action === 'allow' && row.count >= 3));\n"
     "    assert.equal(fixture.seen('default-off', '/youtubei/v1/player/ad_break'), false);\n"
     "    pass('YT-1 aggregate path observer sees real player requests while the existing ad-break rule still prevents server receipt');"),
    ('test/youtube/player.ts',
     "  } catch (error: unknown) { console.error('Player fixture failure:', error); throw error; } finally {",
     "  } catch (error: unknown) { console.error('Player fixture failure:', error); throw error; } finally {\n    stopPaths();"),
])
