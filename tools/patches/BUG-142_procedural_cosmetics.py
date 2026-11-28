"""BUG-142: apply the lists' procedural cosmetic rules (:has-text, :upward, :xpath, ...).

Edits existing files only; the new modules (procedural.ts, procedural-preload.ts,
scripts/bundle-preloads.mjs, tests) are separate files.

Run from the repository root:  python "tools\\patches\\BUG-142_procedural_cosmetics.py"
Idempotent: an already-applied hunk is detected and skipped. Any anchor whose count is wrong
aborts the whole run before anything is written.
"""

from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

# (file, anchor, replacement, applied-marker). The marker is a string present only after the hunk.
HUNKS: list[tuple[str, str, str, str]] = [
    (
        # Ghostery's parser drops `#?#` / `:has-text` rules unless this is set (default false).
        # Shared with the list-update worker, so both paths keep them.
        "src/main/shield/engine-options.ts",
        "  enableMutationObserver: true,\n  loadCSPFilters: true,\n} as const;\n",
        "  enableMutationObserver: true,\n  loadCSPFilters: true,\n"
        "  /** BUG-142: keep procedural rules (`#?#`, `:has-text`, ...); hide-only, applied by `procedural-preload.ts`. */\n"
        "  loadExtendedSelectors: true,\n"
        "} as const;\n",
        "loadExtendedSelectors: true,",
    ),
    (
        "src/main/shield/shield.ts",
        "import { popupFilterText, popupRuleLabel } from './popup-filters';\n",
        "import { popupFilterText, popupRuleLabel } from './popup-filters';\n"
        "import { boundProceduralRules, proceduralFilterText, type ProceduralRules } from './procedural';\n",
        "from './procedural';",
    ),
    (
        "src/main/shield/shield.ts",
        "    const engine = ElectronBlocker.parse(text, ENGINE_OPTIONS);\n",
        "    // BUG-142: `#?#` procedural rules in the form Ghostery parses (`procedural.ts`).\n"
        "    const engine = ElectronBlocker.parse(proceduralFilterText(text), ENGINE_OPTIONS);\n",
        "ElectronBlocker.parse(proceduralFilterText(text)",
    ),
    (
        "src/main/shield/parse-worker.ts",
        "import { popupFilterText } from './popup-filters';\n",
        "import { popupFilterText } from './popup-filters';\n"
        "import { proceduralFilterText } from './procedural';\n",
        "import { proceduralFilterText }",
    ),
    (
        "src/main/shield/parse-worker.ts",
        "    return { main: FiltersEngine.parse(text, ENGINE_OPTIONS).serialize(),\n",
        "    // BUG-142: same procedural rewrite as HorizonShield.fromLists, so both engines agree.\n"
        "    return { main: FiltersEngine.parse(proceduralFilterText(text), ENGINE_OPTIONS).serialize(),\n",
        "FiltersEngine.parse(proceduralFilterText(text)",
    ),
    (
        "src/main/shield/shield.ts",
        "      getExtendedRules: false,\n",
        "      // BUG-142: procedural rules are all hostname rules; this adds their `[marker]` hiding CSS.\n"
        "      // The procedural preload sets the markers (`proceduralRulesFor`).\n"
        "      getExtendedRules: firstRun,\n",
        "getExtendedRules: firstRun,",
    ),
    (
        "src/main/shield/shield.ts",
        "    return { styles, droppedScripts: scripts.length };\n  }\n}\n",
        "    return { styles, droppedScripts: scripts.length };\n  }\n"
        "\n"
        "  /**\n"
        "   * BUG-142: hide-only procedural rules for a top-level page, for the procedural preload to mark\n"
        "   * matching elements. Their hiding CSS already comes with `cosmeticsFor`. Rules with an action\n"
        "   * (`:remove()`, `:style()`, ...) are skipped (`procedural.ts`).\n"
        "   */\n"
        "  proceduralRulesFor(url: string): ProceduralRules {\n"
        "    const parsed = parseDomain(url);\n"
        "    const { active, extended } = this.engine.getCosmeticsFilters({\n"
        "      url,\n"
        "      hostname: parsed.hostname ?? '',\n"
        "      domain: parsed.domain ?? '',\n"
        "      getBaseRules: false,\n"
        "      getInjectionRules: false,\n"
        "      getExtendedRules: true,\n"
        "      getRulesFromHostname: true,\n"
        "      getRulesFromDOM: false,\n"
        "    });\n"
        "    return active ? boundProceduralRules(extended) : { rules: [], skipped: 0 };\n"
        "  }\n"
        "}\n",
        "proceduralRulesFor(url: string)",
    ),
    (
        "src/main/shield/cosmetics.ts",
        "const MAX_FEATURE_LENGTH = 1024;\n",
        "const MAX_FEATURE_LENGTH = 1024;\n"
        "/** BUG-142: the procedural preload's channel (must equal `PROCEDURAL_PRELOAD_CHANNEL`, unit-tested). */\n"
        "export const PROCEDURAL_CHANNEL = 'horizon:procedural-cosmetics';\n",
        "export const PROCEDURAL_CHANNEL",
    ),
    (
        "src/main/shield/cosmetics.ts",
        "  ipcMain.handle(COSMETIC_CHANNELS.isMutationObserverEnabled, (event: IpcMainInvokeEvent) => {\n"
        "    return trustedTopFrameUrl(event, isWebsiteTab) !== undefined;\n"
        "  });\n"
        "}\n",
        "  ipcMain.handle(COSMETIC_CHANNELS.isMutationObserverEnabled, (event: IpcMainInvokeEvent) => {\n"
        "    return trustedTopFrameUrl(event, isWebsiteTab) !== undefined;\n"
        "  });\n"
        "\n"
        "  // BUG-142: hide-only procedural rules for the page's procedural preload. Same trust checks as\n"
        "  // the cosmetic handler: website tab, top frame, its real URL, \"Off for this site\" honoured.\n"
        "  ipcMain.handle(PROCEDURAL_CHANNEL, (event: IpcMainInvokeEvent) => {\n"
        "    const url = trustedTopFrameUrl(event, isWebsiteTab);\n"
        "    if (url === undefined) return [];\n"
        "    const pipeline = PolicyPipeline.forSession(event.sender.session);\n"
        "    if (pipeline === undefined || pipeline.exceptions.has(siteOf(url))) return [];\n"
        "    return pipeline.shieldEngine.proceduralRulesFor(url).rules;\n"
        "  });\n"
        "}\n",
        "ipcMain.handle(PROCEDURAL_CHANNEL,",
    ),
    (
        "src/main/profiles.ts",
        "  session.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'shield/youtube-preload.js') });\n",
        "  session.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'shield/youtube-preload.js') });\n"
        "  // BUG-142: procedural cosmetics (bundled with Ghostery's matcher by scripts/bundle-preloads.mjs).\n"
        "  session.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'shield/procedural-preload.js') });\n",
        "shield/procedural-preload.js",
    ),
    (
        "package.json",
        '"build": "npm run clean && tsc -p tsconfig.json && tsc -p tsconfig.ui.json",',
        '"build": "npm run clean && tsc -p tsconfig.json && tsc -p tsconfig.ui.json && node scripts/bundle-preloads.mjs",',
        "node scripts/bundle-preloads.mjs",
    ),
    (
        "package.json",
        '    "test:popups": "electron out/test/popups/run.js",\n',
        '    "test:popups": "electron out/test/popups/run.js",\n'
        '    "test:procedural": "electron out/test/procedural/run.js",\n',
        '"test:procedural": "electron out/test/procedural/run.js"',
    ),
    (
        "package.json",
        "npm run test:popups && npm run test:text-editing",
        "npm run test:popups && npm run test:procedural && npm run test:text-editing",
        "npm run test:popups && npm run test:procedural &&",
    ),
    (
        "test/unit/hook-ownership.test.ts",
        "test('the core engine is used only by the off-thread list parser', () => {\n",
        "test('the procedural matcher is imported only by the procedural preload (BUG-142)', () => {\n"
        "  assert.deepEqual(filesMatching(/from '@ghostery\\/adblocker-extended-selectors'/), ['src/main/shield/procedural-preload.ts']);\n"
        "});\n"
        "\n"
        "test('the core engine is used only by the off-thread list parser', () => {\n",
        "the procedural matcher is imported only",
    ),
]


