"""U3 (docs/UPDATES.md): update fixtures run the release scripts as plain Node inside Electron suites."""
from patchlib import apply

apply('Updates U3 fixtures run as Node', [
    ('test/update/fixtures.ts',
     "  const result = spawnSync(process.execPath, [path.join(ROOT, 'scripts', script), ...args], { input, encoding: 'utf8', timeout: 120_000 });\n",
     "  // Under Electron suites process.execPath is electron.exe: run the script as plain Node,\n"
     "  // without Electron's asar fs layer (it would present resources/app.asar as a folder).\n"
     "  const result = spawnSync(process.execPath, [path.join(ROOT, 'scripts', script), ...args],\n"
     "    { input, encoding: 'utf8', timeout: 120_000, env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', ELECTRON_NO_ASAR: '1' } });\n"),
])
