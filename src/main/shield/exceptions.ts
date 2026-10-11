const MAX_SITES = 1000;

/**
 * User-approved "Off for this site" exceptions for one browsing profile.
 *
 * An exception covers network rules, `$csp` injection and cosmetic hiding for
 * requests belonging to that site's top-level pages; every other site stays
 * protected. The normal profile saves them through `PreferenceStore`
 * (`preferences.ts`); private profiles never persist.
 */
export class SiteExceptions {
  private readonly sites = new Set<string>();
  private readonly observers = new Set<() => void>();

  has(site: string | undefined): boolean {
    return site !== undefined && this.sites.has(site);
  }

  /** `off: true` adds the exception; `off: false` restores protection. */
  set(site: string, off: boolean): void {
    const wasOff = this.sites.has(site);
    if (!off) {
      this.sites.delete(site);
      if (wasOff) this.notify();
      return;
    }
    if (!this.sites.has(site) && this.sites.size >= MAX_SITES) throw new Error('Too many site exceptions');
    this.sites.add(site);
    if (!wasOff) this.notify();
  }

  clear(): void { if (this.sites.size) { this.sites.clear(); this.notify(); } }

  addObserver(observer: () => void): () => void {
    this.observers.add(observer);
    return () => this.observers.delete(observer);
  }

  private notify(): void {
    for (const observer of this.observers) { try { observer(); } catch { /* Policy observers cannot prevent an exception. */ } }
  }

  get size(): number {
    return this.sites.size;
  }

  /** Sorted snapshot, for saving the normal profile's choices. */
  list(): string[] {
    return [...this.sites].sort();
  }
}
