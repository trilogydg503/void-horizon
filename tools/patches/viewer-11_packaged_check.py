"""Packaged document-viewer check: Markdown, DOCX and an inline PDF from inside ASAR.

Covers what only the package can prove: the conversion worker, markdown-it/mammoth and the
DOMPurify file load from ASAR, the pipeline's PDF header rule and the built-in PDF viewer
frames in the fused production runtime. Disposable fixture data and a loopback server only.
"""
from patchlib import apply

ROUTE = '''  const server = http.createServer((request, response) => {
    const viewerDocument = request.url === '/viewer.md' ? { type: 'text/markdown', body: Buffer.from('# Packaged viewer\\n\\n<script>window.__ran = 1</script>') }
      : request.url === '/viewer.docx' ? { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', body: minimalDocx(['Packaged viewer', { text: 'script link', link: 'javascript:alert(1)' }]) }
        : request.url === '/viewer.pdf' ? { type: 'application/pdf', body: minimalPdf('PACKAGED VIEWER') } : undefined;
    if (viewerDocument) {
      response.writeHead(200, { 'content-type': viewerDocument.type, ...(viewerDocument.type === 'application/pdf' ? {} : { 'content-disposition': `attachment; filename="${request.url!.slice(1)}"` }) });
      response.end(viewerDocument.body); return;
    }
'''

STAGE = '''    pass('BUG-046 packaged blob and data link downloads save exact bytes with page attribution and ZoneId=3');

    stage = 'packaged document viewer';
    const viewerBase = `http://127.0.0.1:${address.port}`;
    for (const [name, selector] of [['viewer.md', 'article h1'], ['viewer.docx', 'article p'], ['viewer.pdf', '']] as const) {
      const documentTab = shell.tabs.createTab(profile);
      await shell.tabs.navigate(documentTab, `${viewerBase}/${name}`).catch(() => undefined);
      await wait(() => documentTab.contents.getURL().startsWith('horizon-viewer://document/') && !documentTab.contents.isLoading());
      assert.equal(shell.state().tabs.find((item) => item.id === documentTab.id)?.viewer?.status, 'ready', name);
      if (selector) {
        await wait(async () => await js<string | null>(documentTab.contents, `document.querySelector(${JSON.stringify(selector)})?.textContent ?? null`) === 'Packaged viewer');
        assert.equal(await js(documentTab.contents, "document.querySelectorAll('script, a[href]').length + (window.__ran ?? 0)"), 0);
      } else {
        const documentUrl = documentTab.contents.getURL();
        await wait(() => documentTab.contents.mainFrame.framesInSubtree.some((frame) => frame !== documentTab.contents.mainFrame && frame.url === documentUrl));
      }
      await shell.tabs.closeTab(documentTab.id);
    }
    assert.equal(profile.downloads.list(shell.window.id).some((row) => row.name.startsWith('viewer.')), false);
    pass('packaged viewer converts Markdown/DOCX in its ASAR worker, cleans them with DOMPurify and shows inline PDFs in the built-in viewer');
'''

apply('packaged document viewer check', [
    ('test/packaged/run.ts', "assert.equal(native.passed, 31);", "assert.equal(native.passed, 32);"),
    ('test/packaged/native.ts',
     "import { PlayerFixture } from '../fixtures/youtube-player';\n",
     "import { PlayerFixture } from '../fixtures/youtube-player';\n"
     "import { minimalPdf } from '../fixtures/pdf';\n"
     "import { minimalDocx } from '../fixtures/zip';\n"),
    ('test/packaged/native.ts', "  const server = http.createServer((request, response) => {\n", ROUTE),
    ('test/packaged/native.ts',
     "    pass('BUG-046 packaged blob and data link downloads save exact bytes with page attribution and ZoneId=3');\n",
     STAGE),
])
