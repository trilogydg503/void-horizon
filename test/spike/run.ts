/**
 * Phase 0 architecture spike: automated end-to-end checks in a real Electron
 * process against the local multi-origin fixture server.
 *
 * Run: npm run build; npm run test:spike
 * Exit code 0 only if every check passes. INCONCLUSIVE checks are reported
 * and do not count as PASS.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, BaseWindow, WebContentsView, session, webContents, type WebContents } from 'electron';
import { applyAppHardening } from '../../src/main/hardening';
import { disableNativeOcclusionForTests } from '../harness';
import { createNormalProfile, createPrivateProfile, disposePrivateProfile, type BrowsingProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import type { RequestDecisionEvent } from '../../src/main/shield/pipeline';
import { HorizonShield } from '../../src/main/shield/shield';
import { TabManager, WEBSITE_WEB_PREFERENCES, isWebsiteTab, type Tab } from '../../src/main/tabs';
import { FIXTURE_FILTERS, FixtureServer } from '../fixtures/server';

type Status = 'PASS' | 'FAIL' | 'INCONCLUSIVE';
interface Check {
  readonly scenario: string;
  readonly name: string;
  readonly status: Status;
  readonly detail: string;
}

const ROOT = path.join(__dirname, '..', '..', '..');
const OVERALL_TIMEOUT_MS = 180_000;

disableNativeOcclusionForTests();
applyAppHardening();
// Windows keeps the profile locked until exit, so earlier runs' temp profiles are removed here.
for (const entry of fs.readdirSync(os.tmpdir())) {
  if (entry.startsWith('void-horizon-spike-')) {
    fs.rmSync(path.join(os.tmpdir(), entry), { recursive: true, force: true, maxRetries: 2 });
  }
}
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-spike-'));
app.setPath('userData', userData);

const checks: Check[] = [];

function check(scenario: string, name: string, pass: boolean, detail = ''): void {
  checks.push({ scenario, name, status: pass ? 'PASS' : 'FAIL', detail });
}

function inconclusive(scenario: string, name: string, detail: string): void {
  checks.push({ scenario, name, status: 'INCONCLUSIVE', detail });
}

const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(predicate: () => boolean | Promise<boolean>, timeoutMs: number): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) {
      return true;
    }
    await delay(50);
  }
  return false;
}

async function evalIn<T>(contents: WebContents, code: string, userGesture = false): Promise<T> {
  return (await contents.executeJavaScript(code, userGesture)) as T;
}

interface Context {
  readonly server: FixtureServer;
  readonly shield: HorizonShield;
  readonly window: BaseWindow;
  readonly tabs: TabManager;
  readonly normal: BrowsingProfile;
}

/** Shared network assertions for a page built from `basic.html`. */
function assertBasicNetwork(ctx: Context, scenario: string, token: string): void {
  const { server } = ctx;
  const paths = (host: string): string[] => server.seen(token, host).map((r) => `${r.kind}:${r.path}`);
  const cdn = paths('cdn');
  check(scenario, 'top-level document loaded', paths('site').includes('http:/basic.html'), paths('site').join(', '));
  for (const expected of ['http:/ok.png', 'http:/frame.html', 'http:/frame-ok.png', 'http:/redirect', 'http:/allowed-fetch', 'upgrade:/ws']) {
    check(scenario, `allowed reached server: ${expected}`, cdn.includes(expected), cdn.join(', '));
  }
  const leakedAds = paths('ads');
  const leakedTracker = paths('tracker');
  check(scenario, 'no request reached ads.localhost (script, subframe, redirect, WebSocket)', leakedAds.length === 0, leakedAds.join(', ') || 'none');
  check(scenario, 'no request reached tracker.localhost (image, fetch beacon)', leakedTracker.length === 0, leakedTracker.join(', ') || 'none');
}

