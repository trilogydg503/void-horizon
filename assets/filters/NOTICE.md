# Bundled filter lists — attribution and licence

VOID HORIZON bundles these unmodified filter lists as the Horizon Shield offline
baseline:

| File | List | Source |
| --- | --- | --- |
| `easylist.txt` | EasyList | https://easylist.to/easylist/easylist.txt |
| `easyprivacy.txt` | EasyPrivacy | https://easylist.to/easylist/easyprivacy.txt |
| `fanboy-annoyance.txt` | Fanboy's Annoyance List (Strict only) | https://easylist.to/easylist/fanboy-annoyance.txt |
| `ublock-filters.txt` | uBlock filters (Balanced and Strict, BUG-143) | https://ublockorigin.github.io/uAssets/filters/filters.min.txt |

Exact versions, upstream commits, fetch time and SHA-256 hashes are recorded in
`PROVENANCE.json`. The browser verifies each file against that hash before use.
Per-list fetch times are recorded separately when refreshing only one list.
Fanboy's header identifies the same EasyList repository licence; the EasyList
homepage describes its included cookie and social lists: https://easylist.to/.
No referenced subscriptions or downloaded scriptlet code are fetched/executed.

**Source and attribution:** The EasyList authors (https://easylist.to/).

**Licence:** per https://easylist.to/pages/licence.html, the EasyList repository is
dual licensed under the GNU General Public License version 3 (or any later version)
and Creative Commons Attribution-ShareAlike 3.0 Unported (or any later version), at
the user's option. The lists are redistributed here unmodified. Their full text,
including each list's own header and contributor notes, is kept intact.

## uBlock filters

**Source and attribution:** The uBlock Origin uAssets contributors
(https://github.com/uBlockOrigin/uAssets), `filters/filters.min.txt` as published at
https://ublockorigin.github.io/uAssets/filters/filters.min.txt.

**Licence:** GNU General Public License version 3
(https://github.com/uBlockOrigin/uAssets/blob/master/LICENSE). The full licence text ships
beside the list as `ublock-filters-LICENSE.txt`; its SHA-256 is recorded in `PROVENANCE.json`.
The list is redistributed unmodified, its header and contributor notes intact.

The list's `##+js(...)` rules only name a script and pass it text. VOID HORIZON runs its own
fixed scripts for the names it supports and ignores the rest (BUG-143). uBlock Origin's
scriptlet code is not bundled, downloaded or run. `!#if` blocks are evaluated for desktop
Chromium; `!#include` is not followed (the published file is already merged).

The licence choice for a public release must be reviewed before distribution
(`AGENTS.md` Phase 4 — licence notices). Refresh the lists only with
`tools/update_baseline.py`; never edit them by hand, or the hash check fails.
