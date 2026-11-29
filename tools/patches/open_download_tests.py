"""Tests for Downloads → Open (owner request 2026-11-29). See open_download.py.

- hook-ownership: Windows' openPath is called from browser-shell.ts (viewer Open in
  app) and downloads.ts (Downloads → Open) only, and downloads.ts consults the
  program check before its single openPath call.
- test:downloads: Open needs the panel and the owning window; a program asks first
  (Cancel is the default and opens nothing; Open hands exactly that file to
  Windows); an ordinary file opens without a question; a Windows refusal shows on
  the row; a moved file is explained and Open is withdrawn. openPath and the
  confirmation are stubbed: no Windows app or program runs.

Run: python "tools\\patches\\open_download_tests.py"
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from patchlib import apply  # noqa: E402

HOOKS = 'test/unit/hook-ownership.test.ts'
SUITE = 'test/downloads/run.ts'

HUNKS = [
    (HOOKS,
     "test('Windows opens only a saved viewer copy or a mailto: link, after an explicit command', () => {\n"
     "  assert.deepEqual(filesMatching(/\\bshell\\s*\\.\\s*openPath\\s*\\(/), ['src/main/browser-shell.ts']);\n",
     "test('Windows opens only a saved viewer copy, a completed download or a mailto: link, after an explicit command', () => {\n"
     "  assert.deepEqual(filesMatching(/\\bshell\\s*\\.\\s*openPath\\s*\\(/), ['src/main/browser-shell.ts', 'src/main/downloads.ts']);\n"
     "  const downloadSource = fs.readFileSync(path.join(SRC, 'main/downloads.ts'), 'utf8');\n"
     "  assert.deepEqual(downloadSource.match(/shell\\.openPath\\([^)]*\\)/g), ['shell.openPath(file)']);\n"
     "  const programCheck = downloadSource.indexOf('if (opensAsProgram(file))');\n"
     "  assert.ok(programCheck > 0 && programCheck < downloadSource.indexOf('shell.openPath(file)'));\n"),

    (SUITE,
     "import { app, shell as electronShell, type WebContents } from 'electron';",
     "import { app, dialog, shell as electronShell, type WebContents } from 'electron';"),
    (SUITE,
     "  electronShell.showItemInFolder = () => { revealCalls++; };\n  try {\n",
     "  electronShell.showItemInFolder = () => { revealCalls++; };\n"
     "  // Open is stubbed: no Windows app or program runs. The confirmation's answer is scripted.\n"
     "  const opened: string[] = []; let openFailure = '';\n"
     "  const originalOpen = electronShell.openPath.bind(electronShell);\n"
     "  electronShell.openPath = (file: string) => { opened.push(file); return Promise.resolve(openFailure); };\n"
     "  const prompts: Electron.MessageBoxOptions[] = []; let promptAnswer = 0;\n"
     "  const originalMessageBox = dialog.showMessageBox.bind(dialog);\n"
     "  dialog.showMessageBox = (...args: unknown[]) => {\n"
     "    assert.equal(args[0], browser.window); prompts.push(args[1] as Electron.MessageBoxOptions);\n"
     "    return Promise.resolve({ response: promptAnswer, checkboxChecked: false });\n"
     "  };\n"
     "  try {\n"),
    (SUITE,
     "    assert.equal(revealCalls, 0);\n",
     "    assert.equal(revealCalls, 0); assert.equal(opened.length + prompts.length, 0);\n"),
    (SUITE,
     "    pass('cancel, retry and reveal reject another window’s download IDs');\n",
     "    pass('cancel, retry and reveal reject another window’s download IDs');\n\n"
     "    stage = 'open program';\n"
     "    await assert.rejects(other.command({ action: 'download-open', id: completed.id }), /Open Downloads first/);\n"
     "    await other.command({ action: 'downloads-panel', open: true });\n"
     "    await assert.rejects(other.command({ action: 'download-open', id: completed.id }), /does not belong/);\n"
     "    assert.equal(opened.length + prompts.length, 0);\n"
     "    pass('Open needs the Downloads panel and rejects another window’s download IDs');\n"
     "    const openButton = `document.querySelector('[data-id=\"${completed.id}\"] [data-action=download-open]')`;\n"
     "    assert.equal(await evaluate(ui, `${openButton}.hidden`), false);\n"
     "    await evaluate(ui, `${openButton}.click()`);\n"
     "    await wait(() => prompts.length === 1);\n"
     "    await delay(200);\n"
     "    assert.equal(opened.length, 0);\n"
     "    assert.deepEqual(prompts[0]!.buttons, ['Cancel', 'Open']); assert.equal(prompts[0]!.defaultId, 0); assert.equal(prompts[0]!.cancelId, 0);\n"
     "    assert.ok(prompts[0]!.message.includes(completed.name));\n"
     "    assert.match(prompts[0]!.detail ?? '', /run a program/); assert.doesNotMatch(prompts[0]!.detail ?? '', /fake-secret/);\n"
     "    pass('Open on a downloaded program asks first; Cancel, the default, opens nothing');\n"
     "    promptAnswer = 1;\n"
     "    await evaluate(ui, `${openButton}.click()`);\n"
     "    await wait(() => opened.length === 1);\n"
     "    assert.equal(opened[0], completed.path); assert.equal(prompts.length, 2);\n"
     "    promptAnswer = 0;\n"
     "    pass('confirming Open hands exactly that saved file to Windows');\n"),
    (SUITE,
     "    pass('BUG-047: page-generated downloads are marked unretryable and Retry explains where to get them again');\n",
     "    pass('BUG-047: page-generated downloads are marked unretryable and Retry explains where to get them again');\n\n"
     "    stage = 'open ordinary file';\n"
     "    await command({ action: 'downloads-panel', open: true });\n"
     "    const blobOpen = `document.querySelector('[data-id=\"${blobDownload.id}\"] [data-action=download-open]')`;\n"
     "    const blobRow = (): DownloadState => downloads().find((record) => record.id === blobDownload.id)!;\n"
     "    await wait(async () => evaluate(ui, `!!${blobOpen} && !${blobOpen}.hidden`));\n"
     "    const promptsBefore = prompts.length;\n"
     "    await evaluate(ui, `${blobOpen}.click()`);\n"
     "    await wait(() => opened.length === 2);\n"
     "    assert.equal(opened[1], blobDownload.path); assert.equal(prompts.length, promptsBefore);\n"
     "    pass('Open on an ordinary file asks Windows directly, without a program warning');\n"
     "    openFailure = 'Fixture open refusal';\n"
     "    await evaluate(ui, `${blobOpen}.click()`);\n"
     "    await wait(() => blobRow().detail === 'Windows could not open it: Fixture open refusal');\n"
     "    openFailure = '';\n"
     "    fs.renameSync(blobDownload.path, blobDownload.path + '.moved');\n"
     "    await evaluate(ui, `${blobOpen}.click()`);\n"
     "    await wait(() => blobRow().path === '');\n"
     "    assert.match(blobRow().detail, /moved, renamed or deleted/); assert.equal(opened.length, 3);\n"
     "    await wait(async () => evaluate(ui, `${blobOpen}.hidden && document.querySelector('[data-id=\"${blobDownload.id}\"] [data-action=download-reveal]').hidden`));\n"
     "    pass('a Windows refusal is shown on the row; a moved file is explained and Open is withdrawn');\n"),
    (SUITE,
     "    electronShell.showItemInFolder = originalReveal;\n",
     "    electronShell.showItemInFolder = originalReveal; electronShell.openPath = originalOpen; dialog.showMessageBox = originalMessageBox;\n"),
]

if __name__ == '__main__':
    apply('open_download_tests', HUNKS)
