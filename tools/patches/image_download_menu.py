"""Owner request 2026-10-28: website images could not be downloaded. Right-clicking an image
showed only Copy and Select all.

The page context menu now offers, for an image on a website page:
- Download image: contents.downloadURL(srcURL) from the image's own tab, so the normal
  will-download path applies (Horizon Shield, the download folder, Ask where to save, the
  Downloads panel, safe names, Windows download marking);
- Copy image: through the TextEditing backend seam (contents.copyImageAt natively), so test
  fixtures never touch the real clipboard.
Trusted UI and viewer pages get no image entries; image URLs never become labels.

Run: python "tools\\patches\\image_download_menu.py"  (idempotent)
"""
from patchlib import apply

POLICY = 'src/main/text-edit-policy.ts'
EDITING = 'src/main/text-editing.ts'
POLICY_TEST = 'test/unit/text-edit-policy.test.ts'
EDITING_TEST = 'test/unit/text-editing.test.ts'
CHECKS = 'test/text-editing/checks.ts'

POLICY_IMPORT_OLD = "import type { ContextMenuParams } from 'electron';\n"
POLICY_IMPORT_NEW = (
    POLICY_IMPORT_OLD
    + "import { downloadKind } from './download-path';\n"
    + "import { isWebUrl } from './navigation-policy';\n"
)

POLICY_END_OLD = (
    "  items.push({ action: 'selectAll', label: 'Select all', enabled: flags.canSelectAll, separator: true });\n"
    "  return items;\n"
    "}\n"
)
POLICY_END_NEW = POLICY_END_OLD + r'''
export type ImageAction = 'downloadImage' | 'copyImage';
export interface ImageItem { action: ImageAction; label: string; enabled: boolean }

/**
 * Image entries for an image on a website page. Download takes the profile's normal download
 * path; the image URL never becomes a label. Trusted UI and viewer pages get none.
 */
export function imageItems(params: Pick<ContextMenuParams, 'mediaType' | 'srcURL' | 'hasImageContents'>, page: string): ImageItem[] {
  if (params.mediaType !== 'image' || !isWebUrl(page)) return [];
  const kind = downloadKind(params.srcURL);
  return [
    // Same source limits as the download manager: web URLs up to 8 KiB, or files made by the page.
    { action: 'downloadImage', label: 'Download image', enabled: kind === 'page' || kind === 'web' && params.srcURL.length <= 8192 },
    { action: 'copyImage', label: 'Copy image', enabled: params.hasImageContents },
  ];
}
'''

EDITING_IMPORT_OLD = "import { editItems, type EditAction } from './text-edit-policy';\n"
EDITING_IMPORT_NEW = "import { editItems, imageItems, type EditAction } from './text-edit-policy';\n"

BACKEND_OLD = "  execute(contents: WebContents, action: EditAction): void;\n"
BACKEND_NEW = (
    BACKEND_OLD
    + "  /** Copies the image at a menu point: the only image action that touches the clipboard. */\n"
    + "  copyImage(contents: WebContents, x: number, y: number): void;\n"
)

NATIVE_OLD = "  execute: (contents, action) => { contents[action](); },\n"
NATIVE_NEW = NATIVE_OLD + "  copyImage: (contents, x, y) => { contents.copyImageAt(x, y); },\n"

CONTEXT_OLD = "    for (const item of editItems(params)) {\n"
CONTEXT_NEW = r'''    const images = imageItems(params, ticket.top.url);
    for (const item of images) items.push({ label: item.label, enabled: item.enabled, click: () => {
      if (this.current !== ticket || !item.enabled || !this.valid(ticket)) return;
      // The image's own tab downloads it: Shield, folder, Ask where to save and the panel apply.
      if (item.action === 'downloadImage') contents.downloadURL(params.srcURL);
      else this.backend.copyImage(contents, params.x, params.y);
    } });
    if (images.length) items.push({ type: 'separator' });
''' + CONTEXT_OLD

