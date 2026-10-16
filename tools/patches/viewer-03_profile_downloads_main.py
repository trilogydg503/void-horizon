"""Document viewer slice 1: attach a viewer to every protected profile and route downloads.

- Each protected profile gets one DocumentViewer (its own cache folder and `horizon-viewer:`
  handler in that session). Private disposal deletes its files.
- DownloadManager offers validated web/page downloads to the owner's viewer before the
  normal download path; a declined claim continues exactly as before.
- Startup removes a previous run's cache; exit removes this run's.
"""
import sys
from patchlib import ROOT, apply

downloads = (ROOT / 'src/main/downloads.ts').read_text(encoding='utf-8')
if 'handlers.viewer(item, contents)) return;' in downloads and 'viewerSave?: (item: DownloadItem' in downloads \
        and 'profile.viewer.dispose();' in (ROOT / 'src/main/profiles.ts').read_text(encoding='utf-8') \
        and 'clearViewerCache();' in (ROOT / 'src/main/main.ts').read_text(encoding='utf-8'):
    print('viewer profile, download routing and cache lifetime: 0 changes, present and extended by viewer-08_pdf.py')
    sys.exit(0)

apply('viewer profile, download routing and cache lifetime', [
    ('src/main/profiles.ts',
     "import { DownloadManager } from './downloads';\n",
     "import { DownloadManager } from './downloads';\n"
     "import { DocumentViewer } from './document-viewer';\n"),
    ('src/main/profiles.ts',
     "  readonly downloads: DownloadManager;\n  readonly permissions: PermissionController;\n}\n",
     "  readonly downloads: DownloadManager;\n"
     "  readonly permissions: PermissionController;\n"
     "  /** Fetch-once document views; cache files are removed with their tab, profile or at exit. */\n"
     "  readonly viewer: DocumentViewer;\n"
     "}\n"),
    ('src/main/profiles.ts',
     "  profile.permissions.dispose();\n  profile.downloads.dispose();\n",
     "  profile.permissions.dispose();\n"
     "  profile.viewer.dispose();\n"
     "  profile.downloads.dispose();\n"),
    ('src/main/profiles.ts',
     "  const profile: BrowsingProfile = { kind, partition, session, pipeline, permissions, downloads: DownloadManager.install(session, kind) };\n",
     "  const viewer = DocumentViewer.install(session, partition.toLowerCase().replace(/[^a-z0-9-]/g, '-'));\n"
     "  const profile: BrowsingProfile = { kind, partition, session, pipeline, permissions, downloads: DownloadManager.install(session, kind), viewer };\n"),
    ('src/main/downloads.ts',
     "interface Owner { owns: (id: number) => boolean; changed: () => void; window: BaseWindow }\n",
     "interface Owner {\n"
     "  owns: (id: number) => boolean; changed: () => void; window: BaseWindow;\n"
     "  /** Claims a validated viewable document (fetch once, shown in a tab) before the download path. */\n"
     "  viewer?: (item: DownloadItem, contents: WebContents) => boolean;\n"
     "}\n"),
    ('src/main/downloads.ts',
     "      const kind = downloadKind(url);\n      const entry: Entry = {",
     "      const kind = downloadKind(url);\n"
     "      // Viewable documents open in the owner's viewer: the bytes land in its cache, never here.\n"
     "      if (handlers.viewer && kind !== undefined && !(kind === 'web' && (url.length > 8192 || item.getURLChain().some((target) => !isWebUrl(target))))\n"
     "        && handlers.viewer(item, contents)) return;\n"
     "      const entry: Entry = {"),
    ('src/main/main.ts',
     "import { createNormalProfile } from './profiles';\n",
     "import { createNormalProfile } from './profiles';\n"
     "import { clearViewerCache } from './document-viewer';\n"),
    ('src/main/main.ts',
     "  app.on('before-quit', () => { library.history.flush(); savedSession.flush(); });\n",
     "  app.on('before-quit', () => { library.history.flush(); savedSession.flush(); });\n"
     "  // Viewer copies never outlive a run: remove a crashed run's leftovers now and this run's at exit.\n"
     "  const clearViewer = (): void => { try { clearViewerCache(); } catch { /* Retried at next start. */ } };\n"
     "  clearViewer();\n"
     "  app.once('will-quit', clearViewer);\n"),
])
