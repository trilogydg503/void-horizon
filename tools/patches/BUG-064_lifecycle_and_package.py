"""Exercise repeated/refused saves, private late close and actual ASAR overwrite recovery."""
import sys
from patchlib import ROOT, apply

source = (ROOT / 'test/save-as/run.ts').read_text(encoding='utf-8')
packaged = (ROOT / 'test/packaged/native.ts').read_text(encoding='utf-8')
if 'BUG-064: private Save again avoids recent documents' in source and source.count('const failedPrivateTarget =') == 1 and packaged.count("stage = 'BUG-064 packaged locked replacement'") == 1 and 'import { holdFixtureFile }' in packaged and 'assert.equal(native.passed, 31)' in (ROOT / 'test/packaged/run.ts').read_text(encoding='utf-8'):
    print('BUG-064 lifecycle and package gates: 0 changes, cases already present including media additions')
    sys.exit(0)

apply('BUG-064 lifecycle and package gates', [
    ('test/save-as/run.ts', '      const requestCount = requests.length;\n      await releaseLock();', '''      const requestCount = requests.length;
      await command(other, { action: 'downloads-panel', open: true });
      await assert.rejects(command(other, { action: 'download-save-again', id: locked.id }), /does not belong/);
      await command(other, { action: 'downloads-panel', open: false });
      await assert.rejects(command(browser, { action: 'download-retry', id: locked.id }), /Use Save again/);
      for (const retryAnswer of [save(lockedTarget), save('\\\\\\\\server\\\\share\\\\refused.txt')]) {
        answers.push(retryAnswer);
        await command(browser, { action: 'download-save-again', id: locked.id });
        await wait(() => !record(browser, locked.id).choosing && answers.length === 0);
        assert.equal(record(browser, locked.id).status, 'save-failed');
        assert.equal(record(browser, locked.id).path, locked.path);
        assert.equal(fs.readFileSync(lockedTarget, 'utf8'), 'existing fixture must survive');
        assert.equal(fs.readFileSync(locked.path, 'utf8'), TEXT);
      }
      await releaseLock();'''),
    ('test/save-as/run.ts', "    pass('other windows cannot act on these downloads; one session handler; no unexpected or leftover dialogs');", '''    pass('other windows cannot act on these downloads; one session handler; no unexpected or leftover dialogs');

    stage = 'BUG-064 private retained save and late close';
    const savePrivateProfile = createPrivateProfile(shield);
    const savePrivate = new BrowserShell(ROOT, savePrivateProfile, status);
    const failedPrivateTarget = path.join(CHOSEN, 'private-locked.txt');
    fs.writeFileSync(failedPrivateTarget, 'existing private fixture');
    const unlockPrivate = await holdFixtureFile(failedPrivateTarget);
    try {
      await savePrivate.open(`${origin}/page`);
      await command(savePrivate, { action: 'downloads-panel', open: true });
      await command(savePrivate, { action: 'download-ask', enabled: true });
      answers.push(save(failedPrivateTarget));
      const failedPrivate = await finished(savePrivate, (await start(savePrivate, `${origin}/file?name=private-locked.txt&t=private-locked`)).id);
      assert.equal(failedPrivate.status, 'save-failed');
      const saveGate = deferred(); answers.push(saveGate);
      await command(savePrivate, { action: 'download-save-again', id: failedPrivate.id });
      await wait(() => record(savePrivate, failedPrivate.id).choosing && open === 1);
      assert.ok(calls.at(-1)!.options.properties!.includes('dontAddToRecent'));
      const privateViews = [savePrivate.ui.webContents, ...savePrivate.tabs.all.map((item) => item.contents)];
      savePrivate.window.destroy(); await wait(() => privateViews.every((contents) => contents.isDestroyed()));
      await disposePrivateProfile(savePrivateProfile);
      saveGate.release(save(path.join(CHOSEN, 'late-private.txt'))); await delay(150);
      assert.equal(fs.existsSync(path.join(CHOSEN, 'late-private.txt')), false);
      assert.equal(fs.readFileSync(failedPrivate.path, 'utf8'), TEXT); assert.match(zoneOf(failedPrivate.path), /ZoneId=3/);
      assert.equal(fs.readFileSync(failedPrivateTarget, 'utf8'), 'existing private fixture');
      assert.equal(savePrivateProfile.session.listenerCount('will-download'), 0);
      assert.equal(open, 0); assert.equal(answers.length, 0);
      pass('BUG-064: private Save again avoids recent documents, ignores a late closed-window answer and preserves retained bytes after disposal');
    } finally { await unlockPrivate(); if (!savePrivate.window.isDestroyed()) savePrivate.window.destroy(); }'''),
    ('test/packaged/native.ts', "import { downloadFolderChecks } from '../download-folder/checks';", "import { downloadFolderChecks } from '../download-folder/checks';\nimport { holdFixtureFile } from '../fixtures/file-lock';"),
    ('test/packaged/native.ts', "    stage = 'packaged web Retry';", '''    stage = 'BUG-064 packaged locked replacement';
    const locked = path.join(chosen, 'locked-replacement.txt');
    fs.writeFileSync(locked, 'existing packaged fixture');
    let unlock = await holdFixtureFile(locked);
    const saveBeforeLocked = dialog.showSaveDialog.bind(dialog);
    let cancelLocked = false; let lockedCalls = 0;
    dialog.showSaveDialog = (...args: unknown[]) => {
      assert.equal(args[0], shell.window); lockedCalls++;
      return Promise.resolve({ canceled: cancelLocked, filePath: cancelLocked ? '' : locked });
    };
    try {
      profile.downloads.setAskWhereToSave(true);
      const before = downloadRows().length;
      await tab.contents.executeJavaScript("{ const link=document.createElement('a'); link.href=URL.createObjectURL(new Blob(['VOID retained page bytes'],{type:'text/plain'})); link.download='locked-replacement.txt'; document.body.append(link); link.click(); }", true);
      await wait(() => downloadRows().length > before && latest().status === 'save-failed' && !latest().choosing);
      const failedSave = latest(); const retained = failedSave.path;
      assert.equal(fs.readFileSync(locked, 'utf8'), 'existing packaged fixture');
      assert.equal(fs.readFileSync(retained, 'utf8'), 'VOID retained page bytes');
      assert.match(fs.readFileSync(`${retained}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
      assert.equal(failedSave.retryable, false); assert.match(failedSave.detail, /EPERM/);
      await shell.command({ action: 'downloads-panel', open: true });
      await wait(() => js<boolean>(shell.ui.webContents, `document.querySelector('[data-id="${failedSave.id}"] [data-action=download-save-again]')?.hidden === false`));
      await unlock(); unlock = () => Promise.resolve();
      cancelLocked = true; await shell.command({ action: 'download-save-again', id: failedSave.id });
      await wait(() => lockedCalls === 2 && !latest().choosing);
      assert.equal(latest().status, 'save-failed'); assert.equal(fs.readFileSync(retained, 'utf8'), 'VOID retained page bytes');
      cancelLocked = false; await shell.command({ action: 'download-save-again', id: failedSave.id });
      await wait(() => latest().status === 'completed' && !latest().choosing);
      assert.equal(latest().path, locked); assert.equal(latest().id, failedSave.id); assert.equal(downloadRows().length, before + 1);
      assert.equal(fs.existsSync(retained), false); assert.equal(fs.readFileSync(locked, 'utf8'), 'VOID retained page bytes');
      assert.match(fs.readFileSync(`${locked}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
    } finally { await unlock(); dialog.showSaveDialog = saveBeforeLocked; profile.downloads.setAskWhereToSave(false); }
    pass('BUG-064 packaged page-generated locked replacement reports Save failed, preserves bytes/ZoneId, and Save again replaces after unlock without a new transfer');

    stage = 'packaged web Retry';'''),
    ('test/packaged/run.ts', '  assert.equal(native.passed, 30);', '  assert.equal(native.passed, 31);'),
])
