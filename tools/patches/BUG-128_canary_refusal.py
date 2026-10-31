r"""BUG-128: make the live canary report YouTube's ad-blocker refusal as a failure.

The refusal ("Ad blockers violate YouTube's Terms of Service", "Allow YouTube Ads")
replaces playback. The canary previously called any non-OK playability INCONCLUSIVE,
so it could never catch BUG-128. Samples now carry refusal signal names (booleans
derived in the page; no page text leaves it) and the verdict is FAIL with a refusal
reason. Ad observations keep their existing FAIL reasons.
"""
from patchlib import apply

hunks = [
    ('test/youtube/canary-verdict.ts',
     "  readonly paused: boolean | null;\n"
     "}\n"
     "\n"
     "export interface Observation {\n",
     "  readonly paused: boolean | null;\n"
     "  /** BUG-128: names of refusal signals seen in this sample (see REFUSAL_SIGNALS); never page text. */\n"
     "  readonly refusal?: readonly string[];\n"
     "}\n"
     "\n"
     "/**\n"
     " * BUG-128: how the page shows YouTube's ad-blocker refusal. The page reports only these names:\n"
     " * a visible enforcement element, an enforcement key in the player's error screen, or visible\n"
     " * player error/dialog text mentioning ad blockers.\n"
     " */\n"
     "export const REFUSAL_SIGNALS = ['enforcement-element', 'error-screen-enforcement', 'ad-blocker-text'] as const;\n"
     "export const ENFORCEMENT_SELECTORS = ['ytd-enforcement-message-view-model', 'yt-enforcement-message-view-model'] as const;\n"
     "export const REFUSAL_TEXT_CONTAINERS = ['.ytp-error', 'yt-playability-error-supported-renderers', '#error-screen',\n"
     "  'ytd-enforcement-message-view-model', 'tp-yt-paper-dialog', 'ytd-popup-container'] as const;\n"
     "\n"
     "export interface Observation {\n"),
    ('test/youtube/canary-verdict.ts',
     "  readonly playingSamples: number;\n"
     "  readonly playedSeconds: number;\n"
     "}\n",
     "  readonly playingSamples: number;\n"
     "  readonly playedSeconds: number;\n"
     "  readonly refusalSignals: readonly string[];\n"
     "}\n"),
    ('test/youtube/canary-verdict.ts',
     "  const playerAds = new Set<string>(), pageAds = new Set<string>();\n"
     "  for (const sample of samples) {\n",
     "  const playerAds = new Set<string>(), pageAds = new Set<string>(), refusal = new Set<string>();\n"
     "  for (const sample of samples) {\n"
     "    (sample.refusal ?? []).forEach((item) => { if ((REFUSAL_SIGNALS as readonly string[]).includes(item)) refusal.add(item); });\n"),
    ('test/youtube/canary-verdict.ts',
     "    playedSeconds: Math.round(played * 10) / 10,\n"
     "  };\n",
     "    playedSeconds: Math.round(played * 10) / 10,\n"
     "    refusalSignals: [...refusal].sort(),\n"
     "  };\n"),
    ('test/youtube/canary-verdict.ts',
     "/** FAIL whenever an ad was observed; PASS only with real playback; everything else INCONCLUSIVE. */\n",
     "/** FAIL whenever an ad or YouTube's ad-blocker refusal was observed; PASS only with real playback; everything else INCONCLUSIVE. */\n"),
    ('test/youtube/canary-verdict.ts',
     "  if (observation.pageAdSelectors.length) ads.push(`visible page ad slot: ${observation.pageAdSelectors.join(', ')}`);\n",
     "  if (observation.pageAdSelectors.length) ads.push(`visible page ad slot: ${observation.pageAdSelectors.join(', ')}`);\n"
     "  // BUG-128: (observation.refusalSignals ?? []) accepts reports written before the field existed.\n"
     "  if ((observation.refusalSignals ?? []).length) ads.push(`REFUSED: YouTube ad-blocker refusal (${observation.refusalSignals.join(', ')})`);\n"),
]

apply('BUG-128 canary refusal verdict', hunks)
