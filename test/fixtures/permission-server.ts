/** Permission APIs on trustworthy loopback origins; no OS capabilities or owner data. */
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { listenLoopback } from './loopback';

export class PermissionServer {
  readonly seen: string[] = [];
  private readonly server = http.createServer((req, res) => {
    const u = new URL(req.url ?? '/', `http://${req.headers.host}`); this.seen.push(`${u.host}${u.pathname}`);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(`<!doctype html><title>Permission fixture</title><button id="request">Request</button><script>
      window.marker = Math.random(); window.streams = [];
      window.media = async (audio, video) => { try { const s = await navigator.mediaDevices.getUserMedia({ audio, video }); streams.push(s); return s.getTracks().map(t => t.kind).sort().join(','); } catch(e) { return e.name; } };
      window.stopMedia = () => { streams.forEach(s => s.getTracks().forEach(t => t.stop())); streams = []; };
      window.states = async () => { const o = {}; for (const name of ['camera', 'microphone', 'geolocation', 'notifications', 'clipboard-read']) { try { o[name] = (await navigator.permissions.query({ name })).state; } catch(e) { o[name] = e.name; } } return o; };
    </script>${u.pathname === '/top' ? `<iframe id="embedded" src="${this.origin('cdn')}/frame" allow="camera; microphone; geolocation; clipboard-read"></iframe><iframe id="opaque" sandbox="allow-scripts" src="${this.origin('tracker')}/frame" allow="camera; microphone; geolocation"></iframe>` : ''}`);
  });
  private port = 0;
  origin(host: 'site' | 'cdn' | 'tracker'): string { return `http://${host}.localhost:${this.port}`; }
  async start(): Promise<void> { await listenLoopback(this.server); this.port = (this.server.address() as AddressInfo).port; }
  async stop(): Promise<void> { this.server.closeAllConnections(); await new Promise<void>((resolve) => this.server.close(() => resolve())); }
}
