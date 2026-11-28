"""BUG-143: run the lists' scriptlet rules (##+js) with VOID HORIZON's own fixed scriptlets.

Edits existing files only; the new modules (scriptlets.ts, scriptlet-preload.ts, tests) are
separate files.

Run from the repository root:  python "tools\\patches\\BUG-143_filter_scriptlets.py"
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
        "src/main/shield/shield.ts",
        "import { boundProceduralRules, proceduralFilterText, type ProceduralRules } from './procedural';\n",
        "import { boundProceduralRules, proceduralFilterText, type ProceduralRules } from './procedural';\n"
        "import { planScriptlets, type ParsedScript, type ScriptletPlan } from './scriptlets';\n",
        "from './scriptlets';",
    ),
    (
        "src/main/shield/shield.ts",
        "    return active ? boundProceduralRules(extended) : { rules: [], skipped: 0 };\n  }\n}\n",
        "    return active ? boundProceduralRules(extended) : { rules: [], skipped: 0 };\n  }\n"
        "\n"
        "  /**\n"
        "   * BUG-143: the fixed scriptlets this page's lists select (`site##+js(name, args)`), with their\n"
        "   * `#@#+js` exceptions applied by the engine. Only names VOID HORIZON implements are kept\n"
        "   * (`scriptlets.ts`); list text never becomes code.\n"
        "   */\n"
        "  scriptletsFor(url: string): ScriptletPlan {\n"
        "    const parsed = parseDomain(url);\n"
        "    const { matches } = this.engine.matchCosmeticFilters({\n"
        "      url,\n"
        "      hostname: parsed.hostname ?? '',\n"
        "      domain: parsed.domain ?? '',\n"
        "      getRulesFromHostname: true,\n"
        "      getRulesFromDOM: false,\n"
        "      getInjectionRules: true,\n"
        "      getExtendedRules: false,\n"
        "    });\n"
        "    const scripts: ParsedScript[] = [];\n"
        "    for (const { filter, exception } of matches) {\n"
        "      if (filter === undefined || exception !== undefined || !filter.isScriptInject()) continue;\n"
        "      const script = filter.parseScript();\n"
        "      if (script !== undefined) scripts.push(script);\n"
        "    }\n"
        "    return planScriptlets(scripts);\n"
        "  }\n"
        "}\n",
        "scriptletsFor(url: string)",
    ),
    (
        "src/main/shield/cosmetics.ts",
        "export const PROCEDURAL_CHANNEL = 'horizon:procedural-cosmetics';\n",
        "export const PROCEDURAL_CHANNEL = 'horizon:procedural-cosmetics';\n"
        "/** BUG-143: the scriptlet preload's synchronous channel (must equal `SCRIPTLET_PRELOAD_CHANNEL`, unit-tested). */\n"
        "export const SCRIPTLET_CHANNEL = 'horizon:scriptlets';\n",
        "export const SCRIPTLET_CHANNEL",
    ),
    (
        "src/main/shield/cosmetics.ts",
        "import type { DomFeatures } from './shield';\n",
        "import type { DomFeatures } from './shield';\n"
        "import type { ScriptletCall } from './scriptlets';\n",
        "import type { ScriptletCall }",
    ),
    (
        "src/main/shield/cosmetics.ts",
        "    return pipeline.shieldEngine.proceduralRulesFor(url).rules;\n"
        "  });\n"
        "}\n",
        "    return pipeline.shieldEngine.proceduralRulesFor(url).rules;\n"
        "  });\n"
        "\n"
        "  // BUG-143: the fixed scriptlets this page's lists select. Synchronous, so the preload installs\n"
        "  // them before page scripts run. Same trust checks as the cosmetic handler. Never on YouTube\n"
        "  // player pages: ads there follow the separate \"Remove YouTube video ads\" choice (BUG-128).\n"
        "  ipcMain.on(SCRIPTLET_CHANNEL, (event: IpcMainEvent) => {\n"
        "    let reply: readonly ScriptletCall[] = [];\n"
        "    try {\n"
        "      const url = trustedTopFrameUrl(event, isWebsiteTab);\n"
        "      if (url === undefined || isPlayerOrigin(url, fixturePlayerOrigins)) return;\n"
        "      const pipeline = PolicyPipeline.forSession(event.sender.session);\n"
        "      if (pipeline === undefined || pipeline.protectionStatus?.state === 'unprotected' ||\n"
        "          pipeline.exceptions.has(siteOf(url))) return;\n"
        "      reply = pipeline.shieldEngine.scriptletsFor(url).calls;\n"
        "    } catch {\n"
        "      reply = [];\n"
        "    } finally {\n"
        "      event.returnValue = reply;\n"
        "    }\n"
        "  });\n"
        "}\n",
        "ipcMain.on(SCRIPTLET_CHANNEL,",
    ),
    (
        "src/main/profiles.ts",
        "  session.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'shield/procedural-preload.js') });\n",
        "  session.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'shield/procedural-preload.js') });\n"
        "  // BUG-143: VOID HORIZON's fixed scriptlets, selected by the lists' ##+js rules.\n"
        "  session.registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'shield/scriptlet-preload.js') });\n",
        "shield/scriptlet-preload.js",
    ),
    (
        "package.json",
        '    "test:procedural": "electron out/test/procedural/run.js",\n',
        '    "test:procedural": "electron out/test/procedural/run.js",\n'
        '    "test:scriptlets": "electron out/test/scriptlets/run.js",\n',
        '"test:scriptlets": "electron out/test/scriptlets/run.js"',
    ),
    (
        "package.json",
        "npm run test:procedural && npm run test:text-editing",
        "npm run test:procedural && npm run test:scriptlets && npm run test:text-editing",
        "npm run test:procedural && npm run test:scriptlets &&",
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
    print(f"BUG-143: {sum(changed.values())} hunk(s) applied, {skipped} already applied")
    return 0


if __name__ == "__main__":
    sys.exit(main())
