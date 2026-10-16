"""A replacement PDF must get its own original-byte export and source attribution."""
from patchlib import apply

apply('BUG-076 component replacement', [
    ('test/pdf-popups/run.ts',
     "const largePdf = Buffer.concat([pdf, Buffer.alloc(17 * 1024 * 1024, 32)]);",
     "const largePdf = Buffer.concat([pdf, Buffer.alloc(17 * 1024 * 1024, 32)]);\nconst replacementPdf = minimalPdf('REPLACEMENT PDF');"),
    ('test/pdf-popups/run.ts',
     "res.end(url.pathname === '/large-embedded.pdf' ? largePdf : pdf);",
     "res.end(url.pathname === '/large-embedded.pdf' ? largePdf : url.pathname === '/replacement.pdf' ? replacementPdf : pdf);"),
    ('test/pdf-popups/run.ts',
     "    stage = 'embedded POST save';",
     """    stage = 'replacement PDF in the same iframe';
    await embedded.contents.executeJavaScript("document.querySelector('iframe').src = '/replacement.pdf'");
    await wait(async () => {
      const frame = await readyPdf(embedded);
      return await js<string>(frame, "document.querySelector('pdf-viewer').originalUrl") === `${origin}/replacement.pdf`;
    });
    const priorReplacement = new Set(profile.downloads.list(browser.window.id).map((row) => row.id));
    await command({ action: 'viewer-download', id: embedded.id });
    await wait(() => profile.downloads.list(browser.window.id).some((row) => !priorReplacement.has(row.id) && row.status === 'completed'));
    const replacementSave = profile.downloads.list(browser.window.id).find((row) => !priorReplacement.has(row.id))!;
    assert.deepEqual(fs.readFileSync(replacementSave.path), replacementPdf);
    assert.match(replacementSave.source, /replacement\\.pdf$/); assert.equal(count('/replacement.pdf'), 1);
    pass('BUG-076: replacing a PDF in the same iframe saves the new document and correct source once');

    stage = 'embedded POST save';"""),
])
