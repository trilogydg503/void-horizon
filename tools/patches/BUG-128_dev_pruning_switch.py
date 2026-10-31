r"""BUG-128: developer-only switch to turn player pruning off for an owner check.

A fresh Google sign-in is refused in a throwaway profile ("This browser or app may
not be secure"), so the signed-in matrix cannot run automatically. Owner decision
2026-10-31: check on the owner's real, already signed-in profile instead, with a
source build (`npm start -- --bug128-pruning=off`) and EasyList on. If YouTube
plays there but refuses in the installed copy, our pruning triggers the refusal.

`diagnosticPruningOverride` ignores the switch whenever the app is packaged, so an
installed or packaged VOID HORIZON can never be changed by it.
"""
from patchlib import apply

hunks = [
    ('src/main/shield/youtube-policy.ts',
     "export function isPlayerOrigin(",
     "/**\n"
     " * BUG-128 developer-only diagnostic: `--bug128-pruning=off|on` on an unpackaged source run\n"
     " * (`npm start -- --bug128-pruning=off`). Packaged and installed builds ignore it entirely.\n"
     " */\n"
     "export function diagnosticPruningOverride(argv: readonly string[], packaged: boolean): boolean | undefined {\n"
     "  if (packaged) return undefined;\n"
     "  if (argv.includes('--bug128-pruning=off')) return false;\n"
     "  return argv.includes('--bug128-pruning=on') ? true : undefined;\n"
     "}\n"
     "\n"
     "export function isPlayerOrigin("),
    ('src/main/main.ts',
     "import { isWebsiteTab } from './tabs';\n",
     "import { diagnosticPruningOverride } from './shield/youtube-policy';\n"
     "import { isWebsiteTab } from './tabs';\n"),
    ('src/main/main.ts',
     "  installCosmeticIpc(isWebsiteTab);\n",
     "  // BUG-128: a source run may turn player pruning off/on for diagnosis; packaged builds never can.\n"
     "  const pruningOverride = diagnosticPruningOverride(process.argv, app.isPackaged);\n"
     "  if (pruningOverride !== undefined) console.log(`[BUG-128 diagnostic] YouTube player pruning forced ${pruningOverride ? 'on' : 'off'}`);\n"
     "  installCosmeticIpc(isWebsiteTab, [], pruningOverride);\n"),
]

apply('BUG-128 dev pruning switch', hunks)
