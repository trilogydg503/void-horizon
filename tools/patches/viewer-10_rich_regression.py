"""Document viewer parts 3-4: native Markdown and DOCX checks in the viewer suite.

Real transfers, worker conversion and the isolated DOMPurify renderer: raw HTML stays text,
only web links survive, images wait for Load images (and still pass Shield), View source
switches locally, rendered links navigate normally, DOCX renders read-only, a zip-bomb DOCX
is refused before decompression. Every document is requested once.
"""
import sys
from patchlib import ROOT, apply

# Inserted before the same anchor as earlier regressions: detect by its own stage marker.
if "stage = 'sanitizer';" in (ROOT / 'test/viewer/run.ts').read_text(encoding='utf-8'):
    print('viewer Markdown and DOCX regression: 0 changes, already present')
    sys.exit(0)

PNG ="iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="

ROUTES = '''    if (url.pathname === '/readme.md') { attachment('readme.md', 'text/markdown', README(origin)); return; }
    if (url.pathname === '/report.docx') { attachment('report.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', minimalDocx(['<b>not markup</b> & quarterly text', { text: 'Web link', link: `${origin}/docs/other` }, { text: 'Script link', link: 'javascript:window.__ran=3' }])); return; }
    if (url.pathname === '/bomb.docx') { attachment('bomb.docx', 'application/octet-stream', zip([{ name: 'word/document.xml', data: 'x'.repeat(4096), declaredSize: 100 * 1024 * 1024 }])); return; }
    if (url.pathname === '/docs/other') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><title>other</title><p>other page</p>'); return; }
    if (url.pathname === '/badge.png' || url.pathname === '/ad.png') { res.writeHead(200, { 'content-type': 'image/png' }); res.end(Buffer.from(PNG, 'base64')); return; }
    if (url.pathname === '/slow-page') {'''

