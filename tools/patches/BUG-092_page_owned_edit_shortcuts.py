"""BUG-092: leave editing shortcuts to the page and Chromium; keep the owned context menu.

The BUG-089 controller canceled Ctrl+Z/Y/A/C/X/V, Ctrl+Shift+V/Z and the
Insert/Delete alternatives in `before-input-event`, so websites never saw the
keydown. Chromium already maps these Windows shortcuts to the same native
editing commands after the page has had its chance, as Chrome does.
"""
from patchlib import apply

# --- production -------------------------------------------------------------
EDIT_IMPORT_OLD = "import { Menu, type BaseWindow, type ContextMenuParams, type Input, type MenuItemConstructorOptions,"
EDIT_IMPORT_NEW = "import { Menu, type BaseWindow, type ContextMenuParams, type MenuItemConstructorOptions,"

INPUT_HANDLER_OLD = """    if (this.disposed || this.attachments.has(contents)) return;
    const input = (event: Electron.Event, value: Input): void => {
      const action = editShortcut(value);
      if (!action || !this.available(contents)) return;
      // Prevent Chromium's duplicate/default clipboard path, including in tests.
      const frame = contents.focusedFrame;
      event.preventDefault(); this.dismiss();
      if (this.available(contents) && contents.focusedFrame === frame) this.backend.execute(contents, action);
    };
"""
INPUT_HANDLER_NEW = """    if (this.disposed || this.attachments.has(contents)) return;
    // No keyboard hook: the page sees editing shortcuts first and may cancel them,
    // then Chromium runs the same native command, as in Chrome (BUG-092).
"""

POLICY_OLD = """export interface EditItem { action: EditAction; label: string; enabled: boolean; separator?: boolean }
const CONTROL_ACTIONS = new Map<string, EditAction>([
  ['c', 'copy'], ['x', 'cut'], ['v', 'paste'], ['a', 'selectAll'], ['z', 'undo'], ['y', 'redo'], ['insert', 'copy'],
]);

/** Exact Windows edit shortcuts; leave navigation, AltGr and ordinary typing native. */
export function editShortcut(input: Input): EditAction | undefined {
  if (input.type !== 'keyDown' || input.alt || input.meta) return undefined;
  const key = input.key.toLowerCase();
  if (input.control) {
    if (input.shift) return key === 'v' ? 'pasteAndMatchStyle' : key === 'z' ? 'redo' : undefined;
    return CONTROL_ACTIONS.get(key);
  }
  if (input.shift) return key === 'insert' ? 'paste' : key === 'delete' ? 'cut' : undefined;
  return undefined;
}
"""
POLICY_NEW = """export interface EditItem { action: EditAction; label: string; enabled: boolean; separator?: boolean }
// No shortcut table: Chromium maps the Windows editing keys after page keydown (BUG-092).
"""

# --- unit regressions -------------------------------------------------------
POLICY_TEST_OLD = """const input = (key: string, control = true, shift = false): Input => ({ type: 'keyDown', key, code: '', isAutoRepeat: false, isComposing: false, shift, control, alt: false, meta: false, location: 0, modifiers: [] });
test('Windows editing shortcuts are exact and never consume AltGr, navigation or typing', () => {
  for (const [key, action] of [['c','copy'],['x','cut'],['v','paste'],['a','selectAll'],['z','undo'],['y','redo'],['Insert','copy']]) assert.equal(editShortcut(input(key!)), action);
  assert.equal(editShortcut(input('v', true, true)), 'pasteAndMatchStyle');
  assert.equal(editShortcut(input('z', true, true)), 'redo');
  assert.equal(editShortcut(input('Insert', false, true)), 'paste');
  assert.equal(editShortcut(input('Delete', false, true)), 'cut');
  for (const key of ['t','w','l','p','Tab','F10','constructor','__proto__','']) assert.equal(editShortcut(input(key)), undefined);
  assert.equal(editShortcut({ ...input('v'), alt: true }), undefined);
  assert.equal(editShortcut({ ...input('c'), type: 'keyUp' }), undefined);
  assert.equal(editShortcut(input('c', false)), undefined);
  assert.equal(editShortcut(input('c', true, true)), undefined);
});
"""

