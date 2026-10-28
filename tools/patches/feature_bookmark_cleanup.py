from patchlib import apply
apply('feature_bookmark_cleanup', [
    ('test/bookmark-folders/run.ts', '    await wait(() => contents.every(c => c.isDestroyed()));', '    await wait(() => contents.every(c => !c || c.isDestroyed()));'),
    ('src/main/bookmarks.ts', ' * Normal-profile bookmarks (Phase 2c): `<userData>/bookmarks.json`, schema 1.', ' * Normal-profile bookmarks: `<userData>/bookmarks.json`, schemas 1 (flat) and 2 (folders).'),
])
