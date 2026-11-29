"""Regressions for the address bar "Paste and go" (owner request 2026-11-29).

Unit: clipboard text cleaning, the menu entry's scope and stale handling, and
clipboard-read ownership. Native: test:text-editing (simulated clipboard) and
test:clipboard (real Windows clipboard, under its backup/restore guard).

Run after paste_and_go.py: python "tools\\patches\\paste_and_go_tests.py"
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from patchlib import apply  # noqa: E402

POLICY_TEST = 'test/unit/text-edit-policy.test.ts'
EDITING_TEST = 'test/unit/text-editing.test.ts'
HOOKS_TEST = 'test/unit/hook-ownership.test.ts'
NATIVE = 'test/text-editing/checks.ts'
CLIPBOARD = 'test/clipboard/checks.ts'

POLICY_CASE = """test('Paste and go text joins wrapped links, collapses spaces and keeps other control characters for the parser', () => {
  assert.equal(addressPasteText('  https://site.example/a\\r\\n   b/c \\n'), 'https://site.example/ab/c');
  assert.equal(addressPasteText('two\\twords   here'), 'two words here');
  assert.equal(addressPasteText('line\\u2028break'), 'linebreak');
  assert.equal(addressPasteText(' \\r\\n\\t '), '');
  assert.equal(addressPasteText('nul\\u0000inside'), 'nul\\u0000inside');
});
"""

EDITING_CASE = """test('Paste and go: only the focused address field, cleaned clipboard text, stale menus dropped (owner request 2026-11-29)', async () => {
  const owner = Object.assign(new EventEmitter(), { isDestroyed: () => false });
  const top = { url: 'void://browser/index.html', detached: false, top: undefined as unknown };
  top.top = top;
  const page = { url: 'https://site.example/', detached: false, top: undefined as unknown };
  page.top = page;
  const make = (frame: typeof top): EventEmitter => Object.assign(new EventEmitter(), { mainFrame: frame, focusedFrame: frame, isDestroyed: () => false, isFocused: () => true });
  const ui = make(top); const site = make(page);
  let items: MenuItemConstructorOptions[] = []; let shown = 0; let reads = 0; let asked = 0;
  let clip = ' https://site.example/a\\r\\n   b \\n'; let focused: boolean | Error = true; const went: string[] = [];
  const backend: TextEditingBackend = { execute: () => undefined, copyImage: () => undefined, copyText: () => undefined,
    readText: () => { reads++; return Promise.resolve(clip); },
    present: (next, options: PopupOptions) => { items = next; shown++; return () => options.callback?.(); } };
  const editor = new TextEditing(owner as unknown as BaseWindow, () => true, false, backend, undefined,
    { contents: ui as unknown as WebContents, focused: () => { asked++; return focused instanceof Error ? Promise.reject(focused) : Promise.resolve(focused); },
      go: (text) => { went.push(text); } });
  editor.attach(ui as unknown as WebContents); editor.attach(site as unknown as WebContents);
  const flags = { canUndo: false, canRedo: false, canCut: true, canCopy: true, canPaste: true, canSelectAll: true };
  const at = (frame: typeof top, editFlags = flags): ContextMenuParams => ({ frame, isEditable: true, menuSourceType: 'mouse', editFlags }) as unknown as ContextMenuParams;
  const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
  const entry = (): MenuItemConstructorOptions | undefined => items.find((item) => item.label === 'Paste and go');

  ui.emit('context-menu', {}, at(top)); assert.equal(shown, 0, 'the menu waits for the focus answer'); await settle();
  assert.deepEqual(items.map((item) => item.label ?? item.type), ['Undo', 'Redo', 'separator', 'Cut', 'Copy', 'Paste', 'Paste and go', 'Paste as plain text', 'separator', 'Select all']);
  (entry()!.click as () => void)(); await settle();
  assert.deepEqual(went, ['https://site.example/ab'], 'a wrapped link joins up; ends are trimmed');

  clip = ' \\r\\n\\t '; ui.emit('context-menu', {}, at(top)); await settle(); (entry()!.click as () => void)(); await settle();
  assert.equal(went.length, 1, 'blank clipboard text goes nowhere');

  ui.emit('context-menu', {}, at(top, { ...flags, canPaste: false })); await settle();
  assert.equal(entry()?.enabled, false, 'nothing to paste: shown but disabled');
  const disabledReads = reads; (entry()!.click as () => void)(); await settle(); assert.equal(reads, disabledReads);

  focused = false; ui.emit('context-menu', {}, at(top)); await settle();
  assert.equal(items.some((item) => item.label === 'Paste'), true); assert.equal(entry(), undefined, 'another browser field');
  focused = new Error('UI gone'); ui.emit('context-menu', {}, at(top)); await settle();
  assert.equal(entry(), undefined, 'a failed focus answer shows the plain menu');

  focused = true; const asks = asked;
  site.emit('context-menu', {}, at(page)); await settle();
  assert.equal(asked, asks, 'website menus never ask the browser UI'); assert.equal(entry(), undefined);
  ui.emit('context-menu', {}, { ...at(top), isEditable: false }); await settle();
  assert.equal(asked, asks, 'a non-editable selection never asks'); assert.equal(entry(), undefined);

  const before = shown;
  ui.emit('context-menu', {}, at(top)); ui.emit('did-start-navigation'); await settle();
  assert.equal(shown, before, 'a navigation while the answer is pending drops the menu');

  clip = 'https://site.example/c'; ui.emit('context-menu', {}, at(top)); await settle();
  const stale = entry()!.click as () => void; const staleReads = reads;
  ui.emit('did-start-navigation'); stale(); await settle();
  assert.equal(reads, staleReads, 'a stale entry never reads the clipboard'); assert.equal(went.length, 1);
  owner.emit('closed');
});
"""

NATIVE_STAGE = """
    // Owner request 2026-11-29: address bar Paste and go. The link wraps across lines, as copied from an email.
    const pasteTab = browser.tabs.active!;
    const pasted = `${origin()}/page?pasted=1`;
    clipboard = ` ${origin()}/page?\\r\\n   pasted=1 \\n`;
    await focus(ui, ui.mainFrame, "document.getElementById('address').value='typed draft';document.getElementById('address').focus()");
    await js(ui, "document.getElementById('address').dispatchEvent(new Event('input',{bubbles:true}))");
    const addressMenu = await menu(ui);
    const addressLabels = addressMenu.items.map((item) => item.label ?? item.type);
    assert.equal(addressLabels[addressLabels.indexOf('Paste') + 1], 'Paste and go');
    assert.ok(addressMenu.items.every((item) => !item.label?.includes('localhost')), 'clipboard text never becomes a label');
    await click('Paste and go');
    await wait(() => pasteTab.contents.getURL() === pasted && !pasteTab.contents.isLoading());
    await wait(async () => await js<string>(ui, "document.getElementById('address').value") === pasted);
    assert.equal(browser.tabs.active, pasteTab);
    pass('address bar Paste and go joins a wrapped link, opens it in the current tab and shows its address instead of the typed draft');

    await focus(pasteTab.contents, pasteTab.contents.mainFrame, "document.getElementById('field').focus()");
    assert.equal((await menu(pasteTab.contents)).items.some((item) => item.label === 'Paste and go'), false, 'website field');
    await browser.command({ action: 'page-tools-panel', open: true });
    await focus(ui, ui.mainFrame, "document.getElementById('page-find').focus()");
    const findMenu = await menu(ui);
    assert.equal(findMenu.items.some((item) => item.label === 'Paste'), true);
    assert.equal(findMenu.items.some((item) => item.label === 'Paste and go'), false, 'find field');
    await browser.command({ action: 'page-tools-panel', open: false });
    clipboard = 'hidden.onion/path';
    await focus(ui, ui.mainFrame, "document.getElementById('address').focus();document.getElementById('address').select()");
    await menu(ui); await click('Paste and go');
    await wait(() => browser.state().message.includes('.onion and .i2p'));
    clipboard = `${origin()}/page?${'x'.repeat(5000)}`;
    await focus(ui, ui.mainFrame, "document.getElementById('address').focus();document.getElementById('address').select()");
    await menu(ui); await click('Paste and go');
    await wait(() => browser.state().message.includes('too long'));
    assert.equal(pasteTab.contents.getURL(), pasted);
    pass('Paste and go is offered only on the address bar (not website or find fields); .onion and over-long text are refused with a message and the tab stays put');
