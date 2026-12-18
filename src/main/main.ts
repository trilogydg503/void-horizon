/** VOID HORIZON — trusted browser shell with the bundled Horizon Shield baseline. */
import path from 'node:path';
import { app, BaseWindow, dialog, powerMonitor, session } from 'electron';
import { applyThirdPartyCookiePolicy } from './cookie-policy';
import { setForceDarkPages, setTheme } from './appearance';
import { applyAppHardening } from './hardening';
import { BookmarkStore } from './bookmarks';
import { DownloadHistoryStore } from './download-history';
import { BrowserWindows } from './browser-windows';
import { HistoryStore } from './history';
import { SessionStore } from './session-restore';
import { WindowPlacementStore } from './window-placement';
import { applyEngineSet, applyShieldPreferences, PreferenceStore } from './preferences';
import { createNormalProfile } from './profiles';
import { clearViewerCache } from './document-viewer';
import { disposeSanitizer } from './document-sanitizer';
import { installCosmeticIpc } from './shield/cosmetics';
import { FilterCache } from './shield/filter-cache';
import { FilterSchedule } from './shield/filter-schedule';
import { ScheduleStore } from './shield/schedule-store';
import { FilterUpdater } from './shield/filter-updates';
import { initializeShield } from './shield/startup';
import { electronTransport } from './shield/update-transport';
import { forwardedLaunch, launchTarget, parseForwardedLaunch } from './launch';
import { diagnosticPruningOverride, diagnosticPruningVariant } from './shield/youtube-policy';
import { isWebsiteTab } from './tabs';
import { registerUiScheme } from './ui-protocol';
import { findInstallation, restartUnderWay, RESTART_SWITCH } from './update/install-config';
import { createAppUpdater } from './update/setup';

// One process per profile. A second launch only forwards its address and exits here,
// before it loads filter lists or preferences or opens any session.
const target = launchTarget(process.argv, app.isPackaged);
// BUG-156: a launch by hand while the restart helper switches versions exits here at once, before it takes the
// instance lock or opens anything. The version the helper starts carries RESTART_SWITCH and starts normally.
const updating = restartUnderWayHere();
const primary = !updating && app.requestSingleInstanceLock(forwardedLaunch(target));
let windows: BrowserWindows | undefined;
let preferenceStore: PreferenceStore | undefined;
const pending: (string | undefined)[] = [];
let restarting = (): boolean => false;

function restartUnderWayHere(): boolean {
  try {
    const lookup = findInstallation(process.execPath, app.getVersion(), app.isPackaged);
    return lookup.installed && restartUnderWay(lookup.installation.root, app.commandLine.hasSwitch(RESTART_SWITCH));
  } catch { return false; }
}

if (primary) {
  applyAppHardening();
  registerUiScheme();
  // Normal-profile preferences load before app ready: the third-party cookie choice is a
  // process-wide Chromium switch, and they also apply before any window or navigation.
  preferenceStore = PreferenceStore.open(app.getPath('userData'));
  applyThirdPartyCookiePolicy(preferenceStore.values.blockThirdPartyCookies);
  app.on('second-instance', (_event, _argv, _directory, data) => {
    // BUG-156: no window while quitting for an update restart; it would stop the quit. The new version opens itself.
    if (restarting()) return;
    // Untrusted: an exact shape and the address bar's own parsing (launch.ts).
    const forwarded = parseForwardedLaunch(data).target;
    if (windows) void windows.revealNormal(forwarded).catch(() => undefined);
    else if (pending.length < 8) pending.push(forwarded);
  });
}

