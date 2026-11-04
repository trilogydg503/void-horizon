"""BUG-128: the "Remove YouTube video ads" setting removes adSlots only (owner decision 2026-11-04).

Owner brackets on November 2 and November 4 refused under `full` and stayed clear under
`field-ad-slots`, including about 42 minutes on three videos. This is a candidate, not a closed cause.
`full` stays a source-only test mode. The setting stays experimental and off by default.

The arm has one source: the default parameter of installPlayerPruning. The preload passes an arm
only for a source-run test mode.

Run: python "tools\\patches\\BUG-128_ad_slots_only.py"  (idempotent)
"""
from patchlib import apply

PRELOAD = 'src/main/shield/youtube-preload.ts'

apply('BUG-128_ad_slots_only', [
    (PRELOAD,
     "export function installPlayerPruning(initiallyEnabled: boolean, expectedOrigin: string, variant = 'full', reporting = false)",
     "export function installPlayerPruning(initiallyEnabled: boolean, expectedOrigin: string, variant = 'field-ad-slots', reporting = false)"),
    (PRELOAD,
     "      // BUG-128 developer-only arm; null (always, in packaged builds) is the full behavior with no reporting.\n",
     "      // BUG-128 developer-only arm; null (always, in packaged builds) is the shipped adSlots-only behavior with no reporting.\n"),
    (PRELOAD,
     "args: [enabled, location.origin, typeof variant === 'string' ? variant : 'full', typeof variant === 'string'] });",
     "args: typeof variant === 'string' ? [enabled, location.origin, variant, true] : [enabled, location.origin] });"),
    ('src/main/shield/youtube-policy.ts',
     """ * BUG-128 YT-2a developer-only isolation arms. Each narrows what the setting removes to one field
 * or one surface; every arm installs the same page hooks. The setting and all gates still decide
 * whether anything is removed, so unchecked remains the full Off control.
""",
     """ * BUG-128 YT-2a developer-only isolation arms. Each selects what the setting removes, by field
 * or by surface; every arm installs the same page hooks. The setting and all gates still decide
 * whether anything is removed, so unchecked remains the full Off control. With no arm the setting
 * behaves as `field-ad-slots` (owner decision 2026-11-04); `full`, the earlier behavior, is kept
 * here for comparison only.
"""),
    ('src/ui/browser.ts',
     "`On. Removes ad entries from YouTube's player data for videos loaded from now on; open pages are not reloaded.",
     "`On. Removes one kind of ad entry from YouTube's player data for videos loaded from now on; open pages are not reloaded."),
])
