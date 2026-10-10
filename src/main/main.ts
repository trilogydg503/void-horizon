/** VOID HORIZON — trusted browser shell with the bundled Horizon Shield baseline. */
import path from 'node:path';
import { app, dialog } from 'electron';
import { applyAppHardening } from './hardening';
import { BrowserShell } from './browser-shell';
import { applyShieldPreferences, PreferenceStore } from './preferences';
import { createNormalProfile } from './profiles';
import { installCosmeticIpc } from './shield/cosmetics';
import { initializeShield } from './shield/startup';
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
  // Bundled, hash-verified lists; no network. A failure needs an explicit choice (default: quit).
  const startup = await initializeShield(root, (error) => dialog.showMessageBoxSync({
    type: 'error', title: 'VOID HORIZON', message: 'Horizon Shield could not load its filter lists.',
    detail: `${error}\n\nIf you continue, ads and trackers will not be blocked in this session.`,
    buttons: ['Quit', 'Browse without protection'], defaultId: 0, cancelId: 0, noLink: true,
  }) === 1);
  if (!startup) { app.quit(); return; }
  installCosmeticIpc(isWebsiteTab);
  // Normal-profile preferences load and apply before any window or navigation.
  const preferences = PreferenceStore.open(app.getPath('userData'));
  const profile = createNormalProfile(startup.shield);
  profile.pipeline.configureModes(startup.status, startup.strict);
  applyShieldPreferences(profile, preferences);
  const opened = new BrowserShell(root, profile, startup.status, preferences);
  await opened.open(target ?? 'about:blank');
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