async function assertCosmetics(contents: WebContents, scenario: string, expectHidden: boolean): Promise<void> {
  await waitFor(async () => evalIn<boolean>(contents, `!!document.querySelector('.late-ad')`), 3000);
  await delay(500);
  const display = await evalIn<Record<string, string>>(
    contents,
    `(() => {
      const d = (sel) => { const el = document.querySelector(sel); return el ? getComputedStyle(el).display : 'missing'; };
      return { banner: d('#ad-banner'), sponsored: d('.sponsored'), late: d('.late-ad'), content: d('#content') };
    })()`,
  );
  const hidden = (value: string | undefined): boolean => value === 'none';
  if (expectHidden) {
    check(scenario, 'cosmetic: hostname rule hides #ad-banner', hidden(display['banner']), JSON.stringify(display));
    check(scenario, 'cosmetic: generic rule hides .sponsored', hidden(display['sponsored']), JSON.stringify(display));
    check(scenario, 'cosmetic: element inserted later (.late-ad) is hidden', hidden(display['late']), JSON.stringify(display));
  } else {
    check(scenario, 'cosmetic IPC refused: #ad-banner stays visible', !hidden(display['banner']), JSON.stringify(display));
  }
  check(scenario, 'cosmetic: unmatched #content stays visible', display['content'] === 'block', JSON.stringify(display));
}

const ISOLATION_PROBE = `({
  require: typeof require, process: typeof process, module: typeof module, Buffer: typeof Buffer,
  electron: typeof electron, ipcRenderer: typeof ipcRenderer, global: typeof global,
})`;

/** OS-level sandbox state of the renderer hosting `contents` (reported on Windows/macOS). */
function rendererSandboxed(contents: WebContents): string {
  const pid = contents.getOSProcessId();
  const metric = app.getAppMetrics().find((m) => m.pid === pid);
  return `pid ${pid}: type=${metric?.type ?? 'unknown'} sandboxed=${String(metric?.sandboxed)}`;
}

async function assertIsolation(contents: WebContents, scenario: string): Promise<void> {
  const sandbox = rendererSandboxed(contents);
  check(scenario, 'renderer process is OS-sandboxed (app.getAppMetrics)', sandbox.endsWith('sandboxed=true'), sandbox);
  const top = await evalIn<Record<string, string>>(contents, ISOLATION_PROBE);
  check(scenario, 'page main world has no Node/Electron globals', Object.values(top).every((v) => v === 'undefined'), JSON.stringify(top));
  const frame = contents.mainFrame.frames[0];
  if (frame === undefined) {
    inconclusive(scenario, 'subframe has no Node/Electron globals', 'no subframe found');
    return;
  }
  const sub = (await frame.executeJavaScript(ISOLATION_PROBE)) as Record<string, string>;
  check(scenario, 'subframe (cross-origin) has no Node/Electron globals', Object.values(sub).every((v) => v === 'undefined'), JSON.stringify(sub));
}

// ---------------------------------------------------------------------------

function scenarioEnv(): Promise<void> {
  check(
    'env',
    'Ghostery import side effect undone (ELECTRON_DISABLE_SECURITY_WARNINGS unset)',
    process.env['ELECTRON_DISABLE_SECURITY_WARNINGS'] === undefined,
    String(process.env['ELECTRON_DISABLE_SECURITY_WARNINGS']),
  );
  return Promise.resolve();
}

async function scenarioColdLoad(ctx: Context): Promise<void> {
  const scenario = 'cold-load';
  const events: RequestDecisionEvent[] = [];
  const stopObserving = ctx.normal.pipeline.addObserver((event) => events.push(event));
  const stopThrowing = ctx.normal.pipeline.addObserver(() => {
    throw new Error('diagnostics failure must not affect blocking');
  });
  const tab = ctx.tabs.createTab(ctx.normal);
  await ctx.tabs.navigate(tab, `${ctx.server.origin('site')}/basic.html?t=cold`);
  await delay(1500);
  assertBasicNetwork(ctx, scenario, 'cold');
  const blocked = events.filter((e) => e.decision.action === 'block' && e.url.includes('t=cold'));
  const rules = new Set(blocked.map((e) => (e.decision.action === 'block' ? e.decision.rule : undefined)));
  check(scenario, 'pipeline observer saw blocked requests with matching rule', blocked.length > 0 && rules.has('||ads.localhost^'), `${blocked.length} blocked; rules: ${[...rules].join(' ')}`);
  check(scenario, 'throwing diagnostics observer did not disable blocking', ctx.server.seen('cold', 'ads').length === 0);
  stopObserving();
  stopThrowing();
  await assertCosmetics(tab.contents, scenario, true);
  await assertIsolation(tab.contents, scenario);
  await ctx.tabs.closeTab(tab.id);
}

