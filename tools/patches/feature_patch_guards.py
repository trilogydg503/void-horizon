"""Keep foundational feature patches no-op after their follow-up patches extend them."""
from patchlib import apply

apply('feature_patch_guards', [
    ('tools/patches/feature_bookmark_controls.py', 'from patchlib import apply\n',
     "from patchlib import apply, already_applied\n\nalready_applied('feature_bookmark_controls', [('src/main/browser-shell.ts', 'this.bookmarkExporter ='), ('src/ui/browser.ts', 'function folderOptions('), ('src/shared/browser.ts', 'bookmark-folder-create')])\n"),
    ('tools/patches/feature_download_controls.py', 'from patchlib import apply\n',
     "from patchlib import apply, already_applied\n\nalready_applied('feature_download_controls', [('src/main/downloads.ts', '  setHistory(store:'), ('src/main/main.ts', 'profile.downloads.setHistory('), ('src/ui/browser.ts', 'download-history-note')])\n"),
])
