"""Right-click a website link: Open link in new tab, plus a "More link options" submenu with
Open link in private window and Copy link address (owner request 2026-11-14, Brave-style).

- New tab opens in the BACKGROUND (owner choice); the current page stays in front. The tab is
  created in the same profile, so Shield attaches before its first request, and it holds
  audible autoplay until the user acts in it, like a restored tab (Audio is King).
- Only http(s) links without embedded credentials or .onion/.i2p hosts open; any link up to
  Chromium's URL limit can be copied. The address never becomes a menu label.
- Private windows get no "Open link in private window"; their new-tab entry stays private.
- Copy link address is the only link action that touches the clipboard (backend seam).

Run: python "tools\\patches\\link_context_menu.py"  (idempotent)
"""
from patchlib import apply

# --- src/main/text-edit-policy.ts -------------------------------------------------------------
POLICY_OLD = (
    "    { action: 'copyImage', label: 'Copy image', enabled: params.hasImageContents },\n"
    "  ];\n"
    "}\n"
)
POLICY_NEW = POLICY_OLD + (
    "\n"
    "export type LinkAction = 'openLinkTab' | 'openLinkPrivate' | 'copyLink';\n"
    "/** `more` entries sit in the \"More link options\" submenu (owner request 2026-11-14, as in Brave). */\n"
    "export interface LinkItem { action: LinkAction; label: string; enabled: boolean; more?: true }\n"
    "/** Chromium's URL length limit: longer link addresses are neither opened nor copied. */\n"
    "export const LINK_URL_LIMIT = 2 * 1024 * 1024;\n"
    "\n"
    "/** A link the address bar would also open: http(s), no .onion/.i2p host, no embedded credentials. */\n"
    "export function isOpenableLink(raw: string): boolean {\n"
    "  if (raw.length > LINK_URL_LIMIT || !isWebUrl(raw)) return false;\n"
    "  try { const url = new URL(raw); return !url.username && !url.password; } catch { return false; }\n"
    "}\n"
    "\n"
    "/**\n"
    " * Link entries for a link on a website page. The address never becomes a label; trusted UI and\n"
    " * viewer pages get none. A private window opens links only in its own private tabs.\n"
    " */\n"
    "export function linkItems(params: Pick<ContextMenuParams, 'linkURL'>, page: string,\n"
    "  options: { privateWindow: boolean; privateAvailable: boolean }): LinkItem[] {\n"
    "  const link = params.linkURL;\n"
    "  if (!link || !isWebUrl(page)) return [];\n"
    "  const open = isOpenableLink(link);\n"
    "  const items: LinkItem[] = [{ action: 'openLinkTab', label: 'Open link in new tab', enabled: open }];\n"
    "  if (!options.privateWindow && options.privateAvailable)\n"
    "    items.push({ action: 'openLinkPrivate', label: 'Open link in private window', enabled: open, more: true });\n"
    "  items.push({ action: 'copyLink', label: 'Copy link address', enabled: link.length <= LINK_URL_LIMIT, more: true });\n"
    "  return items;\n"
    "}\n"
)

