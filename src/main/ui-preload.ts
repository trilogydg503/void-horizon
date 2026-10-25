import { contextBridge, ipcRenderer } from 'electron';
import type { BrowserBridge, BrowserCommand, BrowserState } from '../shared/browser';

// Sandboxed preloads cannot require local modules. Keep channel literals here.
const bridge: BrowserBridge = {
  completeAddress: (input) => ipcRenderer.invoke('horizon:complete-address', input) as ReturnType<BrowserBridge['completeAddress']>,
  command: (command: BrowserCommand): Promise<BrowserState> => ipcRenderer.invoke('horizon:command', command) as Promise<BrowserState>,
  subscribe: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, state: BrowserState): void => listener(state);
    ipcRenderer.on('horizon:state', handler);
    return () => ipcRenderer.removeListener('horizon:state', handler);
  },
};
contextBridge.exposeInMainWorld('horizon', bridge);
