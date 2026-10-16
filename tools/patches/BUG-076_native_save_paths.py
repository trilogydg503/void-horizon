"""Cover component Save, Ask/cancel, POST and private original-byte saving."""
import sys
from patchlib import ROOT, apply

source = (ROOT / 'test/pdf-popups/run.ts').read_text(encoding='utf-8')
if all(marker in source for marker in ['beforeNative', 'let answers = 0;', '/post-embedded', 'privateSave.path']):
    print('BUG-076 native save paths: 0 changes, present with subsequent block/lifecycle coverage')
    sys.exit(0)

apply('BUG-076 native save paths', [
    ('test/pdf-popups/run.ts',
     "import { app, type WebContents, type WebFrameMain } from 'electron';",
     "import { app, dialog, type WebContents, type WebFrameMain } from 'electron';"),
    ('test/pdf-popups/run.ts',
     "    if (url.pathname === '/embedded') {",
     """    if (url.pathname === '/post-embedded') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<!doctype html><title>POST PDF</title><iframe name="statement" width="700" height="500"></iframe><form method="POST" action="/post-embedded.pdf" target="statement"><input name="statement" value="fixture"></form><script>document.querySelector("form").submit()</script>'); return;
    }
    if (url.pathname === '/embedded') {"""),
    ('test/pdf-popups/run.ts',
     "    pass('BUG-076: embedded HTTP Save preserves original bytes and ZoneId with exactly one server request');",
     """    pass('BUG-076: embedded HTTP Save preserves original bytes and ZoneId with exactly one server request');
    // The PDFium toolbar's own original Save must also avoid its old URL-refetch path.
    const beforeNative = new Set(profile.downloads.list(browser.window.id).map((row) => row.id));
    await embeddedFrame.executeJavaScript("document.querySelector('pdf-viewer').shadowRoot.querySelector('viewer-toolbar').shadowRoot.querySelector('viewer-download-controls').shadowRoot.querySelector('#save').click()", true);
    await wait(() => profile.downloads.list(browser.window.id).some((row) => !beforeNative.has(row.id) && row.status === 'completed'));
    const nativeSave = profile.downloads.list(browser.window.id).find((row) => !beforeNative.has(row.id))!;
    assert.deepEqual(fs.readFileSync(nativeSave.path), pdf); assert.equal(count('/embedded.pdf'), 1);
    assert.match(nativeSave.source, /embedded\\.pdf$/); assert.equal(nativeSave.retryable, false);
    pass('BUG-076: PDFium original Save uses the same local bytes and normal download records without Retry');

    const originalDialog = dialog.showSaveDialog.bind(dialog);
    profile.downloads.setAskWhereToSave(true);
    let answers = 0;
    const chosen = path.join(temporary, 'chosen-embedded.pdf');
    dialog.showSaveDialog = (...args: unknown[]) => {
      assert.equal(args[0], browser.window); answers++;
      return Promise.resolve(answers === 1 ? { canceled: true, filePath: '' } : { canceled: false, filePath: chosen });
    };
    try {
      const prior = new Set(profile.downloads.list(browser.window.id).map((row) => row.id));
      await command({ action: 'viewer-download', id: embedded.id });
      await wait(() => profile.downloads.list(browser.window.id).some((row) => !prior.has(row.id) && row.status === 'cancelled' && !row.choosing));
      assert.equal(fs.existsSync(chosen), false);
      await command({ action: 'viewer-download', id: embedded.id });
      await wait(() => profile.downloads.list(browser.window.id).some((row) => row.path === chosen && row.status === 'completed'));
      assert.equal(answers, 2); assert.deepEqual(fs.readFileSync(chosen), pdf);
      assert.match(fs.readFileSync(`${chosen}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
      assert.equal(count('/embedded.pdf'), 1);
      pass('BUG-076: owned Ask/cancel/save keeps original bytes and ZoneId without a second request');
    } finally { dialog.showSaveDialog = originalDialog; profile.downloads.setAskWhereToSave(false); }

    stage = 'embedded POST save';
    await command({ action: 'new-tab' });
    await command({ action: 'navigate', input: `${origin}/post-embedded` });
    const post = browser.tabs.active!; await readyPdf(post);
    const priorPost = new Set(profile.downloads.list(browser.window.id).map((row) => row.id));
    await command({ action: 'viewer-download', id: post.id });
    await wait(() => profile.downloads.list(browser.window.id).some((row) => !priorPost.has(row.id) && row.status === 'completed'));
    const postSave = profile.downloads.list(browser.window.id).find((row) => !priorPost.has(row.id))!;
    assert.deepEqual(fs.readFileSync(postSave.path), pdf); assert.equal(count('/post-embedded.pdf'), 1);
    pass('BUG-076: a one-time embedded POST result saves its received original bytes without resubmitting');"""),
    ('test/pdf-popups/run.ts',
     "    assert.equal(count('/private.pdf'), 1);\n    privateBrowser.window.destroy();",
     """    assert.equal(count('/private.pdf'), 1);
    await privateBrowser.command({ action: 'viewer-download', id: privateBrowser.tabs.active!.id });
    await wait(() => privateProfile.downloads.list(privateBrowser.window.id).some((row) => row.status === 'completed'));
    const privateSave = privateProfile.downloads.list(privateBrowser.window.id).find((row) => row.status === 'completed')!;
    assert.deepEqual(fs.readFileSync(privateSave.path), pdf); assert.equal(count('/private.pdf'), 1);
    privateBrowser.window.destroy();"""),
    ('test/pdf-popups/run.ts',
     "    pass('private PDF rendering stays in the disposable private session and disposes with it');",
     """    assert.equal(fs.existsSync(privateSave.path), true, 'explicit private downloads remain on disk');
    pass('private PDF renders/saves once, disposes its component/session and keeps only its explicit saved download');"""),
])
