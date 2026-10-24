"""Reset inactivity only on actual streamed copy/hash work, with bounded IPC rate."""
from patchlib import apply

apply('BUG-099 report transfer activity', [
    ('src/main/update/share-ops.ts',
     """async function hashFile(file: string): Promise<string> {
  const digest = crypto.createHash('sha256');
  await pipeline(fs.createReadStream(file), new Transform({ transform(chunk: Buffer, _encoding, done) { digest.update(chunk); done(); } }));
  return digest.digest('hex');
}
async function matches(file: string, size: number, sha256: string): Promise<boolean> {
""",
     """async function hashFile(file: string, expectedSize: number, activity: () => void): Promise<string> {
  const digest = crypto.createHash('sha256'); let size = 0;
  await pipeline(fs.createReadStream(file), new Transform({ transform(chunk: Buffer, _encoding, done) {
    if (chunk.length > expectedSize - size) { done(new Error('Local file changed size')); return; }
    size += chunk.length; digest.update(chunk); activity(); done();
  } }));
  if (size !== expectedSize) throw new Error('Local file changed size');
  return digest.digest('hex');
}
async function matches(file: string, size: number, sha256: string, activity: () => void): Promise<boolean> {
"""),
    ('src/main/update/share-ops.ts',
     'await hashFile(file) === sha256', 'await hashFile(file, size, activity) === sha256'),
    ('src/main/update/share-ops.ts',
     'async function copyHashed(from: string, to: string, file: ManifestFile): Promise<void>',
     'async function copyHashed(from: string, to: string, file: ManifestFile, progress: (size: number) => void): Promise<void>'),
    ('src/main/update/share-ops.ts',
     '    digest.update(chunk); size += chunk.length; done(null, chunk);',
     '    digest.update(chunk); size += chunk.length; progress(size); done(null, chunk);'),
    ('src/main/update/share-ops.ts',
     """  if (fs.existsSync(target)) {
    for (const file of manifest.files) {
      if (!await matches(path.join(target, ...file.path.split('/')), file.size, file.sha256)) {
""",
     """  if (fs.existsSync(target)) {
    let checked = 0;
    for (const file of manifest.files) {
      if (!await matches(path.join(target, ...file.path.split('/')), file.size, file.sha256, () => progress(checked, total))) {
"""),
    ('src/main/update/share-ops.ts',
     """        throw new UpdateRefusal(`app-${manifest.version} already exists but does not match the release. Remove that folder from ${request.root}, then check again.`);
      }
    }
""",
     """        throw new UpdateRefusal(`app-${manifest.version} already exists but does not match the release. Remove that folder from ${request.root}, then check again.`);
      }
      checked += file.size; progress(checked, total);
    }
"""),
    ('src/main/update/share-ops.ts',
     'if (await matches(local, file.size, file.sha256)) { await copyHashed(local, to, file); reused++; }',
     'if (await matches(local, file.size, file.sha256, () => progress(done, total))) { await copyHashed(local, to, file, (size) => progress(done + size, total)); reused++; }'),
    ('src/main/update/share-ops.ts',
     'await copyHashed(path.join(source, ...parts), to, file).catch',
     'await copyHashed(path.join(source, ...parts), to, file, (size) => progress(done + size, total)).catch'),
    ('src/main/update/share-worker.ts',
     "import { UpdateRefusal } from './manifest';",
     "import { UpdateRefusal } from './manifest';\nimport { transferProgress } from './transfer-progress';"),
    ('src/main/update/share-worker.ts',
     """        let last = 0;
        const result = await downloadRelease(message.request, (done, total) => {
          const now = Date.now();
          if (done === total || now - last >= 250) { last = now; send({ type: 'progress', done, total }); }
        });
""",
     """        const result = await downloadRelease(message.request,
          transferProgress((done, total) => send({ type: 'progress', done, total })));
"""),
])
