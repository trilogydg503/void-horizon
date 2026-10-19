/**
 * Read-only clipboard format probe (owner-approved 2026-10-19). Never writes the
 * clipboard and never prints contents: only MIME types, sizes and raw-format checks.
 *   node node_modules/electron/cli.js tools/clipboard-format-probe.mjs
 */
import console from 'node:console';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { createRequire } from 'node:module';
import { setTimeout } from 'node:timers';
const require = createRequire(import.meta.url);
const { app, clipboard } = require('electron');
// Disposable profile: never start against the owner's app-data folder.
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-clipboard-probe-')));
const within = (promise, ms, label) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out`)), ms))]);
const RAW = ['CF_UNICODETEXT', 'CF_HDROP', 'CF_DIB', 'CF_BITMAP', 'HTML Format', 'Rich Text Format', 'FileNameW'];
void app.whenReady().then(async () => {
  const items = await within(clipboard.read(), 5000, 'read');
  const report = { runtime: process.versions.electron, items: [] , raw: {} };
  for (const item of items) {
    const types = [];
    for (const type of item.types) {
      try { const blob = await within(item.getType(type), 5000, type); types.push({ type, bytes: blob.size ?? null }); }
      catch (error) { types.push({ type, error: String(error.message ?? error) }); }
    }
    report.items.push(types);
  }
  for (const format of RAW) {
    try { report.raw[format] = await within(clipboard.has(`electron application/osclipboard;format="${format}"`), 3000, format); }
    catch (error) { report.raw[format] = String(error.message ?? error); }
  }
  console.log(JSON.stringify(report, null, 2));
  app.exit(0);
}).catch((error) => { console.error(error); app.exit(1); });
