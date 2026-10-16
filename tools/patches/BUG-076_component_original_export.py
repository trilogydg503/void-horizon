"""Install bounded original-byte export only in browser-owned website PDF components."""
from patchlib import apply

apply('BUG-076 component original export', [
    ('src/main/browser-shell.ts',
     "import { pdfAction, pdfFrame, pdfOriginalUrl } from './pdf-controls';",
     "import { pdfAction, pdfFrame } from './pdf-controls';\nimport { ensurePdfExport, pdfExportSource } from './pdf-export';"),
    ('src/main/browser-shell.ts',
     '  private readonly nativePdfSaves = new WeakMap<WebContents, { url: string; until: number }>();\n', ''),
    ('src/main/browser-shell.ts',
     'viewer: (item, contents) => this.openViewer(item, contents), viewerSave: (item, contents) => this.viewerSave(item, contents) });',
     'viewer: (item, contents) => this.openViewer(item, contents), viewerSave: (item, contents) => this.viewerSave(item, contents),\n      pdfExport: (url, contents) => pdfExportSource(contents, url) });'),
    ('src/main/browser-shell.ts',
     "            const url = await pdfOriginalUrl(target.contents);\n            this.nativePdfSaves.set(target.contents, { url, until: Date.now() + 5000 });",
     '            await ensurePdfExport(target.contents);'),
    ('src/main/browser-shell.ts',
     "          try { await pdfAction(target.contents, command.action === 'viewer-print' ? 'print' : 'download'); }\n          catch (error: unknown) { this.nativePdfSaves.delete(target.contents); throw error; }",
     "          await pdfAction(target.contents, command.action === 'viewer-print' ? 'print' : 'download');"),
    ('src/main/browser-shell.ts',
     "    const save = this.nativePdfSaves.get(contents);\n    if (save && save.until < Date.now()) this.nativePdfSaves.delete(contents);\n    else if (save && save.url === url && choice?.kind === 'pdf') {\n      this.nativePdfSaves.delete(contents); return false; // Explicit Save follows the normal download/Ask path.\n    }\n", ''),
    ('src/main/browser-shell.ts',
     '    this.pageTools.sync(this.tabs.all, this.tabs.active?.id);',
     """    this.pageTools.sync(this.tabs.all, this.tabs.active?.id);
    // Browser-created component only. No website bridge or repeated page injection.
    for (const tab of this.tabs.all) if (!this.viewerDocument(tab) && pdfFrame(tab.contents))
      void ensurePdfExport(tab.contents).catch(() => undefined);"""),
    ('src/main/downloads.ts',
     '  viewerSave?: (item: DownloadItem, contents: WebContents) => boolean;',
     '  viewerSave?: (item: DownloadItem, contents: WebContents) => boolean;\n  /** Redacted source for a local original-byte export by the owned browser PDF component. */\n  pdfExport?: (url: string, contents: WebContents) => string | undefined;'),
    ('src/main/downloads.ts',
     '      const kind = downloadKind(url);',
     "      const pdfSource = handlers.pdfExport?.(url, contents);\n      const kind = pdfSource === undefined ? downloadKind(url) : 'page';"),
    ('src/main/downloads.ts',
     '      if (handlers.viewer && kind !== undefined',
     '      if (pdfSource === undefined && handlers.viewer && kind !== undefined'),
    ('src/main/downloads.ts',
     "name: safeDownloadName(item.getFilename()), source: kind === 'page' ? pageSource(url) : downloadSource(url),",
     "name: safeDownloadName(item.getFilename()), source: pdfSource ?? (kind === 'page' ? pageSource(url) : downloadSource(url)),"),
    ('src/main/pdf-controls.ts',
     '  const selector = action === \'download\'',
     """  // Bounded original-byte export, installed only in a browser-created website PDF.
  // The old button remains the cached-viewer path, where Save already copies local bytes.
  const originalExport = `if (typeof window.__horizonPdfSaveOriginal === 'function') return window.__horizonPdfSaveOriginal();`;
  const selector = action === 'download'"""),
    ('src/main/pdf-controls.ts',
     "  return `(() => {\n    const viewer = document.querySelector('pdf-viewer');\n    const toolbar",
     "  return `(() => {\n    ${originalExport}\n    const viewer = document.querySelector('pdf-viewer');\n    const toolbar"),
])
