"""BUG-118: with a forward-slash --out, release-bootstrap.mjs wrote the zip, then refused its own
staging cleanup (path.dirname(args.out) kept '/' while mkdtemp's path used '\\'), exited 1 and left
.bootstrap-XXXXXX behind. --out is now normalized with path.resolve right after validation.
The install suite gains a forward-slash regression.

Run: python "tools\\patches\\BUG-118_bootstrap_out_resolve.py"  (idempotent)
"""
from patchlib import apply

SCRIPT = 'scripts/release-bootstrap.mjs'
SUITE = 'test/install/run.ts'

RESOLVE_OLD = (
    "if (typeof args.out !== 'string' || !path.isAbsolute(args.out) || !args.out.endsWith('.zip')) throw new Error('Give --out=<new absolute .zip path>.');\n"
)
RESOLVE_NEW = (
    RESOLVE_OLD
    + "// BUG-118: one spelling (backslashes) so the staging cleanup check compares like with like.\n"
    "args.out = path.resolve(args.out);\n"
)

STAGE_OLD = "  pass('BUG-098: bootstrap bytes are authenticated before extraction or executing the bundled runtime');\n"
STAGE_NEW = (
    STAGE_OLD
    + "  // BUG-118: a forward-slash --out (as Git Bash passes it) used to exit 1 and leave the staging folder.\n"
    "  const forward = path.join(TEMP, 'slash out'); fs.mkdirSync(forward);\n"
    "  const slashedZip = path.join(forward, 'install-bootstrap.zip');\n"
    "  const slashedMade = runScript('release-bootstrap.mjs', [`--app-dir=${packaged}`, `--out=${slashedZip.replaceAll('\\\\', '/')}`], '');\n"
    "  assert.equal(slashedMade.status, 0, slashedMade.output);\n"
    "  assert.deepEqual(entries(forward), ['install-bootstrap.zip'], slashedMade.output);\n"
    "  assert.ok(slashedMade.output.includes(sha256(slashedZip)), slashedMade.output);\n"
    "  pass('BUG-118: a forward-slash --out builds the bootstrap, exits 0 and leaves no staging folder');\n"
)

apply('BUG-118_bootstrap_out_resolve', [
    (SCRIPT, RESOLVE_OLD, RESOLVE_NEW),
    (SUITE, STAGE_OLD, STAGE_NEW),
])
