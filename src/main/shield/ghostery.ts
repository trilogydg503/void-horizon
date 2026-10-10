/**
 * Single import point for the Ghostery engine.
 *
 * `@ghostery/adblocker-electron` sets `ELECTRON_DISABLE_SECURITY_WARNINGS=true`
 * as an import side effect. VOID HORIZON keeps Electron's security warnings,
 * so the variable is removed right after the import. Import the engine from
 * this module only.
 */
import { ElectronBlocker, fromElectronDetails } from '@ghostery/adblocker-electron';

delete process.env['ELECTRON_DISABLE_SECURITY_WARNINGS'];

/** Absolute path of Ghostery's cosmetic-filter preload (sandbox-compatible CJS). */
export const COSMETIC_PRELOAD_PATH: string = require.resolve('@ghostery/adblocker-electron-preload');

/** IPC channels hard-coded in Ghostery's preload. Handled only by `cosmetics.ts`. */
export const COSMETIC_CHANNELS = {
  inject: '@ghostery/adblocker/inject-cosmetic-filters',
  isMutationObserverEnabled: '@ghostery/adblocker/is-mutation-observer-enabled',
} as const;

export { ElectronBlocker, fromElectronDetails };