/** `$redirect`: never sent. Electron refuses the data: surrogate, so the page sees a block. */
async function scenarioRedirectSurrogate(ctx: Context): Promise<void> {
  const scenario = 'redirect-surrogate';
  const tab = ctx.tabs.createTab(ctx.normal);
  await ctx.tabs.navigate(tab, `${ctx.server.origin('site')}/surrogate.html?t=surrogate`);
  await waitFor(async () => (await evalIn<string>(tab.contents, 'window.__surrogate')) !== 'pending', 3000);
  const result = await evalIn<string>(tab.contents, 'window.__surrogate');
  const seen = ctx.server.seen('surrogate', 'cdn').map((r) => r.path);
  check(scenario, 'redirected script never reached server', !seen.includes('/surrogate.js'), seen.join(', ') || 'none');
  check(scenario, 'redirect rule behaves as a block for the page (script onerror; no surrogate)', result === 'error', result);
  await ctx.tabs.closeTab(tab.id);
}

/** BUG-008: rule source is the requesting document (frame/initiator), not the referrer. */
async function scenarioSourceContext(ctx: Context): Promise<void> {
  const scenario = 'source-context';
  const tab = ctx.tabs.createTab(ctx.normal);
  await ctx.tabs.navigate(tab, `${ctx.server.origin('site')}/noref.html?t=srcctx`);
  await delay(1500);
  const seen = (token: string): string[] => ctx.server.seen(token, 'cdn').map((r) => `${r.kind}:${r.path}`);
  const third = seen('srcctx');
  const first = seen('srcctxfp');
  check(scenario, 'no-referrer page loaded with its first-party control frame', third.includes('http:/first-party.html'), third.join(', '));
  for (const blocked of ['http:/tp-script.js', 'upgrade:/tp-ws', 'http:/scoped-img.png', 'http:/scoped-frame.html']) {
    check(scenario, `third-party/domain-scoped request never reached server: ${blocked}`, !third.includes(blocked), third.join(', '));
  }
  for (const allowed of ['http:/tp-script.js', 'upgrade:/tp-ws', 'http:/scoped-img.png']) {
    check(scenario, `first-party control reached server: ${allowed}`, first.includes(allowed), first.join(', ') || 'none');
  }
  await ctx.tabs.closeTab(tab.id);
}

async function scenarioNavigationPolicy(ctx: Context): Promise<void> {
  const scenario = 'navigation-policy';
  const tab = ctx.tabs.createTab(ctx.normal);
  const navUrl = `${ctx.server.origin('site')}/nav.html?t=nav`;
  await ctx.tabs.navigate(tab, navUrl);
  await evalIn(tab.contents, `location.href = 'file:///C:/Windows/win.ini'; 1`);
  await delay(800);
  check(scenario, 'page cannot navigate the tab to file://', tab.contents.getURL() === navUrl, tab.contents.getURL());
  await evalIn(tab.contents, `location.href = 'chrome://settings'; 1`);
  await delay(500);
  check(scenario, 'page cannot navigate the tab to chrome://', tab.contents.getURL() === navUrl, tab.contents.getURL());
  let rejected = false;
  try {
    await ctx.tabs.navigate(tab, 'file:///C:/Windows/win.ini');
  } catch {
    rejected = true;
  }
  check(scenario, 'browser-initiated navigate() rejects file://', rejected && tab.contents.getURL() === navUrl, tab.contents.getURL());
  await ctx.tabs.closeTab(tab.id);
}

