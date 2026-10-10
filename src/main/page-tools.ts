import type { WebContents } from 'electron';
import type { PageToolsState } from '../shared/browser';
import { isFreshTab, type Tab } from './tabs';

const ZOOM_STEPS = [25, 33, 50, 67, 75, 90, 100, 110, 125, 150, 175, 200, 250, 300, 400, 500];
interface Entry {
  contents: WebContents; query: string; matchCase: boolean; matches: number; activeMatch: number;
  searching: boolean; requestId: number | undefined; dispose: () => void;
}

/** Native page tools. Queries stay in memory and never go to a search provider. */
export class PageTools {
  private readonly entries = new Map<number, Entry>();
  private activeId: number | undefined;
  constructor(private readonly changed: () => void) {}

  sync(tabs: readonly Tab[], activeId: number | undefined): void {
    if (activeId !== this.activeId) {
      this.cancel(this.activeId);
      this.activeId = activeId;
    }
    for (const [id, entry] of this.entries) if (!tabs.some((tab) => tab.id === id) || entry.contents.isDestroyed()) {
      entry.dispose(); this.entries.delete(id);
    }
    for (const tab of tabs) if (!tab.contents.isDestroyed() && !this.entries.has(tab.id)) this.attach(tab);
  }

  available(tab: Tab | undefined): tab is Tab {
    return tab !== undefined && !tab.contents.isDestroyed() && !tab.restorePending && !isFreshTab(tab);
  }

  state(tab: Tab | undefined): PageToolsState {
    const entry = tab && this.entries.get(tab.id);
    return { available: this.available(tab), query: entry?.query ?? '', matchCase: entry?.matchCase ?? false,
      matches: entry?.matches ?? 0, activeMatch: entry?.activeMatch ?? 0, searching: entry?.searching ?? false,
      zoomPercent: tab && !tab.contents.isDestroyed() ? Math.round(tab.contents.getZoomFactor() * 100) : 100 };
  }

  find(tab: Tab, query: string, matchCase: boolean): void {
    const entry = this.entries.get(tab.id)!;
    this.cancel(tab.id);
    entry.query = query; entry.matchCase = matchCase;
    if (query) this.search(entry, true);
  }

  next(tab: Tab, forward: boolean): void {
    const entry = this.entries.get(tab.id)!;
    if (entry.query) this.search(entry, entry.requestId === undefined, forward);
  }

  cancel(id = this.activeId): void {
    const entry = id === undefined ? undefined : this.entries.get(id);
    if (!entry) return;
    entry.requestId = undefined; entry.searching = false; entry.matches = 0; entry.activeMatch = 0;
    if (!entry.contents.isDestroyed()) entry.contents.stopFindInPage('clearSelection');
  }

  zoom(tab: Tab, direction: 'in' | 'out' | 'reset'): void {
    const current = Math.round(tab.contents.getZoomFactor() * 100);
    const percent = direction === 'reset' ? 100 : direction === 'in'
      ? ZOOM_STEPS.find((step) => step > current) ?? 500
      : ZOOM_STEPS.findLast((step) => step < current) ?? 25;
    tab.contents.setZoomFactor(percent / 100);
  }

  dispose(): void {
    for (const entry of this.entries.values()) entry.dispose();
    this.entries.clear(); this.activeId = undefined;
  }

  private search(entry: Entry, initial: boolean, forward = true): void {
    entry.searching = true;
    // Electron uses findNext=true for a NEW session, false for subsequent matches.
    entry.requestId = entry.contents.findInPage(entry.query, { matchCase: entry.matchCase, forward, findNext: initial });
  }

  private attach(tab: Tab): void {
    const contents = tab.contents;
    const entry: Entry = { contents, query: '', matchCase: false, matches: 0, activeMatch: 0, searching: false, requestId: undefined, dispose: () => undefined };
    const found = (_event: Electron.Event, result: Electron.Result): void => {
      if (result.requestId !== entry.requestId) return;
      entry.matches = result.matches; entry.activeMatch = result.activeMatchOrdinal;
      entry.searching = !result.finalUpdate; this.changed();
    };
    const navigate = (_event: Electron.Event, _url: string, inPlace: boolean, main: boolean): void => {
      if (!main || inPlace) return;
      this.cancel(tab.id); entry.query = ''; entry.matchCase = false; this.changed();
    };
    const crash = (): void => { this.cancel(tab.id); entry.query = ''; this.changed(); };
    const wheel = (_event: Electron.Event, direction: 'in' | 'out'): void => { this.zoom(tab, direction); this.changed(); };
    entry.dispose = () => {
      this.cancel(tab.id);
      contents.off('found-in-page', found); contents.off('did-start-navigation', navigate);
      contents.off('render-process-gone', crash); contents.off('zoom-changed', wheel);
    };
    contents.on('found-in-page', found); contents.on('did-start-navigation', navigate);
    contents.on('render-process-gone', crash); contents.on('zoom-changed', wheel);
    this.entries.set(tab.id, entry);
  }
}
