"""BUG-034: serve the new trusted permission renderer through the bounded protocol."""
from patchlib import apply

apply('Permission assets', [
('src/main/ui-protocol.ts', "  '/inspector.css': ['src/ui/inspector.css', 'text/css'],", "  '/inspector.css': ['src/ui/inspector.css', 'text/css'],\n  '/permissions.js': ['out/ui/src/ui/permissions.js', 'text/javascript'],\n  '/permissions.css': ['src/ui/permissions.css', 'text/css'],"),
])
