"""Prove that a signed three-byte entry cannot stream an oversized share file."""
from patchlib import already_applied, apply

already_applied('BUG-097 copy regression', [
    ('test/unit/update-share-ops.test.ts', "test('BUG-097: share copies stop at the signed size"),
])

apply('BUG-097 copy regression', [
    ('test/unit/update-share-ops.test.ts',
     "test('download reuses identical local files, streams the rest, verifies everything and refuses tampering', async () => {\n",
     """test('BUG-097: share copies stop at the signed size before writing excess bytes', async (context) => {
  const blob = path.join(share, 'releases', '0.1.1', 'resources', 'new.txt');
  const good = fs.readFileSync(blob);
  const original = fs.createReadStream;
  let readBytes = 0;
  context.mock.method(fs, 'createReadStream', (...args: Parameters<typeof fs.createReadStream>) => {
    const stream = original(...args);
    if (args[0] === blob) stream.on('data', (chunk) => { readBytes += chunk.length; });
    return stream;
  });
  try {
    fs.writeFileSync(blob, Buffer.alloc(2 * 1024 * 1024, 65));
    await assert.rejects(downloadRelease(request(), () => undefined), /does not match the signed release/);
    assert.ok(readBytes <= 128 * 1024, `read ${readBytes} bytes for a signed ${good.length}-byte file`);
    assert.deepEqual(entries(), ['app-0.1.0'], 'oversized copy leaves no staging or new app folder');
  } finally { fs.writeFileSync(blob, good); }
});

test('download reuses identical local files, streams the rest, verifies everything and refuses tampering', async () => {
"""),
])
