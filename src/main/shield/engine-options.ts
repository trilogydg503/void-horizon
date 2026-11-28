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
  /** BUG-143: honour `!#if` blocks (uBlock filters) with `SHIELD_ENV`; the EasyList family has none. */
  loadPreprocessors: true,
} as const;

/**
 * BUG-143: the `!#if` environment. VOID HORIZON is Chromium on the desktop and is not uBlock
 * Origin (Lite): no HTML filtering, no Safari/Firefox/mobile rules. Unknown names read false.
 * Applied after every parse and deserialize (`HorizonShield`), since the env is not serialized.
 */
export const SHIELD_ENV: ReadonlyArray<readonly [string, boolean]> = Object.freeze([
  ['env_chromium', true], ['env_firefox', false], ['env_safari', false], ['env_mobile', false],
  ['cap_html_filtering', false], ['cap_ipaddress', false], ['ext_ubol', false],
]);

/** BUG-141: the pop-up engine holds rewritten `$popup` rules only (`popup-filters.ts`); nothing cosmetic. */
export const POPUP_ENGINE_OPTIONS = {
  loadNetworkFilters: true,
  loadCosmeticFilters: false,
  loadGenericCosmeticsFilters: false,
  enableMutationObserver: false,
  loadCSPFilters: false,
  /** BUG-143: `popupFilterText` keeps `!#if` lines, so conditional `$popup` rules keep their condition. */
  loadPreprocessors: true,
} as const;

/** One worker-parsed list set: the main engine and its pop-up engine, both serialized. */
export interface ParsedEngine {
  readonly main: Uint8Array;
  readonly popups: Uint8Array;
}
