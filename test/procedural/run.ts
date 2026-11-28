/**
 * BUG-142 native procedural-cosmetics suite: EasyList-shaped `#?#…:has-text(…)` rules against real
 * pages, through the bundled sandboxed preload.
 *
 * Loopback fixture only (site/cdn.localhost), TEMP profiles, visible test window. "Hidden" means the
 * element's computed `display` is `none` in the page; the page's own world is checked for leaks.
 *
 * Run: npm run build; npm run test:procedural
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { app } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile, type BrowsingProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { HorizonShield } from '../../src/main/shield/shield';
import { siteOf } from '../../src/main/shield/site';
import { isWebsiteTab, type Tab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import type { ShieldStatus } from '../../src/shared/browser';
import { listenLoopback } from '../fixtures/loopback';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-procedural-')));
app.on('window-all-closed', () => undefined);

/** EasyList-shaped fixture rules, in the `#?#` form EasyList and Fanboy use. */
const FILTERS = [
  '! VOID HORIZON procedural-cosmetics fixture list (test-only)',
  'site.localhost#?#.card:has-text(Sponsored)',
  'site.localhost#?#.row:has(> .label:has-text(/^Promoted$/))',
  'site.localhost#?#.badge:has-text(Ad):upward(.tile)',
  'site.localhost#?#.card:has-text(Remove me):remove()',
  'site.localhost##.plain-ad',
].join('\n');

const PAGE = `<!doctype html><title>procedural fixture</title>
<div class="card" id="sponsored">Sponsored offer</div>
<div class="card" id="news">Real news</div>
<div class="row" id="promoted"><span class="label">Promoted</span></div>
<div class="row" id="promoted-extra"><span class="label">Promoted extra</span></div>
<div class="tile" id="tile"><p><span class="badge">Ad</span></p></div>
<div class="card" id="remove-me">Remove me</div>
<div class="plain-ad" id="plain">plain</div>
<script>
  setTimeout(() => { const late = document.createElement('div'); late.className = 'card'; late.id = 'late';
    late.textContent = 'Sponsored later'; document.body.append(late); }, 400);
  setTimeout(() => { document.getElementById('news').textContent = 'Now Sponsored'; }, 900);
</script>`;

let stage = 'startup';
const results: string[] = [];
const timer = setTimeout(() => { console.error(`Procedural suite timeout at: ${stage}`); app.exit(1); }, 120000);
process.on('uncaughtException', (error) => { console.error(stage, error); app.exit(1); });
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>, what: string, timeoutMs = 8000): Promise<void> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) { if (await predicate()) return; await delay(50); }
  throw new Error(`Timed out: ${stage}: ${what}`);
}
function pass(name: string): void { results.push(name); console.log(`PASS [procedural] ${name}`); }

let port = 0;
const server = http.createServer((request, response) => {
  response.setHeader('cache-control', 'no-store');
  response.setHeader('content-type', 'text/html; charset=utf-8');
  response.end(PAGE);
  void request;
});

const IDS = ['sponsored', 'news', 'promoted', 'promoted-extra', 'tile', 'remove-me', 'plain', 'late'] as const;
type Visibility = Record<(typeof IDS)[number], 'hidden' | 'shown' | 'absent'>;
const visibility = (tab: Tab): Promise<Visibility> => tab.contents.executeJavaScript(`(() => {
  const out = {};
  for (const id of ${JSON.stringify(IDS)}) {
    const el = document.getElementById(id);
    out[id] = el === null ? 'absent' : getComputedStyle(el).display === 'none' ? 'hidden' : 'shown';
  }
  return out;
})()`) as Promise<Visibility>;

