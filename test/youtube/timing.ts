/** Hidden disposable timing spike; only fixture data, no owner profile or real site. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { app, BrowserWindow, ipcMain } from 'electron';

app.enableSandbox(); app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-player-timing-')));
async function run(): Promise<void> {
  await app.whenReady();
  const server = http.createServer((_request, response) => {
    response.setHeader('content-type', 'text/html'); response.setHeader('content-security-policy', "default-src 'none'; script-src 'nonce-fixture'");
    response.end('<!doctype html><script nonce="fixture">window.firstScript = JSON.parse(\'{"adPlacements":[1],"videoDetails":{"videoId":"fixture0001"}}\');</script>');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const window = new BrowserWindow({ show: false, webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true,
    nodeIntegrationInSubFrames: false, preload: path.join(__dirname, 'timing-preload.js') } });
  ipcMain.on('fixture:player-timing-policy', (event) => { event.returnValue = event.sender === window.webContents; });
  try {
    await window.loadURL(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
    assert.equal(await window.webContents.executeJavaScript("Object.hasOwn(window.firstScript, 'adPlacements')"), false);
    window.webContents.send('fixture:player-timing-state', false);
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.equal(await window.webContents.executeJavaScript("Object.hasOwn(JSON.parse('{\"adPlacements\":[1]}'), 'adPlacements')"), true);
    assert.deepEqual(await window.webContents.executeJavaScript('[typeof require, typeof process, typeof ipcRenderer]'), ['undefined', 'undefined', 'undefined']);
    console.log('PASS timing: synchronous owned policy + main-world hook precedes first nonce script; private returned toggle works; page has no Node/IPC');
  } finally { window.destroy(); server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve())); }
  app.exit(0);
}
void run().catch((error: unknown) => { console.error(error); app.exit(1); });