CONTROLLER_TEST_OLD = """  (paste.click as () => void)(); assert.deepEqual(f.calls, []);
  f.owner.emit('closed'); f.editor.dispose();
});
"""
CONTROLLER_TEST_NEW = CONTROLLER_TEST_OLD + """test('editing never hooks keyboard input, so websites keep their own shortcuts (BUG-092)', () => {
  const f = setup();
  assert.equal(f.contents.listenerCount('before-input-event'), 0);
  for (const key of ['z', 'y', 'a', 'c', 'x', 'v', 'Insert', 'Delete'])
    f.contents.emit('before-input-event', { preventDefault: () => assert.fail(`page keydown canceled: ${key}`) }, { type: 'keyDown', key, control: true, shift: false, alt: false, meta: false });
  assert.deepEqual(f.calls, []);
  f.owner.emit('closed');
});
"""

# --- native regressions (shared by source and packaged suites) --------------
OWNER_PAGE = """/** BUG-092: a web app that owns every editing shortcut, focused on an empty read-only field. */
const OWNER_PAGE = `<!doctype html><meta charset="utf-8"><title>Shortcut owner</title><input id="locked" readonly>
<script>window.seen=[];addEventListener('keydown',(e)=>{if(!e.ctrlKey&&!e.shiftKey)return;window.seen.push((e.ctrlKey?'Ctrl+':'')+(e.shiftKey?'Shift+':'')+e.keyCode);e.preventDefault()},true);window.ownsEditingKeys=true;</script>`;
"""
CHECKS_EXPORT = "export async function textEditingChecks(root: string, pass: (label: string) => void): Promise<void> {\n"

SAFETY_OLD = "  const safety = (_event: Electron.Event, contents: WebContents): void => {\n    contents.on('before-input-event', (event, input: Input) => {\n"
SAFETY_NEW = """  const pageOwnsKeys = new WeakSet<WebContents>();
  const safety = (_event: Electron.Event, contents: WebContents): void => {
    contents.on('before-input-event', (event, input: Input) => {
      // Only the BUG-092 owner page is exempt: it cancels these keys itself on a read-only field.
      if (pageOwnsKeys.has(contents)) return;
"""

SERVER_OLD = "    if (request.url === '/doc.md') {"
SERVER_NEW = "    if (request.url === '/owner') { response.setHeader('content-type', 'text/html; charset=utf-8'); response.end(OWNER_PAGE); return; }\n" + SERVER_OLD

KEY_OLD = "      await wait(() => actions.length > count); await drain(); assert.equal(actions.length, count + 1, 'one edit dispatch per key');"
KEY_NEW = "      await delay(80); assert.equal(actions.length, count, 'the page and Chromium, never the app, own editing shortcuts (BUG-092)');"

FIRST_PASTE_OLD = """    await key(page.contents, 'V', ['control']);
    assert.equal(await js(frame, "document.getElementById('field').value"), text);
    pass('native keyboard context menu and Copy/Paste"""
FIRST_PASTE_NEW = """    await menu(page.contents); await click('Paste');
    assert.equal(await js(frame, "document.getElementById('field').value"), text);
    pass('native keyboard context menu and Copy/Paste"""

UNDO_OLD = """    await key(page.contents, 'A', ['control']); await key(page.contents, 'X', ['control']);
    assert.equal(await js(frame, "document.getElementById('field').value"), ''); assert.equal(clipboard, text);
    await key(page.contents, 'Z', ['control']); await wait(async () => await js(frame, "document.getElementById('field').value") === text);
    await key(page.contents, 'Y', ['control']); await wait(async () => await js(frame, "document.getElementById('field').value") === '');
    await key(page.contents, 'Insert', ['shift']); assert.equal(await js(frame, "document.getElementById('field').value"), text);
    await key(page.contents, 'A', ['control']); await key(page.contents, 'Insert', ['control']); await key(page.contents, 'Delete', ['shift']);
    assert.equal(clipboard, text); assert.equal(await js(frame, "document.getElementById('field').value"), '');
    pass('Cut, native Undo/Redo, Select all and Windows Insert/Delete alternatives preserve selection and surrounding text');
"""
UNDO_NEW = """    const fieldValue = (): Promise<string> => js<string>(frame, "document.getElementById('field').value");
    await key(page.contents, 'A', ['control']);
    await wait(async () => await js<number>(frame, "(() => { const f = document.getElementById('field'); return f.selectionEnd - f.selectionStart; })()") === text.length);
    await menu(page.contents); await click('Cut');
    assert.equal(await fieldValue(), ''); assert.equal(clipboard, text);
    await key(page.contents, 'Z', ['control']); await wait(async () => await fieldValue() === text);
    await key(page.contents, 'Y', ['control']); await wait(async () => await fieldValue() === '');
    await key(page.contents, 'Z', ['control']); await wait(async () => await fieldValue() === text);
    await key(page.contents, 'Z', ['control', 'shift']); await wait(async () => await fieldValue() === '');
    pass('menu Cut plus Chromium-native Select all, Undo, Redo and Ctrl+Shift+Z preserve selection and surrounding text');
"""

