"""BUG-160: today's uBlock filters blocked every address containing "de" (claude.ai would not load).

The engine read a regex rule ending in ipaddress=/...$/ as one big pattern, options included.
Both engine paths (startup and the list-update worker) now build from engineFilterText, which
leaves those lines out. New files written directly: src/main/shield/regex-rules.ts and
test/unit/regex-rules.test.ts.
"""
from patchlib import apply

apply('BUG-160_misread_regex_rules', [
    ('src/main/shield/shield.ts',
     "import { boundProceduralRules, proceduralFilterText, type ProceduralRules } from './procedural';\n",
     "import { boundProceduralRules, type ProceduralRules } from './procedural';\n"
     "import { engineFilterText } from './regex-rules';\n"),
    ('src/main/shield/shield.ts',
     "    // BUG-142: `#?#` procedural rules in the form Ghostery parses (`procedural.ts`).\n"
     "    const engine = ElectronBlocker.parse(proceduralFilterText(text), ENGINE_OPTIONS);\n",
     "    // BUG-142/160: procedural rules in the form Ghostery parses, without regex rules it misreads (`regex-rules.ts`).\n"
     "    const engine = ElectronBlocker.parse(engineFilterText(text), ENGINE_OPTIONS);\n"),
    ('src/main/shield/parse-worker.ts',
     "import { proceduralFilterText } from './procedural';\n",
     "import { engineFilterText } from './regex-rules';\n"),
    ('src/main/shield/parse-worker.ts',
     "    // BUG-142: same procedural rewrite as HorizonShield.fromLists, so both engines agree.\n"
     "    return { main: FiltersEngine.parse(proceduralFilterText(text), ENGINE_OPTIONS).serialize(),\n",
     "    // BUG-142/160: same list text as HorizonShield.fromLists, so both engines agree.\n"
     "    return { main: FiltersEngine.parse(engineFilterText(text), ENGINE_OPTIONS).serialize(),\n"),
])
