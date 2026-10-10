/**
 * VOID HORIZON — Phase 0 spike entry point.
 *
 * Opens one window with one website tab. There is no browser UI yet and no
 * real-world filter lists are bundled, so this is a development harness, not a
 * usable browser. Usage: `npm start -- https://example.com`
 */
import path from 'node:path';
import { app, BaseWindow } from 'electron';
import { applyAppHardening } from './hardening';
import { isWebUrl } from './navigation-policy';
import { createNormalProfile } from './profiles';
import { installCosmeticIpc } from './shield/cosmetics';
import { HorizonShield } from './shield/shield';
import { TabManager, isWebsiteTab } from './tabs';

/** Repository root from `out/src/main/`. */
const ROOT = path.join(__dirname, '..', '..', '..');
const ICON_PATH = path.join(ROOT, 'assets', 'icons', 'void-horizon.ico');

applyAppHardening();

function startUrl(): string {
  const args = process.argv.slice(app.isPackaged ? 1 : 2);
  return args.find((arg) => isWebUrl(arg)) ?? 'about:blank';
}

async function main(): Promise<void> {
  await app.whenReady();

  // Phase 0: no baseline lists yet. Shield is wired but has no rules loaded.
  const shield = HorizonShield.fromLists([]);
  console.log('[Horizon Shield] lists loaded: 0 (Phase 0 spike, no baseline lists bundled)');
  installCosmeticIpc(isWebsiteTab);
  const profile = createNormalProfile(shield);

  const window = new BaseWindow({
    title: 'VOID HORIZON',
    icon: ICON_PATH,
    width: 1280,
    height: 800,
    backgroundColor: '#05080b',
  });
  const tabs = new TabManager(window);
  window.on('closed', () => tabs.dispose());

  const tab = tabs.createTab(profile);
  await tabs.navigate(tab, startUrl());
}

app.on('window-all-closed', () => app.quit());

main().catch((error: unknown) => {
  console.error('[VOID HORIZON] startup failed', error);
  app.exit(1);
});
