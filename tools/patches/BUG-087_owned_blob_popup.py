"""Validate a blob popup's actual initiating frame before adopting/showing it."""
from patchlib import apply, ROOT

drafts = [
    ('src/main/tabs.ts', "import { guardBlobPopup } from './blob-popup';", "import { blobPopupCandidate, guardBlobPopup } from './blob-popup';"),
    ('src/main/tabs.ts', "const blob = isSameOriginBlob(details.url, new URL(details.url, 'about:blank').origin);", "const blob = blobPopupCandidate(details.url);"),
]
normalize = [hunk for hunk in drafts if hunk[1] in (ROOT / hunk[0]).read_text(encoding='utf-8')]
apply('BUG-087 owned-frame blob admission', normalize + [
    ('src/main/tabs.ts', "import { isProtectedProfile, type BrowsingProfile } from './profiles';\n",
     "import { isProtectedProfile, type BrowsingProfile } from './profiles';\nimport { blobPopupCandidate, guardBlobPopup } from './blob-popup';\n"),
    ('src/main/tabs.ts', '  private readonly pendingCloses = new Map<number, Promise<void>>();\n',
     '  private readonly pendingCloses = new Map<number, Promise<void>>();\n  private readonly pendingBlobPopups = new Set<WebContents>();\n'),
    ('src/main/tabs.ts',
     "    const activated = Date.now() - opener.lastUserActivation <= USER_ACTIVATION_MS;\n    let reason: PopupDecision['reason'] = 'user-activation';",
     "    const activated = Date.now() - opener.lastUserActivation <= USER_ACTIVATION_MS;\n"
     "    // This checks only the candidate's scheme/web origin; the real initiating\n"
     "    // frame is unavailable here and is validated before its first navigation.\n"
     "    const blob = blobPopupCandidate(details.url);\n"
     "    let reason: PopupDecision['reason'] = 'user-activation';"),
    ('src/main/tabs.ts',
     "    } else if (!isAllowedPopupTarget(details.url) && !isSameOriginBlob(details.url, opener.contents.mainFrame.origin)) {\n",
     "    } else if ((!isAllowedPopupTarget(details.url) && !blob) || (blob && this.pendingBlobPopups.size >= 8)) {\n"),
    ('src/main/tabs.ts',
     "    this.recordPopup({\n      openerId: opener.id,\n      url: details.url,\n      disposition: details.disposition,\n      allowed,\n      reason,\n      time: Date.now(),\n    });",
     "    const record = (accepted: boolean): void => this.recordPopup({\n"
     "      openerId: opener.id, url: details.url, disposition: details.disposition,\n"
     "      allowed: accepted, reason: accepted ? 'user-activation' : allowed ? 'scheme' : reason, time: Date.now(),\n"
     "    });\n    if (!blob || !allowed) record(allowed);"),
    ('src/main/tabs.ts',
     "      outlivesOpener: true,\n      createWindow: (options) => {\n        const guest = (options as { webContents?: WebContents }).webContents;\n        const view = new WebContentsView({\n          ...(guest !== undefined ? { webContents: guest } : {}),\n          webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: opener.profile.session },\n        });\n        const tab = this.adopt(opener.profile, view, opener.id);\n        tab.viewerGrant = Date.now(); tab.viewerGrantUrl = details.url || 'about:blank';\n        this.activate(tab.id);\n        return view.webContents;\n      },",
     "      outlivesOpener: true,\n"
     "      overrideBrowserWindowOptions: { webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: opener.profile.session } },\n"
     "      createWindow: (options) => {\n"
     "        const guest = (options as { webContents?: WebContents }).webContents;\n"
     "        if (!guest) throw new Error('Electron popup must supply its native contents');\n"
     "        const adopt = (): void => {\n"
     "          const view = new WebContentsView({ webContents: guest,\n"
     "            webPreferences: { ...WEBSITE_WEB_PREFERENCES, session: opener.profile.session } });\n"
     "          const tab = this.adopt(opener.profile, view, opener.id);\n"
     "          tab.viewerGrant = Date.now(); tab.viewerGrantUrl = details.url || 'about:blank';\n"
     "          this.activate(tab.id);\n"
     "        };\n"
     "        if (blob) {\n"
     "          this.pendingBlobPopups.add(guest);\n"
     "          guardBlobPopup(guest, opener.contents, this.window, details.url, adopt, (accepted) => {\n"
     "            this.pendingBlobPopups.delete(guest); record(accepted);\n"
     "          });\n"
     "        } else adopt();\n"
     "        return guest;\n"
     "      },"),
])
