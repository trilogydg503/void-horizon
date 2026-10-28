"""BUG-113: the lock helper times out with stdout empty, so we can't tell whether PowerShell 5.1
never started running the script or blocked inside File.Open. The helper's first statement now
prints FIXTURE_LOCK_HOST, and the timeout reports when (or whether) it arrived, plus the helper's
status, memory and CPU time from tasklist, taken before the kill.
Diagnostics only: the 10 s deadline, the READY handshake and every assertion are unchanged.

Run: python "tools\\patches\\BUG-113_lock_host_marker.py"  (idempotent)
"""
from patchlib import apply

FILE = 'test/fixtures/file-lock.ts'

IMPORT_OLD = "import { spawn } from 'node:child_process';"
IMPORT_NEW = "import { execFileSync, spawn } from 'node:child_process';"

STATE_OLD = "export async function holdFixtureFile(file: string): Promise<() => Promise<void>> {"
STATE_NEW = (
    "/** BUG-113: the helper's status, memory and CPU time from tasklist, read before the timeout kill. */\n"
    "function helperState(pid: number | undefined): string {\n"
    "  if (pid === undefined) return 'state unknown';\n"
    "  try {\n"
    "    const row = execFileSync('tasklist', ['/v', '/fo', 'csv', '/nh', '/fi', `PID eq ${pid}`], { encoding: 'utf8', timeout: 5000, windowsHide: true }).trim();\n"
    "    const fields = row.startsWith('\"') ? row.slice(1, -1).split('\",\"') : [];\n"
    "    return fields.length >= 8 ? `status ${fields[5]}, memory ${fields[4]}, CPU time ${fields[7]}` : `tasklist: ${row.slice(0, 120) || '(empty)'}`;\n"
    "  } catch (error) { return `tasklist failed: ${(error as Error).message.split('\\n')[0]}`; }\n"
    "}\n"
    "\n"
    + STATE_OLD
)

PROGRAM_OLD = (
    "  const program = [\n"
    "    '$ErrorActionPreference = \"Stop\"',\n"
)
PROGRAM_NEW = (
    "  // BUG-113: the first statement prints a host marker, splitting PowerShell start from File.Open.\n"
    "  const program = [\n"
    "    '[Console]::WriteLine(\"FIXTURE_LOCK_HOST\")',\n"
    "    '$ErrorActionPreference = \"Stop\"',\n"
)

TIMER_OLD = (
    "  const started = Date.now(); let spawnedAfter: number | undefined;\n"
    "  child.once('spawn', () => { spawnedAfter = Date.now() - started; });\n"
    "  await new Promise<void>((resolve, reject) => {\n"
    "    let output = '';\n"
    "    const timer = setTimeout(() => {\n"
    "      const evidence = `pid ${child.pid ?? 'none'}, process created ${spawnedAfter === undefined ? 'never' : `after ${spawnedAfter} ms`}, `\n"
    "        + `stdout ${output.length} chars, stderr: ${stderr.trim().slice(-300) || '(none)'}`;\n"
)
TIMER_NEW = (
    "  const started = Date.now(); let spawnedAfter: number | undefined; let hostAfter: number | undefined;\n"
    "  child.once('spawn', () => { spawnedAfter = Date.now() - started; });\n"
    "  await new Promise<void>((resolve, reject) => {\n"
    "    let output = '';\n"
    "    const timer = setTimeout(() => {\n"
    "      const evidence = `pid ${child.pid ?? 'none'}, process created ${spawnedAfter === undefined ? 'never' : `after ${spawnedAfter} ms`}, `\n"
    "        + `host marker ${hostAfter === undefined ? 'never' : `after ${hostAfter} ms`}, ${helperState(child.pid)}, `\n"
    "        + `stdout ${output.length} chars, stderr: ${stderr.trim().slice(-300) || '(none)'}`;\n"
)

OUTPUT_OLD = (
    "      output = (output + chunk.toString()).slice(-2048);\n"
    "      if (output.includes('FIXTURE_LOCK_READY')) { clearTimeout(timer); resolve(); }\n"
)
OUTPUT_NEW = (
    "      output = (output + chunk.toString()).slice(-2048);\n"
    "      if (hostAfter === undefined && output.includes('FIXTURE_LOCK_HOST')) hostAfter = Date.now() - started;\n"
    "      if (output.includes('FIXTURE_LOCK_READY')) { clearTimeout(timer); resolve(); }\n"
)

apply('BUG-113_lock_host_marker', [
    (FILE, IMPORT_OLD, IMPORT_NEW),
    (FILE, STATE_OLD, STATE_NEW),
    (FILE, PROGRAM_OLD, PROGRAM_NEW),
    (FILE, TIMER_OLD, TIMER_NEW),
    (FILE, OUTPUT_OLD, OUTPUT_NEW),
])