async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  port = await listenLoopback(server);
  const shield = HorizonShield.fromLists([{ name: 'Procedural fixture', text: FILTERS }]);
  const status: ShieldStatus = { state: 'active', lists: [{ title: 'Procedural fixture', version: 'test' }], detail: '' };
  const profile = createNormalProfile(shield, `persist:procedural-${process.pid}`);
  const shell = new BrowserShell(ROOT, profile, status);
  let privateProfile: BrowsingProfile | undefined;
  let privateShell: BrowserShell | undefined;

  const load = async (owner: BrowserShell, owned: BrowsingProfile, host: 'site' | 'cdn'): Promise<Tab> => {
    const tab = owner.tabs.createTab(owned);
    await owner.tabs.navigate(tab, `http://${host}.localhost:${port}/page.html`);
    await wait(() => !tab.contents.isLoading(), 'page loaded');
    // Let the late element and the text change happen, plus one paced re-scan.
    await delay(1600);
    return tab;
  };
  const expectFullyApplied = async (tab: Tab): Promise<void> => {
    await wait(async () => { const v = await visibility(tab); return v.late === 'hidden' && v.news === 'hidden'; }, 'late changes hidden');
    assert.deepEqual(await visibility(tab), {
      sponsored: 'hidden', news: 'hidden', promoted: 'hidden', 'promoted-extra': 'shown', tile: 'hidden',
      'remove-me': 'shown', plain: 'hidden', late: 'hidden',
    });
  };

  try {
    await shell.open('about:blank'); shell.window.show();

    // 1. Rules apply on first load, through the sandboxed, bundled preload.
    stage = 'first load';
    const tab = await load(shell, profile, 'site');
    await wait(async () => (await visibility(tab)).sponsored === 'hidden', ':has-text hides on load');
    const first = await visibility(tab);
    assert.equal(first.sponsored, 'hidden', ':has-text(Sponsored)');
    assert.equal(first.promoted, 'hidden', ':has(> .label:has-text(/^Promoted$/))');
    assert.equal(first['promoted-extra'], 'shown', 'the anchored regex does not match "Promoted extra"');
    assert.equal(first.tile, 'hidden', ':upward(.tile) hides the ancestor tile');
    assert.equal(first.plain, 'hidden', 'ordinary ## rules still apply (control)');
    pass(':has-text, regex text, nested :has and :upward rules hide their elements; non-matching ones stay');

    // 2. Content added or changed after load is caught by the paced re-scan.
    stage = 'late changes';
    await expectFullyApplied(tab);
    pass('elements added or whose text changes after load are hidden by the paced re-scan');

    // 3. Action rules are never applied: Horizon Shield hides only, and does not remove page nodes.
    stage = 'action rule';
    assert.equal((await visibility(tab))['remove-me'], 'shown');
    pass('a :remove() action rule is not applied (hide-only)');

    // 4. Nothing reaches the page's own world.
    stage = 'isolation';
    const leaks = await tab.contents.executeJavaScript(
      `[typeof require, typeof process, typeof ipcRenderer, typeof load, typeof sources, typeof querySelectorAll, typeof module].join(',')`) as string;
    assert.equal(leaks, 'undefined,undefined,undefined,undefined,undefined,undefined,undefined');
    pass('the page world sees no require, process, IPC or bundled matcher globals');

    // 5. Scoped to the listed site: the same page on another host keeps everything.
    stage = 'other host';
    const other = await load(shell, profile, 'cdn');
    assert.deepEqual(Object.values(await visibility(other)).filter((state) => state === 'hidden'), []);
    pass('the same page on an unlisted host keeps every element');
    await shell.tabs.closeAll();

    // 6. "Off for this site" turns procedural hiding off there.
    stage = 'off for this site';
    const site = siteOf(`http://site.localhost:${port}/`)!;
    profile.pipeline.exceptions.set(site, true);
    try {
      const excepted = await load(shell, profile, 'site');
      assert.deepEqual(Object.values(await visibility(excepted)).filter((state) => state === 'hidden'), []);
    } finally { profile.pipeline.exceptions.set(site, false); }
    pass('"Off for this site" shows every element there');
    await shell.tabs.closeAll();

    // 7. Private windows apply the same rules.
    stage = 'private window';
    privateProfile = createPrivateProfile(shield);
    privateShell = new BrowserShell(ROOT, privateProfile, status);
    await privateShell.open('about:blank'); privateShell.window.show();
    await expectFullyApplied(await load(privateShell, privateProfile, 'site'));
    pass('private windows apply procedural rules too');

    fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'test-results/procedural-results.json'), JSON.stringify({ passed: results.length, results, runtime: process.versions }, null, 2));
    console.log(`Procedural summary: ${results.length} PASS`);
  } finally {
    if (privateShell) await privateShell.tabs.closeAll().catch(() => undefined);
    if (privateProfile) await disposePrivateProfile(privateProfile).catch(() => undefined);
    await shell.tabs.closeAll().catch(() => undefined);
    server.closeAllConnections(); server.close();
  }
}

void run().then(() => { clearTimeout(timer); app.exit(0); })
  .catch((error: unknown) => { console.error(`FAIL [procedural] ${stage}`, error); clearTimeout(timer); app.exit(1); });
