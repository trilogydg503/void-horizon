"""BUG-120: websites see the plain Chromium user agent (no app or Electron token).

Sets app.userAgentFallback in applyAppHardening (before app ready, so every session, private
profile and worker inherits it), records the received User-Agent in the fixture server, and adds
a shell stage that checks requests, the page, a worker and a private profile.

Run: python "tools\\patches\\BUG-120_standard_user_agent.py"  (idempotent)
"""
from patchlib import apply

HARDENING_IMPORT_OLD = "import { app, Menu } from 'electron';\n"
HARDENING_IMPORT_NEW = (
    "import { app, Menu } from 'electron';\n"
    "import { standardUserAgent } from './user-agent';\n"
)
HARDENING_DOC_OLD = (
    " * - No default application menu: its DevTools/reload accelerators would act on\n"
    " *   whichever contents has focus, including the trusted UI. The shell owns shortcuts.\n"
    " */\n"
)
HARDENING_DOC_NEW = (
    " * - No default application menu: its DevTools/reload accelerators would act on\n"
    " *   whichever contents has focus, including the trusted UI. The shell owns shortcuts.\n"
    " * - Websites see the plain Chromium user agent, without the app and Electron tokens\n"
    " *   (BUG-120, user-agent.ts). Set before any session exists, so all of them inherit it.\n"
    " */\n"
)
HARDENING_BODY_OLD = (
    "  app.enableSandbox();\n"
    "  Menu.setApplicationMenu(null);\n"
)
HARDENING_BODY_NEW = (
    "  app.enableSandbox();\n"
    "  Menu.setApplicationMenu(null);\n"
    "  app.userAgentFallback = standardUserAgent(app.userAgentFallback);\n"
)

SERVER_FIELD_OLD = (
    "  /** `performance.now()` in the server's process when the request arrived (benchmarks). */\n"
    "  readonly time: number;\n"
    "}\n"
)
SERVER_FIELD_NEW = (
    "  /** `performance.now()` in the server's process when the request arrived (benchmarks). */\n"
    "  readonly time: number;\n"
    "  /** The User-Agent header the server received (BUG-120). */\n"
    "  readonly userAgent: string | undefined;\n"
    "}\n"
)
SERVER_RECORD_OLD = (
    "      kind,\n"
    "      time: performance.now(),\n"
    "    });\n"
)
SERVER_RECORD_NEW = (
    "      kind,\n"
    "      time: performance.now(),\n"
    "      userAgent: req.headers['user-agent'],\n"
    "    });\n"
)

SHELL_IMPORT_OLD = "import { registerUiScheme, uiAsset } from '../../src/main/ui-protocol';\n"
SHELL_IMPORT_NEW = (
    "import { registerUiScheme, uiAsset } from '../../src/main/ui-protocol';\n"
    "import { isStandardUserAgent } from '../../src/main/user-agent';\n"
)
SHELL_STAGE_OLD = "    pass('UI-created navigation keeps first-request blocking, cosmetics and page isolation');\n"
SHELL_STAGE_NEW = (
    "    pass('UI-created navigation keeps first-request blocking, cosmetics and page isolation');\n"
    "\n"
    "    // BUG-120: the plain Chromium user agent everywhere a website can read it.\n"
    "    const userAgent = await evaluate<string>(first.contents, 'navigator.userAgent');\n"
    "    assert.ok(isStandardUserAgent(userAgent), userAgent);\n"
    "    assert.equal(app.userAgentFallback, userAgent);\n"
    "    const received = fixture.seen('shell').map((request) => request.userAgent);\n"
    "    assert.ok(received.length > 1 && received.every((value) => value === userAgent), JSON.stringify(received));\n"
    "    assert.equal(await evaluate(first.contents, \"new Promise((resolve) => { const w = new Worker(URL.createObjectURL(new Blob(['postMessage(navigator.userAgent)']))); w.onmessage = (e) => { resolve(e.data); w.terminate(); }; })\"), userAgent);\n"
    "    const uaPrivate = createPrivateProfile(profile.pipeline.shieldEngine);\n"
    "    assert.equal(uaPrivate.session.getUserAgent(), userAgent);\n"
    "    await disposePrivateProfile(uaPrivate);\n"
    "    pass('BUG-120: requests, pages, workers and private profiles send the plain Chromium user agent');\n"
)

# The remaining-bug runner waits for the shell suite's exact completion marker (see BUG-112 follow-up).
PLAN_OLD = "    gate('blank-popup', ['BUG-071'], 'electron', 'shell/run', [], /Shell summary: 30 PASS/),\n"
PLAN_NEW = "    gate('blank-popup', ['BUG-071'], 'electron', 'shell/run', [], /Shell summary: 31 PASS/),\n"

apply('BUG-120_standard_user_agent', [
    ('test/open-bugs/plan.ts', PLAN_OLD, PLAN_NEW),
    ('src/main/hardening.ts', HARDENING_IMPORT_OLD, HARDENING_IMPORT_NEW),
    ('src/main/hardening.ts', HARDENING_DOC_OLD, HARDENING_DOC_NEW),
    ('src/main/hardening.ts', HARDENING_BODY_OLD, HARDENING_BODY_NEW),
    ('test/fixtures/server.ts', SERVER_FIELD_OLD, SERVER_FIELD_NEW),
    ('test/fixtures/server.ts', SERVER_RECORD_OLD, SERVER_RECORD_NEW),
    ('test/shell/run.ts', SHELL_IMPORT_OLD, SHELL_IMPORT_NEW),
    ('test/shell/run.ts', SHELL_STAGE_OLD, SHELL_STAGE_NEW),
])
