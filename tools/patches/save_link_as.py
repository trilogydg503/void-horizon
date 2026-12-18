"""Save link as... on the right-click link menu (owner request 2026-12-17: "Same as Brave Browser").

The entry sits in the "More link options" submenu, before Copy link address (Chromium's order). The link's
own tab downloads it, so Horizon Shield, the download panel and the download folder rules apply. Windows'
Save As dialog always asks where to save that one download, even when "Ask where to save each file" is off,
and a viewable document (PDF) is saved rather than opened in the document viewer. The setting is unchanged.

Run: python "tools\\patches\\save_link_as.py"  (idempotent)
"""
import sys

from patchlib import already_applied, apply

NAME = 'save_link_as'

HUNKS = [
    # --- Policy: the entry, its label and when it is enabled.
    ('src/main/text-edit-policy.ts',
     "export type LinkAction = 'openLinkTab' | 'openLinkPrivate' | 'copyLink';\n",
     "export type LinkAction = 'openLinkTab' | 'openLinkPrivate' | 'saveLink' | 'copyLink';\n"),
    ('src/main/text-edit-policy.ts',
     "  try { const url = new URL(raw); return !url.username && !url.password; } catch { return false; }\n"
     "}\n",
     "  try { const url = new URL(raw); return !url.username && !url.password; } catch { return false; }\n"
     "}\n"
     "\n"
     "/** The download manager's limit for web addresses (as for Download image); longer links cannot be saved. */\n"
     "export const SAVE_LINK_URL_LIMIT = 8192;\n"
     "\n"
     "/**\n"
     " * A link Save link as can fetch: an openable web link up to 8 KiB, or a file the page made (data:/blob:),\n"
     " * the same sources the download manager accepts.\n"
     " */\n"
     "export function isSaveableLink(raw: string): boolean {\n"
     "  if (raw.length > LINK_URL_LIMIT) return false;\n"
     "  const kind = downloadKind(raw);\n"
     "  return kind === 'page' || kind === 'web' && raw.length <= SAVE_LINK_URL_LIMIT && isOpenableLink(raw);\n"
     "}\n"),
    ('src/main/text-edit-policy.ts',
     " * viewer pages get none. A private window opens links only in its own private tabs.\n"
     " */\n"
     "export function linkItems(params: Pick<ContextMenuParams, 'linkURL'>, page: string,\n"
     "  options: { privateWindow: boolean; privateAvailable: boolean }): LinkItem[] {\n",
     " * viewer pages get none. A private window opens links only in its own private tabs.\n"
     " * Save link as (owner request 2026-12-17, as in Brave) sits in the submenu before Copy link address.\n"
     " */\n"
     "export function linkItems(params: Pick<ContextMenuParams, 'linkURL'>, page: string,\n"
     "  options: { privateWindow: boolean; privateAvailable: boolean; saveAvailable: boolean }): LinkItem[] {\n"),
    ('src/main/text-edit-policy.ts',
     "    items.push({ action: 'openLinkPrivate', label: 'Open link in private window', enabled: open, more: true });\n"
     "  items.push({ action: 'copyLink',",
     "    items.push({ action: 'openLinkPrivate', label: 'Open link in private window', enabled: open, more: true });\n"
     "  if (options.saveAvailable) items.push({ action: 'saveLink', label: 'Save link as...', enabled: isSaveableLink(link), more: true });\n"
     "  items.push({ action: 'copyLink',"),

    # --- Menu: the click goes to the window, with the link's own tab.
    ('src/main/text-editing.ts',
     "  openPrivate?: ((url: string) => void) | undefined;\n"
     "}\n",
     "  openPrivate?: ((url: string) => void) | undefined;\n"
     "  /** Save link as: the link's own tab downloads it through the Save As dialog. Undefined where not offered. */\n"
     "  saveLink?: ((contents: WebContents, url: string) => void) | undefined;\n"
     "}\n"),
    ('src/main/text-editing.ts',
     "{ privateWindow: this.privateWindow, privateAvailable: this.links.openPrivate !== undefined }) : [];\n",
     "{ privateWindow: this.privateWindow, privateAvailable: this.links.openPrivate !== undefined,\n"
     "        saveAvailable: this.links.saveLink !== undefined }) : [];\n"),
    ('src/main/text-editing.ts',
     "      else if (item.action === 'openLinkTab') this.links?.openTab(params.linkURL);\n",
     "      else if (item.action === 'openLinkTab') this.links?.openTab(params.linkURL);\n"
     "      else if (item.action === 'saveLink') this.links?.saveLink?.(contents, params.linkURL);\n"),

    # --- Window: wires the menu to this profile's download manager.
    ('src/main/browser-shell.ts',
     "import { isOpenableLink } from './text-edit-policy';\n",
     "import { isOpenableLink, isSaveableLink } from './text-edit-policy';\n"),
    ('src/main/browser-shell.ts',
     "        openPrivate: profile.kind === 'normal' && windows.openPrivate ? (url) => this.openLinkPrivate(url) : undefined },\n",
     "        openPrivate: profile.kind === 'normal' && windows.openPrivate ? (url) => this.openLinkPrivate(url) : undefined,\n"
     "        saveLink: (contents, url) => this.saveLinkAs(contents, url) },\n"),
    ('src/main/browser-shell.ts',
     "  /** Page-menu \"Open link in private window\": a new private window opens the link as its launch address. */\n",
     "  /**\n"
     "   * Page-menu \"Save link as...\" (owner request 2026-12-17, as in Brave): the link's own tab downloads it, so\n"
     "   * Shield and the download panel apply, and Windows' Save As dialog asks where to save it even when \"Ask where\n"
     "   * to save each file\" is off. A viewable document is saved, not shown. No referrer, as for Download image.\n"
     "   */\n"
     "  private saveLinkAs(contents: WebContents, url: string): void {\n"
     "    if (this.closing || this.window.isDestroyed() || contents.isDestroyed() || !this.tabs.has(contents.id) || !isSaveableLink(url)) return;\n"
     "    try { this.profile.downloads.saveLinkAs(this.downloadOwner, contents, url); } catch (error: unknown) {\n"
     "      this.messages.set(contents.id, error instanceof Error ? error.message : 'Save link as could not start.');\n"
     "      this.publish();\n"
     "    }\n"
     "  }\n"
     "\n"
     "  /** Page-menu \"Open link in private window\": a new private window opens the link as its launch address. */\n"),

    # --- Downloads: one transfer asks, whatever the profile setting says.
    ('src/main/downloads.ts',
     "  /** Completed bytes retained after a destination refusal; never discarded on close. */\n"
     "  retainedId?: bigint;\n"
     "}\n",
     "  /** Completed bytes retained after a destination refusal; never discarded on close. */\n"
     "  retainedId?: bigint;\n"
     "  /** Started by Save link as: this transfer always asks where to save, and Retry asks again. */\n"
     "  saveLink?: true;\n"
     "}\n"
     "/** A Save link as request waiting for its transfer to start. */\n"
     "interface SaveRequest { contents: number; url: string; timer: NodeJS.Timeout }\n"
     "/** Unclaimed Save link as requests (refused before a transfer started) lapse after this long. */\n"
     "const SAVE_LINK_WAIT = 60000;\n"),
    ('src/main/downloads.ts',
     "  /** Last folder chosen in Save As; this run and profile session only. */\n"
     "  private lastFolder: string | undefined;\n",
     "  /** Last folder chosen in Save As; this run and profile session only. */\n"
     "  private lastFolder: string | undefined;\n"
     "  /** Save link as requests by tab and address, oldest first; each is claimed by one transfer. */\n"
     "  private readonly saveRequests: SaveRequest[] = [];\n"),
    ('src/main/downloads.ts',
     "      const [ownerId, handlers] = owner;\n"
     "      if (handlers.viewerSave?.(item, contents)) { event.preventDefault(); return; }\n"
     "      const url = item.getURL();\n",
     "      const [ownerId, handlers] = owner;\n"
     "      // Save link as: this one transfer asks where to save even with Ask off, and is saved rather than viewed.\n"
     "      const saving = this.claimSave(contents.id, item);\n"
     "      const ask = this.ask || saving;\n"
     "      if (handlers.viewerSave?.(item, contents)) { event.preventDefault(); return; }\n"
     "      const url = item.getURL();\n"),
    ('src/main/downloads.ts',
     "      if (pdfSource === undefined && handlers.viewer && kind !== undefined",
     "      if (!saving && pdfSource === undefined && handlers.viewer && kind !== undefined"),
    ('src/main/downloads.ts',
     "        status: 'progressing', path: '', detail: '', retryPending: false, retryable: kind === 'web', choosing: false, startedAt: Date.now(), canResume: false,\n"
     "      } };\n",
     "        status: 'progressing', path: '', detail: '', retryPending: false, retryable: kind === 'web', choosing: false, startedAt: Date.now(), canResume: false,\n"
     "      } };\n"
     "      if (saving) entry.saveLink = true;\n"),
    ('src/main/downloads.ts',
     "        if (this.ask && waiting >= 8) throw new Error(",
     "        if (ask && waiting >= 8) throw new Error("),
    ('src/main/downloads.ts',
     "        if (this.ask) {\n"
     "          // As in Chromium, the transfer starts into a reserved staging file while the owner chooses.\n",
     "        if (ask) {\n"
     "          // As in Chromium, the transfer starts into a reserved staging file while the owner chooses.\n"),
    ('src/main/downloads.ts',
     "    this.session.off('will-download', this.onWillDownload);\n"
     "    managers.delete(this.session); this.entries.clear(); this.dialogs.clear();\n",
     "    this.session.off('will-download', this.onWillDownload);\n"
     "    for (const request of this.saveRequests.splice(0)) clearTimeout(request.timer);\n"
     "    managers.delete(this.session); this.entries.clear(); this.dialogs.clear();\n"),
    ('src/main/downloads.ts',
     "  /** Restore a validated saved path before the first transfer; unavailable drives stay explicit. */\n",
     "  /**\n"
     "   * Save link as (owner request 2026-12-17): the link's own tab requests it, and that transfer asks where to\n"
     "   * save through the owner-bound Save As dialog, whatever Ask says. Shield still sees the request first.\n"
     "   */\n"
     "  saveLinkAs(ownerId: number, contents: WebContents, url: string): void {\n"
     "    const owner = this.owners.get(ownerId);\n"
     "    if (!owner || owner.window.isDestroyed() || contents.isDestroyed() || !owner.owns(contents.id)) throw new Error('Save link as needs a tab in this window');\n"
     "    this.expectSave(contents.id, url);\n"
     "    contents.downloadURL(url);\n"
     "  }\n"
     "\n"
     "  /** Bounded: at most 16 waiting requests, each for a minute at most. */\n"
     "  private expectSave(contents: number, url: string): void {\n"
     "    if (this.saveRequests.length >= 16) clearTimeout(this.saveRequests.shift()!.timer);\n"
     "    const request: SaveRequest = { contents, url, timer: setTimeout(() => {\n"
     "      const index = this.saveRequests.indexOf(request);\n"
     "      if (index >= 0) this.saveRequests.splice(index, 1);\n"
     "    }, SAVE_LINK_WAIT) };\n"
     "    request.timer.unref();\n"
     "    this.saveRequests.push(request);\n"
     "  }\n"
     "\n"
     "  /** The oldest request from this tab for the transfer's first address, used up by this transfer. */\n"
     "  private claimSave(contents: number, item: DownloadItem): boolean {\n"
     "    if (!this.saveRequests.length) return false;\n"
     "    const first = item.getURLChain()[0] ?? item.getURL();\n"
     "    const index = this.saveRequests.findIndex((request) => request.contents === contents && request.url === first);\n"
     "    if (index < 0) return false;\n"
     "    const [request] = this.saveRequests.splice(index, 1);\n"
     "    clearTimeout(request!.timer);\n"
     "    return true;\n"
     "  }\n"
     "\n"
     "  /** Restore a validated saved path before the first transfer; unavailable drives stay explicit. */\n"),
    ('src/main/downloads.ts',
     "    }, 15000);\n"
     "    contents.downloadURL(entry.url);\n",
     "    }, 15000);\n"
     "    if (entry.saveLink) this.expectSave(contents.id, entry.url);\n"
     "    contents.downloadURL(entry.url);\n"),
    ('src/main/downloads.ts',
     "        title: 'Save download as', buttonLabel: 'Save',",
     "        title: entry.saveLink ? 'Save link as' : 'Save download as', buttonLabel: 'Save',"),

    # --- Unit tests: policy.
    ('test/unit/text-edit-policy.test.ts',
     "import { addressPasteText, editItems, imageItems, isOpenableLink, LINK_URL_LIMIT, linkItems } from '../../src/main/text-edit-policy';\n",
     "import { addressPasteText, editItems, imageItems, isOpenableLink, isSaveableLink, LINK_URL_LIMIT, linkItems, SAVE_LINK_URL_LIMIT } from '../../src/main/text-edit-policy';\n"),
    ('test/unit/text-edit-policy.test.ts',
     "test('website links open in a new tab, with private window and copy under More; unsafe targets never open', () => {\n"
     "  const page = 'https://site.example/post';\n"
     "  const normal = { privateWindow: false, privateAvailable: true };\n",
     "test('website links open in a new tab, with private window, save and copy under More; unsafe targets never open', () => {\n"
     "  const page = 'https://site.example/post';\n"
     "  const normal = { privateWindow: false, privateAvailable: true, saveAvailable: true };\n"),
    ('test/unit/text-edit-policy.test.ts',
     "    ['openLinkPrivate', 'Open link in private window', true, true],\n"
     "    ['copyLink', 'Copy link address', true, true]]);\n"
     "  assert.deepEqual(linkItems({ linkURL: 'http://router.lan/' }, page, { privateWindow: true, privateAvailable: true }).map((item) => item.action), ['openLinkTab', 'copyLink']);\n"
     "  assert.deepEqual(linkItems({ linkURL: 'http://router.lan/' }, page, { privateWindow: false, privateAvailable: false }).map((item) => item.action), ['openLinkTab', 'copyLink']);\n",
     "    ['openLinkPrivate', 'Open link in private window', true, true],\n"
     "    ['saveLink', 'Save link as...', true, true],\n"
     "    ['copyLink', 'Copy link address', true, true]]);\n"
     "  assert.deepEqual(linkItems({ linkURL: 'http://router.lan/' }, page, { privateWindow: true, privateAvailable: true, saveAvailable: true }).map((item) => item.action), ['openLinkTab', 'saveLink', 'copyLink']);\n"
     "  assert.deepEqual(linkItems({ linkURL: 'http://router.lan/' }, page, { privateWindow: false, privateAvailable: false, saveAvailable: true }).map((item) => item.action), ['openLinkTab', 'saveLink', 'copyLink']);\n"
     "  assert.deepEqual(linkItems({ linkURL: 'http://router.lan/' }, page, { privateWindow: false, privateAvailable: true, saveAvailable: false }).map((item) => item.action), ['openLinkTab', 'openLinkPrivate', 'copyLink']);\n"),
    ('test/unit/text-edit-policy.test.ts',
     "    const [tab, privateWindow, copy] = linkItems({ linkURL }, page, normal);\n"
     "    assert.equal(tab!.enabled, false, linkURL.slice(0, 40)); assert.equal(privateWindow!.enabled, false, linkURL.slice(0, 40));\n",
     "    const [tab, privateWindow, save, copy] = linkItems({ linkURL }, page, normal);\n"
     "    assert.equal(tab!.enabled, false, linkURL.slice(0, 40)); assert.equal(privateWindow!.enabled, false, linkURL.slice(0, 40));\n"
     "    assert.equal(save!.enabled, false, linkURL.slice(0, 40)); assert.equal(isSaveableLink(linkURL), false, linkURL.slice(0, 40));\n"),
    ('test/unit/text-edit-policy.test.ts',
     "test('Paste and go text joins wrapped links,",
     "test('Save link as takes the download manager\\'s sources: web links up to 8 KiB and files the page made', () => {\n"
     "  const page = 'https://site.example/post';\n"
     "  const save = (linkURL: string): boolean => linkItems({ linkURL }, page, { privateWindow: false, privateAvailable: true, saveAvailable: true })\n"
     "    .find((item) => item.action === 'saveLink')!.enabled;\n"
     "  for (const linkURL of ['https://site.example/file.zip', 'http://router.lan/config.bin', 'data:text/plain,hello', 'blob:https://site.example/1f0c2a9e-0000-4000-8000-000000000000'])\n"
     "    assert.equal(save(linkURL), true, linkURL);\n"
     "  const longest = `https://site.example/${'a'.repeat(SAVE_LINK_URL_LIMIT - 'https://site.example/'.length)}`;\n"
     "  assert.equal(longest.length, SAVE_LINK_URL_LIMIT); assert.equal(save(longest), true);\n"
     "  assert.equal(save(`${longest}a`), false, 'longer than the download manager accepts');\n"
     "  assert.equal(isOpenableLink(`${longest}a`), true, 'it still opens');\n"
     "  for (const linkURL of ['blob:null/1f0c2a9e', 'blob:http://forum.i2p/1', `data:text/plain,${'a'.repeat(LINK_URL_LIMIT)}`])\n"
     "    assert.equal(save(linkURL), false, linkURL.slice(0, 40));\n"
     "});\n"
     "test('Paste and go text joins wrapped links,"),

    # --- Unit tests: menu wiring.
    ('test/unit/text-editing.test.ts',
     "    { openTab: (url) => { calls.push(`tab ${url}`); }, openPrivate: (url) => { calls.push(`private ${url}`); } });\n",
     "    { openTab: (url) => { calls.push(`tab ${url}`); }, openPrivate: (url) => { calls.push(`private ${url}`); },\n"
     "      saveLink: (target, url) => { calls.push(`save ${target === contents} ${url}`); } });\n"),
    ('test/unit/text-editing.test.ts',
     "test('link menu puts the new tab first, private window and copy in a submenu, and drops stale clicks', () => {\n",
     "test('link menu puts the new tab first, private window, save and copy in a submenu, and drops stale clicks', () => {\n"),
    ('test/unit/text-editing.test.ts',
     "  assert.deepEqual(more.map((item) => item.label), ['Open link in private window', 'Copy link address']);\n"
     "  const tab = f.menu()[0]!.click as () => void; const privateWindow = more[0]!.click as () => void; const copy = more[1]!.click as () => void;\n"
     "  tab(); privateWindow(); copy();\n"
     "  assert.deepEqual(f.calls, ['tab https://other.example/next', 'private https://other.example/next', 'copyText https://other.example/next']);\n"
     "  f.contents.emit('did-start-navigation'); tab(); privateWindow(); copy();\n"
     "  assert.equal(f.calls.length, 3);\n",
     "  assert.deepEqual(more.map((item) => item.label), ['Open link in private window', 'Save link as...', 'Copy link address']);\n"
     "  const tab = f.menu()[0]!.click as () => void; const privateWindow = more[0]!.click as () => void;\n"
     "  const save = more[1]!.click as () => void; const copy = more[2]!.click as () => void;\n"
     "  tab(); privateWindow(); save(); copy();\n"
     "  assert.deepEqual(f.calls, ['tab https://other.example/next', 'private https://other.example/next', 'save true https://other.example/next', 'copyText https://other.example/next']);\n"
     "  f.contents.emit('did-start-navigation'); tab(); privateWindow(); save(); copy();\n"
     "  assert.equal(f.calls.length, 4);\n"),
    ('test/unit/text-editing.test.ts',
     "  assert.deepEqual((f.menu()[3]!.submenu as MenuItemConstructorOptions[]).map((item) => item.label), ['Copy link address']);\n",
     "  assert.deepEqual((f.menu()[3]!.submenu as MenuItemConstructorOptions[]).map((item) => item.label), ['Save link as...', 'Copy link address']);\n"),

    # --- Native checks: real right-click, real Chromium transfer, stubbed Windows Save As dialog.
    ('test/text-editing/checks.ts',
     "import http from 'node:http';\n"
     "import path from 'node:path';\n"
     "import { app, nativeImage, type ContextMenuParams,",
     "import http from 'node:http';\n"
     "import os from 'node:os';\n"
     "import path from 'node:path';\n"
     "import { app, dialog, nativeImage, type ContextMenuParams, type SaveDialogOptions, type SaveDialogReturnValue,"),
    ('test/text-editing/checks.ts',
     "import { FixtureServer } from '../fixtures/server';\n",
     "import { FixtureServer } from '../fixtures/server';\n"
     "import { minimalPdf } from '../fixtures/pdf';\n"),
    ('test/text-editing/checks.ts',
     "        <a id=\"mail\" href=\"mailto:someone@example.com\">Mail link</a><p id=\"plain\">Plain text</p>`);\n",
     "        <a id=\"mail\" href=\"mailto:someone@example.com\">Mail link</a><p id=\"plain\">Plain text</p>\n"
     "        <a id=\"pdf\" href=\"${origin()}/linked.pdf\">PDF link</a><a id=\"adlink\" href=\"${origin('ads')}/linked\">Ad link</a>`);\n"),
    ('test/text-editing/checks.ts',
     "    if (request.url === '/owner') {",
     "    if (request.url === '/linked.pdf') {\n"
     "      linkedRequests.push(`${request.headers.host?.split(':')[0]} pdf`);\n"
     "      response.writeHead(200, { 'content-type': 'application/pdf', 'cache-control': 'no-store' }); response.end(minimalPdf('Save link fixture')); return;\n"
     "    }\n"
     "    if (request.url === '/owner') {"),
    ('test/text-editing/checks.ts',
     "    assert.deepEqual(labels(submenu(nextMenu)), ['Open link in private window', 'Copy link address']);\n",
     "    assert.deepEqual(labels(submenu(nextMenu)), ['Open link in private window', 'Save link as...', 'Copy link address']);\n"),
    ('test/text-editing/checks.ts',
     "    pass('a right-clicked link offers Open link in new tab, with private window and Copy link address under More link options; text does not');\n",
     "    pass('a right-clicked link offers Open link in new tab, with private window, Save link as and Copy link address under More link options; text does not');\n"),
    ('test/text-editing/checks.ts',
     "    assert.equal(mailMenu.items[0]!.enabled, false); assert.deepEqual(submenu(mailMenu).map((item) => item.enabled), [false, true]);\n",
     "    assert.equal(mailMenu.items[0]!.enabled, false); assert.deepEqual(submenu(mailMenu).map((item) => item.enabled), [false, false, true]);\n"),
    ('test/text-editing/checks.ts',
     "    pass('Copy link address goes through the clipboard seam; a mailto: link can be copied but never opens a tab or window');\n"
     "\n",
     "    pass('Copy link address goes through the clipboard seam; a mailto: link can be copied but never opens a tab or window');\n"
     "\n"
     "    // Owner request 2026-12-17: Save link as, as in Brave. Ask where to save is off in this profile, yet the\n"
     "    // Windows Save As dialog asks for this one download. The dialog is stubbed; its owner and options are recorded.\n"
     "    const saveCalls: { window: unknown; options: SaveDialogOptions }[] = []; const saveAnswers: SaveDialogReturnValue[] = [];\n"
     "    const chosenFolder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'vh-save-link-')));\n"
     "    const realSaveDialog = dialog.showSaveDialog.bind(dialog);\n"
     "    dialog.showSaveDialog = (...args: unknown[]): Promise<SaveDialogReturnValue> => {\n"
     "      saveCalls.push({ window: args.length > 1 ? args[0] : undefined, options: args.at(-1) as SaveDialogOptions });\n"
     "      return Promise.resolve(saveAnswers.shift() ?? { canceled: true, filePath: '' });\n"
     "    };\n"
     "    try {\n"
     "      const folder = profile.downloads.folder;\n"
     "      const inFolder = (): string[] => fs.existsSync(folder) ? fs.readdirSync(folder).sort() : [];\n"
     "      const settled = (count: number): boolean => { const last = downloads().at(-1); return downloads().length === count + 1 && last !== undefined && !last.active && !last.choosing && last.status !== 'progressing'; };\n"
     "      assert.equal(profile.downloads.askWhereToSave, false);\n"
     "      const before = inFolder(); const tabsBefore = browser.tabs.all.length;\n"
     "      linkedRequests.length = 0; let count = downloads().length;\n"
     "      saveAnswers.push({ canceled: false, filePath: path.join(chosenFolder, 'Saved link.html') });\n"
     "      await linkMenu('next'); await click('Save link as...');\n"
     "      await wait(() => settled(count));\n"
     "      const savedLink = downloads().at(-1)!;\n"
     "      console.log('CHECK [save link as]', saveCalls.map((call) => [call.options.title, path.basename(call.options.defaultPath ?? '')]), savedLink.status, savedLink.name, savedLink.detail);\n"
     "      assert.equal(saveCalls.length, 1); assert.equal(saveCalls[0]!.window, browser.window); assert.equal(saveCalls[0]!.options.title, 'Save link as');\n"
     "      assert.equal(path.dirname(saveCalls[0]!.options.defaultPath!), folder);\n"
     "      assert.equal(savedLink.status, 'completed'); assert.equal(savedLink.path, path.join(chosenFolder, 'Saved link.html'));\n"
     "      assert.match(fs.readFileSync(savedLink.path, 'utf8'), /<title>Linked page<\\/title>/);\n"
     "      assert.match(fs.readFileSync(`${savedLink.path}:Zone.Identifier`, 'utf8'), /ZoneId=3/);\n"
     "      assert.deepEqual(linkedRequests, ['site.localhost no-referrer']);\n"
     "      assert.deepEqual(inFolder(), before, 'nothing is left in the default folder');\n"
     "      assert.equal(profile.downloads.askWhereToSave, false); assert.equal(browser.tabs.all.length, tabsBefore); assert.equal(browser.tabs.active, links);\n"
     "      pass('Save link as asks with the owner-bound Save As dialog even with Ask off and saves the linked page there from one request without a referrer; the setting, the default folder and the tabs are unchanged');\n"
     "\n"
     "      count = downloads().length;\n"
     "      saveAnswers.push({ canceled: true, filePath: '' });\n"
     "      await linkMenu('next'); await click('Save link as...');\n"
     "      await wait(() => settled(count));\n"
     "      assert.equal(downloads().at(-1)!.status, 'cancelled'); assert.equal(saveCalls.length, 2);\n"
     "      assert.deepEqual(inFolder(), before); assert.deepEqual(fs.readdirSync(chosenFolder), ['Saved link.html']);\n"
     "      // The request was used up: the same address from the same tab follows the profile's Ask setting (off) again.\n"
     "      count = downloads().length;\n"
     "      links.contents.downloadURL(`${origin()}/linked`);\n"
     "      await wait(() => settled(count));\n"
     "      const plainSave = downloads().at(-1)!;\n"
     "      assert.equal(plainSave.status, 'completed'); assert.equal(path.dirname(plainSave.path), folder); assert.equal(saveCalls.length, 2);\n"
     "      fs.rmSync(plainSave.path);\n"
     "      pass('cancelling Save link as keeps nothing; the next download of the same address saves to the default folder without asking');\n"
     "\n"
     "      count = downloads().length; linkedRequests.length = 0;\n"
     "      saveAnswers.push({ canceled: false, filePath: path.join(chosenFolder, 'Saved.pdf') });\n"
     "      await linkMenu('pdf'); await click('Save link as...');\n"
     "      await wait(() => settled(count));\n"
     "      const savedPdf = downloads().at(-1)!;\n"
     "      console.log('CHECK [save link as pdf]', path.basename(saveCalls.at(-1)!.options.defaultPath ?? ''), savedPdf.status, savedPdf.detail);\n"
     "      assert.equal(saveCalls.length, 3); assert.equal(savedPdf.status, 'completed');\n"
     "      assert.deepEqual(fs.readFileSync(path.join(chosenFolder, 'Saved.pdf')), minimalPdf('Save link fixture'));\n"
     "      assert.deepEqual(linkedRequests, ['site.localhost pdf']); assert.equal(browser.tabs.all.length, tabsBefore, 'no document viewer tab opens');\n"
     "      pass('Save link as on a PDF link saves the PDF itself, byte-exact, instead of opening the document viewer');\n"
     "\n"
     "      count = downloads().length; linkedRequests.length = 0; const callsBefore = saveCalls.length;\n"
     "      await linkMenu('adlink'); await click('Save link as...'); await delay(1000);\n"
     "      console.log('CHECK [blocked save link as]', downloads().slice(count).map((record) => [record.status, record.detail]), saveCalls.length - callsBefore);\n"
     "      assert.deepEqual(linkedRequests, []); assert.ok(downloads().slice(count).every((record) => record.status !== 'completed'));\n"
     "      assert.deepEqual(inFolder(), before); assert.deepEqual(fs.readdirSync(chosenFolder).sort(), ['Saved link.html', 'Saved.pdf']);\n"
     "      pass('Horizon Shield blocks Save link as for a blocked address: nothing reaches the server and nothing is saved');\n"
     "    } finally {\n"
     "      dialog.showSaveDialog = realSaveDialog; fs.rmSync(chosenFolder, { recursive: true, force: true });\n"
     "    }\n"
     "\n"),

    # --- Packaged gate: four more native text-editing stages.
    ('test/packaged/run.ts',
     "  // menu adds four text-editing stages (BUG-138).\n"
     "  assert.equal(native.passed, 79);\n",
     "  // menu adds four text-editing stages (BUG-138), and Save link as four more (2026-12-17).\n"
     "  assert.equal(native.passed, 83);\n"),
]


def main():
    # BUG-153's patch rewrites lines inside the native-check insertion; without this guard a replay would insert it twice.
    already_applied(NAME, [('src/main/downloads.ts', 'saveLinkAs(ownerId: number'),
                           ('test/text-editing/checks.ts', "await linkMenu('next'); await click('Save link as...');")])
    apply(NAME, HUNKS)
    return 0


if __name__ == '__main__':
    sys.exit(main())
