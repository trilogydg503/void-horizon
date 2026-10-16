"""Document viewer part 2 (PDF) / BUG-072 regression in the native viewer suite.

- A clicked inline PDF must open as a fetch-once document tab rendered by Chromium's
  built-in viewer (on incoming code it renders an empty viewer in the page's own tab).
- The built-in viewer's own Save becomes the trusted cached-copy save (no request, no row).
- An embedded PDF frame is neither downloaded nor turned into a document tab.
"""
import sys
from patchlib import ROOT, apply

# Later scripts insert before the same anchor, so contiguity cannot prove this was applied.
if "stage = 'PDF in the built-in viewer';" in (ROOT / 'test/viewer/run.ts').read_text(encoding='utf-8'):
    print('viewer PDF regression: 0 changes, already present')
    sys.exit(0)

STAGE =r'''    stage = 'PDF in the built-in viewer';
    await command({ action: 'activate', id: page.id });
    click(page.contents, 270);
    const pdf = await rendered('doc.pdf');
    assert.equal(count('GET /doc.pdf'), 1);
    assert.equal(page.contents.getURL(), `${origin}/page`, 'the page that linked the PDF stays open');
    const documentUrl = pdf.contents.getURL();
    // Built-in viewer: extension frame plus the stream frame that renders our cached document.
    await wait(() => pdf.contents.mainFrame.framesInSubtree.some((frame) => frame !== pdf.contents.mainFrame && frame.url === documentUrl));
    const extension = pdf.contents.mainFrame.framesInSubtree.find((frame) => frame.url.startsWith('chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/index.html'));
    assert.ok(extension, 'Chromium PDF viewer frame');
    assert.equal(browser.state().tabs.find((item) => item.id === pdf.id)?.viewer?.format, 'PDF');
    assert.equal(await evaluate(pdf.contents, 'typeof window.horizon + typeof require'), 'undefinedundefined');
    pass('a clicked inline PDF opens from one request in the built-in viewer inside a document tab (BUG-072)');
    await delay(500);
    if (await captureArtifact(pdf.contents, path.join(ROOT, 'test-results/viewer-pdf.png'))) console.log('PDF viewer screenshot captured for visual inspection');

    const rows = browser.state().downloads.length;
    const viewerSave: unknown = await extension.executeJavaScript(`(() => {
      const viewer = document.querySelector('pdf-viewer');
      const toolbar = viewer?.shadowRoot?.querySelector('viewer-toolbar');
      const controls = toolbar?.shadowRoot?.querySelector('viewer-download-controls');
      const button = controls?.shadowRoot?.querySelector('#save');
      if (!button) return false;
      button.click(); return true;
    })()`);
    assert.equal(viewerSave, true, 'built-in viewer Save button');
    const savedPdf = path.join(temporary, 'files', 'VOID HORIZON', 'doc.pdf');
    await wait(() => fs.existsSync(savedPdf) && fs.statSync(savedPdf).size > 0);
    assert.equal(fs.readFileSync(savedPdf).subarray(0, 5).toString(), '%PDF-');
    assert.match(zoneOf(savedPdf), /ZoneId=3/);
    assert.equal(browser.state().downloads.length, rows);
    assert.equal(count('GET /doc.pdf'), 1);
    pass("the PDF viewer's own Save keeps the cached bytes and ZoneId=3 with no new request or download row");

    const viewers = browser.state().tabs.filter((item) => item.viewer).length;
    await command({ action: 'new-tab' });
    await command({ action: 'navigate', input: `${origin}/framed` });
    const framed = browser.tabs.active;
    assert.ok(framed);
    await wait(() => !framed.contents.isLoading() && framed.contents.getURL().endsWith('/framed'));
    await delay(1200);
    assert.equal(count('GET /framed.pdf'), 1);
    assert.equal(browser.state().tabs.filter((item) => item.viewer).length, viewers);
    assert.equal(browser.state().downloads.some((item) => item.name.includes('framed')), false);
    pass('an embedded PDF frame is neither downloaded nor turned into a document tab');

    stage = 'private window';
'''

apply('viewer PDF regression', [
    ('test/viewer/run.ts',
     "import { captureArtifact } from '../capture';\n",
     "import { captureArtifact } from '../capture';\n"
     "import { minimalPdf } from '../fixtures/pdf';\n"),
    ('test/viewer/run.ts',
     '<a id="xlsx" style="top:80px" href="/sheet.xlsx">xlsx</a>',
     '<a id="xlsx" style="top:80px" href="/sheet.xlsx">xlsx</a><a id="pdf" style="top:240px" href="/doc.pdf">pdf</a>'),
    ('test/viewer/run.ts',
     "    if (url.pathname === '/slow-page') {",
     "    if (url.pathname === '/doc.pdf' || url.pathname === '/framed.pdf') { res.writeHead(200, { 'content-type': 'application/pdf', 'cache-control': 'no-store' }); res.end(minimalPdf('VOID PDF FIXTURE')); return; }\n"
     "    if (url.pathname === '/framed') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>framed</title><iframe src=\"/framed.pdf\" width=\"400\" height=\"300\"></iframe>'); return; }\n"
     "    if (url.pathname === '/slow-page') {"),
    ('test/viewer/run.ts', "    stage = 'private window';\n", STAGE),
])
