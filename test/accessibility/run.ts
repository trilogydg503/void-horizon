/** Native input and device-scale probes; owner profiles and OS display settings are untouched. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, BrowserWindow, dialog, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { BookmarkStore } from '../../src/main/bookmarks';
import { HistoryStore } from '../../src/main/history';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserCommand, BrowserState, ShieldStatus } from '../../src/shared/browser';
import { captureArtifact } from '../capture';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { disableNativeOcclusionForTests, emulateFocusedPageForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
const scale = Number(process.argv.find((arg) => arg.startsWith('--test-scale='))?.split('=')[1] ?? '1');
assert.ok([1, 1.25, 1.5, 1.75, 2].includes(scale));
app.commandLine.appendSwitch('force-device-scale-factor', String(scale));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-accessibility-'));
app.setPath('userData', path.join(temporary, 'profile'));
app.on('window-all-closed', () => undefined);
let stage = 'startup';
const passed: string[] = [];
const failed: string[] = [];
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
process.on('uncaughtException', (error) => { console.error(stage, error); app.exit(1); });
async function evaluate<T>(ui: WebContents, code: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([ui.executeJavaScript(code) as Promise<T>, new Promise<T>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error(`Renderer timeout: ${stage}`)), 8000);
    })]);
  } finally { clearTimeout(timer); }
}
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 10000;
  while (Date.now() < end) { if (await predicate()) return; await delay(40); }
  throw new Error(`Timed out: ${stage}`);
}
async function check(name: string, action: () => Promise<void>): Promise<void> {
  stage = name;
  try { await action(); passed.push(name); console.log(`PASS [accessibility ${scale}] ${name}`); }
  catch (error) { failed.push(name); console.error(`FAIL [accessibility ${scale}] ${name}`, error); }
}
async function key(ui: WebContents, keyCode: string, shift = false): Promise<void> {
  ui.focus(); const modifiers: Array<'shift'> = shift ? ['shift'] : [];
  const nativeCode = keyCode === 'Space' ? ' ' : keyCode;
  ui.sendInputEvent({ type: 'keyDown', keyCode: nativeCode, modifiers });
  // A real Windows keystroke also produces a character message for button/checkbox defaults.
  if (keyCode === 'Enter' || keyCode === 'Space') ui.sendInputEvent({ type: 'char', keyCode: keyCode === 'Enter' ? '\r' : ' ', modifiers });
  ui.sendInputEvent({ type: 'keyUp', keyCode: nativeCode, modifiers }); await delay(100);
}

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start();
  const shield = HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]);
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'EasyList', version: 'test' }], detail: '' };
  const profile = createNormalProfile(shield, 'persist:accessibility');
  const library = { bookmarks: BookmarkStore.open(temporary), history: HistoryStore.open(temporary) };
  const shell = new BrowserShell(ROOT, profile, status, undefined, undefined, library);
  const ui = shell.ui.webContents;
  const originalPicker = dialog.showOpenDialog.bind(dialog);
  const command = async (value: BrowserCommand): Promise<BrowserState> => {
    const state = await evaluate<BrowserState>(ui, `window.horizon.command(${JSON.stringify(value)})`);
    await delay(80); return state;
  };
  const panels = [
    ['shield', 'shield-panel', 'shield-panel'], ['downloads', 'downloads-panel', 'downloads-panel'],
    ['bookmarks', 'bookmarks-panel', 'bookmarks-panel'], ['history', 'history-panel', 'history-panel'],
    ['page-tools', 'page-tools-panel', 'page-tools-panel'],
    ['about', 'about-panel', 'about-panel'],
  ] as const;
  try {
    await shell.open(); shell.window.show(); shell.window.focus();
    await emulateFocusedPageForTests(ui);
    const tab = shell.tabs.active!;
    await shell.tabs.navigate(tab, `${fixture.origin('site')}/page-tools.html?t=accessibility`);
    await wait(() => !tab.contents.isLoading());
    const marker = await evaluate<number>(tab.contents, 'window.pageMarker');
    await tab.contents.executeJavaScript("document.getElementById('a').play()", true);
    await wait(() => tab.contents.isCurrentlyAudible());
    library.bookmarks.toggle(tab.contents.getURL(), 'Fixture bookmark'); shell.refresh();
    await check('requested device scale is active and UI/page zoom stays 100%', async () => {
      assert.ok(Math.abs(await evaluate<number>(ui, 'devicePixelRatio') - scale) < 0.02);
      assert.equal(ui.getZoomFactor(), 1); assert.equal(tab.contents.getZoomFactor(), 1);
    });
    for (const [trigger, panel, action] of panels) {
      await command({ action: 'shield-panel', open: false });
      await evaluate(ui, `document.getElementById('${trigger}').focus()`);
      await command({ action, open: true });
      await check(`${trigger}: Tab and Shift+Tab contain focus; Escape returns to trigger`, async () => {
        const selector = `#${panel} button:not(:disabled), #${panel} input:not(:disabled), #${panel} select:not(:disabled), #${panel} summary`;
        const ids = await evaluate<string[]>(ui, `Array.from(document.querySelectorAll(${JSON.stringify(selector)})).filter(el => el.getClientRects().length).map(el => el.id || '')`);
        assert.ok(ids.length > 0);
        await evaluate(ui, `Array.from(document.querySelectorAll(${JSON.stringify(selector)})).filter(el => el.getClientRects().length)[0].focus()`);
        for (let index = 0; index < ids.length; index++) {
          assert.equal(await evaluate(ui, `Array.from(document.querySelectorAll(${JSON.stringify(selector)})).filter(el => el.getClientRects().length)[${index}] === document.activeElement`), true, `control ${index} follows DOM order`);
          const focus = await evaluate<{ ok: boolean }>(ui, `(() => {const e=document.activeElement,r=e.getBoundingClientRect(),o=getComputedStyle(e).outlineStyle;return {ok:r.top>=126&&r.bottom<=innerHeight&&o!=='none',id:e.id||e.tagName,top:Math.round(r.top),bottom:Math.round(r.bottom),viewport:innerHeight,outline:o,focusVisible:e.matches(':focus-visible'),hasFocus:document.hasFocus()}})()`);
          const activation = { windowFocused: shell.window.isFocused(), uiFocused: ui.isFocused(), websiteFocused: tab.contents.isFocused() };
          assert.equal(focus.ok, true, `focused control ${index} has a visible ring and scrolls into view (BUG-041 ${JSON.stringify({ ...focus, ...activation })})`);
          assert.equal(activation.websiteFocused, false, `website view took focus from panel control ${index}`);
          await key(ui, 'Tab');
        }
        await evaluate(ui, `Array.from(document.querySelectorAll(${JSON.stringify(selector)})).filter(el => el.getClientRects().length).at(-1).focus()`);
        await key(ui, 'Tab');
        assert.equal(await evaluate(ui, `document.getElementById('${panel}').contains(document.activeElement)`), true, 'Tab escaped panel');
        await evaluate(ui, `Array.from(document.querySelectorAll(${JSON.stringify(selector)})).filter(el => el.getClientRects().length)[0].focus()`);
        await key(ui, 'Tab', true);
        assert.equal(await evaluate(ui, `document.getElementById('${panel}').contains(document.activeElement)`), true, 'Shift+Tab escaped panel');
        await key(ui, 'Escape');
        await wait(async () => evaluate(ui, `document.getElementById('${panel}').hidden`));
        assert.equal(await evaluate(ui, 'document.activeElement.id'), trigger);
      });
    }
    await command({ action: 'shield-panel', open: false });
    await check('Site permissions summary and choices support keyboard grant/revoke with contained focus', async () => {
      await command({ action: 'shield-panel', open: true });
      await evaluate(ui, "document.querySelector('#site-permissions summary').focus()"); await key(ui, 'Enter');
      await wait(async () => evaluate(ui, "document.getElementById('site-permissions').open"));
      await evaluate(ui, "document.getElementById('permission-camera').focus()"); await key(ui, 'End'); await key(ui, 'Enter');
      await wait(() => shell.state().permissions.grants.some((g) => g.kind === 'camera'));
      await key(ui, 'Home'); await key(ui, 'Enter');
      await wait(() => !shell.state().permissions.grants.some((g) => g.kind === 'camera'));
      // BUG-040: the saved-Allow list revokes by keyboard and keeps a visible focus in the panel.
      await evaluate(ui, "document.getElementById('permission-camera').focus()"); await key(ui, 'End'); await key(ui, 'Enter');
      await wait(() => shell.state().permissions.grants.some((g) => g.kind === 'camera'));
      await wait(async () => evaluate(ui, "!!document.querySelector('#permission-grants button')"));
      await evaluate(ui, "document.querySelector('#permission-grants button').focus()"); await key(ui, 'Enter');
      await wait(() => !shell.state().permissions.grants.some((g) => g.kind === 'camera'));
      await wait(async () => evaluate(ui, "document.getElementById('shield-panel').contains(document.activeElement) && document.activeElement !== document.getElementById('shield-panel')"));
      const focusAfterBlock = await evaluate<{ ok: boolean }>(ui, `(() => {
        const e = document.activeElement, r = e.getBoundingClientRect(), outline = getComputedStyle(e).outlineStyle;
        const panel = document.getElementById('shield-panel'), p = panel.getBoundingClientRect();
        return { ok: r.top >= 126 && r.bottom <= innerHeight && outline !== 'none',
          id: e.id || e.tagName, top: r.top, bottom: r.bottom, viewport: innerHeight, outline,
          connected: e.isConnected, panelTop: p.top, panelBottom: p.bottom, scrollTop: panel.scrollTop,
          focusVisible: e.matches(':focus-visible'), hasFocus: document.hasFocus() };
      })()`);
      const activation = { windowFocused: shell.window.isFocused(), uiFocused: ui.isFocused(), websiteFocused: tab.contents.isFocused() };
      assert.equal(focusAfterBlock.ok, true, `focus after Block is visible (BUG-052 ${JSON.stringify({ ...focusAfterBlock, ...activation })})`);
      assert.equal(activation.websiteFocused, false, 'website view took focus from the panel after Block');
      await evaluate(ui, "document.querySelectorAll('#shield-panel button:not(:disabled)').item(0).focus()");
      await key(ui, 'Tab', true);
      assert.ok(await evaluate(ui, "document.getElementById('shield-panel').contains(document.activeElement)"));
      await key(ui, 'Escape'); assert.equal(await evaluate(ui, 'document.activeElement.id'), 'shield');
      await evaluate(ui, "document.getElementById('site-permissions').open=false");
    });
    await check('BUG-052: panel focus rings stay measurable while another window is active', async () => {
      // Windows may activate another window at any moment of an unattended run. Chromium then
      // correctly stops matching :focus/:focus-visible in the inactive window, so ring checks
      // must not depend on desktop activation. The website-view checks above stay OS-independent.
      const other = new BrowserWindow({ width: 320, height: 200, show: false, title: 'Accessibility activation fixture' });
      try {
        await command({ action: 'shield-panel', open: true }); await key(ui, 'Tab');
        other.show(); other.focus();
        await wait(() => !shell.window.isFocused());
        const ring = await evaluate<{ ok: boolean }>(ui, `(() => {
          const e = document.activeElement, panel = document.getElementById('shield-panel'), outline = getComputedStyle(e).outlineStyle;
          return { ok: panel.contains(e) && e !== panel && outline !== 'none', id: e.id || e.tagName, outline, hasFocus: document.hasFocus() };
        })()`);
        assert.equal(ring.ok, true, `panel ring depends on OS window activation ${JSON.stringify(ring)}`);
        assert.equal(tab.contents.isFocused(), false);
      } finally {
        try { shell.window.focus(); await wait(() => shell.window.isFocused()); } finally { other.destroy(); }
        await command({ action: 'shield-panel', open: false });
      }
    });
    await check('browser tab focus has accurate roles and manual arrow-key navigation', async () => {
      shell.tabs.createTab(profile, { activate: false }); shell.refresh(); await delay(120);
      assert.equal(await evaluate(ui, "document.querySelector('#tabs [role=tab]').tagName"), 'BUTTON');
      await evaluate(ui, "document.querySelector('#tabs [role=tab][aria-selected=true]').focus()");
      await key(ui, 'Right');
      assert.equal(await evaluate(ui, "document.activeElement.getAttribute('aria-selected')"), 'false');
      assert.equal(shell.tabs.active!.id, tab.id, 'arrow focus must not load or activate a tab');
      await key(ui, 'Home'); assert.equal(await evaluate(ui, "document.activeElement.getAttribute('aria-selected')"), 'true');
      await key(ui, 'End'); assert.equal(await evaluate(ui, "document.activeElement.getAttribute('aria-selected')"), 'false');
      await key(ui, 'Enter'); await wait(() => shell.tabs.active!.id !== tab.id);
      await key(ui, 'Left'); await key(ui, 'Space'); await wait(() => shell.tabs.active!.id === tab.id);
      await evaluate(ui, "document.querySelector('#tabs [role=tab][aria-selected=true]').nextElementSibling.focus()");
      assert.match(await evaluate<string>(ui, "document.activeElement.getAttribute('aria-label')"), /Close tab: Page tools fixture/);
    });
    await check('panel close buttons return focus; F6 and Ctrl+L close panels for address editing', async () => {
      for (const [trigger, panel, action] of panels) {
        await command({ action, open: true });
        await evaluate(ui, `document.getElementById('${trigger}-close').focus()`); await key(ui, 'Enter');
        await wait(async () => evaluate(ui, `document.getElementById('${panel}').hidden`));
        assert.equal(await evaluate(ui, 'document.activeElement.id'), trigger);
      }
      await command({ action: 'downloads-panel', open: true }); await key(ui, 'F6');
      await wait(async () => evaluate(ui, "document.getElementById('downloads-panel').hidden&&document.activeElement.id==='address'"));
      await command({ action: 'history-panel', open: true }); ui.focus();
      ui.sendInputEvent({ type: 'keyDown', keyCode: 'L', modifiers: ['control'] });
      ui.sendInputEvent({ type: 'keyUp', keyCode: 'L', modifiers: ['control'] });
      await wait(async () => evaluate(ui, "document.getElementById('history-panel').hidden&&document.activeElement.id==='address'"));
    });
    await check('Ask checkbox is keyboard operable; history cancel recovers visible focus', async () => {
      await command({ action: 'downloads-panel', open: true });
      await evaluate(ui, "document.getElementById('download-ask').focus()"); await key(ui, 'Space');
      await wait(() => shell.state().downloadAsk); await key(ui, 'Space'); await wait(() => !shell.state().downloadAsk);
      await command({ action: 'history-panel', open: true });
      await evaluate(ui, "document.getElementById('history-clear').focus()"); await key(ui, 'Enter');
      await wait(async () => evaluate(ui, "!document.getElementById('history-confirm').hidden"));
      await evaluate(ui, "document.getElementById('history-clear-cancel').focus()"); await key(ui, 'Enter');
      assert.equal(await evaluate(ui, 'document.activeElement.id'), 'history-clear');
      assert.equal(shell.state().library.historyTotal, 1);
    });
    await check('import confirmation/cancel and removed bookmark rows recover visible panel focus', async () => {
      const exportFile = path.join(temporary, 'fixture.html');
      fs.writeFileSync(exportFile, '<!DOCTYPE NETSCAPE-Bookmark-file-1><DL>' + Array.from({ length: 12 }, (_, index) => `<DT><A HREF="https://example.test/${index}">${'Long inert fixture title '.repeat(6)}${index}</A>`).join('') + '</DL>');
      dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [exportFile] });
      for (const cancel of [true, false]) {
        await command({ action: 'bookmarks-panel', open: true });
        await command({ action: 'bookmark-import-choose' });
        await wait(() => shell.state().bookmarkImport?.phase === 'ready');
        await wait(async () => evaluate(ui, "!document.getElementById('bookmark-import-confirm').disabled"));
        await evaluate(ui, `document.getElementById('bookmark-import-${cancel ? 'cancel' : 'confirm'}').focus()`); await key(ui, 'Enter');
        await wait(() => shell.state().bookmarkImport?.phase === (cancel ? 'idle' : 'done'));
        assert.equal(await evaluate(ui, "document.getElementById('bookmarks-panel').contains(document.activeElement)&&document.activeElement.getClientRects().length>0"), true);
      }
      const before = library.bookmarks.size;
      await evaluate(ui, "document.querySelector('#bookmark-list [data-action=bookmark-remove]').focus()"); await key(ui, 'Enter');
      await wait(() => library.bookmarks.size === before - 1);
      assert.equal(await evaluate(ui, "document.getElementById('bookmarks-panel').contains(document.activeElement)&&document.activeElement.getClientRects().length>0"), true);
      await key(ui, 'Escape'); assert.equal(await evaluate(ui, 'document.activeElement.id'), 'bookmarks');
    });
    await check('all panels fit minimum content and minimum native window sizes', async () => {
      for (const nativeMinimum of [false, true]) {
        if (nativeMinimum) shell.window.setSize(640, 400); else shell.window.setContentSize(640, 400);
        await delay(120);
        assert.equal(await evaluate(ui, "['shield','downloads','bookmarks','history','page-tools'].every(id => {const r=document.getElementById(id).getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})"), true);
        for (const [, panel, action] of panels) {
          await command({ action, open: true });
          assert.equal(await evaluate(ui, `(() => {const p=document.getElementById('${panel}');const r=p.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=126&&r.bottom<=innerHeight&&p.scrollWidth<=p.clientWidth})()`), true, `${panel} geometry`);
          await evaluate(ui, `Array.from(document.querySelectorAll('#${panel} button,#${panel} input,#${panel} select,#${panel} summary')).filter(el=>!el.disabled&&el.getClientRects().length).at(-1).focus()`);
          assert.equal(await evaluate(ui, '(() => {const r=document.activeElement.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=126&&r.bottom<=innerHeight})()'), true, 'last control scrolls into view');
        }
      }
    });
    await check('BUG-045: the Shield button keeps its protection state readable at minimum width', async () => {
      await command({ action: 'shield-panel', open: false }); shell.window.setContentSize(640, 400); await delay(120);
      const state = await evaluate<{ ok: boolean }>(ui, `(() => {
        const b = document.getElementById('shield'), s = getComputedStyle(b), box = b.getBoundingClientRect();
        const limit = Math.min(innerWidth, box.right - parseFloat(s.paddingRight) - parseFloat(s.borderRightWidth));
        const walker = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); let node, end = -1;
        while ((node = walker.nextNode())) { end = node.data.indexOf('· On'); if (end >= 0) break; }
        if (!node) return { ok: false, text: b.textContent };
        const range = document.createRange(); range.setStart(node, 0); range.setEnd(node, end + 4);
        const right = range.getBoundingClientRect().right;
        const probe = document.createElement('span'); probe.textContent = '…'; b.append(probe);
        const ellipsis = probe.getBoundingClientRect().width; probe.remove();
        const overflows = b.scrollWidth > b.clientWidth;
        const ok = right <= limit + 0.5 && (!overflows || right + ellipsis <= limit + 0.5);
        return { ok, right: Math.round(right), limit: Math.round(limit), ellipsis: Math.round(ellipsis), overflows, text: b.textContent };
      })()`);
      assert.equal(state.ok, true, `state text is cut off: ${JSON.stringify(state)}`);
    });
    await check('an already-open Shield panel follows a large-to-small resize', async () => {
      await command({ action: 'shield-panel', open: false }); shell.window.setContentSize(1280, 700); await delay(120);
      await command({ action: 'shield-panel', open: true }); shell.window.setContentSize(640, 400); await delay(150);
      assert.equal(await evaluate(ui, "(() => {const r=document.getElementById('shield-panel').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()"), true);
    });
    await check('reduced motion and forced colors apply with named accessibility-tree dialogs and tabs', async () => {
      // Reuses the focus-emulation session (BUG-052); detaching would end that emulation.
      try {
        await ui.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
        assert.equal(await evaluate(ui, "matchMedia('(forced-colors:active)').matches&&matchMedia('(prefers-reduced-motion:reduce)').matches"), true);
        for (const [trigger, panel, action] of panels) {
          await command({ action, open: true }); await key(ui, 'Tab');
          const styles = await evaluate<{ foreground: string; background: string; outline: string; shadow: string; motion: string }>(ui, `(() => {const p=getComputedStyle(document.getElementById('${panel}'));const c=getComputedStyle(document.activeElement);return {foreground:p.color,background:p.backgroundColor,outline:c.outlineStyle,shadow:p.boxShadow,motion:c.transitionDuration}})()`);
          assert.notEqual(styles.foreground, styles.background); assert.notEqual(styles.outline, 'none'); assert.equal(styles.shadow, 'none'); assert.equal(styles.motion, '0s');
          assert.equal(await evaluate(ui, "Array.from(document.querySelectorAll('.tab[aria-selected=true] button')).every(el=>{const s=getComputedStyle(el);return s.color!==s.backgroundColor&&s.backgroundColor!=='rgba(0, 0, 0, 0)'})"), true, 'selected tab controls need contrasting opaque backgrounds');
          const selected = await evaluate<{ rect: Electron.Rectangle; background: number[] }>(ui, "(() => {const el=document.querySelector('.tab[aria-selected=true] button');const r=el.getBoundingClientRect();return {rect:{x:Math.ceil(r.x),y:Math.ceil(r.y),width:Math.floor(r.width),height:Math.floor(r.height)},background:getComputedStyle(el).backgroundColor.match(/\\d+/g).slice(0,3).map(Number)}})()");
          const painted = await ui.capturePage(selected.rect);
          const bitmap = painted.toBitmap();
          let backgroundPixels = 0;
          for (let offset = 0; offset < bitmap.length; offset += 4) {
            if (bitmap[offset + 2] === selected.background[0] && bitmap[offset + 1] === selected.background[1] && bitmap[offset] === selected.background[2]) backgroundPixels++;
          }
          assert.ok(backgroundPixels / (bitmap.length / 4) > 0.65, 'selected label backing must actually paint the contrasting background, without an unreadable text backplate');
          const tree = await ui.debugger.sendCommand('Accessibility.getFullAXTree') as { nodes: Array<{ ignored: boolean; role?: { value: string }; name?: { value: string } }> };
          assert.ok(tree.nodes.some((node) => !node.ignored && node.role?.value === 'dialog' && node.name?.value === (trigger === 'shield' ? 'Horizon Shield' : trigger === 'page-tools' ? 'Find / Zoom' : trigger === 'about' ? 'About VOID HORIZON' : trigger[0]!.toUpperCase() + trigger.slice(1))));
          assert.ok(tree.nodes.some((node) => !node.ignored && node.role?.value === 'tab' && node.name?.value?.includes('Page tools fixture')));
          await captureArtifact(ui, path.join(ROOT, `test-results/accessibility-${scale}-${trigger}-contrast.png`));
        }
      } finally { await ui.debugger.sendCommand('Emulation.setEmulatedMedia', { features: [] }); }
    });
    await check('panel focus, scaling and contrast preserve started audio/document and Shield', async () => {
      assert.equal(await evaluate(tab.contents, 'window.pageMarker'), marker);
      assert.equal(await evaluate(tab.contents, "document.getElementById('a').paused"), false);
      assert.equal(tab.contents.isCurrentlyAudible(), true);
      assert.equal(fixture.seen('accessibility', 'ads').length, 0);
      assert.equal(fixture.seen('accessibility', 'site').filter((request) => request.path === '/page-tools.html').length, 1);
    });
    await captureArtifact(ui, path.join(ROOT, `test-results/accessibility-${scale}.png`));
  } finally { dialog.showOpenDialog = originalPicker; shell.window.destroy(); await fixture.stop(); }
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, `test-results/accessibility-${scale}.json`), JSON.stringify({ scale, passed, failed }, null, 2));
  console.log(`Accessibility ${scale}: ${passed.length} PASS, ${failed.length} FAIL`);
  if (failed.length) throw new Error(failed.join('; '));
}
void run().then(() => app.exit(0)).catch((error: unknown) => { console.error(stage, error); app.exit(1); });