STAGES = '''    stage = 'sanitizer';
    const cleaned = await sanitizeHtml([
      '<p onclick="x()">text</p><img src=x onerror="window.__ran=4"><img src="https://example.com/a.png"><img src="data:image/png;base64,AAAA">',
      '<a href="javascript:alert(1)">j</a><a href=" JaVaScRiPt:alert(1)">k</a><a href="https://example.com/" target="_blank">ok</a>',
      '<svg><script>alert(1)</script></svg><math><mi xlink:href="javascript:alert(1)">m</mi></math><iframe src="https://example.com"></iframe>',
      '<form action="https://example.com"><input name="q"></form><style>*{}</style><p style="color:red" id="clobber" name="x">s</p>',
      '<noscript><p title="</noscript><img src=x onerror=alert(1)>"></p></noscript>',
    ].join(''));
    assert.doesNotMatch(cleaned.html, /onclick|onerror|javascript:|<svg|<math|<iframe|<form|<input|<style|style=|id=|name=|target=|<script/i);
    assert.match(cleaned.html, /<img src="https:\\/\\/example.com\\/a.png">/);
    assert.match(cleaned.html, /<img src="data:image\\/png;base64,AAAA">/);
    assert.match(cleaned.html, /<a href="https:\\/\\/example.com\\/">ok<\\/a>/);
    assert.equal(cleaned.remoteImages, 1);
    await assert.rejects(sanitizeHtml('x'.repeat(SANITIZE_MAX_CHARS + 1)), /too large/);
    pass('the isolated DOMPurify renderer removes script, handlers, javascript: URLs, SVG/MathML, frames, forms, styles and mXSS payloads');

    stage = 'Markdown';
    await command({ action: 'new-tab' });
    await command({ action: 'navigate', input: `${origin}/readme.md` });
    const readme = await rendered('readme.md');
    assert.equal(await evaluate(readme.contents, "document.querySelector('article h1').textContent"), 'Fixture readme');
    assert.equal(await evaluate(readme.contents, "document.querySelectorAll('article script, article iframe').length + (window.__ran ?? 0)"), 0);
    assert.match(await evaluate<string>(readme.contents, "document.querySelector('article').textContent"), /<script>window.__ran = 1<\\/script>/);
    assert.deepEqual(await evaluate(readme.contents, "[...document.querySelectorAll('article a')].map((a) => a.getAttribute('href'))"), [`${origin}/docs/other`]);
    assert.equal(count('GET /badge.png') + count('GET /ad.png'), 0);
    await wait(async () => evaluate<boolean>(ui, "!document.getElementById('viewer-images').hidden"));
    assert.equal(await evaluate(ui, "document.getElementById('viewer-images').textContent"), 'Load images (2)');
    assert.equal(await evaluate(ui, "document.getElementById('viewer-source').hidden"), false);
    pass('Markdown renders raw HTML as text, keeps only web links (resolved to the source) and holds images back');

    await command({ action: 'viewer-images', id: readme.id });
    await wait(() => count('GET /badge.png') === 1);
    await delay(400);
    assert.equal(count('GET /ad.png'), 0, 'Shield still blocks a document image on a blocked host');
    assert.equal(count('GET /readme.md'), 1);
    await wait(async () => evaluate<boolean>(ui, "document.getElementById('viewer-images').hidden"));
    pass('Load images fetches document images once through Shield; the ad-host image stays blocked');

    await command({ action: 'viewer-source', id: readme.id });
    await wait(async () => (await evaluate<string>(readme.contents, "document.querySelector('pre')?.textContent ?? ''")).startsWith('# Fixture readme'));
    assert.equal(await evaluate(ui, "document.getElementById('viewer-source').textContent"), 'View rendered');
    await command({ action: 'viewer-source', id: readme.id });
    await wait(async () => evaluate<boolean>(readme.contents, "document.querySelector('article h1') !== null"));
    assert.equal(count('GET /readme.md'), 1);
    pass('View source and View rendered switch locally without another request');

    await evaluate(readme.contents, "document.querySelector('article a').click()");
    await wait(() => readme.contents.getURL() === `${origin}/docs/other` && !readme.contents.isLoading());
    await wait(() => browser.state().tabs.find((item) => item.id === readme.id)?.viewer === null);
    pass('a rendered web link navigates the tab normally and leaves the document view');

    stage = 'DOCX';
    await command({ action: 'new-tab' });
    await command({ action: 'navigate', input: `${origin}/report.docx` });
    const word = await rendered('report.docx');
    assert.match(await evaluate<string>(word.contents, "document.querySelector('article').textContent"), /<b>not markup<\\/b> & quarterly text/);
    assert.equal(await evaluate(word.contents, "document.querySelectorAll('article b, article script').length + (window.__ran ?? 0)"), 0);
    assert.deepEqual(await evaluate(word.contents, "[...document.querySelectorAll('article a')].map((a) => a.getAttribute('href'))"), [`${origin}/docs/other`, null]);
    await command({ action: 'viewer-download', id: word.id });
    const savedDocx = path.join(temporary, 'files', 'VOID HORIZON', 'report.docx');
    assert.equal(fs.readFileSync(savedDocx).subarray(0, 2).toString(), 'PK');
    assert.match(zoneOf(savedDocx), /ZoneId=3/);
    assert.equal(count('GET /report.docx'), 1);
    pass('DOCX renders read-only; DOMPurify keeps the web link and drops javascript:; Download saves the original');

    await command({ action: 'new-tab' });
    await command({ action: 'navigate', input: `${origin}/bomb.docx` });
    const bomb = await rendered('bomb.docx');
    const refusal = await evaluate<string>(bomb.contents, 'document.body.innerText');
    assert.match(refusal, /Can't preview this document[\\s\\S]*expands too much/);
    assert.equal((await command({ action: 'state' })).activeId, bomb.id, 'the trusted UI stays responsive');
    pass("a zip-bomb DOCX is refused before decompression with Can't preview; Download remains available");

    stage = 'private window';
'''

apply('viewer Markdown and DOCX regression', [
    ('test/viewer/run.ts',
     "import { minimalPdf } from '../fixtures/pdf';\n",
     "import { minimalPdf } from '../fixtures/pdf';\n"
     "import { minimalDocx, zip } from '../fixtures/zip';\n"
     "import { disposeSanitizer, SANITIZE_MAX_CHARS, sanitizeHtml } from '../../src/main/document-sanitizer';\n"),
    ('test/viewer/run.ts',
     "const CSV = 'name,amount\\nalpha,1\\nbeta,2\\n';\n",
     "const CSV = 'name,amount\\nalpha,1\\nbeta,2\\n';\n"
     f"const PNG = '{PNG}';\n"
     "const README = (origin: string): string => ['# Fixture readme', '<script>window.__ran = 1</script>',\n"
     "  '[relative](docs/other) [script](javascript:window.__ran=2)',\n"
     "  `![badge](/badge.png) ![ad](${origin.replace('site.localhost', 'ads.localhost')}/ad.png)`].join('\\n\\n');\n"),
    ('test/viewer/run.ts', "    if (url.pathname === '/slow-page') {", ROUTES),
    ('test/viewer/run.ts', "    stage = 'private window';\n", STAGES),
    ('test/viewer/run.ts',
     "    electronShell.openPath = originalOpen; dialog.showSaveDialog = originalSave;\n",
     "    electronShell.openPath = originalOpen; dialog.showSaveDialog = originalSave;\n"
     "    disposeSanitizer();\n"),
])