# --- src/main/text-editing.ts -----------------------------------------------------------------
EDIT_IMPORT_OLD = (
    "import { Menu, type BaseWindow, type ContextMenuParams, type MenuItemConstructorOptions, type PopupOptions, type WebContents, type WebFrameMain } from 'electron';\n"
    "import { editItems, imageItems, type EditAction } from './text-edit-policy';\n"
)
EDIT_IMPORT_NEW = (
    "import { clipboard, Menu, type BaseWindow, type ContextMenuParams, type MenuItemConstructorOptions, type PopupOptions, type WebContents, type WebFrameMain } from 'electron';\n"
    "import { editItems, imageItems, linkItems, type EditAction, type LinkItem } from './text-edit-policy';\n"
)
EDIT_BACKEND_OLD = (
    "  copyImage(contents: WebContents, x: number, y: number): void;\n"
    "  present(items: MenuItemConstructorOptions[], options: PopupOptions): () => void;\n"
    "}\n"
    "const nativeBackend: TextEditingBackend = {\n"
    "  execute: (contents, action) => { contents[action](); },\n"
    "  copyImage: (contents, x, y) => { contents.copyImageAt(x, y); },\n"
)
EDIT_BACKEND_NEW = (
    "  copyImage(contents: WebContents, x: number, y: number): void;\n"
    "  /** Writes a link address as plain text: the only link action that touches the clipboard. */\n"
    "  copyText(text: string): void;\n"
    "  present(items: MenuItemConstructorOptions[], options: PopupOptions): () => void;\n"
    "}\n"
    "/** Where page-menu links open. Supplied by the window that owns the menu; pages never reach it. */\n"
    "export interface LinkOpener {\n"
    "  openTab(url: string): void;\n"
    "  /** Undefined in private windows and where private windows cannot open. */\n"
    "  openPrivate?: ((url: string) => void) | undefined;\n"
    "}\n"
    "export const nativeTextEditingBackend: TextEditingBackend = {\n"
    "  execute: (contents, action) => { contents[action](); },\n"
    "  copyImage: (contents, x, y) => { contents.copyImageAt(x, y); },\n"
    "  // Electron 44+: clipboard writes are asynchronous; a failed write changes nothing else.\n"
    "  copyText: (text) => { void clipboard.writeText(text).catch(() => undefined); },\n"
)
EDIT_CTOR_OLD = "    private readonly privateWindow: boolean, private readonly backend: TextEditingBackend = nativeBackend) {\n"
EDIT_CTOR_NEW = (
    "    private readonly privateWindow: boolean, private readonly backend: TextEditingBackend = nativeTextEditingBackend,\n"
    "    private readonly links?: LinkOpener) {\n"
)
EDIT_MENU_OLD = "    const images = imageItems(params, ticket.top.url);\n"
EDIT_MENU_NEW = (
    "    // Owner request 2026-11-14: Brave-style link entries; the extras sit in a submenu.\n"
    "    const links = this.links ? linkItems(params, ticket.top.url,\n"
    "      { privateWindow: this.privateWindow, privateAvailable: this.links.openPrivate !== undefined }) : [];\n"
    "    const linkEntry = (item: LinkItem): MenuItemConstructorOptions => ({ label: item.label, enabled: item.enabled, click: () => {\n"
    "      if (this.current !== ticket || !item.enabled || !this.valid(ticket)) return;\n"
    "      if (item.action === 'copyLink') this.backend.copyText(params.linkURL);\n"
    "      else if (item.action === 'openLinkTab') this.links?.openTab(params.linkURL);\n"
    "      else this.links?.openPrivate?.(params.linkURL);\n"
    "    } });\n"
    "    for (const item of links) if (!item.more) items.push(linkEntry(item));\n"
    "    const more = links.filter((item) => item.more);\n"
    "    if (more.length) items.push({ label: 'More link options', submenu: more.map(linkEntry) });\n"
    "    if (links.length) items.push({ type: 'separator' });\n"
    + EDIT_MENU_OLD
)

# --- src/main/tabs.ts -------------------------------------------------------------------------
TABS_SIG_OLD = (
    "  /** Create an empty tab in a protected profile. Navigate it with `navigate`. */\n"
    "  createTab(profile: BrowsingProfile, { activate = true, restore }: { activate?: boolean; restore?: SavedTab } = {}): Tab {\n"
)
TABS_SIG_NEW = (
    "  /**\n"
    "   * Create an empty tab in a protected profile. Navigate it with `navigate`. A `quiet` tab (a link opened\n"
    "   * in the background) holds audible autoplay until the user acts in it, like a restored tab (Audio is King).\n"
    "   */\n"
    "  createTab(profile: BrowsingProfile, { activate = true, restore, quiet = false }: { activate?: boolean; restore?: SavedTab; quiet?: boolean } = {}): Tab {\n"
)
TABS_POLICY_OLD = "        ...(restore ? { autoplayPolicy: 'document-user-activation-required' as const } : {}),\n"
TABS_POLICY_NEW = "        ...(restore || quiet ? { autoplayPolicy: 'document-user-activation-required' as const } : {}),\n"

