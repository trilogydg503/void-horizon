"""Add the early player behavior to native ASAR validation with explicit loopback scope."""
from patchlib import apply
apply('YouTube packaged player', [
    ('test/packaged/native.ts', "import { verifyPackagedFrameCosmetics } from './frame-cosmetics';",
     "import { verifyPackagedFrameCosmetics } from './frame-cosmetics';\nimport { verifyPackagedPlayer } from './player';\nimport { PlayerFixture } from '../fixtures/youtube-player';"),
    ('test/packaged/native.ts', '  installCosmeticIpc(isWebsiteTab);',
     '  const playerFixture = new PlayerFixture(); await playerFixture.start();\n  installCosmeticIpc(isWebsiteTab, [playerFixture.origin()]);'),
    ('test/packaged/native.ts', "    stage = 'packaged frame cosmetics';",
     "    stage = 'packaged early player hook';\n    await verifyPackagedPlayer(ROOT, initialized, playerFixture);\n    pass('ASAR early player hook prevents server-observed initial/fetch/text-XHR ad selections; live Off/on, content APIs and isolation hold');\n\n    stage = 'packaged frame cosmetics';"),
    ('test/packaged/native.ts', '  } finally { await fixture.stop(); await cookies.stop();',
     '  } finally { await playerFixture.stop(); await fixture.stop(); await cookies.stop();'),
    ('scripts/package-windows.mjs', "    await copy('out/test/packaged/frame-cosmetics.js');",
     "    await copy('out/test/packaged/frame-cosmetics.js');\n    await copy('out/test/packaged/player.js');"),
    ('test/packaged/run.ts', '  assert.equal(native.passed, 18);', '  assert.equal(native.passed, 19);'),
])
