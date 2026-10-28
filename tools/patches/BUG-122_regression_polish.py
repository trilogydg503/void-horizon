from patchlib import apply
apply('BUG-122_regression_polish', [
    ('test/viewer-save-history/checks.ts', "  const documents = new Map<string, { type: string; bytes: Buffer }>([", "  fs.mkdirSync(data, { recursive: true });\n  const documents = new Map<string, { type: string; bytes: Buffer }>(["),
    ('test/viewer-save-history/checks.ts', '    let wordId = 0;', '    let wordId = 0; let savedCount = 0;'),
    ('test/viewer-save-history/checks.ts', '      const before = rows().length;\n      await command', "      const before = rows().length; assert.equal(before, savedCount, 'previewing alone is not a completed save');\n      await command"),
    ('test/viewer-save-history/checks.ts', "      assert.equal(counts.get('GET /' + name), 1, 'saved cached bytes must not be fetched again');", "      assert.equal(counts.get('GET /' + name), 1, 'saved cached bytes must not be fetched again');\n      savedCount++;"),
    ('test/viewer-save-history/checks.ts', '    const beforeAsk = rows().length;', "    await command({ action: 'activate', id: wordId });\n    const beforeAsk = rows().length;"),
    ('test/viewer-save-history/checks.ts', "    assert.equal(rows().length, beforePost + 1); assert.equal(counts.get('POST /export'), 1);", "    assert.equal(rows().length, beforePost + 1); assert.equal(latest().initiator, origin + '/'); assert.equal(counts.get('POST /export'), 1);"),
])
