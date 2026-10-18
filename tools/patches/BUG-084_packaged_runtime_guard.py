"""Require the executed packaged fixture's Electron version to match the exact pin."""
from patchlib import apply

apply('BUG-084 packaged runtime identity', [
    ('test/packaged/run.ts',
     "const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { version: string };\n",
     "const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { version: string; devDependencies: { electron: string } };\n"),
    ('test/packaged/run.ts',
     "  const native = JSON.parse(fs.readFileSync(path.join(DATA, 'native-results.json'), 'utf8')) as { passed: number };\n"
     "  assert.equal(native.passed, 33);\n",
     "  const native = JSON.parse(fs.readFileSync(path.join(DATA, 'native-results.json'), 'utf8')) as { passed: number; versions: { electron: string; chrome: string; node: string } };\n"
     "  assert.equal(native.passed, 33);\n"
     "  assert.equal(native.versions.electron, pkg.devDependencies.electron, 'Executed packaged runtime must match the exact Electron pin');\n"),
    ('test/packaged/run.ts',
     "JSON.stringify({ results, passed, production: exe, fixture, profile: DATA }, null, 2)",
     "JSON.stringify({ results, passed, production: exe, fixture, versions: native.versions, profile: DATA }, null, 2)"),
])
