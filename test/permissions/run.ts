/** Actual Chromium checks/requests. Fake capture devices only, never fake permission UI. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, session, WebContentsView, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab, WEBSITE_WEB_PREFERENCES } from '../../src/main/tabs';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserCommand, BrowserState, ShieldStatus } from '../../src/shared/browser';
import type { PermissionKind } from '../../src/shared/permissions';
import { PermissionStore } from '../../src/main/permission-store';
import { PermissionServer } from '../fixtures/permission-server';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { captureArtifact } from '../capture';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-permissions-')); app.setPath('userData', path.join(DATA, 'profile'));
app.commandLine.appendSwitch('use-fake-device-for-media-stream'); // test-only synthetic camera/microphone, consent policy stays real
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme(); app.on('window-all-closed', () => undefined);
const results: string[] = []; let stage = 'startup';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> { const end = Date.now() + 20000; while (Date.now() < end) { if (await predicate()) return; await delay(30); } throw new Error(`Timed out: ${stage}`); }
const evaluate = async <T>(contents: WebContents, code: string, gesture = false): Promise<T> => await contents.executeJavaScript(code, gesture) as T;
function pass(name: string): void { results.push(name); console.log(`PASS [permissions] ${name}`); stage = `after ${name}`; }
async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const server = new PermissionServer(); const fixture = new FixtureServer(); await server.start(); await fixture.start();
  const shield = HorizonShield.fromLists([{ name: 'Permission fixture', text: FIXTURE_FILTERS.replace('||tracker.localhost^', '! Keep opaque permission fixture reachable') }]); const status: ShieldStatus = { state: 'active', detail: 'Permission fixture', lists: [] };
  const profile = createNormalProfile(shield, 'persist:permissions-normal', DATA); const shell = new BrowserShell(ROOT, profile, status);
  const privateProfile = createPrivateProfile(shield); const privateShell = new BrowserShell(ROOT, privateProfile, status);
  const command = (c: BrowserCommand): Promise<BrowserState> => evaluate(shell.ui.webContents, `window.horizon.command(${JSON.stringify(c)})`);
  const url = server.origin('site') + '/top'; const top = server.origin('site'); const embed = server.origin('cdn');
  const set = async (kind: PermissionKind, allowed: boolean, origin = top): Promise<void> => {
    await command({ action: 'shield-panel', open: true });
    await command({ action: 'permission-set', id: shell.tabs.active!.id, top, origin, kind, allowed });
  };
  const otherShells: BrowserShell[] = [];
  try {
    await shell.open(url); shell.window.show(); await privateShell.open(url);
    const tab = shell.tabs.active!;
    await wait(() => tab.contents.mainFrame.frames.length === 2 && shell.state().permissions.origins.includes(embed));
    const marker = await evaluate<number>(tab.contents, 'window.marker');
    const states = await evaluate<Record<string, string>>(tab.contents, 'states()');
    assert.deepEqual(states, { camera: 'denied', microphone: 'denied', geolocation: 'denied', notifications: 'denied', 'clipboard-read': 'denied' });
    assert.equal(await evaluate(tab.contents, 'Notification.requestPermission()', true), 'denied');
    assert.equal(await evaluate(tab.contents, 'media(true, true)', true), 'NotAllowedError');
    assert.equal(profile.permissions.state(tab.contents).origins.includes(server.origin('tracker')), false);
    assert.ok(server.seen.some((x) => x.endsWith('/frame')));
    pass('default checks and real notification/media requests deny; live frame origins exclude opaque sandbox frames');

    await set('camera', true);
    assert.equal(await evaluate(tab.contents, 'media(false, true)', true), 'video');
    assert.equal(await evaluate(tab.contents, 'media(true, true)', true), 'NotAllowedError');
    await evaluate(tab.contents, 'stopMedia()'); await set('microphone', true);
    assert.equal(await evaluate(tab.contents, 'media(true, true)', true), 'audio,video'); await evaluate(tab.contents, 'stopMedia()');
    assert.equal(await evaluate<number>(tab.contents, 'window.marker'), marker);
    pass('camera and microphone are independent; combined capture requires both and changes never reload');

    const frame = tab.contents.mainFrame.frames.find((f) => f.origin === embed)!;
    assert.equal(await frame.executeJavaScript('media(false, true)', true), 'NotAllowedError');
    await set('camera', true, embed); assert.equal(await frame.executeJavaScript('media(false, true)', true), 'video'); await frame.executeJavaScript('stopMedia()');
    const sameOriginTop = shell.tabs.createTab(profile); await shell.tabs.navigate(sameOriginTop, embed + '/frame');
    assert.equal(await evaluate(sameOriginTop.contents, 'media(false, true)', true), 'NotAllowedError');
    shell.tabs.activate(tab.id);
    await set('camera', false, embed); assert.equal(await frame.executeJavaScript('media(false, true)', true), 'NotAllowedError');
    pass('embedded grant stays scoped to its exact requesting and top-page origins; direct navigation and revocation deny');

    await assert.rejects(set('notifications', true, embed));
    assert.equal(await evaluate(tab.contents, 'navigator.mediaDevices.getDisplayMedia({video:true}).then(s => {s.getTracks().forEach(t=>t.stop());return "granted"},e=>e.name)', true), 'NotAllowedError');
    await evaluate(tab.contents, `(()=>{const f=document.createElement('iframe');f.id='ambiguous';f.allow='camera; microphone';f.src=${JSON.stringify(server.origin('tracker') + '/frame')};document.body.append(f)})()`);
    await wait(() => shell.state().permissions.origins.includes(server.origin('tracker')));
    await set('camera', true, server.origin('tracker'));
    const ambiguous = tab.contents.mainFrame.frames.find((f) => f.origin === server.origin('tracker'))!;
    assert.equal(await ambiguous.executeJavaScript('media(false,true)', true), 'NotAllowedError');
    await evaluate(tab.contents, "document.getElementById('opaque').remove()");
    await wait(() => tab.contents.mainFrame.frames.length === 2);
    assert.equal(await ambiguous.executeJavaScript('media(false,true)', true), 'video'); await ambiguous.executeJavaScript('stopMedia()');
    await evaluate(tab.contents, "document.getElementById('ambiguous').remove()");
    pass('screen capture and embedded notifications deny; ambiguous opaque-origin requests fail closed until the ambiguity disappears');

    await command({ action: 'shield-panel', open: false });
    await evaluate(tab.contents, "void(document.getElementById('request').onclick=()=>window.open(location.origin+'/frame'))");
    shell.window.focus(); tab.contents.focus(); await delay(100);
    const point = await evaluate<{ x: number; y: number }>(tab.contents, "(()=>{const r=document.getElementById('request').getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)}})()");
    tab.contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point }); tab.contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point });
    await wait(() => shell.tabs.all.some((t) => t.openerId === tab.id && t.contents.getURL() === top + '/frame'));
    const popup = shell.tabs.all.find((t) => t.openerId === tab.id)!;
    assert.equal(await evaluate(popup.contents, 'media(false,true)', true), 'video'); await evaluate(popup.contents, 'stopMedia()');
    await shell.tabs.closeTab(popup.id); shell.tabs.activate(tab.id);
    for (let i = 0; i < 4; i++) {
      const ephemeral = createPrivateProfile(shield); const transient = new BrowserShell(ROOT, ephemeral, status); await transient.open(top + '/frame');
      await wait(() => transient.state().permissions.origins.includes(top));
      await transient.command({ action: 'shield-panel', open: true });
      await transient.command({ action: 'permission-set', id: transient.tabs.active!.id, top, origin: top, kind: 'camera', allowed: true });
      const contents = transient.tabs.active!.contents; const ui = transient.ui.webContents; transient.window.destroy();
      await wait(() => contents.isDestroyed() && ui.isDestroyed()); await disposePrivateProfile(ephemeral);
      assert.deepEqual(ephemeral.permissions.state().grants, []);
      const view = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: ephemeral.session } }); await view.webContents.loadURL(top + '/frame');
      assert.equal(await evaluate(view.webContents, 'media(false,true)', true), 'NotAllowedError'); view.webContents.close();
    }
    pass('user-initiated popups inherit scoped choices before requests; repeated private disposal clears grants and leaves retained sessions denying');

    for (const kind of ['location', 'notifications', 'clipboard-read'] as const) await set(kind, true);
    const allowedStates = await evaluate<Record<string, string>>(tab.contents, 'states()');
    assert.equal(allowedStates.geolocation, 'granted'); assert.equal(allowedStates.notifications, 'granted'); assert.equal(allowedStates['clipboard-read'], 'granted');
    assert.equal(await evaluate(tab.contents, 'Notification.requestPermission()', true), 'granted');
    await set('notifications', false); assert.equal(await evaluate(tab.contents, 'Notification.requestPermission()', true), 'denied');
    assert.equal(await evaluate(privateShell.tabs.active!.contents, 'media(true, true)', true), 'NotAllowedError');
    const restartProfile = createNormalProfile(shield, 'persist:permissions-restart', DATA); const restarted = new BrowserShell(ROOT, restartProfile, status); otherShells.push(restarted); await restarted.open(top + '/frame');
    assert.equal(await evaluate(restarted.tabs.active!.contents, 'media(false, true)', true), 'video'); await evaluate(restarted.tabs.active!.contents, 'stopMedia()');
    pass('location/notification/clipboard checks honor choices without reading clipboard or displaying notifications; normal persistence and private defaults hold');

    const before = fs.readFileSync(path.join(DATA, 'permissions.json'), 'utf8');
    await privateShell.command({ action: 'shield-panel', open: true });
    await privateShell.command({ action: 'permission-set', id: privateShell.tabs.active!.id, top, origin: top, kind: 'camera', allowed: true });
    assert.equal(await evaluate(privateShell.tabs.active!.contents, 'media(false, true)', true), 'video'); await evaluate(privateShell.tabs.active!.contents, 'stopMedia()');
    assert.equal(fs.readFileSync(path.join(DATA, 'permissions.json'), 'utf8'), before);
    await assert.rejects(privateShell.command({ action: 'permission-set', id: tab.id, top, origin: top, kind: 'camera', allowed: true }));
    const privateUi = privateShell.ui.webContents;
    privateShell.window.destroy(); await wait(() => !session.fromPartition(privateProfile.partition).getStoragePath() && !privateProfile.permissions.state().origins.length && privateUi.isDestroyed() && privateShell.tabs.all.length === 0);
    await disposePrivateProfile(privateProfile); assert.deepEqual(privateProfile.permissions.state().grants, []);
    const nextPrivate = createPrivateProfile(shield); const nextPrivateShell = new BrowserShell(ROOT, nextPrivate, status); otherShells.push(nextPrivateShell); await nextPrivateShell.open(top + '/frame');
    assert.equal(await evaluate(nextPrivateShell.tabs.active!.contents, 'media(false, true)', true), 'NotAllowedError');
    pass('private grants remain memory-only, ownership-bound, and disappear after destruction/disposal');

    await command({ action: 'shield-panel', open: true });
    await assert.rejects(evaluate(shell.ui.webContents, `window.horizon.command(${JSON.stringify({ action: 'permission-set', id: tab.id, top, origin: top, kind: 'camera', allowed: true, partition: 'persist:horizon' })})`));
    await assert.rejects(command({ action: 'permission-set', id: tab.id, top, origin: server.origin('tracker'), kind: 'camera', allowed: true }));
    const rogue = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: profile.session } });
    await rogue.webContents.loadURL(top + '/frame'); assert.equal(await evaluate(rogue.webContents, 'media(false, true)', true), 'NotAllowedError'); rogue.webContents.close();
    assert.equal(await evaluate(tab.contents, 'typeof window.horizon + ":" + typeof window.require'), 'undefined:undefined');
    await shell.tabs.navigate(tab, fixture.origin('site') + '/basic.html?t=permission-shield');
    await assert.rejects(command({ action: 'permission-set', id: tab.id, top, origin: top, kind: 'camera', allowed: true }));
    assert.equal(fixture.seen('permission-shield').some((r) => r.host === 'ads' && r.path === '/ad.js'), false);
    pass('malformed IPC, foreign tabs, stale top origins, opaque origins and unregistered contents cannot grant; first-request Shield remains active');

    await shell.tabs.navigate(tab, fixture.origin('cdn') + '/annoyance.html?t=permission-audio');
    await evaluate(tab.contents, "document.querySelector('audio').play()", true); await wait(() => tab.contents.isCurrentlyAudible());
    const audioMarker = await evaluate<number>(tab.contents, 'window.pageMarker'); const time = await evaluate<number>(tab.contents, "document.querySelector('audio').currentTime");
    await command({ action: 'shield-panel', open: true }); await command({ action: 'permissions-clear' });
    assert.deepEqual(PermissionStore.open(DATA).entries, []); await delay(180);
    assert.equal(await evaluate<number>(tab.contents, 'window.pageMarker'), audioMarker); assert.ok(await evaluate<number>(tab.contents, "document.querySelector('audio').currentTime") > time); assert.ok(tab.contents.isCurrentlyAudible());
    await shell.tabs.navigate(tab, url); assert.equal(await evaluate(tab.contents, 'media(false, true)', true), 'NotAllowedError');
    await command({ action: 'shield-panel', open: true });
    await evaluate(shell.ui.webContents, "document.getElementById('site-permissions').open = true; document.getElementById('permission-camera').focus()");
    shell.ui.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'End' }); shell.ui.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Return' });
    await wait(() => shell.state().permissions.grants.some((g) => g.kind === 'camera' && g.top === top && g.origin === top));
    shell.window.setSize(640, 400); await delay(250);
    await evaluate(shell.ui.webContents, "document.getElementById('permission-camera').scrollIntoView({block:'center'})"); await delay(180);
    assert.ok(await evaluate<boolean>(shell.ui.webContents, "(()=>{const r=document.getElementById('permission-camera').getBoundingClientRect(); return r.top>=132 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth})()"));
    await captureArtifact(shell.ui.webContents, path.join(ROOT, 'test-results/permissions-panel.png'));
    pass('Block all persists without interrupting audio; native keyboard choices and minimum-size permission controls remain usable');
    let crashed = false; tab.contents.once('render-process-gone', () => { crashed = true; });
    tab.contents.forcefullyCrashRenderer(); await wait(() => crashed);
    assert.deepEqual(shell.state().permissions.origins, []); assert.equal(shell.state().permissions.top, '');
    await assert.rejects(command({ action: 'permission-set', id: tab.id, top, origin: top, kind: 'camera', allowed: true }));
    await shell.tabs.navigate(tab, url); await wait(() => shell.state().permissions.origins.includes(top));
    assert.equal(await evaluate(tab.contents, 'media(false,true)', true), 'video'); await evaluate(tab.contents, 'stopMedia()');
    pass('renderer crash produces empty permission context without publication errors; owned navigation recovers existing scoped choices');

    stage = 'BUG-039 refused choice';
    const fullDir = path.join(DATA, 'full'); fs.mkdirSync(fullDir, { recursive: true });
    fs.writeFileSync(path.join(fullDir, 'permissions.json'), JSON.stringify({ schema: 1, grants: Array.from({ length: 500 }, (_, i) => ({ top: `https://full-${i}.example`, origin: `https://full-${i}.example`, kind: 'camera' })) }));
    const fullProfile = createNormalProfile(shield, 'persist:permissions-full', fullDir); const full = new BrowserShell(ROOT, fullProfile, status); otherShells.push(full);
    await full.open(top + '/frame'); await wait(() => full.state().permissions.origins.includes(top));
    await full.command({ action: 'shield-panel', open: true });
    await wait(() => evaluate<boolean>(full.ui.webContents, "!!document.getElementById('permission-camera') && !document.getElementById('permission-camera').disabled"));
    await evaluate(full.ui.webContents, "(()=>{document.getElementById('site-permissions').open=true;const s=document.getElementById('permission-camera');s.value='allow';s.dispatchEvent(new Event('change'))})()");
    await wait(async () => await evaluate<string>(full.ui.webContents, "document.getElementById('message').textContent") === 'Browser command failed.');
    assert.equal(fullProfile.permissions.state().grants.length, 500);
    assert.equal(fullProfile.permissions.state().grants.some((g) => g.top === top), false);
    assert.equal(await evaluate<string>(full.ui.webContents, "document.getElementById('permission-camera').value"), 'block');
    pass('BUG-039: a refused choice re-renders the actual Block state and keeps the failure message');

    stage = 'BUG-040 off-page revoke';
    const embedded = (): Electron.WebFrameMain => tab.contents.mainFrame.frames.find((f) => f.origin === embed)!;
    await shell.tabs.navigate(tab, url); await wait(() => shell.state().permissions.origins.includes(embed));
    await set('camera', true, embed);
    assert.equal(await embedded().executeJavaScript('media(false, true)', true), 'video'); await embedded().executeJavaScript('stopMedia()');
    await shell.tabs.navigate(tab, fixture.origin('site') + '/basic.html?t=bug040');
    await wait(() => !shell.state().permissions.origins.includes(embed));
    await command({ action: 'shield-panel', open: true });
    await evaluate(shell.ui.webContents, "document.getElementById('site-permissions').open = true");
    const row = `[...document.querySelectorAll('#permission-grants li')].find((li) => li.firstElementChild.textContent === ${JSON.stringify(`${embed} embedded on ${top} · Camera`)})`;
    await wait(() => evaluate<boolean>(shell.ui.webContents, `!!${row}`));
    assert.equal(await evaluate<number>(shell.ui.webContents, `${row}.firstElementChild.children.length`), 0, 'origins render as text');
    assert.equal(await evaluate<string>(shell.ui.webContents, `${row}.querySelector('button').getAttribute('aria-label')`), `Block Camera for ${embed} on ${top}`);
    await evaluate(shell.ui.webContents, `${row}.scrollIntoView({block:'center'})`); await delay(180);
    await captureArtifact(shell.ui.webContents, path.join(ROOT, 'test-results/permissions-grants.png'));
    await evaluate(shell.ui.webContents, `${row}.querySelector('button').focus()`); shell.ui.webContents.focus();
    shell.ui.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Return' }); shell.ui.webContents.sendInputEvent({ type: 'char', keyCode: '\r' }); shell.ui.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Return' });
    await wait(() => !shell.state().permissions.grants.some((g) => g.origin === embed && g.kind === 'camera'));
    assert.ok(shell.state().permissions.grants.some((g) => g.top === top && g.origin === top && g.kind === 'camera'), 'other choices stay');
    assert.equal(PermissionStore.open(DATA).entries.some((g) => g.origin === embed), false);
    await wait(() => evaluate<boolean>(shell.ui.webContents, "document.getElementById('shield-panel').contains(document.activeElement) && document.activeElement !== document.body"));
    // Raw payloads: the trusted bridge must refuse whatever its parser and owner checks refuse.
    const revoke = (payload: Record<string, unknown>): Promise<unknown> => evaluate(shell.ui.webContents, `window.horizon.command(${JSON.stringify({ action: 'permission-revoke', ...payload })})`);
    await assert.rejects(revoke({ top, origin: embed, kind: 'camera' }), 'no such choice');
    await assert.rejects(revoke({ top, origin: top, kind: 'camera', id: tab.id }), 'extra field');
    await assert.rejects(revoke({ top: 'javascript:alert(1)', origin: top, kind: 'camera' }), 'non-origin');
    await command({ action: 'shield-panel', open: false });
    await assert.rejects(revoke({ top, origin: top, kind: 'camera' }), 'panel closed');
    assert.ok(shell.state().permissions.grants.some((g) => g.top === top && g.origin === top && g.kind === 'camera'));
    await shell.tabs.navigate(tab, url); await wait(() => shell.state().permissions.origins.includes(embed));
    assert.equal(await embedded().executeJavaScript('media(false, true)', true), 'NotAllowedError');
    pass('BUG-040: saved Allows list as text; keyboard Block revokes an off-page embedded choice, later real requests deny and other choices stay');
  } finally {
    if (!shell.window.isDestroyed()) shell.window.destroy(); if (!privateShell.window.isDestroyed()) privateShell.window.destroy();
    for (const s of otherShells) if (!s.window.isDestroyed()) s.window.destroy();
    await server.stop(); await fixture.stop();
  }
}
const timeout = setTimeout(() => { console.error(`Permission timeout: ${stage}`); app.exit(1); }, 120000);
void run().then(() => { fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'test-results/permissions-results.json'), JSON.stringify({ results, versions: process.versions }, null, 2)); console.log(`Permission summary: ${results.length} PASS`); clearTimeout(timeout); app.exit(0); }).catch((error: unknown) => { console.error(stage, error); clearTimeout(timeout); app.exit(1); });
