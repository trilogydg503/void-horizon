"""Regressions for Print selection (owner request 2026-12-05).

- Unit: the backend seams gain printText; the page menu puts Print selection last and
  hands the exact selection to the seam; stale menus print nothing; editable fields,
  the browser UI and over-long selections behave as designed.
- Native (test:text-editing, also run inside the packaged gate): the real Chromium
  menu on selected website text, and the real print page (a stub replaces only the
  Windows dialog) staying inert, isolated, single and removed afterwards.
- Packaged gate: textEditingChecks gains two stages, native.passed 77 -> 79.

Run: python "tools\\patches\\print_selection_tests.py"
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from patchlib import apply  # noqa: E402

UNIT = 'test/unit/text-editing.test.ts'
NATIVE = 'test/text-editing/checks.ts'
PACKAGED = 'test/packaged/run.ts'

HUNKS = [
    # Unit: menu fixtures carry selectionText, as Electron's params always do.
    (UNIT,
     "const context = { frame: top, isEditable: true, menuSourceType: 'keyboard', editFlags:",
     "const context = { frame: top, isEditable: true, selectionText: '', menuSourceType: 'keyboard', editFlags:"),
    (UNIT,
     "({ frame, isEditable: true, menuSourceType: 'mouse', editFlags })",
     "({ frame, isEditable: true, selectionText: '', menuSourceType: 'mouse', editFlags })"),
    # Unit: seams.
    (UNIT,
     "    readText: () => { calls.push('readText'); return Promise.resolve(''); },\n",
     "    readText: () => { calls.push('readText'); return Promise.resolve(''); },\n"
     "    printText: (printOwner, text) => { calls.push(`print ${printOwner === owner} ${text}`); },\n"),
    (UNIT,
     "  const backend: TextEditingBackend = { execute: () => undefined, copyImage: () => undefined, copyText: () => undefined,\n"
     "    readText: () => { reads++; return Promise.resolve(clip); },\n",
     "  const backend: TextEditingBackend = { execute: () => undefined, copyImage: () => undefined, copyText: () => undefined,\n"
     "    printText: () => undefined, readText: () => { reads++; return Promise.resolve(clip); },\n"),
    # Unit: menu behavior (appended after the last test).
    (UNIT,
     "  assert.equal(reads, staleReads, 'a stale entry never reads the clipboard'); assert.equal(went.length, 1);\n"
     "  owner.emit('closed');\n"
     "});\n",
     "  assert.equal(reads, staleReads, 'a stale entry never reads the clipboard'); assert.equal(went.length, 1);\n"
     "  owner.emit('closed');\n"
     "});\n"
     "test('Print selection: last in the menu, exact text to the print seam, never a label or stale (owner request 2026-12-05)', () => {\n"
     "  const f = setup();\n"
     "  const selected = 'Line one\\nΩ <b>two</b>';\n"
     "  const at = (extra: Partial<ContextMenuParams>): ContextMenuParams => ({ ...f.context, isEditable: false, selectionText: selected, ...extra });\n"
     "  f.contents.emit('context-menu', {}, at({}));\n"
     "  assert.deepEqual(f.menu().map((item) => item.label ?? item.type), ['Copy', 'separator', 'Select all', 'separator', 'Print selection']);\n"
     "  assert.ok(f.menu().every((item) => !item.label?.includes('Line one')), 'the selection never becomes a label');\n"
     "  const print = f.menu().at(-1)!.click as () => void;\n"
     "  print(); assert.deepEqual(f.calls, [`print true ${selected}`]);\n"
     "  f.contents.emit('did-start-navigation'); print(); assert.equal(f.calls.length, 1, 'a stale menu prints nothing');\n"
     "  f.contents.emit('context-menu', {}, at({ isEditable: true }));\n"
     "  assert.equal(f.menu().some((item) => item.label?.startsWith('Print')), false, 'editable fields');\n"
     "  f.contents.emit('context-menu', {}, at({ selectionText: ' \\n\\t' }));\n"
     "  assert.equal(f.menu().some((item) => item.label?.startsWith('Print')), false, 'blank selection');\n"
     "  f.contents.emit('context-menu', {}, at({ selectionText: 'x'.repeat(256 * 1024 + 1) }));\n"
     "  const long = f.menu().at(-1)!;\n"
     "  assert.equal(long.label, 'Print selection (too long)'); assert.equal(long.enabled, false);\n"
     "  (long.click as () => void)(); assert.equal(f.calls.length, 1);\n"
     "  f.owner.emit('closed');\n"
     "});\n"),

    # Native: seam and import.
    (NATIVE,
     "import type { EditAction } from '../../src/main/text-edit-policy';\n",
     "import type { EditAction } from '../../src/main/text-edit-policy';\n"
     "import { printSelection } from '../../src/main/selection-print';\n"),
    (NATIVE,
     "  const linkCopies: string[] = []; const linkedRequests: string[] = [];\n",
     "  const linkCopies: string[] = []; const linkedRequests: string[] = [];\n"
     "  const printed: { owner: unknown; text: string }[] = [];\n"),
    (NATIVE,
     "    readText: () => Promise.resolve(clipboard),\n",
     "    readText: () => Promise.resolve(clipboard),\n"
     "    printText: (owner, text) => { printed.push({ owner, text }); },\n"),
    # Native: two stages after the selected-page-text copy stage.
    (NATIVE,
     "    pass('real Chromium edit flags restrict read-only fields; ordinary selected page text copies without editable actions');\n",
     "    pass('real Chromium edit flags restrict read-only fields; ordinary selected page text copies without editable actions');\n"
     "\n"
     "    // Owner request 2026-12-05: highlighted website text, right-click, Print selection.\n"
     "    await focus(page.contents, frame, \"document.activeElement.blur();{const range=document.createRange();range.selectNodeContents(document.getElementById('text'));getSelection().removeAllRanges();getSelection().addRange(range)}\");\n"
     "    const printMenu = await menu(page.contents);\n"
     "    assert.deepEqual(printMenu.items.slice(-2).map((item) => item.label ?? item.type), ['separator', 'Print selection']);\n"
     "    assert.ok(printMenu.items.every((item) => !item.label?.includes('Selected page')), 'selected text never becomes a label');\n"
     "    await click('Print selection');\n"
     "    assert.deepEqual(printed, [{ owner: browser.window, text: 'Selected page Ω text' }]);\n"
     "    await focus(page.contents, frame, \"document.getElementById('field').focus();document.getElementById('field').select()\");\n"
     "    assert.equal((await menu(page.contents)).items.some((item) => item.label?.startsWith('Print')), false, 'editable field');\n"
     "    pass('Print selection is offered last for selected website text (not in fields) and hands exactly that text and this window to the print seam');\n"
     "\n"
     "    // The real print page; a stub stands in for the Windows dialog only. Hostile markup must stay text.\n"
     "    imageRequests.length = 0;\n"
     "    const hostile = `<img src=\"${origin('cdn')}/img/beacon.png\"><script>document.title='ran'</script><link rel=\"stylesheet\" href=\"${origin('cdn')}/img/style.css\">\\nSecond line Ω`;\n"
     "    const views = browser.window.contentView.children.length;\n"
     "    let seen: { attached: boolean; own: boolean; persistent: boolean; title: string; data: boolean; pdf: string; second: string } | undefined;\n"
     "    let printView: WebContents | undefined;\n"
     "    const outcome = await printSelection(browser.window, hostile, async (contents) => {\n"
     "      printView = contents;\n"
     "      const second = await printSelection(browser.window, 'second', () => Promise.resolve('sent'));\n"
     "      const pdf = await contents.printToPDF({});\n"
     "      seen = { attached: browser.window.contentView.children.length === views + 1, own: contents.session !== profile.session,\n"
     "        persistent: contents.session.isPersistent(), title: contents.getTitle(),\n"
     "        data: contents.getURL().startsWith('data:text/html'), pdf: pdf.subarray(0, 5).toString('latin1'), second };\n"
     "      return 'cancelled';\n"
     "    });\n"
     "    console.log('CHECK [print selection page]', outcome, seen);\n"
     "    assert.equal(outcome, 'cancelled');\n"
     "    assert.deepEqual(seen, { attached: true, own: true, persistent: false, title: 'Selection', data: true, pdf: '%PDF-', second: 'failed' });\n"
     "    await wait(() => printView!.isDestroyed());\n"
     "    assert.equal(browser.window.contentView.children.length, views);\n"
     "    await delay(300); assert.equal(imageRequests.length, 0, 'nothing in the selection loads');\n"
     "    pass('the print page renders hostile markup as inert text in its own non-persistent session: no script runs, nothing loads, one print per window, removed afterwards');\n"),
    # Native: the browser UI never offers it.
    (NATIVE,
     "    await menu(ui); await click('Copy'); assert.equal(clipboard, selected);\n",
     "    assert.equal((await menu(ui)).items.some((item) => item.label?.startsWith('Print')), false, 'browser UI text');\n"
     "    await click('Copy'); assert.equal(clipboard, selected);\n"),

    # Packaged gate: two more textEditingChecks stages.
    (PACKAGED,
     "  assert.equal(native.passed, 77);\n",
     "  assert.equal(native.passed, 79);\n"),
]

if __name__ == '__main__':
    apply('print_selection_tests', HUNKS)