async function main(): Promise<void> {
  await app.whenReady();
  const root = path.join(__dirname, '..', '..', '..');
  // Bundled or previously downloaded, hash-verified lists; no network at startup.
  // A failure needs an explicit choice (default: quit).
  const cacheDir = path.join(app.getPath('userData'), 'filters');
  // Loaded before app ready (above), so turned-off lists are never parsed either.
  const preferences = preferenceStore!;
  // Before any window or dialog: the UI, websites' color-scheme and dark pages follow the saved appearance.
  setTheme(preferences.values.theme);
  setForceDarkPages(preferences.values.forceDarkPages);
  const startup = await initializeShield(root, (error) => dialog.showMessageBoxSync({
    type: 'error', title: 'VOID HORIZON', message: 'Horizon Shield could not load its filter lists.',
    detail: `${error}\n\nIf you continue, ads and trackers will not be blocked in this session.`,
    buttons: ['Quit', 'Browse without protection'], defaultId: 0, cancelId: 0, noLink: true,
  }) === 1, { cacheDir, disabled: preferences.values.disabledLists });
  if (!startup) { app.quit(); return; }
  // BUG-128: a source run may turn player pruning off/on for diagnosis; packaged builds never can.
  const pruningOverride = diagnosticPruningOverride(process.argv, app.isPackaged);
  if (pruningOverride !== undefined) console.log(`[BUG-128 diagnostic] YouTube player pruning forced ${pruningOverride ? 'on' : 'off'}`);
  // YT-2a: a source run may narrow what the setting removes; the setting still decides whether it runs.
  const pruningVariant = diagnosticPruningVariant(process.argv, app.isPackaged);
  if (pruningVariant !== undefined) console.log(`[BUG-128 diagnostic] YouTube pruning variant ${pruningVariant}`);
  installCosmeticIpc(isWebsiteTab, [], pruningOverride, pruningVariant && (() => pruningVariant));
  if (startup.selectionNotice) preferences.addNote(startup.selectionNotice);
  // Bookmarks and history belong to the normal profile only.
  const library = { bookmarks: BookmarkStore.open(app.getPath('userData')), history: HistoryStore.open(app.getPath('userData')) };
  const savedSession = SessionStore.open(app.getPath('userData'));
  const placement = WindowPlacementStore.open(app.getPath('userData'));
  app.on('before-quit', () => { library.history.flush(); savedSession.flush(); });
  // Viewer copies never outlive a run: remove a crashed run's leftovers now and this run's at exit.
  const clearViewer = (): void => { try { clearViewerCache(); } catch { /* Retried at next start. */ } };
  clearViewer();
  app.once('will-quit', () => { clearViewer(); disposeSanitizer(); });
  const profile = createNormalProfile(startup.shield, 'persist:horizon', app.getPath('userData'));
  profile.downloads.setHistory(DownloadHistoryStore.open(app.getPath('userData')));
  app.on('before-quit', () => profile.downloads.flushHistory());
  profile.pipeline.configureModes(startup.status, startup.strict);
  applyShieldPreferences(profile, preferences);
  profile.downloads.setAskWhereToSave(preferences.values.askDownloadDestination);
  profile.downloads.setFolder(preferences.values.downloadFolder);
  // Manual/opt-in scheduled list updates: approved HTTPS sources, in a dedicated in-memory session.
  const updater = new FilterUpdater({
    cache: new FilterCache(cacheDir), transport: electronTransport(session.fromPartition('horizon-list-updates')),
    records: startup.records, bundled: startup.bundled, updatedAt: startup.updatedAt,
    available: startup.status.state === 'active', startupNotice: startup.cacheNotice, strictError: startup.strictError,
    disabled: startup.disabled, saveSelection: (disabled) => { preferences.update({ disabledLists: disabled }); },
    apply: (set) => applyEngineSet(profile.pipeline, preferences, set), onChange: () => windows?.refreshNormal(),
  });
  const schedule = new FilterSchedule(updater, ScheduleStore.open(cacheDir), preferences.values.autoUpdateLists, () => windows?.refreshNormal());
  const suspend = (): void => schedule.suspend(); const resume = (): void => schedule.resume();
  powerMonitor.on('suspend', suspend); powerMonitor.on('resume', resume);
  app.once('will-quit', () => { schedule.dispose(); powerMonitor.off('suspend', suspend); powerMonitor.off('resume', resume); });
  // App updates from the owner's home share (docs/UPDATES.md): opt-in checks, owner-initiated restart only.
  const appUpdater = createAppUpdater(root, { onChange: () => windows?.refreshNormal(), privateWindows: () => windows?.privateWindows.length ?? 0 });
  app.once('will-quit', () => { appUpdater.willQuit(); appUpdater.dispose(); });
  restarting = () => appUpdater.state.status === 'restarting';
  windows = new BrowserWindows(root, profile, startup.status, { preferences, updater, schedule, appUpdater, library, savedSession, placement,
    cleanupFailed: () => dialog.showErrorBox('VOID HORIZON', 'Private-window cleanup could not finish. Close VOID HORIZON to discard its in-memory session. Saved downloads remain.'),
  });
  await windows.revealNormal(target);
  // After the window exists: a waiting restart helper learns this version started.
  appUpdater.start();
  // Launches always target normal browsing, even if only private windows remain.
  for (const forwarded of pending.splice(0)) await windows.revealNormal(forwarded);
}

// A lock-losing startup owns no windows, sessions or profile stores. quit()
// schedules shutdown but still lets pre-ready Chromium open shared GPU caches
// (BUG-056). Exit this secondary immediately after synchronous forwarding.
// Primary shutdown must retain normal beforeunload/storage/private cleanup.
if (!primary) app.exit(0);
else {
  app.on('window-all-closed', () => {
    void (windows?.settleClosures() ?? Promise.resolve()).then(() => { if (BaseWindow.getAllWindows().length === 0) app.quit(); });
  });
  void main().catch((error: unknown) => {
    console.error('[VOID HORIZON] startup failed', error);
    app.exit(1);
  });
}
