from pathlib import Path
from patchlib import apply

source = Path(__file__).resolve().parents[2] / 'src/main/bookmark-export.ts'
text = source.read_text(encoding='utf-8')
start = text.find('const escape =')
end = text.find('export class BookmarkExporter')
hunks = []
if start >= 0:
    hunks.append(('src/main/bookmark-export.ts', text[start:end], ''))
hunks += [
    ('src/main/bookmark-export.ts', "import { type BookmarkStore, LIBRARY_MAX_BYTES, libraryTitle, libraryUrl } from './bookmarks';\nimport { requiresSeparateNetwork } from './address';",
     "import type { BookmarkStore } from './bookmarks';\nimport { bookmarkHtml } from './bookmark-export-html';"),
    ('src/main/bookmark-export.ts', '    finally { if (temporary) fs.rmSync(temporary, { recursive: true, force: true }); }',
     '    finally { if (temporary) try { fs.rmSync(temporary, { recursive: true, force: true }); } catch { /* Temporary export copy only. */ } }'),
]
apply('feature_bookmark_export_split', hunks)
