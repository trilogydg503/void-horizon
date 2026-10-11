"""BUG-044: a saved blank tab has nothing to load, so it returns as an ordinary new tab.

Session storage keeps blank entries for tab order; only the shell's recreation changes.
"""
from patchlib import apply

apply('BUG-044 blank restore', [
    ('src/main/browser-shell.ts',
     "    if (restored.length) for (const restore of restored) this.tabs.createTab(profile, { activate: false, restore });\n",
     "    // A saved blank tab has nothing to load: it returns as an ordinary new tab, not a dormant one.\n"
     "    if (restored.length) for (const restore of restored) this.tabs.createTab(profile, { activate: false, restore: restore.url === 'about:blank' ? undefined : restore });\n"),
])
