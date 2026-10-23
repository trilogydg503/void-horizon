"""U3 (docs/UPDATES.md): About VOID HORIZON panel with app updates, opened from the brand label."""
from patchlib import apply

HTML = 'src/ui/index.html'
CSS = 'src/ui/browser.css'
TS = 'src/ui/browser.ts'

ABOUT_PANEL = (
    '  <section id="about-panel" role="dialog" aria-labelledby="about-title" tabindex="-1" hidden>\n'
    '    <div class="panel-row"><h2 id="about-title">About VOID HORIZON</h2><button id="about-close" type="button" aria-label="Close About VOID HORIZON">×</button></div>\n'
    '    <p id="about-version"></p>\n'
    '    <h3 id="about-updates-title">App updates</h3>\n'
    '    <p id="about-share" class="muted"></p>\n'
    '    <label id="about-checks-row" class="case-option"><input id="about-checks" type="checkbox" aria-describedby="about-status"> Check my update share automatically (every 6 hours)</label>\n'
    '    <progress id="about-progress" max="1" value="0" aria-label="Update download progress" hidden></progress>\n'
    '    <p id="about-status" role="status" aria-live="polite"></p>\n'
    '    <div class="panel-row"><button id="about-check" type="button">Check now</button><button id="about-restart" type="button" hidden>Restart to update</button><button id="about-rollback" type="button" hidden>Use previous version</button></div>\n'
    '    <p id="about-result" class="muted" role="status"></p>\n'
    '    <p class="muted">Updates come only from the share this copy was installed from. Each one is checked against your release key before it is used, and it is applied only when you choose Restart. Your profile stays on this device; nothing is synced.</p>\n'
    '  </section>\n'
)

RENDER_ABOUT = (
    "\n"
    "/** App updates: the main process decides and words every state; this shows it and offers its actions. */\n"
    "function renderAbout(state: BrowserState): void {\n"
    "  const update = state.appUpdate;\n"
    "  const ready = update?.status === 'ready';\n"
    "  const brand = element('about');\n"
    "  const label = ready ? 'VOID HORIZON · Update ready' : 'VOID HORIZON';\n"
    "  if (brand.textContent !== label) brand.textContent = label;\n"
    "  brand.setAttribute('aria-expanded', String(state.aboutPanelOpen));\n"
    "  element('about-panel').hidden = !state.aboutPanelOpen;\n"
    "  if (!state.aboutPanelOpen) return;\n"
    "  element('about-version').textContent = update ? `Version ${update.version} · Electron ${update.electron}`\n"
    "    : state.profile === 'private' ? 'Own your horizon. App updates are managed in the normal window.' : 'Own your horizon. App updates are not available in this window.';\n"
    "  element('about-share').textContent = update?.installed ? `Update share: ${update.share}` : '';\n"
    "  element('about-checks-row').hidden = !update?.installed;\n"
    "  const busy = update?.status === 'checking' || update?.status === 'downloading' || update?.status === 'restarting';\n"
    "  const checks = element<HTMLInputElement>('about-checks');\n"
    "  checks.checked = update?.checks ?? false;\n"
    "  checks.disabled = !update || update.status === 'unavailable' || update.status === 'restarting';\n"
    "  const check = element<HTMLButtonElement>('about-check');\n"
    "  check.hidden = !update || update.status === 'unavailable';\n"
    "  check.disabled = busy || ready;\n"
    "  check.textContent = update?.status === 'checking' ? 'Checking…' : update?.status === 'downloading' ? 'Downloading…' : 'Check now';\n"
    "  const restart = element<HTMLButtonElement>('about-restart');\n"
    "  restart.hidden = !ready && update?.status !== 'restarting';\n"
    "  restart.disabled = !ready;\n"
    "  restart.textContent = update?.pending ? `Restart to update to ${update.pending}` : 'Restart to update';\n"
    "  const rollback = element<HTMLButtonElement>('about-rollback');\n"
    "  rollback.hidden = !update?.previous;\n"
    "  rollback.disabled = busy;\n"
    "  rollback.textContent = `Use previous version (${update?.previous ?? ''})`;\n"
    "  const progress = element<HTMLProgressElement>('about-progress');\n"
    "  progress.hidden = update?.status !== 'downloading';\n"
    "  progress.value = update?.progress ?? 0;\n"
    "  element('about-status').textContent = !update ? '' : [update.detail,\n"
    "    update.checkedAt ? `Last checked ${new Date(update.checkedAt).toLocaleString()}.` : '',\n"
    "    update.checks && update.nextCheckAt ? `Next check ${new Date(update.nextCheckAt).toLocaleString()}.` : '',\n"
    "  ].filter(Boolean).join(' ');\n"
    "  element('about-result').textContent = update?.lastResult ?? '';\n"
    "}\n"
    "element('about').addEventListener('click', () => { void command({ action: 'about-panel', open: !current?.aboutPanelOpen }); });\n"
    "element('about-close').addEventListener('click', () => { void command({ action: 'about-panel', open: false }); });\n"
    "element('about-check').addEventListener('click', () => { void command({ action: 'app-update-check' }); });\n"
    "element('about-restart').addEventListener('click', () => { void command({ action: 'app-update-restart' }); });\n"
    "element('about-rollback').addEventListener('click', () => { void command({ action: 'app-update-rollback' }); });\n"
    "element('about-checks').addEventListener('change', (event) => {\n"
    "  void command({ action: 'app-update-checks', enabled: (event.target as HTMLInputElement).checked });\n"
    "});\n"
)

