"""Packaging: resolve production dependencies the way Node does (nested before hoisted).

`visit()` looked every name up at `node_modules/<name>`, so a package whose own dependency is
nested (mammoth -> @xmldom/xmldom, xmlbuilder; markdown-it -> argparse 2) was inventoried and
noticed with the hoisted, dev-tool version instead, while the version actually loaded was
copied inside its parent without a notice. Now each dependency resolves from its dependent's
folder upward; one nesting level is accepted, its license is noticed and inventoried, and it
ships inside its (packaged) parent's folder.
"""
from patchlib import ROOT, apply

PACKAGER = (ROOT / 'scripts/package-windows.mjs').read_text(encoding='utf-8')

# Licence files: accept LICENSE-MIT.txt style names (punycode.js 2.3.1). isarray 1.0.0 ships its
# MIT text only as a README "License" section: an explicit, reviewed allowlist, never a fallback.
if 'SUPPLEMENTAL_LICENSES' in PACKAGER and 'README_LICENSES' in PACKAGER:
    print('packaging licence texts: 0 changes, present and extended by packaging-supplemental-licence.py')
else: apply('packaging licence texts', [
    ('scripts/package-windows.mjs',
     "const inventory = [];\n",
     "const inventory = [];\n"
     "// Reviewed 2026-10-15: these npm packages publish their licence only as a README \"License\" section.\n"
     "const README_LICENSES = new Set(['isarray@1.0.0']);\n"
     "async function readmeLicense(modulePath) {\n"
     "  const readme = await fs.readFile(path.join(modulePath, 'README.md'), 'utf8');\n"
     "  const start = readme.search(/^##\\s+License\\s*$/im);\n"
     "  if (start < 0) throw new Error(`README licence section missing: ${modulePath}`);\n"
     "  return readme.slice(start).trim();\n"
     "}\n"),
    ('scripts/package-windows.mjs',
     "    const licenses = (await fs.readdir(modulePath)).filter((name) => /^(license|licence|copying|notice)(\\.|$)/i.test(name));\n"
     "    if (!licenses.length) throw new Error(`Missing license text: ${meta.name}`);\n",
     "    const licenses = (await fs.readdir(modulePath)).filter((name) => /^(license|licence|copying|notice)([-_.]|$)/i.test(name));\n"
     "    const readmeText = !licenses.length && README_LICENSES.has(`${meta.name}@${meta.version}`) ? await readmeLicense(modulePath) : undefined;\n"
     "    if (!licenses.length && readmeText === undefined) throw new Error(`Missing license text: ${meta.name}`);\n"),
    ('scripts/package-windows.mjs',
     "    for (const file of licenses) notices.push(`--- ${file} ---`, await fs.readFile(path.join(modulePath, file), 'utf8'));\n",
     "    for (const file of licenses) notices.push(`--- ${file} ---`, await fs.readFile(path.join(modulePath, file), 'utf8'));\n"
     "    if (readmeText !== undefined) notices.push('--- README.md (License section) ---', readmeText);\n"),
])

apply('packaging nested production dependencies', [
    ('scripts/package-windows.mjs',
     "  const needed = new Set();\n"
     "  function visit(name) {\n"
     "    if (name === 'electron' || needed.has(name)) return;\n"
     "    needed.add(name);\n"
     "    const record = lock.packages[`node_modules/${name}`];\n"
     "    if (!record) throw new Error(`Missing locked dependency: ${name}`);\n"
     "    for (const dependency of Object.keys(record.dependencies ?? {})) visit(dependency);\n"
     "  }\n"
     "  Object.keys(pkg.dependencies).forEach(visit);\n"
     "  for (const name of [...needed].sort()) {\n"
     "    const relative = `node_modules/${name}`;\n"
     "    const record = lock.packages[relative];\n"
     "    if (!/^node_modules\\/(?:@[\\w.-]+\\/)?[\\w.-]+$/.test(relative)) throw new Error(`Review nested production dependency before packaging: ${relative}`);\n",
     "  // Node resolution: a dependency nested under its dependent wins over the hoisted copy.\n"
     "  const resolveLocked = (name, from) => {\n"
     "    for (let base = from; ; base = base.includes('/node_modules/') ? base.slice(0, base.lastIndexOf('/node_modules/')) : '') {\n"
     "      const candidate = `${base ? `${base}/` : ''}node_modules/${name}`;\n"
     "      if (lock.packages[candidate]) return candidate;\n"
     "      if (!base) return undefined;\n"
     "    }\n"
     "  };\n"
     "  const needed = new Set();\n"
     "  function visit(name, from) {\n"
     "    if (name === 'electron') return;\n"
     "    const relative = resolveLocked(name, from);\n"
     "    if (!relative) throw new Error(`Missing locked dependency: ${name} (from ${from || 'app'})`);\n"
     "    if (needed.has(relative)) return;\n"
     "    needed.add(relative);\n"
     "    for (const dependency of Object.keys(lock.packages[relative].dependencies ?? {})) visit(dependency, relative);\n"
     "  }\n"
     "  Object.keys(pkg.dependencies).forEach((name) => visit(name, ''));\n"
     "  for (const relative of [...needed].sort()) {\n"
     "    const record = lock.packages[relative];\n"
     "    const segment = '(?:@[\\\\w.-]+\\\\/)?[\\\\w.-]+';\n"
     "    if (!new RegExp(`^node_modules\\\\/${segment}(?:\\\\/node_modules\\\\/${segment})?$`).test(relative)) throw new Error(`Review deeply nested production dependency before packaging: ${relative}`);\n"
     "    const parent = relative.includes('/node_modules/') ? relative.slice(0, relative.lastIndexOf('/node_modules/')) : undefined;\n"
     "    if (parent !== undefined && !needed.has(parent)) throw new Error(`Nested dependency without its packaged parent: ${relative}`);\n"),
    ('scripts/package-windows.mjs',
     "    await copy(relative);\n    notices.push(`${meta.name} ${meta.version} (${meta.license})`",
     "    // A nested dependency ships inside its parent's folder (copied with the parent).\n"
     "    if (parent === undefined) await copy(relative);\n"
     "    notices.push(`${meta.name} ${meta.version} (${meta.license})`"),
])
