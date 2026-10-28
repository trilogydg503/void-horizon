/** Real isolated Windows Electron input and bookmark lookup. No OS clipboard or owner profile. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, WebContentsView, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { BookmarkStore, BOOKMARKS_FILE } from '../../src/main/bookmarks';
import { HistoryStore } from '../../src/main/history';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { isWebsiteTab, WEBSITE_WEB_PREFERENCES } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { trustedUiSender } from '../../src/main/ui-ipc';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { disableNativeOcclusionForTests, emulateFocusedPageForTests } from '../harness';
import { captureArtifact } from '../capture';
import type { AddressCompletion, BrowserCommand, BrowserState } from '../../src/shared/browser';

const ROOT = path.join(__dirname, '../../..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-autocomplete-'));
app.setPath('userData', path.join(temporary, 'profile'));
app.setPath('downloads', path.join(temporary, 'downloads'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
const results: string[] = [];
let stage = 'startup';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 10000;
  while (Date.now() < end) { if (await check()) return; await delay(25); }
  throw new Error(`Timed out: ${stage}`);
}
const js = async <T>(contents: WebContents, code: string): Promise<T> => await contents.executeJavaScript(code) as T;
function pass(label: string): void { results.push(label); console.log(`PASS [autocomplete] ${label}`); stage = label; }

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start();
  const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);
  const profile = createNormalProfile(shield, `persist:autocomplete-${process.pid}`);
  const directory = path.join(temporary, 'library');
  const library = { bookmarks: BookmarkStore.open(directory), history: HistoryStore.open(directory) };
  library.bookmarks.toggle('https://www.youtube.com/', 'YouTube');
  for (let i = 0; i < 205; i++) library.bookmarks.toggle(`https://filler${i}.example/`, 'Filler');
  const target = `${fixture.origin('site')}/basic.html?t=complete`;
  library.bookmarks.toggle(target, '<img src=x onerror=alert(1)>');
  const status = { state: 'active' as const, lists: [], detail: '' };
  const shell = new BrowserShell(ROOT, profile, status, undefined, undefined, library);
  const ui = shell.ui.webContents;
  const command = (payload: BrowserCommand): Promise<BrowserState> => js(ui, `window.horizon.command(${JSON.stringify(payload)})`);
  const field = async (): Promise<{ value: string; start: number; end: number }> => js(ui,
    "(() => { const a=document.getElementById('address'); return {value:a.value,start:a.selectionStart,end:a.selectionEnd}; })()");
  const key = async (keyCode: string, modifiers: ('control' | 'shift')[] = []): Promise<void> => {
    ui.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
    if (keyCode === 'Return') ui.sendInputEvent({ type: 'char', keyCode: '\r', modifiers });
    ui.sendInputEvent({ type: 'keyUp', keyCode, modifiers }); await delay(60);
  };
  const clear = async (): Promise<void> => {
    await js(ui, "{ const a=document.getElementById('address'); a.focus(); a.value=''; a.dispatchEvent(new Event('input')); }");
  };
  const type = async (text: string): Promise<void> => {
    for (const char of text) { ui.sendInputEvent({ type: 'char', keyCode: char }); await delay(40); }
  };
  let privateShell: BrowserShell | undefined;
  let privateProfile: ReturnType<typeof createPrivateProfile> | undefined;
  try {
    await shell.open(`${fixture.origin('site')}/media.html?t=completion-audio`);
    await emulateFocusedPageForTests(ui);
    const music = shell.tabs.active!;
    await wait(() => !music.contents.isLoading());
    await music.contents.executeJavaScript("window.kept='yes'; document.querySelector('audio').play()", true);
    await wait(() => music.contents.isCurrentlyAudible());
    const beforeTime = await js<number>(music.contents, "document.querySelector('audio').currentTime");
    const beforeRequests = fixture.observed.length;
    const bookmarkBytes = fs.readFileSync(path.join(directory, BOOKMARKS_FILE));
    assert.equal(shell.state().library.bookmarks.length, 0, 'panel is closed');
    await clear(); await type('you');
    await wait(async () => (await field()).value === 'youtube.com');
    assert.deepEqual(await field(), { value: 'youtube.com', start: 3, end: 11 });
    await delay(200);
    assert.equal(fixture.observed.length, beforeRequests, 'typing sends no fixture requests');
    assert.equal(await js(ui, "document.getElementById('real-url').textContent"), music.contents.getURL());
    assert.equal(await js(music.contents, 'window.kept'), 'yes');
    assert.ok(await js<number>(music.contents, "document.querySelector('audio').currentTime") > beforeTime);
    assert.equal(music.contents.isCurrentlyAudible(), true);
    assert.deepEqual(fs.readFileSync(path.join(directory, BOOKMARKS_FILE)), bookmarkBytes);
    pass('typing selects a bookmark suffix with the panel closed, zero requests or writes, real URL and advancing audio retained');
    await captureArtifact(ui, path.join(ROOT, 'test-results/autocomplete-inline.png'));

    await type('r'); assert.equal((await field()).value, 'your', 'typing replaces the selected suffix');
    await clear(); await type('you'); await key('Backspace');
    assert.equal((await field()).value, 'you', 'delete removes the suffix and does not reinsert it');
    await key('Backspace'); assert.equal((await field()).value, 'yo');
    await clear(); await type('you'); await key('Escape');
    assert.equal((await field()).value, 'you');
    await key('Escape'); assert.equal((await field()).value, music.contents.getURL());
    pass('typing over, Backspace and first/second Escape preserve normal editing');

    await clear(); await type('you'); await key('Right');
    assert.deepEqual(await field(), { value: 'youtube.com', start: 11, end: 11 });
    await type('/'); assert.equal((await field()).value, 'youtube.com/');
    await clear(); await type('you'); await key('Tab');
    assert.deepEqual(await field(), { value: 'youtube.com', start: 11, end: 11 });
    assert.equal(await js(ui, "document.activeElement === document.getElementById('address')"), false);
    await command({ action: 'new-tab' }); await wait(async () => (await field()).value === '');
    await command({ action: 'activate', id: music.id });
    await wait(async () => (await field()).value === 'https://www.youtube.com/');
    pass('Right/Tab accept, retain focus traversal, and keep the exact accepted destination across tab switches');

    await clear();
    await js(ui, "{ const a=document.getElementById('address'); a.value='you'; a.dispatchEvent(new InputEvent('input',{inputType:'insertFromPaste'})); }");
    await delay(100); assert.equal((await field()).value, 'you');
    await js(ui, "{ const a=document.getElementById('address'); a.dispatchEvent(new CompositionEvent('compositionstart')); a.dispatchEvent(new InputEvent('input',{inputType:'insertText',isComposing:true})); }");
    await delay(100); assert.equal((await field()).value, 'you');
    await js(ui, "document.getElementById('address').dispatchEvent(new CompositionEvent('compositionend'))");
    await js(ui, "{ const a=document.getElementById('address'); a.value='yo'; a.dispatchEvent(new InputEvent('input',{inputType:'historyUndo'})); }");
    await delay(100); assert.equal((await field()).value, 'yo');
    await js(ui, "{ const a=document.getElementById('address'); a.value='you'; a.setSelectionRange(1,1); a.dispatchEvent(new InputEvent('input',{inputType:'insertText'})); }");
    await delay(100); assert.deepEqual(await field(), { value: 'you', start: 1, end: 1 });
    pass('paste, composition, undo input and edits in the middle never trigger completion');

    await clear(); await type('you');
    await command({ action: 'new-tab' });
    await wait(async () => (await field()).value === '');
    await command({ action: 'activate', id: music.id });
    await wait(async () => (await field()).value === 'you');
    assert.equal(music.contents.isCurrentlyAudible(), true);
    pass('tab switches keep only the typed draft and never carry a prediction to another tab');

    const lookup = (input: unknown): Promise<AddressCompletion | null> => js(ui, `window.horizon.completeAddress(${JSON.stringify(input)})`);
    assert.equal((await lookup('you'))?.url, 'https://www.youtube.com/');
    const youtube = library.bookmarks.list().find((item) => item.url.includes('youtube'))!;
    library.bookmarks.remove(youtube.id);
    assert.equal(await lookup('you'), null);
    library.bookmarks.toggle('https://www.youtube.com/', 'YouTube');
    assert.equal((await lookup('you'))?.url, 'https://www.youtube.com/');
    assert.equal((await lookup('site.local'))?.url, target);
    for (const input of [[], {}, 7, 'x'.repeat(2049), 'you\n']) await assert.rejects(lookup(input));
    const probe = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: profile.session, preload: path.join(ROOT, 'out/src/main/ui-preload.js') } });
    try {
      await probe.webContents.loadURL(`${fixture.origin('site')}/frame.html?t=completion-ipc`);
      assert.equal(await js(probe.webContents, "window.horizon.completeAddress('you').then(()=>false,()=>true)"), true);
      assert.equal(trustedUiSender({ sender: ui, senderFrame: probe.webContents.mainFrame }), false);
      assert.equal(await js(music.contents, 'typeof window.horizon'), 'undefined');
    } finally { probe.webContents.close(); }
    pass('lookup sees additions/removals and older bookmarks; malformed IPC and website senders are refused');

    await command({ action: 'new-tab' });
    await wait(async () => (await field()).value === '');
    await clear(); await type('site.local');
    await wait(async () => (await field()).value === target.slice('http://'.length));
    await key('Return');
    await wait(() => shell.tabs.active!.contents.getURL() === target && !shell.tabs.active!.contents.isLoading());
    assert.equal(fixture.seen('complete', 'site').filter((request) => request.path === '/basic.html').length, 1);
    assert.equal(fixture.seen('complete', 'ads').length + fixture.seen('complete', 'tracker').length, 0);
    assert.ok(fixture.seen('complete', 'cdn').length > 0);
    assert.equal(await js(shell.tabs.active!.contents, "getComputedStyle(document.getElementById('ad-banner')).display"), 'none');
    assert.equal(music.contents.isCurrentlyAudible(), true);
    pass('Enter submits the exact saved port/path/query through existing navigation and Shield; background audio continues');

    const historyUrl = `${fixture.origin('cdn')}/basic.html?t=history-complete`;
    library.history.record(9999, historyUrl, 'History-only page'); library.history.flush();
    const requestCount = fixture.observed.length;
    const savedHistory = fs.readFileSync(path.join(directory, 'history.json'));
    const cdnSite = fixture.origin('cdn').slice('http://'.length);
    await clear(); await type('cdn.local');
    await wait(async () => (await field()).value === cdnSite);
    assert.equal(await lookup(cdnSite), null, 'BUG-123: an exactly typed visited host is not extended');
    assert.equal(await lookup(`${cdnSite}/`), null);
    await clear(); await type(`${cdnSite}/b`);
    await wait(async () => (await field()).value === historyUrl.slice('http://'.length));
    assert.deepEqual(fs.readFileSync(path.join(directory, 'history.json')), savedHistory);
    assert.equal(fixture.observed.length, requestCount);
    assert.equal(music.contents.isCurrentlyAudible(), true);
    await key('Return');
    await wait(() => shell.tabs.active!.contents.getURL() === historyUrl && !shell.tabs.active!.contents.isLoading());
    pass('BUG-123: history completion offers the site from a hostname, the exact address once a path is typed; no request or write until Enter');
    await command({ action: 'history-clear' });
    assert.equal(await js(ui, "window.horizon.completeAddress('cdn.local')"), null);
    assert.ok(await js(ui, "window.horizon.completeAddress('you')"), 'bookmarks survive Clear history');
    pass('cleared history disappears immediately from completion while bookmark predictions remain');

    // A real DOM controller with deferred replies lets races be tested without production delays or IPC seams.
    await js(ui, `window.races = (async () => {
      const {AddressCompleter}=await import('./address-completion.js');
      const a=document.createElement('input');document.body.append(a);a.focus();
      const pending=[];const c=new AddressCompleter(a,()=>new Promise(resolve=>pending.push(resolve)),()=>{});
      const input=(value)=>{a.value=value;a.setSelectionRange(value.length,value.length);a.dispatchEvent(new InputEvent('input',{inputType:'insertText'}));};
      input('y');input('yo');pending[1]({text:'youtube.com',url:'https://www.youtube.com/'});await new Promise(r=>setTimeout(r,0));
      pending[0]({text:'yahoo.com',url:'https://yahoo.com/'});await new Promise(r=>setTimeout(r,0));
      const newest=a.value==='youtube.com';c.reset();input('y');c.reset();pending[2]({text:'yahoo.com',url:'https://yahoo.com/'});await new Promise(r=>setTimeout(r,0));
      const reset=a.value==='y';input('y');a.blur();pending[3]({text:'yahoo.com',url:'https://yahoo.com/'});await new Promise(r=>setTimeout(r,0));
      const blur=a.value==='y';a.focus();input('y');a.setSelectionRange(0,0);pending[4]({text:'yahoo.com',url:'https://yahoo.com/'});await new Promise(r=>setTimeout(r,0));
      const caret=a.value==='y'&&a.selectionStart===0;a.remove();return {newest,reset,blur,caret};
    })()`);
    assert.deepEqual(await js(ui, 'window.races'), { newest: true, reset: true, blur: true, caret: true });
    pass('out-of-order, canceled, blurred and moved-caret replies cannot replace a newer edit');

    privateProfile = createPrivateProfile(shield);
    privateShell = new BrowserShell(ROOT, privateProfile, status); await privateShell.open();
    assert.equal(await js(privateShell.ui.webContents, "window.horizon.completeAddress('you')"), null);
    assert.equal(privateShell.state().library.available, false);
    pass('private windows never receive normal-profile bookmark predictions');
  } finally {
    const contents = [shell, ...(privateShell ? [privateShell] : [])].flatMap((browser) => [browser.ui.webContents, ...browser.tabs.all.map((tab) => tab.contents)]);
    privateShell?.window.destroy(); if (!shell.window.isDestroyed()) shell.window.destroy();
    await wait(() => contents.every((item) => item.isDestroyed()));
    if (privateProfile) await disposePrivateProfile(privateProfile);
    await fixture.stop();
  }
}

const timer = setTimeout(() => { console.error(`Autocomplete timeout: ${stage}`); app.exit(1); }, 120000);
void run().then(() => {
  clearTimeout(timer); fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/autocomplete-results.json'), JSON.stringify({ passed: results.length, results, runtime: process.versions }, null, 2));
  console.log(`Autocomplete summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(`Failure during ${stage}:`, error); app.exit(1); });
