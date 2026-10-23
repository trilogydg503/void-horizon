"""U2 (docs/UPDATES.md): the release-script test uses the shared update fixtures."""
from patchlib import apply

TEST = 'test/unit/release-scripts.test.ts'

OLD_IMPORTS = (
    "import assert from 'node:assert/strict';\n"
    "import { spawnSync } from 'node:child_process';\n"
    "import crypto from 'node:crypto';\n"
    "import fs from 'node:fs';\n"
    "import os from 'node:os';\n"
    "import path from 'node:path';\n"
    "import { test } from 'node:test';\n"
    "import { pathToFileURL } from 'node:url';\n"
    "import { keyFingerprint, publicKeyFromPem, verifySignedManifest } from '../../src/main/update/manifest';\n"
)
NEW_IMPORTS = (
    "import assert from 'node:assert/strict';\n"
    "import crypto from 'node:crypto';\n"
    "import fs from 'node:fs';\n"
    "import os from 'node:os';\n"
    "import path from 'node:path';\n"
    "import { test } from 'node:test';\n"
    "import { keyFingerprint, publicKeyFromPem, verifySignedManifest } from '../../src/main/update/manifest';\n"
    "import { fakePackage, PASSPHRASE as PASS, ROOT, runScript as run, sha256 as sha } from '../update/fixtures';\n"
)
OLD_HELPERS = (
    "const ROOT = path.join(__dirname, '..', '..', '..');\n"
    "const PASS = 'correct horse battery staple';\n"
    "const run = (script: string, args: string[], input: string): { status: number | null; output: string } => {\n"
    "  const result = spawnSync(process.execPath, [path.join(ROOT, 'scripts', script), ...args], { input, encoding: 'utf8', timeout: 60_000 });\n"
    "  return { status: result.status, output: `${result.stdout}${result.stderr}` };\n"
    "};\n"
    "const sha = (file: string): string => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');\n"
    "\n"
    "async function fakePackage(directory: string, version: string, publicPem: string): Promise<string> {\n"
    "  const asar = await import(pathToFileURL(path.join(ROOT, 'node_modules/@electron/asar/lib/asar.js')).href) as typeof import('@electron/asar');\n"
    "  const source = path.join(directory, `src-${version}`); const app = path.join(directory, `app-${version}`);\n"
    "  fs.mkdirSync(path.join(source, 'assets', 'update'), { recursive: true });\n"
    "  fs.writeFileSync(path.join(source, 'package.json'), JSON.stringify({ name: 'void-horizon', productName: 'VOID HORIZON', version }));\n"
    "  fs.writeFileSync(path.join(source, 'assets', 'update', 'release-public-key.pem'), publicPem);\n"
    "  fs.mkdirSync(path.join(app, 'resources'), { recursive: true }); fs.mkdirSync(path.join(app, 'locales'));\n"
    "  await asar.createPackage(source, path.join(app, 'resources', 'app.asar'));\n"
    "  fs.writeFileSync(path.join(app, 'VOID HORIZON.exe'), `exe ${version}`);\n"
    "  fs.writeFileSync(path.join(app, 'version'), '44.9.3');\n"
    "  fs.writeFileSync(path.join(app, 'locales', 'en-US.pak'), 'locale');\n"
    "  return app;\n"
    "}\n"
    "\n"
)

apply('Updates U2 shared fixtures', [
    (TEST, OLD_IMPORTS, NEW_IMPORTS),
    (TEST, OLD_HELPERS, ''),
])
