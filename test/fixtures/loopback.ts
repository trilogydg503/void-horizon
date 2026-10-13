/**
 * Loopback-only listening for test fixtures (BUG-058).
 *
 * Never bind '::' or '0.0.0.0': that listens on every interface, raises the Windows
 * Firewall prompt and exposes fixtures to the network. Chromium tries ::1 before
 * 127.0.0.1 for *.localhost and falls back only after ~300 ms, so a fixture bound to
 * one family slows every new connection. Bind 127.0.0.1, then accept the same port
 * on ::1 and hand those sockets to the same server (HTTP and WebSocket upgrade).
 * The TLS FixtureServer does not use this; see its start() and BUG-059.
 */
import net from 'node:net';

export async function listenLoopback(server: net.Server): Promise<number> {
  for (let attempt = 1; ; attempt += 1) {
    await listen(server, 0, '127.0.0.1');
    const port = (server.address() as net.AddressInfo).port;
    const companion = net.createServer((socket) => server.emit('connection', socket));
    try {
      await listen(companion, port, '::1');
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      // No IPv6 loopback on this machine: Chromium cannot try ::1 either.
      if (code === 'EADDRNOTAVAIL' || code === 'EAFNOSUPPORT') return port;
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (code !== 'EADDRINUSE' || attempt >= 5) throw error;
      continue;
    }
    companion.unref();
    server.once('close', () => companion.close());
    return port;
  }
}

function listen(server: net.Server, port: number, host: '127.0.0.1' | '::1'): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => { server.off('error', reject); resolve(); });
  });
}
