import { ipcMain, type WebContents, type IpcMainInvokeEvent } from 'electron';
import { COMMAND_CHANNEL, COMPLETION_CHANNEL, UI_URL, parseCommand, type AddressCompletion, type BrowserCommand, type BrowserState } from '../shared/browser';

const owners = new Map<WebContents, { command: (command: BrowserCommand) => Promise<BrowserState>; complete: (input: string) => AddressCompletion | null }>();
let installed = false;

export function trustedUiSender(event: Pick<IpcMainInvokeEvent, 'sender' | 'senderFrame'>): boolean {
  return owners.has(event.sender) && !event.sender.isDestroyed()
    && event.senderFrame === event.sender.mainFrame && event.senderFrame.url === UI_URL;
}

export function registerUiOwner(contents: WebContents, handler: (command: BrowserCommand) => Promise<BrowserState>, complete: (input: string) => AddressCompletion | null = () => null): () => void {
  if (!installed) {
    ipcMain.handle(COMMAND_CHANNEL, async (event, payload: unknown) => {
      if (!trustedUiSender(event)) throw new Error('Untrusted browser command sender');
      return owners.get(event.sender)!.command(parseCommand(payload));
    });
    ipcMain.handle(COMPLETION_CHANNEL, (event, input: unknown) => {
      if (!trustedUiSender(event)) throw new Error('Untrusted address completion sender');
      if (typeof input !== 'string' || input.length > 2048 || /[\p{Cc}\p{Cf}]/u.test(input)) throw new Error('Invalid address completion input');
      return owners.get(event.sender)!.complete(input);
    });
    installed = true;
  }
  owners.set(contents, { command: handler, complete });
  return () => { owners.delete(contents); };
}