async function scenarioMultiTab(ctx: Context): Promise<void> {
  const scenario = 'multi-tab';
  const baselineContents = webContents.getAllWebContents().length;
  const baselineResize = ctx.window.listenerCount('resize');
  const tokens = ['multi1', 'multi2', 'multi3'];
  const tabs = tokens.map(() => ctx.tabs.createTab(ctx.normal, { activate: false }));
  await Promise.all(tabs.map((tab, i) => ctx.tabs.navigate(tab, `${ctx.server.origin('site')}/basic.html?t=${tokens[i]}`)));
  await delay(1500);
  for (const token of tokens) {
    const okSeen = ctx.server.seen(token, 'cdn').some((r) => r.path === '/ok.png');
    const leaked = [...ctx.server.seen(token, 'ads'), ...ctx.server.seen(token, 'tracker')];
    check(scenario, `tab ${token}: allowed loads, nothing blocked leaks`, okSeen && leaked.length === 0, leaked.map((r) => r.path).join(', ') || 'none leaked');
  }
  for (const tab of tabs) {
    ctx.tabs.activate(tab.id);
  }
  const visible = tabs.filter((t) => t.view.getVisible()).length;
  check(scenario, 'exactly one tab view visible after switching', visible === 1, `${visible} visible`);
  await ctx.tabs.closeAll();
  check(scenario, 'closeAll leaves no tabs', ctx.tabs.all.length === 0, `${ctx.tabs.all.length}`);
  check(scenario, 'all tab webContents destroyed', webContents.getAllWebContents().length === baselineContents, `${webContents.getAllWebContents().length} vs ${baselineContents}`);

  for (let i = 0; i < 10; i += 1) {
    const tab = ctx.tabs.createTab(ctx.normal);
    await ctx.tabs.navigate(tab, 'about:blank');
    await ctx.tabs.closeTab(tab.id);
  }
  check(scenario, '10x create/close: no leaked webContents', webContents.getAllWebContents().length === baselineContents, `${webContents.getAllWebContents().length} vs ${baselineContents}`);
  check(scenario, '10x create/close: no accumulated window listeners', ctx.window.listenerCount('resize') === baselineResize, `${ctx.window.listenerCount('resize')} vs ${baselineResize}`);
}

async function scenarioPrivate(ctx: Context): Promise<void> {
  const scenario = 'private';
  const priv = createPrivateProfile(ctx.shield);
  check(scenario, 'private session is in-memory (not persistent)', !priv.session.isPersistent());
  const tab = ctx.tabs.createTab(priv);
  await ctx.tabs.navigate(tab, `${ctx.server.origin('site')}/basic.html?t=priv`);
  await delay(1500);
  assertBasicNetwork(ctx, scenario, 'priv');
  await assertCosmetics(tab.contents, scenario, true);
  const privCookies = await priv.session.cookies.get({ name: 'vh_fixture' });
  const normalCookies = await ctx.normal.session.cookies.get({ name: 'vh_fixture' });
  check(scenario, 'cookie stored in private session', privCookies.some((c) => c.value === 'priv'), JSON.stringify(privCookies.map((c) => c.value)));
  check(scenario, 'private cookie not visible in normal session', !normalCookies.some((c) => c.value === 'priv'), JSON.stringify(normalCookies.map((c) => c.value)));
  await ctx.tabs.closeTab(tab.id);
  await disposePrivateProfile(priv);
  const afterDispose = await priv.session.cookies.get({});
  check(scenario, 'private cookies gone after dispose', afterDispose.length === 0, `${afterDispose.length} cookies`);
  const priv2 = createPrivateProfile(ctx.shield);
  const fresh = await priv2.session.cookies.get({});
  check(scenario, 'next private profile starts empty and uses a new partition', fresh.length === 0 && priv2.partition !== priv.partition, `${priv.partition} -> ${priv2.partition}`);
  await disposePrivateProfile(priv2);
}

