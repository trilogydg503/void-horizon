"""Describe the owned read-only player gate beside the unchanged cosmetic handlers."""
from patchlib import apply
apply('YouTube player handler comment', [
    ('src/main/shield/cosmetics.ts',
     " * Install the single, global handler pair for Ghostery's cosmetic preload.",
     " * Install Ghostery's cosmetic handlers and the fixed early player's read-only policy gate."),
    ('src/main/shield/cosmetics.ts', ' * - injects CSS only and never executes scriptlets.',
     ' * - injects CSS only for cosmetics; never executes downloaded scriptlets;\n * - returns only boolean/null player policy after actual origin/ownership checks.'),
])
