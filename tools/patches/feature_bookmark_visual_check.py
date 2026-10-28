from patchlib import apply
apply('feature_bookmark_visual_check', [
    ('test/bookmark-folders/run.ts', "    await captureArtifact(shell.ui.webContents, path.join(ROOT, 'test-results/bookmark-folders.png'));",
     "    await wait(async () => await js<boolean>(shell.ui.webContents, `document.querySelector('#bookmark-list select').value === '${folder.id}' && [...document.getElementById('bookmark-folder-filter').options].some(o => o.textContent === 'Renamed & safe')`));\n    await delay(100);\n    await captureArtifact(shell.ui.webContents, path.join(ROOT, 'test-results/bookmark-folders.png'));"),
    ('src/ui/browser.css', '@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}',
     '#bookmarks-panel label[for="bookmark-folder-filter"],#bookmarks-panel label[for="bookmark-folder-name"]{display:block;margin:10px 0 5px}#bookmark-folder-name{width:100%;margin-bottom:8px}#bookmark-list select{max-width:100%}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}'),
])
