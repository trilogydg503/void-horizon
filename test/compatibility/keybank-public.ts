/** On-demand public landing-page probe. Never fills or submits a bank application. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { inspectorTarget, RequestInspector } from '../../src/main/shield/inspector';
import { initializeShield } from '../../src/main/shield/startup';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { ownerFilterCacheDir } from '../youtube-coverage/coverage';

const ROOT = path.join(__dirname, '../../..');
const DATA = process.argv.find(arg => arg.startsWith('--diagnostic-profile='))?.slice('--diagnostic-profile='.length);
if (!DATA || path.dirname(path.resolve(DATA)).toLowerCase() !== fs.realpathSync.native(os.tmpdir()).toLowerCase() ||
    !/^void-horizon-bank-public-[A-Za-z0-9]+$/.test(path.basename(DATA)) ||
    fs.lstatSync(DATA).isSymbolicLink() || fs.readdirSync(DATA).length !== 0) {
  throw new Error('Launch through tools/compatibility/keybank-public.mjs with its fresh temporary profile.');
}
const TARGET = 'https://ibx.key.com/ibxao/ao/index.html';
const INTERACTIVE = process.argv.includes('--interactive');
applyAppHardening(); registerUiScheme();
app.setPath('userData', DATA);
app.commandLine.appendSwitch('mute-audio');
app.on('window-all-closed', () => undefined);
const delay = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const startup = await initializeShield(ROOT, () => false, { cacheDir: ownerFilterCacheDir() });
  if (!startup?.strict) throw new Error('Protection unavailable');
  const profile = createPrivateProfile(startup.shield);
  profile.pipeline.configureModes(startup.status, startup.strict);
  profile.pipeline.setMode('strict');
  const inspector = new RequestInspector(true); inspector.open();
  const stop = profile.pipeline.addObserver(event => inspector.observe(event, 0));
  const shell = new BrowserShell(ROOT, profile, startup.status);
  let consoleErrors = 0;
  const failures: Array<{ code: number; main: boolean; target: string }> = [];
  const httpErrors: Array<{ status: number; target: string }> = [];
  const errorKinds: Record<string, number> = {};
  try {
    await shell.open();
    if (!INTERACTIVE) shell.window.hide();
    const tab = shell.tabs.active!;
    tab.contents.setAudioMuted(true);
    tab.contents.on('console-message', event => {
      if (event.level !== 'error' && event.level !== 'warning') return;
      consoleErrors++;
      const kind = /\b(TypeError|ReferenceError|SyntaxError|SecurityError|NotAllowedError)\b/.exec(event.message)?.[1] ?? 'other';
      errorKinds[kind] = (errorKinds[kind] ?? 0) + 1;
    });
    // Test-only CDP observation. Never reads cookies, headers, bodies or form data.
    tab.contents.debugger.attach('1.3');
    tab.contents.debugger.on('message', (_event, method, params: unknown) => {
      if (method !== 'Network.responseReceived' || httpErrors.length >= 50) return;
      const response = (params as { response?: { status?: unknown; url?: unknown } }).response;
      if (typeof response?.status === 'number' && response.status >= 400 && typeof response.url === 'string') {
        httpErrors.push({ status: response.status, target: inspectorTarget(response.url) });
      }
    });
    await tab.contents.debugger.sendCommand('Network.enable');
    tab.contents.on('did-fail-load', (_event, code, _description, url, main) => {
      if (failures.length < 50) failures.push({ code, main, target: inspectorTarget(url) });
    });
    const loading = shell.tabs.navigate(tab, TARGET).then(() => 'resolved', () => 'rejected');
    const load = await Promise.race([loading, delay(25000).then(() => 'timeout')]);
    if (INTERACTIVE) {
      shell.window.setTitle('VOID HORIZON — Bank diagnostic (temporary profile)');
      shell.window.show();
      tab.contents.openDevTools({ mode: 'detach' });
      console.log('Owner-operated diagnostic: close the test browser window when finished. No automatic clicks or form submission.');
      await new Promise<void>(resolve => {
        if (shell.window.isDestroyed()) resolve(); else shell.window.once('closed', resolve);
      });
    } else if (load !== 'timeout') await delay(5000);
    const snapshot = tab.contents.isDestroyed() ? Promise.resolve(null) : tab.contents.executeJavaScript(`({
      ready: document.readyState, scripts: document.scripts.length,
      inputs: document.querySelectorAll('input').length,
      buttons: document.querySelectorAll('button').length
    })`).catch(() => null);
    const structure: unknown = await Promise.race([snapshot, delay(2000).then(() => null)]);
    const report = { scope: INTERACTIVE ? 'owner-operated temporary profile; no automated form interaction; verdict pending owner' : 'public landing page only; no form input or click; NOT a signup verdict',
      observedAt: new Date().toISOString(), electron: process.versions.electron,
      mode: 'strict', http2Disabled: app.commandLine.hasSwitch('disable-http2'), load, structure, consoleErrors, errorKinds, failures, httpErrors,
      lists: startup.records.map(({ name, version, origin }) => ({ name, version, origin })),
      requests: inspector.state() };
    fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
    const name = INTERACTIVE ? 'bank-owner-diagnostic.json' : report.http2Disabled ? 'bank-public-http1.json' : 'bank-public.json';
    fs.writeFileSync(path.join(ROOT, 'test-results', name), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    stop(); inspector.dispose();
    const owned = shell.window.isDestroyed() ? [] : [shell.ui.webContents, ...shell.tabs.all.map(tab => tab.contents)];
    if (!shell.window.isDestroyed()) shell.window.destroy();
    for (let i = 0; i < 100 && owned.some(c => !c.isDestroyed()); i++) await delay(50);
    await disposePrivateProfile(profile);
  }
}
void run().then(() => app.exit(0), () => { console.error('Public probe failed (details withheld)'); app.exit(1); });
