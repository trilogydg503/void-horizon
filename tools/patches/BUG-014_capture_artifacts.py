"""BUG-014: screenshot artifacts must not fail or mask functional regressions.

Report the downloads audio/page-state check before capturing, and route every
suite's capture through test/capture.ts (retry, then explicit NOT CAPTURED).
"""
from patchlib import apply

apply('BUG-014_capture_artifacts', [
    ('test/downloads/run.ts', "import { FixtureServer } from '../fixtures/server';\n",
     "import { FixtureServer } from '../fixtures/server';\nimport { captureArtifact } from '../capture';\n"),
    ('test/downloads/run.ts',
     "    fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });\n"
     "    fs.writeFileSync(path.join(ROOT, 'test-results/download-panel.png'), (await ui.capturePage()).toPNG());\n"
     "    pass('opening the download panel and transferring a file preserve page state and background audio');\n",
     "    pass('opening the download panel and transferring a file preserve page state and background audio');\n"
     "    await captureArtifact(ui, path.join(ROOT, 'test-results/download-panel.png'));\n"),
    ('test/shell/run.ts', "import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';\n",
     "import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';\nimport { captureArtifact } from '../capture';\n"),
    ('test/shell/run.ts',
     "    fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });\n"
     "    await delay(200);\n"
     "    fs.writeFileSync(path.join(ROOT, 'test-results/shell-preview.png'), (await ui.capturePage()).toPNG());\n"
     "    pass('shell screenshot captured for visual inspection');\n",
     "    await delay(200);\n"
     "    if (await captureArtifact(ui, path.join(ROOT, 'test-results/shell-preview.png'))) pass('shell screenshot captured for visual inspection');\n"),
    ('test/strict/run.ts', "import { FixtureServer } from '../fixtures/server';\n",
     "import { FixtureServer } from '../fixtures/server';\nimport { captureArtifact } from '../capture';\n"),
    ('test/strict/run.ts',
     "    fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });\n"
     "    fs.writeFileSync(path.join(ROOT, 'test-results/strict-panel.png'), (await shell.ui.webContents.capturePage()).toPNG());\n",
     "    await captureArtifact(shell.ui.webContents, path.join(ROOT, 'test-results/strict-panel.png'));\n"),
])
