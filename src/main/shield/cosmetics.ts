import { ipcMain, type IpcMainEvent, type IpcMainInvokeEvent, type WebContents } from 'electron';
import { formatPlayability, formatPruningCounts, isPlayerOrigin, playerPruningEnabled, type PruningVariant } from './youtube-policy';
import { isWebUrl } from '../navigation-policy';
import { COSMETIC_CHANNELS } from './ghostery';
import { PolicyPipeline } from './pipeline';
import { siteOf } from './site';
import type { DomFeatures } from './shield';
import type { ScriptletCall } from './scriptlets';

const MAX_FEATURES = 4096;
const MAX_FEATURE_LENGTH = 1024;
/** BUG-142: the procedural preload's channel (must equal `PROCEDURAL_PRELOAD_CHANNEL`, unit-tested). */
export const PROCEDURAL_CHANNEL = 'horizon:procedural-cosmetics';
/** BUG-143: the scriptlet preload's synchronous channel (must equal `SCRIPTLET_PRELOAD_CHANNEL`, unit-tested). */
export const SCRIPTLET_CHANNEL = 'horizon:scriptlets';

let installed = false;

/**
 * Install Ghostery's cosmetic handlers and the fixed early player's read-only policy gate.
 *
 * Unlike `ElectronBlocker.enableBlockingInSession`, this handler:
 * - answers only website tabs (`isWebsiteTab`), never trusted UI;
 * - answers only the top-level frame and uses that frame's real URL, ignoring
 *   the URL the renderer claims;
 * - validates and bounds the DOM feature payload;
 * - injects CSS only for cosmetics; never executes downloaded scriptlets;
 * - returns only boolean/null player policy after actual origin/ownership checks.
 *
 * `playerPruningOverride` is for BUG-128 diagnostics only (test harness variants, developer source
 * runs); otherwise pruning follows the profile's "Remove YouTube video ads" choice and site exception.
 * `diagnosticVariant` is for BUG-128 YT-2a source runs only: it narrows what is removed and reports
 * aggregate counts to stdout. Production passes none, so no arm applies and no count is accepted.
 */
