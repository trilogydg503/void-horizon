"""Exercise the preview cap using a real unknown-length Chromium download."""
from patchlib import apply

apply('BUG-077 native transfer cap', [
    ('test/pdf-popups/run.ts',
     "import { clearViewerCache } from '../../src/main/document-viewer';",
     "import { clearViewerCache, viewerToken } from '../../src/main/document-viewer';"),
    ('test/pdf-popups/run.ts',
     "    if (url.pathname.endsWith('.pdf')) {",
     """    if (url.pathname === '/oversized.pdf') {
      res.writeHead(200, { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store', 'Content-Disposition': 'attachment; filename=oversized.pdf' });
      res.write(pdf);
      const chunk = Buffer.alloc(1024 * 1024, 32); let sent = 0;
      const write = (): void => {
        while (!res.destroyed && sent < 101) { sent++; if (!res.write(chunk)) { res.once('drain', write); return; } }
        if (!res.destroyed) res.end();
      };
      write(); return;
    }
    if (url.pathname.endsWith('.pdf')) {"""),
    ('test/pdf-popups/run.ts',
     "    stage = 'private generated document';",
     """    stage = 'unknown-length preview cap';
    await command({ action: 'new-tab' });
    await command({ action: 'navigate', input: `${origin}/oversized.pdf` });
    await wait(() => browser.state().tabs.some((tab) => tab.viewer?.status === 'failed'));
    const failedTab = browser.tabs.active!;
    await wait(() => !failedTab.contents.isLoading());
    const failed = profile.viewer.find(viewerToken(failedTab.contents.getURL()));
    assert.ok(failed); await failed.settled;
    assert.equal(failed.status, 'failed'); assert.equal(failed.item, undefined);
    assert.equal(fs.existsSync(failed.file), false);
    assert.match(await js<string>(failedTab.contents, 'document.body.textContent'), /100 MiB preview limit/);
    assert.equal(count('/oversized.pdf'), 1);
    pass('BUG-077: a real chunked preview over 100 MiB fails visibly, removes partial bytes and never refetches');

    stage = 'private generated document';"""),
])
