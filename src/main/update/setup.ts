/** Builds the normal profile's app updater from the running app (docs/UPDATES.md). */
import fs from 'node:fs';
import path from 'node:path';
import { app, dialog, webContents } from 'electron';
import { AppUpdater } from './app-updater';
import { findInstallation } from './install-config';

export const PUBLIC_KEY_ASSET = path.join('assets', 'update', 'release-public-key.pem');

export function createAppUpdater(root: string, hooks: { onChange: () => void; privateWindows: () => number }): AppUpdater {
  let publicKeyPem: string | null = null;
  try { publicKeyPem = fs.readFileSync(path.join(root, PUBLIC_KEY_ASSET), 'utf8'); } catch { /* This build cannot verify updates; the panel says so. */ }
  return new AppUpdater({
    lookup: findInstallation(process.execPath, app.getVersion(), app.isPackaged),
    version: app.getVersion(), electron: process.versions.electron, publicKeyPem,
    workerPath: path.join(__dirname, 'share-worker.js'),
    onChange: hooks.onChange, privateWindows: hooks.privateWindows,
    audible: () => webContents.getAllWebContents().some((contents) => !contents.isDestroyed() && contents.isCurrentlyAudible()),
    confirm: async (message, detail, action) => (await dialog.showMessageBox({
      type: 'question', title: 'VOID HORIZON', message, detail, buttons: [action, 'Not now'], defaultId: 1, cancelId: 1, noLink: true,
    })).response === 0,
    quit: () => app.quit(),
    // A launch with --user-data-dir (tests, RC checks) restarts into that same profile.
    relaunchArgs: app.commandLine.hasSwitch('user-data-dir') ? ['-UserDataDir', app.getPath('userData')] : [],
  });
}
