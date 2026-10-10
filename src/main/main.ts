/** VOID HORIZON — trusted browser shell with the bundled Horizon Shield baseline. */
import path from 'node:path';
import { app, dialog } from 'electron';
import { applyAppHardening } from './hardening';
import { BrowserShell } from './browser-shell';
import { applyShieldPreferences, PreferenceStore } from './preferences';
import { createNormalProfile } from './profiles';
import { installCosmeticIpc } from './shield/cosmetics';
import { initializeShield } from './shield/startup';
import { isWebsiteTab } from './tabs';
import { registerUiScheme } from './ui-protocol';

applyAppHardening();
registerUiScheme();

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
  const shell = new BrowserShell(root, profile, startup.status, preferences);
  const args = process.argv.slice(app.isPackaged ? 1 : 2);
  await shell.open(args.find((arg) => !arg.startsWith('--')) ?? 'about:blank');
}

app.on('window-all-closed', () => app.quit());
void main().catch((error: unknown) => {
  console.error('[VOID HORIZON] startup failed', error);
  app.exit(1);
});
