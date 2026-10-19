import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import type { BaseWindow, ContextMenuParams, MenuItemConstructorOptions, PopupOptions, WebContents } from 'electron';
import { TextEditing, type TextEditingBackend } from '../../src/main/text-editing';
function setup(): { owner: EventEmitter; contents: EventEmitter; editor: TextEditing; context: ContextMenuParams; calls: string[]; menu: () => MenuItemConstructorOptions[]; active: (value: boolean) => void } {
  const owner = Object.assign(new EventEmitter(), { isDestroyed: () => false });
  const top = { url: 'https://site.example/', detached: false, top: undefined as unknown };
  top.top = top;
  let active = true; const calls: string[] = []; let items: MenuItemConstructorOptions[] = [];
  const contents = Object.assign(new EventEmitter(), { mainFrame: top, focusedFrame: top, isDestroyed: () => false, isFocused: () => true });
  const backend: TextEditingBackend = { execute: (_contents, action) => { calls.push(action); },
    present: (next, options: PopupOptions) => { items = next; return () => options.callback?.(); } };
  const editor = new TextEditing(owner as unknown as BaseWindow, () => active, false, backend);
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
test('editing never hooks keyboard input, so websites keep their own shortcuts (BUG-092)', () => {
  const f = setup();
  assert.equal(f.contents.listenerCount('before-input-event'), 0);
  for (const key of ['z', 'y', 'a', 'c', 'x', 'v', 'Insert', 'Delete'])
    f.contents.emit('before-input-event', { preventDefault: () => assert.fail(`page keydown canceled: ${key}`) }, { type: 'keyDown', key, control: true, shift: false, alt: false, meta: false });
  assert.deepEqual(f.calls, []);
  f.owner.emit('closed');
});
