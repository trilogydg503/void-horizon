import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, dialog, type WebContents } from 'electron';
import { applyAppHardening } from '../../src/main/hardening';
import { BrowserShell } from '../../src/main/browser-shell';
import { createNormalProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { isWebsiteTab, type Tab } from '../../src/main/tabs';
import { type BrowserCommand, type BrowserState } from '../../src/shared/browser';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
disableNativeOcclusionForTests();
applyAppHardening();
registerUiScheme();
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-beforeunload-')));
app.on('window-all-closed', () => undefined);
const trace: string[] = [];
const results: string[] = [];
let stage = 'startup';
const record = (event: string): void => { trace.push(`${Math.round(performance.now())}ms ${stage}: ${event}`); if (trace.length > 80) trace.shift(); };
const control = process.argv.find(arg => arg.startsWith('--diagnostic-close='))?.split('=')[1];
if (control !== undefined && !['main', 'shortcut', 'ipc'].includes(control)) throw new Error('Unknown diagnostic close control');
function source(label: string): void {
  record(`source ${label}\n${new Error('fixture close call').stack?.split('\n').slice(2, 8).join('\n')}`);
}
const timeout = setTimeout(() => {
  console.error(`Beforeunload timeout at ${stage}\n${trace.join('\n')}`);
  app.exit(1);
}, 60000);
async function evaluate<T>(contents: WebContents, code: string): Promise<T> {
  return await contents.executeJavaScript(code) as T;
}
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean): Promise<void> {
  const end = Date.now() + 8000;
  while (Date.now() < end) { if (predicate()) return; await delay(25); }
  throw new Error(`Condition timed out at ${stage}`);
}
function pass(name: string): void { results.push(name); console.log(`PASS [beforeunload] ${name}`); }

