from patchlib import apply
apply('feature_download_test_lint', [
    ('test/download-resume/run.ts', "    await assert.rejects(async () => privateProfile.downloads.setHistory(DownloadHistoryStore.open(directory)));", "    assert.throws(() => privateProfile.downloads.setHistory(DownloadHistoryStore.open(directory)));"),
    ('test/download-resume/run.ts', '    await wait(() => privateShell.state().downloads.at(-1)?.received! > 0);', '    await wait(() => (privateShell.state().downloads.at(-1)?.received ?? 0) > 0);'),
])
