/** BUG-122: isolated source entry for the shared cached-document-save regression. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app } from 'electron';
import { applyAppHardening } from '../../src/main/hardening';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { isWebsiteTab } from '../../src/main/tabs';
import { disableNativeOcclusionForTests } from '../harness';
import { disposeSanitizer } from '../../src/main/document-sanitizer';
import { viewerSaveHistoryChecks } from './checks';

const ROOT = path.join(__dirname, '../../..');
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-viewer-save-history-'));
app.setPath('userData', path.join(temporary, 'profile'));
fs.mkdirSync(path.join(temporary, 'downloads')); app.setPath('downloads', path.join(temporary, 'downloads'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
const results: string[] = [];
const timer = setTimeout(() => { console.error('Viewer save history timeout'); app.exit(1); }, 90000);
void app.whenReady().then(async () => {
  installCosmeticIpc(isWebsiteTab);
  await viewerSaveHistoryChecks(ROOT, temporary, label => { results.push(label); console.log(`PASS [viewer-save-history] ${label}`); });
  clearTimeout(timer); disposeSanitizer();
  console.log(`Viewer save history summary: ${results.length} PASS`); app.exit(0);
}).catch((error: unknown) => { console.error(error); disposeSanitizer(); app.exit(1); });
