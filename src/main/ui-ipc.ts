import { ipcMain, type WebContents, type IpcMainInvokeEvent } from 'electron';
import { COMMAND_CHANNEL, UI_URL, parseCommand, type BrowserCommand, type BrowserState } from '../shared/browser';

const owners = new Map<WebContents, (command: BrowserCommand) => Promise<BrowserState>>();
let installed = false;

export function trustedUiSender(event: Pick<IpcMainInvokeEvent, 'sender' | 'senderFrame'>): boolean {
  return owners.has(event.sender) && !event.sender.isDestroyed()
    && event.senderFrame === event.sender.mainFrame && event.senderFrame.url === UI_URL;
}

export function registerUiOwner(contents: WebContents, handler: (command: BrowserCommand) => Promise<BrowserState>): () => void {
  if (!installed) {
    ipcMain.handle(COMMAND_CHANNEL, async (event, payload: unknown) => {
      if (!trustedUiSender(event)) throw new Error('Untrusted browser command sender');
      return owners.get(event.sender)!(parseCommand(payload));
    });
    installed = true;
  }
  owners.set(contents, handler);
  return () => { owners.delete(contents); };
}
