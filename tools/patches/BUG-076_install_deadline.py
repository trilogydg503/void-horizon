"""Bound component installation as well as data export; ignore late initialization replies."""
from patchlib import apply

apply('BUG-076 component installation deadline', [
    ('src/main/pdf-export.ts',
     '  const work = (async () => {',
     '  let expired = false;\n  let timer: NodeJS.Timeout | undefined;\n  const initialize = (async () => {'),
    ('src/main/pdf-export.ts',
     "    sources.set(frame, source);\n  })();\n  installed.set(frame, work);\n  try { await work; } catch (error: unknown) { installed.delete(frame); throw error; }",
     """    if (!expired && !frame.detached && pdfFrame(contents) === frame) sources.set(frame, source);
  })();
  const work = Promise.race([initialize, new Promise<void>((_resolve, reject) => {
    timer = setTimeout(() => { expired = true; reject(new Error('PDF initialization timed out. Reopen the document before saving.')); }, 5000);
  })]).finally(() => { clearTimeout(timer); });
  installed.set(frame, work);
  try { await work; } catch (error: unknown) {
    // An unready component can retry after its load event. A stalled renderer gets
    // one request per document, rather than accumulating unresolved evaluations.
    if (!expired) installed.delete(frame);
    throw error;
  }"""),
])