POLICY_TEST_IMPORT_OLD = "import { editItems } from '../../src/main/text-edit-policy';\n"
POLICY_TEST_IMPORT_NEW = "import { editItems, imageItems } from '../../src/main/text-edit-policy';\n"

POLICY_TEST_END_OLD = (
    "  assert.deepEqual(items.map((item) => item.label), ['Undo','Redo','Cut','Copy','Paste','Paste as plain text','Select all']);\n"
    "});\n"
)
POLICY_TEST_END_NEW = POLICY_TEST_END_OLD + r'''test('website images offer Download/Copy image; unsupported sources, other targets and app pages do not', () => {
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
'''

MOCK_OLD = "  const contents = Object.assign(new EventEmitter(), { mainFrame: top, focusedFrame: top, isDestroyed: () => false, isFocused: () => true });\n"
MOCK_NEW = (
    "  const contents = Object.assign(new EventEmitter(), { mainFrame: top, focusedFrame: top, isDestroyed: () => false, isFocused: () => true,\n"
    "    downloadURL: (url: string) => { calls.push(`download ${url}`); } });\n"
)

MOCK_BACKEND_OLD = "  const backend: TextEditingBackend = { execute: (_contents, action) => { calls.push(action); },\n"
MOCK_BACKEND_NEW = (
    MOCK_BACKEND_OLD
    + "    copyImage: (_contents, x, y) => { calls.push(`copyImage ${x},${y}`); },\n"
)

EDITING_TEST_OLD = "test('editing never hooks keyboard input, so websites keep their own shortcuts (BUG-092)', () => {\n"
EDITING_TEST_NEW = r'''test('image menu downloads from the image tab and copies only through the backend seam', () => {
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
''' + EDITING_TEST_OLD

CHECKS_NODE_OLD = "import http from 'node:http';\n"
CHECKS_NODE_NEW = "import fs from 'node:fs';\nimport http from 'node:http';\nimport path from 'node:path';\n"

CHECKS_ELECTRON_OLD = "import { app, type ContextMenuParams, type Input, type MenuItemConstructorOptions, type PopupOptions, type WebContents, type WebFrameMain } from 'electron';\n"
CHECKS_ELECTRON_NEW = "import { app, nativeImage, type ContextMenuParams, type Input, type MenuItemConstructorOptions, type PopupOptions, type WebContents, type WebFrameMain } from 'electron';\n"

CHECKS_SHELL_OLD = "import { BrowserShell } from '../../src/main/browser-shell';\n"
CHECKS_SHELL_NEW = CHECKS_SHELL_OLD + "import type { DownloadState } from '../../src/shared/browser';\n"

CHECKS_SAFETY_OLD = (
    "    for (const action of ['copy','cut','paste','pasteAndMatchStyle'] as const)\n"
    "      contents[action] = () => { throw new Error('Fixture refused native OS clipboard access'); };\n"
)
CHECKS_SAFETY_NEW = CHECKS_SAFETY_OLD + "    contents.copyImageAt = () => { throw new Error('Fixture refused native OS clipboard access'); };\n"

CHECKS_PENDING_OLD = "  const pending: Promise<unknown>[] = []; const actions: EditAction[] = [];\n"
CHECKS_PENDING_NEW = CHECKS_PENDING_OLD + "  const imageCopies: { contents: WebContents; x: number; y: number }[] = [];\n"

CHECKS_BACKEND_OLD = "  const backend: TextEditingBackend = {\n"
CHECKS_BACKEND_NEW = CHECKS_BACKEND_OLD + "    copyImage: (contents, x, y) => { imageCopies.push({ contents, x, y }); },\n"

