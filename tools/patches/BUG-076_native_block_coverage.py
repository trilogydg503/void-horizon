"""Verify actual request methods and multi-block original-byte PDF reads."""
import sys
from patchlib import ROOT, apply

source = (ROOT / 'test/pdf-popups/run.ts').read_text(encoding='utf-8')
if all(marker in source for marker in ['const largePdf =', 'const methods =', "methods.get('/post-embedded.pdf')", 'priorLarge']):
    print('BUG-076 native block coverage: 0 changes, present with component replacement coverage')
    sys.exit(0)

apply('BUG-076 native block coverage', [
    ('test/pdf-popups/run.ts',
     "const pdf = minimalPdf('VOID POPUP PDF');",
     "const pdf = minimalPdf('VOID POPUP PDF');\nconst largePdf = Buffer.concat([pdf, Buffer.alloc(17 * 1024 * 1024, 32)]);"),
    ('test/pdf-popups/run.ts',
     '  const counts = new Map<string, number>();',
     '  const counts = new Map<string, number>();\n  const methods = new Map<string, string[]>();'),
    ('test/pdf-popups/run.ts',
     '    counts.set(url.pathname, count(url.pathname) + 1);',
     "    counts.set(url.pathname, count(url.pathname) + 1);\n    methods.set(url.pathname, [...(methods.get(url.pathname) ?? []), req.method ?? 'UNKNOWN']);"),
    ('test/pdf-popups/run.ts',
     "res.writeHead(200, { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store' }); res.end(pdf); return;",
     "res.writeHead(200, { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store' }); res.end(url.pathname === '/large-embedded.pdf' ? largePdf : pdf); return;"),
    ('test/pdf-popups/run.ts',
     "    if (url.pathname === '/post-embedded') {",
     """    if (url.pathname === '/large-embedded') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<!doctype html><title>large PDF</title><iframe src="/large-embedded.pdf" width="700" height="500"></iframe>'); return;
    }
    if (url.pathname === '/post-embedded') {"""),
    ('test/pdf-popups/run.ts',
     "    stage = 'unknown-length preview cap';",
     """    assert.deepEqual(methods.get('/post-embedded.pdf'), ['POST']);
    stage = 'multi-block original PDF';
    await command({ action: 'new-tab' });
    await command({ action: 'navigate', input: `${origin}/large-embedded` });
    const large = browser.tabs.active!; await readyPdf(large);
    const priorLarge = new Set(profile.downloads.list(browser.window.id).map((row) => row.id));
    await command({ action: 'viewer-download', id: large.id });
    await wait(() => profile.downloads.list(browser.window.id).some((row) => !priorLarge.has(row.id) && row.status === 'completed'));
    const largeSave = profile.downloads.list(browser.window.id).find((row) => !priorLarge.has(row.id))!;
    assert.deepEqual(fs.readFileSync(largeSave.path), largePdf);
    assert.match(fs.readFileSync(`${largeSave.path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
    assert.deepEqual(methods.get('/large-embedded.pdf'), ['GET']);
    pass('BUG-076: a real 17 MiB original PDF saves through multiple blocks with byte identity and one request');

    stage = 'unknown-length preview cap';"""),
])
