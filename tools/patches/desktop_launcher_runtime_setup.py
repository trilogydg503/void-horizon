"""Install the pinned runtime before creating a direct-executable Desktop shortcut."""
from patchlib import apply

apply('Desktop launcher runtime setup', [
    ('package.json', '"launcher:desktop": "npm run build && powershell',
     '"launcher:desktop": "npm run setup:electron && npm run build && powershell'),
])
