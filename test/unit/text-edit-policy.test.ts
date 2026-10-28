import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EditFlags } from 'electron';
import { editItems, imageItems } from '../../src/main/text-edit-policy';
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
test('website images offer Download/Copy image; unsupported sources, other targets and app pages do not', () => {
  const image = { mediaType: 'image' as const, srcURL: 'https://cdn.example/cat.gif', hasImageContents: true };
  const page = 'https://site.example/post';
  assert.deepEqual(imageItems(image, page).map((item) => [item.label, item.enabled]), [['Download image', true], ['Copy image', true]]);
  assert.equal(imageItems({ ...image, srcURL: 'data:image/png;base64,AAAA' }, page)[0]!.enabled, true);
  for (const srcURL of ['', 'file:///C:/secret.png', 'chrome://favicon/x', 'http://forum.i2p/a.png', `https://cdn.example/${'a'.repeat(8200)}.png`])
    assert.equal(imageItems({ ...image, srcURL }, page)[0]!.enabled, false, srcURL.slice(0, 40));
  assert.equal(imageItems({ ...image, hasImageContents: false }, page)[1]!.enabled, false);
  assert.deepEqual(imageItems({ ...image, mediaType: 'none' }, page), []);
  for (const top of ['void://app/index.html', 'horizon-viewer://document/1', 'about:blank']) assert.deepEqual(imageItems(image, top), [], top);
});
