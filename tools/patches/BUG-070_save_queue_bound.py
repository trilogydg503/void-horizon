"""Bound unanswered Save As admission without replacing existing choices or files."""
from patchlib import apply

apply('BUG-070 Save As queue admission', [
    ('src/main/downloads.ts',
     "        if (active >= 8) throw new Error('Eight downloads are already active; wait or cancel one');",
     """        if (active >= 8) throw new Error('Eight downloads are already active; wait or cancel one');
        // Completed transfers can still await Save As. Bound these separately from live items.
        const waiting = [...this.entries.values()].filter((record) => record.owner === ownerId
          && (record.choice?.phase === 'waiting' || record.choice?.phase === 'choosing')).length;
        if (this.ask && waiting >= 8) throw new Error('Eight downloads are waiting for a save destination; finish a Save As choice before starting another');"""),
])
