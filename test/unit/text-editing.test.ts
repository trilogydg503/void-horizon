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
    present: (next, options: PopupOptions) => { items = next; return () => options.callback?.(); } };
  const editor = new TextEditing(owner as unknown as BaseWindow, () => active, privateWindow, backend,
    { openTab: (url) => { calls.push(`tab ${url}`); }, openPrivate: (url) => { calls.push(`private ${url}`); } });
  editor.attach(contents as unknown as WebContents);
  const context = { frame: top, isEditable: true, menuSourceType: 'keyboard', editFlags: { canCopy: true, canCut: false, canPaste: true, canSelectAll: true } } as unknown as ContextMenuParams;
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
test('link menu puts the new tab first, private window and copy in a submenu, and drops stale clicks', () => {
  const f = setup();
  const link: ContextMenuParams = { ...f.context, isEditable: false, linkURL: 'https://other.example/next' };
  f.contents.emit('context-menu', {}, link);
  assert.deepEqual(f.menu().map((item) => item.label ?? item.type), ['Open link in new tab', 'More link options', 'separator', 'Copy', 'separator', 'Select all']);
  const more = f.menu()[1]!.submenu as MenuItemConstructorOptions[];
  assert.deepEqual(more.map((item) => item.label), ['Open link in private window', 'Copy link address']);
  const tab = f.menu()[0]!.click as () => void; const privateWindow = more[0]!.click as () => void; const copy = more[1]!.click as () => void;
  tab(); privateWindow(); copy();
  assert.deepEqual(f.calls, ['tab https://other.example/next', 'private https://other.example/next', 'copyText https://other.example/next']);
  f.contents.emit('did-start-navigation'); tab(); privateWindow(); copy();
  assert.equal(f.calls.length, 3);
  f.owner.emit('closed');
});
test('private windows offer no private-window link entry; image links keep both groups', () => {
  const f = setup(true);
  const link = { ...f.context, isEditable: false, linkURL: 'https://other.example/next', mediaType: 'image', srcURL: 'https://cdn.example/a.png', hasImageContents: true } as unknown as ContextMenuParams;
  f.contents.emit('context-menu', {}, link);
  assert.deepEqual(f.menu().map((item) => item.label ?? item.type), ['Private window: clipboard is shared with Windows', 'separator', 'Open link in new tab', 'More link options', 'separator',
    'Download image', 'Copy image', 'separator', 'Copy', 'separator', 'Select all']);
  assert.deepEqual((f.menu()[3]!.submenu as MenuItemConstructorOptions[]).map((item) => item.label), ['Copy link address']);
  f.owner.emit('closed');
});