async function run(): Promise<void> {
  await app.whenReady();
  const fixture = new FixtureServer(); await fixture.start();
  installCosmeticIpc(isWebsiteTab);
  const profile = createNormalProfile(HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]), 'persist:beforeunload');
  const shell = new BrowserShell(ROOT, profile, { state: 'active', lists: [], detail: '' });
  // Fixture-only observers preserve the exact original method return values.
  // A late IPC/shortcut/manager call must be distinguishable from native destruction.
  const originalCommand = shell.command.bind(shell);
  shell.command = payload => {
    if (payload.action === 'close') source(`command close tab=${payload.id}`);
    return originalCommand(payload);
  };
  const originalCloseTab = shell.tabs.closeTab.bind(shell.tabs);
  shell.tabs.closeTab = id => { source(`closeTab tab=${id}`); return originalCloseTab(id); };
  shell.ui.webContents.on('before-input-event', (_event, input) => record(`UI input ${input.type} key=${input.key} control=${input.control} shift=${input.shift} alt=${input.alt}`));
  shell.ui.webContents.on('input-event', (_event, input) => record(`UI native input ${input.type}`));
  shell.window.on('close', () => record(`owner=${shell.window.id} close requested`));
  shell.window.once('closed', () => record('fixture owner closed'));
  const original = dialog.showMessageBoxSync.bind(dialog);
  let choice = 0;
  let prompts = 0;
  dialog.showMessageBoxSync = () => { prompts++; record(`prompt ${prompts} choice=${choice}`); return choice; };
  try {
    await shell.open();
    const command = (payload: BrowserCommand): Promise<BrowserState> => evaluate(shell.ui.webContents, `window.horizon.command(${JSON.stringify(payload)})`);
    const arm = async (): Promise<Tab> => {
      const tab = shell.tabs.createTab(profile);
      const identity = `tab=${tab.id} wc=${tab.contents.id} owner=${shell.window.id}`;
      record(`created ${identity}`);
      tab.contents.on('render-process-gone', (_event, details) => record(`${identity} renderer gone ${details.reason} exit=${details.exitCode}`));
      tab.contents.on('destroyed', () => record(`${identity} destroyed`));
      tab.contents.on('before-input-event', (_event, input) => record(`${identity} input ${input.type} key=${input.key} control=${input.control} shift=${input.shift} alt=${input.alt}`));
      tab.contents.on('input-event', (_event, input) => record(`${identity} native input ${input.type}`));
      const nativeClose = tab.contents.close.bind(tab.contents);
      tab.contents.close = options => { source(`contents.close ${identity}`); nativeClose(options); };
      stage += ' arming navigation';
      await shell.tabs.navigate(tab, `${fixture.origin('site')}/media.html?t=beforeunload`);
      record(`${identity} navigation complete destroyed=${tab.contents.isDestroyed()}`);
      stage += ' arming media';
      const lifecycle: NodeJS.EventEmitter = tab.contents;
      lifecycle.on('will-prevent-unload', (event: Electron.Event) => record(`will-prevent-unload prevented=${event.defaultPrevented}`));
      // Diagnostic only: no event is prevented or simulated by the harness.
      lifecycle.on('-before-unload-fired', (_event: Electron.Event, proceed: boolean) => record(`native completion ${proceed}`));
      // Destruction is already traced before navigation, with tab/owner identity.
      await tab.contents.executeJavaScript("document.body.insertAdjacentHTML('beforeend', '<input id=unsaved>'); document.getElementById('unsaved').value='keep this draft'; window.documentToken = Math.random(); window.audioTicks = 0; document.querySelector('audio').addEventListener('timeupdate', () => window.audioTicks++); window.addEventListener('beforeunload', e => { e.preventDefault(); e.returnValue = ''; }); document.querySelector('audio').play();", true);
      if (control !== undefined) {
        // Positive controls deliberately recreate the destroyed-during-arm symptom.
        // They prove attribution, not the cause of the historical failure.
        choice = 1;
        if (control === 'main') await shell.tabs.closeTab(tab.id);
        else if (control === 'ipc') await command({ action: 'close', id: tab.id });
        else {
          tab.contents.focus();
          tab.contents.sendInputEvent({ type: 'keyDown', keyCode: 'W', modifiers: ['control'] });
          tab.contents.sendInputEvent({ type: 'keyUp', keyCode: 'W', modifiers: ['control'] });
          await wait(() => tab.contents.isDestroyed());
        }
      }
      await wait(() => {
        assert.equal(tab.contents.isDestroyed(), false, `Fixture tab destroyed while arming media: ${identity}`);
        return tab.contents.isCurrentlyAudible();
      });
      return tab;
    };
    for (let cycle = 0; cycle < 24; cycle++) {
      stage = `cycle ${cycle}`;
      const tab = await arm();
      const listeners = tab.contents.listenerCount('-before-unload-fired');
      const close = (): Promise<unknown> => cycle % 2 ? command({ action: 'close', id: tab.id }) : shell.tabs.closeTab(tab.id);
      choice = 0;
      const before = prompts;
      stage = `cycle ${cycle} Stay`;
      record('close called');
      await close();
      record('close resolved');
      assert.equal(prompts, before + 1);
      assert.equal(tab.contents.isDestroyed(), false);
      assert.equal(tab.contents.listenerCount('-before-unload-fired'), listeners);
      assert.ok(trace.at(-2)?.includes('native completion false'));
      // Immediately repeat: no renderer round trip or delay may mask ordering.
      choice = 1;
      stage = `cycle ${cycle} Leave`;
      record('close called');
      await close();
      record('close resolved');
      assert.equal(prompts, before + 2);
      assert.equal(tab.contents.isDestroyed(), true);
      assert.equal(shell.tabs.has(tab.id), false);
      assert.equal(tab.contents.listenerCount('-before-unload-fired'), listeners);
    }
    pass('24 immediate Stay → Leave cycles through main and trusted IPC finish with two real prompts and no retained close listeners');

    stage = 'repeated Stay preserves form and audio';
    const retained = await arm();
    const read = (): Promise<{ token: number; draft: string; paused: boolean; ticks: number }> => evaluate(retained.contents,
      "({ token: window.documentToken, draft: document.getElementById('unsaved').value, paused: document.querySelector('audio').paused, ticks: window.audioTicks })");
    const initial = await read();
    const loads = fixture.seen('beforeunload', 'site').length;
    const listeners = retained.contents.listenerCount('-before-unload-fired');
    choice = 0;
    for (let attempt = 0; attempt < 3; attempt++) {
      const before = prompts;
      const first = shell.tabs.closeTab(retained.id);
      const duplicate = shell.tabs.closeTab(retained.id);
      assert.equal(first, duplicate);
      await Promise.all([first, duplicate]);
      assert.equal(prompts, before + 1);
      assert.equal(retained.contents.listenerCount('-before-unload-fired'), listeners);
    }
    await delay(350);
    const after = await read();
    assert.equal(after.token, initial.token);
    assert.equal(after.draft, initial.draft);
    assert.equal(after.paused, false);
    assert.ok(after.ticks > initial.ticks);
    assert.equal(retained.contents.isCurrentlyAudible(), true);
    assert.equal(fixture.seen('beforeunload', 'site').length, loads);
    pass('concurrent close requests share one prompt; repeated Stay preserves the unsaved form, document and advancing audio');

    stage = 'tab close and window close Stay';
    const beforeRace = prompts;
    const closing = shell.command({ action: 'close', id: retained.id });
    shell.window.close();
    await closing;
    assert.equal(prompts, beforeRace + 1);
    assert.equal(shell.window.isDestroyed(), false);
    assert.equal(retained.contents.isDestroyed(), false);
    // No extra renderer round-trip: immediately retry after the completed command.
    assert.equal(retained.contents.isCurrentlyAudible(), true);
    pass('window close overlapping a tab close honors Stay once and preserves the live playing page');

    stage = 'tab close and window close Leave';
    choice = 1;
    const closingLeave = shell.command({ action: 'close', id: retained.id });
    shell.window.close();
    await closingLeave;
    await wait(() => shell.window.isDestroyed());
    assert.equal(prompts, beforeRace + 2);
    assert.equal(retained.contents.isDestroyed(), true);
    assert.equal(shell.tabs.all.length, 0);
    pass('Leave in the overlapping tab/window close destroys all contents without reopening a tab');

    stage = 'destruction during a pending prompt';
    const disposal = new BrowserShell(ROOT, profile, { state: 'active', lists: [], detail: '' });
    try {
      await disposal.open();
      const tab = disposal.tabs.active!;
      await disposal.tabs.navigate(tab, `${fixture.origin('site')}/media.html?t=dispose`);
      await tab.contents.executeJavaScript("window.onbeforeunload = () => ''; void 0;", true);
      const baseline = tab.contents.listenerCount('-before-unload-fired');
      const pending = disposal.tabs.closeTab(tab.id);
      disposal.window.destroy();
      await pending;
      assert.equal(tab.contents.isDestroyed(), true);
      assert.equal(tab.contents.listenerCount('-before-unload-fired'), baseline);
      await disposal.tabs.closeTab(tab.id);
      pass('owner destruction settles an in-flight close and removes its native listener; an already closed tab is harmless');
    } finally { if (!disposal.window.isDestroyed()) disposal.window.destroy(); }
  } finally {
    dialog.showMessageBoxSync = original;
    if (!shell.window.isDestroyed()) shell.window.destroy();
    await fixture.stop();
  }
}
void run().then(() => {
  clearTimeout(timeout);
  fs.writeFileSync(path.join(ROOT, 'test-results/beforeunload-results.json'), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Beforeunload summary: ${results.length} PASS`); app.exit(0);
})
  .catch((error: unknown) => {
    const evidence = path.join(ROOT, `test-results/beforeunload-failure-${process.pid}-${Date.now()}.json`);
    try { fs.writeFileSync(evidence, JSON.stringify({ stage, control, error: String(error), trace, runtime: process.versions }, null, 2)); }
    catch (writeError) { console.error('Could not save fixture failure evidence', writeError); }
    console.error(error, trace.join('\n')); console.error(`Fixture failure evidence: ${evidence}`); app.exit(1);
  });
