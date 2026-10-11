"""Phase 3h: reuse deterministic fixtures over HTTPS and WSS, test integration only."""
from patchlib import apply

apply('phase3h_https', [
    ('test/fixtures/server.ts', "import http from 'node:http';", "import http from 'node:http';\nimport https from 'node:https';"),
    ('test/fixtures/server.ts', '  private readonly server: http.Server;', '  private readonly server: http.Server | https.Server;'),
    ('test/fixtures/server.ts',
     '  constructor() {\n    this.server = http.createServer((req, res) => this.handle(req, res));',
     "  constructor(private readonly tls?: { readonly key: string; readonly cert: string }) {\n    this.server = tls ? https.createServer(tls, (req, res) => this.handle(req, res)) :\n      http.createServer((req, res) => this.handle(req, res));"),
    ('test/fixtures/server.ts', '    return `http://${host}.localhost:${this.portNumber}`;',
     "    return `${this.tls ? 'https' : 'http'}://${host}.localhost:${this.portNumber}`;"),
    ('test/fixtures/server.ts', '  /** Listen dual-stack:',
     "  websocketOrigin(host: (typeof FIXTURE_HOSTS)[number]): string {\n    return this.origin(host).replace(/^http/, 'ws');\n  }\n\n  /** Listen dual-stack:"),
    ('test/fixtures/server.ts', "host: '::', ipv6Only: false", "host: this.tls ? '127.0.0.1' : '::', ipv6Only: false"),
    ('test/fixtures/server.ts', "new WebSocket('ws://ads.localhost:${s.port}/ws?t=${t}')", "new WebSocket('${s.websocketOrigin('ads')}/ws?t=${t}')"),
    ('test/fixtures/server.ts', "new WebSocket('ws://cdn.localhost:${s.port}/ws?t=${t}')", "new WebSocket('${s.websocketOrigin('cdn')}/ws?t=${t}')"),
    ('test/fixtures/server.ts', "new WebSocket('ws://cdn.localhost:${s.port}/tp-ws?t=${t}')", "new WebSocket('${s.websocketOrigin('cdn')}/tp-ws?t=${t}')"),
    ('test/fixtures/server.ts', "new WebSocket('ws://cdn.localhost:${s.port}/tp-ws?t=${t}fp')", "new WebSocket('${s.websocketOrigin('cdn')}/tp-ws?t=${t}fp')"),
    ('package.json', '    "test:inspector": "electron out/test/inspector/run.js",',
     '    "test:inspector": "electron out/test/inspector/run.js",\n    "test:https": "electron out/test/https/run.js",'),
    ('package.json', 'npm run test:inspector && npm run test:instance"',
     'npm run test:inspector && npm run test:https && npm run test:instance"'),
])
