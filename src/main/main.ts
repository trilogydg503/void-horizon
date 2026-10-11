/** VOID HORIZON — trusted browser shell with the bundled Horizon Shield baseline. */
import path from 'node:path';
import { app, dialog, session } from 'electron';
import { applyAppHardening } from './hardening';
import { BookmarkStore } from './bookmarks';
import { BrowserShell } from './browser-shell';
import { HistoryStore } from './history';
import { SessionStore } from './session-restore';
import { applyShieldPreferences, PreferenceStore } from './preferences';
import { createNormalProfile } from './profiles';
import { installCosmeticIpc } from './shield/cosmetics';
import { FilterCache } from './shield/filter-cache';
import { FilterUpdater } from './shield/filter-updates';
import { initializeShield } from './shield/startup';
import { electronTransport } from './shield/update-transport';
import { forwardedLaunch, launchTarget, parseForwardedLaunch } from './launch';
import { isWebsiteTab } from './tabs';
import { registerUiScheme } from './ui-protocol';

// One process per profile. A second launch only forwards its address and exits here,
// before it loads filter lists or preferences or opens any session.
const target = launchTarget(process.argv, app.isPackaged);
const primary = app.requestSingleInstanceLock(forwardedLaunch(target));
let shell: BrowserShell | undefined;
const pending: (string | undefined)[] = [];

if (primary) {
  applyAppHardening();
  registerUiScheme();
  app.on('second-instance', (_event, _argv, _directory, data) => {
    // Untrusted: an exact shape and the address bar's own parsing (launch.ts).
    const forwarded = parseForwardedLaunch(data).target;
    if (shell) void shell.reveal(forwarded).catch(() => undefined);
    else if (pending.length < 8) pending.push(forwarded);
  });
}

async function main(): Promise<void> {
  await app.whenReady();
  const root = path.join(__dirname, '..', '..', '..');
  // Bundled or previously downloaded, hash-verified lists; no network at startup.
  // A failure needs an explicit choice (default: quit).
  const cacheDir = path.join(app.getPath('userData'), 'filters');
  const startup = await initializeShield(root, (error) => dialog.showMessageBoxSync({
    type: 'error', title: 'VOID HORIZON', message: 'Horizon Shield could not load its filter lists.',
    detail: `${error}\n\nIf you continue, ads and trackers will not be blocked in this session.`,
    buttons: ['Quit', 'Browse without protection'], defaultId: 0, cancelId: 0, noLink: true,
  }) === 1, { cacheDir });
  if (!startup) { app.quit(); return; }
  installCosmeticIpc(isWebsiteTab);
  // Normal-profile preferences load and apply before any window or navigation.
  const preferences = PreferenceStore.open(app.getPath('userData'));
  // Bookmarks and history belong to the normal profile only.
  const library = { bookmarks: BookmarkStore.open(app.getPath('userData')), history: HistoryStore.open(app.getPath('userData')) };
  const savedSession = SessionStore.open(app.getPath('userData'));
  app.on('before-quit', () => { library.history.flush(); savedSession.flush(); });
  const profile = createNormalProfile(startup.shield);
  profile.pipeline.configureModes(startup.status, startup.strict);
  applyShieldPreferences(profile, preferences);
  profile.downloads.setAskWhereToSave(preferences.values.askDownloadDestination);
  // Manual list updates only: approved HTTPS sources, in a dedicated in-memory session.
  const updater = new FilterUpdater({
    cache: new FilterCache(cacheDir), transport: electronTransport(session.fromPartition('horizon-list-updates')),
    records: startup.records, bundled: startup.bundled, updatedAt: startup.updatedAt,
    available: startup.status.state === 'active', startupNotice: startup.cacheNotice, strictError: startup.strictError,
    apply: (set) => profile.pipeline.replaceEngines(set.balanced, set.strict), onChange: () => shell?.refresh(),
  });
  const opened = new BrowserShell(root, profile, startup.status, preferences, updater, library, savedSession);
  await opened.open(target);
  shell = opened;
  // Launches that arrived during startup are handled once the window exists.
  for (const forwarded of pending.splice(0)) await opened.reveal(forwarded);
}

if (!primary) app.quit();
else {
  app.on('window-all-closed', () => app.quit());
  void main().catch((error: unknown) => {
    console.error('[VOID HORIZON] startup failed', error);
    app.exit(1);
  });
}
