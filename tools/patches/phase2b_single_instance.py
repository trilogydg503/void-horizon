"""Phase 2b part 1: one VOID HORIZON process per profile.

A second launch forwards its address through Electron's additionalData and quits
before hardening, Shield, preferences or any session run. The primary process
brings its window forward and opens the address through the validated
address-bar path. New file: src/main/launch.ts. Base: 54e1e11.
"""
from patchlib import apply

apply('phase2b_single_instance', [
    ('src/main/main.ts', "import { isWebsiteTab } from './tabs';\nimport { registerUiScheme } from './ui-protocol';\n\napplyAppHardening();\nregisterUiScheme();\n",
     "import { forwardedLaunch, launchTarget, parseForwardedLaunch } from './launch';\n"
     "import { isWebsiteTab } from './tabs';\nimport { registerUiScheme } from './ui-protocol';\n\n"
     "// One process per profile. A second launch only forwards its address and exits here,\n"
     "// before it loads filter lists or preferences or opens any session.\n"
     "const target = launchTarget(process.argv, app.isPackaged);\n"
     "const primary = app.requestSingleInstanceLock(forwardedLaunch(target));\n"
     "let shell: BrowserShell | undefined;\n"
     "const pending: (string | undefined)[] = [];\n\n"
     "if (primary) {\n"
     "  applyAppHardening();\n"
     "  registerUiScheme();\n"
     "  app.on('second-instance', (_event, _argv, _directory, data) => {\n"
     "    // Untrusted: an exact shape and the address bar's own parsing (launch.ts).\n"
     "    const forwarded = parseForwardedLaunch(data).target;\n"
     "    if (shell) void shell.reveal(forwarded).catch(() => undefined);\n"
     "    else if (pending.length < 8) pending.push(forwarded);\n"
     "  });\n"
     "}\n"),
    ('src/main/main.ts',
     "  const shell = new BrowserShell(root, profile, startup.status, preferences);\n"
     "  const args = process.argv.slice(app.isPackaged ? 1 : 2);\n"
     "  await shell.open(args.find((arg) => !arg.startsWith('--')) ?? 'about:blank');\n}\n\n"
     "app.on('window-all-closed', () => app.quit());\n"
     "void main().catch((error: unknown) => {\n"
     "  console.error('[VOID HORIZON] startup failed', error);\n"
     "  app.exit(1);\n"
     "});\n",
     "  const opened = new BrowserShell(root, profile, startup.status, preferences);\n"
     "  await opened.open(target ?? 'about:blank');\n"
     "  shell = opened;\n"
     "  // Launches that arrived during startup are handled once the window exists.\n"
     "  for (const forwarded of pending.splice(0)) await opened.reveal(forwarded);\n}\n\n"
     "if (!primary) app.quit();\n"
     "else {\n"
     "  app.on('window-all-closed', () => app.quit());\n"
     "  void main().catch((error: unknown) => {\n"
     "    console.error('[VOID HORIZON] startup failed', error);\n"
     "    app.exit(1);\n"
     "  });\n"
     "}\n"),
    ('src/main/browser-shell.ts', "import { TabManager, WEBSITE_WEB_PREFERENCES } from './tabs';\n",
     "import { isFreshTab, TabManager, WEBSITE_WEB_PREFERENCES } from './tabs';\n"),
    ('src/main/browser-shell.ts',
     "  async open(input = 'about:blank'): Promise<void> {\n"
     "    await this.ui.webContents.loadURL(UI_URL);\n"
     "    await this.command({ action: 'navigate', input });\n  }\n",
     "  async open(input = 'about:blank'): Promise<void> {\n"
     "    await this.ui.webContents.loadURL(UI_URL);\n"
     "    await this.command({ action: 'navigate', input });\n  }\n\n"
     "  /** Another launch: bring this window forward; open its address like the address bar would. */\n"
     "  async reveal(target?: string): Promise<void> {\n"
     "    if (this.window.isDestroyed() || this.closing) return;\n"
     "    if (this.window.isMinimized()) this.window.restore();\n"
     "    this.window.show(); this.window.focus();\n"
     "    if (target === undefined) return;\n"
     "    // Reuse an untouched new tab; never replace a page the user has open.\n"
     "    const active = this.tabs.active;\n"
     "    if (!active || !isFreshTab(active)) await this.command({ action: 'new-tab' });\n"
     "    await this.command({ action: 'navigate', input: target });\n  }\n"),
    ('package.json', '    "test:preferences": "electron out/test/preferences/run.js",\n',
     '    "test:preferences": "electron out/test/preferences/run.js",\n    "test:instance": "node out/test/instance/run.js",\n'),
    ('package.json', '&& npm run test:preferences",', '&& npm run test:preferences && npm run test:instance",'),
])
