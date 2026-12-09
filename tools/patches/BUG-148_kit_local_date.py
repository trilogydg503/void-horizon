"""BUG-148: the install kit README dated the kit with the UTC day (toISOString), so a kit built on a Pacific-time
evening said "made <tomorrow>". Use the build PC's local calendar day.

Run: python "tools\\patches\\BUG-148_kit_local_date.py"  (idempotent)
"""
from patchlib import apply

apply('BUG-148_kit_local_date', [
    ('scripts/release-kit.mjs',
     "  fs.writeFileSync(path.join(staging, 'README.txt'), [\n"
     "    `VOID HORIZON ${manifest.version} install kit (Electron ${manifest.electron}), made ${new Date().toISOString().slice(0, 10)} on the build PC.`,\n",
     "  // The build PC's own calendar day, not UTC's (BUG-148): an evening build is not dated tomorrow.\n"
     "  const now = new Date();\n"
     "  const madeOn = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;\n"
     "  fs.writeFileSync(path.join(staging, 'README.txt'), [\n"
     "    `VOID HORIZON ${manifest.version} install kit (Electron ${manifest.electron}), made ${madeOn} on the build PC.`,\n"),
])
