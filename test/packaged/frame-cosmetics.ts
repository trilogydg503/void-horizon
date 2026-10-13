/** Native ASAR evidence for actual shipped frame CSS code; test companion only. */
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { listenLoopback } from '../fixtures/loopback';
import { BrowserShell } from '../../src/main/browser-shell';
import { createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { HorizonShield } from '../../src/main/shield/shield';
import type { ShieldStartup } from '../../src/main/shield/startup';

export async function verifyPackagedFrameCosmetics(root: string, startup: ShieldStartup): Promise<void> {
  assert.ok(startup.strict);
  const shield = HorizonShield.fromLists(startup.records.map((record) => ({ name: record.name,
    text: record.text.replaceAll('||youtube.com/', '||youtube.localhost^*/').replaceAll('youtube.com', 'youtube.localhost') })));
  const requests: string[] = [];
  let port = 0;
  const sponsor = '<div class="ytd-watch-flexy"><div class="ytd-watch-next-secondary-results-renderer"><ytd-ad-slot-renderer id="sponsor" class="ytd-watch-next-secondary-results-renderer">Sponsored</ytd-ad-slot-renderer></div></div>';
  const server = http.createServer((request, response) => {
    requests.push(request.url!); response.setHeader('cache-control', 'no-store');
    if (request.url!.startsWith('/youtubei/')) { response.end('fixture-ad'); return; }
    response.setHeader('content-type', 'text/html'); response.setHeader('content-security-policy', "style-src 'none'");
    response.end(`<!doctype html>${sponsor}<button id="legitimate">Video control</button>
      ${request.url === '/page' ? `<iframe src="http://m.youtube.localhost:${port}/frame"></iframe>` : ''}
      <script>fetch('/youtubei/v1/player/ad_break').catch(()=>{});</script>`);
  });
  await listenLoopback(server); port = (server.address() as AddressInfo).port;
  const profile = createPrivateProfile(shield);
  const shell = new BrowserShell(root, profile, startup.status);
  const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
  async function wait(check: () => boolean | Promise<boolean>): Promise<void> {
    const end = Date.now() + 10_000;
    while (Date.now() < end) { if (await check()) return; await delay(40); }
    throw new Error('Packaged frame cosmetic timeout');
  }
  try {
    await shell.open(); const tab = shell.tabs.active!;
    const load = async (): Promise<void> => {
      await shell.tabs.navigate(tab, `http://www.youtube.localhost:${port}/page`);
      await wait(() => !tab.contents.isLoading() && tab.contents.mainFrame.frames.length === 1); await delay(300);
    };
    await load();
    const child = tab.contents.mainFrame.frames[0]!;
    assert.equal(await child.executeJavaScript("getComputedStyle(document.getElementById('sponsor')).display"), 'none');
    assert.equal(await child.executeJavaScript("getComputedStyle(document.getElementById('legitimate')).display === 'none'"), false);
    assert.equal(await child.executeJavaScript('typeof require + ":" + typeof process + ":" + typeof window.horizon'), 'undefined:undefined:undefined');
    assert.equal(requests.some((url) => url.startsWith('/youtubei/')), false);
    profile.pipeline.exceptions.set('youtube.localhost', true); await load();
    assert.notEqual(await tab.contents.mainFrame.frames[0]!.executeJavaScript("getComputedStyle(document.getElementById('sponsor')).display"), 'none');
    assert.equal(requests.filter((url) => url.startsWith('/youtubei/')).length, 2);
  } finally {
    const contents = shell.tabs.all.map((tab) => tab.contents), ui = shell.ui.webContents;
    shell.window.destroy(); await wait(() => ui.isDestroyed() && contents.every((item) => item.isDestroyed()));
    await disposePrivateProfile(profile);
    server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}
