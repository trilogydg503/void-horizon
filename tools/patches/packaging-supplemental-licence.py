"""Packaging: reviewed supplemental licence text for qrcode-generator 2.0.4.

The npm package carries its MIT notice only as a source header that links to the licence.
The full text is the upstream repository's LICENSE (github.com/kazuhikoarase/qrcode-generator,
fetched 2026-10-15), kept as assets/licenses/qrcode-generator-LICENSE.txt. The mapping is an
exact name@version allowlist, so a different version must be reviewed again.
"""
from patchlib import apply

apply('packaging supplemental licence', [
    ('scripts/package-windows.mjs',
     "const README_LICENSES = new Set(['isarray@1.0.0']);\n",
     "const README_LICENSES = new Set(['isarray@1.0.0']);\n"
     "// Reviewed 2026-10-15: npm package has only a header notice; full upstream LICENSE kept in assets.\n"
     "const SUPPLEMENTAL_LICENSES = new Map([['qrcode-generator@2.0.4', 'assets/licenses/qrcode-generator-LICENSE.txt']]);\n"),
    ('scripts/package-windows.mjs',
     "    const readmeText = !licenses.length && README_LICENSES.has(`${meta.name}@${meta.version}`) ? await readmeLicense(modulePath) : undefined;\n",
     "    const supplemental = SUPPLEMENTAL_LICENSES.get(`${meta.name}@${meta.version}`);\n"
     "    const readmeText = licenses.length ? undefined : supplemental ? await fs.readFile(path.join(root, supplemental), 'utf8')\n"
     "      : README_LICENSES.has(`${meta.name}@${meta.version}`) ? await readmeLicense(modulePath) : undefined;\n"),
    ('scripts/package-windows.mjs',
     "    if (readmeText !== undefined) notices.push('--- README.md (License section) ---', readmeText);\n",
     "    if (readmeText !== undefined) notices.push(supplemental ? `--- ${supplemental} (upstream LICENSE) ---` : '--- README.md (License section) ---', readmeText);\n"),
])
