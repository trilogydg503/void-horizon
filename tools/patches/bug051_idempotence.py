"""Recognize the prelaunch guard after subsequent fixture patches extend it."""
from patchlib import apply

apply('BUG-051 guard rerun', [
    ('tools/patches/bug051_guard.py', 'from patchlib import apply\n\n', '''from patchlib import ROOT, apply

# Later fixture patches extend the guard's initial replacement block. Its invariant
# markers still establish that this earlier patch is present; never reinsert it.
current = (ROOT / 'test/launcher/run.ps1').read_text(encoding='utf-8')
if all(marker in current for marker in (
    'param([switch]$IsolationOnly)',
    'function Assert-IsolatedShortcut {',
    "throw 'Unsafe launcher fixture: explicit isolated profile arguments or shortcut metadata do not match.'",
)):
    print('BUG-051 prelaunch guard: already present (including later fixture changes)')
    raise SystemExit(0)

'''),
])
