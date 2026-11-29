/**
 * Real Windows clipboard through Chromium's native editing (owner-approved 2026-10-19).
 * run.ts backs the owner's clipboard up before this runs and restores it afterwards.
 * Every copy first writes a sentinel so a stale clipboard can never pass a check.
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import http from 'node:http';
import { clipboard, ClipboardItem, type MenuItemConstructorOptions, type PopupOptions, type WebContents, type WebFrameMain } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { nativeTextEditingBackend, type TextEditingBackend } from '../../src/main/text-editing';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { FixtureServer } from '../fixtures/server';
import { listenLoopback } from '../fixtures/loopback';
import { emulateFocusedPageForTests } from '../harness';
import { within } from './guard';

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>, label: string): Promise<void> {
  const end = Date.now() + 10000;
  while (Date.now() < end) { if (await check()) return; await delay(25); }
  throw new Error(`Clipboard fixture timed out: ${label}`);
}
const js = async <T>(target: WebFrameMain | WebContents, code: string): Promise<T> => await target.executeJavaScript(code) as T;
/** Windows stores CRLF; Chromium and PowerShell may return either form. */
const lf = (value: string): string => value.replace(/\r\n/g, '\n');
const SENTINEL = 'VOID HORIZON clipboard sentinel';
const UNICODE = 'Line 1\nΩ \u{1F600} שלום <tag> & "quotes"';
const FROM_POWERSHELL = 'From PowerShell éè ✓';

/** A separate Windows process, standing in for an external editor. */
function powershell(command: string, env: Record<string, string> = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command],
      { env: { ...process.env, ...env }, encoding: 'utf8', timeout: 20000, windowsHide: true },
      (error, stdout) => { if (error) reject(new Error(`PowerShell clipboard helper failed: ${error.message}`)); else resolve(stdout); });
  });
}
const externalRead = async (): Promise<string> =>
  lf(await powershell('[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; $t = Get-Clipboard -Raw; if ($null -ne $t) { [Console]::Out.Write($t) }'));
const externalWrite = async (value: string): Promise<void> => { await powershell('Set-Clipboard -Value $env:VH_CLIPBOARD_TEXT', { VH_CLIPBOARD_TEXT: value }); };
const readText = async (): Promise<string> => lf(await within(clipboard.readText(), 5000, 'clipboard readText'));

