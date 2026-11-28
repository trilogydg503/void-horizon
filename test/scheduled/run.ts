/** Native scheduled updates with real transport/rules/pages; only time is simulated. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, powerMonitor, session, type WebContents } from 'electron';
import { BrowserWindows } from '../../src/main/browser-windows';
import { applyAppHardening } from '../../src/main/hardening';
import { PREFERENCES_SCHEMA, PreferenceStore } from '../../src/main/preferences';
import { createNormalProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { FilterCache } from '../../src/main/shield/filter-cache';
import { FilterUpdater } from '../../src/main/shield/filter-updates';
import { FilterSchedule, DAILY_CHECK_MS, STARTUP_GRACE_MS, RETRY_CHECK_MS } from '../../src/main/shield/filter-schedule';
import { ScheduleStore } from '../../src/main/shield/schedule-store';
import { initializeShield } from '../../src/main/shield/startup';
import { electronTransport } from '../../src/main/shield/update-transport';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { type BrowserCommand, type BrowserState } from '../../src/shared/browser';
import { captureArtifact } from '../capture';
import { FixtureServer } from '../fixtures/server';
import { bundledText, ListServer, loopbackTransport, newerList } from '../fixtures/list-server';
import { TestScheduleClock } from '../fixtures/schedule-clock';
import { disableNativeOcclusionForTests } from '../harness';

const ROOT = path.join(__dirname, '../../..');
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-scheduled-')); app.setPath('userData', path.join(DATA, 'profile'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme(); app.on('window-all-closed', () => undefined);
const results: string[] = []; let stage = 'startup';
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function wait(predicate: () => boolean | Promise<boolean>): Promise<void> {
  const end = Date.now() + 20000; while (Date.now() < end) { if (await predicate()) return; await delay(25); } throw new Error(`Timed out: ${stage}`);
}
const evaluate = async <T>(contents: WebContents, code: string): Promise<T> => await contents.executeJavaScript(code) as T;
function pass(name: string): void { results.push(name); console.log(`PASS [scheduled] ${name}`); stage = `after ${name}`; }
async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const fixture = new FixtureServer(); const lists = new ListServer(); await fixture.start(); await lists.start(); lists.serveBundled(ROOT);
  const cacheDir = path.join(DATA, 'filters'); const startup = await initializeShield(ROOT, () => assert.fail('offline baseline required'), { cacheDir }); assert.ok(startup);
  const profile = createNormalProfile(startup.shield, 'persist:scheduled-normal'); profile.pipeline.configureModes(startup.status, startup.strict);
  const preferences = PreferenceStore.open(DATA); const clock = new TestScheduleClock(); const created: { windows?: BrowserWindows } = {};
  const updater = new FilterUpdater({ cache: new FilterCache(cacheDir), transport: loopbackTransport(electronTransport(session.fromPartition('scheduled-list-transport')), lists),
    records: startup.records, bundled: startup.bundled, updatedAt: startup.updatedAt, available: true, now: () => new Date(clock.now()), limits: { backoffMs: 0, timeoutMs: 1000 },
    apply: (set) => profile.pipeline.replaceEngines(set.balanced, set.strict), onChange: () => created.windows?.refreshNormal(),
  });
  const schedule = new FilterSchedule(updater, ScheduleStore.open(cacheDir), preferences.values.autoUpdateLists, () => created.windows?.refreshNormal(), clock);
  const suspend = (): void => schedule.suspend(); const resume = (): void => schedule.resume(); powerMonitor.on('suspend', suspend); powerMonitor.on('resume', resume);
  const windows = new BrowserWindows(ROOT, profile, startup.status, { preferences, updater, schedule }); created.windows = windows; let normal = await windows.revealNormal();
  const command = (c: BrowserCommand): Promise<BrowserState> => evaluate(normal.ui.webContents, `window.horizon.command(${JSON.stringify(c)})`);
  const settle = async (): Promise<void> => { await wait(() => updater.state.status !== 'checking'); };
  const sent = (token: string, file: string): boolean => fixture.seen(token).some((r) => r.path === `/${file}`);
  try {
    clock.advance(3 * DAILY_CHECK_MS); assert.equal(lists.requests.length, 0); assert.equal(fs.existsSync(path.join(cacheDir, 'schedule.json')), false);
    await normal.tabs.navigate(normal.tabs.active!, `${fixture.origin('cdn')}/annoyance.html?t=scheduled-media`);
    const media = normal.tabs.active!; await media.contents.executeJavaScript("document.querySelector('audio').play()", true); await wait(() => media.contents.isCurrentlyAudible());
    // The tone loops every two seconds, so currentTime can wrap during the update (BUG-109): count timeupdate events.
    const marker = await evaluate<number>(media.contents, "window.audioUpdates = 0; document.querySelector('audio').addEventListener('timeupdate', () => { window.audioUpdates++; }); window.pageMarker");
    await command({ action: 'shield-mode', mode: 'strict' }); const privateWindow = await windows.openPrivate();
    assert.equal(privateWindow.state().listSchedule, null); assert.equal(privateWindow.state().lists, null);
    await assert.rejects(privateWindow.command({ action: 'shield-auto-update', enabled: true }));
    await assert.rejects(evaluate(normal.ui.webContents, "window.horizon.command({action:'shield-auto-update',enabled:true,url:'https://evil.example'})"));
    pass('fresh startup and private windows make no scheduled requests; private controls and source/interval injection are refused');

    stage = 'native checkbox'; await command({ action: 'shield-panel', open: true });
    await evaluate(normal.ui.webContents, "document.getElementById('auto-update').focus()");
    normal.ui.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Space' }); normal.ui.webContents.sendInputEvent({ type: 'keyUp', keyCode: 'Space' });
    await wait(() => schedule.state.enabled); assert.equal(PreferenceStore.open(DATA).values.autoUpdateLists, true);
    assert.equal((JSON.parse(fs.readFileSync(path.join(DATA, 'preferences.json'), 'utf8')) as { schema: number }).schema, PREFERENCES_SCHEMA);
    lists.serve('/easylist/easylist.txt', newerList(bundledText(ROOT, 'easylist'), '209912312359', ['||cdn.localhost^*/ordinary.js']));
    clock.advance(STARTUP_GRACE_MS - 1); assert.equal(lists.requests.length, 0); clock.advance(1); assert.equal(updater.state.status, 'checking');
    await settle(); assert.equal(updater.state.status, 'updated', updater.state.detail); assert.equal(lists.requests.length, 4, 'one request per approved list');
    assert.equal(normal.state().shield.mode, 'strict'); assert.equal(privateWindow.state().shield.lists[0]?.origin, 'bundled');
    assert.equal(await evaluate(media.contents, 'window.pageMarker'), marker); assert.ok(await evaluate<number>(media.contents, 'window.audioUpdates') > 0);
    assert.ok(media.contents.isCurrentlyAudible() && !await evaluate<boolean>(media.contents, "document.querySelector('audio').paused"), 'audio kept playing');
    assert.equal(fixture.seen('scheduled-media').filter((r) => r.path === '/annoyance.html').length, 1);
    await wait(async () => evaluate(normal.ui.webContents, "document.getElementById('schedule-status').textContent.includes('Last successful check') && document.getElementById('schedule-status').textContent.includes('Next check')"));
    normal.window.setContentSize(640, 400); await delay(250);
    await evaluate(normal.ui.webContents, "document.getElementById('auto-update-row').scrollIntoView({block:'start'})");
    assert.equal(await evaluate(normal.ui.webContents, "(() => { const c = document.getElementById('auto-update').getBoundingClientRect(); const s = document.getElementById('schedule-status').getBoundingClientRect(); return c.top >= 132 && c.bottom <= innerHeight && s.bottom <= innerHeight; })()"), true);
    await delay(200); // Let the resized/scrolled compositor frame reach capturePage.
    await captureArtifact(normal.ui.webContents, path.join(ROOT, 'test-results/scheduled-panel.png'));
    normal.window.setContentSize(1280, 700);
    pass('keyboard opt-in is saved; grace then one real three-list update preserves Strict, document and advancing audio and shows success/next times');

    stage = 'first requests'; await command({ action: 'new-tab' }); await normal.tabs.navigate(normal.tabs.active!, `${fixture.origin('cdn')}/annoyance.html?t=scheduled-after`);
    await delay(250); assert.equal(sent('scheduled-after', 'ordinary.js'), false); assert.equal(sent('scheduled-after', 'ad_header.js'), false);
    const newerPrivate = await windows.openPrivate(); assert.equal(newerPrivate.state().shield.lists[0]?.version, '209912312359');
    const done = windows.privateClosed(newerPrivate); newerPrivate.window.destroy(); await done;
    pass('updated engines block new server-observed requests; existing private snapshot stays unchanged and a new private window gets the new lists');

    stage = 'failed checks'; const success = schedule.state.lastSuccessAt; const manifest = fs.readFileSync(path.join(cacheDir, 'manifest.json'));
    lists.serve('/easylist/easylist.txt', 'malformed'); clock.advance(DAILY_CHECK_MS); await settle(); assert.equal(updater.state.status, 'failed');
    assert.equal(schedule.state.lastSuccessAt, success); assert.equal(Date.parse(schedule.state.nextCheckAt) - clock.now(), RETRY_CHECK_MS);
    assert.deepEqual(fs.readFileSync(path.join(cacheDir, 'manifest.json')), manifest);
    const requestCount = Number(lists.requests.length); clock.advance(RETRY_CHECK_MS - 1); assert.equal(lists.requests.length, requestCount);
    lists.serve('/easylist/easylist.txt', 'server error', 503); clock.advance(1); await settle(); assert.equal(updater.state.status, 'failed');
    assert.equal(lists.requests.length, requestCount + 2); assert.equal(Date.parse(schedule.state.nextCheckAt) - clock.now(), 2 * RETRY_CHECK_MS);
    lists.routes.set('/easylist/easylist.txt', (_req, res) => res.destroy()); clock.advance(2 * RETRY_CHECK_MS); await settle(); assert.equal(updater.state.status, 'failed');
    assert.equal(Date.parse(schedule.state.nextCheckAt) - clock.now(), 4 * RETRY_CHECK_MS); assert.equal(schedule.state.lastSuccessAt, success);
    assert.deepEqual(fs.readFileSync(path.join(cacheDir, 'manifest.json')), manifest);
    await normal.tabs.navigate(normal.tabs.active!, `${fixture.origin('cdn')}/annoyance.html?t=scheduled-failed`); assert.equal(sent('scheduled-failed', 'ordinary.js'), false);
    pass('malformed, HTTP 503 and offline retries use 1/2/4-hour backoff; last success/manifest and actual network protection survive');

    stage = 'resume/manual'; powerMonitor.emit('suspend'); clock.advance(3 * DAILY_CHECK_MS); const asleep = lists.requests.length;
    lists.serve('/easylist/easylist.txt', newerList(bundledText(ROOT, 'easylist'), '209912312359', ['||cdn.localhost^*/ordinary.js']));
    powerMonitor.emit('resume'); clock.advance(STARTUP_GRACE_MS - 1); assert.equal(lists.requests.length, asleep); clock.advance(1); await settle();
    assert.equal(updater.state.status, 'current'); const checked = lists.requests.length; clock.advance(STARTUP_GRACE_MS); assert.equal(lists.requests.length, checked);
    await command({ action: 'shield-lists-revert' }); await settle(); assert.equal(updater.state.status, 'reverted');
    assert.equal(Date.parse(schedule.state.nextCheckAt) - clock.now(), DAILY_CHECK_MS);
    const lastSuccess = schedule.state.lastSuccessAt; assert.equal(lastSuccess, new Date(clock.now() - STARTUP_GRACE_MS).toISOString());
    pass('simulated power resume waits one minute and checks once; unchanged success resets backoff and explicit rollback is respected for a day');

    stage = 'disable/restart'; await command({ action: 'shield-auto-update', enabled: false }); const before = lists.requests.length;
    clock.advance(3 * DAILY_CHECK_MS); assert.equal(lists.requests.length, before); assert.equal(PreferenceStore.open(DATA).values.autoUpdateLists, false);
    assert.equal(media.contents.isCurrentlyAudible(), true); assert.equal(await evaluate(media.contents, 'window.pageMarker'), marker);
    assert.equal(ScheduleStore.open(cacheDir).record.lastSuccess, Date.parse(lastSuccess)); assert.equal(clock.timers, 0);
    pass('disabling is saved, stops future checks and preserves started audio; history survives reopening and timer disposal leaves no jobs');

    stage = 'private-only application'; await command({ action: 'shield-auto-update', enabled: true });
    normal.window.close(); await wait(() => normal.window.isDestroyed()); assert.equal(privateWindow.window.isDestroyed(), false); assert.equal(media.contents.isDestroyed(), true);
    clock.advance(DAILY_CHECK_MS); await settle(); assert.equal(updater.state.status, 'updated');
    assert.equal(privateWindow.state().shield.lists[0]?.origin, 'bundled');
    normal = await windows.revealNormal(); assert.equal(normal.state().listSchedule?.enabled, true); assert.equal(normal.tabs.active!.contents.isCurrentlyAudible(), false);
    await command({ action: 'shield-auto-update', enabled: false }); schedule.dispose(); assert.equal(clock.timers, 0);
    pass('the normal opt-in remains application-wide with only private windows open; private snapshots stay separate and normal reopening preserves the control without ghost audio');
  } finally {
    schedule.dispose(); powerMonitor.off('suspend', suspend); powerMonitor.off('resume', resume);
    for (const window of windows.privateWindows) window.window.destroy(); if (!normal.window.isDestroyed()) normal.window.destroy();
    await windows.settleClosures(); await fixture.stop(); await lists.stop();
  }
}
const timer = setTimeout(() => { console.error(`Scheduled timeout: ${stage}`); app.exit(1); }, 120000);
void run().then(() => {
  clearTimeout(timer); fs.writeFileSync(path.join(ROOT, 'test-results/scheduled-results.json'), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Scheduled summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(stage, error); app.exit(1); });
