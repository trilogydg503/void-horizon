"""Electron hides PDFium's Chrome-preview button; dispatch to the loaded PDF controller."""
import sys
from patchlib import ROOT, apply

if all(marker in (ROOT / file).read_text(encoding='utf-8') for file, marker in [
    ('src/main/pdf-controls.ts', 'viewer.currentController.print(); return true;'),
    ('test/pdf-popups/run.ts', 'viewer.currentController.print = () => window.__prints++'),
    ('test/unit/pdf-controls.test.ts', 'pdf.loadProgress_ = 99;'),
]):
    print('BUG-075 component print controller: 0 changes, present with BUG-076 save integration')
    sys.exit(0)

apply('BUG-075 component print controller', [
    ('src/main/pdf-controls.ts',
     "export function pdfActionSource(action: 'download' | 'print'): string {\n  const selector",
     """export function pdfActionSource(action: 'download' | 'print'): string {
  // Electron hides the Chrome print-preview button. The PDF controller targets
  // this document's plugin, including embeds, rather than its HTML wrapper.
  if (action === 'print') return `(() => {
    const viewer = document.querySelector('pdf-viewer');
    if (viewer?.loadProgress_ !== 100 || typeof viewer.currentController?.print !== 'function') return false;
    viewer.currentController.print(); return true;
  })()`;
  const selector"""),
    ('test/pdf-popups/run.ts',
     "        document.querySelector('pdf-viewer').shadowRoot.querySelector('viewer-toolbar').shadowRoot.querySelector('#print').click = () => window.__prints++;",
     """        const viewer = document.querySelector('pdf-viewer');
        if (typeof viewer.currentController?.print !== 'function') throw new Error('PDF controller has no print action');
        viewer.currentController.print = () => window.__prints++;"""),
    ('test/pdf-popups/run.ts',
     'Print and Ctrl+P route to the real component control (printer action stubbed)',
     'Print and Ctrl+P route to the loaded PDF controller (printer action stubbed)'),
    ('test/unit/pdf-controls.test.ts',
     "  const pdf = { shadowRoot: { querySelector: (selector: string) => selector === 'viewer-toolbar' ? toolbar : undefined } };",
     """  const pdf = { loadProgress_: 100, currentController: { print: () => { printed++; } },
    shadowRoot: { querySelector: (selector: string) => selector === 'viewer-toolbar' ? toolbar : undefined } };"""),
    ('test/unit/pdf-controls.test.ts',
     "  print.disabled = true;\n  assert.equal(vm.runInNewContext(pdfActionSource('print'), { document }), false);",
     """  pdf.loadProgress_ = 99;
  assert.equal(vm.runInNewContext(pdfActionSource('print'), { document }), false);"""),
])
