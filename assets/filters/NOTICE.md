# Bundled filter lists — attribution and licence

VOID HORIZON bundles these unmodified filter lists as the Horizon Shield offline
baseline:

| File | List | Source |
| --- | --- | --- |
| `easylist.txt` | EasyList | https://easylist.to/easylist/easylist.txt |
| `easyprivacy.txt` | EasyPrivacy | https://easylist.to/easylist/easyprivacy.txt |
| `fanboy-annoyance.txt` | Fanboy's Annoyance List (Strict only) | https://easylist.to/easylist/fanboy-annoyance.txt |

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

The licence choice for a public release must be reviewed before distribution
(`AGENTS.md` Phase 4 — licence notices). Refresh the lists only with
`tools/update_baseline.py`; never edit them by hand, or the hash check fails.
