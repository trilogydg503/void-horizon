"""BUG-008: build engine requests with a browser-derived source instead of the referrer.

shield.ts now constructs Ghostery's Request itself with requestSource() (new module
src/main/shield/source-context.ts). ghostery.ts stays the only engine import point and
exports Request instead of fromElectronDetails.
"""
from patchlib import apply

GHOSTERY = 'src/main/shield/ghostery.ts'
SHIELD = 'src/main/shield/shield.ts'

apply('BUG-008', [
    (GHOSTERY,
     "import { ElectronBlocker, fromElectronDetails } from '@ghostery/adblocker-electron';\n",
     "import { ElectronBlocker, Request } from '@ghostery/adblocker-electron';\n"),
    (GHOSTERY,
     "export { ElectronBlocker, fromElectronDetails };\n",
     "export { ElectronBlocker, Request };\n"),
    (SHIELD,
     "import { ElectronBlocker, fromElectronDetails } from './ghostery';\n",
     "import { ElectronBlocker, Request } from './ghostery';\n"
     "import { requestSource } from './source-context';\n"),
    (SHIELD,
     "    const request = fromElectronDetails(details);\n",
     "    // Source = requesting document, not the referrer (BUG-008; see source-context.ts).\n"
     "    const request = Request.fromRawDetails({\n"
     "      _originalRequestDetails: details,\n"
     "      requestId: `${details.id}`,\n"
     "      tabId: details.webContentsId ?? 0,\n"
     "      sourceUrl: requestSource(details),\n"
     "      type: details.resourceType || 'other',\n"
     "      url: details.url,\n"
     "    });\n"),
])
