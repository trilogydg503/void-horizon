"""Attach CSS-only frame handling to owned tabs and add the YouTube verification command."""
from patchlib import apply

apply('YouTube frame integration', [
    ('src/main/tabs.ts', "import type { SavedTab } from './session-restore';",
     "import type { SavedTab } from './session-restore';\nimport { attachFrameCosmetics } from './shield/frame-cosmetics';"),
    ('src/main/tabs.ts', '    websiteContents.add(contents);',
     '    websiteContents.add(contents);\n    attachFrameCosmetics(contents);'),
    ('package.json', '    "test:strict": "electron out/test/strict/run.js",',
     '    "test:strict": "electron out/test/strict/run.js",\n    "test:youtube": "electron out/test/youtube/run.js",'),
    ('package.json', 'npm run test:strict && npm run test:preferences',
     'npm run test:strict && npm run test:youtube && npm run test:preferences'),
    ('test/packaged/run.ts', "'out/src/main/shield/pipeline.js', 'out/src/main/bookmarks.js'",
     "'out/src/main/shield/pipeline.js', 'out/src/main/tabs.js', 'out/src/main/shield/frame-cosmetics.js', 'out/src/main/bookmarks.js'"),
])
