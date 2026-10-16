"""Bound cache reuse before reading bytes; keep atomic repair and failure behavior."""
from patchlib import apply

apply('BUG-063 cache reuse bound', [
    ('src/main/shield/filter-cache.ts',
     "    if (fs.existsSync(target) && createHash('sha256').update(fs.readFileSync(target)).digest('hex') === sha256) return sha256;",
     """    // Do not follow links or read oversized corrupt files merely to decide reuse.
    // A file with this hash must also have the incoming list's exact byte length.
    let stat: fs.Stats | undefined;
    try { stat = fs.lstatSync(target); }
    catch (error: unknown) { if (errorText(error) !== 'ENOENT') throw error; }
    if (stat?.isFile() && stat.size <= MAX_LIST_BYTES && stat.size === data.byteLength
      && createHash('sha256').update(fs.readFileSync(target)).digest('hex') === sha256) return sha256;"""),
])
