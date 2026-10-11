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

  has(site: string | undefined): boolean {
    return site !== undefined && this.sites.has(site);
  }

  /** `off: true` adds the exception; `off: false` restores protection. */
  set(site: string, off: boolean): void {
    if (!off) {
      this.sites.delete(site);
      return;
    }
    if (!this.sites.has(site) && this.sites.size >= MAX_SITES) throw new Error('Too many site exceptions');
    this.sites.add(site);
  }

  clear(): void { this.sites.clear(); }

  get size(): number {
    return this.sites.size;
  }

  /** Sorted snapshot, for saving the normal profile's choices. */
  list(): string[] {
    return [...this.sites].sort();
  }
}