RICH_OLD = """    await key(page.contents, 'V', ['control']); assert.equal(await js(frame, "document.querySelector('#rich b').textContent"), clipboard);"""
RICH_NEW = """    await menu(page.contents); await click('Paste'); assert.equal(await js(frame, "document.querySelector('#rich b').textContent"), clipboard);"""

PLAIN_OLD = "    await key(page.contents, 'V', ['control','shift']); assert.equal(actions.at(-1), 'pasteAndMatchStyle');"
PLAIN_NEW = "    await menu(page.contents); await click('Paste as plain text'); assert.equal(actions.at(-1), 'pasteAndMatchStyle');"

LARGE_OLD = """    await key(page.contents, 'V', ['control']); assert.equal((await js<string>(frame, "document.getElementById('field').value")).length, 32768);
    clipboard = ''; await key(page.contents, 'V', ['control']); assert.equal((await js<string>(frame, "document.getElementById('field').value")).length, 32768);"""
LARGE_NEW = """    await menu(page.contents); await click('Paste'); assert.equal((await js<string>(frame, "document.getElementById('field').value")).length, 32768);
    // A keyboard menu opens at the caret; keep it inside the scrolled 32 KiB field.
    await js(frame, "(() => { const f = document.getElementById('field'); f.setSelectionRange(0, 0); f.scrollTop = 0; f.focus(); })()");
    clipboard = ''; await menu(page.contents); await click('Paste'); assert.equal((await js<string>(frame, "document.getElementById('field').value")).length, 32768);"""

ADDRESS_PASTE_OLD = """    await key(browser.ui.webContents, 'V', ['control']); assert.equal(await js(browser.ui.webContents, "document.getElementById('address').value"), 'Cross origin');"""
ADDRESS_PASTE_NEW = """    await menu(browser.ui.webContents); await click('Paste'); assert.equal(await js(browser.ui.webContents, "document.getElementById('address').value"), 'Cross origin');"""

OWNER_CHECK_ANCHOR = "    await browser.command({ action: 'navigate', input: `${origin()}/doc.md` });\n"
OWNER_CHECK = """    const owner = browser.tabs.createTab(profile); pageOwnsKeys.add(owner.contents);
    await browser.tabs.navigate(owner, `${origin()}/owner`);
    await wait(() => !owner.contents.isLoading());
    await focus(owner.contents, owner.contents.mainFrame, "document.getElementById('locked').focus()");
    // Refuse to send clipboard-class keys unless the page's own canceling owner is live.
    assert.equal(await js(owner.contents, "window.ownsEditingKeys === true && document.activeElement.readOnly && document.activeElement.value === ''"), true);
    const combos: [string, ('control' | 'shift')[], number][] = [['Z', ['control'], 90], ['Y', ['control'], 89], ['Z', ['control', 'shift'], 90],
      ['A', ['control'], 65], ['C', ['control'], 67], ['X', ['control'], 88], ['V', ['control'], 86], ['V', ['control', 'shift'], 86],
      ['Insert', ['control'], 45], ['Insert', ['shift'], 45], ['Delete', ['shift'], 46]];
    for (const [code, modifiers] of combos) await key(owner.contents, code, modifiers);
    assert.deepEqual(await js(owner.contents, 'window.seen'),
      combos.map(([, modifiers, code]) => `${modifiers.includes('control') ? 'Ctrl+' : ''}${modifiers.includes('shift') ? 'Shift+' : ''}${code}`));
    assert.equal(await js(owner.contents, "document.getElementById('locked').value"), '');
    await browser.tabs.closeTab(owner.id);
    pass('websites receive and can cancel all eleven Windows editing shortcuts before Chromium defaults; the app dispatches none (BUG-092)');

"""

UI_COPY_OLD = "    await key(ui, 'A', ['control']); await key(ui, 'C', ['control']); assert.equal(clipboard, "
UI_COPY_NEW = "    await key(ui, 'A', ['control']); await menu(ui); await click('Copy'); assert.equal(clipboard, "
UI_CUT_OLD = "    await key(ui, 'X', ['control']); assert.equal("
UI_CUT_NEW = "    await menu(ui); await click('Cut'); assert.equal("
UI_PASTE_OLD = """    await key(ui, 'V', ['control']); assert.equal(await js(ui, "document.getElementById('address').value"), """
UI_PASTE_NEW = """    await menu(ui); await click('Paste'); assert.equal(await js(ui, "document.getElementById('address').value"), """

