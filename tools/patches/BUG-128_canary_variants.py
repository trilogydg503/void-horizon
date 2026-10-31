r"""BUG-128: run the live canary with one diagnostic variant and record refusals.

- `--variant=A..F` (test/youtube/bug128-variants.ts) swaps in engines built from the
  same validated list bytes with EasyList full/network-only/cosmetic-only/off, and
  sets player pruning explicitly through the test-only cosmetics override.
  `--update-lists` is refused with a variant (fixed bytes are the point).
- Each sample reports refusal signal names; a refusal gets a screenshot and ends the
  video early once it has persisted.
- Blocked requests on the video's tab are tallied by the rule text the engine printed
  (list content, not user data). URLs stay redacted as before.
- The player error/dialog text check also looks inside the player element, with a
  wording-specific pattern so ordinary titles do not count.
"""
from patchlib import apply

CANARY = 'test/youtube/canary.ts'

hunks = [
    ('test/youtube/canary-verdict.ts',
     "  'ytd-enforcement-message-view-model', 'tp-yt-paper-dialog', 'ytd-popup-container'] as const;\n",
     "  'ytd-enforcement-message-view-model', 'tp-yt-paper-dialog', 'ytd-popup-container', '#movie_player'] as const;\n"
     "/** The refusal's own wording (owner screenshot 2026-10-31, and the older dialog), not any mention of ad blockers. */\n"
     "export const REFUSAL_TEXT = /ad ?blockers? (?:violate|are not allowed)|allow youtube ads/i;\n"),
    (CANARY,
     "import { FilterUpdater } from '../../src/main/shield/filter-updates';\n",
     "import { enginesFromRecords, FilterUpdater } from '../../src/main/shield/filter-updates';\n"),
    (CANARY,
     "import { describeFailures, evaluateCoverage, ownerFilterCacheDir } from '../youtube-coverage/coverage';\n"
     "import { countVerdicts, observe, overallVerdict, PAGE_AD_SELECTORS, parseVideoList, PLAYER_AD_SELECTORS, redactUrl,\n"
     "  type Sample, type Verdict, videoVerdict } from './canary-verdict';\n",
     "import { describeFailures, evaluateCoverage, ownerFilterCacheDir } from '../youtube-coverage/coverage';\n"
     "import { bug128Variant, variantRecords } from './bug128-variants';\n"
     "import { countVerdicts, ENFORCEMENT_SELECTORS, observe, overallVerdict, PAGE_AD_SELECTORS, parseVideoList, PLAYER_AD_SELECTORS, redactUrl,\n"
     "  REFUSAL_TEXT, REFUSAL_TEXT_CONTAINERS, type Sample, type Verdict, videoVerdict } from './canary-verdict';\n"),
    (CANARY,
     "const playSeconds = Math.min(Math.max(Number(arg('play-seconds') ?? 60), 20), 120);\n",
     "const playSeconds = Math.min(Math.max(Number(arg('play-seconds') ?? 60), 20), 120);\n"
     "// BUG-128 diagnostics: one variant of EasyList network/cosmetic rules and player pruning.\n"
     "const variantArg = arg('variant');\n"
     "const variant = bug128Variant(variantArg);\n"
     "if (variantArg !== undefined && variant === undefined) { console.error('Refusing to run: --variant must be one of A–F.'); process.exit(2); }\n"
     "if (variant && updateLists) { console.error('Refusing to run: a BUG-128 variant uses fixed list bytes; --update-lists is not allowed.'); process.exit(2); }\n"),
    (CANARY,
     "  if (time === null && video && Number.isFinite(video.currentTime)) time = video.currentTime;\n",
     "  if (time === null && video && Number.isFinite(video.currentTime)) time = video.currentTime;\n"
     "  // BUG-128: refusal signal names only; no page text leaves the page.\n"
     "  const refusal = [];\n"
     "  if (found(${JSON.stringify(ENFORCEMENT_SELECTORS)}).length) refusal.push('enforcement-element');\n"
     "  try { const screen = player?.getPlayerResponse?.()?.playabilityStatus?.errorScreen;\n"
     "    if (screen && typeof screen === 'object' && Object.keys(screen).some((key) => /enforcement/i.test(key))) refusal.push('error-screen-enforcement'); } catch {}\n"
     "  const wording = new RegExp(${JSON.stringify(REFUSAL_TEXT.source)}, 'i');\n"
     "  if ([...document.querySelectorAll(${JSON.stringify(REFUSAL_TEXT_CONTAINERS.join(', '))})].slice(0, 20)\n"
     "    .some((element) => visible(element) && wording.test(element.innerText || ''))) refusal.push('ad-blocker-text');\n"),
    (CANARY,
     "    playability, playerState: state, contentTime: time, paused: video ? video.paused : null };\n",
     "    playability, playerState: state, contentTime: time, paused: video ? video.paused : null, refusal };\n"),
    (CANARY,
     "interface RequestTally { total: number; blocked: number; adEndpoints: Record<string, { blocked: number; allowed: number }>; examples: string[] }\n",
     "interface RequestTally { total: number; blocked: number; adEndpoints: Record<string, { blocked: number; allowed: number }>; examples: string[];\n"
     "  /** BUG-128: blocked requests per rule as the engine printed it (list content only). */\n"
     "  rules: Record<string, number> }\n"),
    (CANARY,
     "  await app.whenReady(); installCosmeticIpc(isWebsiteTab);\n",
     "  // A variant sets pruning explicitly (test-only override); otherwise it follows EasyList as in production.\n"
     "  await app.whenReady(); installCosmeticIpc(isWebsiteTab, [], variant?.pruning);\n"),
    (CANARY,
     "  let updatedAt = startup.updatedAt;\n",
     "  let updatedAt = startup.updatedAt;\n"
     "  if (variant) {\n"
     "    // Same validated bytes, EasyList reduced as the variant names; EasyPrivacy/annoyances unchanged.\n"
     "    records = variantRecords(startup.records, variant);\n"
     "    const set = enginesFromRecords(records);\n"
     "    profile.pipeline.replaceEngines(set.balanced, set.strict);\n"
     "    console.log(`[canary] BUG-128 variant ${variant.id}: ${variant.label}`);\n"
     "  }\n"),
    (CANARY,
     "  let tally: RequestTally = { total: 0, blocked: 0, adEndpoints: {}, examples: [] };\n",
     "  let tally: RequestTally = { total: 0, blocked: 0, adEndpoints: {}, examples: [], rules: {} };\n"),
    (CANARY,
     "    if (blocked) tally.blocked++;\n",
     "    if (blocked) tally.blocked++;\n"
     "    if (event.decision.action === 'block' && event.decision.rule !== undefined) {\n"
     "      const rule = event.decision.rule.slice(0, 200);\n"
     "      tally.rules[rule] = (tally.rules[rule] ?? 0) + 1;\n"
     "    }\n"),
    (CANARY,
     "      tally = { total: 0, blocked: 0, adEndpoints: {}, examples: [] };\n",
     "      tally = { total: 0, blocked: 0, adEndpoints: {}, examples: [], rules: {} };\n"),
    (CANARY,
     "          const adSeen = item.adShowing || item.playerAdSelectors.length > 0 || item.pageAdSelectors.length > 0;\n",
     "          const refused = (item.refusal ?? []).length > 0;\n"
     "          const adSeen = item.adShowing || item.playerAdSelectors.length > 0 || item.pageAdSelectors.length > 0 || refused;\n"),
    (CANARY,
     "          if (item.host.startsWith('consent.') || (item.playability !== null && item.playability !== 'OK' && now - began > 10_000)) break;\n",
     "          if (item.host.startsWith('consent.') || (item.playability !== null && item.playability !== 'OK' && now - began > 10_000)) break;\n"
     "          // A refusal that has persisted for 10 s will not turn into playback without a reload.\n"
     "          if (refused && now - began > 10_000) break;\n"),
    (CANARY,
     "    engine: `@ghostery/adblocker ${engine.version}`, mode, listSource, listUpdate, listsUpdatedAt: updatedAt || 'bundled',\n",
     "    engine: `@ghostery/adblocker ${engine.version}`, mode, listSource, listUpdate, listsUpdatedAt: updatedAt || 'bundled',\n"
     "    bug128Variant: variant ?? null,\n"),
]

apply('BUG-128 canary variants', hunks)