"""

CLIPBOARD_STAGE = """    // Owner request 2026-11-29: address bar Paste and go reads the real clipboard as plain text.
    const goTab = browser.tabs.createTab(profile);
    await wait(() => browser.tabs.active === goTab, 'Paste and go tab');
    const goAddress = `${origin()}/page?go=%CE%A9`;
    await externalWrite(goAddress);
    await focus(ui, ui.mainFrame, "document.getElementById('address').value='';document.getElementById('address').focus()");
    await menu(ui, 'Paste and go');
    await wait(() => goTab.contents.getURL() === goAddress && !goTab.contents.isLoading(), 'Paste and go navigation');
    assert.equal(await externalRead(), goAddress, 'Paste and go leaves the clipboard as it was');
    await browser.tabs.closeTab(goTab.id);
    pass('address bar Paste and go opens a link copied by a separate Windows process; the clipboard keeps it');

"""

HUNKS = [
    (POLICY_TEST,
     "import { editItems, imageItems, isOpenableLink, LINK_URL_LIMIT, linkItems } from '../../src/main/text-edit-policy';",
     "import { addressPasteText, editItems, imageItems, isOpenableLink, LINK_URL_LIMIT, linkItems } from '../../src/main/text-edit-policy';"),
    (POLICY_TEST,
     "  assert.ok(linkItems({ linkURL: 'https://other.example/' }, page, normal).every((item) => !item.label.includes('example')), 'addresses never become labels');\n});\n",
     "  assert.ok(linkItems({ linkURL: 'https://other.example/' }, page, normal).every((item) => !item.label.includes('example')), 'addresses never become labels');\n});\n"
     + POLICY_CASE),

    (EDITING_TEST,
     "    copyText: (text) => { calls.push(`copyText ${text}`); },\n",
     "    copyText: (text) => { calls.push(`copyText ${text}`); },\n"
     "    readText: () => { calls.push('readText'); return Promise.resolve(''); },\n"),
    (EDITING_TEST,
     "  assert.deepEqual((f.menu()[3]!.submenu as MenuItemConstructorOptions[]).map((item) => item.label), ['Copy link address']);\n"
     "  f.owner.emit('closed');\n});\n",
     "  assert.deepEqual((f.menu()[3]!.submenu as MenuItemConstructorOptions[]).map((item) => item.label), ['Copy link address']);\n"
     "  f.owner.emit('closed');\n});\n"
     + EDITING_CASE),

    (HOOKS_TEST,
     "  assert.deepEqual(filesMatching(/\\bclipboard\\s*\\.\\s*write/), ['src/main/browser-shell.ts', 'src/main/text-editing.ts']);\n});\n",
     "  assert.deepEqual(filesMatching(/\\bclipboard\\s*\\.\\s*write/), ['src/main/browser-shell.ts', 'src/main/text-editing.ts']);\n});\n\n"
     "test('only the address bar Paste and go reads the clipboard, in main-process code', () => {\n"
     "  assert.deepEqual(filesMatching(/\\bclipboard\\s*\\.\\s*read/), ['src/main/text-editing.ts']);\n"
     "});\n"),

    (NATIVE,
     "    copyText: (text) => { linkCopies.push(text); },\n",
     "    copyText: (text) => { linkCopies.push(text); },\n"
     "    readText: () => Promise.resolve(clipboard),\n"),
    (NATIVE,
     "    pass('new-tab Select all excludes browser control labels while welcome text and address editing remain copyable');\n",
     "    pass('new-tab Select all excludes browser control labels while welcome text and address editing remain copyable');\n"
     + NATIVE_STAGE),

    (CLIPBOARD,
     "    privateProfile = createPrivateProfile(shield);\n",
     CLIPBOARD_STAGE + "    privateProfile = createPrivateProfile(shield);\n"),

    # The packaged companion runs textEditingChecks too: two new stages, 75 -> 77.
    ('test/packaged/run.ts',
     "  assert.equal(native.passed, 75);\n",
     "  assert.equal(native.passed, 77);\n"),
]

if __name__ == '__main__':
    apply('paste_and_go_tests', HUNKS)