export async function clipboardChecks(root: string, pass: (label: string) => void): Promise<void> {
  const shown: { items: MenuItemConstructorOptions[]; options: PopupOptions }[] = [];
  // Production backend (real WebContents edit commands and clipboard writes); only the menu popup is a seam.
  const backend: TextEditingBackend = {
    ...nativeTextEditingBackend,
    present: (items, options) => { shown.push({ items, options }); return () => options.callback?.(); },
  };
  const shield = HorizonShield.fromLists([{ name: 'Clipboard fixture', text: '||ads.localhost^' }]);
  const status = { state: 'active' as const, lists: [], detail: 'Clipboard fixture' };
  const profile = createNormalProfile(shield, `persist:clipboard-${process.pid}`);
  const browser = new BrowserShell(root, profile, status, undefined, undefined, undefined, undefined, { editing: backend });
  const media = new FixtureServer(); await media.start();
  let port = 0;
  const origin = (host = 'site'): string => `http://${host}.localhost:${port}`;
  const server = http.createServer((request, response) => {
    response.setHeader('content-type', 'text/html; charset=utf-8');
    if (request.url === '/frame') { response.end('<!doctype html><meta charset="utf-8"><textarea id="field"></textarea>'); return; }
    response.end(`<!doctype html><meta charset="utf-8"><title>Clipboard fixture</title>
      <style>textarea,input,div[contenteditable]{display:block;width:360px;height:60px;margin:6px}</style>
      <textarea id="field"></textarea><input id="readonly" readonly value="Read only"><div id="rich" contenteditable></div>
      <p id="custom">Selected source text</p>
      <p><a id="link" href="${origin()}/linked?q=Ω x">Link to copy</a></p>
      <script>document.getElementById('custom').addEventListener('copy', (e) => { e.clipboardData.setData('text/plain', 'Site-provided text'); e.preventDefault(); });</script>
      <iframe src="${origin('cdn')}/frame" width="420" height="120"></iframe>`);
  });
  port = await listenLoopback(server);
  let privateBrowser: BrowserShell | undefined; let privateProfile: ReturnType<typeof createPrivateProfile> | undefined;
  const focus = async (contents: WebContents, target: WebFrameMain, code: string): Promise<void> => {
    browser.window.show(); browser.window.focus(); contents.focus(); await emulateFocusedPageForTests(contents);
    await js(target, `{ ${code} }`); // Block scope: repeated const names never collide.
    await wait(async () => contents.focusedFrame === target && contents.isFocused() && await js<boolean>(target, 'document.hasFocus()'), 'focus');
    await delay(150); // Native focus settles after the DOM reports it.
  };
  const key = async (contents: WebContents, code: string, modifiers: ('control' | 'shift')[]): Promise<void> => {
    contents.sendInputEvent({ type: 'keyDown', keyCode: code, modifiers });
    contents.sendInputEvent({ type: 'keyUp', keyCode: code, modifiers });
    await delay(100);
  };
  /** sendInputEvent always reaches the top widget; a focused OOPIF needs its own native target. */
  const frameKey = async (contents: WebContents, target: WebFrameMain, key: string, vk: number, modifiers: number): Promise<void> => {
    const targets = await contents.debugger.sendCommand('Target.getTargets') as { targetInfos: { targetId: string; type: string; url: string }[] };
    const iframe = targets.targetInfos.find((info) => info.type === 'iframe' && info.url === target.url);
    assert.ok(iframe, 'cross-origin frame must have its own native target');
    const { sessionId } = await contents.debugger.sendCommand('Target.attachToTarget', { targetId: iframe.targetId, flatten: true }) as { sessionId: string };
    try {
      const event = { modifiers, key, code: `Key${key.toUpperCase()}`, windowsVirtualKeyCode: vk };
      await contents.debugger.sendCommand('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...event }, sessionId);
      await contents.debugger.sendCommand('Input.dispatchKeyEvent', { type: 'keyUp', ...event }, sessionId);
    } finally { await contents.debugger.sendCommand('Target.detachFromTarget', { sessionId }); }
    await delay(100);
  };
  const sentinel = async (): Promise<void> => { await within(clipboard.writeText(SENTINEL), 5000, 'sentinel'); assert.equal(await readText(), SENTINEL); };
  const copied = async (expected: string): Promise<void> => { await wait(async () => await readText() === lf(expected), `clipboard = ${JSON.stringify(expected.slice(0, 20))}`); };
  const menu = async (contents: WebContents, label: string): Promise<void> => {
    const count = shown.length;
    contents.sendInputEvent({ type: 'keyDown', keyCode: 'F10', modifiers: ['shift'] });
    contents.sendInputEvent({ type: 'keyUp', keyCode: 'F10', modifiers: ['shift'] });
    await wait(() => shown.length > count, 'context menu');
    const menuShown = shown.at(-1)!;
    const item = menuShown.items.find((entry) => entry.label === label);
    assert.ok(item, `${label} missing from menu`); assert.equal(item.enabled, true, label);
    (item.click as () => void)(); menuShown.options.callback?.();
  };
  try {
    await browser.open(`${media.origin('site')}/media.html?t=clipboard`);
    const music = browser.tabs.active!;
    await wait(() => !music.contents.isLoading(), 'media load');
    await music.contents.executeJavaScript("window.clipTicks=0; document.querySelector('audio').addEventListener('timeupdate',()=>window.clipTicks++); document.querySelector('audio').play()", true);
    await wait(() => music.contents.isCurrentlyAudible(), 'audio');
    const page = browser.tabs.createTab(profile);
    await browser.tabs.navigate(page, `${origin()}/page`);
    await wait(() => !page.contents.isLoading() && page.contents.mainFrame.frames.length === 1, 'page load');
    const frame = page.contents.mainFrame;
    const child = frame.frames[0]!;
    const field = (): Promise<string> => js<string>(frame, "document.getElementById('field').value").then(lf);

    await focus(page.contents, frame, `document.getElementById('field').value=${JSON.stringify(UNICODE)};document.getElementById('field').focus();document.getElementById('field').select()`);
    await sentinel(); await key(page.contents, 'C', ['control']); await copied(UNICODE);
    assert.equal(await externalRead(), UNICODE);
    pass('Ctrl+C writes exact multiline Unicode to the Windows clipboard; a separate PowerShell process reads it back');

    await externalWrite(FROM_POWERSHELL); assert.equal(await readText(), FROM_POWERSHELL);
    await focus(page.contents, frame, "document.getElementById('field').value='';document.getElementById('field').focus()");
    await key(page.contents, 'V', ['control']); await wait(async () => await field() === FROM_POWERSHELL, 'Ctrl+V');
    pass('text set by a separate Windows process pastes into a website field with Ctrl+V');

    await key(page.contents, 'A', ['control']); await sentinel();
    await key(page.contents, 'X', ['control']); await copied(FROM_POWERSHELL); await wait(async () => await field() === '', 'Ctrl+X');
    await key(page.contents, 'Insert', ['shift']); await wait(async () => await field() === FROM_POWERSHELL, 'Shift+Insert');
    await key(page.contents, 'A', ['control']); await sentinel();
    await key(page.contents, 'Insert', ['control']); await copied(FROM_POWERSHELL);
    await sentinel(); await key(page.contents, 'A', ['control']);
    await key(page.contents, 'Delete', ['shift']); await copied(FROM_POWERSHELL); await wait(async () => await field() === '', 'Shift+Delete');
    pass('Ctrl+X, Shift+Insert, Ctrl+Insert and Shift+Delete cut, paste and copy through the real clipboard');

    await within(clipboard.write([new ClipboardItem({ 'text/html': '<b>Bold Ω</b>', 'text/plain': 'Bold Ω' })]), 5000, 'rich write');
    await focus(page.contents, frame, "document.getElementById('rich').innerHTML='';document.getElementById('rich').focus()");
    await key(page.contents, 'V', ['control']);
    await wait(async () => await js(frame, "document.querySelector('#rich b')?.textContent ?? ''") === 'Bold Ω', 'rich Ctrl+V');
    await js(frame, "document.getElementById('rich').innerHTML='';document.getElementById('rich').focus()");
    await key(page.contents, 'V', ['control', 'shift']);
    await wait(async () => await js(frame, "document.getElementById('rich').textContent") === 'Bold Ω', 'Ctrl+Shift+V');
    assert.equal(await js(frame, "document.querySelector('#rich b')"), null);
    pass('Ctrl+V keeps rich HTML formatting; Ctrl+Shift+V pastes the same clipboard as plain text');

    await focus(page.contents, frame, "const r=document.getElementById('rich'); r.innerHTML='<b>Rich copy</b> plain'; r.focus(); const g=document.createRange(); g.selectNodeContents(r); getSelection().removeAllRanges(); getSelection().addRange(g)");
    await sentinel(); await key(page.contents, 'C', ['control']); await copied('Rich copy plain');
    const [item] = await within(clipboard.read(), 5000, 'rich read');
    assert.ok(item, 'clipboard item'); assert.ok(item.types.includes('text/html'), 'rich copy must offer HTML');
    const html = await item.getType('text/html'); assert.ok(html instanceof Blob);
    assert.match(await html.text(), /<b[^>]*>Rich copy<\/b>/);
    pass('copying formatted page text offers both HTML and plain-text formats to other apps');

    await focus(page.contents, frame, "document.getElementById('readonly').focus();document.getElementById('readonly').select()");
    await sentinel(); await menu(page.contents, 'Copy'); await copied('Read only');
    await focus(page.contents, frame, "document.getElementById('field').value='';document.getElementById('field').focus()");
    await menu(page.contents, 'Paste as plain text'); await wait(async () => await field() === 'Read only', 'menu paste');
    pass('context-menu Copy and Paste as plain text use the real clipboard through production edit commands');

    await focus(page.contents, frame, "document.activeElement.blur();const g=document.createRange();g.selectNodeContents(document.getElementById('custom'));getSelection().removeAllRanges();getSelection().addRange(g)");
    await sentinel(); await key(page.contents, 'C', ['control']); await copied('Site-provided text');
    pass("a website's own copy handler still decides the copied text, as in Chrome");

    await focus(page.contents, child, "document.getElementById('field').value='Cross origin ß';document.getElementById('field').focus();document.getElementById('field').select()");
    // Focus emulation (harness) already attached the debugger; keep it attached.
    await sentinel(); await frameKey(page.contents, child, 'c', 67, 2); await copied('Cross origin ß');
    await focus(page.contents, frame, "document.getElementById('field').value='';document.getElementById('field').focus()");
    await key(page.contents, 'V', ['control']); await wait(async () => await field() === 'Cross origin ß', 'paste from child');
    pass('a focused cross-origin frame copies to the clipboard and its text pastes into the top page');

    const ui = browser.ui.webContents;
    const address = (): Promise<string> => js<string>(ui, "document.getElementById('address').value");
    await focus(ui, ui.mainFrame, "document.getElementById('address').value='Address Ω text';document.getElementById('address').focus()");
    await js(ui, "document.getElementById('address').dispatchEvent(new Event('input',{bubbles:true}))");
    await key(ui, 'A', ['control']); await sentinel(); await key(ui, 'C', ['control']); await copied('Address Ω text');
    await js(ui, "document.getElementById('address').value='';document.getElementById('address').dispatchEvent(new Event('input',{bubbles:true}))");
    await key(ui, 'V', ['control']); await wait(async () => await address() === 'Address Ω text', 'address paste');
    await js(ui, "document.getElementById('address').value='';document.getElementById('address').blur()");
    pass('the address bar copies and pastes through the real clipboard');

    // Owner request 2026-11-14: Copy link address writes the link's exact address.
    await focus(page.contents, frame, 'document.activeElement.blur()');
    const [lx, ly] = await js<[number, number]>(frame, "(() => { const r = document.getElementById('link').getBoundingClientRect(); return [Math.round(r.left + 8), Math.round(r.top + r.height / 2)]; })()");
    await sentinel(); const menus = shown.length;
    page.contents.sendInputEvent({ type: 'mouseDown', x: lx, y: ly, button: 'right', clickCount: 1 });
    page.contents.sendInputEvent({ type: 'mouseUp', x: lx, y: ly, button: 'right', clickCount: 1 });
    await wait(() => shown.length > menus, 'link menu');
    const linkMenu = shown.at(-1)!;
    const copyLink = linkMenu.items.flatMap((entry) => [entry, ...((entry.submenu as MenuItemConstructorOptions[] | undefined) ?? [])]).find((entry) => entry.label === 'Copy link address');
    assert.ok(copyLink?.enabled, 'Copy link address missing or disabled'); (copyLink.click as () => void)(); linkMenu.options.callback?.();
    const linkAddress = `${origin()}/linked?q=%CE%A9%20x`;
    await copied(linkAddress); assert.equal(await externalRead(), linkAddress);
    pass('Copy link address writes the exact encoded link address to the Windows clipboard; a separate PowerShell process reads it back');

    // Owner request 2026-11-29: address bar Paste and go reads the real clipboard as plain text.
    const goTab = browser.tabs.createTab(profile);
    await wait(() => browser.tabs.active === goTab, 'Paste and go tab');
    const goAddress = `${origin()}/page?go=%CE%A9`;
    await externalWrite(goAddress);
    await focus(ui, ui.mainFrame, "document.getElementById('address').value='';document.getElementById('address').focus()");
    await menu(ui, 'Paste and go');
    await wait(() => goTab.contents.getURL() === goAddress && !goTab.contents.isLoading(), 'Paste and go navigation');
    assert.equal(await externalRead(), goAddress, 'Paste and go leaves the clipboard as it was');
    await browser.tabs.closeTab(goTab.id);
    pass('address bar Paste and go opens a link copied by a separate Windows process; the clipboard keeps it');

    privateProfile = createPrivateProfile(shield);
    privateBrowser = new BrowserShell(root, privateProfile, status, undefined, undefined, undefined, undefined, { editing: backend });
    await privateBrowser.open(`${origin()}/page`); privateBrowser.window.show(); privateBrowser.window.focus();
    const privateTab = privateBrowser.tabs.active!;
    await wait(() => !privateTab.contents.isLoading(), 'private load');
    await emulateFocusedPageForTests(privateTab.contents); privateTab.contents.focus();
    await js(privateTab.contents, "document.getElementById('field').value='Private copy';document.getElementById('field').focus();document.getElementById('field').select()");
    await wait(async () => privateTab.contents.isFocused() && await js<boolean>(privateTab.contents, 'document.hasFocus()'), 'private focus'); await delay(150);
    await sentinel(); await key(privateTab.contents, 'C', ['control']); await copied('Private copy');
    assert.notEqual(await js(privateTab.contents, "navigator.clipboard.readText().then(() => 'read', (error) => error.name)"), 'read');
    const privateContents = [privateBrowser.ui.webContents, ...privateBrowser.tabs.all.map((tab) => tab.contents)];
    privateBrowser.window.destroy(); await wait(() => privateContents.every((contents) => contents.isDestroyed()), 'private teardown');
    await disposePrivateProfile(privateProfile); privateProfile = undefined;
    pass('private-window copies use the shared Windows clipboard as disclosed; websites still cannot read it through the API');

    const ticks = await js<number>(music.contents, 'window.clipTicks'); await delay(350);
    assert.ok(await js<number>(music.contents, 'window.clipTicks') > ticks); assert.equal(music.contents.isCurrentlyAudible(), true);
    pass('started audio keeps advancing through every clipboard operation');
  } finally {
    if (privateBrowser && !privateBrowser.window.isDestroyed()) privateBrowser.window.destroy();
    if (privateProfile) await disposePrivateProfile(privateProfile);
    if (!browser.window.isDestroyed()) browser.window.destroy();
    server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve())); await media.stop();
  }
}
