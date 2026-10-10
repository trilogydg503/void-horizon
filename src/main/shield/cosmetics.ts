import { ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron';
import { isWebUrl } from '../navigation-policy';
import { COSMETIC_CHANNELS } from './ghostery';
import { PolicyPipeline } from './pipeline';
import { siteOf } from './site';
import type { DomFeatures } from './shield';

const MAX_FEATURES = 4096;
const MAX_FEATURE_LENGTH = 1024;

let installed = false;

/**
 * Install the single, global handler pair for Ghostery's cosmetic preload.
 *
 * Unlike `ElectronBlocker.enableBlockingInSession`, this handler:
 * - answers only website tabs (`isWebsiteTab`), never trusted UI;
 * - answers only the top-level frame and uses that frame's real URL, ignoring
 *   the URL the renderer claims;
 * - validates and bounds the DOM feature payload;
 * - injects CSS only and never executes scriptlets.
 */
export function installCosmeticIpc(isWebsiteTab: (contents: WebContents) => boolean): void {
  if (installed) {
    throw new Error('Cosmetic IPC is already installed');
  }
  installed = true;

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
}

function trustedTopFrameUrl(
  event: IpcMainInvokeEvent,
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
