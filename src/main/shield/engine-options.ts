/**
 * Ghostery engine configuration, shared by the main-process engine (`shield.ts`) and the
 * list-update parse worker (`parse-worker.ts`). Both must parse identically: the worker's
 * serialized engine is deserialized into the Electron engine on the main thread.
 */
export const ENGINE_OPTIONS = {
  loadNetworkFilters: true,
  loadCosmeticFilters: true,
  loadGenericCosmeticsFilters: true,
  enableMutationObserver: true,
  loadCSPFilters: true,
  /** BUG-142: keep procedural rules (`#?#`, `:has-text`, ...); hide-only, applied by `procedural-preload.ts`. */
  loadExtendedSelectors: true,
} as const;

/** BUG-141: the pop-up engine holds rewritten `$popup` rules only (`popup-filters.ts`); nothing cosmetic. */
export const POPUP_ENGINE_OPTIONS = {
  loadNetworkFilters: true,
  loadCosmeticFilters: false,
  loadGenericCosmeticsFilters: false,
  enableMutationObserver: false,
  loadCSPFilters: false,
} as const;

/** One worker-parsed list set: the main engine and its pop-up engine, both serialized. */
export interface ParsedEngine {
  readonly main: Uint8Array;
  readonly popups: Uint8Array;
}
