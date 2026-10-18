import type { BaseWindow, WebContents, WebFrameMain } from 'electron';
import { isSameOriginBlob } from './navigation-policy';

/** Candidate syntax only; this never establishes initiating-frame ownership. */
export function blobPopupCandidate(url: string): boolean {
  try { return isSameOriginBlob(url, new URL(url).origin); } catch { return false; }
}

/** Native frame identity, never a referrer, focused frame or page-supplied origin. */
export function ownedBlobInitiator(url: string, frame: WebFrameMain | null | undefined, top: WebFrameMain): boolean {
  try { return frame !== null && frame !== undefined && !frame.detached && frame.top === top && isSameOriginBlob(url, frame.origin); }
  catch { return false; } // Detached/native frame access can throw during navigation.
}

/**
 * A blob candidate stays unshown and unadopted until its first cancellable navigation.
 * Chromium can suppress guest.opener for embedded-site blobs; the navigation's
 * browser-owned initiator still identifies the actual frame. No page bridge needed.
 */
export function guardBlobPopup(guest: WebContents, opener: WebContents, owner: BaseWindow, url: string,
  adopt: () => void, settled: (allowed: boolean) => void): void {
  const top = opener.mainFrame;
  let finished = false;
  const finish = (allowed: boolean): void => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    guest.off('will-frame-navigate', navigate);
    guest.off('did-fail-load', failed);
    guest.off('destroyed', failed);
    opener.off('destroyed', failed);
    owner.off('closed', failed);
    settled(allowed);
    // Defer teardown out of Chromium's navigation observer (BUG-079 precedent).
    if (!allowed && !guest.isDestroyed()) setImmediate(() => {
      if (!guest.isDestroyed()) guest.close({ waitForBeforeUnload: false });
    });
  };
  const failed = (): void => finish(false);
  const navigate = (event: Electron.Event<Electron.WebContentsWillFrameNavigateEventParams>): void => {
    let allowed: boolean;
    try {
      allowed = !event.defaultPrevented && !opener.isDestroyed() && !owner.isDestroyed() && guest.session === opener.session
        && opener.mainFrame === top && event.isMainFrame && event.url === url
        && ownedBlobInitiator(url, event.initiator, top);
      if (allowed) adopt();
    } catch { allowed = false; }
    if (!allowed) event.preventDefault();
    finish(allowed);
  };
  const timer = setTimeout(failed, 5000);
  timer.unref();
  guest.on('will-frame-navigate', navigate);
  guest.once('did-fail-load', failed);
  guest.once('destroyed', failed);
  opener.once('destroyed', failed);
  owner.once('closed', failed);
}
