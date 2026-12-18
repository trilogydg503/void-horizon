import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EditFlags } from 'electron';
import { addressPasteText, editItems, imageItems, isOpenableLink, isSaveableLink, LINK_URL_LIMIT, linkItems, SAVE_LINK_URL_LIMIT } from '../../src/main/text-edit-policy';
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
test('website links open in a new tab, with private window, save and copy under More; unsafe targets never open', () => {
  const page = 'https://site.example/post';
  const normal = { privateWindow: false, privateAvailable: true, saveAvailable: true };
  assert.deepEqual(linkItems({ linkURL: 'https://other.example/a?b=1' }, page, normal).map((item) => [item.action, item.label, item.enabled, item.more ?? false]), [
    ['openLinkTab', 'Open link in new tab', true, false],
    ['openLinkPrivate', 'Open link in private window', true, true],
    ['saveLink', 'Save link as...', true, true],
    ['copyLink', 'Copy link address', true, true]]);
  assert.deepEqual(linkItems({ linkURL: 'http://router.lan/' }, page, { privateWindow: true, privateAvailable: true, saveAvailable: true }).map((item) => item.action), ['openLinkTab', 'saveLink', 'copyLink']);
  assert.deepEqual(linkItems({ linkURL: 'http://router.lan/' }, page, { privateWindow: false, privateAvailable: false, saveAvailable: true }).map((item) => item.action), ['openLinkTab', 'saveLink', 'copyLink']);
  assert.deepEqual(linkItems({ linkURL: 'http://router.lan/' }, page, { privateWindow: false, privateAvailable: true, saveAvailable: false }).map((item) => item.action), ['openLinkTab', 'openLinkPrivate', 'copyLink']);
  const huge = `https://site.example/${'a'.repeat(LINK_URL_LIMIT)}`;
  for (const linkURL of ['mailto:someone@example.com', 'javascript:alert(1)', 'file:///C:/secret.txt', 'void://app/index.html', 'http://forum.i2p/', 'https://abc.onion/', 'https://user:pw@site.example/', huge]) {
    const [tab, privateWindow, save, copy] = linkItems({ linkURL }, page, normal);
    assert.equal(tab!.enabled, false, linkURL.slice(0, 40)); assert.equal(privateWindow!.enabled, false, linkURL.slice(0, 40));
    assert.equal(save!.enabled, false, linkURL.slice(0, 40)); assert.equal(isSaveableLink(linkURL), false, linkURL.slice(0, 40));
    assert.equal(copy!.enabled, linkURL !== huge, linkURL.slice(0, 40)); assert.equal(isOpenableLink(linkURL), false);
  }
  assert.deepEqual(linkItems({ linkURL: '' }, page, normal), []);
  for (const top of ['void://app/index.html', 'horizon-viewer://document/1', 'about:blank']) assert.deepEqual(linkItems({ linkURL: 'https://other.example/' }, top, normal), [], top);
  assert.ok(linkItems({ linkURL: 'https://other.example/' }, page, normal).every((item) => !item.label.includes('example')), 'addresses never become labels');
});
test('Save link as takes the download manager\'s sources: web links up to 8 KiB and files the page made', () => {
  const page = 'https://site.example/post';
  const save = (linkURL: string): boolean => linkItems({ linkURL }, page, { privateWindow: false, privateAvailable: true, saveAvailable: true })
    .find((item) => item.action === 'saveLink')!.enabled;
  for (const linkURL of ['https://site.example/file.zip', 'http://router.lan/config.bin', 'data:text/plain,hello', 'blob:https://site.example/1f0c2a9e-0000-4000-8000-000000000000'])
    assert.equal(save(linkURL), true, linkURL);
  const longest = `https://site.example/${'a'.repeat(SAVE_LINK_URL_LIMIT - 'https://site.example/'.length)}`;
  assert.equal(longest.length, SAVE_LINK_URL_LIMIT); assert.equal(save(longest), true);
  assert.equal(save(`${longest}a`), false, 'longer than the download manager accepts');
  assert.equal(isOpenableLink(`${longest}a`), true, 'it still opens');
  for (const linkURL of ['blob:null/1f0c2a9e', 'blob:http://forum.i2p/1', `data:text/plain,${'a'.repeat(LINK_URL_LIMIT)}`])
    assert.equal(save(linkURL), false, linkURL.slice(0, 40));
});
test('Paste and go text joins wrapped links, collapses spaces and keeps other control characters for the parser', () => {
  assert.equal(addressPasteText('  https://site.example/a\r\n   b/c \n'), 'https://site.example/ab/c');
  assert.equal(addressPasteText('two\twords   here'), 'two words here');
  assert.equal(addressPasteText('line\u2028break'), 'linebreak');
  assert.equal(addressPasteText(' \r\n\t '), '');
  assert.equal(addressPasteText('nul\u0000inside'), 'nul\u0000inside');
});
