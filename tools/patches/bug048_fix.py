"""Keep Save As replacement consent bound to the unchanged selected name."""
from patchlib import apply

apply('BUG-048 fix', [
    ('src/main/downloads.ts', "replace: kind === 'file', note: chosen.renamed", "replace: kind === 'file' && !chosen.renamed, note: chosen.renamed"),
    ('src/main/download-path.ts', "  const existing = replace ? destinationKind(root, safe) : 'absent';", """  // Replacement consent cannot follow a filename transformation (BUG-048).
  const existing = replace && safe === name ? destinationKind(root, safe) : 'absent';"""),
])
