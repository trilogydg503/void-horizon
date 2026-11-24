"""BUG-139: navigator.serial.requestPort() always failed ("No port selected by the user").

Electron has no serial port chooser. Without a `select-serial-port` handler it cancels every request,
and the device permission handler (`() => false`) refused to let a page open a chosen port (probed on
Electron 45.4.1 with a CH340 cable: open() fails with NetworkError unless the handler admits the port).

This patch wires src/main/serial.ts (new file) into the permission controller and the window shell,
adds the chooser to the trusted UI, and registers `npm run test:serial`.

Run: python "tools\\patches\\BUG-139_web_serial_chooser.py"  (idempotent)
"""
from patchlib import apply

SHARED_PERMISSIONS = 'src/shared/permissions.ts'
SHARED_BROWSER = 'src/shared/browser.ts'
PERMISSIONS = 'src/main/permissions.ts'
SHELL = 'src/main/browser-shell.ts'
UI_PERMISSIONS = 'src/ui/permissions.ts'
UI_BROWSER = 'src/ui/browser.ts'
HTML = 'src/ui/index.html'
CSS = 'src/ui/permissions.css'
PACKAGE = 'package.json'

apply('BUG-139 Web Serial chooser', [
    # Shared state and IPC shapes.
    (SHARED_PERMISSIONS,
     "  top: string; origins: string[]; grants: PermissionGrant[]; saved: boolean; canAllow: boolean; notice: string;\n}",
     "  top: string; origins: string[]; grants: PermissionGrant[]; saved: boolean; canAllow: boolean; notice: string;\n"
     "  /** Serial ports chosen this run, all sites together; memory only, never saved. */\n"
     "  serialPorts: number;\n"
     "}\n"
     "/** BUG-139: Web Serial chooser for one pending navigator.serial.requestPort(). Names are device text. */\n"
     "export interface SerialPortChoice { id: string; name: string; detail: string }\n"
     "export interface SerialChooserState { request: number; origin: string; ports: SerialPortChoice[] }\n"
     "/** Electron port ids; the main process also checks the id against the pending request. */\n"
     "export const isSerialPortId = (value: unknown): value is string => typeof value === 'string' && /^[0-9A-Za-z_-]{1,128}$/.test(value);"),
    (SHARED_BROWSER,
     "import { isPermissionKind, isPermissionOrigin, type PermissionKind, type PermissionsState } from './permissions';",
     "import { isPermissionKind, isPermissionOrigin, isSerialPortId, type PermissionKind, type PermissionsState, type SerialChooserState } from './permissions';"),
    (SHARED_BROWSER,
     "  | { action: 'about-panel'; open: boolean }\n",
     "  | { action: 'about-panel'; open: boolean }\n"
     "  | { action: 'serial-choose'; request: number; port: string }\n"
     "  | { action: 'serial-cancel'; request: number }\n"),
    (SHARED_BROWSER,
     "export interface BrowserState {\n  permissions: PermissionsState;\n",
     "export interface BrowserState {\n  permissions: PermissionsState;\n"
     "  /** BUG-139: the Web Serial port chooser for the active tab; null when none is open. */\n"
     "  serialChooser: SerialChooserState | null;\n"),
    (SHARED_BROWSER,
     "    case 'about-panel':\n      if (keys === 'action,open'",
     "    case 'serial-choose':\n"
     "      if (keys === 'action,port,request' && Number.isSafeInteger(record['request']) && (record['request'] as number) > 0 && isSerialPortId(record['port']))\n"
     "        return { action: 'serial-choose', request: record['request'] as number, port: record['port'] };\n"
     "      break;\n"
     "    case 'serial-cancel':\n"
     "      if (keys === 'action,request' && Number.isSafeInteger(record['request']) && (record['request'] as number) > 0)\n"
     "        return { action: 'serial-cancel', request: record['request'] as number };\n"
     "      break;\n"
     "    case 'about-panel':\n      if (keys === 'action,open'"),

    # Permission controller: serial check, device handler, run-only grants.
    (PERMISSIONS,
     "import { PermissionStore } from './permission-store';\n",
     "import { PermissionStore } from './permission-store';\n"
     "import { SerialChooser } from './serial';\n"),
    (PERMISSIONS,
     "  private disposed = false;\n  constructor(",
     "  private disposed = false;\n"
     "  /** BUG-139: Web Serial chooser routing and this run's chosen ports. */\n"
     "  readonly serial: SerialChooser;\n"
     "  constructor("),
    (PERMISSIONS,
     "    session.setDevicePermissionHandler(() => false);\n",
     "    this.serial = new SerialChooser(session, (contents) => this.serialOrigin(contents));\n"
     "    // HID and USB stay blocked. Serial admits only a port the owner chose for this origin this run (BUG-139).\n"
     "    session.setDevicePermissionHandler((details) => !this.disposed && details.deviceType === 'serial' && this.serial.allows(details.origin, details.device));\n"),
    (PERMISSIONS,
     "      grants: this.store.entries, saved: this.store.persistent, canAllow: !this.disposed && this.store.canAllow, notice: this.store.notice };",
     "      grants: this.store.entries, saved: this.store.persistent, canAllow: !this.disposed && this.store.canAllow, notice: this.store.notice,\n"
     "      serialPorts: this.disposed ? 0 : this.serial.granted };"),
    (PERMISSIONS,
     "  clear(): void { this.store.clear(); this.changed(); }",
     "  clear(): void { this.store.clear(); this.serial.clear(); this.changed(); }"),
    (PERMISSIONS,
     "    this.disposed = true; this.store.clear(); this.observers.clear();\n",
     "    this.disposed = true; this.store.clear(); this.serial.dispose(); this.observers.clear();\n"),
    (PERMISSIONS,
     "  private changed(): void { for (const observer of this.observers) observer(); }\n",
     "  /** BUG-139: the tracked page's own origin when it may ask for a serial port. */\n"
     "  private serialOrigin(contents: WebContents): string | undefined {\n"
     "    if (this.disposed || contents.isDestroyed() || this.contents.get(contents.id) !== contents) return undefined;\n"
     "    return this.top(contents) || undefined;\n"
     "  }\n"
     "  private changed(): void { for (const observer of this.observers) observer(); }\n"),
    (PERMISSIONS,
     "    if (permission === 'clipboard-sanitized-write') return contents !== null && this.contents.get(contents.id) === contents;\n",
     "    if (permission === 'clipboard-sanitized-write') return contents !== null && this.contents.get(contents.id) === contents;\n"
     "    // BUG-139: Web Serial for top-level pages only. This lets the page ask; the chooser is the consent.\n"
     "    if (permission === 'serial') {\n"
     "      const origin = permissionOrigin(raw);\n"
     "      return !!origin && main && contents !== null && this.serialOrigin(contents) === origin\n"
     "        && (security === undefined || permissionOrigin(security) === origin) && (checkedOrigin === undefined || permissionOrigin(checkedOrigin) === origin);\n"
     "    }\n"),

    # Window shell: one chooser per window, shown as a trusted panel.
    (SHELL,
     "import { isOpenableLink } from './text-edit-policy';\n",
     "import { isOpenableLink } from './text-edit-policy';\n"
     "import type { SerialRequest } from './serial';\n"),
    (SHELL,
     "type PanelKind = 'shield' | 'downloads' | 'bookmarks' | 'history' | 'page-tools' | 'share' | 'about';",
     "type PanelKind = 'shield' | 'downloads' | 'bookmarks' | 'history' | 'page-tools' | 'share' | 'about' | 'serial';"),
    (SHELL,
     "  private shareQr: { url: string; qr: { size: number; path: string } | null } | undefined;\n",
     "  private shareQr: { url: string; qr: { size: number; path: string } | null } | undefined;\n"
     "  /** BUG-139: the Web Serial chooser shown in this window, if any. */\n"
     "  private serialRequest: SerialRequest | undefined;\n"
     "  private readonly unregisterSerial: () => void;\n"),
    (SHELL,
     "    this.stopPermissionObserving = profile.permissions.addObserver(() => this.schedulePublish());\n",
     "    this.stopPermissionObserving = profile.permissions.addObserver(() => this.schedulePublish());\n"
     "    this.unregisterSerial = profile.permissions.serial.register({\n"
     "      owns: (contents) => this.tabs.all.some((tab) => tab.contents === contents),\n"
     "      show: (request) => this.showSerial(request),\n"
     "      changed: (request) => { if (request === this.serialRequest) this.publish(); },\n"
     "      settled: (request) => this.serialSettled(request),\n"
     "    });\n"),
    (SHELL,
     "      this.unregister(); this.unregisterDownloads(); this.stopObserving();",
     "      this.cancelSerial(); this.unregister(); this.unregisterSerial(); this.unregisterDownloads(); this.stopObserving();"),
    (SHELL,
     "      inspector: this.inspector.state(), permissions: this.profile.permissions.state(this.tabs.active?.contents),\n",
     "      inspector: this.inspector.state(), permissions: this.profile.permissions.state(this.tabs.active?.contents),\n"
     "      serialChooser: panel === 'serial' && this.serialRequest?.open ? this.serialRequest.state() : null,\n"),
    (SHELL,
     "      case 'about-panel': this.setPanel(command.open, 'about'); break;\n",
     "      case 'about-panel': this.setPanel(command.open, 'about'); break;\n"
     "      case 'serial-choose': case 'serial-cancel': {\n"
     "        if (this.openPanel() !== 'serial' || !this.serialRequest || this.serialRequest.id !== command.request) throw new Error('Serial port chooser is closed');\n"
     "        const request = this.serialRequest;\n"
     "        // An unlisted port throws here and leaves the chooser open.\n"
     "        if (command.action === 'serial-choose') request.choose(command.port); else request.cancel();\n"
     "        if (!request.contents.isDestroyed() && request.contents === this.tabs.active?.contents) request.contents.focus();\n"
     "        break;\n"
     "      }\n"),
    (SHELL,
     "      if (this.panel === 'bookmarks') this.bookmarkImporter?.cancel(false);\n      this.inspector.close(); this.panel = undefined;\n",
     "      if (this.panel === 'bookmarks') this.bookmarkImporter?.cancel(false);\n"
     "      if (this.panel === 'serial') this.cancelSerial();\n"
     "      this.inspector.close(); this.panel = undefined;\n"),
    (SHELL,
     "    if (this.panel === 'page-tools') this.pageTools.cancel();\n",
     "    if (this.panel === 'page-tools') this.pageTools.cancel();\n"
     "    if (this.panel === 'serial' && next !== 'serial') this.cancelSerial();\n"),
    (SHELL,
     "  private openPanel(): PanelKind | undefined {\n",
     "  /** BUG-139: one chooser per window, and only for the active tab that asked. */\n"
     "  private showSerial(request: SerialRequest): boolean {\n"
     "    if (this.closing || this.window.isDestroyed() || this.serialRequest?.open || request.contents !== this.tabs.active?.contents) return false;\n"
     "    this.serialRequest = request;\n"
     "    this.setPanel(true, 'serial');\n"
     "    this.publish(); return true;\n"
     "  }\n"
     "  /** The request ended elsewhere (navigation, crash, closed tab): close its chooser. */\n"
     "  private serialSettled(request: SerialRequest): void {\n"
     "    if (request !== this.serialRequest) return;\n"
     "    this.serialRequest = undefined;\n"
     "    if (this.panel === 'serial') this.setPanel(false);\n"
     "    this.schedulePublish();\n"
     "  }\n"
     "  private cancelSerial(): void {\n"
     "    const request = this.serialRequest; this.serialRequest = undefined; request?.cancel();\n"
     "  }\n"
     "\n"
     "  private openPanel(): PanelKind | undefined {\n"),

    # Trusted UI.
    (UI_PERMISSIONS,
     "    `${p.grants.length} allowed choice(s) in this profile.`, p.notice].filter(Boolean).join(' ');",
     "    `${p.grants.length} allowed choice(s) in this profile.`,\n"
     "    p.serialPorts ? `${p.serialPorts} serial port choice(s) this run.` : '', p.notice].filter(Boolean).join(' ');"),
    (UI_PERMISSIONS,
     "  node<HTMLButtonElement>('permissions-clear').disabled = !p.grants.length;\n",
     "  node<HTMLButtonElement>('permissions-clear').disabled = !p.grants.length && !p.serialPorts;\n"),
    (UI_PERMISSIONS,
     "  node('permissions-clear').onclick = () => { void command({ action: 'permissions-clear' }); };\n}\n",
     "  node('permissions-clear').onclick = () => { void command({ action: 'permissions-clear' }); };\n}\n"
     "\n"
     "let serialShown = 0;\n"
     "/** BUG-139: Web Serial port chooser. Port names are device text: plain text only, never HTML. */\n"
     "export function renderSerialChooser(state: State, command: (value: Command) => Promise<void>): void {\n"
     "  const chooser = state.serialChooser;\n"
     "  node('serial-panel').hidden = !chooser;\n"
     "  if (!chooser) { serialShown = 0; return; }\n"
     "  const list = node<HTMLSelectElement>('serial-ports');\n"
     "  if (serialShown !== chooser.request) { serialShown = chooser.request; list.replaceChildren(); list.dataset['ports'] = ''; }\n"
     "  node('serial-origin').textContent = `${chooser.origin} wants to connect to a serial port.`;\n"
     "  const listed = JSON.stringify(chooser.ports);\n"
     "  if (list.dataset['ports'] !== listed) {\n"
     "    const previous = list.value;\n"
     "    list.dataset['ports'] = listed;\n"
     "    list.replaceChildren(...chooser.ports.map((port) => {\n"
     "      const option = document.createElement('option'); option.value = port.id;\n"
     "      option.textContent = port.detail ? `${port.name} · ${port.detail}` : port.name; return option;\n"
     "    }));\n"
     "    list.value = chooser.ports.some((port) => port.id === previous) ? previous : '';\n"
     "  }\n"
     "  list.disabled = !chooser.ports.length;\n"
     "  node('serial-empty').textContent = chooser.ports.length ? '' : 'No serial ports found. Plug in the cable or device; this list updates when Windows sees it.';\n"
     "  const connect = node<HTMLButtonElement>('serial-connect');\n"
     "  connect.disabled = !list.value;\n"
     "  const request = chooser.request;\n"
     "  const choose = (): void => { if (list.value) void command({ action: 'serial-choose', request, port: list.value }); };\n"
     "  list.onchange = () => { connect.disabled = !list.value; };\n"
     "  list.onkeydown = (event) => { if (event.key === 'Enter') { event.preventDefault(); choose(); } };\n"
     "  connect.onclick = choose;\n"
     "  for (const id of ['serial-cancel', 'serial-close']) node(id).onclick = () => { void command({ action: 'serial-cancel', request }); };\n"
     "}\n"),
    (UI_BROWSER,
     "import { renderPermissions } from './permissions.js';\n",
     "import { renderPermissions, renderSerialChooser } from './permissions.js';\n"),
    (UI_BROWSER,
     "  renderPermissions(state, command);\n",
     "  renderPermissions(state, command);\n"
     "  renderSerialChooser(state, command);\n"),
    (UI_BROWSER,
     "  const panel = state.panelOpen ? 'shield' :",
     "  const panel = state.serialChooser ? 'serial' : state.panelOpen ? 'shield' :"),
    (UI_BROWSER,
     "  const initial = panel === 'shield' ? 'shield-close' :",
     "  const initial = panel === 'serial' ? 'serial-ports' : panel === 'shield' ? 'shield-close' :"),
    (UI_BROWSER,
     "  const anyPanel = state.panelOpen || state.downloadsPanelOpen",
     "  const anyPanel = state.serialChooser !== null || state.panelOpen || state.downloadsPanelOpen"),
    (UI_BROWSER,
     "  addressCompletion.reset();\n  if (current?.pageToolsPanelOpen)",
     "  addressCompletion.reset();\n"
     "  if (current?.serialChooser) { event.preventDefault(); void command({ action: 'serial-cancel', request: current.serialChooser.request }); return; }\n"
     "  if (current?.pageToolsPanelOpen)"),
    (HTML,
     "      <p class=\"muted\">USB, HID, serial, Bluetooth, MIDI, embedded notifications and screen capture remain blocked.",
     "      <p class=\"muted\">Serial ports: a top-level HTTPS page asks, and you pick one port in VOID HORIZON's chooser each time. USB, HID, Bluetooth, MIDI, embedded notifications and screen capture remain blocked."),
    (HTML,
     "  <main><div class=\"welcome\">",
     "  <section id=\"serial-panel\" role=\"dialog\" aria-labelledby=\"serial-title\" aria-describedby=\"serial-origin\" tabindex=\"-1\" hidden>\n"
     "    <div class=\"panel-row\"><h2 id=\"serial-title\">Connect a serial port</h2><button id=\"serial-close\" type=\"button\" aria-label=\"Cancel serial port request\">×</button></div>\n"
     "    <p id=\"serial-origin\"></p>\n"
     "    <label for=\"serial-ports\">Ports on this computer</label>\n"
     "    <select id=\"serial-ports\" size=\"5\" aria-describedby=\"serial-empty\"></select>\n"
     "    <p id=\"serial-empty\" class=\"muted\" role=\"status\"></p>\n"
     "    <div class=\"panel-row\"><button id=\"serial-connect\" type=\"button\" disabled>Connect</button><button id=\"serial-cancel\" type=\"button\">Cancel</button></div>\n"
     "    <p class=\"muted\">The site can read from and write to the port you connect, for example to flash firmware. It can reopen that port until VOID HORIZON closes (in a private window, until the window closes). Nothing is saved. Block all permissions in Horizon Shield forgets chosen ports; a port already open stays open until the page closes it.</p>\n"
     "  </section>\n"
     "  <main><div class=\"welcome\">"),
    (CSS,
     "summary:focus-visible { outline: 2px solid #67e9d2; outline-offset: 2px; }\n",
     "summary:focus-visible { outline: 2px solid #67e9d2; outline-offset: 2px; }\n"
     "/* BUG-139: Web Serial chooser. */\n"
     "#serial-panel { position: fixed; top: 132px; left: 50%; transform: translateX(-50%); width: 440px; max-width: calc(100vw - 16px); max-height: calc(100vh - 140px); overflow: auto; overflow-wrap: anywhere; background: #0f1a21; color: #e8f2f3; border: 1px solid #2d4147; border-radius: 10px; padding: 14px 16px; box-shadow: 0 14px 40px rgba(0, 0, 0, .55); font-size: 13px; }\n"
     "#serial-panel h2 { margin: 0; flex: 1; align-self: center; color: #6fe3c8; font-size: 16px; }\n"
     "#serial-panel label { display: block; margin: 10px 0 5px; }\n"
     "#serial-origin { font-weight: 600; line-height: 1.45; }\n"
     "#serial-ports { display: block; width: 100%; max-width: none; min-height: 100px; }\n"
     "#serial-panel p { line-height: 1.45; }\n"
     "@media (prefers-color-scheme: light) and (forced-colors: none) {\n"
     "  #serial-panel { background: #ffffff; color: #10202a; border-color: #c3d2d6; box-shadow: 0 14px 40px rgba(16, 32, 42, .18); }\n"
     "  #serial-panel h2 { color: #0a7f6c; }\n"
     "}\n"),

    # Test script and gate.
    (PACKAGE,
     "    \"test:permissions\": \"electron out/test/permissions/run.js\",\n",
     "    \"test:permissions\": \"electron out/test/permissions/run.js\",\n"
     "    \"test:serial\": \"electron out/test/serial/run.js\",\n"),
    (PACKAGE,
     "npm run test:permissions && npm run test:cookies",
     "npm run test:permissions && npm run test:serial && npm run test:cookies"),
])