# --- src/main/browser-shell.ts ----------------------------------------------------------------
SHELL_IMPORT_OLD = "import { TextEditing, type TextEditingBackend } from './text-editing';\n"
SHELL_IMPORT_NEW = SHELL_IMPORT_OLD + "import { isOpenableLink } from './text-edit-policy';\n"
SHELL_WINDOWS_OLD = "private readonly windows: { openPrivate?: () => Promise<void>; schedule?: FilterSchedule;"
SHELL_WINDOWS_NEW = "private readonly windows: { openPrivate?: (input?: string) => Promise<void>; schedule?: FilterSchedule;"
SHELL_EDITING_OLD = (
    "    this.editing = new TextEditing(this.window, (contents) => contents === this.ui.webContents\n"
    "      || contents === this.tabs.active?.contents && this.openPanel() === undefined, profile.kind === 'private', windows.editing);\n"
)
SHELL_EDITING_NEW = (
    "    this.editing = new TextEditing(this.window, (contents) => contents === this.ui.webContents\n"
    "      || contents === this.tabs.active?.contents && this.openPanel() === undefined, profile.kind === 'private', windows.editing,\n"
    "      { openTab: (url) => this.openLinkTab(url),\n"
    "        openPrivate: profile.kind === 'normal' && windows.openPrivate ? (url) => this.openLinkPrivate(url) : undefined });\n"
)
SHELL_METHODS_OLD = "  private navigationError(id: number, error: unknown, url?: string): void {\n"
SHELL_METHODS_NEW = (
    "  /**\n"
    "   * Page-menu \"Open link in new tab\" (owner request 2026-11-14): a background tab in this window's profile,\n"
    "   * so Shield attaches before its first request. Its media waits for the user (Audio is King). No referrer.\n"
    "   */\n"
    "  private openLinkTab(url: string): void {\n"
    "    const source = this.tabs.active;\n"
    "    if (!source || this.closing || this.window.isDestroyed() || !isOpenableLink(url)) return;\n"
    "    const tab = this.tabs.createTab(this.profile, { activate: false, quiet: true });\n"
    "    // Chromium focuses a loading tab's new page widget, even hidden (measured on Electron 45.3.2). While this\n"
    "    // tab is hidden, focus goes back to the page whose menu opened it, so keys never reach a tab the user\n"
    "    // cannot see. A focus() inside Chromium's own focus notification does not take, so it waits one turn.\n"
    "    const keep = (): void => {\n"
    "      if (this.tabs.active === tab || !this.tabs.has(tab.id)) { tab.contents.off('focus', keep); return; }\n"
    "      setImmediate(() => {\n"
    "        if (this.tabs.active === source && !source.contents.isDestroyed() && !tab.contents.isDestroyed() && tab.contents.isFocused())\n"
    "          source.contents.focus();\n"
    "      });\n"
    "    };\n"
    "    tab.contents.on('focus', keep);\n"
    "    void this.tabs.navigate(tab, url).catch((error: unknown) => {\n"
    "      if (tab.contents.isDestroyed() || !this.tabs.all.includes(tab)) return;\n"
    "      this.navigationError(tab.id, error, url);\n"
    "    });\n"
    "  }\n"
    "\n"
    "  /** Page-menu \"Open link in private window\": a new private window opens the link as its launch address. */\n"
    "  private openLinkPrivate(url: string): void {\n"
    "    const source = this.tabs.active;\n"
    "    if (!this.windows.openPrivate || this.closing || this.window.isDestroyed() || !isOpenableLink(url)) return;\n"
    "    void this.windows.openPrivate(url).catch((error: unknown) => {\n"
    "      if (!source || this.window.isDestroyed() || !this.tabs.has(source.id)) return;\n"
    "      this.messages.set(source.id, error instanceof Error ? error.message : 'Private window could not open.');\n"
    "      this.publish();\n"
    "    });\n"
    "  }\n"
    "\n"
    + SHELL_METHODS_OLD
)

# --- src/main/browser-windows.ts --------------------------------------------------------------
WIN_NORMAL_OLD = "appUpdater: this.stores.appUpdater, openPrivate: () => this.openPrivate().then(() => undefined) });"
WIN_NORMAL_NEW = "appUpdater: this.stores.appUpdater, openPrivate: (input) => this.openPrivate(input).then(() => undefined) });"
WIN_PRIVATE_OLD = "undefined, undefined, { openPrivate: () => this.openPrivate().then(() => undefined) });"
WIN_PRIVATE_NEW = "undefined, undefined, { openPrivate: (input) => this.openPrivate(input).then(() => undefined) });"
WIN_SIG_OLD = "  async openPrivate(): Promise<BrowserShell> {\n"
WIN_SIG_NEW = (
    "  /** `input` opens like a launch address (page-menu \"Open link in private window\"). */\n"
    "  async openPrivate(input?: string): Promise<BrowserShell> {\n"
)
WIN_OPEN_OLD = "    try { await shell.open(); return shell; }\n"
WIN_OPEN_NEW = "    try { await shell.open(input); return shell; }\n"

