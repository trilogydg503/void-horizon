"""BUG-119: the documented canary command (`powershell ... Invoke-YouTubeCanary.ps1`, Windows
PowerShell 5.1) writes the isolation JSON with a UTF-8 BOM (`Set-Content -Encoding UTF8`).
canary-summary.js then fails in JSON.parse, so a finished run records no summary row. Earlier
runs started from PowerShell 7, which writes no BOM.

The summary now reads both JSON files through `parseEvidenceJson`, which drops one leading
BOM. Unit regression included.

Run: python "tools\\patches\\BUG-119_canary_bom.py"  (idempotent)
"""
from patchlib import apply

VERDICT = 'test/youtube/canary-verdict.ts'
SUMMARY = 'test/youtube/canary-summary.ts'
UNIT = 'test/unit/youtube-canary.test.ts'

VERDICT_OLD = 'export function markdownRow(input: RowInput): string {\n'
VERDICT_NEW = (
    '/** BUG-119: Windows PowerShell 5.1 writes JSON with a UTF-8 BOM; accept one leading BOM. */\n'
    'export function parseEvidenceJson(text: string): unknown {\n'
    "  return JSON.parse(text.replace(/^\\uFEFF/, ''));\n"
    '}\n'
    '\n'
    + VERDICT_OLD
)

IMPORT_OLD = "import { markdownRow, type Verdict } from './canary-verdict';\n"
IMPORT_NEW = "import { markdownRow, parseEvidenceJson, type Verdict } from './canary-verdict';\n"

READ_OLD = (
    "const report = JSON.parse(fs.readFileSync(reportFile, 'utf8')) as Report;\n"
    "const isolation = JSON.parse(fs.readFileSync(isolationFile, 'utf8')) as { ownerUnchanged: boolean; profileDeleted: boolean; ownerRunning: number };\n"
)
READ_NEW = (
    "const report = parseEvidenceJson(fs.readFileSync(reportFile, 'utf8')) as Report;\n"
    "const isolation = parseEvidenceJson(fs.readFileSync(isolationFile, 'utf8')) as { ownerUnchanged: boolean; profileDeleted: boolean; ownerRunning: number };\n"
)

UNIT_IMPORT_OLD = "import { countVerdicts, markdownRow, observe, overallVerdict, parseVideoList, redactUrl, type Sample, videoVerdict } from '../youtube/canary-verdict';\n"
UNIT_IMPORT_NEW = "import { countVerdicts, markdownRow, observe, overallVerdict, parseEvidenceJson, parseVideoList, redactUrl, type Sample, videoVerdict } from '../youtube/canary-verdict';\n"

UNIT_OLD = "test('summary rows stay one Markdown table row', () => {\n"
UNIT_NEW = (
    "test('BUG-119: evidence JSON from Windows PowerShell 5.1 (UTF-8 BOM) still parses; other junk does not', () => {\n"
    "  const json = '{\\r\\n  \"ownerUnchanged\": true,\\r\\n  \"profileDeleted\": true\\r\\n}';\n"
    "  assert.deepEqual(parseEvidenceJson(`\\uFEFF${json}`), { ownerUnchanged: true, profileDeleted: true });\n"
    "  assert.deepEqual(parseEvidenceJson(json), { ownerUnchanged: true, profileDeleted: true });\n"
    "  assert.throws(() => parseEvidenceJson(`\\uFEFF\\uFEFF${json}`));\n"
    "});\n"
    "\n"
    + UNIT_OLD
)

apply('BUG-119_canary_bom', [
    (VERDICT, VERDICT_OLD, VERDICT_NEW),
    (SUMMARY, IMPORT_OLD, IMPORT_NEW),
    (SUMMARY, READ_OLD, READ_NEW),
    (UNIT, UNIT_IMPORT_OLD, UNIT_IMPORT_NEW),
    (UNIT, UNIT_OLD, UNIT_NEW),
])