def read(path: Path) -> tuple[str, str]:
    raw = path.read_bytes().decode("utf-8")
    newline = "\r\n" if "\r\n" in raw else "\n"
    return raw.replace("\r\n", "\n"), newline


def main() -> int:
    texts: dict[str, tuple[str, str]] = {}
    changed: dict[str, int] = {}
    skipped = 0
    for relative, anchor, replacement, marker in HUNKS:
        if relative not in texts:
            path = ROOT / Path(relative)
            if not path.is_file():
                print(f"ABORT: missing {relative}", file=sys.stderr)
                return 1
            texts[relative] = read(path)
        text, newline = texts[relative]
        if marker in text:
            skipped += 1
            continue
        count = text.count(anchor)
        if count != 1:
            print(f"ABORT: {relative}: anchor found {count} times (expected 1): {anchor[:70]!r}", file=sys.stderr)
            return 1
        texts[relative] = (text.replace(anchor, replacement, 1), newline)
        changed[relative] = changed.get(relative, 0) + 1

    for relative in changed:
        text, newline = texts[relative]
        path = ROOT / Path(relative)
        fd, temporary = tempfile.mkstemp(dir=path.parent, prefix=path.name, suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8", newline="") as handle:
                handle.write(text.replace("\n", newline))
            os.replace(temporary, path)
        except BaseException:
            if os.path.exists(temporary):
                os.remove(temporary)
            raise

    for relative, count in changed.items():
        print(f"patched {relative}: {count} hunk(s)")
    print(f"BUG-142: {sum(changed.values())} hunk(s) applied, {skipped} already applied")
    return 0


if __name__ == "__main__":
    sys.exit(main())
