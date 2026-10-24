"""Verify streamed local reuse and installer size/aggregate bounds with small fixtures."""
from patchlib import apply

apply('BUG-097 reuse and installer regressions', [
    ('test/unit/update-share-ops.test.ts',
     "test('download reuses identical local files, streams the rest, verifies everything and refuses tampering', async () => {\n",
     """test('BUG-097: reused local bytes are verified as copied, even if changed after their reuse hash', async (context) => {
  const local = path.join(active, 'resources', 'big.bin'); const good = fs.readFileSync(local);
  const original = fs.createReadStream; let changed = false;
  context.mock.method(fs, 'createReadStream', (...args: Parameters<typeof fs.createReadStream>) => {
    const stream = original(...args);
    if (args[0] === local && !changed) stream.once('end', () => {
      changed = true; fs.writeFileSync(local, Buffer.alloc(good.length, 66));
    });
    return stream;
  });
  try {
    await assert.rejects(downloadRelease(request(), () => undefined), /big\\.bin.*does not match the signed release/);
    assert.equal(changed, true, 'the local file changed after its reuse hash');
    assert.deepEqual(entries(), ['app-0.1.0'], 'changed local bytes never become a ready version');
  } finally { fs.writeFileSync(local, good); }
});

test('download reuses identical local files, streams the rest, verifies everything and refuses tampering', async () => {
"""),
    ('test/install/run.ts',
     "  fs.writeFileSync(locale, 'tampered');\n",
     """  fs.writeFileSync(locale, Buffer.alloc(2 * 1024 * 1024, 65));
  const oversized = install(share, root, [desktop]);
  assert.notEqual(oversized.status, 0); assert.match(oversized.output, /exceeds manifest size/);
  assert.deepEqual(entries(root), ['app-0.1.0', 'current', 'install.json']);
  assert.equal(linkTarget(current), real(app));
  pass('BUG-097: oversized share bytes are refused before copying and leave current unchanged');

  fs.writeFileSync(locale, 'LOCALE'); // same length: the hash, rather than the size, must refuse it.
"""),
    ('test/install/run.ts',
     "  fs.writeFileSync(latest, signed);\n  pass('a path that leaves the install folder is refused before anything is created');\n",
     """  fs.writeFileSync(latest, signed);
  pass('a path that leaves the install folder is refused before anything is created');

  const tooLarge = JSON.parse(signed) as { files: { path: string; size: number; sha256: string }[] };
  tooLarge.files = ['VOID HORIZON.exe', 'resources/app.asar', 'one.bin', 'two.bin', 'three.bin']
    .map((file) => ({ path: file, size: 1024 ** 3, sha256: '0'.repeat(64) }));
  fs.writeFileSync(latest, JSON.stringify(tooLarge));
  const totalLimit = install(share, fresh, [desktop]);
  assert.notEqual(totalLimit.status, 0); assert.match(totalLimit.output, /4 GiB release limit/);
  assert.equal(fs.existsSync(fresh), false, 'aggregate limit fails before creating the install root');
  fs.writeFileSync(latest, signed);
  pass('BUG-097: aggregate manifest sizes above 4 GiB are refused without creating any files');
"""),
])
