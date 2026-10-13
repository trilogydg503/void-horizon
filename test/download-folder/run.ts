import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app } from 'electron';
import { applyAppHardening } from '../../src/main/hardening';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { HorizonShield } from '../../src/main/shield/shield';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { disableNativeOcclusionForTests } from '../harness';
import { downloadFolderChecks } from './checks';

const root = path.join(__dirname, '../../..');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-download-folder-'));
fs.mkdirSync(path.join(data, 'files')); app.setPath('downloads', path.join(data, 'files')); app.setPath('userData', path.join(data, 'profile'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
process.on('uncaughtException', (error) => { console.error(error); app.exit(1); });
const deadline = setTimeout(() => { console.error('Download folder suite exceeded its deadline'); app.exit(1); }, 90000);
void app.whenReady().then(async () => {
  installCosmeticIpc(isWebsiteTab);
  const results = await downloadFolderChecks(root, data, HorizonShield.fromLists([{ name: 'Folder fixture', text: '||ads.localhost^' }]),
    { state: 'active', lists: [{ title: 'Folder fixture', version: 'test' }], detail: '' });
  fs.writeFileSync(path.join(root, 'test-results/download-folder-results.json'), JSON.stringify({ results, passed: results.length, runtime: process.versions }, null, 2));
  console.log(`Download folder summary: ${results.length} PASS`); clearTimeout(deadline); app.exit(0);
}).catch((error: unknown) => { console.error(error); app.exit(1); });