CHECKS_IMAGES_OLD = "  const media = new FixtureServer(); await media.start();\n"
CHECKS_IMAGES_NEW = r'''  // Owner request 2026-10-28: real image bytes for the page-menu Download image check.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  const images = new Map([
    ['/img/cat.gif', { type: 'image/gif', bytes: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') }],
    ['/img/dot.png', { type: 'image/png', bytes: png }],
    ['/img/photo', { type: 'image/jpeg', bytes: nativeImage.createFromBuffer(png).toJPEG(90) }],
  ]);
  assert.ok(images.get('/img/photo')!.bytes.length > 0, 'fixture JPEG encodes');
  const imageRequests: string[] = [];
''' + CHECKS_IMAGES_OLD

CHECKS_ROUTE_OLD = "    if (request.url === '/owner') { response.setHeader('content-type', 'text/html; charset=utf-8'); response.end(OWNER_PAGE); return; }\n"
CHECKS_ROUTE_NEW = r'''    if (request.url?.startsWith('/img/')) {
      imageRequests.push(`${request.headers.host?.split(':')[0]}${request.url}`);
      const image = images.get(request.url);
      if (!image) { response.writeHead(404); response.end(); return; }
      response.writeHead(200, { 'content-type': image.type, 'cache-control': 'no-store' }); response.end(image.bytes); return;
    }
    if (request.url === '/images') {
      response.setHeader('content-type', 'text/html; charset=utf-8');
      response.end(`<!doctype html><meta charset="utf-8"><title>Image fixture</title><style>img{display:block;width:120px;height:120px;margin:8px}</style>
        <img id="gif" src="${origin('cdn')}/img/cat.gif" alt=""><img id="png" src="${origin('cdn')}/img/dot.png" alt="">
        <img id="jpeg" src="${origin('cdn')}/img/photo" alt=""><img id="ad" src="${origin('ads')}/img/dot.png" alt=""><p id="plain">Plain text</p>`);
      return;
    }
''' + CHECKS_ROUTE_OLD

CHECKS_STAGE_OLD = "    const ticks = await js<number>(music.contents, 'window.editTicks'); await delay(350);\n"
CHECKS_STAGE_NEW = r'''    // Owner request 2026-10-28: right-clicked website images download and copy.
    const gallery = browser.tabs.createTab(profile);
    await browser.tabs.navigate(gallery, `${origin()}/images`);
    await wait(() => !gallery.contents.isLoading());
    await wait(async () => await js<boolean>(gallery.contents, "['gif','png','jpeg'].every((id) => document.getElementById(id).naturalWidth > 0)"));
    await focus(gallery.contents, gallery.contents.mainFrame, 'document.activeElement.blur()');
    const imageMenu = async (id: string): Promise<Shown> => {
      shown = undefined;
      const [x, y] = await js<[number, number]>(gallery.contents, `(() => { const r = document.getElementById(${JSON.stringify(id)}).getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; })()`);
      gallery.contents.sendInputEvent({ type: 'mouseDown', x, y, button: 'right', clickCount: 1 });
      gallery.contents.sendInputEvent({ type: 'mouseUp', x, y, button: 'right', clickCount: 1 });
      await wait(() => shown !== undefined); return shown!;
    };
    const downloads = (): DownloadState[] => browser.state().downloads;
    const expected: [string, string, RegExp][] = [['gif', '/img/cat.gif', /^cat\.gif$/], ['png', '/img/dot.png', /^dot\.png$/], ['jpeg', '/img/photo', /^photo\.jpe?g$/]];
    for (const [id, file, name] of expected) {
      const count = downloads().length; imageRequests.length = 0;
      const imageShown = await imageMenu(id);
      assert.deepEqual(imageShown.items.slice(0, 3).map((item) => item.label ?? item.type), ['Download image', 'Copy image', 'separator']);
      assert.ok(imageShown.items.every((item) => !item.label?.includes('localhost')), 'image URLs never become menu labels');
      await click('Download image');
      await wait(() => downloads().length === count + 1 && downloads().at(-1)!.status === 'completed');
      const saved = downloads().at(-1)!;
      console.log('CHECK [image download]', id, saved.name, saved.source);
      assert.match(saved.name, name); assert.equal(path.dirname(saved.path), profile.downloads.folder);
      assert.deepEqual(fs.readFileSync(saved.path), images.get(file)!.bytes);
      assert.deepEqual(imageRequests, [`cdn.localhost${file}`]);
    }
    pass('Download image saves GIF, PNG and extensionless JPEG website images byte-exact through the normal download path');
    await imageMenu('png'); await click('Copy image');
    const copied = imageCopies.at(-1)!;
    assert.equal(copied.contents, gallery.contents);
    assert.equal(await js(gallery.contents, `document.elementFromPoint(${copied.x}, ${copied.y})?.id`), 'png');
    const plainMenu = await imageMenu('plain');
    assert.equal(plainMenu.items.some((item) => item.label === 'Download image' || item.label === 'Copy image'), false);
    pass('Copy image targets the right-clicked image through the clipboard seam; text gets no image entries');
    imageRequests.length = 0; const beforeBlocked = downloads().length;
    const blockedMenu = await imageMenu('ad');
    assert.equal(blockedMenu.items.find((item) => item.label === 'Copy image')?.enabled, false);
    await click('Download image'); await delay(1000);
    console.log('CHECK [blocked image download]', downloads().slice(beforeBlocked).map((record) => [record.status, record.detail]));
    assert.ok(downloads().slice(beforeBlocked).every((record) => record.status !== 'completed'));
    assert.equal(imageRequests.some((request) => request.startsWith('ads.localhost')), false);
    await browser.tabs.closeTab(gallery.id);
    pass('Horizon Shield still blocks a Download image request for a blocked image; nothing reaches the server');

''' + CHECKS_STAGE_OLD

