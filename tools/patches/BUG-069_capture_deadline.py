"""Bound optional screenshot requests, including unresolved compositor promises."""
from patchlib import apply

apply('BUG-069 screenshot deadline', [
    ('test/capture.ts', 'file: string, attempts = 3): Promise<boolean>', 'file: string, attempts = 3, deadlineMs = 3000): Promise<boolean>'),
    ('test/capture.ts', "  let failure = 'empty image';", "  let failure = 'empty image'; let tried = 0;"),
    ('test/capture.ts', '''    try {
      const image = await contents.capturePage();''', '''    tried = attempt;
    let deadline: NodeJS.Timeout | undefined;
    try {
      const image = await Promise.race([
        contents.capturePage(),
        new Promise<undefined>((resolve) => { deadline = setTimeout(() => resolve(undefined), deadlineMs); }),
      ]);
      if (image === undefined) {
        failure = `capture did not settle within ${deadlineMs} ms`;
        break; // No second native capture while the first remains pending.
      }'''),
    ('test/capture.ts', '''      failure = error instanceof Error ? error.message : String(error);
    }
    if (!contents.isDestroyed())''', '''      failure = error instanceof Error ? error.message : String(error);
    } finally { clearTimeout(deadline); }
    if (!contents.isDestroyed())'''),
    ('test/capture.ts', 'after ${attempts} attempts: ${failure}', 'after ${tried} attempts: ${failure}'),
    ('test/unit/capture.test.ts', "test('a transient refusal or empty frame is retried and then written',", '''test('a pending capture is bounded, does not stack native requests and cannot write a late artifact', async () => {
  const file = artifactPath(); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, 'stale');
  let release!: (image: unknown) => void; let calls = 0;
  const contents = { capturePage: () => { calls++; return new Promise((resolve) => { release = resolve; }); } } as unknown as WebContents;
  assert.equal(await captureArtifact(contents, file, 3, 25), false);
  assert.equal(calls, 1); assert.equal(fs.existsSync(file), false);
  release({ isEmpty: () => false, toPNG: () => Buffer.from('late') });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(fs.existsSync(file), false);
});

test('a transient refusal or empty frame is retried and then written','''),
])
