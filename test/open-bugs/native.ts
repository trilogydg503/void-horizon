/** Remaining M5/BUG-064 Windows gate: real dialogs, real replacement, fixture bytes only. */
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { FixtureServer, FIXTURE_FILTERS } from '../fixtures/server';
import { disableNativeOcclusionForTests, emulateFocusedPageForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-gates-'));
fs.writeFileSync(path.join(temporary, '.fixture'), 'Disposable native dialog fixture');
const downloads = path.join(temporary, 'downloads'); fs.mkdirSync(downloads);
app.setPath('userData', path.join(temporary, 'profile'));
app.setPath('downloads', downloads);
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
let stage = 'startup';
const checks: string[] = [];
const helpers: ChildProcess[] = [];
const delay = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 45000;
  while (Date.now() < end) { if (await predicate()) return; await delay(50); }
  throw new Error(`Native acceptance timeout: ${stage}`);
}
function pass(name: string): void { checks.push(name); console.log(`PASS [open-bugs-native] ${name}`); }
function automate(target: string, choice: 'replace' | 'decline'): Promise<void> {
  const child = spawn('powershell.exe', ['-NoProfile', '-STA', '-ExecutionPolicy', 'Bypass', '-File',
    path.join(ROOT, 'test/open-bugs/save-dialog.ps1'), '-FixtureId', String(process.pid), '-Target', target, '-Choice', choice],
  { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  helpers.push(child);
  let output = ''; child.stdout.on('data', (data: Buffer) => { output += data.toString(); });
  child.stderr.on('data', (data: Buffer) => { output += data.toString(); });
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { child.kill(); reject(new Error('Native dialog automation timeout')); }, 45000);
    child.once('error', error => { clearTimeout(timer); reject(error); });
    child.once('exit', code => {
      clearTimeout(timer);
      if (code === 0 && output.includes(choice === 'replace' ? 'NATIVE_OVERWRITE_CONFIRMED' : 'NATIVE_OVERWRITE_DECLINED')) resolve();
      else reject(new Error(`Native dialog helper exit=${code}: ${output}`));
    });
  });
}

async function run(): Promise<void> {
  assert.equal(process.platform, 'win32', 'Native acceptance requires Windows');
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); await fixture.start();
  const profile = createNormalProfile(HorizonShield.fromLists([{ name: 'Fixture', text: FIXTURE_FILTERS }]), 'persist:open-bugs-gates');
  const browser = new BrowserShell(ROOT, profile, { state: 'active', lists: [], detail: '' });
  try {
    await browser.open(`${fixture.origin('site')}/media.html?t=native-gates`);
    const tab = browser.tabs.active!;
    await wait(() => !tab.contents.isLoading());
    await emulateFocusedPageForTests(tab.contents);
    await tab.contents.executeJavaScript("window.gateToken=Math.random();window.gateTicks=0;document.querySelector('audio').addEventListener('timeupdate',()=>window.gateTicks++);document.querySelector('audio').play()", true);
    await wait(() => tab.contents.isCurrentlyAudible());
    const token = await tab.contents.executeJavaScript('window.gateToken') as number;
    const snapshot = (): Promise<{ token: number; ticks: number; paused: boolean }> => tab.contents.executeJavaScript(
      '({token:window.gateToken,ticks:window.gateTicks,paused:document.querySelector("audio").paused})') as Promise<{ token: number; ticks: number; paused: boolean }>;
    const generated = async (name: string, text: string): Promise<void> => {
      await tab.contents.executeJavaScript(`{ const a=document.createElement('a');a.download=${JSON.stringify(name)};a.href=URL.createObjectURL(new Blob([${JSON.stringify(text)}],{type:'text/plain'}));document.body.append(a);a.click(); }`, true);
    };
    const latest = (): ReturnType<BrowserShell['state']>['downloads'][number] => browser.state().downloads.at(-1)!;
    const target = path.join(temporary, 'replacement.txt');
    const original = 'Existing disposable file'; const replacement = 'Generated attachment replacement';
    fs.writeFileSync(target, original);
    stage = 'Ask off and Internet-zone marking';
    assert.equal(profile.downloads.askWhereToSave, false);
    await generated('ask-off.txt', replacement);
    await wait(() => latest()?.name === 'ask-off.txt' && latest().status === 'completed');
    assert.equal(fs.readFileSync(latest().path, 'utf8'), replacement);
    assert.match(fs.readFileSync(`${latest().path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
    assert.equal(latest().retryable, false);
    pass('M5: Ask off saves a page-generated attachment with exact bytes, no Retry and NTFS ZoneId=3');

    for (const choice of ['decline', 'replace'] as const) {
      stage = `real native overwrite ${choice}`;
      profile.downloads.setAskWhereToSave(true);
      browser.window.show(); browser.window.focus();
      const before = await snapshot();
      const helper = automate(target, choice);
      // Attach rejection handling before starting the real download; never stub showSaveDialog.
      await Promise.all([helper, generated('replacement.txt', replacement)]);
      await wait(() => latest()?.name === 'replacement.txt' && !latest().choosing && !latest().active);
      if (choice === 'decline') {
        assert.equal(fs.readFileSync(target, 'utf8'), original);
        assert.equal(latest().status, 'cancelled');
        pass('BUG-064: native Windows No then Cancel leaves the existing file unchanged');
      } else {
        assert.equal(latest().status, 'completed');
        assert.equal(fs.realpathSync.native(latest().path).toLowerCase(), fs.realpathSync.native(target).toLowerCase());
        assert.equal(fs.readFileSync(target, 'utf8'), replacement);
        assert.match(fs.readFileSync(`${target}:Zone.Identifier`, 'utf8'), /ZoneId=3/);
        pass('BUG-064/M5: real Windows overwrite confirmation replaces the selected existing file and retains ZoneId=3');
      }
      await wait(async () => (await snapshot()).ticks > before.ticks);
      const after = await snapshot();
      assert.equal(after.token, token); assert.equal(after.paused, false);
      assert.equal(tab.contents.isCurrentlyAudible(), true);
    }
    pass('Audio is King: native dialogs and replacement preserve the original document and advancing audio');
  } finally {
    for (const helper of helpers) if (helper.exitCode === null) helper.kill();
    if (!browser.window.isDestroyed()) browser.window.destroy();
    await fixture.stop();
  }
}
const watchdog = setTimeout(() => { console.error(`Native gate watchdog: ${stage}`); app.exit(1); }, 140000);
void run().then(() => {
  fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'test-results/open-bugs-native.json'), JSON.stringify({ checks, runtime: process.versions }, null, 2));
  clearTimeout(watchdog); console.log(`Open-bugs native summary: ${checks.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(`FAIL [open-bugs-native] ${stage}`, error); clearTimeout(watchdog); app.exit(1); });
