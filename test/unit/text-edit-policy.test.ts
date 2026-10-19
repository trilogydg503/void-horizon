import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EditFlags } from 'electron';
import { editItems } from '../../src/main/text-edit-policy';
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
