"""Enforce signed sizes while copying; recheck locally reused bytes too."""
from patchlib import already_applied, apply

# BUG-099 later reworked copyHashed, so the anchors below no longer exist once applied.
already_applied('BUG-097 bounded release copies', [
    ('src/main/update/share-ops.ts', 'if (chunk.length > file.size - size) { done(refuse()); return; }'),
    ('scripts/install-from-share.ps1', 'function Copy-Bounded([string]$from, [string]$to, [long]$expected) {'),
])

apply('BUG-097 bounded release copies', [
    ('src/main/update/share-ops.ts',
     'verifySignedManifest, type ReleaseManifest', 'verifySignedManifest, type ManifestFile, type ReleaseManifest'),
    ('src/main/update/share-ops.ts',
     """async function copyHashed(from: string, to: string): Promise<{ size: number; sha256: string }> {
  const digest = crypto.createHash('sha256'); let size = 0;
  const counter = new Transform({ transform(chunk: Buffer, _encoding, done) { digest.update(chunk); size += chunk.length; done(null, chunk); } });
  await pipeline(fs.createReadStream(from), counter, fs.createWriteStream(to, { flags: 'wx' }));
  return { size, sha256: digest.digest('hex') };
}
""",
     """async function copyHashed(from: string, to: string, file: ManifestFile): Promise<void> {
  const refuse = (): UpdateRefusal => new UpdateRefusal(`${file.path} does not match the signed release; the update was refused.`);
  const digest = crypto.createHash('sha256'); let size = 0;
  const counter = new Transform({ transform(chunk: Buffer, _encoding, done) {
    // Reject the first excess chunk before it reaches disk, even if the source grows.
    if (chunk.length > file.size - size) { done(refuse()); return; }
    digest.update(chunk); size += chunk.length; done(null, chunk);
  } });
  await pipeline(fs.createReadStream(from), counter, fs.createWriteStream(to, { flags: 'wx' }));
  if (size !== file.size || digest.digest('hex') !== file.sha256) throw refuse();
}
"""),
    ('src/main/update/share-ops.ts',
     """      if (await matches(local, file.size, file.sha256)) { await fs.promises.copyFile(local, to, fs.constants.COPYFILE_EXCL); reused++; }
      else {
        const result = await copyHashed(path.join(source, ...parts), to).catch((error: unknown) => {
          const code = (error as NodeJS.ErrnoException).code;
          throw new UpdateRefusal(code === 'ENOENT' ? `The share is missing ${file.path} for ${manifest.version}.` : `Copying ${file.path} from the share failed (${code ?? 'error'}).`);
        });
        if (result.size !== file.size || result.sha256 !== file.sha256) throw new UpdateRefusal(`${file.path} on the share does not match the signed release; the update was refused.`);
        copied++;
      }
""",
     """      if (await matches(local, file.size, file.sha256)) { await copyHashed(local, to, file); reused++; }
      else {
        await copyHashed(path.join(source, ...parts), to, file).catch((error: unknown) => {
          if (error instanceof UpdateRefusal) throw error;
          const code = (error as NodeJS.ErrnoException).code;
          throw new UpdateRefusal(code === 'ENOENT' ? `The share is missing ${file.path} for ${manifest.version}.` : `Copying ${file.path} from the share failed (${code ?? 'error'}).`);
        });
        copied++;
      }
"""),
    ('scripts/install-from-share.ps1',
     'function Write-JsonAtomic([string]$path, $value) {\n',
     """# Never write more than the manifest permits, including if a source changes mid-copy.
function Copy-Bounded([string]$from, [string]$to, [long]$expected) {
    $inputFile = $null; $outputFile = $null
    try {
        $inputFile = [IO.File]::Open($from, 'Open', 'Read', 'Read')
        if ($inputFile.Length -gt $expected) { throw 'The share file exceeds its manifest size; nothing was installed.' }
        $outputFile = [IO.File]::Open($to, 'CreateNew', 'Write', 'None')
        $buffer = New-Object byte[] 65536
        $copied = [long]0
        while (($count = $inputFile.Read($buffer, 0, $buffer.Length)) -gt 0) {
            if ($count -gt ($expected - $copied)) { throw 'The share file exceeds its manifest size; nothing was installed.' }
            $outputFile.Write($buffer, 0, $count); $copied += $count
        }
    } finally {
        if ($null -ne $outputFile) { $outputFile.Dispose() }
        if ($null -ne $inputFile) { $inputFile.Dispose() }
    }
}
function Write-JsonAtomic([string]$path, $value) {
"""),
    ('scripts/install-from-share.ps1',
     "$source = Join-Path (Join-Path $shareRoot 'releases') $version\n",
     "if ($total -gt 4GB) { throw 'latest.json exceeds the 4 GiB release limit.' }\n$source = Join-Path (Join-Path $shareRoot 'releases') $version\n"),
    ('scripts/install-from-share.ps1',
     '            Copy-Item -LiteralPath $from -Destination $to\n',
     """            if ((Get-Item -LiteralPath $from).Length -gt $file.size) { throw "$($file.path) on the share does not match latest.json; nothing was installed (exceeds manifest size)." }
            Copy-Bounded $from $to ([long]$file.size)
"""),
    *[('test/unit/update-share-ops.test.ts',
       "  fs.writeFileSync(blob, '" + value + "');\n  await assert.rejects(downloadRelease(request(), () => undefined), /resources\\/new\\.txt on the share does not match the signed release/);",
       "  fs.writeFileSync(blob, '" + value + "');\n  await assert.rejects(downloadRelease(request(), () => undefined), /resources\\/new\\.txt.*does not match the signed release/);")
      for value in ['NEW', 'evil']],
])
