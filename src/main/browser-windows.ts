import { screen, webContents } from 'electron';
import { BrowserShell, type Library } from './browser-shell';
import { createPrivateProfile, disposePrivateProfile, type BrowsingProfile } from './profiles';
import type { PreferenceStore } from './preferences';
import type { SessionStore } from './session-restore';
import type { FilterSchedule } from './shield/filter-schedule';
import type { FilterUpdater } from './shield/filter-updates';
import type { AppUpdater } from './update/app-updater';
import type { ShieldStatus } from '../shared/browser';
import { cascadePlacement, resolvePlacement, type Placement, type Rect, type WindowPlacementStore } from './window-placement';

/** One normal window and independent private windows; no private profile is reused. */
export class BrowserWindows {
  private normal: BrowserShell | undefined;
  private openingNormal: Promise<BrowserShell> | undefined;
  private readonly privateEntries = new Map<BrowserShell, Promise<void>>();
  private readonly pendingCleanup = new Set<Promise<void>>();
  constructor(private readonly root: string, private readonly profile: BrowsingProfile,
    private readonly status: ShieldStatus, private readonly stores: {
      preferences?: PreferenceStore; updater?: FilterUpdater; schedule?: FilterSchedule; appUpdater?: AppUpdater; library?: Library; savedSession?: SessionStore;
      /** BUG-146: the normal window's remembered size, position and maximized state. */
      placement?: WindowPlacementStore;
      cleanupFailed?: () => void;
    } = {}) {
    if (profile.kind !== 'normal') throw new Error('Window manager needs the normal profile');
  }

  get privateWindows(): readonly BrowserShell[] { return [...this.privateEntries.keys()].filter((shell) => !shell.window.isDestroyed()); }
  refreshNormal(): void { this.normal?.refresh(); }

  /** BUG-146: the displays' work areas now (they change when monitors or scaling change). */
  private displays(): { areas: Rect[]; primary: Rect } {
    return { areas: screen.getAllDisplays().map((display) => display.workArea), primary: screen.getPrimaryDisplay().workArea };
  }

  async revealNormal(input?: string): Promise<BrowserShell> {
    if (this.openingNormal) { const shell = await this.openingNormal; await shell.reveal(input); return shell; }
    if (this.normal && !this.normal.window.isDestroyed()) { await this.normal.reveal(input); return this.normal; }
    const { areas, primary } = this.displays(); const store = this.stores.placement;
    const placement = { initial: resolvePlacement(store?.saved, areas, primary), remember: (value: Placement) => { store?.remember(value); } };
    const shell = new BrowserShell(this.root, this.profile, this.status, this.stores.preferences,
      this.stores.updater, this.stores.library, this.stores.savedSession, { schedule: this.stores.schedule, appUpdater: this.stores.appUpdater, openPrivate: (input) => this.openPrivate(input).then(() => undefined), placement });
    this.normal = shell;
    shell.window.once('closed', () => { if (this.normal === shell) this.normal = undefined; });
    const opening = shell.open(input).then(() => shell);
    this.openingNormal = opening;
    try { return await opening; }
    catch (error: unknown) { if (!shell.window.isDestroyed()) shell.window.destroy(); throw error; }
    finally { this.openingNormal = undefined; }
  }

  /** `input` opens like a launch address (page-menu "Open link in private window"). */
  async openPrivate(input?: string): Promise<BrowserShell> {
    // Includes pending cleanup so rapid opening cannot accumulate retired sessions.
    if (this.privateEntries.size >= 16) throw new Error('Sixteen private windows are already open or closing');
    const profile = createPrivateProfile(this.profile.pipeline.shieldEngine);
    this.profile.pipeline.copyProtectionTo(profile.pipeline);
    // Private windows open beside the normal window and never save a placement.
    const { areas, primary } = this.displays();
    const source = this.normal && !this.normal.window.isDestroyed() ? this.normal.placement : undefined;
    const initial = source ? cascadePlacement(source, areas, primary) : resolvePlacement(this.stores.placement?.saved, areas, primary);
    const shell = new BrowserShell(this.root, profile, this.status, undefined, undefined,
      undefined, undefined, { openPrivate: (input) => this.openPrivate(input).then(() => undefined), placement: { initial } });
    let settled!: () => void;
    const closed = new Promise<void>((resolve) => { settled = resolve; });
    this.privateEntries.set(shell, closed);
    shell.window.once('closed', () => {
      // BaseWindow.closed does not guarantee WebContentsView destruction. Wait for
      // all session contents, including popups, before storage and handler disposal.
      const contents = webContents.getAllWebContents().filter((contents) => contents.session === profile.session);
      const cleanup = Promise.all(contents.map((contents) => new Promise<void>((resolve) => {
        if (contents.isDestroyed()) resolve(); else contents.once('destroyed', resolve);
      }))).then(() => disposePrivateProfile(profile));
      this.pendingCleanup.add(cleanup);
      void cleanup.catch(() => this.stores.cleanupFailed?.()).finally(() => {
        this.pendingCleanup.delete(cleanup); this.privateEntries.delete(shell); settled();
      });
    });
    try { await shell.open(input); return shell; }
    catch (error: unknown) { if (!shell.window.isDestroyed()) shell.window.destroy(); await closed; throw error; }
  }

  /** App exit waits for retired sessions. Never closes a live window or bypasses Stay. */
  async settleClosures(): Promise<void> {
    // Let closed listeners finish even if window-all-closed arrives first.
    await new Promise<void>((resolve) => setImmediate(resolve));
    while (this.pendingCleanup.size) await Promise.allSettled([...this.pendingCleanup]);
  }

  privateClosed(shell: BrowserShell): Promise<void> { return this.privateEntries.get(shell) ?? Promise.resolve(); }
}
