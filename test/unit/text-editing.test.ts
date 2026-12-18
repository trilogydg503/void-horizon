import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import type { BaseWindow, ContextMenuParams, MenuItemConstructorOptions, PopupOptions, WebContents } from 'electron';
import { TextEditing, type TextEditingBackend } from '../../src/main/text-editing';
function setup(privateWindow = false): { owner: EventEmitter; contents: EventEmitter; editor: TextEditing; context: ContextMenuParams; calls: string[]; menu: () => MenuItemConstructorOptions[]; active: (value: boolean) => void } {
  const owner = Object.assign(new EventEmitter(), { isDestroyed: () => false });
  const top = { url: 'https://site.example/', detached: false, top: undefined as unknown };
  top.top = top;
  let active = true; const calls: string[] = []; let items: MenuItemConstructorOptions[] = [];
  const contents = Object.assign(new EventEmitter(), { mainFrame: top, focusedFrame: top, isDestroyed: () => false, isFocused: () => true,
    downloadURL: (url: string) => { calls.push(`download ${url}`); } });
  const backend: TextEditingBackend = { execute: (_contents, action) => { calls.push(action); },
    copyImage: (_contents, x, y) => { calls.push(`copyImage ${x},${y}`); },
    copyText: (text) => { calls.push(`copyText ${text}`); },
    readText: () => { calls.push('readText'); return Promise.resolve(''); },
    printText: (printOwner, text) => { calls.push(`print ${printOwner === owner} ${text}`); },
    present: (next, options: PopupOptions) => { items = next; return () => options.callback?.(); } };
  const editor = new TextEditing(owner as unknown as BaseWindow, () => active, privateWindow, backend,
    { openTab: (url) => { calls.push(`tab ${url}`); }, openPrivate: (url) => { calls.push(`private ${url}`); },
      saveLink: (target, url) => { calls.push(`save ${target === contents} ${url}`); } });
  editor.attach(contents as unknown as WebContents);
  const context = { frame: top, isEditable: true, selectionText: '', menuSourceType: 'keyboard', editFlags: { canCopy: true, canCut: false, canPaste: true, canSelectAll: true } } as unknown as ContextMenuParams;
  return { owner, contents, editor, context, calls, menu: () => items, active: (value) => { active = value; } };
}
test('editing refuses inactive, foreign and stale native menu targets without retargeting', () => {
  const f = setup();
  f.contents.emit('context-menu', {}, f.context);
  const copy = f.menu().find((item) => item.label === 'Copy')!;
  (copy.click as () => void)(); assert.deepEqual(f.calls, ['copy']);
  f.contents.emit('did-start-navigation'); (copy.click as () => void)(); assert.deepEqual(f.calls, ['copy']);
  f.active(false); f.contents.emit('context-menu', {}, f.context); (copy.click as () => void)(); assert.deepEqual(f.calls, ['copy']);
  f.active(true);
  f.contents.emit('context-menu', {}, { ...f.context, frame: { url: 'https://site.example/', top: {}, detached: false } });
  (copy.click as () => void)(); assert.deepEqual(f.calls, ['copy']);
  f.owner.emit('closed');
});
test('editing attachment is idempotent and destruction removes handlers and queued menus', () => {
  const f = setup();
  const counts = f.contents.eventNames().map((event) => [event, f.contents.listenerCount(event)]);
  f.editor.attach(f.contents as unknown as WebContents);
  assert.deepEqual(f.contents.eventNames().map((event) => [event, f.contents.listenerCount(event)]), counts);
  f.contents.emit('context-menu', {}, f.context); const paste = f.menu().find((item) => item.label === 'Paste')!;
  f.contents.emit('destroyed'); assert.deepEqual(f.contents.eventNames(), []);
  (paste.click as () => void)(); assert.deepEqual(f.calls, []);
  f.owner.emit('closed'); f.editor.dispose();
});
test('image menu downloads from the image tab and copies only through the backend seam', () => {
  const f = setup();
  const image = { ...f.context, isEditable: false, mediaType: 'image', srcURL: 'https://cdn.example/cat.gif', hasImageContents: true, x: 12, y: 34 } as unknown as ContextMenuParams;
  f.contents.emit('context-menu', {}, image);
  assert.deepEqual(f.menu().map((item) => item.label ?? item.type), ['Download image', 'Copy image', 'separator', 'Copy', 'separator', 'Select all']);
  const pick = (label: string): (() => void) => f.menu().find((item) => item.label === label)!.click as () => void;
  const download = pick('Download image'); const copy = pick('Copy image');
  download(); copy();
  assert.deepEqual(f.calls, ['download https://cdn.example/cat.gif', 'copyImage 12,34']);
  f.contents.emit('did-start-navigation'); download(); copy();
  assert.deepEqual(f.calls, ['download https://cdn.example/cat.gif', 'copyImage 12,34']);
  f.owner.emit('closed');
});
test('editing never hooks keyboard input, so websites keep their own shortcuts (BUG-092)', () => {
  const f = setup();
  assert.equal(f.contents.listenerCount('before-input-event'), 0);
  for (const key of ['z', 'y', 'a', 'c', 'x', 'v', 'Insert', 'Delete'])
    f.contents.emit('before-input-event', { preventDefault: () => assert.fail(`page keydown canceled: ${key}`) }, { type: 'keyDown', key, control: true, shift: false, alt: false, meta: false });
  assert.deepEqual(f.calls, []);
  f.owner.emit('closed');
});
test('link menu puts the new tab first, private window, save and copy in a submenu, and drops stale clicks', () => {
  const f = setup();
  const link: ContextMenuParams = { ...f.context, isEditable: false, linkURL: 'https://other.example/next' };
  f.contents.emit('context-menu', {}, link);
  assert.deepEqual(f.menu().map((item) => item.label ?? item.type), ['Open link in new tab', 'More link options', 'separator', 'Copy', 'separator', 'Select all']);
  const more = f.menu()[1]!.submenu as MenuItemConstructorOptions[];
  assert.deepEqual(more.map((item) => item.label), ['Open link in private window', 'Save link as...', 'Copy link address']);
  const tab = f.menu()[0]!.click as () => void; const privateWindow = more[0]!.click as () => void;
  const save = more[1]!.click as () => void; const copy = more[2]!.click as () => void;
  tab(); privateWindow(); save(); copy();
  assert.deepEqual(f.calls, ['tab https://other.example/next', 'private https://other.example/next', 'save true https://other.example/next', 'copyText https://other.example/next']);
  f.contents.emit('did-start-navigation'); tab(); privateWindow(); save(); copy();
  assert.equal(f.calls.length, 4);
  f.owner.emit('closed');
});
test('private windows offer no private-window link entry; image links keep both groups', () => {
  const f = setup(true);
  const link = { ...f.context, isEditable: false, linkURL: 'https://other.example/next', mediaType: 'image', srcURL: 'https://cdn.example/a.png', hasImageContents: true } as unknown as ContextMenuParams;
  f.contents.emit('context-menu', {}, link);
  assert.deepEqual(f.menu().map((item) => item.label ?? item.type), ['Private window: clipboard is shared with Windows', 'separator', 'Open link in new tab', 'More link options', 'separator',
    'Download image', 'Copy image', 'separator', 'Copy', 'separator', 'Select all']);
  assert.deepEqual((f.menu()[3]!.submenu as MenuItemConstructorOptions[]).map((item) => item.label), ['Save link as...', 'Copy link address']);
  f.owner.emit('closed');
});
test('Paste and go: only the focused address field, cleaned clipboard text, stale menus dropped (owner request 2026-11-29)', async () => {
  const owner = Object.assign(new EventEmitter(), { isDestroyed: () => false });
  const top = { url: 'void://browser/index.html', detached: false, top: undefined as unknown };
  top.top = top;
  const page = { url: 'https://site.example/', detached: false, top: undefined as unknown };
  page.top = page;
  const make = (frame: typeof top): EventEmitter => Object.assign(new EventEmitter(), { mainFrame: frame, focusedFrame: frame, isDestroyed: () => false, isFocused: () => true });
  const ui = make(top); const site = make(page);
  let items: MenuItemConstructorOptions[] = []; let shown = 0; let reads = 0; let asked = 0;
  let clip = ' https://site.example/a\r\n   b \n'; let focused: boolean | Error = true; const went: string[] = [];
  const backend: TextEditingBackend = { execute: () => undefined, copyImage: () => undefined, copyText: () => undefined,
    printText: () => undefined, readText: () => { reads++; return Promise.resolve(clip); },
    present: (next, options: PopupOptions) => { items = next; shown++; return () => options.callback?.(); } };
  const editor = new TextEditing(owner as unknown as BaseWindow, () => true, false, backend, undefined,
    { contents: ui as unknown as WebContents, focused: () => { asked++; return focused instanceof Error ? Promise.reject(focused) : Promise.resolve(focused); },
      go: (text) => { went.push(text); } });
  editor.attach(ui as unknown as WebContents); editor.attach(site as unknown as WebContents);
  const flags = { canUndo: false, canRedo: false, canCut: true, canCopy: true, canPaste: true, canSelectAll: true };
  const at = (frame: typeof top, editFlags = flags): ContextMenuParams => ({ frame, isEditable: true, selectionText: '', menuSourceType: 'mouse', editFlags }) as unknown as ContextMenuParams;
  const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
  const entry = (): MenuItemConstructorOptions | undefined => items.find((item) => item.label === 'Paste and go');

  ui.emit('context-menu', {}, at(top)); assert.equal(shown, 0, 'the menu waits for the focus answer'); await settle();
  assert.deepEqual(items.map((item) => item.label ?? item.type), ['Undo', 'Redo', 'separator', 'Cut', 'Copy', 'Paste', 'Paste and go', 'Paste as plain text', 'separator', 'Select all']);
  (entry()!.click as () => void)(); await settle();
  assert.deepEqual(went, ['https://site.example/ab'], 'a wrapped link joins up; ends are trimmed');

  clip = ' \r\n\t '; ui.emit('context-menu', {}, at(top)); await settle(); (entry()!.click as () => void)(); await settle();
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
test('Print selection: last in the menu, exact text to the print seam, never a label or stale (owner request 2026-12-05)', () => {
  const f = setup();
  const selected = 'Line one\nΩ <b>two</b>';
  const at = (extra: Partial<ContextMenuParams>): ContextMenuParams => ({ ...f.context, isEditable: false, selectionText: selected, ...extra });
  f.contents.emit('context-menu', {}, at({}));
  assert.deepEqual(f.menu().map((item) => item.label ?? item.type), ['Copy', 'separator', 'Select all', 'separator', 'Print selection']);
  assert.ok(f.menu().every((item) => !item.label?.includes('Line one')), 'the selection never becomes a label');
  const print = f.menu().at(-1)!.click as () => void;
  print(); assert.deepEqual(f.calls, [`print true ${selected}`]);
  f.contents.emit('did-start-navigation'); print(); assert.equal(f.calls.length, 1, 'a stale menu prints nothing');
  f.contents.emit('context-menu', {}, at({ isEditable: true }));
  assert.equal(f.menu().some((item) => item.label?.startsWith('Print')), false, 'editable fields');
  f.contents.emit('context-menu', {}, at({ selectionText: ' \n\t' }));
  assert.equal(f.menu().some((item) => item.label?.startsWith('Print')), false, 'blank selection');
  f.contents.emit('context-menu', {}, at({ selectionText: 'x'.repeat(256 * 1024 + 1) }));
  const long = f.menu().at(-1)!;
  assert.equal(long.label, 'Print selection (too long)'); assert.equal(long.enabled, false);
  (long.click as () => void)(); assert.equal(f.calls.length, 1);
  f.owner.emit('closed');
});
