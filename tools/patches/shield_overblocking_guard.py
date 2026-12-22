"""Shield: refuse a filter-list set that would block ordinary web addresses (follow-up to BUG-160).

The update check asked about one ordinary address only. It now also asks about the sample in
src/main/shield/ordinary-traffic.ts, and startup asks the same of saved lists: the previous lists, then
the bundled ones, replace a set that fails. New files written directly: ordinary-traffic.ts and
test/unit/ordinary-traffic.test.ts.
"""
from patchlib import apply

STARTUP_OLD = '''      let selected = cached;
      // Only lists the owner keeps on are parsed; every approved list stays in `records`.
      let chosen = selectLists(selected.records, disabled);
      let set;
      try {
        set = enginesFromRecords(chosen.enabled, strictError || chosen.strictError);
      } catch (cacheError: unknown) {
        if (selected.records.every((record) => record.origin === 'bundled')) throw cacheError;
        selected = { records: bundled, updatedAt: '',
          notice: `Downloaded lists could not be parsed (${cacheError instanceof Error ? cacheError.message : String(cacheError)}). The bundled lists are in use.` };
        chosen = selectLists(bundled, disabled);
        set = enginesFromRecords(chosen.enabled, strictError || chosen.strictError);
      }
'''

STARTUP_NEW = '''      let selected = cached;
      // Only lists the owner keeps on are parsed; every approved list stays in `records`.
      const build = (candidate: readonly ListRecord[]): { chosen: ListSelection; set: EngineSet } => {
        const chosen = selectLists(candidate, disabled);
        const set = enginesFromRecords(chosen.enabled, strictError || chosen.strictError);
        // Lists saved by an earlier version may never have been asked this (BUG-160). Bundled lists are the floor.
        const problem = candidate.some((record) => record.origin === 'downloaded') ? setOverblocks(set) : undefined;
        if (problem !== undefined) throw new Error(problem);
        return { chosen, set };
      };
      let active: ReturnType<typeof build> | undefined;
      try {
        active = build(cached.records);
      } catch (cacheError: unknown) {
        if (cached.records.every((record) => record.origin === 'bundled')) throw cacheError;
        const reason = `Downloaded lists are not in use (${cacheError instanceof Error ? cacheError.message : String(cacheError)}).`;
        try {
          const previous = new FilterCache(cacheDir!).previous(bundled);
          if (previous?.records.some((record) => record.origin === 'downloaded')) {
            active = build(previous.records);
            selected = { ...previous, notice: `${reason} The previous downloaded lists are in use.` };
          }
        } catch { /* The previous lists are unusable too: the bundled ones follow. */ }
        if (active === undefined) {
          active = build(bundled);
          selected = { records: bundled, updatedAt: '', notice: `${reason} The bundled lists are in use.` };
        }
      }
      const { chosen, set } = active;
'''

apply('shield_overblocking_guard', [
    ('src/main/shield/filter-updates.ts',
     "import { LIST_PURPOSE, selectLists } from './list-selection';\n",
     "import { LIST_PURPOSE, selectLists } from './list-selection';\n"
     "import { overblockingProblem } from './ordinary-traffic';\n"),
    ('src/main/shield/filter-updates.ts',
     "/** Parser compatibility check: a new engine must still make well-known decisions for the lists it contains. */\n"
     "export function compatibilityProblem(set: EngineSet, names: readonly string[] = ['easylist']): string | undefined {\n",
     "/** Why a set would block ordinary web addresses in either mode, or undefined (`ordinary-traffic.ts`). */\n"
     "export function setOverblocks(set: EngineSet): string | undefined {\n"
     "  for (const [label, engine] of [['Balanced', set.balanced.shield], ['Strict', set.strict?.shield]] as const) {\n"
     "    const problem = engine === undefined ? undefined : overblockingProblem(engine);\n"
     "    if (problem !== undefined) return `${label} engine ${problem}`;\n"
     "  }\n"
     "  return undefined;\n"
     "}\n\n"
     "/** Compatibility check: a new engine must leave ordinary addresses alone and still make well-known decisions for its lists. */\n"
     "export function compatibilityProblem(set: EngineSet, names: readonly string[] = ['easylist']): string | undefined {\n"
     "  const overblocks = setOverblocks(set);\n"
     "  if (overblocks !== undefined) return overblocks;\n"),
    ('src/main/shield/startup.ts',
     "import { enginesFromRecords } from './filter-updates';\nimport { selectLists } from './list-selection';\n",
     "import { type EngineSet, enginesFromRecords, setOverblocks } from './filter-updates';\n"
     "import { type ListSelection, selectLists } from './list-selection';\n"),
    ('src/main/shield/startup.ts', STARTUP_OLD, STARTUP_NEW),
])
