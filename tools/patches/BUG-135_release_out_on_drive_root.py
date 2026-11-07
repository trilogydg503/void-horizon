"""BUG-135: release kit/bootstrap outputs on a drive root, and npm arguments with spaces.

1. Node's recursive mkdir throws EPERM on an existing drive root (E:\\), so
   `--out="E:\\VOID HORIZON Install Kit"` failed. Create the parent only when missing.
2. `npm run build && node scripts/release-*.mjs` makes npm escape appended arguments
   for two cmd layers; one ^ survived into node. Build in a pre-script instead so the
   script line starts with node.
"""
from patchlib import apply

HELPER = '''/**
 * Create the folder that will hold `target` when it is missing, and return it. Node's recursive
 * mkdir throws EPERM on an existing drive root, so an output on a USB stick's root failed (BUG-135).
 */
export function ensureParentFolder(target) {
  const parent = path.dirname(path.resolve(target));
  if (!fs.existsSync(parent)) fs.mkdirSync(parent, { recursive: true });
  return parent;
}

/**
 * Read a passphrase without echoing it.'''

apply('BUG-135_release_out_on_drive_root', [
    ('scripts/release-common.mjs',
     '/**\n * Read a passphrase without echoing it.',
     HELPER),
    ('scripts/release-kit.mjs',
     "import { options, root } from './release-common.mjs';",
     "import { ensureParentFolder, options, root } from './release-common.mjs';"),
    ('scripts/release-kit.mjs',
     'const parent = path.dirname(out); fs.mkdirSync(parent, { recursive: true });',
     'const parent = ensureParentFolder(out);'),
    ('scripts/release-bootstrap.mjs',
     "import { options, root } from './release-common.mjs';",
     "import { ensureParentFolder, options, root } from './release-common.mjs';"),
    ('scripts/release-bootstrap.mjs',
     'const parent = path.dirname(args.out); fs.mkdirSync(parent, { recursive: true });',
     'const parent = ensureParentFolder(args.out);'),
    ('package.json',
     '''    "release:bootstrap": "npm run build && node scripts/release-bootstrap.mjs",
    "release:kit": "npm run build && node scripts/release-kit.mjs",
    "release:keygen": "npm run build && node scripts/release-keygen.mjs",
    "release:publish": "npm run build && node scripts/release-publish.mjs",''',
     '''    "prerelease:bootstrap": "npm run build",
    "release:bootstrap": "node scripts/release-bootstrap.mjs",
    "prerelease:kit": "npm run build",
    "release:kit": "node scripts/release-kit.mjs",
    "prerelease:keygen": "npm run build",
    "release:keygen": "node scripts/release-keygen.mjs",
    "prerelease:publish": "npm run build",
    "release:publish": "node scripts/release-publish.mjs",'''),
])
