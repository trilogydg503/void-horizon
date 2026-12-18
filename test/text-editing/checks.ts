/** Native focus/editability/input flags; clipboard contents/availability and menu actions are simulated. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { app, dialog, nativeImage, type ContextMenuParams, type SaveDialogOptions, type SaveDialogReturnValue, type Input, type MenuItemConstructorOptions, type PopupOptions, type WebContents, type WebFrameMain } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import type { DownloadState } from '../../src/shared/browser';
import type { TextEditingBackend } from '../../src/main/text-editing';
import type { EditAction } from '../../src/main/text-edit-policy';
import { printSelection } from '../../src/main/selection-print';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import type { Tab } from '../../src/main/tabs';
import { HorizonShield } from '../../src/main/shield/shield';
import { FixtureServer } from '../fixtures/server';
import { minimalPdf } from '../fixtures/pdf';
import { listenLoopback } from '../fixtures/loopback';
import { emulateFocusedPageForTests } from '../harness';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>): Promise<void> { const end = Date.now() + 10000; while (Date.now() < end) { if (await check()) return; await delay(25); } throw new Error('Editing fixture condition timed out'); }
const js = async <T>(frame: WebFrameMain | WebContents, code: string): Promise<T> => await frame.executeJavaScript(code) as T;
/** BUG-092: a web app that owns every editing shortcut, focused on an empty read-only field. */
const OWNER_PAGE = `<!doctype html><meta charset="utf-8"><title>Shortcut owner</title><input id="locked" readonly>
<script>window.seen=[];addEventListener('keydown',(e)=>{if(!e.ctrlKey&&!e.shiftKey)return;window.seen.push((e.ctrlKey?'Ctrl+':'')+(e.shiftKey?'Shift+':'')+e.keyCode);e.preventDefault()},true);window.ownsEditingKeys=true;</script>`;
export async function textEditingChecks(root: string, pass: (label: string) => void): Promise<void> {
  // Failsafe: cancel ALL clipboard keystrokes even if focus/dispatch regresses.
  // Native C++ clipboard calls are never allowed to run in this fixture process.
  let clipboardAvailable = true; // Includes an available text format whose value is empty.
  const pageOwnsKeys = new WeakSet<WebContents>();
  const menuEvents = new WeakMap<WebContents, number>(); // BUG-121: did Chromium raise the menu at all?
  const safety = (_event: Electron.Event, contents: WebContents): void => {
    // Chromium's canPaste otherwise consults the owner's unrelated real clipboard.
    // Only this availability flag is controlled for this fixture; native isEditable,
    // frame/focus/ownership and every other editing flag remain untouched.
    contents.prependListener('context-menu', (_menuEvent: Electron.Event, params: ContextMenuParams) => {
      menuEvents.set(contents, (menuEvents.get(contents) ?? 0) + 1);
      console.log('CHECK [fixture paste availability]', params.isEditable, params.editFlags.canPaste, clipboardAvailable);
      params.editFlags.canPaste = params.isEditable && clipboardAvailable;
    });
    contents.on('before-input-event', (event, input: Input) => {
      // Only the BUG-092 owner page is exempt: it cancels these keys itself on a read-only field.
      if (pageOwnsKeys.has(contents)) return;
      if (input.control && ['c','x','v','insert'].includes(input.key.toLowerCase()) || input.shift && ['insert','delete'].includes(input.key.toLowerCase())) event.preventDefault();
    });
    for (const action of ['copy','cut','paste','pasteAndMatchStyle'] as const)
      contents[action] = () => { throw new Error('Fixture refused native OS clipboard access'); };
    contents.copyImageAt = () => { throw new Error('Fixture refused native OS clipboard access'); };
  };
  app.on('web-contents-created', safety);
  let clipboard = ''; let rich = '';
  const pending: Promise<unknown>[] = []; const actions: EditAction[] = [];
  const imageCopies: { contents: WebContents; x: number; y: number }[] = [];
  const linkCopies: string[] = []; const linkedRequests: string[] = [];
  const printed: { owner: unknown; text: string }[] = [];
  type Shown = { items: MenuItemConstructorOptions[]; options: PopupOptions; closed: boolean };
  let shown: Shown | undefined;
  const backend: TextEditingBackend = {
    copyImage: (contents, x, y) => { imageCopies.push({ contents, x, y }); },
    copyText: (text) => { linkCopies.push(text); },
    readText: () => Promise.resolve(clipboard),
    printText: (owner, text) => { printed.push({ owner, text }); },
    execute: (contents, action) => {
      actions.push(action);
      const frame = contents.focusedFrame!;
      if (action === 'copy' || action === 'cut') pending.push(js<string>(frame, `(() => {
        const e = document.activeElement; const s = typeof e?.selectionStart === 'number' ? e.value.slice(e.selectionStart,e.selectionEnd) : String(getSelection());
        ${action === 'cut' ? "document.execCommand('delete');" : ''} return s; })()`).then((text) => { clipboard = text; rich = ''; }));
      else if (action === 'paste' || action === 'pasteAndMatchStyle') pending.push(js(frame,
        `document.execCommand(${JSON.stringify(action === 'paste' && rich ? 'insertHTML' : 'insertText')},false,${JSON.stringify(action === 'paste' && rich ? rich : clipboard)})`));
      else contents[action](); // Native select/undo/redo do not touch the clipboard.
    },
    present: (items, options) => {
      const menu = { items, options, closed: false }; shown = menu;
      return () => { menu.closed = true; options.callback?.(); };
    },
  };
  const drain = async (): Promise<void> => { await Promise.all(pending.splice(0)); await delay(30); };
  const click = async (label: string): Promise<void> => {
    const menu = shown!;
    // Submenu entries (More link options) are found too.
    const item = shown!.items.flatMap((entry) => [entry, ...((entry.submenu as MenuItemConstructorOptions[] | undefined) ?? [])]).find((item) => item.label === label)!;
    assert.ok(item, `${label} missing from menu: ${menu.items.map((entry) => entry.label).join(' | ')}`); assert.equal(item.enabled, true, label);
    (item.click as () => void)(); await drain(); menu.closed = true; menu.options.callback?.();
  };
  const shield = HorizonShield.fromLists([{ name: 'Editing fixture', text: '||ads.localhost^' }]);
  const status = { state: 'active' as const, lists: [], detail: 'Editing fixture' };
  const profile = createNormalProfile(shield, `persist:editing-${process.pid}`);
  // The real private-window route for links: a private shell opens the link as its launch address.
  const linkPrivate: { profile?: ReturnType<typeof createPrivateProfile>; browser?: BrowserShell } = {};
  const browser = new BrowserShell(root, profile, status, undefined, undefined, undefined, undefined, { editing: backend,
    openPrivate: async (input) => {
      linkPrivate.profile = createPrivateProfile(shield);
      linkPrivate.browser = new BrowserShell(root, linkPrivate.profile, status, undefined, undefined, undefined, undefined, { editing: backend });
      await linkPrivate.browser.open(input);
    } });
  // Owner request 2026-10-28: real image bytes for the page-menu Download image check.
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  const images = new Map([
    ['/img/cat.gif', { type: 'image/gif', bytes: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') }],
    ['/img/dot.png', { type: 'image/png', bytes: png }],
    ['/img/photo', { type: 'image/jpeg', bytes: nativeImage.createFromBuffer(png).toJPEG(90) }],
  ]);
  assert.ok(images.get('/img/photo')!.bytes.length > 0, 'fixture JPEG encodes');
  const imageRequests: string[] = [];
  const media = new FixtureServer(); await media.start();
  let port = 0;
  const origin = (host = 'site'): string => `http://${host}.localhost:${port}`;
  const server = http.createServer((request, response) => {
    if (request.url?.startsWith('/img/')) {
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
    if (request.url === '/links') {
      response.setHeader('content-type', 'text/html; charset=utf-8');
      response.end(`<!doctype html><meta charset="utf-8"><title>Link fixture</title><style>a,p{display:block;margin:12px;font-size:20px}</style>
        <a id="next" href="${origin()}/linked">Next page</a>
        <a id="mail" href="mailto:someone@example.com">Mail link</a><p id="plain">Plain text</p>
        <a id="pdf" href="${origin()}/linked.pdf">PDF link</a><a id="adlink" href="${origin('ads')}/linked">Ad link</a>`);
      return;
    }
    if (request.url === '/linked') {
      linkedRequests.push(`${request.headers.host?.split(':')[0]} ${request.headers.referer ?? 'no-referrer'}`);
      response.setHeader('content-type', 'text/html; charset=utf-8');
      // Reports whether audible playback could start without the user (Audio is King).
      response.end(`<!doctype html><meta charset="utf-8"><title>Linked page</title><audio src="${media.origin('cdn')}/tone.wav?t=link" loop preload="auto"></audio>
        <img src="${origin('cdn')}/img/dot.png" alt=""><img src="${origin('ads')}/img/dot.png" alt="">
        <script>document.querySelector('audio').play().then(() => { window.autoplay = 'played'; }, (error) => { window.autoplay = error.name; });</script>`);
      return;
    }
    if (request.url === '/linked.pdf') {
      linkedRequests.push(`${request.headers.host?.split(':')[0]} pdf`);
      response.writeHead(200, { 'content-type': 'application/pdf', 'cache-control': 'no-store' }); response.end(minimalPdf('Save link fixture')); return;
    }
    if (request.url === '/owner') { response.setHeader('content-type', 'text/html; charset=utf-8'); response.end(OWNER_PAGE); return; }
    if (request.url === '/doc.md') { response.writeHead(200, { 'content-type': 'text/markdown', 'content-disposition': 'attachment; filename="editing.md"' }); response.end('# Document selection\n\nClipboard fixture text.'); return; }
    response.setHeader('content-type', 'text/html; charset=utf-8');
    response.end(`<!doctype html><meta charset="utf-8"><title>Editing fixture</title><style>textarea,input,div[contenteditable]{display:block;width:360px;height:70px;margin:8px}p{margin:8px}</style>
      <textarea id="field">Initial field</textarea><input id="readonly" readonly value="Read only"><input disabled value="Disabled"><div id="rich" contenteditable>Rich field</div><p id="text">Selected page Ω text</p>
      ${request.url === '/frame' ? '' : `<iframe src="${origin('cdn')}/frame" width="450" height="300"></iframe>`}`);
  });
  port = await listenLoopback(server);
  let privateBrowser: BrowserShell | undefined; let privateProfile: ReturnType<typeof createPrivateProfile> | undefined;
  try {
    await browser.open(`${media.origin('site')}/media.html?t=editing`);
    const music = browser.tabs.active!;
    await wait(() => !music.contents.isLoading());
    await music.contents.executeJavaScript("window.editTicks=0; document.querySelector('audio').addEventListener('timeupdate',()=>window.editTicks++); document.querySelector('audio').play()", true);
    await wait(() => music.contents.isCurrentlyAudible());
    const page = browser.tabs.createTab(profile);
    page.contents.on('context-menu', (_event, params) => console.log('CHECK [editing context]', params.menuSourceType, params.frame?.url, params.frame === page.contents.focusedFrame, page.contents.isFocused()));
    await browser.tabs.navigate(page, `${origin()}/page`);
    await wait(() => !page.contents.isLoading() && page.contents.mainFrame.frames.length === 1);
    const frame = page.contents.mainFrame;
    const child = frame.frames[0]!;
    const focus = async (contents: WebContents, target: WebFrameMain, code: string): Promise<void> => {
      browser.window.show(); browser.window.focus(); contents.focus(); await emulateFocusedPageForTests(contents);
      await js(target, code); await wait(() => contents.focusedFrame === target && contents.isFocused());
    };
    const key = async (contents: WebContents, code: string, modifiers: ('control' | 'shift')[]): Promise<void> => {
      const count = actions.length;
      contents.sendInputEvent({ type: 'keyDown', keyCode: code, modifiers });
      contents.sendInputEvent({ type: 'keyUp', keyCode: code, modifiers });
      await delay(80); assert.equal(actions.length, count, 'the page and Chromium, never the app, own editing shortcuts (BUG-092)');
    };
    const menu = async (contents: WebContents, target?: WebFrameMain): Promise<Shown> => {
      shown = undefined;
      if (target && target !== contents.mainFrame) {
        // Electron sendInputEvent targets the main widget, even with a focused
        // OOPIF. Dispatch only a right-click to its own native target.
        const targets = await contents.debugger.sendCommand('Target.getTargets') as { targetInfos: { targetId: string; type: string; url: string }[] };
        const iframe = targets.targetInfos.find((info) => info.type === 'iframe' && info.url === target.url);
        assert.ok(iframe, 'cross-origin frame must have its own native target');
        const attached = await contents.debugger.sendCommand('Target.attachToTarget', { targetId: iframe.targetId, flatten: true }) as { sessionId: string };
        try {
          await contents.debugger.sendCommand('Input.dispatchMouseEvent', { type: 'mousePressed', x: 30, y: 30, button: 'right', buttons: 2, clickCount: 1 }, attached.sessionId);
          await contents.debugger.sendCommand('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 30, y: 30, button: 'right', buttons: 0, clickCount: 1 }, attached.sessionId);
        } finally { await contents.debugger.sendCommand('Target.detachFromTarget', { sessionId: attached.sessionId }); }
      } else {
        // BUG-121: a Shift+F10 sent while a new tab's focus settles can be lost before Chromium
        // raises any context-menu event. Resend once only then; a menu the app refused still fails.
        const events = menuEvents.get(contents) ?? 0;
        const shiftF10 = (): void => {
          contents.sendInputEvent({ type: 'keyDown', keyCode: 'F10', modifiers: ['shift'] });
          contents.sendInputEvent({ type: 'keyUp', keyCode: 'F10', modifiers: ['shift'] });
        };
        shiftF10();
        const end = Date.now() + 1500;
        while (Date.now() < end && (menuEvents.get(contents) ?? 0) === events) await delay(25);
        if ((menuEvents.get(contents) ?? 0) === events) {
          console.log('CHECK [BUG-121] no context-menu event 1500 ms after Shift+F10; resending once', contents.isFocused(), contents.focusedFrame === contents.mainFrame);
          shiftF10();
        }
      }
      await wait(() => shown !== undefined); return shown!;
    };
    const text = 'Line 1\nΩ 😀 שלום <tag>';
    await focus(page.contents, frame, `document.getElementById('field').value=${JSON.stringify(text)};document.getElementById('field').focus();document.getElementById('field').select()`);
    clipboardAvailable = false;
    await menu(page.contents);
    for (const label of ['Paste', 'Paste as plain text']) assert.equal(shown!.items.find((item) => item.label === label)?.enabled, false);
    clipboardAvailable = true;
    pass('BUG-100: simulated clipboard availability controls Paste without reading or changing the OS clipboard');
    await menu(page.contents); await click('Copy'); assert.equal(clipboard, text);

    await js(frame, "document.getElementById('field').value='';document.getElementById('field').focus()");
    await menu(page.contents); await click('Paste');
    assert.equal(await js(frame, "document.getElementById('field').value"), text);
    pass('native keyboard context menu and Copy/Paste route exact multiline Unicode through the main-only in-memory clipboard seam');

    const fieldValue = (): Promise<string> => js<string>(frame, "document.getElementById('field').value");
    await key(page.contents, 'A', ['control']);
    await wait(async () => await js<number>(frame, "(() => { const f = document.getElementById('field'); return f.selectionEnd - f.selectionStart; })()") === text.length);
    await menu(page.contents); await click('Cut');
    assert.equal(await fieldValue(), ''); assert.equal(clipboard, text);
    await key(page.contents, 'Z', ['control']); await wait(async () => await fieldValue() === text);
    await key(page.contents, 'Y', ['control']); await wait(async () => await fieldValue() === '');
    await key(page.contents, 'Z', ['control']); await wait(async () => await fieldValue() === text);
    await key(page.contents, 'Z', ['control', 'shift']); await wait(async () => await fieldValue() === '');
    pass('menu Cut plus Chromium-native Select all, Undo, Redo and Ctrl+Shift+Z preserve selection and surrounding text');

    clipboard = 'Rich Ω'; rich = '<b>Rich Ω</b>';
    await focus(page.contents, frame, "document.getElementById('rich').innerHTML='';document.getElementById('rich').focus()");
    await menu(page.contents); await click('Paste'); assert.equal(await js(frame, "document.querySelector('#rich b').textContent"), clipboard);
    await js(frame, "document.getElementById('rich').innerHTML='';document.getElementById('rich').focus()");
    await menu(page.contents); await click('Paste as plain text'); assert.equal(actions.at(-1), 'pasteAndMatchStyle');
    assert.equal(await js(frame, "document.getElementById('rich').textContent"), clipboard); assert.equal(await js(frame, "document.querySelector('#rich b')"), null);
    rich = ''; clipboard = 'x'.repeat(32768);
    await focus(page.contents, frame, "document.getElementById('field').value='';document.getElementById('field').focus()");
    await menu(page.contents); await click('Paste'); assert.equal((await js<string>(frame, "document.getElementById('field').value")).length, 32768);
    // A keyboard menu opens at the caret; keep it inside the scrolled 32 KiB field.
    await js(frame, "(() => { const f = document.getElementById('field'); f.setSelectionRange(0, 0); f.scrollTop = 0; f.focus(); })()");
    clipboard = ''; await menu(page.contents); await click('Paste'); assert.equal((await js<string>(frame, "document.getElementById('field').value")).length, 32768);
    pass('normal and explicit plain-text paste dispatch separately; empty and 32 KiB fixture clipboard values stay bounded and exact');

    await focus(page.contents, frame, "document.getElementById('readonly').focus();document.getElementById('readonly').select()");
    await menu(page.contents);
    for (const label of ['Cut','Paste','Paste as plain text']) assert.notEqual(shown!.items.find((item) => item.label === label)?.enabled, true);
    await click('Copy'); assert.equal(clipboard, 'Read only');
    await focus(page.contents, frame, "document.activeElement.blur();const r=document.createRange();r.selectNodeContents(document.getElementById('text'));getSelection().removeAllRanges();getSelection().addRange(r)");
    await menu(page.contents); assert.equal(shown!.items.some((item) => item.label === 'Paste'), false); await click('Copy');
    assert.equal(clipboard, 'Selected page Ω text');
    pass('real Chromium edit flags restrict read-only fields; ordinary selected page text copies without editable actions');

    // Owner request 2026-12-05: highlighted website text, right-click, Print selection.
    await focus(page.contents, frame, "document.activeElement.blur();{const range=document.createRange();range.selectNodeContents(document.getElementById('text'));getSelection().removeAllRanges();getSelection().addRange(range)}");
    const printMenu = await menu(page.contents);
    assert.deepEqual(printMenu.items.slice(-2).map((item) => item.label ?? item.type), ['separator', 'Print selection']);
    assert.ok(printMenu.items.every((item) => !item.label?.includes('Selected page')), 'selected text never becomes a label');
    await click('Print selection');
    assert.deepEqual(printed, [{ owner: browser.window, text: 'Selected page Ω text' }]);
    await focus(page.contents, frame, "document.getElementById('field').focus();document.getElementById('field').select()");
    assert.equal((await menu(page.contents)).items.some((item) => item.label?.startsWith('Print')), false, 'editable field');
    pass('Print selection is offered last for selected website text (not in fields) and hands exactly that text and this window to the print seam');

    // The real print page; a stub stands in for the Windows dialog only. Hostile markup must stay text.
    imageRequests.length = 0;
    const hostile = `<img src="${origin('cdn')}/img/beacon.png"><script>document.title='ran'</script><link rel="stylesheet" href="${origin('cdn')}/img/style.css">\nSecond line Ω`;
    const views = browser.window.contentView.children.length;
    let seen: { attached: boolean; own: boolean; persistent: boolean; title: string; data: boolean; pdf: string; second: string } | undefined;
    let printView: WebContents | undefined;
    const outcome = await printSelection(browser.window, hostile, async (contents) => {
      printView = contents;
      const second = await printSelection(browser.window, 'second', () => Promise.resolve('sent'));
      const pdf = await contents.printToPDF({});
      seen = { attached: browser.window.contentView.children.length === views + 1, own: contents.session !== profile.session,
        persistent: contents.session.isPersistent(), title: contents.getTitle(),
        data: contents.getURL().startsWith('data:text/html'), pdf: pdf.subarray(0, 5).toString('latin1'), second };
      return 'cancelled';
    });
    console.log('CHECK [print selection page]', outcome, seen);
    assert.equal(outcome, 'cancelled');
    assert.deepEqual(seen, { attached: true, own: true, persistent: false, title: 'Selection', data: true, pdf: '%PDF-', second: 'failed' });
    await wait(() => printView!.isDestroyed());
    assert.equal(browser.window.contentView.children.length, views);
    await delay(300); assert.equal(imageRequests.length, 0, 'nothing in the selection loads');
    pass('the print page renders hostile markup as inert text in its own non-persistent session: no script runs, nothing loads, one print per window, removed afterwards');

    await focus(page.contents, child, "document.getElementById('field').value='Cross origin';document.getElementById('field').focus();document.getElementById('field').select()");
    await menu(page.contents, child); assert.equal(shown!.options.frame, child); await click('Copy'); assert.equal(clipboard, 'Cross origin');
    await focus(browser.ui.webContents, browser.ui.webContents.mainFrame, "document.getElementById('address').value='';document.getElementById('address').focus()");
    await menu(browser.ui.webContents); await click('Paste'); assert.equal(await js(browser.ui.webContents, "document.getElementById('address').value"), 'Cross origin');
    pass('cross-origin focused fields and the address bar receive their own explicit edits without another frame or tab changing');

    await focus(page.contents, frame, "document.getElementById('field').focus();document.getElementById('field').select()");
    const stale = await menu(page.contents); const staleCopy = stale.items.find((item) => item.label === 'Copy')!;
    await browser.command({ action: 'activate', id: music.id }); assert.equal(stale.closed, true);
    const before = actions.length; (staleCopy.click as () => void)(); assert.equal(actions.length, before);
    await browser.command({ action: 'activate', id: page.id });
    await focus(page.contents, frame, "document.getElementById('field').focus()");
    const navigating = await menu(page.contents); const oldPaste = navigating.items.find((item) => item.label === 'Paste')!;
    await browser.tabs.navigate(page, `${origin()}/page`); (oldPaste.click as () => void)(); assert.equal(actions.length, before);
    assert.equal(navigating.closed, true);
    const closing = browser.tabs.createTab(profile);
    await browser.tabs.navigate(closing, `${origin()}/page`);
    await focus(closing.contents, closing.contents.mainFrame, "document.getElementById('field').focus();document.getElementById('field').select()");
    const closingMenu = await menu(closing.contents); const closedCopy = closingMenu.items.find((item) => item.label === 'Copy')!;
    await browser.tabs.closeTab(closing.id); (closedCopy.click as () => void)(); assert.equal(actions.length, before);
    assert.equal(closingMenu.closed, true);
    pass('switching tabs or navigating invalidates queued menu actions and never redirects edits to the new target');

    const owner = browser.tabs.createTab(profile); pageOwnsKeys.add(owner.contents);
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

    await browser.command({ action: 'navigate', input: `${origin()}/doc.md` });
    await wait(() => browser.state().tabs.some((tab) => tab.viewer?.status === 'ready'));
    const document = browser.tabs.active!;
    await wait(() => !document.contents.isLoading() && document.contents.getURL().startsWith('horizon-viewer:'));
    await focus(document.contents, document.contents.mainFrame, "document.body.tabIndex=-1;document.body.focus();const r=document.createRange();r.selectNodeContents(document.body);getSelection().removeAllRanges();getSelection().addRange(r)");
    console.log('CHECK [editing document]', await js(document.contents, '({selection:String(getSelection()),body:document.body.textContent.slice(0,120)})'));
    await menu(document.contents); await click('Copy'); assert.match(clipboard, /Document selection/);
    pass('selectable Markdown document text uses the same owned native editing route');

    await browser.command({ action: 'new-tab' });
    const ui = browser.ui.webContents;
    await focus(ui, ui.mainFrame, 'document.activeElement.blur();document.body.tabIndex=-1;document.body.focus()');
    await key(ui, 'A', ['control']);
    const selected = await js<string>(ui, 'String(getSelection())');
    assert.match(selected, /Room to explore/);
    assert.doesNotMatch(selected, /VOID HORIZON|New tab|Find \/ Zoom|Downloads|about:blank/);
    assert.equal((await menu(ui)).items.some((item) => item.label?.startsWith('Print')), false, 'browser UI text');
    await click('Copy'); assert.equal(clipboard, selected);
    await focus(ui, ui.mainFrame, "document.getElementById('address').value='Editable address Ω';document.getElementById('address').focus()");
    await js(ui, "document.getElementById('address').dispatchEvent(new Event('input',{bubbles:true}))");
    await key(ui, 'A', ['control']); await menu(ui); await click('Copy'); assert.equal(clipboard, 'Editable address Ω');
    await menu(ui); await click('Cut'); assert.equal(await js(ui, "document.getElementById('address').value"), '');
    await menu(ui); await click('Paste'); assert.equal(await js(ui, "document.getElementById('address').value"), 'Editable address Ω');
    pass('new-tab Select all excludes browser control labels while welcome text and address editing remain copyable');

    // Owner request 2026-11-29: address bar Paste and go. The link wraps across lines, as copied from an email.
    const pasteTab = browser.tabs.active!;
    const pasted = `${origin()}/page?pasted=1`;
    clipboard = ` ${origin()}/page?\r\n   pasted=1 \n`;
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

    privateProfile = createPrivateProfile(shield);
    privateBrowser = new BrowserShell(root, privateProfile, status, undefined, undefined, undefined, undefined, { editing: backend });
    await privateBrowser.open(`${origin()}/page`); privateBrowser.window.show(); privateBrowser.window.focus();
    const privateTab = privateBrowser.tabs.active!;
    await wait(() => !privateTab.contents.isLoading());
    await emulateFocusedPageForTests(privateTab.contents); privateTab.contents.focus();
    await js(privateTab.contents, "document.getElementById('field').focus();document.getElementById('field').select()");
    await menu(privateTab.contents); assert.equal(shown!.items[0]!.label, 'Private window: clipboard is shared with Windows');
    await click('Copy'); assert.equal(clipboard, 'Initial field');
    assert.equal(await js(privateTab.contents, "navigator.permissions.query({name:'clipboard-read'}).then(p=>p.state)"), 'denied');
    assert.equal(await js(privateTab.contents, 'typeof window.horizon'), 'undefined');
    const privateMenu = await menu(privateTab.contents); const retiredCopy = privateMenu.items.find((item) => item.label === 'Copy')!;
    const retiringActions = actions.length;
    const privateContents = [privateBrowser.ui.webContents, ...privateBrowser.tabs.all.map((tab) => tab.contents)];
    privateBrowser.window.destroy(); await wait(() => privateContents.every((contents) => contents.isDestroyed()));
    await disposePrivateProfile(privateProfile); privateProfile = undefined;
    assert.equal(privateMenu.closed, true); (retiredCopy.click as () => void)(); assert.equal(actions.length, retiringActions);
    pass('private menus disclose the shared clipboard; native permission checks still deny website reads and no page bridge appears');

    // Owner request 2026-10-28: right-clicked website images download and copy.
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

    // Owner request 2026-11-14: right-clicked links open in a background tab or a private window, or copy.
    const links = browser.tabs.createTab(profile);
    await browser.tabs.navigate(links, `${origin()}/links`);
    await wait(() => !links.contents.isLoading());
    await focus(links.contents, links.contents.mainFrame, 'document.activeElement.blur()');
    const linkMenu = async (id: string): Promise<Shown> => {
      shown = undefined;
      const [x, y] = await js<[number, number]>(links.contents, `(() => { const r = document.getElementById(${JSON.stringify(id)}).getBoundingClientRect(); return [Math.round(r.left + 8), Math.round(r.top + r.height / 2)]; })()`);
      links.contents.sendInputEvent({ type: 'mouseDown', x, y, button: 'right', clickCount: 1 });
      links.contents.sendInputEvent({ type: 'mouseUp', x, y, button: 'right', clickCount: 1 });
      await wait(() => shown !== undefined); return shown!;
    };
    const labels = (items: MenuItemConstructorOptions[]): string[] => items.map((item) => item.label ?? item.type ?? '');
    const submenu = (menu: Shown): MenuItemConstructorOptions[] => (menu.items.find((item) => item.label === 'More link options')?.submenu as MenuItemConstructorOptions[] | undefined) ?? [];
    const nextMenu = await linkMenu('next');
    assert.deepEqual(labels(nextMenu.items).slice(0, 3), ['Open link in new tab', 'More link options', 'separator']);
    assert.deepEqual(labels(submenu(nextMenu)), ['Open link in private window', 'Save link as...', 'Copy link address']);
    assert.ok([...nextMenu.items, ...submenu(nextMenu)].every((item) => !item.label?.includes('localhost')), 'link addresses never become menu labels');
    assert.equal(labels((await linkMenu('plain')).items).includes('Open link in new tab'), false);
    pass('a right-clicked link offers Open link in new tab, with private window, Save link as and Copy link address under More link options; text does not');

    const tabCount = browser.tabs.all.length; linkedRequests.length = 0; imageRequests.length = 0;
    await linkMenu('next'); await click('Open link in new tab');
    await wait(() => browser.tabs.all.length === tabCount + 1);
    const opened = browser.tabs.all.at(-1)!;
    await wait(async () => opened.contents.getURL() === `${origin()}/linked` && !opened.contents.isLoading()
      && imageRequests.includes('cdn.localhost/img/dot.png') && await js<string | undefined>(opened.contents, 'window.autoplay') !== undefined);
    // Top-level pages are documents: `||ads.localhost^` blocks the ad image, as on any other route.
    assert.equal(imageRequests.some((request) => request.startsWith('ads.localhost')), false, 'Shield blocks the ad image in the background tab');
    assert.equal(browser.tabs.active, links, 'the current page stays in front');
    assert.equal(links.contents.isFocused(), true, 'keys stay with the page in front'); assert.equal(opened.contents.isFocused(), false, 'the hidden tab never keeps focus');
    assert.equal(opened.contents.session, profile.session);
    assert.deepEqual(linkedRequests, ['site.localhost no-referrer']);
    assert.equal(await js(opened.contents, 'window.autoplay'), 'NotAllowedError'); assert.equal(opened.contents.isCurrentlyAudible(), false);
    // Control: an ordinary background tab of the same page does autoplay, so the fixture detects it.
    const control = browser.tabs.createTab(profile, { activate: false });
    await browser.tabs.navigate(control, `${origin()}/linked`);
    await wait(async () => !control.contents.isLoading() && await js<string | undefined>(control.contents, 'window.autoplay') !== undefined);
    assert.equal(await js(control.contents, 'window.autoplay'), 'played', 'control tab autoplays');
    await js(control.contents, "document.querySelector('audio').pause()"); await browser.tabs.closeTab(control.id);
    // The control tab took focus (it has no focus guard: test-only route); give the page its focus back.
    await focus(links.contents, links.contents.mainFrame, 'document.activeElement.blur()');
    pass('Open link in new tab loads the link in a background tab of the same profile without a referrer; the page stays in front with keyboard focus and the new tab cannot start sound by itself; Shield blocks its ad image from the first request while allowed content loads');

    await linkMenu('next'); await click('Copy link address');
    assert.deepEqual(linkCopies, [`${origin()}/linked`]);
    const mailMenu = await linkMenu('mail');
    assert.equal(mailMenu.items[0]!.enabled, false); assert.deepEqual(submenu(mailMenu).map((item) => item.enabled), [false, false, true]);
    await click('Copy link address'); assert.deepEqual(linkCopies, [`${origin()}/linked`, 'mailto:someone@example.com']);
    pass('Copy link address goes through the clipboard seam; a mailto: link can be copied but never opens a tab or window');

    // Owner request 2026-12-17: Save link as, as in Brave. Ask where to save is off in this profile, yet the
    // Windows Save As dialog asks for this one download. The dialog is stubbed; its owner and options are recorded.
    const saveCalls: { window: unknown; options: SaveDialogOptions }[] = []; const saveAnswers: SaveDialogReturnValue[] = [];
    const chosenFolder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'vh-save-link-')));
    const realSaveDialog = dialog.showSaveDialog.bind(dialog);
    dialog.showSaveDialog = (...args: unknown[]): Promise<SaveDialogReturnValue> => {
      saveCalls.push({ window: args.length > 1 ? args[0] : undefined, options: args.at(-1) as SaveDialogOptions });
      return Promise.resolve(saveAnswers.shift() ?? { canceled: true, filePath: '' });
    };
    try {
      const folder = profile.downloads.folder;
      const inFolder = (): string[] => fs.existsSync(folder) ? fs.readdirSync(folder).sort() : [];
      const settled = (count: number): boolean => { const last = downloads().at(-1); return downloads().length === count + 1 && last !== undefined && !last.active && !last.choosing && last.status !== 'progressing'; };
      assert.equal(profile.downloads.askWhereToSave, false);
      const before = inFolder(); const tabsBefore = browser.tabs.all.length;
      linkedRequests.length = 0; let count = downloads().length;
      saveAnswers.push({ canceled: false, filePath: path.join(chosenFolder, 'Saved link.html') });
      await linkMenu('next'); await click('Save link as...');
      await wait(() => settled(count));
      const savedLink = downloads().at(-1)!;
      console.log('CHECK [save link as]', saveCalls.map((call) => [call.options.title, path.basename(call.options.defaultPath ?? '')]), savedLink.status, savedLink.name, savedLink.detail);
      assert.equal(saveCalls.length, 1); assert.equal(saveCalls[0]!.window, browser.window); assert.equal(saveCalls[0]!.options.title, 'Save link as');
      assert.equal(path.dirname(saveCalls[0]!.options.defaultPath!), folder);
      assert.equal(savedLink.status, 'completed'); assert.equal(savedLink.path, path.join(chosenFolder, 'Saved link.html'));
      assert.match(fs.readFileSync(savedLink.path, 'utf8'), /<title>Linked page<\/title>/);
      assert.match(fs.readFileSync(`${savedLink.path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
      assert.deepEqual(linkedRequests, ['site.localhost no-referrer']);
      assert.deepEqual(inFolder(), before, 'nothing is left in the default folder');
      assert.equal(profile.downloads.askWhereToSave, false); assert.equal(browser.tabs.all.length, tabsBefore); assert.equal(browser.tabs.active, links);
      pass('Save link as asks with the owner-bound Save As dialog even with Ask off and saves the linked page there from one request without a referrer; the setting, the default folder and the tabs are unchanged');

      count = downloads().length;
      saveAnswers.push({ canceled: true, filePath: '' });
      await linkMenu('next'); await click('Save link as...');
      await wait(() => settled(count));
      assert.equal(downloads().at(-1)!.status, 'cancelled'); assert.equal(saveCalls.length, 2);
      assert.deepEqual(inFolder(), before); assert.deepEqual(fs.readdirSync(chosenFolder), ['Saved link.html']);
      // The request was used up: the same address from the same tab follows the profile's Ask setting (off) again.
      count = downloads().length;
      links.contents.downloadURL(`${origin()}/linked`);
      await wait(() => settled(count));
      const plainSave = downloads().at(-1)!;
      assert.equal(plainSave.status, 'completed'); assert.equal(path.dirname(plainSave.path), folder); assert.equal(saveCalls.length, 2);
      fs.rmSync(plainSave.path);
      pass('cancelling Save link as keeps nothing; the next download of the same address saves to the default folder without asking');

      count = downloads().length; linkedRequests.length = 0;
      saveAnswers.push({ canceled: false, filePath: path.join(chosenFolder, 'Saved.pdf') });
      await linkMenu('pdf'); await click('Save link as...');
      await wait(() => settled(count));
      const savedPdf = downloads().at(-1)!;
      console.log('CHECK [save link as pdf]', path.basename(saveCalls.at(-1)!.options.defaultPath ?? ''), savedPdf.status, savedPdf.detail);
      assert.equal(saveCalls.length, 3); assert.equal(savedPdf.status, 'completed');
      assert.deepEqual(fs.readFileSync(path.join(chosenFolder, 'Saved.pdf')), minimalPdf('Save link fixture'));
      assert.deepEqual(linkedRequests, ['site.localhost pdf']); assert.equal(browser.tabs.all.length, tabsBefore, 'no document viewer tab opens');
      pass('Save link as on a PDF link saves the PDF itself, byte-exact, instead of opening the document viewer');

      count = downloads().length; linkedRequests.length = 0; const callsBefore = saveCalls.length;
      await linkMenu('adlink'); await click('Save link as...'); await delay(1000);
      console.log('CHECK [blocked save link as]', downloads().slice(count).map((record) => [record.status, record.detail]), saveCalls.length - callsBefore);
      assert.deepEqual(linkedRequests, []); assert.equal(saveCalls.length, callsBefore, 'no Save As dialog for a refused request (BUG-153)');
      assert.deepEqual(downloads().slice(count).map((record) => record.status), ['interrupted']);
      assert.deepEqual(inFolder(), before); assert.deepEqual(fs.readdirSync(chosenFolder).sort(), ['Saved link.html', 'Saved.pdf']);
      pass('Horizon Shield blocks Save link as for a blocked address: no Save As dialog, nothing reaches the server and nothing is saved');
    } finally {
      dialog.showSaveDialog = realSaveDialog; fs.rmSync(chosenFolder, { recursive: true, force: true });
    }

    await browser.tabs.closeTab(opened.id);

    linkedRequests.length = 0; const beforePrivate = browser.tabs.all.length;
    await linkMenu('next'); await click('Open link in private window');
    const linkedPrivate = (): Tab | undefined => linkPrivate.browser?.tabs.active;
    await wait(() => { const tab = linkedPrivate(); return tab !== undefined && tab.contents.getURL() === `${origin()}/linked` && !tab.contents.isLoading(); });
    const privateLinked = linkedPrivate()!;
    await js(privateLinked.contents, "document.querySelector('audio').pause()");
    assert.equal(privateLinked.contents.session, linkPrivate.profile!.session); assert.notEqual(privateLinked.contents.session, profile.session);
    assert.equal(privateLinked.contents.session.isPersistent(), false);
    assert.equal(browser.tabs.all.length, beforePrivate); assert.deepEqual(linkedRequests, ['site.localhost no-referrer']);
    const linkPrivateContents = [linkPrivate.browser!.ui.webContents, ...linkPrivate.browser!.tabs.all.map((tab) => tab.contents)];
    linkPrivate.browser!.window.destroy(); await wait(() => linkPrivateContents.every((contents) => contents.isDestroyed()));
    await disposePrivateProfile(linkPrivate.profile!); linkPrivate.profile = undefined;
    await browser.tabs.closeTab(links.id);
    pass('Open link in private window opens the link in a new private window with its own non-persistent session; the normal window gains no tab');

    const ticks = await js<number>(music.contents, 'window.editTicks'); await delay(350);
    assert.ok(await js<number>(music.contents, 'window.editTicks') > ticks); assert.equal(music.contents.isCurrentlyAudible(), true);
    assert.equal(await js(music.contents, "document.querySelector('audio').paused"), false);
    pass('started audio advances through all text editing, menus, navigation and private-window disposal');
  } finally {
    if (privateBrowser && !privateBrowser.window.isDestroyed()) privateBrowser.window.destroy();
    if (linkPrivate.browser && !linkPrivate.browser.window.isDestroyed()) linkPrivate.browser.window.destroy();
    if (linkPrivate.profile) { await wait(() => linkPrivate.browser!.tabs.all.every((tab) => tab.contents.isDestroyed())); await disposePrivateProfile(linkPrivate.profile); }
    if (!browser.window.isDestroyed()) browser.window.destroy();
    if (privateProfile) { await wait(() => privateBrowser!.tabs.all.every((tab) => tab.contents.isDestroyed())); await disposePrivateProfile(privateProfile); }
    app.off('web-contents-created', safety);
    server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve())); await media.stop();
  }
}
