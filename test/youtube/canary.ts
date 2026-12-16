/**
 * Layer 2 live YouTube canary (on demand; NOT in `npm test`; never packaged).
 * Start it with `tools/canary/Invoke-YouTubeCanary.ps1`, which owns the throwaway profile.
 *
 * Isolation: a fresh TEMP user-data directory (refused otherwise), a persistent partition
 * inside it, no single-instance lock request (so it can never reach the owner's running
 * browser), no preferences/library/session stores, signed out, and all audio muted at the
 * Chromium level. Shield's request log is read through the pipeline's observer API; the
 * canary registers no webRequest listener. Page state is read only by this test harness.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, session, type WebContents } from 'electron';
import { BrowserShell } from '../../src/main/browser-shell';
import { applyAppHardening } from '../../src/main/hardening';
import { createNormalProfile } from '../../src/main/profiles';
import { installCosmeticIpc } from '../../src/main/shield/cosmetics';
import { FilterCache, type ListRecord } from '../../src/main/shield/filter-cache';
import { enginesFromRecords, FilterUpdater } from '../../src/main/shield/filter-updates';
import type { RequestDecisionEvent } from '../../src/main/shield/pipeline';
import { initializeShield } from '../../src/main/shield/startup';
import { electronTransport } from '../../src/main/shield/update-transport';
import { isWebsiteTab } from '../../src/main/tabs';
import { registerUiScheme } from '../../src/main/ui-protocol';
import { disableNativeOcclusionForTests } from '../harness';
import { adEndpointCategory } from '../youtube-coverage/cases';
import { describeFailures, evaluateCoverage, ownerFilterCacheDir } from '../youtube-coverage/coverage';
import { bug128Variant, variantRecords } from './bug128-variants';
import { PlayerPathTally } from './player-paths';
import { countVerdicts, ENFORCEMENT_SELECTORS, observe, overallVerdict, PAGE_AD_SELECTORS, parseVideoList, PLAYER_AD_SELECTORS, redactUrl,
  REFUSAL_TEXT, REFUSAL_TEXT_CONTAINERS, type Sample, type Verdict, videoVerdict } from './canary-verdict';

const ROOT = path.join(__dirname, '../../..');
const arg = (name: string): string | undefined => process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
const profileDir = path.resolve(arg('canary-profile') ?? '');
const videoFile = arg('videos') ?? path.join(ROOT, 'tools', 'canary', 'youtube-videos.txt');
const outFile = arg('out') ?? '';
const mode = arg('mode') === 'strict' ? 'strict' : 'balanced';
const listSource = arg('lists') === 'bundled' ? 'bundled' : 'owner-cache';
const updateLists = process.argv.includes('--update-lists');
const playSeconds = Math.min(Math.max(Number(arg('play-seconds') ?? 60), 20), 120);
// BUG-128 diagnostics: one variant of EasyList network/cosmetic rules and player pruning.
const variantArg = arg('variant');
const variant = bug128Variant(variantArg);
if (variantArg !== undefined && variant === undefined) { console.error('Refusing to run: --variant must be one of A–F.'); process.exit(2); }
if (variant && updateLists) { console.error('Refusing to run: a BUG-128 variant uses fixed list bytes; --update-lists is not allowed.'); process.exit(2); }
if (process.argv.includes('--sign-in') && variantArg !== undefined) { console.error('Refusing to run: --sign-in runs no variant.'); process.exit(2); }
const SAMPLE_MS = 1000;
const START_TIMEOUT_MS = 45_000;
const GAP_MS = 5000;

// Refuse anything but a fresh, empty, script-created TEMP directory: never the owner's profile.
// BUG-128: a signed-in diagnostic profile (`--signed-in-profile`) is a script-created TEMP directory with
// its marker; it is reused across variant runs. The owner signs in there themselves (`--sign-in`).
const signedInProfile = process.argv.includes('--signed-in-profile');
const signIn = process.argv.includes('--sign-in');
const SIGNED_IN_MARKER = 'bug128-signed-in-profile.json';
const prefix = signedInProfile ? 'void-horizon-bug128-signin-' : 'void-horizon-youtube-canary-';
const real = (target: string): string => { try { return fs.realpathSync.native(target).toLowerCase(); } catch { return ''; } };
const temp = real(os.tmpdir());
const reusable = signedInProfile && fs.existsSync(path.join(profileDir, SIGNED_IN_MARKER));
if (!path.basename(profileDir).startsWith(prefix) || !temp || real(path.dirname(profileDir)) !== temp
  || !fs.existsSync(profileDir) || (!reusable && fs.readdirSync(profileDir).length > 0)) {
  console.error(`Refusing to run: --canary-profile must be a new empty ${temp}\\${prefix}* directory${signedInProfile ? ' with its marker' : ''}.`);
  process.exit(2);
}
if (signIn && !signedInProfile) { console.error('Refusing to run: --sign-in needs --signed-in-profile.'); process.exit(2); }
if (!outFile) { console.error('Refusing to run: --out=<report.json> is required.'); process.exit(2); }
const videos = parseVideoList(fs.readFileSync(videoFile, 'utf8'));

app.setPath('userData', profileDir);
app.setPath('sessionData', profileDir);
app.commandLine.appendSwitch('mute-audio'); // Audio is King: nothing reaches the speakers.
disableNativeOcclusionForTests(); applyAppHardening(); registerUiScheme();
app.on('window-all-closed', () => undefined);
const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const SAMPLE_SCRIPT = `(() => {
  const visible = (element) => { const style = getComputedStyle(element); const box = element.getBoundingClientRect();
    return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0 && box.width > 1 && box.height > 1; };
  const found = (selectors) => selectors.filter((selector) => [...document.querySelectorAll(selector)].slice(0, 20).some(visible));
  const player = document.getElementById('movie_player');
  const video = player?.querySelector('video') ?? document.querySelector('video');
  let playability = null, state = null, time = null;
  try { const status = player?.getPlayerResponse?.()?.playabilityStatus?.status; if (typeof status === 'string') playability = status.slice(0, 40); } catch {}
  try { const value = player?.getPlayerState?.(); if (typeof value === 'number') state = value; } catch {}
  try { const value = player?.getCurrentTime?.(); if (typeof value === 'number' && Number.isFinite(value)) time = value; } catch {}
  if (time === null && video && Number.isFinite(video.currentTime)) time = video.currentTime;
  // BUG-128: refusal signal names only; no page text leaves the page.
  const refusal = [];
  if (found(${JSON.stringify(ENFORCEMENT_SELECTORS)}).length) refusal.push('enforcement-element');
  try { const screen = player?.getPlayerResponse?.()?.playabilityStatus?.errorScreen;
    if (screen && typeof screen === 'object' && Object.keys(screen).some((key) => /enforcement/i.test(key))) refusal.push('error-screen-enforcement'); } catch {}
  const wording = new RegExp(${JSON.stringify(REFUSAL_TEXT.source)}, 'i');
  if ([...document.querySelectorAll(${JSON.stringify(REFUSAL_TEXT_CONTAINERS.join(', '))})].slice(0, 20)
    .some((element) => visible(element) && wording.test(element.innerText || ''))) refusal.push('ad-blocker-text');
  return { host: location.hostname, playerPresent: !!player,
    adShowing: !!player && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting')),
    playerAdSelectors: found(${JSON.stringify(PLAYER_AD_SELECTORS)}), pageAdSelectors: found(${JSON.stringify(PAGE_AD_SELECTORS)}),
    playability, playerState: state, contentTime: time, paused: video ? video.paused : null, refusal };
})()`;

interface RequestTally { total: number; blocked: number; adEndpoints: Record<string, { blocked: number; allowed: number }>; examples: string[];
  /** BUG-128: blocked requests per rule as the engine printed it (list content only). */
  rules: Record<string, number> }

