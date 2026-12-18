"""BUG-157: a half-deleted app-<version> folder blocked updates ("already exists but does not match the release").

- scripts/uninstall.ps1 renames each version folder to a staging-<16 hex> name before deleting it. A file in use makes
  the rename fail before anything is deleted (the folder stays whole and is reported); a failure while deleting leaves
  only a staging- folder, which the updater and a rerun of the uninstaller clean up.
- src/main/update/share-ops.ts sets aside an existing app-<version> that does not match the signed release (it is
  always newer than the running version, never the active folder) and copies the release again. Stale staging
  folders that cannot be removed yet no longer fail the download.
- Tests: unit (re-download after a change on disk), app-update (Return re-copies a tampered kept folder) and install
  (a file in use leaves the version folder complete).

Run: python "tools\\patches\\BUG-157_no_half_deleted_version_folders.py"  (idempotent)
RED first: python "tools\\patches\\BUG-157_no_half_deleted_version_folders.py" --tests-only
"""
import sys

from patchlib import apply

NAME = 'BUG-157_no_half_deleted_version_folders'

SOURCE = [
    ('scripts/uninstall.ps1',
     "        foreach ($item in @(Get-ChildItem -LiteralPath $root -Force)) {\n"
     "            if (($item.PSIsContainer -and $item.Name -match $ours) -or (-not $item.PSIsContainer -and $item.Name -match $files)) {\n"
     "                try { Remove-Tree $item.FullName } catch { $problems.Add(\"Could not delete $($item.FullName): $($_.Exception.Message)\") }\n"
     "            }\n"
     "        }\n",
     "        foreach ($item in @(Get-ChildItem -LiteralPath $root -Force)) {\n"
     "            if ($item.PSIsContainer -and $item.Name -match $ours) {\n"
     "                # BUG-157: rename first. A file in use makes the rename fail before anything is deleted, and a failure\n"
     "                # while deleting leaves a staging- folder, never a half version folder that the updater would refuse.\n"
     "                $trash = $item.FullName\n"
     "                if ($item.Name -notmatch '^staging-') {\n"
     "                    $trash = Join-Path $root ('staging-' + [guid]::NewGuid().ToString('N').Substring(0, 16))\n"
     "                    try { [IO.Directory]::Move($item.FullName, $trash) }\n"
     "                    catch { $problems.Add(\"Could not remove $($item.FullName): a file in it is in use. $($_.Exception.Message)\"); continue }\n"
     "                }\n"
     "                try { Remove-Tree $trash } catch { $problems.Add(\"Could not finish deleting $trash (was $($item.Name)): $($_.Exception.Message)\") }\n"
     "            } elseif (-not $item.PSIsContainer -and $item.Name -match $files) {\n"
     "                try { Remove-Tree $item.FullName } catch { $problems.Add(\"Could not delete $($item.FullName): $($_.Exception.Message)\") }\n"
     "            }\n"
     "        }\n"),

    ('src/main/update/share-ops.ts',
     "/** Leftover staging folders from an interrupted download (our own exact names only). */\n"
     "export function removeStaleStaging(root: string): void {\n"
     "  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {\n"
     "    if (entry.isDirectory() && STAGING.test(entry.name)) fs.rmSync(path.join(root, entry.name), { recursive: true, force: true });\n"
     "  }\n"
     "}\n",
     "/** Leftover staging folders from an interrupted download (our own exact names only). */\n"
     "export function removeStaleStaging(root: string): void {\n"
     "  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {\n"
     "    if (!entry.isDirectory() || !STAGING.test(entry.name)) continue;\n"
     "    // BUG-157: one that is still in use is removed by a later check, and never blocks this one.\n"
     "    try { fs.rmSync(path.join(root, entry.name), { recursive: true, force: true }); } catch { /* Retried next time. */ }\n"
     "  }\n"
     "}\n"),
    ('src/main/update/share-ops.ts',
     "  if (fs.existsSync(target)) {\n"
     "    let checked = 0;\n"
     "    for (const file of manifest.files) {\n"
     "      if (!await matches(path.join(target, ...file.path.split('/')), file.size, file.sha256, () => progress(checked, total))) {\n"
     "        throw new UpdateRefusal(`app-${manifest.version} already exists but does not match the release. Remove that folder from ${request.root}, then check again.`);\n"
     "      }\n"
     "      checked += file.size; progress(checked, total);\n"
     "    }\n"
     "    progress(total, total);\n"
     "    return { version: manifest.version, reused: manifest.files.length, copied: 0 };\n"
     "  }\n",
     "  if (fs.existsSync(target)) {\n"
     "    let checked = 0; let intact = true;\n"
     "    for (const file of manifest.files) {\n"
     "      if (!await matches(path.join(target, ...file.path.split('/')), file.size, file.sha256, () => progress(checked, total))) { intact = false; break; }\n"
     "      checked += file.size; progress(checked, total);\n"
     "    }\n"
     "    if (intact) {\n"
     "      progress(total, total);\n"
     "      return { version: manifest.version, reused: manifest.files.length, copied: 0 };\n"
     "    }\n"
     "    // BUG-157: a copy that does not match (half deleted, or changed on disk) is never used. It is always newer than\n"
     "    // the running version, so never the active folder: set it aside under a staging name (removed below with the\n"
     "    // other leftovers) and copy the release again, verifying every file.\n"
     "    try { fs.renameSync(target, path.join(request.root, `staging-${crypto.randomBytes(8).toString('hex')}`)); } catch (error: unknown) {\n"
     "      const code = (error as NodeJS.ErrnoException).code ?? 'error';\n"
     "      throw new UpdateRefusal(`app-${manifest.version} does not match the release and could not be replaced (${code}); a file in it may be in use. Remove that folder from ${request.root}, then check again.`);\n"
     "    }\n"
     "  }\n"),
]