CLIPBOARD = 'test/clipboard/checks.ts'
CLIPBOARD_OLD = "    execute: (contents, action) => { contents[action](); },\n"
CLIPBOARD_NEW = CLIPBOARD_OLD + "    copyImage: (contents, x, y) => { contents.copyImageAt(x, y); },\n"

apply('image_download_menu', [
    (CLIPBOARD, CLIPBOARD_OLD, CLIPBOARD_NEW),
    (POLICY, POLICY_IMPORT_OLD, POLICY_IMPORT_NEW),
    (POLICY, POLICY_END_OLD, POLICY_END_NEW),
    (EDITING, EDITING_IMPORT_OLD, EDITING_IMPORT_NEW),
    (EDITING, BACKEND_OLD, BACKEND_NEW),
    (EDITING, NATIVE_OLD, NATIVE_NEW),
    (EDITING, CONTEXT_OLD, CONTEXT_NEW),
    (POLICY_TEST, POLICY_TEST_IMPORT_OLD, POLICY_TEST_IMPORT_NEW),
    (POLICY_TEST, POLICY_TEST_END_OLD, POLICY_TEST_END_NEW),
    (EDITING_TEST, MOCK_OLD, MOCK_NEW),
    (EDITING_TEST, MOCK_BACKEND_OLD, MOCK_BACKEND_NEW),
    (EDITING_TEST, EDITING_TEST_OLD, EDITING_TEST_NEW),
    (CHECKS, CHECKS_NODE_OLD, CHECKS_NODE_NEW),
    (CHECKS, CHECKS_ELECTRON_OLD, CHECKS_ELECTRON_NEW),
    (CHECKS, CHECKS_SHELL_OLD, CHECKS_SHELL_NEW),
    (CHECKS, CHECKS_SAFETY_OLD, CHECKS_SAFETY_NEW),
    (CHECKS, CHECKS_PENDING_OLD, CHECKS_PENDING_NEW),
    (CHECKS, CHECKS_BACKEND_OLD, CHECKS_BACKEND_NEW),
    (CHECKS, CHECKS_IMAGES_OLD, CHECKS_IMAGES_NEW),
    (CHECKS, CHECKS_ROUTE_OLD, CHECKS_ROUTE_NEW),
    (CHECKS, CHECKS_STAGE_OLD, CHECKS_STAGE_NEW),
])