async function scenarioPopups(ctx: Context): Promise<void> {
  const scenario = 'popups';
  const tab = ctx.tabs.createTab(ctx.normal);
  await ctx.tabs.navigate(tab, `${ctx.server.origin('site')}/popup-opener.html?t=pop`);
  await delay(800);
  const unsolicited = await evalIn<string>(tab.contents, 'window.__unsolicited');
  const denial = ctx.tabs.popupLog.find((d) => d.url.includes('unsolicited.html'));
  check(scenario, 'unsolicited window.open() denied (no user activation)', unsolicited === 'null' && denial?.allowed === false && denial.reason === 'no-user-activation', `${unsolicited}; ${JSON.stringify(denial)}`);
  check(scenario, 'unsolicited popup never reached server', !ctx.server.seen('pop', 'site').some((r) => r.path === '/unsolicited.html'));

  const before = ctx.tabs.all.length;
  ctx.window.focus();
  tab.contents.focus();
  tab.contents.sendInputEvent({ type: 'mouseDown', x: 50, y: 50, button: 'left', clickCount: 1 });
  tab.contents.sendInputEvent({ type: 'mouseUp', x: 50, y: 50, button: 'left', clickCount: 1 });
  const opened = await waitFor(() => ctx.tabs.all.length > before, 5000);
  check(scenario, 'user-clicked window.open() opens a new tab', opened, `${ctx.tabs.all.length} tabs`);
  const popup: Tab | undefined = ctx.tabs.all.find((t) => t.openerId === tab.id);
  if (!opened || popup === undefined) {
    return;
  }
  await waitFor(() => popup.contents.getTitle().startsWith('popup opener:'), 5000);
  await delay(800);
  check(scenario, 'popup keeps window.opener (OAuth-style flows)', popup.contents.getTitle() === 'popup opener:yes', popup.contents.getTitle());
  check(scenario, 'popup uses the opener session', popup.contents.session === tab.contents.session);
  check(scenario, 'popup is a registered website tab', isWebsiteTab(popup.contents));
  const popupSandbox = rendererSandboxed(popup.contents);
  check(scenario, 'popup renderer process is OS-sandboxed', popupSandbox.endsWith('sandboxed=true'), popupSandbox);
  const site = ctx.server.seen('pop', 'site').map((r) => r.path);
  const cdn = ctx.server.seen('pop', 'cdn').map((r) => r.path);
  const ads = ctx.server.seen('pop', 'ads').map((r) => r.path);
  check(scenario, 'popup document and allowed image loaded', site.includes('/popup.html') && cdn.includes('/popup-ok.png'), `${site.join(', ')} | ${cdn.join(', ')}`);
  check(scenario, 'popup first ad request blocked before transmission', ads.length === 0, ads.join(', ') || 'none');
  const isolation = await evalIn<Record<string, string>>(popup.contents, ISOLATION_PROBE);
  check(scenario, 'popup main world has no Node/Electron globals', Object.values(isolation).every((v) => v === 'undefined'), JSON.stringify(isolation));
  await ctx.tabs.closeAll();
}

async function scenarioServiceWorker(ctx: Context): Promise<void> {
  const scenario = 'service-worker';
  const tab = ctx.tabs.createTab(ctx.normal);
  await ctx.tabs.navigate(tab, `${ctx.server.origin('site')}/sw-page.html?t=sw`);
  const ready = await waitFor(async () => (await evalIn<string>(tab.contents, 'window.__sw')) !== 'pending', 8000);
  const state = await evalIn<string>(tab.contents, 'window.__sw');
  await delay(1500);
  const okSeen = ctx.server.seen('sw', 'cdn').some((r) => r.path === '/sw-ok.js');
  const adsSeen = ctx.server.seen('sw', 'ads').map((r) => r.path);
  if (!ready || state !== 'ready' || !okSeen) {
    inconclusive(scenario, 'service worker fetch to ads.localhost blocked', `sw state=${state}; control fetch seen=${okSeen}; ads seen=${adsSeen.join(', ') || 'none'}`);
  } else {
    check(scenario, 'service worker ran (control fetch reached cdn.localhost)', okSeen);
    check(scenario, 'service worker fetch to ads.localhost blocked', adsSeen.length === 0, adsSeen.join(', ') || 'none');
  }
  await ctx.normal.session.clearStorageData({ storages: ['serviceworkers'] });
  await ctx.tabs.closeTab(tab.id);
}

