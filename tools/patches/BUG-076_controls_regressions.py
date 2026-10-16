"""Model the component window for the new bounded-save dispatch in the existing VM guard."""
from patchlib import apply

apply('BUG-076 PDF control VM', [
    ('test/unit/pdf-controls.test.ts',
     "vm.runInNewContext(pdfActionSource('download'), { document })",
     "vm.runInNewContext(pdfActionSource('download'), { document, window: {} })"),
])