# --- test/unit/text-edit-policy.test.ts -------------------------------------------------------
UPOLICY_IMPORT_OLD = "import { editItems, imageItems } from '../../src/main/text-edit-policy';\n"
UPOLICY_IMPORT_NEW = "import { editItems, imageItems, isOpenableLink, LINK_URL_LIMIT, linkItems } from '../../src/main/text-edit-policy';\n"
UPOLICY_TEST_OLD = (
    "  for (const top of ['void://app/index.html', 'horizon-viewer://document/1', 'about:blank']) assert.deepEqual(imageItems(image, top), [], top);\n"
    "});\n"
)
UPOLICY_TEST_NEW = UPOLICY_TEST_OLD + (
    "test('website links open in a new tab, with private window and copy under More; unsafe targets never open', () => {\n"
    "  const page = 'https://site.example/post';\n"
    "  const normal = { privateWindow: false, privateAvailable: true };\n"
    "  assert.deepEqual(linkItems({ linkURL: 'https://other.example/a?b=1' }, page, normal).map((item) => [item.action, item.label, item.enabled, item.more ?? false]), [\n"
    "    ['openLinkTab', 'Open link in new tab', true, false],\n"
    "    ['openLinkPrivate', 'Open link in private window', true, true],\n"
    "    ['copyLink', 'Copy link address', true, true]]);\n"
    "  assert.deepEqual(linkItems({ linkURL: 'http://router.lan/' }, page, { privateWindow: true, privateAvailable: true }).map((item) => item.action), ['openLinkTab', 'copyLink']);\n"
    "  assert.deepEqual(linkItems({ linkURL: 'http://router.lan/' }, page, { privateWindow: false, privateAvailable: false }).map((item) => item.action), ['openLinkTab', 'copyLink']);\n"
    "  const huge = `https://site.example/${'a'.repeat(LINK_URL_LIMIT)}`;\n"
    "  for (const linkURL of ['mailto:someone@example.com', 'javascript:alert(1)', 'file:///C:/secret.txt', 'void://app/index.html', 'http://forum.i2p/', 'https://abc.onion/', 'https://user:pw@site.example/', huge]) {\n"
    "    const [tab, privateWindow, copy] = linkItems({ linkURL }, page, normal);\n"
    "    assert.equal(tab!.enabled, false, linkURL.slice(0, 40)); assert.equal(privateWindow!.enabled, false, linkURL.slice(0, 40));\n"
    "    assert.equal(copy!.enabled, linkURL !== huge, linkURL.slice(0, 40)); assert.equal(isOpenableLink(linkURL), false);\n"
    "  }\n"
    "  assert.deepEqual(linkItems({ linkURL: '' }, page, normal), []);\n"
    "  for (const top of ['void://app/index.html', 'horizon-viewer://document/1', 'about:blank']) assert.deepEqual(linkItems({ linkURL: 'https://other.example/' }, top, normal), [], top);\n"
    "  assert.ok(linkItems({ linkURL: 'https://other.example/' }, page, normal).every((item) => !item.label.includes('example')), 'addresses never become labels');\n"
    "});\n"
)

# --- test/unit/text-editing.test.ts -----------------------------------------------------------
UEDIT_SIG_OLD = "function setup(): {"
UEDIT_SIG_NEW = "function setup(privateWindow = false): {"
UEDIT_BACKEND_OLD = (
    "    copyImage: (_contents, x, y) => { calls.push(`copyImage ${x},${y}`); },\n"
    "    present: (next, options: PopupOptions) => { items = next; return () => options.callback?.(); } };\n"
    "  const editor = new TextEditing(owner as unknown as BaseWindow, () => active, false, backend);\n"
)
UEDIT_BACKEND_NEW = (
    "    copyImage: (_contents, x, y) => { calls.push(`copyImage ${x},${y}`); },\n"
    "    copyText: (text) => { calls.push(`copyText ${text}`); },\n"
    "    present: (next, options: PopupOptions) => { items = next; return () => options.callback?.(); } };\n"
    "  const editor = new TextEditing(owner as unknown as BaseWindow, () => active, privateWindow, backend,\n"
    "    { openTab: (url) => { calls.push(`tab ${url}`); }, openPrivate: (url) => { calls.push(`private ${url}`); } });\n"
)
UEDIT_TEST_OLD = (
    "  assert.deepEqual(f.calls, []);\n"
    "  f.owner.emit('closed');\n"
    "});\n"
)
UEDIT_TEST_NEW = UEDIT_TEST_OLD + (
    "test('link menu puts the new tab first, private window and copy in a submenu, and drops stale clicks', () => {\n"
    "  const f = setup();\n"
    "  const link: ContextMenuParams = { ...f.context, isEditable: false, linkURL: 'https://other.example/next' };\n"
    "  f.contents.emit('context-menu', {}, link);\n"
    "  assert.deepEqual(f.menu().map((item) => item.label ?? item.type), ['Open link in new tab', 'More link options', 'separator', 'Copy', 'separator', 'Select all']);\n"
    "  const more = f.menu()[1]!.submenu as MenuItemConstructorOptions[];\n"
    "  assert.deepEqual(more.map((item) => item.label), ['Open link in private window', 'Copy link address']);\n"
    "  const tab = f.menu()[0]!.click as () => void; const privateWindow = more[0]!.click as () => void; const copy = more[1]!.click as () => void;\n"
    "  tab(); privateWindow(); copy();\n"
    "  assert.deepEqual(f.calls, ['tab https://other.example/next', 'private https://other.example/next', 'copyText https://other.example/next']);\n"
    "  f.contents.emit('did-start-navigation'); tab(); privateWindow(); copy();\n"
    "  assert.equal(f.calls.length, 3);\n"
    "  f.owner.emit('closed');\n"
    "});\n"
    "test('private windows offer no private-window link entry; image links keep both groups', () => {\n"
    "  const f = setup(true);\n"
    "  const link = { ...f.context, isEditable: false, linkURL: 'https://other.example/next', mediaType: 'image', srcURL: 'https://cdn.example/a.png', hasImageContents: true } as unknown as ContextMenuParams;\n"
    "  f.contents.emit('context-menu', {}, link);\n"
    "  assert.deepEqual(f.menu().map((item) => item.label ?? item.type), ['Private window: clipboard is shared with Windows', 'separator', 'Open link in new tab', 'More link options', 'separator',\n"
    "    'Download image', 'Copy image', 'separator', 'Copy', 'separator', 'Select all']);\n"
    "  assert.deepEqual((f.menu()[3]!.submenu as MenuItemConstructorOptions[]).map((item) => item.label), ['Copy link address']);\n"
    "  f.owner.emit('closed');\n"
    "});\n"
)

