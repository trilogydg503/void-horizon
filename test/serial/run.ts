/**
 * BUG-139: Web Serial through real Chromium and the real window shell. No fake permission UI.
 * Ports are whatever Windows reports. The hardware stage connects a port through the trusted
 * chooser, opens it at 38400 baud, writes nothing and closes it. Without `--port` it uses the
 * owner's radio on COM4 (USB-C cable, 2026-12-18) when Windows lists it, and is NOT RUN when it
 * does not. `--port=COMn` names a port that must be listed; `--port=none` skips the stage.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { app, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab } from '../../src/main/tabs';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserCommand, BrowserState, ShieldStatus } from '../../src/shared/browser';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { listenLoopback } from '../fixtures/loopback';
import { captureArtifact } from '../capture';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-serial-')); app.setPath('userData', path.join(DATA, 'profile'));
const PORT_ARG = process.argv.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);
if (PORT_ARG !== undefined && PORT_ARG !== 'none' && !/^COM\d{1,3}$/.test(PORT_ARG)) throw new Error('--port must look like COM4, or be none');
/** The owner's radio (owner, 2026-12-18: check COM4 every time). Used when no --port is given and Windows lists it.
 *  VOID_SERIAL_DEFAULT_PORT replaces it (for example COM99 to check the not-listed path with the radio plugged in). */
const DEFAULT_PORT = process.env.VOID_SERIAL_DEFAULT_PORT ?? 'COM4';
if (!/^COM\d{1,3}$/.test(DEFAULT_PORT)) throw new Error('VOID_SERIAL_DEFAULT_PORT must look like COM4');
const PORT_NAME = PORT_ARG === 'none' ? undefined : PORT_ARG ?? DEFAULT_PORT;
const PORT_REQUIRED = PORT_ARG !== undefined && PORT_ARG !== 'none';
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme(); app.on('window-all-closed', () => undefined);
const results: string[] = []; const notRun: string[] = []; let stage = 'startup';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>, what = stage): Promise<void> { const end = Date.now() + 20000; while (Date.now() < end) { if (await predicate()) return; await delay(30); } throw new Error(`Timed out: ${what}`); }
const evaluate = async <T>(contents: WebContents, code: string, gesture = false): Promise<T> => await contents.executeJavaScript(code, gesture) as T;
function pass(name: string): void { results.push(name); console.log(`PASS [serial] ${name}`); stage = `after ${name}`; }