async function scenarioMedia(ctx: Context): Promise<void> {
  const scenario = 'media';
  const tab = ctx.tabs.createTab(ctx.normal);
  await ctx.tabs.navigate(tab, `${ctx.server.origin('site')}/media.html?t=media`);
  await evalIn(tab.contents, `window.__ticks = 0; document.getElementById('a').addEventListener('timeupdate', () => { window.__ticks += 1; }); 1`);
  const played = await evalIn<string>(tab.contents, `document.getElementById('a').play().then(() => 'playing', (e) => 'error: ' + e)`, true);
  await delay(1200);
  const playing = await evalIn<{ paused: boolean; ticks: number }>(tab.contents, `({ paused: document.getElementById('a').paused, ticks: window.__ticks })`);
  check(scenario, 'audio starts on user-initiated play()', played === 'playing' && !playing.paused && playing.ticks > 0, `${played}; ${JSON.stringify(playing)}`);
  const audible = tab.contents.isCurrentlyAudible();
  if (audible) {
    check(scenario, 'Chromium reports the tab audible', true);
  } else {
    inconclusive(scenario, 'Chromium reports the tab audible', 'isCurrentlyAudible() false (no audio output device in this session?)');
  }

  const other = ctx.tabs.createTab(ctx.normal);
  await ctx.tabs.navigate(other, `${ctx.server.origin('site')}/nav.html?t=media-other`);
  await delay(1500);
  const background = await evalIn<{ paused: boolean; ticks: number }>(tab.contents, `({ paused: document.getElementById('a').paused, ticks: window.__ticks })`);
  check(scenario, 'Audio is King: playback continues after switching tabs', !tab.view.getVisible() && !background.paused && background.ticks > playing.ticks, `${JSON.stringify(playing)} -> ${JSON.stringify(background)}`);
  ctx.tabs.activate(tab.id);
  await delay(300);
  const back = await evalIn<{ paused: boolean }>(tab.contents, `({ paused: document.getElementById('a').paused })`);
  check(scenario, 'playback still running after switching back', !back.paused);
  await ctx.tabs.closeTab(tab.id);
  await delay(300);
  const anyAudible = webContents.getAllWebContents().some((c) => c.isCurrentlyAudible());
  check(scenario, 'no ghost playback after closing the media tab', tab.contents.isDestroyed() && !anyAudible);
  await ctx.tabs.closeAll();
}

async function scenarioPermissions(ctx: Context): Promise<void> {
  const scenario = 'permissions';
  const tab = ctx.tabs.createTab(ctx.normal);
  await ctx.tabs.navigate(tab, `${ctx.server.origin('site')}/perm.html?t=perm`);
  const notification = await evalIn<string>(tab.contents, 'Notification.requestPermission()', true);
  check(scenario, 'notifications denied by default', notification === 'denied', notification);
  const geo = await evalIn<string>(tab.contents, `navigator.permissions.query({ name: 'geolocation' }).then((s) => s.state)`);
  check(scenario, 'geolocation permission check denied', geo === 'denied', geo);
  const mic = await evalIn<string>(tab.contents, `navigator.mediaDevices.getUserMedia({ audio: true }).then(() => 'granted', (e) => e.name)`, true);
  check(scenario, 'microphone request denied', mic !== 'granted', mic);
  await ctx.tabs.closeTab(tab.id);
}

async function scenarioCosmeticIpcGuard(ctx: Context): Promise<void> {
  const scenario = 'cosmetic-ipc-guard';
  // A view in a protected session that is NOT a registered website tab:
  // the preload runs, but the main process must refuse its cosmetic IPC.
  const view = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: ctx.normal.session } });
  ctx.window.contentView.addChildView(view);
  await view.webContents.loadURL(`${ctx.server.origin('site')}/basic.html?t=guard`);
  await delay(1000);
  check(scenario, 'network blocking is session-wide even for unregistered views', ctx.server.seen('guard', 'ads').length === 0);
  await assertCosmetics(view.webContents, scenario, false);
  ctx.window.contentView.removeChildView(view);
  view.webContents.close();
}

async function scenarioNegativeControl(ctx: Context): Promise<void> {
  const scenario = 'negative-control';
  // Same page in a session WITHOUT Shield (test-only). Proves the fixture and
  // assertions detect leaks, so the PASS results above are not vacuous.
  const unprotected = session.fromPartition('spike-unprotected-control');
  const view = new WebContentsView({ webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: unprotected } });
  ctx.window.contentView.addChildView(view);
  await view.webContents.loadURL(`${ctx.server.origin('site')}/basic.html?t=control`);
  await delay(1500);
  const ads = ctx.server.seen('control', 'ads').map((r) => `${r.kind}:${r.path}`);
  const tracker = ctx.server.seen('control', 'tracker').map((r) => `${r.kind}:${r.path}`);
  for (const expected of ['http:/ad.js', 'http:/frame-ad.js', 'http:/redirected.js', 'upgrade:/ws']) {
    check(scenario, `without Shield, server sees ads ${expected}`, ads.includes(expected), ads.join(', '));
  }
  check(scenario, 'without Shield, server sees tracker pixel and beacon', tracker.includes('http:/pixel.gif') && tracker.includes('http:/beacon'), tracker.join(', '));
  const banner = await evalIn<string>(view.webContents, `getComputedStyle(document.getElementById('ad-banner')).display`);
  check(scenario, 'without Shield, #ad-banner is visible', banner !== 'none', banner);
  ctx.window.contentView.removeChildView(view);
  view.webContents.close();
}