export function installCosmeticIpc(isWebsiteTab: (contents: WebContents) => boolean, fixturePlayerOrigins: readonly string[] = [],
  playerPruningOverride?: boolean, diagnosticVariant?: () => PruningVariant | undefined): void {
  if (installed) {
    throw new Error('Cosmetic IPC is already installed');
  }
  installed = true;
  const subscribed = new WeakSet<WebContents>();
  const playerEnabled = (contents: WebContents, url: string): boolean => {
    const pipeline = PolicyPipeline.forSession(contents.session);
    return pipeline !== undefined && playerPruningEnabled({ playerOrigin: isPlayerOrigin(url, fixturePlayerOrigins),
      enabled: pipeline.removeYouTubeVideoAds, unprotected: pipeline.protectionStatus?.state === 'unprotected',
      excepted: pipeline.exceptions.has(siteOf(url)),
      ...(playerPruningOverride === undefined ? {} : { override: playerPruningOverride }) });
  };
  const ownedPlayerUrl = (event: IpcMainEvent): string | undefined => {
    const url = trustedTopFrameUrl(event, isWebsiteTab);
    return url !== undefined && isPlayerOrigin(url, fixturePlayerOrigins) && event.senderFrame?.origin === new URL(url).origin ? url : undefined;
  };
  ipcMain.on('horizon:youtube-player-variant', (event: IpcMainEvent) => {
    let reply: PruningVariant | null = null;
    try {
      const variant = diagnosticVariant?.(), url = ownedPlayerUrl(event);
      if (variant !== undefined && url !== undefined) {
        reply = variant;
        console.log(`[BUG-128 diagnostic] page load variant=${variant} removal=${playerEnabled(event.sender, url) ? 'on' : 'off'}`);
      }
    } catch { /* A frame can disappear during validation. */ } finally { event.returnValue = reply; }
  });
  if (diagnosticVariant) ipcMain.on('horizon:youtube-player-counts', (event: IpcMainEvent, counts: unknown) => {
    try {
      const variant = diagnosticVariant(), url = ownedPlayerUrl(event);
      if (variant === undefined || url === undefined) return;
      const line = formatPruningCounts(variant, playerEnabled(event.sender, url), counts);
      if (line !== undefined) console.log(line);
    } catch { /* A frame can disappear during validation. */ }
  });
  if (diagnosticVariant) ipcMain.on('horizon:youtube-player-playability', (event: IpcMainEvent, report: unknown) => {
    try {
      if (diagnosticVariant() === undefined || ownedPlayerUrl(event) === undefined) return;
      const line = formatPlayability(report, new Date());
      if (line !== undefined) console.log(line);
    } catch { /* A frame can disappear during validation. */ }
  });
  ipcMain.on('horizon:youtube-player-policy', (event: IpcMainEvent) => {
    let reply: boolean | null = null;
    try {
      const url = trustedTopFrameUrl(event, isWebsiteTab);
      if (url === undefined || !isPlayerOrigin(url, fixturePlayerOrigins) ||
          event.senderFrame?.origin !== new URL(url).origin) return;
      const pipeline = PolicyPipeline.forSession(event.sender.session);
      if (!pipeline) return;
      const contents = event.sender;
      if (!subscribed.has(contents)) {
        subscribed.add(contents);
        const update = (): void => {
          if (!contents.isDestroyed()) contents.send('horizon:youtube-player-state', playerEnabled(contents, contents.mainFrame.url));
        };
        const mode = pipeline.addModeObserver(update);
        const exception = pipeline.exceptions.addObserver(update);
        contents.once('destroyed', () => { mode(); exception(); subscribed.delete(contents); });
      }
      reply = playerEnabled(contents, url);
    } catch { /* A frame can disappear during validation. */ } finally { event.returnValue = reply; }
  });

  ipcMain.handle(COSMETIC_CHANNELS.inject, (event: IpcMainInvokeEvent, _claimedUrl: unknown, message: unknown) => {
    const url = trustedTopFrameUrl(event, isWebsiteTab);
    if (url === undefined) {
      return;
    }
    const pipeline = PolicyPipeline.forSession(event.sender.session);
    if (pipeline === undefined) {
      return;
    }
    // "Off for this site": no cosmetic hiding on that site's pages.
    if (pipeline.exceptions.has(siteOf(url))) {
      return;
    }
    let dom: DomFeatures | undefined;
    if (message !== undefined) {
      dom = parseDomFeatures(message);
      if (dom === undefined) {
        return;
      }
    }
    const { styles } = pipeline.shieldEngine.cosmeticsFor(url, dom);
    if (styles.length > 0) {
      event.sender.insertCSS(styles, { cssOrigin: 'user' }).catch(() => undefined);
    }
  });

  ipcMain.handle(COSMETIC_CHANNELS.isMutationObserverEnabled, (event: IpcMainInvokeEvent) => {
    return trustedTopFrameUrl(event, isWebsiteTab) !== undefined;
  });

  // BUG-142: hide-only procedural rules for the page's procedural preload. Same trust checks as
  // the cosmetic handler: website tab, top frame, its real URL, "Off for this site" honoured.
  ipcMain.handle(PROCEDURAL_CHANNEL, (event: IpcMainInvokeEvent) => {
    const url = trustedTopFrameUrl(event, isWebsiteTab);
    if (url === undefined) return [];
    const pipeline = PolicyPipeline.forSession(event.sender.session);
    if (pipeline === undefined || pipeline.exceptions.has(siteOf(url))) return [];
    return pipeline.shieldEngine.proceduralRulesFor(url).rules;
  });

  // BUG-143: the fixed scriptlets this page's lists select. Synchronous, so the preload installs
  // them before page scripts run. Same trust checks as the cosmetic handler. Never on YouTube
  // player pages: ads there follow the separate "Remove YouTube video ads" choice (BUG-128).
  ipcMain.on(SCRIPTLET_CHANNEL, (event: IpcMainEvent) => {
    let reply: readonly ScriptletCall[] = [];
    try {
      const url = trustedTopFrameUrl(event, isWebsiteTab);
      if (url === undefined || isPlayerOrigin(url, fixturePlayerOrigins)) return;
      const pipeline = PolicyPipeline.forSession(event.sender.session);
      if (pipeline === undefined || pipeline.protectionStatus?.state === 'unprotected' ||
          pipeline.exceptions.has(siteOf(url))) return;
      reply = pipeline.shieldEngine.scriptletsFor(url).calls;
    } catch {
      reply = [];
    } finally {
      event.returnValue = reply;
    }
  });
}

function trustedTopFrameUrl(
  event: IpcMainInvokeEvent | IpcMainEvent,
  isWebsiteTab: (contents: WebContents) => boolean,
): string | undefined {
  if (!isWebsiteTab(event.sender)) {
    return undefined;
  }
  const frame = event.senderFrame;
  if (frame === null || frame.parent !== null) {
    return undefined;
  }
  return isWebUrl(frame.url) ? frame.url : undefined;
}

function parseDomFeatures(message: unknown): DomFeatures | undefined {
  if (typeof message !== 'object' || message === null) {
    return undefined;
  }
  const record = message as Record<string, unknown>;
  const classes = boundedStrings(record['classes']);
  const hrefs = boundedStrings(record['hrefs']);
  const ids = boundedStrings(record['ids']);
  if (classes === undefined || hrefs === undefined || ids === undefined) {
    return undefined;
  }
  return { classes, hrefs, ids };
}

function boundedStrings(value: unknown): string[] | undefined {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value) || value.length > MAX_FEATURES) {
    return undefined;
  }
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || item.length > MAX_FEATURE_LENGTH) {
      return undefined;
    }
    result.push(item);
  }
  return result;
}