TESTS = [
    ('test/unit/update-share-ops.test.ts',
     "  fs.writeFileSync(path.join(root, 'app-0.1.1', 'resources', 'new.txt'), 'changed on disk');\n"
     "  await assert.rejects(downloadRelease(request(), () => undefined), /app-0\\.1\\.1 already exists but does not match/);\n",
     "  // BUG-157: a kept copy that no longer matches (changed on disk, or half deleted) is set aside and copied again.\n"
     "  fs.writeFileSync(path.join(root, 'app-0.1.1', 'resources', 'new.txt'), 'changed on disk');\n"
     "  fs.rmSync(path.join(root, 'app-0.1.1', 'locales'), { recursive: true });\n"
     "  const recopied = await downloadRelease(request(), () => undefined);\n"
     "  assert.equal(recopied.version, '0.1.1'); assert.ok(recopied.copied >= 1, JSON.stringify(recopied));\n"
     "  for (const file of (await readManifest(share, key.pem)).files) assert.equal(sha256(path.join(root, 'app-0.1.1', ...file.path.split('/'))), file.sha256);\n"
     "  assert.deepEqual(entries(), ['app-0.1.0', 'app-0.1.1', 'staging-keep-me'], 'the set-aside copy is removed with the other leftovers');\n"),
    ('test/app-update/run.ts',
     "      fs.writeFileSync(kept, 'ABC'); answer = true;\n"
     "      await backClick('about-return'); await wait(() => back.state.status === 'failed');\n"
     "      assert.match(back.state.detail, /app-0\\.1\\.1 already exists but does not match the release/);\n"
     "      assert.equal(back.state.returnTo, '0.1.1', 'a refused return can be retried after repair');\n"
     "      fs.writeFileSync(kept, 'abc');\n"
     "      await backClick('about-return'); await wait(() => back.state.status === 'ready');\n",
     "      // BUG-157: a kept folder changed on disk is never used; Return copies the release again and verifies it.\n"
     "      fs.writeFileSync(kept, 'ABC'); answer = true;\n"
     "      await backClick('about-return'); await wait(() => back.state.status === 'ready');\n"
     "      assert.equal(fs.readFileSync(kept, 'utf8'), 'abc', 'the changed file was replaced by the verified release');\n"
     "      assert.deepEqual(fs.readdirSync(install).filter((name) => name.startsWith('staging-')), []);\n"),
    ('test/app-update/run.ts',
     "      pass('BUG-114: after an owner rollback, checks skip 0.1.1; Return asks, re-verifies the kept folder (refusing tampering) and restarts only on Restart');\n",
     "      pass('BUG-114: after an owner rollback, checks skip 0.1.1; Return asks, re-verifies the kept folder (BUG-157: re-copies a changed one) and restarts only on Restart');\n"),
    ('test/install/run.ts',
     "  // As Settings > Apps runs it: the copy inside the install folder, which also deletes itself.\n",
     "  // BUG-157: a file in use never leaves a version folder half deleted (the updater would refuse it).\n"
     "  const versionFiles = ['VOID HORIZON.exe', path.join('resources', 'app.asar'), path.join('locales', 'en-US.pak')].map((file) => path.join(root, 'app-0.2.0', file));\n"
     "  const inUse = holder(path.join(root, 'app-0.2.0', 'locales', 'en-US.pak'));\n"
     "  await waitFor(inUse, 'held');\n"
     "  const partial = uninstall(root, '-Yes');\n"
     "  await stop(inUse);\n"
     "  assert.notEqual(partial.status, 0); assert.match(partial.output, /a file in it is in use/); assert.match(partial.output, /not completely removed/);\n"
     "  for (const file of versionFiles) assert.ok(fs.existsSync(file), `${file} is still there: ${partial.output}`);\n"
     "  assert.deepEqual(entries(root).filter((name) => name.startsWith('staging-')), [], partial.output);\n"
     "  assert.ok(appsEntry(APPS_KEY) !== null && fs.existsSync(path.join(root, 'uninstall.ps1')), 'it can be run again from Settings > Apps');\n"
     "  pass('BUG-157: a version folder with a file in use stays complete under its own name and is reported; the uninstaller stays to run again');\n"
     "\n"
     "  // As Settings > Apps runs it: the copy inside the install folder, which also deletes itself.\n"),
]

if __name__ == '__main__':
    apply(NAME, TESTS if '--tests-only' in sys.argv else TESTS + SOURCE)
