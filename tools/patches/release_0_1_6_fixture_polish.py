from patchlib import apply

apply('release_0_1_6_fixture_polish', [
    ('test/packaged/daily-features.ts', "    dialog.showSaveDialog = async owner => { assert.equal(owner, shell.window); return { canceled: false, filePath: output }; };", "    dialog.showSaveDialog = owner => { assert.equal(owner, shell.window); return Promise.resolve({ canceled: false, filePath: output }); };"),
    ('test/packaged/daily-features.ts', "    dialog.showSaveDialog = async () => ({ canceled: true, filePath: '' });", "    dialog.showSaveDialog = () => Promise.resolve({ canceled: true, filePath: '' });"),
    ('test/packaged/daily-features.ts', '    const requestCount = requests;\n    const restoredProfile', '    const requestCount = requests;\n    await close(shell);\n    const restoredProfile'),
])
