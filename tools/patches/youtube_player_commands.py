"""Add the player regression to the normal full chain and package readback."""
from patchlib import apply
apply('YouTube player commands', [
    ('package.json', '    "test:youtube": "electron out/test/youtube/run.js",',
     '    "test:youtube": "electron out/test/youtube/run.js",\n    "test:youtube-player": "electron out/test/youtube/player.js",'),
    ('package.json', 'npm run test:youtube && npm run test:preferences',
     'npm run test:youtube && npm run test:youtube-player && npm run test:preferences'),
    ('test/packaged/run.ts', "'out/src/main/shield/frame-cosmetics.js', 'out/src/main/bookmarks.js'",
     "'out/src/main/shield/frame-cosmetics.js', 'out/src/main/shield/cosmetics.js', 'out/src/main/shield/youtube-preload.js', 'out/src/main/shield/youtube-policy.js', 'out/src/main/shield/exceptions.js', 'out/src/main/bookmarks.js'"),
])
