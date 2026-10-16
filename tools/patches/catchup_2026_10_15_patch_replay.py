"""Keep the original overflow patch idempotent after the deferred-cancel follow-up."""
from patchlib import apply

apply('catch-up patch replay guard', [
    ('tools/patches/BUG-077_viewer_transfer_bound.py',
     '    "document.status = \'failed\'; item.cancel();",',
     '    "document.status = \'failed\';",'),
])
