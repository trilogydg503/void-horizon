"""Run the existing production launch regressions against an explicit packaged executable."""
from patchlib import apply

apply('Phase 4a production instance', [
    ('test/instance/run.ts',
     "const ELECTRON = path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe');",
     "const PACKAGED = process.argv.find((arg) => arg.startsWith('--packaged-exe='))?.slice(15);\n"
     "const ELECTRON = PACKAGED ?? path.join(ROOT, 'node_modules', 'electron', 'dist', 'electron.exe');"),
    ('test/instance/run.ts',
     'const args = [ROOT, `--user-data-dir=${DATA}`, ...(target === undefined ? [] : [target])];',
     'const args = [...(PACKAGED ? [] : [ROOT]), `--user-data-dir=${DATA}`, ...(target === undefined ? [] : [target])];'),
    ('test/instance/run.ts',
     "path.join(ROOT, 'test-results/instance-results.json')",
     "path.join(ROOT, PACKAGED ? 'test-results/packaged-instance-results.json' : 'test-results/instance-results.json')"),
])
