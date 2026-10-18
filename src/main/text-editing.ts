import { Menu, type BaseWindow, type ContextMenuParams, type Input, type MenuItemConstructorOptions, type PopupOptions, type WebContents, type WebFrameMain } from 'electron';
import { editItems, editShortcut, type EditAction } from './text-edit-policy';

/** Main-process-only seams. No IPC command, page bridge, clipboard polling or text logging. */
export interface TextEditingBackend {
  execute(contents: WebContents, action: EditAction): void;
  present(items: MenuItemConstructorOptions[], options: PopupOptions): () => void;
}
const nativeBackend: TextEditingBackend = {
  execute: (contents, action) => { contents[action](); },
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
    private readonly privateWindow: boolean, private readonly backend: TextEditingBackend = nativeBackend) {
    owner.once('closed', () => this.dispose());
  }
  attach(contents: WebContents): void {
    if (this.disposed || this.attachments.has(contents)) return;
    const input = (event: Electron.Event, value: Input): void => {
      const action = editShortcut(value);
      if (!action || !this.available(contents)) return;
      // Prevent Chromium's duplicate/default clipboard path, including in tests.
      const frame = contents.focusedFrame;
      event.preventDefault(); this.dismiss();
      if (this.available(contents) && contents.focusedFrame === frame) this.backend.execute(contents, action);
    };
    const context = (_event: Electron.Event, params: ContextMenuParams): void => this.context(contents, params);
    const invalidate = (): void => { if (this.current?.contents === contents) this.dismiss(); };
    const detach = (): void => {
      invalidate(); contents.off('before-input-event', input); contents.off('context-menu', context);
      contents.off('did-start-navigation', invalidate); contents.off('render-process-gone', invalidate);
      contents.off('destroyed', detach); this.attachments.delete(contents);
    };
    contents.on('before-input-event', input); contents.on('context-menu', context);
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
