"""Phase 3g: measured performance benchmark (fixture routes, arrival times, npm scripts)."""
from patchlib import already_applied, apply

already_applied('phase3g_performance', [
    ('test/fixtures/server.ts', "import { perfFrame, perfPage } from './perf-page';"),
    ('package.json', '"bench:runtime": "electron out/test/perf/run.js"'),
])

apply('phase3g_performance', [
    ('test/fixtures/server.ts', "import { mediaLifecyclePage } from './media-page';",
     "import { mediaLifecyclePage } from './media-page';\nimport { perfFrame, perfPage } from './perf-page';"),
    ('test/fixtures/server.ts', "  readonly kind: 'http' | 'upgrade';\n}",
     "  readonly kind: 'http' | 'upgrade';\n  /** `performance.now()` in the server's process when the request arrived (benchmarks). */\n  readonly time: number;\n}"),
    ('test/fixtures/server.ts', '      kind,\n    });',
     '      kind,\n      time: performance.now(),\n    });'),
    ('test/fixtures/server.ts', "  'site/media-embed.html':",
     "  'site/perf.html': (s, t) => perfPage(s.origin('cdn'), s.origin('site'), t),\n  'cdn/perf-frame.html': (s, t) => perfFrame(s.origin('cdn'), t),\n  'site/media-embed.html':"),
    ('package.json', '    "test:inspector": "electron out/test/inspector/run.js",',
     '    "test:inspector": "electron out/test/inspector/run.js",\n    "bench:runtime": "electron out/test/perf/run.js",\n    "bench:startup": "node out/test/perf/startup.js",\n    "bench": "npm run build && npm run bench:runtime && npm run bench:startup",'),
])