# --- packaged count and standalone production-menu probe --------------------
PACKAGED_OLD = "  assert.equal(native.passed, 52);"
PACKAGED_NEW = "  assert.equal(native.passed, 53);"

PROBE_OLD = """  contents.sendInputEvent({ type: 'keyDown', keyCode: 'V', modifiers: ['control'] });
  contents.sendInputEvent({ type: 'keyUp', keyCode: 'V', modifiers: ['control'] });
  await wait(() => dispatched.length === 2); assert.deepEqual(dispatched, ['copy','paste']);
  await context(); shell.window.destroy(); await delay(150);
"""
PROBE_NEW = """  // BUG-092: Ctrl+V belongs to the page, then Chromium (canceled here by the guard); never the app.
  contents.sendInputEvent({ type: 'keyDown', keyCode: 'V', modifiers: ['control'] });
  contents.sendInputEvent({ type: 'keyUp', keyCode: 'V', modifiers: ['control'] });
  await delay(100); assert.deepEqual(dispatched, ['copy']);
  const second = await context(); second.items.find((item) => item.label === 'Paste').click();
  assert.deepEqual(dispatched, ['copy','paste']); shell.window.destroy(); await delay(150);
"""

CLICK_OLD = "    assert.ok(item); assert.equal(item.enabled, true, label);"
CLICK_NEW = "    assert.ok(item, `${label} missing from menu: ${menu.items.map((entry) => entry.label).join(' | ')}`); assert.equal(item.enabled, true, label);"

CHECKS = 'test/text-editing/checks.ts'
apply('BUG-092 page-owned editing shortcuts', [
    (CHECKS, CLICK_OLD, CLICK_NEW),
    ('src/main/text-editing.ts', EDIT_IMPORT_OLD, EDIT_IMPORT_NEW),
    ('src/main/text-editing.ts', "import { editItems, editShortcut, type EditAction } from './text-edit-policy';", "import { editItems, type EditAction } from './text-edit-policy';"),
    ('src/main/text-editing.ts', INPUT_HANDLER_OLD, INPUT_HANDLER_NEW),
    ('src/main/text-editing.ts', "invalidate(); contents.off('before-input-event', input); contents.off('context-menu', context);", "invalidate(); contents.off('context-menu', context);"),
    ('src/main/text-editing.ts', "    contents.on('before-input-event', input); contents.on('context-menu', context);", "    contents.on('context-menu', context);"),
    ('src/main/text-edit-policy.ts', "import type { ContextMenuParams, Input } from 'electron';", "import type { ContextMenuParams } from 'electron';"),
    ('src/main/text-edit-policy.ts', POLICY_OLD, POLICY_NEW),
    ('test/unit/text-edit-policy.test.ts', "import type { EditFlags, Input } from 'electron';", "import type { EditFlags } from 'electron';"),
    ('test/unit/text-edit-policy.test.ts', "import { editItems, editShortcut } from '../../src/main/text-edit-policy';", "import { editItems } from '../../src/main/text-edit-policy';"),
    ('test/unit/text-edit-policy.test.ts', POLICY_TEST_OLD, ''),
    ('test/unit/text-editing.test.ts', CONTROLLER_TEST_OLD, CONTROLLER_TEST_NEW),
    (CHECKS, CHECKS_EXPORT, OWNER_PAGE + CHECKS_EXPORT),
    (CHECKS, SAFETY_OLD, SAFETY_NEW),
    (CHECKS, SERVER_OLD, SERVER_NEW),
    (CHECKS, KEY_OLD, KEY_NEW),
    (CHECKS, FIRST_PASTE_OLD, FIRST_PASTE_NEW),
    (CHECKS, UNDO_OLD, UNDO_NEW),
    (CHECKS, RICH_OLD, RICH_NEW),
    (CHECKS, PLAIN_OLD, PLAIN_NEW),
    (CHECKS, LARGE_OLD, LARGE_NEW),
    (CHECKS, ADDRESS_PASTE_OLD, ADDRESS_PASTE_NEW),
    (CHECKS, OWNER_CHECK_ANCHOR, OWNER_CHECK + OWNER_CHECK_ANCHOR),
    (CHECKS, UI_COPY_OLD, UI_COPY_NEW),
    (CHECKS, UI_CUT_OLD, UI_CUT_NEW),
    (CHECKS, UI_PASTE_OLD, UI_PASTE_NEW),
    ('test/packaged/run.ts', PACKAGED_OLD, PACKAGED_NEW),
    ('tools/text-editing-native-menu.mjs', PROBE_OLD, PROBE_NEW),
])
