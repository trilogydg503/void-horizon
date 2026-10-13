"""Make captured cache collisions fail source and packaged release gates."""
from patchlib import apply

apply('BUG-056_cache_regression', [
    ('test/startup-cache/output.ts',
     '|disk_cache.*(?:error|failed)/i',
     '|disk_cache.*(?:error|failed)|Failed to open persistent cache files/i'),
    ('test/unit/startup-output.test.ts',
     "output.append(Buffer.from('che: Access is denied. (0x5)\\nGpu Cache Creation failed: -2\\n'));\n  assert.equal(output.snapshot().cacheErrors.length, 2);",
     "output.append(Buffer.from('che: Access is denied. (0x5)\\nGpu Cache Creation failed: -2\\nFailed to open persistent cache files: sharing violation\\n'));\n  assert.equal(output.snapshot().cacheErrors.length, 3);"),
    ('test/startup-cache/run.ts',
     "const packaged = process.argv.find((arg) => arg.startsWith('--packaged-exe='))?.slice(15);",
     "const packaged = process.argv.find((arg) => arg.startsWith('--packaged-exe='))?.slice(15);\nconst expectClean = process.argv.includes('--expect-clean');"),
    ('test/startup-cache/run.ts',
     "return ['GPUCache', 'Cache/Cache_Data', 'Code Cache/js', 'Partitions/horizon/GPUCache',",
     "return ['ShaderCache', 'GrShaderCache', 'GraphiteDawnCache', 'GPUPersistentCache',\n    'GPUCache', 'Cache/Cache_Data', 'Code Cache/js', 'Partitions/horizon/GPUCache',"),
    ('test/startup-cache/run.ts',
     "    pass('restart without an address makes zero restored website requests');",
     "    pass('restart without an address makes zero restored website requests');\n"
     "    if (expectClean) {\n"
     "      for (const item of launches) {\n"
     "        assert.equal(item.closed, true, item.label);\n"
     "        for (const output of [item.stdout.snapshot(), item.stderr.snapshot()]) {\n"
     "          assert.equal(output.discardedBytes, 0, item.label + ': incomplete output');\n"
     "          assert.deepEqual(output.cacheErrors, [], item.label + ': cache collision');\n"
     "        }\n"
     "      }\n"
     "      pass('BUG-056 every primary/secondary exits with complete captured output and no cache errors');\n"
     "    }"),
    ('package.json',
     '    "probe:startup-cache": "node out/test/startup-cache/run.js",',
     '    "probe:startup-cache": "node out/test/startup-cache/run.js",\n'
     '    "test:startup-cache": "node out/test/startup-cache/run.js --expect-clean",'),
    ('package.json',
     'npm run test:instance && npm run test:launcher',
     'npm run test:instance && npm run test:startup-cache && npm run test:launcher'),
    ('test/packaged/run.ts',
     '  assert.equal(instance.passed, 7);',
     '  assert.equal(instance.passed, 7);\n'
     "  await launch(process.execPath, [path.join(ROOT, 'out/test/startup-cache/run.js'), '--expect-clean', `--packaged-exe=${exe}`]);\n"
     "  const startupCache = JSON.parse(fs.readFileSync(path.join(ROOT, 'test-results/startup-cache-packaged.json'), 'utf8')) as { outcome: string; checks: string[] };\n"
     "  assert.equal(startupCache.outcome, 'passed'); assert.equal(startupCache.checks.length, 7);"),
    ('test/packaged/run.ts',
     "  fs.writeFileSync(path.join(ROOT, 'test-results/packaged-results.json'), JSON.stringify({ results, passed: results.length + instance.passed + native.passed, production: exe, fixture, profile: DATA }, null, 2));\n  console.log(`Packaged summary: ${results.length + instance.passed + native.passed} PASS`);",
     "  const passed = results.length + instance.passed + native.passed + startupCache.checks.length;\n"
     "  fs.writeFileSync(path.join(ROOT, 'test-results/packaged-results.json'), JSON.stringify({ results, passed, production: exe, fixture, profile: DATA }, null, 2));\n"
     "  console.log(`Packaged summary: ${passed} PASS`);"),
])