// ---------------------------------------------------------------------------

async function run(): Promise<number> {
  await app.whenReady();
  const server = new FixtureServer();
  await server.start();

  // Shield and every session hook exist before the first navigation.
  const shield = HorizonShield.fromLists([{ name: 'spike-fixture', text: FIXTURE_FILTERS }]);
  installCosmeticIpc(isWebsiteTab);
  const normal = createNormalProfile(shield, 'persist:spike-normal');
  const window = new BaseWindow({
    title: 'VOID HORIZON spike',
    icon: path.join(ROOT, 'assets', 'icons', 'void-horizon.ico'),
    width: 1000,
    height: 700,
    backgroundColor: '#05080b',
  });
  const tabs = new TabManager(window);
  const ctx: Context = { server, shield, window, tabs, normal };

  const scenarios: Array<[string, (c: Context) => Promise<void>]> = [
    ['cold-load', scenarioColdLoad],
    ['source-context', scenarioSourceContext],
    ['redirect-surrogate', scenarioRedirectSurrogate],
    ['env', scenarioEnv],
    ['navigation-policy', scenarioNavigationPolicy],
    ['multi-tab', scenarioMultiTab],
    ['private', scenarioPrivate],
    ['popups', scenarioPopups],
    ['service-worker', scenarioServiceWorker],
    ['media', scenarioMedia],
    ['permissions', scenarioPermissions],
    ['cosmetic-ipc-guard', scenarioCosmeticIpcGuard],
    ['negative-control', scenarioNegativeControl],
  ];
  for (const [name, scenario] of scenarios) {
    try {
      await scenario(ctx);
    } catch (error) {
      check(name, 'scenario completed without error', false, error instanceof Error ? error.stack ?? error.message : String(error));
      await tabs.closeAll().catch(() => undefined);
    }
  }

  await tabs.closeAll();
  tabs.dispose();
  window.destroy();
  await server.stop();
  return report();
}

function report(): number {
  const counts = { PASS: 0, FAIL: 0, INCONCLUSIVE: 0 };
  for (const c of checks) {
    counts[c.status] += 1;
    const detail = c.status === 'PASS' || c.detail === '' ? '' : `\n        ${c.detail}`;
    console.log(`${c.status.padEnd(12)} [${c.scenario}] ${c.name}${detail}`);
  }
  console.log(`\nSpike summary: ${counts.PASS} PASS, ${counts.FAIL} FAIL, ${counts.INCONCLUSIVE} INCONCLUSIVE`);
  console.log(`Electron ${process.versions.electron}, Chromium ${process.versions.chrome}, Node ${process.versions.node}, ${os.version()} ${os.release()}`);
  const resultsDir = path.join(ROOT, 'test-results');
  fs.mkdirSync(resultsDir, { recursive: true });
  fs.writeFileSync(
    path.join(resultsDir, 'spike-results.json'),
    JSON.stringify({ date: new Date().toISOString(), versions: process.versions, counts, checks }, null, 2),
  );
  return counts.FAIL === 0 && counts.INCONCLUSIVE === 0 ? 0 : 1;
}

const watchdog = setTimeout(() => {
  console.error(`Spike timed out after ${OVERALL_TIMEOUT_MS} ms`);
  report();
  app.exit(2);
}, OVERALL_TIMEOUT_MS);

app.on('window-all-closed', () => {
  // Keep running until the harness exits explicitly.
});

run()
  .then((code) => {
    clearTimeout(watchdog);
    app.exit(code);
  })
  .catch((error: unknown) => {
    console.error(error);
    app.exit(1);
  });
