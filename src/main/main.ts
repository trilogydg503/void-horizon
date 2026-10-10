/** VOID HORIZON — Phase 1a trusted browser shell. */
import path from 'node:path';
import { app } from 'electron';
import { applyAppHardening } from './hardening';
import { BrowserShell } from './browser-shell';
import { createNormalProfile } from './profiles';
import { installCosmeticIpc } from './shield/cosmetics';
import { HorizonShield } from './shield/shield';
import { isWebsiteTab } from './tabs';
import { registerUiScheme } from './ui-protocol';

applyAppHardening();
registerUiScheme();

async function main(): Promise<void> {
  await app.whenReady();
  // No real-world lists until Phase 1b; the UI explicitly reports this.
  const shield = HorizonShield.fromLists([]);
  installCosmeticIpc(isWebsiteTab);
  const root = path.join(__dirname, '..', '..', '..');
  const shell = new BrowserShell(root, createNormalProfile(shield));
  const args = process.argv.slice(app.isPackaged ? 1 : 2);
  await shell.open(args.find((arg) => !arg.startsWith('--')) ?? 'about:blank');
}

app.on('window-all-closed', () => app.quit());
void main().catch((error: unknown) => {
  console.error('[VOID HORIZON] startup failed', error);
  app.exit(1);
});
