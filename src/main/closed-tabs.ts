import { libraryTitle, libraryUrl } from './bookmarks';
import { requiresSeparateNetwork } from './address';
import type { SavedTab } from './session-restore';

/** Explicitly closed normal-window web tabs, newest last; never written to disk. */
export class ClosedTabs {
  private readonly entries: SavedTab[] = [];
  constructor(private readonly enabled: boolean) {}
  get available(): boolean { return this.entries.length > 0; }
  remember(rawUrl: string, title: string): void {
    if (!this.enabled) return;
    const url = libraryUrl(rawUrl);
    if (!url || requiresSeparateNetwork(new URL(url).hostname)) return;
    this.entries.push({ url, title: libraryTitle(title, url) });
    if (this.entries.length > 25) this.entries.shift();
  }
  take(): SavedTab | undefined { return this.entries.pop(); }
}
