"""Bound observed viewer transfers as well as the server's initial declared length."""
import sys
from patchlib import ROOT, apply

source = (ROOT / 'src/main/document-viewer.ts').read_text(encoding='utf-8')
if all(marker in source for marker in [
    'const oversized = (): boolean =>', 'document.failure =',
    "document.status = 'failed';",
    "state === 'completed' && !document.failure && !oversized()",
    "document.failure ?? 'The transfer did not complete. Nothing was saved.'",
]):
    print('BUG-077 viewer transfer byte bound: 0 changes, present with completion guard')
    sys.exit(0)

apply('BUG-077 viewer transfer byte bound', [
    ('src/main/document-viewer.ts',
     'TEXT_DISPLAY_BYTES, VIEWER_CSP, formatBytes, type ViewerChoice,',
     'TEXT_DISPLAY_BYTES, VIEWER_CSP, VIEWER_MAX_BYTES, formatBytes, type ViewerChoice,'),
    ('src/main/document-viewer.ts',
     "  status: 'receiving' | 'ready' | 'failed';\n",
     "  status: 'receiving' | 'ready' | 'failed';\n  /** Safe local explanation when a claimed preview fails. */\n  failure?: string;\n"),
    ('src/main/document-viewer.ts',
     "    const updated = (): void => { document.received = item.getReceivedBytes(); document.total = item.getTotalBytes(); changed(); };",
     """    const oversized = (): boolean => document.received > VIEWER_MAX_BYTES || document.total > VIEWER_MAX_BYTES;
    const updated = (): void => {
      document.received = item.getReceivedBytes(); document.total = item.getTotalBytes();
      if (oversized()) {
        document.failure = 'This document exceeds the 100 MiB preview limit. The preview transfer was cancelled; use the original website to download it.';
        document.status = 'failed'; item.cancel();
      }
      changed();
    };"""),
    ('src/main/document-viewer.ts',
     "      document.status = state === 'completed' && this.documents.get(token) === document ? 'ready' : 'failed';",
     """      if (oversized()) document.failure = 'This document exceeds the 100 MiB preview limit. Use the original website to download it.';
      document.status = state === 'completed' && !oversized() && this.documents.get(token) === document ? 'ready' : 'failed';"""),
    ('src/main/document-viewer.ts',
     "'Document could not be received', 'The transfer did not complete. Nothing was saved.');",
     "'Document could not be received', document.failure ?? 'The transfer did not complete. Nothing was saved.');"),
])