async function sample(contents: WebContents): Promise<Sample | undefined> {
  try { return { at: Date.now(), ...(await contents.executeJavaScript(SAMPLE_SCRIPT) as Omit<Sample, 'at'>) }; } catch { return undefined; }
}

async function signedInCookies(): Promise<number> {
  const cookies = await session.fromPartition('persist:youtube-canary').cookies.get({});
  // Names only; values are never read into the report.
  return cookies.filter((cookie) => ['SID', 'SAPISID', '__Secure-1PSID', '__Secure-3PSID', 'LOGIN_INFO'].includes(cookie.name)).length;
}

async function run(): Promise<void> {
  // A variant sets pruning explicitly (test-only override); otherwise the canary opts in to
  // "Remove YouTube video ads" (on by default since 2026-12-16), the setting it measures.
  await app.whenReady(); installCosmeticIpc(isWebsiteTab, [], variant?.pruning);
  // Read-only: the owner's verified downloaded lists (or bundled ones). Nothing is written there.
  const cacheDir = listSource === 'owner-cache' ? ownerFilterCacheDir() : undefined;
  const startup = await initializeShield(ROOT, () => false, cacheDir === undefined ? {} : { cacheDir });
  if (!startup || startup.status.state !== 'active') throw new Error('Horizon Shield did not initialize; refusing to run unprotected');
  const profile = createNormalProfile(startup.shield, 'persist:youtube-canary');
  profile.pipeline.configureModes(startup.status, startup.strict);
  if (mode === 'strict') profile.pipeline.setMode('strict');
  profile.pipeline.setRemoveYouTubeVideoAds(true);
  let records: readonly ListRecord[] = startup.records;
  let updatedAt = startup.updatedAt;
  if (variant) {
    // Same validated bytes, EasyList reduced as the variant names; EasyPrivacy/annoyances unchanged.
    records = variantRecords(startup.records, variant);
    const set = enginesFromRecords(records);
    profile.pipeline.replaceEngines(set.balanced, set.strict);
    console.log(`[canary] BUG-128 variant ${variant.id}: ${variant.label}`);
  }
  let listUpdate: { status: string; detail: string } | null = null;
  if (updateLists) {
    // Production updater, but its cache is this throwaway profile's: the owner's cache is never written.
    const updater = new FilterUpdater({ cache: new FilterCache(path.join(profileDir, 'filters')),
      transport: electronTransport(session.fromPartition('horizon-list-updates')), records: startup.records, bundled: startup.bundled,
      updatedAt: startup.updatedAt, available: true, apply: (set) => profile.pipeline.replaceEngines(set.balanced, set.strict), onChange: () => undefined });
    const state = await updater.check();
    listUpdate = { status: state.status, detail: state.detail };
    if (state.status === 'failed') throw new Error(`List update failed: ${state.detail}`);
    records = updater.active; updatedAt = state.updatedAt || updatedAt;
  }
  // Layer 1 on the exact lists this run uses.
  const coverage = evaluateCoverage(listSource, records);
  const shell = new BrowserShell(ROOT, profile, startup.status);
  await shell.open();
  shell.window.setTitle('VOID HORIZON — YouTube canary (test window, muted)');
  if (signIn) {
    // The owner signs in by hand; only cookie names are checked, never values.
    shell.window.setTitle('VOID HORIZON — BUG-128 sign-in (test profile, deleted after the tests)');
    await shell.command({ action: 'navigate', input: 'https://www.youtube.com/' });
    console.log('[canary] Sign in to YouTube in the test window. Waiting up to 10 minutes...');
    const end = Date.now() + 10 * 60_000;
    let count = await signedInCookies();
    while (count === 0 && Date.now() < end && !shell.window.isDestroyed()) { await delay(2000); count = await signedInCookies(); }
    if (count > 0) await delay(5000); // let the sign-in redirect finish
    console.log(`[canary] Sign-in ${count > 0 ? 'detected' : 'NOT detected'} (${count} session cookie name(s)).`);
    if (!shell.window.isDestroyed()) shell.window.destroy();
    app.exit(count > 0 ? 0 : 4);
    return;
  }
  let current: number | undefined;
  let playerPaths = new PlayerPathTally();
  let tally: RequestTally = { total: 0, blocked: 0, adEndpoints: {}, examples: [], rules: {} };
  const observer = (event: RequestDecisionEvent): void => {
    if (event.webContentsId !== current) return;
    playerPaths.observe(event.url, event.resourceType, event.decision.action);
    tally.total++;
    const blocked = event.decision.action === 'block' || event.decision.action === 'error-blocked';
    if (blocked) tally.blocked++;
    if (event.decision.action === 'block' && event.decision.rule !== undefined) {
      const rule = event.decision.rule.slice(0, 200);
      tally.rules[rule] = (tally.rules[rule] ?? 0) + 1;
    }
    const category = adEndpointCategory(event.url);
    if (category === undefined) return;
    const entry = tally.adEndpoints[category] ??= { blocked: 0, allowed: 0 };
    if (blocked) entry.blocked++; else entry.allowed++;
    const example = `${blocked ? 'blocked' : 'ALLOWED'} ${event.resourceType} ${redactUrl(event.url)}`;
    if (tally.examples.length < 12 && !tally.examples.includes(example)) tally.examples.push(example);
  };
  const unsubscribe = profile.pipeline.addObserver(observer);
  const results = [];
  const cookiesBefore = await signedInCookies();
  if (signedInProfile && cookiesBefore === 0) throw new Error('The BUG-128 diagnostic profile is not signed in; refusing a signed-out run');
  try {
    for (const [index, videoId] of videos.ids.entries()) {
      if (index > 0) await delay(GAP_MS);
      tally = { total: 0, blocked: 0, adEndpoints: {}, examples: [], rules: {} };
      playerPaths = new PlayerPathTally();
      const tab = shell.tabs.createTab(profile);
      tab.contents.setAudioMuted(true);
      current = tab.contents.id;
      const samples: Sample[] = [];
      let navigationError: string | undefined;
      let startedBy: 'autoplay' | 'canary-play' | null = null;
      let screenshot: string | undefined;
      const began = Date.now();
      try { await shell.tabs.navigate(tab, `https://www.youtube.com/watch?v=${videoId}`); }
      catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error);
        // A superseded load (page-initiated redirect) keeps sampling; real failures are INCONCLUSIVE.
        if (!message.includes('ERR_ABORTED')) navigationError = message.replace(/https?:\/\/\S+/g, '[URL]').slice(0, 160);
      }
      let playingSince: number | undefined;
      let nudged = false;
      while (navigationError === undefined) {
        const now = Date.now();
        const item = await sample(tab.contents);
        if (item) {
          samples.push(item);
          const refused = (item.refusal ?? []).length > 0;
          const adSeen = item.adShowing || item.playerAdSelectors.length > 0 || item.pageAdSelectors.length > 0 || refused;
          if (adSeen && screenshot === undefined) {
            screenshot = `${outFile.replace(/\.json$/i, '')}-video${index + 1}.png`;
            try { fs.writeFileSync(screenshot, (await tab.contents.capturePage()).toPNG()); } catch { screenshot = undefined; }
          }
          if (playingSince === undefined && item.playerState === 1 && !item.adShowing) { playingSince = now; startedBy ??= 'autoplay'; }
          // One play request, as the owner pressing Play would; never seek, skip or speed up.
          if (!nudged && playingSince === undefined && !item.adShowing && item.paused === true && now - began > 8000) {
            nudged = true; startedBy = 'canary-play';
            try { await tab.contents.executeJavaScript("document.getElementById('movie_player')?.playVideo?.()", true); } catch { /* recorded by samples */ }
          }
          if (item.host.startsWith('consent.') || (item.playability !== null && item.playability !== 'OK' && now - began > 10_000)) break;
          // A refusal that has persisted for 10 s will not turn into playback without a reload.
          if (refused && now - began > 10_000) break;
        }
        if (playingSince !== undefined && now - playingSince >= playSeconds * 1000) break;
        if (playingSince === undefined && now - began > START_TIMEOUT_MS) break;
        await delay(SAMPLE_MS);
      }
      const observation = observe(samples, navigationError);
      const { verdict, reasons } = videoVerdict(observation);
      results.push({ index: index + 1, videoId, verdict, reasons, startedBy, observation, requests: { ...tally, playerPaths: playerPaths.snapshot() }, ...(screenshot ? { screenshot: path.basename(screenshot) } : {}) });
      console.log(`[canary] video ${index + 1}/${videos.ids.length} ${videoId}: ${verdict} — ${reasons.join('; ')}`);
      current = undefined;
      await shell.tabs.closeTab(tab.id);
    }
  } finally { unsubscribe(); }
  const cookiesAfter = await signedInCookies();
  const verdicts: Verdict[] = results.map((item) => item.verdict);
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as { version: string };
  const engine = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules/@ghostery/adblocker/package.json'), 'utf8')) as { version: string };
  const report = {
    schema: 1, kind: 'youtube-canary', label: arg('label') ?? 'automated', finishedAt: new Date().toISOString(),
    commit: arg('commit') ?? 'unknown', app: pkg.version, electron: process.versions.electron, chrome: process.versions.chrome,
    engine: `@ghostery/adblocker ${engine.version}`, mode, listSource, listUpdate, listsUpdatedAt: updatedAt || 'bundled',
    bug128Variant: variant ?? null, removeYouTubeVideoAds: variant?.pruning ?? profile.pipeline.removeYouTubeVideoAds,
    lists: records.map((record) => ({ title: record.title, version: record.version, origin: record.origin })),
    coverage: { failures: describeFailures(coverage), droppedScripts: coverage.modes.map((item) => item.droppedScripts) },
    videoListApprovedOn: videos.approvedOn, playSeconds,
    isolation: { profileDir, signedInDiagnosticProfile: signedInProfile, singleInstanceLockRequested: false, audioMuted: 'mute-audio switch + muted webContents',
      signedInCookiesBefore: cookiesBefore, signedInCookiesAfter: cookiesAfter, ownerPreferencesRead: false },
    videos: results, counts: countVerdicts(verdicts), overall: overallVerdict(verdicts),
  };
  fs.writeFileSync(outFile, JSON.stringify(report, null, 2));
  console.log(`[canary] overall ${report.overall} — PASS ${report.counts.PASS}, FAIL ${report.counts.FAIL}, INCONCLUSIVE ${report.counts.INCONCLUSIVE}`);
  const ui = shell.ui.webContents;
  shell.window.destroy();
  for (let i = 0; i < 100 && !ui.isDestroyed(); i++) await delay(50);
  app.exit(0);
}

const timer = setTimeout(() => { console.error('[canary] overall timeout'); app.exit(1); }, (videos.ids.length * (playSeconds + 120) + 120) * 1000);
void run().then(() => clearTimeout(timer)).catch((error: unknown) => { clearTimeout(timer); console.error('[canary] failed:', error); app.exit(1); });
