"""Bound failed export retries and discard replies from a departed PDF document."""
from patchlib import apply

apply('BUG-076 export lifetime guards', [
    ('src/main/pdf-export.ts',
     '  let busy = false, currentUrl, revokeTimer;',
     '  let busy = false, active = true, timedOut = false, currentUrl, revokeTimer;'),
    ('src/main/pdf-export.ts',
     "  const save = async () => {\n    if (busy)",
     "  window.addEventListener('pagehide', () => { active = false; revoke(); }, { once: true });\n  const save = async () => {\n    if (!active || timedOut) throw new Error('Reopen the PDF before trying to save it again.');\n    if (busy)"),
    ('src/main/pdf-export.ts',
     "        timer = setTimeout(() => reject(new Error('PDF export timed out. Reload the document before trying again.')), Math.max(1, Math.min(5000, deadline - Date.now())));",
     "        timer = setTimeout(() => { timedOut = true; reject(new Error('PDF export timed out. Reload the document before trying again.')); }, Math.max(1, Math.min(5000, deadline - Date.now())));"),
    ('src/main/pdf-export.ts',
     '        const bytes = result?.dataToSave;',
     "        if (!active || !viewer.isConnected) throw new Error('The PDF was closed or changed before saving.');\n        const bytes = result?.dataToSave;"),
])
