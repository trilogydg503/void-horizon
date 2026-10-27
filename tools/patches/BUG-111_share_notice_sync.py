"""Wait for the private Share renderer state after a direct main-process command."""
from patchlib import apply

apply('BUG-111 private Share notice synchronization', [
    ('test/share/run.ts',
     '    assert.equal(await evaluate(privateBrowser.ui.webContents, "document.getElementById(\'share-private\').hidden"), false);',
     '    // Direct main commands publish asynchronously; require the actual visible renderer state.\n'
     '    await wait(() => evaluate<boolean>(privateBrowser.ui.webContents, "document.getElementById(\'share-private\').hidden === false"));'),
])