# --- test/text-editing/checks.ts (native) -----------------------------------------------------
NATIVE_STATE_OLD = "  const imageCopies: { contents: WebContents; x: number; y: number }[] = [];\n"
NATIVE_STATE_NEW = NATIVE_STATE_OLD + "  const linkCopies: string[] = []; const linkedRequests: string[] = [];\n"
NATIVE_BACKEND_OLD = "    copyImage: (contents, x, y) => { imageCopies.push({ contents, x, y }); },\n"
NATIVE_BACKEND_NEW = NATIVE_BACKEND_OLD + "    copyText: (text) => { linkCopies.push(text); },\n"
NATIVE_CLICK_OLD = "    const item = shown!.items.find((item) => item.label === label)!;\n"
NATIVE_CLICK_NEW = (
    "    // Submenu entries (More link options) are found too.\n"
    "    const item = shown!.items.flatMap((entry) => [entry, ...((entry.submenu as MenuItemConstructorOptions[] | undefined) ?? [])]).find((item) => item.label === label)!;\n"
)
NATIVE_SHELL_OLD = "  const browser = new BrowserShell(root, profile, status, undefined, undefined, undefined, undefined, { editing: backend });\n"
NATIVE_SHELL_NEW = (
    "  // The real private-window route for links: a private shell opens the link as its launch address.\n"
    "  const linkPrivate: { profile?: ReturnType<typeof createPrivateProfile>; browser?: BrowserShell } = {};\n"
    "  const browser = new BrowserShell(root, profile, status, undefined, undefined, undefined, undefined, { editing: backend,\n"
    "    openPrivate: async (input) => {\n"
    "      linkPrivate.profile = createPrivateProfile(shield);\n"
    "      linkPrivate.browser = new BrowserShell(root, linkPrivate.profile, status, undefined, undefined, undefined, undefined, { editing: backend });\n"
    "      await linkPrivate.browser.open(input);\n"
    "    } });\n"
)
NATIVE_ROUTES_OLD = "    if (request.url === '/owner') {"
NATIVE_ROUTES_NEW = (
    "    if (request.url === '/links') {\n"
    "      response.setHeader('content-type', 'text/html; charset=utf-8');\n"
    "      response.end(`<!doctype html><meta charset=\"utf-8\"><title>Link fixture</title><style>a,p{display:block;margin:12px;font-size:20px}</style>\n"
    "        <a id=\"next\" href=\"${origin()}/linked\">Next page</a>\n"
    "        <a id=\"mail\" href=\"mailto:someone@example.com\">Mail link</a><p id=\"plain\">Plain text</p>`);\n"
    "      return;\n"
    "    }\n"
    "    if (request.url === '/linked') {\n"
    "      linkedRequests.push(`${request.headers.host?.split(':')[0]} ${request.headers.referer ?? 'no-referrer'}`);\n"
    "      response.setHeader('content-type', 'text/html; charset=utf-8');\n"
    "      // Reports whether audible playback could start without the user (Audio is King).\n"
    "      response.end(`<!doctype html><meta charset=\"utf-8\"><title>Linked page</title><audio src=\"${media.origin('cdn')}/tone.wav?t=link\" loop preload=\"auto\"></audio>\n"
    "        <img src=\"${origin('cdn')}/img/dot.png\" alt=\"\"><img src=\"${origin('ads')}/img/dot.png\" alt=\"\">\n"
    "        <script>document.querySelector('audio').play().then(() => { window.autoplay = 'played'; }, (error) => { window.autoplay = error.name; });</script>`);\n"
    "      return;\n"
    "    }\n"
    + NATIVE_ROUTES_OLD
)
NATIVE_CHECKS_OLD = "    const ticks = await js<number>(music.contents, 'window.editTicks'); await delay(350);\n"
NATIVE_CHECKS_NEW = (
    "    // Owner request 2026-11-14: right-clicked links open in a background tab or a private window, or copy.\n"
    "    const links = browser.tabs.createTab(profile);\n"
    "    await browser.tabs.navigate(links, `${origin()}/links`);\n"
    "    await wait(() => !links.contents.isLoading());\n"
    "    await focus(links.contents, links.contents.mainFrame, 'document.activeElement.blur()');\n"
    "    const linkMenu = async (id: string): Promise<Shown> => {\n"
    "      shown = undefined;\n"
    "      const [x, y] = await js<[number, number]>(links.contents, `(() => { const r = document.getElementById(${JSON.stringify(id)}).getBoundingClientRect(); return [Math.round(r.left + 8), Math.round(r.top + r.height / 2)]; })()`);\n"
    "      links.contents.sendInputEvent({ type: 'mouseDown', x, y, button: 'right', clickCount: 1 });\n"
    "      links.contents.sendInputEvent({ type: 'mouseUp', x, y, button: 'right', clickCount: 1 });\n"
    "      await wait(() => shown !== undefined); return shown!;\n"
    "    };\n"
    "    const labels = (items: MenuItemConstructorOptions[]): string[] => items.map((item) => item.label ?? item.type ?? '');\n"
    "    const submenu = (menu: Shown): MenuItemConstructorOptions[] => (menu.items.find((item) => item.label === 'More link options')?.submenu as MenuItemConstructorOptions[] | undefined) ?? [];\n"
    "    const nextMenu = await linkMenu('next');\n"
    "    assert.deepEqual(labels(nextMenu.items).slice(0, 3), ['Open link in new tab', 'More link options', 'separator']);\n"
    "    assert.deepEqual(labels(submenu(nextMenu)), ['Open link in private window', 'Copy link address']);\n"
    "    assert.ok([...nextMenu.items, ...submenu(nextMenu)].every((item) => !item.label?.includes('localhost')), 'link addresses never become menu labels');\n"
    "    assert.equal(labels((await linkMenu('plain')).items).includes('Open link in new tab'), false);\n"
    "    pass('a right-clicked link offers Open link in new tab, with private window and Copy link address under More link options; text does not');\n"
    "\n"
    "    const tabCount = browser.tabs.all.length; linkedRequests.length = 0; imageRequests.length = 0;\n"
    "    await linkMenu('next'); await click('Open link in new tab');\n"
    "    await wait(() => browser.tabs.all.length === tabCount + 1);\n"
    "    const opened = browser.tabs.all.at(-1)!;\n"
    "    await wait(async () => opened.contents.getURL() === `${origin()}/linked` && !opened.contents.isLoading()\n"
    "      && imageRequests.includes('cdn.localhost/img/dot.png') && await js<string | undefined>(opened.contents, 'window.autoplay') !== undefined);\n"
    "    // Top-level pages are documents: `||ads.localhost^` blocks the ad image, as on any other route.\n"
    "    assert.equal(imageRequests.some((request) => request.startsWith('ads.localhost')), false, 'Shield blocks the ad image in the background tab');\n"
    "    assert.equal(browser.tabs.active, links, 'the current page stays in front');\n"
    "    assert.equal(links.contents.isFocused(), true, 'keys stay with the page in front'); assert.equal(opened.contents.isFocused(), false, 'the hidden tab never keeps focus');\n"
    "    assert.equal(opened.contents.session, profile.session);\n"
    "    assert.deepEqual(linkedRequests, ['site.localhost no-referrer']);\n"
    "    assert.equal(await js(opened.contents, 'window.autoplay'), 'NotAllowedError'); assert.equal(opened.contents.isCurrentlyAudible(), false);\n"
    "    // Control: an ordinary background tab of the same page does autoplay, so the fixture detects it.\n"
    "    const control = browser.tabs.createTab(profile, { activate: false });\n"
    "    await browser.tabs.navigate(control, `${origin()}/linked`);\n"
    "    await wait(async () => !control.contents.isLoading() && await js<string | undefined>(control.contents, 'window.autoplay') !== undefined);\n"
    "    assert.equal(await js(control.contents, 'window.autoplay'), 'played', 'control tab autoplays');\n"
    "    await js(control.contents, \"document.querySelector('audio').pause()\"); await browser.tabs.closeTab(control.id);\n"
    "    // The control tab took focus (it has no focus guard: test-only route); give the page its focus back.\n"
    "    await focus(links.contents, links.contents.mainFrame, 'document.activeElement.blur()');\n"
    "    pass('Open link in new tab loads the link in a background tab of the same profile without a referrer; the page stays in front with keyboard focus and the new tab cannot start sound by itself; Shield blocks its ad image from the first request while allowed content loads');\n"
    "\n"
    "    await linkMenu('next'); await click('Copy link address');\n"
    "    assert.deepEqual(linkCopies, [`${origin()}/linked`]);\n"
    "    const mailMenu = await linkMenu('mail');\n"
    "    assert.equal(mailMenu.items[0]!.enabled, false); assert.deepEqual(submenu(mailMenu).map((item) => item.enabled), [false, true]);\n"
    "    await click('Copy link address'); assert.deepEqual(linkCopies, [`${origin()}/linked`, 'mailto:someone@example.com']);\n"
    "    pass('Copy link address goes through the clipboard seam; a mailto: link can be copied but never opens a tab or window');\n"
    "\n"
    "    await browser.tabs.closeTab(opened.id);\n"
    "\n"
    "    linkedRequests.length = 0; const beforePrivate = browser.tabs.all.length;\n"
    "    await linkMenu('next'); await click('Open link in private window');\n"
    "    const linkedPrivate = (): Tab | undefined => linkPrivate.browser?.tabs.active;\n"
    "    await wait(() => { const tab = linkedPrivate(); return tab !== undefined && tab.contents.getURL() === `${origin()}/linked` && !tab.contents.isLoading(); });\n"
    "    const privateLinked = linkedPrivate()!;\n"
    "    await js(privateLinked.contents, \"document.querySelector('audio').pause()\");\n"
    "    assert.equal(privateLinked.contents.session, linkPrivate.profile!.session); assert.notEqual(privateLinked.contents.session, profile.session);\n"
    "    assert.equal(privateLinked.contents.session.isPersistent(), false);\n"
    "    assert.equal(browser.tabs.all.length, beforePrivate); assert.deepEqual(linkedRequests, ['site.localhost no-referrer']);\n"
    "    const linkPrivateContents = [linkPrivate.browser!.ui.webContents, ...linkPrivate.browser!.tabs.all.map((tab) => tab.contents)];\n"
    "    linkPrivate.browser!.window.destroy(); await wait(() => linkPrivateContents.every((contents) => contents.isDestroyed()));\n"
    "    await disposePrivateProfile(linkPrivate.profile!); linkPrivate.profile = undefined;\n"
    "    await browser.tabs.closeTab(links.id);\n"
    "    pass('Open link in private window opens the link in a new private window with its own non-persistent session; the normal window gains no tab');\n"
    "\n"
    + NATIVE_CHECKS_OLD
)
NATIVE_IMPORT_OLD = "import { createNormalProfile, createPrivateProfile, disposePrivateProfile } from '../../src/main/profiles';\n"
NATIVE_IMPORT_NEW = NATIVE_IMPORT_OLD + "import type { Tab } from '../../src/main/tabs';\n"
NATIVE_FINALLY_OLD = "    if (!browser.window.isDestroyed()) browser.window.destroy();\n"
NATIVE_FINALLY_NEW = (
    "    if (linkPrivate.browser && !linkPrivate.browser.window.isDestroyed()) linkPrivate.browser.window.destroy();\n"
    "    if (linkPrivate.profile) { await wait(() => linkPrivate.browser!.tabs.all.every((tab) => tab.contents.isDestroyed())); await disposePrivateProfile(linkPrivate.profile); }\n"
    + NATIVE_FINALLY_OLD
)

