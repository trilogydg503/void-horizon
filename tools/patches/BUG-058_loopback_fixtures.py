"""Bind every test fixture server to loopback instead of all interfaces (BUG-058).

'::' with dual-stack listened on every IPv4/IPv6 interface, which raised the Windows
Defender Firewall prompt for electron.exe and each fixture package and exposed the
fixtures to the network during tests. test/fixtures/loopback.ts binds 127.0.0.1 and
the same port on ::1 (Chromium tries ::1 first for *.localhost; IPv4-only adds a
~300 ms fallback to every new connection, which broke fixed-delay checks).
"""
from patchlib import apply

NET_IMPORT = "import type { AddressInfo } from 'node:net';"


def imported(source):
    return (NET_IMPORT, f"{NET_IMPORT}\nimport {{ listenLoopback }} from '{source}';")


apply('BUG-058_loopback_fixtures', [
    ('test/fixtures/server.ts', NET_IMPORT,
     f"{NET_IMPORT}\nimport {{ listenLoopback }} from './loopback';"),
    ('test/fixtures/server.ts',
     '  /** Listen dual-stack: Chromium may resolve *.localhost to ::1 or 127.0.0.1. */\n'
     '  async start(): Promise<void> {\n'
     '    await new Promise<void>((resolve, reject) => {\n'
     "      this.server.once('error', reject);\n"
     "      this.server.listen({ port: 0, host: this.tls ? '127.0.0.1' : '::', ipv6Only: false }, () => resolve());\n"
     '    });\n',
     '  /**\n'
     '   * Loopback only (BUG-058). Plain HTTP serves ::1 and 127.0.0.1 because Chromium\n'
     '   * tries ::1 first for *.localhost. The TLS fixture keeps its original 127.0.0.1-only\n'
     '   * bind: with ::1 added the HTTPS suite stalled in 3 of ~20 runs (BUG-059 notes).\n'
     '   */\n'
     '  async start(): Promise<void> {\n'
     "    if (this.tls) await new Promise<void>((resolve, reject) => { this.server.once('error', reject); this.server.listen(0, '127.0.0.1', () => resolve()); });\n"
     '    else await listenLoopback(this.server);\n'),
    ('test/fixtures/youtube-player.ts', *imported('./loopback')),
    ('test/fixtures/youtube-player.ts',
     "await new Promise<void>((resolve) => this.server.listen(0, '::', resolve));",
     'await listenLoopback(this.server);'),
    ('test/fixtures/permission-server.ts', *imported('./loopback')),
    ('test/fixtures/permission-server.ts',
     "await new Promise<void>((resolve) => this.server.listen(0, '::', resolve));",
     'await listenLoopback(this.server);'),
    ('test/fixtures/cookie-server.ts', *imported('./loopback')),
    ('test/fixtures/cookie-server.ts',
     "await new Promise<void>((resolve) => this.server.listen(0, '::', resolve));",
     'await listenLoopback(this.server);'),
    ('test/youtube/run.ts', *imported('../fixtures/loopback')),
    ('test/youtube/run.ts',
     "await new Promise<void>((resolve) => server.listen(0, '::', resolve));",
     'await listenLoopback(server);'),
    ('test/packaged/frame-cosmetics.ts', *imported('../fixtures/loopback')),
    ('test/packaged/frame-cosmetics.ts',
     "await new Promise<void>((resolve) => server.listen(0, '::', resolve));",
     'await listenLoopback(server);'),
    ('test/save-as/run.ts', *imported('../fixtures/loopback')),
    ('test/save-as/run.ts',
     "await new Promise<void>((resolve) => server.listen({ host: '::', port: 0, ipv6Only: false }, resolve));",
     'await listenLoopback(server);'),
    ('test/downloads/run.ts', *imported('../fixtures/loopback')),
    ('test/downloads/run.ts',
     "await new Promise<void>((resolve) => server.listen({ host: '::', port: 0, ipv6Only: false }, resolve));",
     'await listenLoopback(server);'),
    # Prompt-free idle listener gate in the full chain; WebRTC phase stays an explicit probe.
    ('package.json',
     '    "test:startup-cache": "node out/test/startup-cache/run.js --expect-clean",\n',
     '    "test:startup-cache": "node out/test/startup-cache/run.js --expect-clean",\n'
     '    "test:sockets": "node out/test/sockets/run.js --expect-clean",\n'
     '    "probe:sockets": "node out/test/sockets/run.js --expect-clean --webrtc",\n'),
    ('package.json',
     '&& npm run test:startup-cache && npm run test:launcher"',
     '&& npm run test:startup-cache && npm run test:sockets && npm run test:launcher"'),
])