/** Loopback pages: the top page asks for a port; `/embed` is the same script in a cross-origin frame. */
class SerialServer {
  private port = 0;
  private readonly server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
    res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
    res.end(`<!doctype html><title>Serial fixture</title><button id="connect">Connect</button><script>
      window.marker = Math.random(); window.last = null;
      window.ask = async () => { try { const port = await navigator.serial.requestPort(); window.last = port; return 'chosen'; } catch (e) { return e.name; } };
      window.openLast = async () => { try { await window.last.open({ baudRate: 38400 }); await window.last.close(); return 'opened'; } catch (e) { return e.name; } };
      window.known = () => navigator.serial.getPorts().then((ports) => ports.length);
    </script>${url.pathname === '/top' ? `<iframe id="embedded" src="${this.origin('cdn')}/embed" allow="serial"></iframe>` : ''}`);
  });
  origin(host: 'site' | 'cdn'): string { return `http://${host}.localhost:${this.port}`; }
  async start(): Promise<void> { this.port = await listenLoopback(this.server); }
  async stop(): Promise<void> { this.server.closeAllConnections(); await new Promise<void>((resolve) => this.server.close(() => resolve())); }
}

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const server = new SerialServer(); const fixture = new FixtureServer(); await server.start(); await fixture.start();
  const shield = HorizonShield.fromLists([{ name: 'Serial fixture', text: FIXTURE_FILTERS }]); const status: ShieldStatus = { state: 'active', detail: 'Serial fixture', lists: [] };
  const profile = createNormalProfile(shield, 'persist:serial-normal', DATA); const shell = new BrowserShell(ROOT, profile, status);
  const privateProfile = createPrivateProfile(shield); const privateShell = new BrowserShell(ROOT, privateProfile, status);
  const command = (c: BrowserCommand, target = shell): Promise<BrowserState> => evaluate(target.ui.webContents, `window.horizon.command(${JSON.stringify(c)})`);
  const top = server.origin('site'); const url = `${top}/top`;
  const ui = (code: string, target = shell): Promise<unknown> => evaluate(target.ui.webContents, code);
  /** Start a real requestPort() with a user gesture; the answer is read later from window.pending. */
  const ask = async (contents: WebContents, target = shell): Promise<BrowserState['serialChooser']> => {
    await evaluate(contents, 'void (window.pending = window.ask())', true);
    await wait(() => target.state().serialChooser !== null, 'chooser shown');
    return target.state().serialChooser;
  };
  const answer = (contents: WebContents): Promise<string> => evaluate<string>(contents, 'window.pending');
  const raised = (target = shell): boolean => target.window.contentView.children.at(-1) === target.ui;
  try {
    await shell.open(url); shell.window.show(); await privateShell.open(url);
    const tab = shell.tabs.active!;
    await wait(() => tab.contents.mainFrame.frames.length === 1 && !tab.contents.isLoading(), 'fixture loaded');
    const marker = await evaluate<number>(tab.contents, 'window.marker');

    stage = 'cancel from the trusted chooser';
    const chooser = (await ask(tab.contents))!;
    assert.equal(chooser.origin, top); assert.ok(raised(), 'the trusted UI is raised over the page');
    await wait(() => ui("!document.getElementById('serial-panel').hidden") as Promise<boolean>, 'chooser visible');
    assert.equal(await ui("document.getElementById('serial-origin').textContent"), `${top} wants to connect to a serial port.`);
    assert.equal(await ui("document.getElementById('serial-ports').options.length"), chooser.ports.length);
    assert.equal(await ui("document.getElementById('serial-connect').disabled"), true, 'Connect waits for an explicit choice');
    assert.equal(await ui("document.activeElement.id"), chooser.ports.length ? 'serial-ports' : 'serial-close');
    shell.window.setSize(1280, 800); await delay(150);
    await captureArtifact(shell.ui.webContents, path.join(ROOT, 'test-results/serial-chooser.png'));
    await ui("document.getElementById('serial-cancel').click()");
    assert.equal(await answer(tab.contents), 'NotFoundError');
    await wait(() => shell.state().serialChooser === null && !raised(), 'chooser closed');
    assert.equal(await ui("document.getElementById('serial-panel').hidden"), true);
    assert.equal(await evaluate<number>(tab.contents, 'window.marker'), marker, 'no reload');
    assert.equal(profile.permissions.state().serialPorts, 0);
    console.log(`INFO [serial] Windows listed ${chooser.ports.length} port(s): ${chooser.ports.map((p) => p.name).join(', ') || 'none'}`);
    pass('a real requestPort() opens the trusted chooser naming the page origin; Cancel answers NotFoundError and grants nothing');

    stage = 'Escape and window controls cancel';
    await ask(tab.contents); shell.ui.webContents.focus(); await delay(100);
    shell.ui.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' }); shell.ui.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Escape' });
    assert.equal(await answer(tab.contents), 'NotFoundError');
    await ask(tab.contents); await command({ action: 'shield-panel', open: true });
    assert.equal(await answer(tab.contents), 'NotFoundError', 'opening another panel cancels');
    assert.equal(shell.state().serialChooser, null); await command({ action: 'shield-panel', open: false });
    await ask(tab.contents); await command({ action: 'new-tab' });
    assert.equal(await answer(tab.contents), 'NotFoundError', 'switching tabs cancels');
    const blank = shell.tabs.active!; await shell.tabs.closeTab(blank.id); shell.tabs.activate(tab.id);
    pass('Escape, another panel and a tab switch cancel the request');

    stage = 'stale and forged chooser commands';
    const open = (await ask(tab.contents))!;
    await assert.rejects(command({ action: 'serial-choose', request: open.request + 1, port: open.ports[0]?.id ?? 'ABC' }), 'stale request');
    await assert.rejects(command({ action: 'serial-choose', request: open.request, port: 'NOTALISTEDPORT' }), 'unlisted port');
    await assert.rejects(evaluate(shell.ui.webContents, `window.horizon.command(${JSON.stringify({ action: 'serial-choose', request: open.request, port: 'ABC', origin: top })})`), 'extra field');
    assert.equal(shell.state().serialChooser?.request, open.request, 'refused commands leave the chooser open');
    assert.equal(await evaluate(tab.contents, 'typeof window.horizon + ":" + typeof window.require'), 'undefined:undefined');
    await command({ action: 'serial-cancel', request: open.request });
    assert.equal(await answer(tab.contents), 'NotFoundError');
    await assert.rejects(command({ action: 'serial-cancel', request: open.request }), 'closed chooser');
    pass('stale, unlisted and malformed chooser commands are refused; pages have no app bridge');

    stage = 'embedded and gesture-less requests';
    // A fresh load: no user activation yet (a frame's gesture would also activate its parent).
    await shell.tabs.navigate(tab, `${url}?fresh`); await wait(() => !tab.contents.isLoading() && tab.contents.mainFrame.frames.length === 1);
    await evaluate(tab.contents, 'void (window.pending = window.ask())', false); await delay(300);
    assert.equal(shell.state().serialChooser, null, 'no chooser without a gesture');
    assert.equal(await answer(tab.contents), 'SecurityError', 'requestPort needs a user gesture');
    const frame = tab.contents.mainFrame.frames.find((f) => f.origin === server.origin('cdn'))!;
    await frame.executeJavaScript('void (window.pending = window.ask())', true); await delay(300);
    assert.equal(shell.state().serialChooser, null, 'no chooser for an embedded frame');
    assert.notEqual(await frame.executeJavaScript('window.pending'), 'chosen');
    await shell.tabs.navigate(tab, url); await wait(() => !tab.contents.isLoading() && tab.contents.mainFrame.frames.length === 1);
    pass('embedded cross-origin frames (even with allow="serial") and gesture-less calls get no chooser');

    stage = 'navigation, close and crash cancel';
    await ask(tab.contents); await shell.tabs.navigate(tab, `${top}/top?again`);
    await wait(() => shell.state().serialChooser === null && !raised(), 'navigation closed chooser');
    await wait(() => !tab.contents.isLoading());
    const second = shell.tabs.createTab(profile); await shell.tabs.navigate(second, url); shell.tabs.activate(second.id);
    await wait(() => !second.contents.isLoading());
    await ask(second.contents); await shell.tabs.closeTab(second.id);
    await wait(() => shell.state().serialChooser === null && !raised(), 'closing the tab closed the chooser');
    shell.tabs.activate(tab.id); await ask(tab.contents);
    let crashed = false; tab.contents.once('render-process-gone', () => { crashed = true; }); tab.contents.forcefullyCrashRenderer();
    await wait(() => crashed && shell.state().serialChooser === null, 'crash closed chooser');
    await shell.tabs.navigate(tab, url); await wait(() => !tab.contents.isLoading());
    pass('navigating, closing the tab or a renderer crash closes the chooser');

    stage = 'audio continues';
    const music = shell.tabs.createTab(profile); await shell.tabs.navigate(music, fixture.origin('cdn') + '/annoyance.html?t=serial-audio');
    shell.tabs.activate(music.id); await evaluate(music.contents, "document.querySelector('audio').play()", true); await wait(() => music.contents.isCurrentlyAudible(), 'audio playing');
    shell.tabs.activate(tab.id);
    const time = await evaluate<number>(music.contents, "document.querySelector('audio').currentTime");
    await ask(tab.contents); await delay(250); await command({ action: 'serial-cancel', request: shell.state().serialChooser!.request });
    assert.equal(await answer(tab.contents), 'NotFoundError'); await delay(150);
    assert.ok(music.contents.isCurrentlyAudible()); assert.ok(await evaluate<number>(music.contents, "document.querySelector('audio').currentTime") > time);
    await evaluate(music.contents, "document.querySelector('audio').pause()"); await shell.tabs.closeTab(music.id); shell.tabs.activate(tab.id);
    pass('background audio keeps playing while the chooser opens and cancels');

    stage = 'private window';
    const privateTab = privateShell.tabs.active!;
    await wait(() => !privateTab.contents.isLoading());
    const privateChooser = (await ask(privateTab.contents, privateShell))!;
    assert.equal(privateChooser.origin, top); assert.equal(shell.state().serialChooser, null, 'the normal window is not involved');
    await command({ action: 'serial-cancel', request: privateChooser.request }, privateShell);
    assert.equal(await answer(privateTab.contents), 'NotFoundError');
    pass('private windows show their own chooser and grant nothing on Cancel');

    stage = 'hardware';
    const listed = PORT_NAME === undefined ? null : (await ask(tab.contents))!;
    const port = listed?.ports.find((p) => p.name.endsWith(`(${PORT_NAME})`) || p.name === PORT_NAME);
    const names = listed?.ports.map((p) => p.name).join(', ') || 'none';
    if (PORT_NAME === undefined) {
      notRun.push('connect a real port (skipped with --port=none)');
      console.log('NOT RUN [serial] connect a real port: skipped with --port=none');
    } else if (!port && !PORT_REQUIRED) {
      await command({ action: 'serial-cancel', request: listed!.request });
      assert.equal(await answer(tab.contents), 'NotFoundError');
      await wait(() => shell.state().serialChooser === null && !raised(), 'chooser closed after the default port was missing');
      notRun.push(`connect ${PORT_NAME} (Windows does not list it; listed: ${names})`);
      console.log(`NOT RUN [serial] connect ${PORT_NAME}: Windows does not list it (radio unplugged?); listed: ${names}`);
    } else {
      assert.ok(port, `${PORT_NAME} is listed (got: ${names})`);
      await ui(`(()=>{const s=document.getElementById('serial-ports');s.value=${JSON.stringify(port.id)};s.dispatchEvent(new Event('change'))})()`);
      assert.equal(await ui("document.getElementById('serial-connect').disabled"), false);
      await ui("document.getElementById('serial-connect').click()");
      assert.equal(await answer(tab.contents), 'chosen');
      await wait(() => shell.state().serialChooser === null && !raised(), 'chooser closed after Connect');
      assert.equal(await evaluate(tab.contents, 'window.openLast()'), 'opened', 'the chosen port opens and closes');
      assert.equal(await evaluate(tab.contents, 'window.known()'), 1);
      assert.equal(profile.permissions.state().serialPorts, 1);
      const embedded = tab.contents.mainFrame.frames.find((f) => f.origin === server.origin('cdn'))!;
      assert.equal(await embedded.executeJavaScript('window.known()'), 0, 'the embedded origin got nothing');
      const privateKnown = await evaluate<number>(privateShell.tabs.active!.contents, 'window.known()');
      assert.equal(privateKnown, 0, 'the private window does not inherit the choice');
      await command({ action: 'shield-panel', open: true }); await command({ action: 'permissions-clear' }); await command({ action: 'shield-panel', open: false });
      assert.equal(profile.permissions.state().serialPorts, 0);
      assert.equal(await evaluate(tab.contents, 'window.openLast()'), 'NetworkError', 'Block all forgets the port for new connections');
      pass(`${PORT_NAME}: Connect grants the chosen port to this origin only; it opens and closes; Block all forgets it`);
    }
  } finally {
    if (!shell.window.isDestroyed()) shell.window.destroy(); if (!privateShell.window.isDestroyed()) privateShell.window.destroy();
    await server.stop(); await fixture.stop();
  }
}
const timeout = setTimeout(() => { console.error(`Serial timeout: ${stage}`); app.exit(1); }, 120000);
void run().then(() => {
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/serial-results.json'), JSON.stringify({ results, notRun, port: PORT_NAME ?? null, versions: process.versions }, null, 2));
  console.log(`Serial summary: ${results.length} PASS, ${notRun.length} NOT RUN`); clearTimeout(timeout); app.exit(0);
}).catch((error: unknown) => { console.error(stage, error); clearTimeout(timeout); app.exit(1); });