# --- test/clipboard/checks.ts (owner-approved real clipboard suite) ---------------------------
CLIP_IMPORT_OLD = "import type { TextEditingBackend } from '../../src/main/text-editing';\n"
CLIP_IMPORT_NEW = "import { nativeTextEditingBackend, type TextEditingBackend } from '../../src/main/text-editing';\n"
CLIP_BACKEND_OLD = (
    "  // Production execute (real WebContents edit commands); only the menu popup is a seam.\n"
    "  const backend: TextEditingBackend = {\n"
    "    execute: (contents, action) => { contents[action](); },\n"
    "    copyImage: (contents, x, y) => { contents.copyImageAt(x, y); },\n"
)
CLIP_BACKEND_NEW = (
    "  // Production backend (real WebContents edit commands and clipboard writes); only the menu popup is a seam.\n"
    "  const backend: TextEditingBackend = {\n"
    "    ...nativeTextEditingBackend,\n"
)
CLIP_PAGE_OLD = "      <p id=\"custom\">Selected source text</p>\n"
CLIP_PAGE_NEW = CLIP_PAGE_OLD + "      <p><a id=\"link\" href=\"${origin()}/linked?q=Ω x\">Link to copy</a></p>\n"
CLIP_CHECK_OLD = "    privateProfile = createPrivateProfile(shield);\n"
CLIP_CHECK_NEW = (
    "    // Owner request 2026-11-14: Copy link address writes the link's exact address.\n"
    "    await focus(page.contents, frame, 'document.activeElement.blur()');\n"
    "    const [lx, ly] = await js<[number, number]>(frame, \"(() => { const r = document.getElementById('link').getBoundingClientRect(); return [Math.round(r.left + 8), Math.round(r.top + r.height / 2)]; })()\");\n"
    "    await sentinel(); const menus = shown.length;\n"
    "    page.contents.sendInputEvent({ type: 'mouseDown', x: lx, y: ly, button: 'right', clickCount: 1 });\n"
    "    page.contents.sendInputEvent({ type: 'mouseUp', x: lx, y: ly, button: 'right', clickCount: 1 });\n"
    "    await wait(() => shown.length > menus, 'link menu');\n"
    "    const linkMenu = shown.at(-1)!;\n"
    "    const copyLink = linkMenu.items.flatMap((entry) => [entry, ...((entry.submenu as MenuItemConstructorOptions[] | undefined) ?? [])]).find((entry) => entry.label === 'Copy link address');\n"
    "    assert.ok(copyLink?.enabled, 'Copy link address missing or disabled'); (copyLink.click as () => void)(); linkMenu.options.callback?.();\n"
    "    const linkAddress = `${origin()}/linked?q=%CE%A9%20x`;\n"
    "    await copied(linkAddress); assert.equal(await externalRead(), linkAddress);\n"
    "    pass('Copy link address writes the exact encoded link address to the Windows clipboard; a separate PowerShell process reads it back');\n"
    "\n"
    + CLIP_CHECK_OLD
)

