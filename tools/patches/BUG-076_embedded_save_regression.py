"""One-time embedded PDF Save must keep original bytes without another HTTP request."""
from patchlib import apply

apply('BUG-076 embedded one-time save regression', [
    ('test/pdf-popups/run.ts',
     "    pass('an HTTP PDF frame reaches PDFium 100%; the parent keeps its URL');",
     """    pass('an HTTP PDF frame reaches PDFium 100%; the parent keeps its URL');
    const embeddedFrame = await readyPdf(embedded);
    console.log('PDF export capabilities', await embeddedFrame.executeJavaScript(`(() => {
      const viewer = document.querySelector('pdf-viewer');
      return { block: typeof viewer?.currentController?.getSaveDataBlock,
        release: typeof viewer?.currentController?.releaseSaveInBlockBuffers,
        requestTypes: chrome.pdfViewerPrivate.SaveRequestType };
    })()`));
    const beforeEmbedded = new Set(profile.downloads.list(browser.window.id).map((row) => row.id));
    await command({ action: 'viewer-download', id: embedded.id });
    await wait(() => count('/embedded.pdf') > 1 || profile.downloads.list(browser.window.id).some((row) => !beforeEmbedded.has(row.id)));
    assert.equal(count('/embedded.pdf'), 1, 'saving a received embedded PDF must not refetch its expired URL');
    const embeddedSave = profile.downloads.list(browser.window.id).find((row) => !beforeEmbedded.has(row.id))!;
    await wait(() => profile.downloads.list(browser.window.id).find((row) => row.id === embeddedSave.id)?.status === 'completed');
    assert.deepEqual(fs.readFileSync(embeddedSave.path), pdf);
    assert.match(fs.readFileSync(`${embeddedSave.path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
    pass('BUG-076: embedded HTTP Save preserves original bytes and ZoneId with exactly one server request');"""),
])
