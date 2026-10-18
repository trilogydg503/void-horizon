"""Package Mammoth's reviewed library without its unused vulnerable CLI closure."""
from patchlib import apply, ROOT

hunks = [
    ('scripts/package-windows.mjs',
     "import { flipFuses, FuseVersion, FuseV1Options } from '@electron/fuses';\n",
     "import { flipFuses, FuseVersion, FuseV1Options } from '@electron/fuses';\n"
     "import { LIBRARY_ONLY, productionDependencies, includeDependencyFile, libraryMetadata } from './production-dependencies.mjs';\n"),
    ('scripts/package-windows.mjs',
     "  // Electron is a runtime builtin here. Ghostery's Electron peer makes npm mark\n"
     "  // the npm Electron installer and its tree as production; never ship that tree.\n"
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
     "  Object.keys(pkg.dependencies).forEach((name) => visit(name, ''));\n",
     "  // Reviewed library-only dependency edges; nested packages are copied separately.\n"
     "  const needed = productionDependencies(pkg, lock);\n"),
    ('scripts/package-windows.mjs',
     "    // A nested dependency ships inside its parent's folder (copied with the parent).\n"
     "    if (parent === undefined) await copy(relative);\n",
     "    // Never recursively copy an unreviewed nested dependency with its parent.\n"
     "    await copy(relative, relative, (file) => includeDependencyFile(meta.name, path.relative(modulePath, file)));\n"
     "    const review = LIBRARY_ONLY[meta.name];\n"
     "    if (review) {\n"
     "      await fs.writeFile(path.join(stage, relative, 'package.json'), JSON.stringify(libraryMetadata(meta), null, 2));\n"
     "      notices.push(`${meta.name}: library-only packaging; ${review.cliFile} and its ${review.cliDependency} CLI dependency omitted. Staged package metadata reflects this; library code is unmodified.`);\n"
     "    }\n"),
    ('scripts/package-windows.mjs',
     "      ...(source ? { preferredSource: source.preferredSource, gitHead: source.gitHead } : {}) });\n",
     "      ...(source ? { preferredSource: source.preferredSource, gitHead: source.gitHead } : {}),\n"
     "      ...(review ? { excludedCliDependencies: [review.cliDependency] } : {}) });\n"),
    ('test/packaged/run.ts',
     "  const notice = fs.readFileSync(path.join(directory, 'resources/THIRD-PARTY-NOTICES.txt'), 'utf8');\n",
     "  const notice = fs.readFileSync(path.join(directory, 'resources/THIRD-PARTY-NOTICES.txt'), 'utf8');\n"
     "  assert.equal(entries.some((file) => /\\/node_modules\\/sprintf-js(?:\\/|$)/.test(file)), false, 'Unused vulnerable sprintf-js must not ship');\n"
     "  assert.equal(entries.includes('/node_modules/mammoth/bin/mammoth'), false, 'Unused Mammoth CLI must not ship');\n"
     "  for (const file of entries.filter((file) => /\\/node_modules\\/argparse\\/package\\.json$/.test(file))) {\n"
     "    const meta = JSON.parse(asar.extractFile(archive, file.slice(1)).toString()) as { version: string };\n"
     "    assert.equal(meta.version.startsWith('1.'), false, 'The vulnerable CLI closure must not be copied indirectly');\n"
     "  }\n"
     "  const mammoth = JSON.parse(asar.extractFile(archive, 'node_modules/mammoth/package.json').toString()) as { bin?: unknown; dependencies: Record<string, string> };\n"
     "  assert.equal(mammoth.bin, undefined); assert.equal(mammoth.dependencies['argparse'], undefined);\n"
     "  assert.ok(notice.includes('library-only packaging'));\n"),
]

# ASAR's reader requires native separators on Windows. Recognize the initial
# uncommitted guard as well as the final guard; unknown edits abort untouched.
target, anchor, body = hunks[-1]
normalized = body.replace('file.slice(1))', "file.slice(1).replaceAll('/', path.sep))")
normalized = normalized.replace("'node_modules/mammoth/package.json'", "path.join('node_modules', 'mammoth', 'package.json')")
text = (ROOT / target).read_text(encoding='utf-8')
if 'Unused vulnerable sprintf-js must not ship' in text:
    if body not in text and normalized not in text:
        raise SystemExit('Unexpected existing dependency archive guard; nothing written')
    hunks[-1] = (target, body, normalized)
else:
    hunks[-1] = (target, anchor, normalized)
apply('BUG-083 library-only packaging', hunks)
