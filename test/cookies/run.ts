/**
 * Opt-in third-party cookie blocking, in two launches that share one fixture profile
 * (`scripts/test-cookies.mjs`):
 *
 * - `--cookie-mode=off`: default profile; third-party cookies are sent. The keyboard-
 *   operated checkbox saves the choice and says it applies after a restart. Nothing
 *   reloads, and blocking does not start in this process.
 * - `--cookie-mode=on`: the saved choice is applied before app ready. Cross-site frames and
 *   subresources get no cookies and cannot set them, in normal and private sessions;
 *   top-level navigation keeps its cookies. Turning it off says it stays on until restart.
 *
 * The server's received Cookie headers are the evidence.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { app, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyThirdPartyCookiePolicy, thirdPartyCookiesBlocked } from '../../src/main/cookie-policy';
import { applyAppHardening } from '../../src/main/hardening';
import { PreferenceStore } from '../../src/main/preferences';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab, type Tab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { BrowserState, ShieldStatus } from '../../src/shared/browser';
import { captureArtifact } from '../capture';
import { CookieServer } from '../fixtures/cookie-server';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
const arg = (name: string): string => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? '';
const MODE = arg('cookie-mode');
const DATA = arg('cookie-data');
if ((MODE !== 'off' && MODE !== 'on') || !DATA.includes('void-horizon-cookies-')) { console.error('Use scripts/test-cookies.mjs'); process.exit(2); }
const PROFILE = path.join(DATA, 'profile'); app.setPath('userData', PROFILE);
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
// Same order as main.ts: the saved choice becomes a process-wide switch before app ready.
const preferences = PreferenceStore.open(PROFILE);
applyThirdPartyCookiePolicy(preferences.values.blockThirdPartyCookies);
app.on('window-all-closed', () => undefined);
const results: string[] = [];
let stage = 'startup';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>, ms = 15000): Promise<void> {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await predicate()) return; await delay(40); }
  throw new Error(`Timed out: ${stage}`);
}
const evaluate = async <T>(contents: WebContents, code: string): Promise<T> => await contents.executeJavaScript(code) as T;
function pass(name: string): void { results.push(name); console.log(`PASS [cookies ${MODE}] ${name}`); stage = `after ${name}`; }

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const server = new CookieServer(); await server.start();
  const shield = HorizonShield.fromLists([{ name: 'Cookie fixture', text: '! Cookie fixture: no network rules' }]);
  const status: ShieldStatus = { state: 'active', detail: 'Cookie fixture', lists: [] };
  const profile = createNormalProfile(shield, 'persist:cookies', PROFILE);
  const shell = new BrowserShell(ROOT, profile, status, preferences);
  const ui = shell.ui.webContents;
  const command = (c: unknown): Promise<BrowserState> => evaluate(ui, `window.horizon.command(${JSON.stringify(c)})`);
  const text = (id: string): Promise<string> => evaluate(ui, `document.getElementById(${JSON.stringify(id)}).textContent`);
  const visit = async (owner: BrowserShell, url: string): Promise<Tab> => {
    const tab = owner.tabs.active!; await owner.tabs.navigate(tab, url);
    await wait(() => !tab.contents.isLoading()); await delay(300); return tab;
  };
  // First-party sign-in on the embed site, then a site page embedding it.
  const embedded = async (owner: BrowserShell, token: string): Promise<{ frame: string[]; pixel: string[]; inFrame: { cookie: string; storage: string | null } }> => {
    await visit(owner, `${server.origin('embed')}/set?t=${token}-set`);
    const tab = await visit(owner, `${server.origin('site')}/page?t=${token}`);
    await wait(() => server.cookies(token, '/frame').length > 0 && server.cookies(token, '/pixel').length > 0);
    const frame = tab.contents.mainFrame.frames.find((f) => f.url.includes('/frame'))!;
    return { frame: server.cookies(token, '/frame'), pixel: server.cookies(token, '/pixel'), inFrame: await frame.executeJavaScript('window.report()') as { cookie: string; storage: string | null } };
  };
  const cookieNames = async (session: Electron.Session): Promise<string[]> => (await session.cookies.get({ domain: 'embed.localhost' })).map((c) => c.name).sort();
  const others: BrowserShell[] = [];
  try {
    await shell.open(); shell.window.show();
    if (MODE === 'off') {
      assert.equal(thirdPartyCookiesBlocked(), false); assert.equal(preferences.values.blockThirdPartyCookies, false);
      const before = await embedded(shell, 'default');
      assert.deepEqual(before.frame, ['none=1']); assert.deepEqual(before.pixel, ['none=1']);
      assert.ok((await cookieNames(profile.session)).includes('framed'), 'a cross-site frame can set cookies by default');
      assert.equal(before.inFrame.storage, null, 'embedded storage is already partitioned');
      pass('default: third-party frames and subresources receive and set cookies; lax cookies stay first-party; storage is partitioned');

      stage = 'opt in';
      const page = shell.tabs.active!; const marker = await evaluate<number>(page.contents, 'window.pageMarker');
      await command({ action: 'shield-panel', open: true });
      await wait(async () => /^Off\./.test(await text('cookie-status')));
      ui.focus(); await evaluate(ui, "document.getElementById('cookie-block').focus()");
      ui.sendInputEvent({ type: 'keyDown', keyCode: 'Space' }); ui.sendInputEvent({ type: 'keyUp', keyCode: 'Space' });
      await wait(() => preferences.values.blockThirdPartyCookies);
      await wait(async () => /takes effect after you restart VOID HORIZON/i.test(await text('cookie-status')));
      assert.equal(await evaluate<boolean>(ui, "document.getElementById('cookie-block').checked"), true);
      assert.equal((JSON.parse(fs.readFileSync(path.join(PROFILE, 'preferences.json'), 'utf8')) as { blockThirdPartyCookies: boolean }).blockThirdPartyCookies, true);
      assert.equal(thirdPartyCookiesBlocked(), false, 'the running process is not claimed to be blocking');
      assert.equal(await evaluate<number>(page.contents, 'window.pageMarker'), marker, 'no reload');
      await command({ action: 'shield-panel', open: false });
      const still = await embedded(shell, 'pending');
      assert.deepEqual(still.frame, ['none=1; framed=1']);
      await assert.rejects(command({ action: 'block-third-party-cookies', enabled: true }), 'panel closed');
      await assert.rejects(command({ action: 'block-third-party-cookies', enabled: 'yes' }));
      pass('keyboard opt-in saves the choice, says it applies after restart, reloads nothing and does not claim blocking before then');
    } else {
      assert.equal(preferences.values.blockThirdPartyCookies, true, 'the choice saved by the first launch loads');
      assert.equal(thirdPartyCookiesBlocked(), true);
      await profile.session.cookies.remove(`${server.origin('embed')}/`, 'framed').catch(() => undefined);
      const blocked = await embedded(shell, 'blocked');
      assert.deepEqual(blocked.frame, ['']); assert.deepEqual(blocked.pixel, ['']);
      assert.equal(blocked.inFrame.cookie, '');
      assert.equal((await cookieNames(profile.session)).includes('framed'), false, 'a cross-site frame cannot set cookies');
      assert.ok((await cookieNames(profile.session)).includes('none'), 'first-party cookies remain stored');
      pass('saved choice applies before the first request: cross-site frames and subresources send no cookies and cannot set them');

      stage = 'first party';
      await visit(shell, `${server.origin('embed')}/landing?t=top-level`);
      assert.deepEqual(server.cookies('top-level', '/landing'), ['none=1; lax=1']);
      pass('top-level navigation to the embedded site stays first-party and keeps its cookies (sign-in flows)');

      stage = 'private';
      const privateProfile = createPrivateProfile(shield); const privateShell = new BrowserShell(ROOT, privateProfile, status); others.push(privateShell);
      await privateShell.open();
      const privateRun = await embedded(privateShell, 'private');
      assert.deepEqual(privateRun.frame, ['']); assert.deepEqual(privateRun.pixel, ['']);
      await privateShell.command({ action: 'shield-panel', open: true });
      await wait(async () => evaluate<boolean>(privateShell.ui.webContents, "document.getElementById('cookie-block').checked && document.getElementById('cookie-block').disabled"));
      assert.match(await evaluate<string>(privateShell.ui.webContents, "document.getElementById('cookie-status').textContent"), /On for this launch, as chosen in the normal window/);
      await assert.rejects(privateShell.command({ action: 'block-third-party-cookies', enabled: false }));
      const privateContents = [privateShell.ui.webContents, ...privateShell.tabs.all.map((t) => t.contents)];
      privateShell.window.destroy(); await wait(() => privateContents.every((c) => c.isDestroyed()));
      await disposePrivateProfile(privateProfile);
      pass('private sessions block too; their panel shows the launch state read-only and cannot change it');

      stage = 'opt out';
      const page = shell.tabs.active!; const marker = await evaluate<number>(page.contents, 'window.pageMarker');
      await command({ action: 'shield-panel', open: true });
      await wait(async () => /^On in every window since this launch\./.test(await text('cookie-status')));
      await evaluate(ui, "document.getElementById('cookie-row').scrollIntoView({block:'center'})"); await delay(150);
      await captureArtifact(ui, path.join(ROOT, 'test-results/cookies-panel.png'));
      ui.focus(); await evaluate(ui, "document.getElementById('cookie-block').focus()");
      ui.sendInputEvent({ type: 'keyDown', keyCode: 'Space' }); ui.sendInputEvent({ type: 'keyUp', keyCode: 'Space' });
      await wait(() => !preferences.values.blockThirdPartyCookies);
      await wait(async () => /still on until you restart VOID HORIZON/i.test(await text('cookie-status')));
      assert.equal(await evaluate<number>(page.contents, 'window.pageMarker'), marker, 'no reload');
      await command({ action: 'shield-panel', open: false });
      const after = await embedded(shell, 'still-on');
      assert.deepEqual(after.frame, ['']);
      pass('opting out saves the choice and truthfully stays on until restart; nothing reloads');
    }
  } finally {
    for (const s of [shell, ...others]) if (!s.window.isDestroyed()) s.window.destroy();
    await server.stop();
  }
}

const timer = setTimeout(() => { console.error(`Cookie suite timeout: ${stage}`); app.exit(1); }, 90000);
void run().then(() => {
  clearTimeout(timer);
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, `test-results/cookies-${MODE}-results.json`), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Cookies ${MODE} summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(`Failure during ${stage}:`, error); clearTimeout(timer); app.exit(1); });
