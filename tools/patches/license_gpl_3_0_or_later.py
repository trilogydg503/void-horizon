"""License VOID HORIZON under GPL-3.0-or-later (owner decision, 2026-12-21).

Updates the package metadata, the packaged notices, the packaged licence check and the docs.
LICENSE itself (the unmodified GPL text) is a separate new file. Run from the repository root.
"""
import os
import sys
from pathlib import Path

HUNKS = {
    "package.json": [('  "license": "UNLICENSED",\n', '  "license": "GPL-3.0-or-later",\n')],
    "package-lock.json": [('      "license": "UNLICENSED",\n', '      "license": "GPL-3.0-or-later",\n')],
    "scripts/package-windows.mjs": [
        (
            "  'Application code: proprietary / UNLICENSED. This file covers unmodified dependencies, not a public release license.',\n",
            "  'Application code: Copyright (C) 2026 jass3n1337, GPL-3.0-or-later. See resources/VOID-HORIZON-LICENSE.txt.',\n"
            "  'Application source code: https://github.com/trilogydg503/void-horizon',\n"
            "  'The rest of this file covers unmodified third-party dependencies, which keep their own licenses.',\n",
        ),
        (
            "  await fs.writeFile(path.join(stage, 'DEPENDENCIES.json'), JSON.stringify(inventory, null, 2));\n",
            "  await fs.writeFile(path.join(stage, 'DEPENDENCIES.json'), JSON.stringify(inventory, null, 2));\n"
            "  // Named apart from Electron's own LICENSE, which sits beside the executable.\n"
            "  await copy('LICENSE', 'VOID-HORIZON-LICENSE.txt');\n",
        ),
        (
            "path.join(stage, 'DEPENDENCIES.json'), path.join(root, 'scripts/update-helper.ps1')],",
            "path.join(stage, 'DEPENDENCIES.json'), path.join(stage, 'VOID-HORIZON-LICENSE.txt'), path.join(root, 'scripts/update-helper.ps1')],",
        ),
    ],
    "test/packaged/run.ts": [
        (
            "  pass('full dependency license texts, source archives, runtime notices and filter provenance are shipped');\n",
            "  assert.ok(fs.readFileSync(path.join(directory, 'resources/VOID-HORIZON-LICENSE.txt')).equals(fs.readFileSync(path.join(ROOT, 'LICENSE'))), 'Missing or changed application license');\n"
            "  assert.ok(notice.includes('GPL-3.0-or-later. See resources/VOID-HORIZON-LICENSE.txt'));\n"
            "  pass('full dependency license texts, source archives, runtime notices and filter provenance are shipped');\n",
        ),
    ],
    "README.md": [
        (
            "## Licensing notes\n\n",
            "## License\n\n"
            "VOID HORIZON is Copyright (C) 2026 jass3n1337.\n\n"
            "This program is free software: you can redistribute it and/or modify it under the terms of the GNU General\n"
            "Public License as published by the Free Software Foundation, either version 3 of the License, or (at your\n"
            "option) any later version. It is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY;\n"
            "without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See\n"
            "[LICENSE](LICENSE) for the full text (SPDX: `GPL-3.0-or-later`).\n\n"
            "The bundled filter lists and npm packages are not covered by that notice. They keep their own licenses, listed\n"
            "below. The license is for the code: it does not grant trademark rights in the VOID HORIZON name or icon.\n\n"
            "Builds made from December 21, 2026 on ship the license as `resources\\VOID-HORIZON-LICENSE.txt`.\n\n"
            "## Third-party licensing notes\n\n",
        ),
        (
            "code is. See `assets\\filters\\NOTICE.md`. Review the licence choice before any public release.\n",
            "code is. See `assets\\filters\\NOTICE.md`.\n",
        ),
    ],
    "docs/ARCHITECTURE.md": [
        (
            "VOID HORIZON is `UNLICENSED`. Pure TypeScript",
            "VOID HORIZON was `UNLICENSED` then (GPL-3.0-or-later since 2026-12-21). Pure TypeScript",
        ),
    ],
    "docs/RELEASE.md": [
        (
            "Missing dependency license text fails the build. The app itself remains\n"
            "`UNLICENSED`; these notices do not grant a public distribution license. Review the\n"
            "filter license choice and full redistribution obligations before public release.\n",
            "Missing dependency license text fails the build. The app itself is GPL-3.0-or-later\n"
            "since 2026-12-21; its text ships as `resources/VOID-HORIZON-LICENSE.txt`. Anyone given a\n"
            "build must be able to get its matching source, so push the released commit. Review the\n"
            "filter license choice and full redistribution obligations before public release.\n",
        ),
    ],
    "docs/RC-CHECKLIST.md": [
        (
            "- **Application license.** `package.json` says `UNLICENSED`. Choose a license\n"
            "  before sharing the package with anyone else.\n",
            "- **Application license.** Decided 2026-12-21: GPL-3.0-or-later (`LICENSE`). When sharing\n"
            "  a build, its exact source commit must be available on GitHub.\n",
        ),
    ],
    "HANDOFF.md": [
        (
            "# HANDOFF — VOID HORIZON\n\n## 2026-12-21 (evening) — Claude Code: source on GitHub, history cleaned first (current)\n",
            "# HANDOFF — VOID HORIZON\n\n"
            "## 2026-12-21 (evening) — Claude Code: licensed GPL-3.0-or-later (current)\n\n"
            "- Owner: \"go with GPL-3.0 or later and push it\". Added `LICENSE` (unmodified GPL text), package metadata, README\n"
            "  License section and docs. Patch `tools/patches/license_gpl_3_0_or_later.py`. No `src` change.\n"
            "- Packaging now ships `resources/VOID-HORIZON-LICENSE.txt` and names the license and source URL in the notices;\n"
            "  the packaged suite checks both. Published 0.1.35 still carries the old \"UNLICENSED\" notice.\n"
            "- Packages built before this change fail that new check, so gate a fresh build, not the 0.1.35 candidate.\n"
            "- NOT RUN: `test:packaged` and full `npm test`. The next release gate covers them.\n"
            "- Filter lists and npm packages keep their own licenses. GPL-3.0 code can now be considered for the app.\n\n"
            "## 2026-12-21 (evening) — Claude Code: source on GitHub, history cleaned first\n",
        ),
    ],
}


def main():
    pending = {}
    applied = present = 0
    for name, hunks in HUNKS.items():
        raw = Path(name).read_bytes().decode("utf-8")
        newline = "\r\n" if "\r\n" in raw else "\n"
        text = raw.replace("\r\n", "\n")
        for old, new in hunks:
            if text.count(new) == 1:
                present += 1
                continue
            if text.count(old) != 1:
                sys.exit(f"{name}: expected 1 anchor, found {text.count(old)}: {old[:70]!r}. Nothing written.")
            text = text.replace(old, new)
            applied += 1
            pending[name] = text.replace("\n", newline)
    for name, text in pending.items():
        temp = Path(name + ".tmp")
        temp.write_bytes(text.encode("utf-8"))
        os.replace(temp, name)
    print(f"{applied} hunks applied, {present} already present; files changed: {', '.join(pending) or 'none'}")


main()
