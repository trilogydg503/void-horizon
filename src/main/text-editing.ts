import { clipboard, Menu, type BaseWindow, type ContextMenuParams, type MenuItemConstructorOptions, type PopupOptions, type WebContents, type WebFrameMain } from 'electron';
import { editItems, imageItems, linkItems, type EditAction, type LinkItem } from './text-edit-policy';

/** Main-process-only seams. No IPC command, page bridge, clipboard polling or text logging. */
export interface TextEditingBackend {
  execute(contents: WebContents, action: EditAction): void;
  /** Copies the image at a menu point: the only image action that touches the clipboard. */
  copyImage(contents: WebContents, x: number, y: number): void;
  /** Writes a link address as plain text: the only link action that touches the clipboard. */
  copyText(text: string): void;
  present(items: MenuItemConstructorOptions[], options: PopupOptions): () => void;
}
/** Where page-menu links open. Supplied by the window that owns the menu; pages never reach it. */
export interface LinkOpener {
  openTab(url: string): void;
  /** Undefined in private windows and where private windows cannot open. */
  openPrivate?: ((url: string) => void) | undefined;
}
export const nativeTextEditingBackend: TextEditingBackend = {
  execute: (contents, action) => { contents[action](); },
  copyImage: (contents, x, y) => { contents.copyImageAt(x, y); },
  // Electron 44+: clipboard writes are asynchronous; a failed write changes nothing else.
  copyText: (text) => { void clipboard.writeText(text).catch(() => undefined); },
  present: (items, options) => {
    const menu = Menu.buildFromTemplate(items); menu.popup(options);
    return () => { if (!options.window?.isDestroyed()) menu.closePopup(options.window); };
  },
};
interface Ticket { contents: WebContents; frame: WebFrameMain; url: string; top: WebFrameMain; close?: () => void }

export class TextEditing {
  private readonly attachments = new Map<WebContents, () => void>();
  private current: Ticket | undefined;
  private disposed = false;
  constructor(private readonly owner: BaseWindow, private readonly active: (contents: WebContents) => boolean,
    private readonly privateWindow: boolean, private readonly backend: TextEditingBackend = nativeTextEditingBackend,
    private readonly links?: LinkOpener) {
    owner.once('closed', () => this.dispose());
  }
  attach(contents: WebContents): void {
    if (this.disposed || this.attachments.has(contents)) return;
    // No keyboard hook: the page sees editing shortcuts first and may cancel them,
    // then Chromium runs the same native command, as in Chrome (BUG-092).
    const context = (_event: Electron.Event, params: ContextMenuParams): void => this.context(contents, params);
    const invalidate = (): void => { if (this.current?.contents === contents) this.dismiss(); };
    const detach = (): void => {
      invalidate(); contents.off('context-menu', context);
      contents.off('did-start-navigation', invalidate); contents.off('render-process-gone', invalidate);
      contents.off('destroyed', detach); this.attachments.delete(contents);
    };
    contents.on('context-menu', context);
    contents.on('did-start-navigation', invalidate); contents.on('render-process-gone', invalidate);
    contents.once('destroyed', detach); this.attachments.set(contents, detach);
  }
  refresh(): void { if (this.current && !this.valid(this.current)) this.dismiss(); }
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true; this.dismiss();
    for (const detach of [...this.attachments.values()]) detach();
  }
  private available(contents: WebContents): boolean {
    return !this.disposed && !this.owner.isDestroyed() && !contents.isDestroyed()
      && this.attachments.has(contents) && this.active(contents) && contents.isFocused();
  }
  private valid(ticket: Ticket): boolean {
    try {
      return this.available(ticket.contents) && !ticket.frame.detached && ticket.frame.top === ticket.top
        && ticket.contents.mainFrame === ticket.top && ticket.contents.focusedFrame === ticket.frame && ticket.frame.url === ticket.url;
    } catch { return false; }
  }
  private dismiss(): void { const ticket = this.current; this.current = undefined; ticket?.close?.(); }
  private context(contents: WebContents, params: ContextMenuParams): void {
    this.dismiss();
    if (!params.frame || !this.available(contents)) return;
    const ticket: Ticket = { contents, frame: params.frame, top: contents.mainFrame, url: params.frame.url };
    if (!this.valid(ticket)) return;
    const items: MenuItemConstructorOptions[] = [];
    if (this.privateWindow) items.push({ label: 'Private window: clipboard is shared with Windows', enabled: false }, { type: 'separator' });
    // Owner request 2026-11-14: Brave-style link entries; the extras sit in a submenu.
    const links = this.links ? linkItems(params, ticket.top.url,
      { privateWindow: this.privateWindow, privateAvailable: this.links.openPrivate !== undefined }) : [];
    const linkEntry = (item: LinkItem): MenuItemConstructorOptions => ({ label: item.label, enabled: item.enabled, click: () => {
      if (this.current !== ticket || !item.enabled || !this.valid(ticket)) return;
      if (item.action === 'copyLink') this.backend.copyText(params.linkURL);
      else if (item.action === 'openLinkTab') this.links?.openTab(params.linkURL);
      else this.links?.openPrivate?.(params.linkURL);
    } });
    for (const item of links) if (!item.more) items.push(linkEntry(item));
    const more = links.filter((item) => item.more);
    if (more.length) items.push({ label: 'More link options', submenu: more.map(linkEntry) });
    if (links.length) items.push({ type: 'separator' });
    const images = imageItems(params, ticket.top.url);
    for (const item of images) items.push({ label: item.label, enabled: item.enabled, click: () => {
      if (this.current !== ticket || !item.enabled || !this.valid(ticket)) return;
      // The image's own tab downloads it: Shield, folder, Ask where to save and the panel apply.
      if (item.action === 'downloadImage') contents.downloadURL(params.srcURL);
      else this.backend.copyImage(contents, params.x, params.y);
    } });
    if (images.length) items.push({ type: 'separator' });
    for (const item of editItems(params)) {
      if (item.separator && items.length) items.push({ type: 'separator' });
      items.push({ label: item.label, enabled: item.enabled, click: () => {
        if (this.current !== ticket || !item.enabled || !this.valid(ticket)) return;
        this.backend.execute(contents, item.action);
      } });
    }
    this.current = ticket;
    ticket.close = this.backend.present(items, { window: this.owner, frame: params.frame,
      sourceType: params.menuSourceType, callback: () => { if (this.current === ticket) this.current = undefined; } });
  }
}
