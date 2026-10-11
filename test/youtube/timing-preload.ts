import { contextBridge, ipcRenderer } from 'electron';
const enabled: unknown = ipcRenderer.sendSync('fixture:player-timing-policy');
if (enabled === true) {
  const toggle: unknown = contextBridge.executeInMainWorld({ func: (initial: boolean) => {
    let active = initial;
    const original = JSON.parse;
    JSON.parse = new Proxy(original, { apply(target, receiver, args: Parameters<typeof JSON.parse>): unknown {
      const value = Reflect.apply(target, receiver, args) as Record<string, unknown>;
      if (active && value && typeof value === 'object') Reflect.deleteProperty(value, 'adPlacements');
      return value;
    } });
    return (next: boolean): void => { active = next; };
  }, args: [true] });
  if (typeof toggle !== 'function') throw new Error('No private toggle returned');
  ipcRenderer.on('fixture:player-timing-state', (_event, state: boolean) => { (toggle as (enabled: boolean) => void)(state); });
}
