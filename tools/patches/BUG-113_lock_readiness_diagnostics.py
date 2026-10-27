"""BUG-113: the file-lock fixture's readiness timeout carried no evidence. Report elapsed time,
the child PID, whether/when the process was created, how much it wrote and its stderr tail.
Diagnostics only: the 10 s deadline, the READY handshake and every assertion are unchanged.

Run: python "tools\\patches\\BUG-113_lock_readiness_diagnostics.py"  (idempotent)
"""
from patchlib import apply

OLD = (
    "  let stderr = ''; child.stderr.on('data', (chunk: Buffer) => { stderr = (stderr + chunk.toString()).slice(-2048); });\n"
    "  const exited = new Promise<number | null>((resolve) => child.once('exit', resolve));\n"
    "  await new Promise<void>((resolve, reject) => {\n"
    "    let output = '';\n"
    "    const timer = setTimeout(() => { child.kill(); reject(new Error('Fixture file lock timed out')); }, 10000);\n"
)
NEW = (
    "  let stderr = ''; child.stderr.on('data', (chunk: Buffer) => { stderr = (stderr + chunk.toString()).slice(-2048); });\n"
    "  const exited = new Promise<number | null>((resolve) => child.once('exit', resolve));\n"
    "  // BUG-113: record when Windows actually created the helper, for the timeout evidence.\n"
    "  const started = Date.now(); let spawnedAfter: number | undefined;\n"
    "  child.once('spawn', () => { spawnedAfter = Date.now() - started; });\n"
    "  await new Promise<void>((resolve, reject) => {\n"
    "    let output = '';\n"
    "    const timer = setTimeout(() => {\n"
    "      const evidence = `pid ${child.pid ?? 'none'}, process created ${spawnedAfter === undefined ? 'never' : `after ${spawnedAfter} ms`}, `\n"
    "        + `stdout ${output.length} chars, stderr: ${stderr.trim().slice(-300) || '(none)'}`;\n"
    "      child.kill(); reject(new Error(`Fixture file lock timed out after ${Date.now() - started} ms (${evidence})`));\n"
    "    }, 10000);\n"
)

apply('BUG-113_lock_readiness_diagnostics', [
    ('test/fixtures/file-lock.ts', OLD, NEW),
])