SHARE_LOOP = (
    "  element(button).addEventListener('click', () => { const id = current?.activeId; if (typeof id === 'number') void command({ action: 'share-copy', id, variant }); });\n"
)

apply('Updates U3 About panel', [
    (HTML,
     '<span class="brand">VOID HORIZON</span>',
     '<button id="about" class="brand" type="button" aria-haspopup="dialog" aria-expanded="false" aria-controls="about-panel" title="About VOID HORIZON and app updates">VOID HORIZON</button>'),
    (HTML, '  <section id="page-tools-panel"', ABOUT_PANEL + '  <section id="page-tools-panel"'),
    (CSS,
     '@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}',
     'button.brand{border:none;background:none;padding:2px 4px}button.brand:hover{background:#152229}'
     '#about-panel{position:fixed;top:132px;left:8px;width:400px;max-width:calc(100vw - 16px);max-height:calc(100vh - 140px);overflow:auto;background:#0f1a21;border:1px solid #2d4147;border-radius:10px;padding:14px 16px;box-shadow:0 14px 40px rgba(0,0,0,.55);font-size:13px}'
     '#about-panel h2{margin:0;flex:1;color:#6fe3c8;font-size:16px}#about-panel h3{font-size:13px;margin:14px 0 4px}#about-panel p{line-height:1.45;overflow-wrap:anywhere}#about-progress{width:100%;accent-color:#65e5c6}'
     '@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}'),
    (TS,
     "state.pageToolsPanelOpen ? 'page-tools' : state.share.open ? 'share' : undefined;\n",
     "state.pageToolsPanelOpen ? 'page-tools' : state.share.open ? 'share' : state.aboutPanelOpen ? 'about' : undefined;\n"),
    (TS, "  renderShare(state);\n", "  renderShare(state);\n  renderAbout(state);\n"),
    (TS,
     "  const anyPanel = state.panelOpen || state.downloadsPanelOpen || state.bookmarksPanelOpen || state.historyPanelOpen || state.pageToolsPanelOpen;\n",
     "  const anyPanel = state.panelOpen || state.downloadsPanelOpen || state.bookmarksPanelOpen || state.historyPanelOpen || state.pageToolsPanelOpen || state.aboutPanelOpen;\n"),
    (TS,
     "current?.historyPanelOpen || current?.share.open) { void command({ action: 'shield-panel', open: false }); return; }\n",
     "current?.historyPanelOpen || current?.share.open || current?.aboutPanelOpen) { void command({ action: 'shield-panel', open: false }); return; }\n"),
    (TS, SHARE_LOOP, SHARE_LOOP + RENDER_ABOUT),
])
