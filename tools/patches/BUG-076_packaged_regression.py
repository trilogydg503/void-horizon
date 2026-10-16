"""Require actual embedded original-byte saves from the fresh Windows ASAR companion."""
from patchlib import apply

apply('BUG-076 packaged original PDF save', [
    ('test/packaged/native.ts',
     '  let retryRequests = 0;',
     '  let retryRequests = 0; let embeddedPdfRequests = 0;'),
    ('test/packaged/native.ts',
     "    const viewerDocument = request.url === '/viewer.md'",
     """    if (request.url === '/embedded-original') {
      response.writeHead(200, { 'content-type': 'text/html' });
      response.end('<!doctype html><iframe src="/embedded-original.pdf" width="600" height="500"></iframe>'); return;
    }
    if (request.url === '/embedded-original.pdf') {
      embeddedPdfRequests++;
      if (embeddedPdfRequests > 1) { response.writeHead(410); response.end('expired'); return; }
      response.writeHead(200, { 'content-type': 'application/pdf', 'cache-control': 'no-store' });
      response.end(minimalPdf('PACKAGED ORIGINAL PDF')); return;
    }
    const viewerDocument = request.url === '/viewer.md'"""),
    ('test/packaged/native.ts',
     "    pass('packaged viewer converts Markdown/DOCX in its ASAR worker, cleans them with DOMPurify and shows inline PDFs in the built-in viewer');",
     """    pass('packaged viewer converts Markdown/DOCX in its ASAR worker, cleans them with DOMPurify and shows inline PDFs in the built-in viewer');
    stage = 'BUG-076 packaged original PDF save';
    const embedded = shell.tabs.createTab(profile);
    await shell.tabs.navigate(embedded, `${viewerBase}/embedded-original`);
    await wait(async () => {
      const component = embedded.contents.mainFrame.framesInSubtree.find((frame) => frame.url === 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/index.html');
      return !!component && await component.executeJavaScript("document.querySelector('pdf-viewer')?.loadProgress_ ?? 0") === 100;
    });
    const previousPdfIds = new Set(downloadRows().map((row) => row.id));
    await shell.command({ action: 'viewer-download', id: embedded.id });
    await wait(() => downloadRows().some((row) => !previousPdfIds.has(row.id) && row.status === 'completed'));
    const savedPdf = downloadRows().find((row) => !previousPdfIds.has(row.id))!;
    assert.deepEqual(fs.readFileSync(savedPdf.path), minimalPdf('PACKAGED ORIGINAL PDF'));
    assert.match(fs.readFileSync(`${savedPdf.path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
    assert.equal(embeddedPdfRequests, 1); assert.equal(savedPdf.retryable, false);
    await shell.tabs.closeTab(embedded.id);
    pass('BUG-076 ASAR original PDF export saves identical bytes with ZoneId and no expired-URL refetch');"""),
    ('test/packaged/run.ts', '  assert.equal(native.passed, 32);', '  assert.equal(native.passed, 33);'),
])
