"""YT-2a: fixed developer-only field/surface arms for BUG-128 refusal isolation."""
from patchlib import apply

apply('BUG-128 YT-2a pruning variants', [
    # Policy: the fixed arms, the source-only flag and the only text that leaves the page data.
    ('src/main/shield/youtube-policy.ts',
     "export function isPlayerOrigin(url: string, fixtureOrigins: readonly string[] = []): boolean {",
     "/**\n"
     " * BUG-128 YT-2a developer-only isolation arms. Each narrows what the setting removes to one field\n"
     " * or one surface; every arm installs the same page hooks. The setting and all gates still decide\n"
     " * whether anything is removed, so unchecked remains the full Off control.\n"
     " */\n"
     "export const PRUNING_VARIANTS = ['full', 'field-placements', 'field-player-ads', 'field-ad-slots',\n"
     "  'surface-initial', 'surface-parse', 'surface-response'] as const;\n"
     "export type PruningVariant = (typeof PRUNING_VARIANTS)[number];\n"
     "\n"
     "/** One exact `--bug128-variant=<arm>` on an unpackaged source run; anything else selects nothing. */\n"
     "export function diagnosticPruningVariant(argv: readonly string[], packaged: boolean): PruningVariant | undefined {\n"
     "  if (packaged) return undefined;\n"
     "  const flags = argv.filter((item) => item.startsWith('--bug128-variant'));\n"
     "  if (flags.length !== 1) return undefined;\n"
     "  return PRUNING_VARIANTS.find((variant) => flags[0] === `--bug128-variant=${variant}`);\n"
     "}\n"
     "\n"
     "const COUNT_SURFACES = ['initial', 'parse', 'response'];\n"
     "const COUNT_FIELDS = ['adPlacements', 'playerAds', 'adSlots'];\n"
     "\n"
     "/** Fixed labels and validated integers only: no URL, identifier, payload or page-supplied text. */\n"
     "export function formatPruningCounts(variant: PruningVariant, removal: boolean, counts: unknown): string | undefined {\n"
     "  if (!Array.isArray(counts) || counts.length !== COUNT_SURFACES.length * COUNT_FIELDS.length) return undefined;\n"
     "  const values: unknown[] = counts;\n"
     "  if (!values.every((value) => Number.isSafeInteger(value) && (value as number) >= 0)) return undefined;\n"
     "  const groups = COUNT_SURFACES.map((surface, s) =>\n"
     "    `${surface}(${COUNT_FIELDS.map((field, f) => `${field}=${String(values[s * COUNT_FIELDS.length + f])}`).join(' ')})`);\n"
     "  return `[BUG-128 diagnostic] variant=${variant} removal=${removal ? 'on' : 'off'} removed: ${groups.join(' ')}`;\n"
     "}\n"
     "\n"
     "export function isPlayerOrigin(url: string, fixtureOrigins: readonly string[] = []): boolean {"),

    # Page function: every arm keeps the same hooks; only which removals happen changes.
    ('src/main/shield/youtube-preload.ts',
     "export function installPlayerPruning(initiallyEnabled: boolean, expectedOrigin: string): (enabled: boolean) => void {",
     "export function installPlayerPruning(initiallyEnabled: boolean, expectedOrigin: string, variant = 'full'): (next: boolean | 'counts') => unknown {"),
    ('src/main/shield/youtube-preload.ts',
     "  const player = (value: unknown): void => {\n",
     "  // BUG-128 YT-2a arms (youtube-policy.ts). Surfaces: 0 initial global, 1 JSON.parse, 2 Response.json/JSON-XHR.\n"
     "  const fields = ['adPlacements', 'playerAds', 'adSlots'];\n"
     "  const onlyField = ['field-placements', 'field-player-ads', 'field-ad-slots'].indexOf(variant);\n"
     "  const onlySurface = ['surface-initial', 'surface-parse', 'surface-response'].indexOf(variant);\n"
     "  const counts = [0, 0, 0, 0, 0, 0, 0, 0, 0];\n"
     "  const player = (value: unknown, surface: number): void => {\n"
     "    if (onlySurface !== -1 && onlySurface !== surface) return;\n"),
    ('src/main/shield/youtube-preload.ts',
     "    for (const field of ['adPlacements', 'playerAds', 'adSlots']) {\n"
     "      const property = descriptor(value, field);\n"
     "      // No accessor invocation, deep walk, wildcard path or unrelated property edit.\n"
     "      if (property?.configurable && 'value' in property && isArray(property.value)) remove(value, field);\n"
     "    }\n",
     "    for (let index = 0; index < fields.length; index++) {\n"
     "      if (onlyField !== -1 && onlyField !== index) continue;\n"
     "      const field = fields[index]!;\n"
     "      const property = descriptor(value, field);\n"
     "      // No accessor invocation, deep walk, wildcard path or unrelated property edit.\n"
     "      if (property?.configurable && 'value' in property && isArray(property.value) && remove(value, field)) {\n"
     "        const slot = surface * fields.length + index;\n"
     "        counts[slot] = counts[slot]! + 1;\n"
     "      }\n"
     "    }\n"),
    ('src/main/shield/youtube-preload.ts',
     "  const prune = (value: unknown): unknown => {\n"
     "    if (!enabled) return value;\n"
     "    try {\n"
     "      player(value); player(ownValue(value, 'playerResponse'));\n",
     "  const prune = (value: unknown, surface: number): unknown => {\n"
     "    if (!enabled) return value;\n"
     "    try {\n"
     "      player(value, surface); player(ownValue(value, 'playerResponse'), surface);\n"),
    ('src/main/shield/youtube-preload.ts',
     "          player(item); player(ownValue(item, 'playerResponse'));\n",
     "          player(item, surface); player(ownValue(item, 'playerResponse'), surface);\n"),
    ('src/main/shield/youtube-preload.ts',
     "return prune(apply(target, receiver, args)); },",
     "return prune(apply(target, receiver, args), 1); },"),
    ('src/main/shield/youtube-preload.ts',
     "      get: () => prune(value), set: (next: unknown) => { value = prune(next); },\n"
     "    });\n"
     "    prune(value);\n",
     "      get: () => prune(value, 0), set: (next: unknown) => { value = prune(next, 0); },\n"
     "    });\n"
     "    prune(value, 0);\n"),
    ('src/main/shield/youtube-preload.ts',
     "return selected ? promise.then(prune) : promise;",
     "return selected ? promise.then((value) => prune(value, 2)) : promise;"),
    ('src/main/shield/youtube-preload.ts',
     "endpoint(apply(url, receiver, []))) return prune(value);",
     "endpoint(apply(url, receiver, []))) return prune(value, 2);"),
    ('src/main/shield/youtube-preload.ts',
     "  return (next: boolean): void => { if (typeof next === 'boolean') enabled = next; };\n",
     "  return (next: boolean | 'counts'): unknown => {\n"
     "    if (next === 'counts') return counts;\n"
     "    if (typeof next === 'boolean') enabled = next;\n"
     "    return undefined;\n"
     "  };\n"),
    ('src/main/shield/youtube-preload.ts',
     "      const toggle: unknown = contextBridge.executeInMainWorld({ func: installPlayerPruning, args: [enabled, location.origin] });\n"
     "      if (typeof toggle === 'function') {\n"
     "        const update = (_event: Electron.IpcRendererEvent, value: unknown): void => {\n"
     "          if (typeof value === 'boolean') (toggle as (enabled: boolean) => void)(value);\n"
     "        };\n"
     "        ipcRenderer.on('horizon:youtube-player-state', update);\n"
     "        window.addEventListener('unload', () => ipcRenderer.removeListener('horizon:youtube-player-state', update), { once: true });\n",
     "      // BUG-128 developer-only arm; null (always, in packaged builds) is the full behavior with no reporting.\n"
     "      const variant: unknown = ipcRenderer.sendSync('horizon:youtube-player-variant');\n"
     "      const toggle: unknown = contextBridge.executeInMainWorld({ func: installPlayerPruning, args: [enabled, location.origin, typeof variant === 'string' ? variant : 'full'] });\n"
     "      if (typeof toggle === 'function') {\n"
     "        const control = toggle as (next: boolean | 'counts') => unknown;\n"
     "        const update = (_event: Electron.IpcRendererEvent, value: unknown): void => {\n"
     "          if (typeof value === 'boolean') control(value);\n"
     "        };\n"
     "        ipcRenderer.on('horizon:youtube-player-state', update);\n"
     "        let reported = typeof variant === 'string' ? JSON.stringify(control('counts')) : '';\n"
     "        const timer = typeof variant !== 'string' ? undefined : setInterval(() => {\n"
     "          const counts = control('counts'), next = JSON.stringify(counts);\n"
     "          if (next !== reported) { reported = next; ipcRenderer.send('horizon:youtube-player-counts', counts); }\n"
     "        }, 1000);\n"
     "        window.addEventListener('unload', () => { clearInterval(timer); ipcRenderer.removeListener('horizon:youtube-player-state', update); }, { once: true });\n"),

    # Main: same ownership checks; reply and reporting exist only when a source run selected an arm.
    ('src/main/shield/cosmetics.ts',
     "import { isPlayerOrigin, playerPruningEnabled } from './youtube-policy';",
     "import { formatPruningCounts, isPlayerOrigin, playerPruningEnabled, type PruningVariant } from './youtube-policy';"),
    ('src/main/shield/cosmetics.ts',
     " * runs); otherwise pruning follows the profile's \"Remove YouTube video ads\" choice and site exception.\n"
     " */\n",
     " * runs); otherwise pruning follows the profile's \"Remove YouTube video ads\" choice and site exception.\n"
     " * `diagnosticVariant` is for BUG-128 YT-2a source runs only: it narrows what is removed and reports\n"
     " * aggregate counts to stdout. Production passes none, so no arm applies and no count is accepted.\n"
     " */\n"),
    ('src/main/shield/cosmetics.ts',
     "  playerPruningOverride?: boolean): void {",
     "  playerPruningOverride?: boolean, diagnosticVariant?: () => PruningVariant | undefined): void {"),
    ('src/main/shield/cosmetics.ts',
     "  ipcMain.on('horizon:youtube-player-policy', (event: IpcMainEvent) => {\n",
     "  const ownedPlayerUrl = (event: IpcMainEvent): string | undefined => {\n"
     "    const url = trustedTopFrameUrl(event, isWebsiteTab);\n"
     "    return url !== undefined && isPlayerOrigin(url, fixturePlayerOrigins) && event.senderFrame?.origin === new URL(url).origin ? url : undefined;\n"
     "  };\n"
     "  ipcMain.on('horizon:youtube-player-variant', (event: IpcMainEvent) => {\n"
     "    let reply: PruningVariant | null = null;\n"
     "    try {\n"
     "      const variant = diagnosticVariant?.(), url = ownedPlayerUrl(event);\n"
     "      if (variant !== undefined && url !== undefined) {\n"
     "        reply = variant;\n"
     "        console.log(`[BUG-128 diagnostic] page load variant=${variant} removal=${playerEnabled(event.sender, url) ? 'on' : 'off'}`);\n"
     "      }\n"
     "    } catch { /* A frame can disappear during validation. */ } finally { event.returnValue = reply; }\n"
     "  });\n"
     "  if (diagnosticVariant) ipcMain.on('horizon:youtube-player-counts', (event: IpcMainEvent, counts: unknown) => {\n"
     "    try {\n"
     "      const variant = diagnosticVariant(), url = ownedPlayerUrl(event);\n"
     "      if (variant === undefined || url === undefined) return;\n"
     "      const line = formatPruningCounts(variant, playerEnabled(event.sender, url), counts);\n"
     "      if (line !== undefined) console.log(line);\n"
     "    } catch { /* A frame can disappear during validation. */ }\n"
     "  });\n"
     "  ipcMain.on('horizon:youtube-player-policy', (event: IpcMainEvent) => {\n"),
    ('src/main/main.ts',
     "import { diagnosticPruningOverride } from './shield/youtube-policy';",
     "import { diagnosticPruningOverride, diagnosticPruningVariant } from './shield/youtube-policy';"),
    ('src/main/main.ts',
     "  installCosmeticIpc(isWebsiteTab, [], pruningOverride);\n",
     "  // YT-2a: a source run may narrow what the setting removes; the setting still decides whether it runs.\n"
     "  const pruningVariant = diagnosticPruningVariant(process.argv, app.isPackaged);\n"
     "  if (pruningVariant !== undefined) console.log(`[BUG-128 diagnostic] YouTube pruning variant ${pruningVariant}`);\n"
     "  installCosmeticIpc(isWebsiteTab, [], pruningOverride, pruningVariant && (() => pruningVariant));\n"),

    # Tests and scripts.
    ('package.json',
     '    "test:youtube-player": "electron out/test/youtube/player.js",\n',
     '    "test:youtube-player": "electron out/test/youtube/player.js",\n'
     '    "test:youtube-variants": "electron out/test/youtube/variants.js",\n'),
    ('package.json',
     'npm run test:youtube-player && npm run test:preferences',
     'npm run test:youtube-player && npm run test:youtube-variants && npm run test:preferences'),
    ('test/youtube/player.ts',
     "    assert.equal(normal.pipeline.removeYouTubeVideoAds, false); assert.equal(preferences.values.removeYouTubeVideoAds, false);\n",
     "    assert.equal(normal.pipeline.removeYouTubeVideoAds, false); assert.equal(preferences.values.removeYouTubeVideoAds, false);\n"
     "    assert.equal(ipcMain.listenerCount('horizon:youtube-player-counts'), 0, 'production wiring accepts no diagnostic counts');\n"),
    ('test/youtube/player.ts',
     "import { app, WebContentsView, type WebContents } from 'electron';",
     "import { app, ipcMain, WebContentsView, type WebContents } from 'electron';"),
])
