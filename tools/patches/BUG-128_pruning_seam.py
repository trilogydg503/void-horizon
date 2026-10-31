r"""BUG-128: let diagnostics vary player pruning independently of EasyList.

The EasyList checkbox switches EasyList network rules, EasyList cosmetics and the
authored player-data pruning together, so the October 31 refusal cannot be
attributed. Move the pruning decision into a pure helper (youtube-policy.ts) and
give installCosmeticIpc a test-only override. The production entry passes no
override, so production behavior is unchanged: pruning follows EasyList and the
site exception.
"""
from patchlib import apply

hunks = [
    ('src/main/shield/youtube-policy.ts',
     "export function isPlayerOrigin(",
     "/**\n"
     " * Player pruning runs only for a player origin, while EasyList is active and the site has no\n"
     " * \"Off for this site\" exception. `override` is test-only (BUG-128 diagnostics); production passes none.\n"
     " */\n"
     "export function playerPruningEnabled(input: { readonly playerOrigin: boolean; readonly lists: readonly string[]; readonly excepted: boolean; readonly override?: boolean }): boolean {\n"
     "  return input.playerOrigin && !input.excepted && (input.override ?? input.lists.includes('EasyList'));\n"
     "}\n"
     "\n"
     "export function isPlayerOrigin("),
    ('src/main/shield/cosmetics.ts',
     "import { isPlayerOrigin } from './youtube-policy';\n",
     "import { isPlayerOrigin, playerPruningEnabled } from './youtube-policy';\n"),
    ('src/main/shield/cosmetics.ts',
     " * - returns only boolean/null player policy after actual origin/ownership checks.\n"
     " */\n"
     "export function installCosmeticIpc(isWebsiteTab: (contents: WebContents) => boolean, fixturePlayerOrigins: readonly string[] = []): void {\n",
     " * - returns only boolean/null player policy after actual origin/ownership checks.\n"
     " *\n"
     " * `playerPruningOverride` is for BUG-128 diagnostics only (test harness variants); the production\n"
     " * entry never passes it, so pruning follows EasyList and the site exception.\n"
     " */\n"
     "export function installCosmeticIpc(isWebsiteTab: (contents: WebContents) => boolean, fixturePlayerOrigins: readonly string[] = [],\n"
     "  playerPruningOverride?: boolean): void {\n"),
    ('src/main/shield/cosmetics.ts',
     "    return pipeline !== undefined && isPlayerOrigin(url, fixturePlayerOrigins) &&\n"
     "      pipeline.shieldEngine.lists.includes('EasyList') && !pipeline.exceptions.has(siteOf(url));\n",
     "    return pipeline !== undefined && playerPruningEnabled({ playerOrigin: isPlayerOrigin(url, fixturePlayerOrigins),\n"
     "      lists: pipeline.shieldEngine.lists, excepted: pipeline.exceptions.has(siteOf(url)),\n"
     "      ...(playerPruningOverride === undefined ? {} : { override: playerPruningOverride }) });\n"),
]

apply('BUG-128 pruning seam', hunks)
