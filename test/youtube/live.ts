/** Opt-in live, signed-out structural probe. Never reads an owner profile or network body. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { initializeShield } from '../../src/main/shield/startup';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';

const ROOT = path.join(__dirname, '../../..');
const videoId = process.argv.find((arg) => arg.startsWith('--video-id='))?.slice(11) ?? 'aqz-KE-bpKQ';
if (!/^[A-Za-z0-9_-]{11}$/.test(videoId)) throw new Error('Expected a public 11-character YouTube video ID');
applyAppHardening(); registerUiScheme();
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'void-horizon-youtube-live-')));
app.on('window-all-closed', () => undefined);
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
async function run(): Promise<void> {
  await app.whenReady(); installCosmeticIpc(isWebsiteTab);
  const startup = await initializeShield(ROOT, () => false);
  if (!startup?.strict) throw new Error('Strict bundled filters unavailable');
  const profile = createPrivateProfile(startup.shield);
  profile.pipeline.configureModes(startup.status, startup.strict); profile.pipeline.setMode('strict');
  const shell = new BrowserShell(ROOT, profile, startup.status);
  await shell.open();
  try {
    // Fresh private session; no login automation. Restore policy prevents audible autoplay.
    const tab = shell.tabs.createTab(profile, { restore: { url: `https://www.youtube.com/watch?v=${videoId}`, title: 'Live fixture' } });
    await delay(15_000);
    const snapshot: unknown = await tab.contents.executeJavaScript(`(() => {
      const selectors = ['ytd-ad-slot-renderer', 'ytd-player-legacy-desktop-watch-ads-renderer', 'ytd-companion-slot-renderer', 'ytd-in-feed-ad-layout-renderer', 'yt-ad-slot-renderer'];
      const elements = [...document.querySelectorAll(selectors.join(','))].slice(0, 30).map(e => ({
        tag: e.localName, display: getComputedStyle(e).display,
        ancestors: [e.parentElement, e.parentElement?.parentElement].filter(Boolean).map(p => ({tag:p.localName,
          classes:[...p.classList].filter(c=>/^(?:ytd|ytp)-[a-z-]{1,90}$/.test(c)).slice(0, 8)}))
      }));
      const video = document.querySelector('video');
      return {playerPresent:!!document.getElementById('movie_player'), adShowing:!!document.querySelector('.ad-showing'),
        video:video?{paused:video.paused,readyState:video.readyState}:null, elements};
    })()`);
    const report = { observedAt: new Date().toISOString(), runtime: process.versions.electron,
      mode: 'Strict bundled lists, fresh signed-out private session', status: 'INCONCLUSIVE for real pre/mid-roll prevention; no user-started playback',
      loadedHttpsYouTube: tab.contents.getURL().startsWith('https://www.youtube.com/'),
      snapshot };
    fs.writeFileSync(path.join(ROOT, 'test-results/youtube-live-structure.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    const contents = shell.tabs.all.map((tab) => tab.contents), ui = shell.ui.webContents;
    shell.window.destroy();
    for (let i = 0; i < 100 && (!ui.isDestroyed() || contents.some((item) => !item.isDestroyed())); i++) await delay(50);
    await disposePrivateProfile(profile);
  }
  app.exit(0);
}
const timer = setTimeout(() => app.exit(1), 45_000);
void run().catch((error: unknown) => { clearTimeout(timer); console.error(error); app.exit(1); });
