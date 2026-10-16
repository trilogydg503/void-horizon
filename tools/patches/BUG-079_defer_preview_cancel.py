"""Do not cancel Chromium downloads from inside its progress observer dispatch."""
from patchlib import apply

apply('BUG-079 defer preview cancellation', [
    ('src/main/document-viewer.ts',
     "    const oversized = (): boolean => document.received > VIEWER_MAX_BYTES || document.total > VIEWER_MAX_BYTES;",
     """    let cancelling = false;
    const oversized = (): boolean => document.received > VIEWER_MAX_BYTES || document.total > VIEWER_MAX_BYTES;"""),
    ('src/main/document-viewer.ts',
     "      if (oversized()) {\n        document.failure",
     "      if (oversized() && !cancelling) {\n        cancelling = true;\n        document.failure"),
    ('src/main/document-viewer.ts',
     "        document.status = 'failed'; item.cancel();",
     """        document.status = 'failed';
        // Chromium forbids re-entering its download observers from `updated`.
        // The item may complete or be disposed before this turn; never cancel it then.
        setImmediate(() => { if (document.item === item) item.cancel(); });"""),
    ('test/unit/viewer-transfer.test.ts',
     "  item.received++;\n  item.emit('updated');\n  await document.settled;",
     """  item.received++;
  item.emit('updated');
  assert.equal(item.cancelled, 0, 'never cancel inside Chromium progress observer dispatch');
  await document.settled;"""),
])
