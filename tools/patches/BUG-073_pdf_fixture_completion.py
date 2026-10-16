"""Complete native PDF popup controls: immediate blob popup, native save identity and provenance."""
from patchlib import apply

apply('PDF popup fixture completion', [
    ('src/main/tabs.ts',
     '          || isPdfStreamNavigation(event.url, event.frame?.parent?.url)\n',
     '          || isPdfStreamNavigation(event.url, event.frame?.parent?.url)\n          || isPdfStreamNavigation(event.url, event.initiator?.url)\n'),
    ('test/pdf-popups/run.ts',
     "document.getElementById('open').onclick = async () => {\n  const mode = new URL(location.href).searchParams.get('mode');\n  const popup = window.open('about:blank');",
     """const mode = new URL(location.href).searchParams.get('mode');
const immediateBlob = mode === 'blob-open' ? fetch('/blob-open.pdf').then(r => r.blob()).then(b => URL.createObjectURL(b)) : null;
document.getElementById('open').onclick = async () => {
  if (immediateBlob) { window.open(await immediateBlob); return; }
  const popup = window.open('about:blank');"""),
    ('test/pdf-popups/run.ts',
     "    for (const mode of ['http', 'blob-top', 'blob-frame']) {",
     "    for (const mode of ['http', 'blob-top', 'blob-frame', 'blob-open']) {"),
    ('test/pdf-popups/run.ts',
     "      const before = profile.downloads.list(browser.window.id).filter((row) => row.status === 'completed').length;",
     "      const beforeIds = new Set(profile.downloads.list(browser.window.id).map((row) => row.id));"),
    ('test/pdf-popups/run.ts',
     "        await wait(() => profile.downloads.list(browser.window.id).filter((row) => row.status === 'completed').length > before);\n        const saved = profile.downloads.list(browser.window.id).find((row) => row.status === 'completed')!;",
     "        await wait(() => profile.downloads.list(browser.window.id).some((row) => !beforeIds.has(row.id) && row.status === 'completed'));\n        const saved = profile.downloads.list(browser.window.id).find((row) => !beforeIds.has(row.id) && row.status === 'completed')!;"),
    ('src/main/document-viewer.ts',
     "document.status = state === 'completed' && !oversized() && this.documents.get(token) === document ? 'ready' : 'failed';",
     "document.status = state === 'completed' && !document.failure && !oversized() && this.documents.get(token) === document ? 'ready' : 'failed';"),
])
