"""Keep Shield controls within short windows; leave page lifecycle untouched."""
from patchlib import apply

apply('BUG-013_shield_panel', [
    ('src/ui/browser.css', '#shield-panel{position:fixed;top:126px;left:12px;width:360px;',
     '#shield-panel{position:fixed;top:126px;left:12px;width:360px;max-height:calc(100vh - 140px);overflow:auto;'),
    ('src/ui/browser.css', '#shield-panel:focus{outline:none}',
     '#shield-panel:focus{outline:none}#shield-mode{display:block;width:100%;max-width:none;margin:8px 0}'),
    ('src/ui/browser.ts', ": `Horizon Shield · ${shield.mode === 'strict' ? 'Strict' : 'On'} · ${names}`;",
     ": shield.mode === 'strict' ? 'Horizon Shield · Strict' : `Horizon Shield · On · ${names}`;"),
])
