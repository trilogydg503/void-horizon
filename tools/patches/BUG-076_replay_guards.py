"""Older milestone scripts must recognize the replacement original-byte integration."""
from patchlib import apply

apply('BUG-076 prior patch replay guards', [
    ('tools/patches/BUG-076_native_block_coverage.py',
     'from patchlib import apply\n',
     """import sys
from patchlib import ROOT, apply

source = (ROOT / 'test/pdf-popups/run.ts').read_text(encoding='utf-8')
if all(marker in source for marker in ['const largePdf =', 'const methods =', "methods.get('/post-embedded.pdf')", 'priorLarge']):
    print('BUG-076 native block coverage: 0 changes, present with component replacement coverage')
    sys.exit(0)
"""),
    ('tools/patches/BUG-074_native_pdf_save_intent.py',
     'from patchlib import apply\n',
     """import sys
from patchlib import ROOT, apply

if 'ensurePdfExport' in (ROOT / 'src/main/browser-shell.ts').read_text(encoding='utf-8'):
    print('native PDF explicit save intent: 0 changes, superseded by BUG-076 original-byte export')
    sys.exit(0)
"""),
    ('tools/patches/BUG-075_pdf_controller_print.py',
     'from patchlib import apply\n',
     """import sys
from patchlib import ROOT, apply

if all(marker in (ROOT / file).read_text(encoding='utf-8') for file, marker in [
    ('src/main/pdf-controls.ts', 'viewer.currentController.print(); return true;'),
    ('test/pdf-popups/run.ts', 'viewer.currentController.print = () => window.__prints++'),
    ('test/unit/pdf-controls.test.ts', 'pdf.loadProgress_ = 99;'),
]):
    print('BUG-075 component print controller: 0 changes, present with BUG-076 save integration')
    sys.exit(0)
"""),
    ('tools/patches/BUG-076_native_save_paths.py',
     'from patchlib import apply\n',
     """import sys
from patchlib import ROOT, apply

source = (ROOT / 'test/pdf-popups/run.ts').read_text(encoding='utf-8')
if all(marker in source for marker in ['beforeNative', 'let answers = 0;', '/post-embedded', 'privateSave.path']):
    print('BUG-076 native save paths: 0 changes, present with subsequent block/lifecycle coverage')
    sys.exit(0)
"""),
])
