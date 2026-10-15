"""Document viewer slice 1: copy a cached document out while keeping the cached original.

`placeDownload` moves staging files; the viewer must keep its cache copy for viewing, so
`copyDownload` shares the exclusive-name/replace rules and Zone.Identifier check but never
removes the source.
"""
from patchlib import apply

apply('viewer copyDownload helper', [
    ('src/main/download-path.ts',
     "/** After a copy: restore Windows' Internet-zone stream if missing, then drop the source. False if it could not be kept. */\n"
     "function finishCopy(source: string, target: string): boolean {\n",
     "/**\n"
     " * Copy `source` to `folder/name` and keep `source` (the document viewer's cache copy). Same rules as\n"
     " * `placeDownload`: never overwrite without `replace`, only replace a regular file, check the marking.\n"
     " */\n"
     "export function copyDownload(source: string, folder: string, name: string, replace: boolean): { path: string; replaced: boolean; zoneKept: boolean } {\n"
     "  const root = fs.realpathSync(folder);\n"
     "  if (!fs.statSync(root).isDirectory()) throw new Error('The destination must be a folder');\n"
     "  const safe = safeDownloadName(name);\n"
     "  const target = path.join(root, safe);\n"
     "  if (path.dirname(target) !== root) throw new Error('Invalid download path');\n"
     "  const existing = replace && safe === name ? destinationKind(root, safe) : 'absent';\n"
     "  if (existing === 'other') throw new Error('The chosen name is no longer a regular file');\n"
     "  if (existing === 'file') {\n"
     "    fs.copyFileSync(source, target);\n"
     "    return { path: target, replaced: true, zoneKept: finishCopy(source, target, true) };\n"
     "  }\n"
     "  const extension = path.extname(safe);\n"
     "  const stem = safe.slice(0, safe.length - extension.length);\n"
     "  for (let index = 0; index < 1000; index++) {\n"
     "    const candidate = path.join(root, index === 0 ? safe : `${stem} (${index})${extension}`);\n"
     "    try { fs.copyFileSync(source, candidate, fs.constants.COPYFILE_EXCL); }\n"
     "    catch (error: unknown) { if (code(error) === 'EEXIST') continue; throw error; }\n"
     "    return { path: candidate, replaced: false, zoneKept: finishCopy(source, candidate, true) };\n"
     "  }\n"
     "  throw new Error('Too many files with this name');\n"
     "}\n"
     "\n"
     "/** After a copy: restore Windows' Internet-zone stream if missing, then drop the source unless kept. False if it could not be kept. */\n"
     "function finishCopy(source: string, target: string, keepSource = false): boolean {\n"),
    ('src/main/download-path.ts',
     "    if (!kept) try { fs.writeFileSync(`${target}:Zone.Identifier`, zone); kept = true; } catch { kept = false; }\n"
     "  }\n"
     "  removeQuietly(source);\n",
     "    if (!kept) try { fs.writeFileSync(`${target}:Zone.Identifier`, zone); kept = true; } catch { kept = false; }\n"
     "  }\n"
     "  if (!keepSource) removeQuietly(source);\n"),
])
