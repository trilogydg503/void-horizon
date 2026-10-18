import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EditFlags, Input } from 'electron';
import { editItems, editShortcut } from '../../src/main/text-edit-policy';
const input = (key: string, control = true, shift = false): Input => ({ type: 'keyDown', key, code: '', isAutoRepeat: false, isComposing: false, shift, control, alt: false, meta: false, location: 0, modifiers: [] });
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
const flags: EditFlags = { canUndo: false, canRedo: false, canCut: false, canCopy: true, canPaste: false, canDelete: false, canSelectAll: true, canEditRichly: false };
test('read-only native flags never enable Cut/Paste; noneditable selection exposes only Copy/Select all', () => {
  const readonly = editItems({ isEditable: true, editFlags: flags });
  assert.equal(readonly.find((item) => item.action === 'copy')!.enabled, true);
  for (const action of ['cut','paste','pasteAndMatchStyle','undo','redo']) assert.equal(readonly.find((item) => item.action === action)!.enabled, false);
  assert.deepEqual(editItems({ isEditable: false, editFlags: flags }).map((item) => item.action), ['copy','selectAll']);
});
test('rich/plain paste are explicit separate native actions; labels contain no page text', () => {
  const items = editItems({ isEditable: true, editFlags: { ...flags, canCut: true, canPaste: true, canEditRichly: true } });
  assert.deepEqual(items.filter((item) => item.action.startsWith('paste')).map((item) => [item.action, item.enabled]), [['paste',true],['pasteAndMatchStyle',true]]);
  assert.deepEqual(items.map((item) => item.label), ['Undo','Redo','Cut','Copy','Paste','Paste as plain text','Select all']);
});
