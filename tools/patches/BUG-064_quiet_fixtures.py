"""Keep this file-transfer fixture off the owner's desktop; preserve real contents and IPC."""
from patchlib import apply

apply('BUG-064 quiet transfer fixtures', [
    ('test/save-as/run.ts', '  const browser = new BrowserShell(ROOT, profile, status, preferences);', '  const browser = new BrowserShell(ROOT, profile, status, preferences); browser.window.hide();'),
    ('test/save-as/run.ts', '  const other = new BrowserShell(ROOT, profile, status);', '  const other = new BrowserShell(ROOT, profile, status); other.window.hide();'),
    ('test/save-as/run.ts', '    const closing = new BrowserShell(ROOT, profile, status);', '    const closing = new BrowserShell(ROOT, profile, status); closing.window.hide();'),
    ('test/save-as/run.ts', '    const privateBrowser = new BrowserShell(ROOT, privateProfile, status);', '    const privateBrowser = new BrowserShell(ROOT, privateProfile, status); privateBrowser.window.hide();'),
    ('test/save-as/run.ts', '    const savePrivate = new BrowserShell(ROOT, savePrivateProfile, status);', '    const savePrivate = new BrowserShell(ROOT, savePrivateProfile, status); savePrivate.window.hide();'),
    ('test/save-as/run.ts', "      await captureArtifact(ui, path.join(ROOT, 'test-results/bug064-save-failed.png'));\n      await wait(async () => evaluate(ui, `document.querySelector('[data-id=\"${locked.id}\"] [data-action=download-save-again]')?.hidden === false`));", "      await wait(async () => evaluate(ui, `document.querySelector('[data-id=\"${locked.id}\"] [data-action=download-save-again]')?.hidden === false`));\n      await evaluate(ui, `document.querySelector('[data-id=\"${locked.id}\"]').scrollIntoView({block:'nearest'})`);\n      await captureArtifact(ui, path.join(ROOT, 'test-results/bug064-save-failed.png'));"),
    ('test/save-as/run.ts', '  const ui = browser.ui.webContents;', "  const ui = browser.ui.webContents;\n  browser.window.on('close', () => { console.log(`FIXTURE WINDOW CLOSE during ${stage}`); });\n  browser.window.on('closed', () => { console.log(`FIXTURE WINDOW CLOSED during ${stage}`); });"),
])
