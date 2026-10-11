"""Phase 3f: bounded local Shield inspector via existing observer ownership."""
from patchlib import apply

apply('phase3f_inspector', [
    ('src/shared/browser.ts', "export const UI_URL", "import type { InspectorState } from './inspector';\n\nexport const UI_URL"),
    ('src/shared/browser.ts', "  | { action: 'activate' | 'close'; id: number }", "  | { action: 'inspector-open'; open: boolean }\n  | { action: 'inspector-pause'; paused: boolean }\n  | { action: 'inspector-clear' }\n  | { action: 'activate' | 'close'; id: number }"),
    ('src/shared/browser.ts', '  revision: number;\n  fullscreen:', '  revision: number;\n  inspector: InspectorState;\n  fullscreen:'),
    ('src/shared/browser.ts', "    case 'bookmark-import-confirm':", "    case 'inspector-clear':\n      if (keys === 'action') return { action: 'inspector-clear' };\n      break;\n    case 'inspector-open':\n      if (keys === 'action,open' && typeof record['open'] === 'boolean') return { action: 'inspector-open', open: record['open'] };\n      break;\n    case 'inspector-pause':\n      if (keys === 'action,paused' && typeof record['paused'] === 'boolean') return { action: 'inspector-pause', paused: record['paused'] };\n      break;\n    case 'bookmark-import-confirm':"),
    ('src/main/browser-shell.ts', "import { siteOf }", "import { RequestInspector } from './shield/inspector';\nimport { siteOf }"),
    ('src/main/browser-shell.ts', '  private readonly blocked =', '  private readonly inspector: RequestInspector;\n  private readonly blocked ='),
    ('src/main/browser-shell.ts', "    this.provider = preferences?.values.searchProvider", "    this.inspector = new RequestInspector(profile.kind === 'private');\n    this.provider = preferences?.values.searchProvider"),
    ('src/main/browser-shell.ts', '      this.bookmarkImporter?.dispose();', '      this.bookmarkImporter?.dispose(); this.inspector.dispose();'),
    ('src/main/browser-shell.ts', '    const panel = this.openPanel();\n    return {', '    const panel = this.openPanel();\n    this.inspector.retain(new Set(this.tabs.all.map((tab) => tab.id)));\n    return {'),
    ('src/main/browser-shell.ts', '      revision: ++this.stateRevision,', '      revision: ++this.stateRevision,\n      inspector: this.inspector.state(),'),
    ('src/main/browser-shell.ts', "      case 'shield-panel': this.setPanel(command.open); break;", "      case 'inspector-open':\n        if (command.open && this.openPanel() !== 'shield') throw new Error('Open Horizon Shield first');\n        if (command.open) this.inspector.open(); else this.inspector.close();\n        break;\n      case 'inspector-pause':\n        if (!this.inspector.state().open) throw new Error('Request inspector is closed');\n        this.inspector.pause(command.paused); break;\n      case 'inspector-clear':\n        if (!this.inspector.state().open) throw new Error('Request inspector is closed');\n        this.inspector.clear(); break;\n      case 'shield-panel': this.setPanel(command.open); break;"),
    ('src/main/browser-shell.ts', "    if (event.resourceType === 'mainFrame') {", "    if (this.openPanel() === 'shield' && this.inspector.observe(event, id)) this.schedulePublish();\n    if (event.resourceType === 'mainFrame') {"),
    ('src/main/browser-shell.ts', 'if (this.window.isDestroyed()) { this.panel = undefined; return undefined; }', 'if (this.window.isDestroyed()) { this.panel = undefined; this.inspector.close(); return undefined; }'),
    ('src/main/browser-shell.ts', "      if (this.panel === 'bookmarks') this.bookmarkImporter?.cancel(false);\n      this.panel = undefined;", "      if (this.panel === 'bookmarks') this.bookmarkImporter?.cancel(false);\n      this.inspector.close(); this.panel = undefined;"),
    ('src/main/browser-shell.ts', "    if (this.panel === 'page-tools') this.pageTools.cancel();\n    this.panel = next;", "    if (this.panel === 'page-tools') this.pageTools.cancel();\n    if (next !== 'shield') this.inspector.close();\n    this.panel = next;"),
    ('src/ui/browser.ts', "import { PanelFocus", "import { renderInspector } from './inspector.js';\nimport { PanelFocus"),
    ('src/ui/browser.ts', '  renderShield(state, active);', '  renderShield(state, active);\n  renderInspector(state.inspector);'),
    ('src/ui/browser.ts', "element('shield-close').addEventListener", "element('inspector-toggle').addEventListener('click', () => { void command({ action: 'inspector-open', open: !current?.inspector.open }); });\nelement('inspector-pause').addEventListener('click', () => { void command({ action: 'inspector-pause', paused: !current?.inspector.paused }); });\nelement('inspector-clear').addEventListener('click', () => { void command({ action: 'inspector-clear' }); });\nelement('shield-close').addEventListener"),
    ('src/ui/index.html', '<link rel="stylesheet" href="accessibility.css">', '<link rel="stylesheet" href="accessibility.css"><link rel="stylesheet" href="inspector.css">'),
    ('src/ui/index.html', '    <p id="prefs-note" class="muted" role="status"></p>', '''    <p id="prefs-note" class="muted" role="status"></p>
    <button id="inspector-toggle" type="button" aria-expanded="false" aria-controls="inspector-content">Open request inspector</button>
    <section id="inspector-content" aria-labelledby="inspector-title" hidden>
      <h3 id="inspector-title">Request inspector</h3>
      <div class="panel-row"><button id="inspector-pause" type="button" aria-pressed="false">Pause capture</button><button id="inspector-clear" type="button">Clear captured requests</button></div>
      <p id="inspector-status" class="muted" role="status"></p>
      <p class="muted">New decisions in this window only, newest first. Allowed means permitted by Shield, not proof of delivery. Cosmetic hiding and requests without an owned tab are absent. Capture never reloads the page.</p>
      <p class="muted">Targets show only scheme and registrable site. Credentials, subdomains, ports, paths, queries and fragments are omitted. Engine rules may be optimized; only short hostname rules are shown. Matching list: unavailable from the engine. Nothing is saved or exported.</p>
      <ol id="inspector-entries" aria-label="Captured network decisions"></ol>
    </section>'''),
    ('src/main/ui-protocol.ts', "  '/accessibility.js': ['out/ui/src/ui/accessibility.js', 'text/javascript'],", "  '/accessibility.js': ['out/ui/src/ui/accessibility.js', 'text/javascript'],\n  '/inspector.js': ['out/ui/src/ui/inspector.js', 'text/javascript'],\n  '/inspector.css': ['src/ui/inspector.css', 'text/css'],"),
    ('package.json', '    "test:accessibility": "node scripts/test-accessibility.mjs",', '    "test:accessibility": "node scripts/test-accessibility.mjs",\n    "test:inspector": "electron out/test/inspector/run.js",'),
    ('package.json', '&& npm run test:accessibility && npm run test:instance', '&& npm run test:accessibility && npm run test:inspector && npm run test:instance'),
])