# --- test/unit/hook-ownership.test.ts: the page menu is a second reviewed main-process writer ---
HOOK_OLD = (
    "test('only the trusted shell writes the clipboard, from main', () => {\n"
    r"  assert.deepEqual(filesMatching(/\bclipboard\s*\.\s*write/), ['src/main/browser-shell.ts']);" "\n"
    "});\n"
)
HOOK_NEW = (
    "test('only main-process code writes the clipboard: Share copies and the page-menu Copy link address', () => {\n"
    r"  assert.deepEqual(filesMatching(/\bclipboard\s*\.\s*write/), ['src/main/browser-shell.ts', 'src/main/text-editing.ts']);" "\n"
    "});\n"
)

apply('link_context_menu', [
    ('test/unit/hook-ownership.test.ts', HOOK_OLD, HOOK_NEW),
    ('src/main/text-edit-policy.ts', POLICY_OLD, POLICY_NEW),
    ('src/main/text-editing.ts', EDIT_IMPORT_OLD, EDIT_IMPORT_NEW),
    ('src/main/text-editing.ts', EDIT_BACKEND_OLD, EDIT_BACKEND_NEW),
    ('src/main/text-editing.ts', EDIT_CTOR_OLD, EDIT_CTOR_NEW),
    ('src/main/text-editing.ts', EDIT_MENU_OLD, EDIT_MENU_NEW),
    ('src/main/tabs.ts', TABS_SIG_OLD, TABS_SIG_NEW),
    ('src/main/tabs.ts', TABS_POLICY_OLD, TABS_POLICY_NEW),
    ('src/main/browser-shell.ts', SHELL_IMPORT_OLD, SHELL_IMPORT_NEW),
    ('src/main/browser-shell.ts', SHELL_WINDOWS_OLD, SHELL_WINDOWS_NEW),
    ('src/main/browser-shell.ts', SHELL_EDITING_OLD, SHELL_EDITING_NEW),
    ('src/main/browser-shell.ts', SHELL_METHODS_OLD, SHELL_METHODS_NEW),
    ('src/main/browser-windows.ts', WIN_NORMAL_OLD, WIN_NORMAL_NEW),
    ('src/main/browser-windows.ts', WIN_PRIVATE_OLD, WIN_PRIVATE_NEW),
    ('src/main/browser-windows.ts', WIN_SIG_OLD, WIN_SIG_NEW),
    ('src/main/browser-windows.ts', WIN_OPEN_OLD, WIN_OPEN_NEW),
    ('test/unit/text-edit-policy.test.ts', UPOLICY_IMPORT_OLD, UPOLICY_IMPORT_NEW),
    ('test/unit/text-edit-policy.test.ts', UPOLICY_TEST_OLD, UPOLICY_TEST_NEW),
    ('test/unit/text-editing.test.ts', UEDIT_SIG_OLD, UEDIT_SIG_NEW),
    ('test/unit/text-editing.test.ts', UEDIT_BACKEND_OLD, UEDIT_BACKEND_NEW),
    ('test/unit/text-editing.test.ts', UEDIT_TEST_OLD, UEDIT_TEST_NEW),
    ('test/text-editing/checks.ts', NATIVE_IMPORT_OLD, NATIVE_IMPORT_NEW),
    ('test/text-editing/checks.ts', NATIVE_STATE_OLD, NATIVE_STATE_NEW),
    ('test/text-editing/checks.ts', NATIVE_BACKEND_OLD, NATIVE_BACKEND_NEW),
    ('test/text-editing/checks.ts', NATIVE_CLICK_OLD, NATIVE_CLICK_NEW),
    ('test/text-editing/checks.ts', NATIVE_SHELL_OLD, NATIVE_SHELL_NEW),
    ('test/text-editing/checks.ts', NATIVE_ROUTES_OLD, NATIVE_ROUTES_NEW),
    ('test/text-editing/checks.ts', NATIVE_CHECKS_OLD, NATIVE_CHECKS_NEW),
    ('test/text-editing/checks.ts', NATIVE_FINALLY_OLD, NATIVE_FINALLY_NEW),
    ('test/clipboard/checks.ts', CLIP_IMPORT_OLD, CLIP_IMPORT_NEW),
    ('test/clipboard/checks.ts', CLIP_BACKEND_OLD, CLIP_BACKEND_NEW),
    ('test/clipboard/checks.ts', CLIP_PAGE_OLD, CLIP_PAGE_NEW),
    ('test/clipboard/checks.ts', CLIP_CHECK_OLD, CLIP_CHECK_NEW),
])
