"""BUG-145: DOMPurify 3.4.17 is inside two new advisories (GHSA-qm7q-q8h9-jg8q, < 3.4.18, moderate;
GHSA-hrxw-jjj6-2g2j, < 3.5.0, high). Both need SAFE_FOR_TEMPLATES plus a template engine compiling the
re-parsed output; the document sanitizer uses neither, but the 3.4 line gets no further fixes and the
release gate requires a clean production audit. Pin 3.5.1 (latest, 2026-12-02). Its behaviour changes
touch SAFE_FOR_TEMPLATES, IN_PLACE, custom elements, DOM-node input, WHOLE_DOCUMENT and RETURN_DOM,
none of which the sanitizer uses (string input; USE_PROFILES/FORBID_TAGS/FORBID_ATTR/ALLOWED_URI_REGEXP).

Run: python "tools\\patches\\BUG-145_dompurify_3_5_1.py"  (idempotent)
Then: npm install
"""
from patchlib import apply

apply('BUG-145_dompurify_3_5_1', [
    ('package.json', '    "dompurify": "3.4.17",', '    "dompurify": "3.5.1",'),
])
