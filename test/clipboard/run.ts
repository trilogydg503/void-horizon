/**
 * Real Windows clipboard suite (owner-approved 2026-10-19). Backs up the clipboard
 * before any write and restores it afterwards, even when a check fails. Set
 * VOID_HORIZON_SKIP_CLIPBOARD=1 to leave the clipboard alone; the run then reports NOT RUN.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inspect } from 'node:util';
import { app } from 'electron';
import { applyAppHardening } from '../../src/main/hardening';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { disableNativeOcclusionForTests } from '../harness';
import { backupClipboard, ClipboardRefused, restoreClipboard, type ClipboardBackup } from './guard';
import { clipboardChecks } from './checks';
const root = path.join(__dirname, '../../..');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-clipboard-')));
app.setPath('downloads', app.getPath('userData'));
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme(); app.on('window-all-closed', () => undefined);
const results: string[] = [];
const report = (outcome: string, extra: Record<string, unknown> = {}): void => {
  fs.writeFileSync(path.join(root, 'test-results/clipboard-results.json'), JSON.stringify({ outcome, passed: results.length, results, ...extra, runtime: process.versions }, null, 2));
};
// Generous: a stuck check must still leave time to restore before this fires.
const timer = setTimeout(() => { console.error('Clipboard suite timeout; clipboard may not be restored'); app.exit(1); }, 150000);
void app.whenReady().then(async () => {
  if (process.env.VOID_HORIZON_SKIP_CLIPBOARD === '1') {
    console.log('Clipboard summary: NOT RUN (VOID_HORIZON_SKIP_CLIPBOARD=1); the clipboard was not touched');
    report('NOT RUN'); clearTimeout(timer); app.exit(0); return;
  }
  installCosmeticIpc(isWebsiteTab);
  // Fail closed: if the backup cannot be taken, nothing is written.
  let backup: ClipboardBackup;
  try { backup = await backupClipboard(); }
  catch (error) {
    if (!(error instanceof ClipboardRefused)) throw error;
    // Not a product failure: report NOT RUN and let the remaining suites run.
    console.log(`Clipboard summary: NOT RUN (${error.message})`);
    report('NOT RUN', { reason: error.message }); clearTimeout(timer); app.exit(0); return;
  }
  console.log(`CHECK [clipboard] backed up: ${backup.summary.join(', ') || 'empty clipboard'}`);
  let failure: unknown;
  try {
    await clipboardChecks(root, (label) => { results.push(label); console.log(`PASS [clipboard] ${label}`); });
  } catch (error) { failure = error; }
  let restored: string[] | undefined;
  try { restored = await restoreClipboard(backup); }
  catch (error) { console.error('Clipboard restore FAILED; recover the previous item from Windows clipboard history (Win+V) if enabled', error); failure ??= error; }
  if (restored) {
    results.push('the clipboard backup is restored and verified after the suite');
    console.log(`PASS [clipboard] the clipboard backup is restored and verified after the suite: ${restored.join(', ') || 'empty clipboard'}`);
  }
  report(failure ? 'FAIL' : 'PASS', { restoredFormats: restored ?? null });
  if (failure) throw failure instanceof Error ? failure : new Error(`Clipboard suite failed: ${inspect(failure)}`);
  console.log(`Clipboard summary: ${results.length} PASS`); clearTimeout(timer); app.exit(0);
}).catch((error: unknown) => { console.error(error); clearTimeout(timer); app.exit(1); });
