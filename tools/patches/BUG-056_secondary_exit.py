"""Exit only a lock-losing startup process before Chromium opens shared caches."""
from patchlib import apply

apply('BUG-056_secondary_exit', [
    ('src/main/main.ts',
     'if (!primary) app.quit();',
     '// A lock-losing startup owns no windows, sessions or profile stores. quit()\n'
     '// schedules shutdown but still lets pre-ready Chromium open shared GPU caches\n'
     '// (BUG-056). Exit this secondary immediately after synchronous forwarding.\n'
     '// Primary shutdown must retain normal beforeunload/storage/private cleanup.\n'
     'if (!primary) app.exit(0);'),
])
