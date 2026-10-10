import type { BaseWindow, WebContents } from 'electron';
import type { FullscreenState } from '../shared/browser';
import type { Tab } from './tabs';

/** Always reserved for trusted origin/exit controls during page fullscreen. */
export const FULLSCREEN_STRIP_HEIGHT = 40;
const EXIT_WORLD = 1004; // Separate from the page and Electron's preload world (999).
const gates = new WeakMap<WebContents, () => boolean>();

export function fullscreenOrigin(raw: string): string | undefined {
  try {
    const url = new URL(raw);
    if ((url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) return url.origin;
  } catch { /* Non-web/invalid origins do not get page fullscreen. */ }
  return undefined;
}

/** Top-frame only until embedded-origin fullscreen attribution is implemented. */
export function canPageFullscreen(contents: WebContents | null, isMainFrame: boolean): boolean {
  return contents !== null && isMainFrame && (gates.get(contents)?.() ?? false);
}

/** Owns native and HTML fullscreen without reloading or changing playback. */
export class FullscreenController {
  private readonly entries = new Map<number, { tab: Tab; dispose: () => void }>();
  private readonly exiting = new WeakMap<WebContents, object>();
  private owner: number | undefined;
  private keepWindowFullscreen = false;
  private disposed = false;
  private readonly nativeEnter = (): void => this.changed();
  private readonly nativeLeave = (): void => { this.exitPage(); this.changed(); };

  constructor(private readonly window: BaseWindow, private readonly activeId: () => number | undefined,
    private readonly changed: () => void) {
    window.on('enter-full-screen', this.nativeEnter);
    window.on('leave-full-screen', this.nativeLeave);
  }

  get pageId(): number | undefined { return this.owner; }
  state(): FullscreenState {
    const tab = this.owner === undefined ? undefined : this.entries.get(this.owner)?.tab;
    return { window: !this.window.isDestroyed() && this.window.isFullScreen(), pageId: this.owner ?? null,
      origin: tab && !tab.contents.isDestroyed() ? fullscreenOrigin(tab.contents.getURL()) ?? '' : '' };
  }

  track(tab: Tab): void {
    const contents = tab.contents;
    const allowed = (): boolean => !this.disposed && !this.window.isDestroyed() && !this.window.isMinimized() &&
      !contents.isDestroyed() && !this.exiting.has(contents) && this.activeId() === tab.id &&
      tab.view.getVisible() && !tab.restorePending && fullscreenOrigin(contents.getURL()) !== undefined;
    gates.set(contents, allowed);
    const enter = (): void => {
      if (!allowed()) { this.exitDocument(contents); return; }
      if (this.owner === tab.id) return;
      this.keepWindowFullscreen = this.window.isFullScreen();
      this.owner = tab.id;
      this.window.setFullScreen(true);
      this.changed();
    };
    const leave = (): void => {
      this.exiting.delete(contents);
      if (this.owner === tab.id) this.clearPage();
    };
    const navigate = (_event: Electron.Event, _url: string, inPlace: boolean, main: boolean): void => {
      if (main && !inPlace) this.exitFor(tab.id);
    };
    const crash = (): void => { if (this.owner === tab.id) this.clearPage(); };
    const destroyed = (): void => {
      if (this.owner === tab.id) this.clearPage();
      dispose(); this.entries.delete(tab.id);
    };
    const dispose = (): void => {
      gates.delete(contents);
      contents.off('enter-html-full-screen', enter); contents.off('leave-html-full-screen', leave);
      contents.off('did-start-navigation', navigate); contents.off('render-process-gone', crash);
      contents.off('destroyed', destroyed);
    };
    contents.on('enter-html-full-screen', enter); contents.on('leave-html-full-screen', leave);
    contents.on('did-start-navigation', navigate); contents.on('render-process-gone', crash);
    contents.on('destroyed', destroyed);
    this.entries.set(tab.id, { tab, dispose });
  }

  /** Returns browser control immediately; DOM exit completes in a separate context. */
  exitPage(): void {
    if (this.owner === undefined) return;
    const contents = this.entries.get(this.owner)?.tab.contents;
    this.clearPage();
    if (contents && !contents.isDestroyed()) this.exitDocument(contents);
  }
  exitFor(id: number): void { if (this.owner === id) this.exitPage(); }
  activate(id: number): void { if (this.owner !== undefined && this.owner !== id) this.exitPage(); }
  toggleWindow(): void {
    if (this.window.isDestroyed()) return;
    if (this.owner !== undefined) { this.exitPage(); this.window.setFullScreen(false); }
    else this.window.setFullScreen(!this.window.isFullScreen());
    this.changed();
  }
  escape(): boolean {
    if (this.owner !== undefined) { this.exitPage(); return true; }
    if (!this.window.isDestroyed() && this.window.isFullScreen()) {
      this.window.setFullScreen(false); this.changed(); return true;
    }
    return false;
  }
  dispose(): void {
    this.disposed = true; this.owner = undefined;
    this.window.off('enter-full-screen', this.nativeEnter); this.window.off('leave-full-screen', this.nativeLeave);
    for (const entry of this.entries.values()) entry.dispose();
    this.entries.clear();
  }

  private clearPage(): void {
    this.owner = undefined;
    if (!this.window.isDestroyed() && !this.keepWindowFullscreen) this.window.setFullScreen(false);
    this.changed();
  }
  private exitDocument(contents: WebContents): void {
    if (contents.isDestroyed() || this.exiting.has(contents)) return;
    const operation = {};
    this.exiting.set(contents, operation);
    // Fixed, unprivileged DOM operation. Page overrides cannot trap the Exit button.
    void contents.executeJavaScriptInIsolatedWorld(EXIT_WORLD, [{
      code: "document.fullscreenElement ? Document.prototype.exitFullscreen.call(document).catch(() => undefined) : undefined",
    }]).catch(() => undefined).finally(() => {
      if (this.exiting.get(contents) === operation) this.exiting.delete(contents);
    });
  }
}
