"""BUG-148 regression: the install suite builds its kit in a time zone whose calendar day differs from UTC's at that
moment (UTC+14 from 12:00 UTC, otherwise UTC-12) and requires the README to name that zone's day. A runScript env
parameter passes TZ to the kit script only.

Run: python "tools\\patches\\BUG-148_kit_local_date_tests.py"  (idempotent)
"""
from patchlib import apply

apply('BUG-148_kit_local_date_tests', [
    ('test/update/fixtures.ts',
     "export function runScript(script: string, args: string[], input: string): { status: number | null; output: string } {",
     "export function runScript(script: string, args: string[], input: string, env: Record<string, string> = {}): { status: number | null; output: string } {"),
    ('test/update/fixtures.ts',
     "env: { ...process.env, ELECTRON_RUN_AS_NODE: '1', ELECTRON_NO_ASAR: '1' } });",
     "env: { ...process.env, ...env, ELECTRON_RUN_AS_NODE: '1', ELECTRON_NO_ASAR: '1' } });"),
    ('test/install/run.ts',
     "  const madeKit = runScript('release-kit.mjs', kitArgs(share, kit), '');\n",
     "  // BUG-148: build the kit where the calendar day differs from UTC's right now, so a UTC date would show.\n"
     "  const kitZone = new Date().getUTCHours() >= 12 ? 'Pacific/Kiritimati' : 'Etc/GMT+12';\n"
     "  const dayIn = (timeZone: string, at: Date): string => {\n"
     "    const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(at);\n"
     "    const part = (type: string): string => parts.find((item) => item.type === type)?.value ?? '';\n"
     "    return `${part('year')}-${part('month')}-${part('day')}`;\n"
     "  };\n"
     "  const kitStarted = new Date();\n"
     "  const madeKit = runScript('release-kit.mjs', kitArgs(share, kit), '', { TZ: kitZone });\n"
     "  const kitDays = new Set([dayIn(kitZone, kitStarted), dayIn(kitZone, new Date())]);\n"),
    ('test/install/run.ts',
     "  pass('BUG-105: the kit builder refuses a release not signed with the package key and never overwrites a kit');\n",
     "  pass('BUG-105: the kit builder refuses a release not signed with the package key and never overwrites a kit');\n"
     "\n"
     "  const readmeFirst = fs.readFileSync(path.join(kit, 'README.txt'), 'utf8').split('\\r\\n')[0] ?? '';\n"
     "  const madeOn = /, made (\\d{4}-\\d{2}-\\d{2}) on the build PC\\.$/.exec(readmeFirst)?.[1] ?? '';\n"
     "  assert.notEqual(dayIn(kitZone, kitStarted), kitStarted.toISOString().slice(0, 10), `${kitZone} must be on another day than UTC for this check`);\n"
     "  assert.ok(kitDays.has(madeOn), `README says \"${madeOn}\"; the build PC's day in ${kitZone} was ${[...kitDays].join(' or ')}: ${readmeFirst}`);\n"
     "  pass('BUG-148: the kit README is dated by the local calendar day of the build PC, not the UTC day');\n"),
])
