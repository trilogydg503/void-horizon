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
} as const;
