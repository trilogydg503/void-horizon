"""BUG-066: HTTPS fixture checks aborted by Windows network changes.

2026-10-21 repeat loops failed 4/105 runs at different checks. Chromium network logs
showed ERR_NETWORK_CHANGED at the exact moment Windows reported
NETWORK_IP_ADDRESSES_CHANGED plus a Wi-Fi connectivity flap (recurring about every
9 minutes on the owner's PC); Chromium aborts in-flight connection attempts,
loopback included, on such changes.

The suite keeps a rolling network log (deleted when it passes) and prints request
evidence when a basic() check misses a resource. On any failure it checks the log
for a Windows network change since the last passing check: if proven, it exits 75 and
scripts/retry-on-network-change.mjs reruns the suite once, saying so. Unproven
failures, or a second proven one, fail normally. No assertion, timeout or TLS change.
"""
from patchlib import apply

RUN = 'test/https/run.ts'

IMPORT_OLD = "import { generateFixtureTls, trustFixtureCertificate } from '../fixtures/tls';\n"
IMPORT_NEW = IMPORT_OLD + "import { NetworkChangeLog } from '../fixtures/network-change';\n"

STAGE_OLD = "let stage = 'startup';\n"
STAGE_NEW = STAGE_OLD + """/** BUG-066: rolling network log; exit 75 only with proof of a Windows network change. */
let networkLog: NetworkChangeLog | undefined;
let lastPass = Date.now();
const NETWORK_CHANGE_EXIT = 75;
"""

PASS_OLD = "function pass(name: string): void { checks.push(name); console.log(`PASS [https] ${name}`); stage = name; }"
PASS_NEW = "function pass(name: string): void { checks.push(name); console.log(`PASS [https] ${name}`); stage = name; lastPass = Date.now(); }"

START_OLD = "  await app.whenReady(); installCosmeticIpc(isWebsiteTab);\n"
START_NEW = START_OLD + """  networkLog = new NetworkChangeLog(path.join(ROOT, 'test-results', `https-netlog-${process.pid}`));
  await networkLog.start();
"""

PROFILE_OLD = "  const profile = createNormalProfile(shield, 'persist:https');\n"
PROFILE_NEW = PROFILE_OLD + """  // BUG-066: every Shield decision (loopback fixture URLs only), printed only when a check fails.
  const decisions: string[] = [];
  profile.pipeline.addObserver((event) => { if (decisions.length < 2000) decisions.push(`${event.decision.action} ${event.resourceType} ${event.url}`); });
"""

ASSERT_OLD = """    for (const resource of expected)
      assert.ok(paths(token, 'cdn').includes(resource), `${token}: ${resource}`);
"""
ASSERT_NEW = """    const missing = expected.filter((resource) => !paths(token, 'cdn').includes(resource));
    if (missing.length) {
      console.error('HTTPS request evidence', JSON.stringify({
        token, missing,
        server: (['site', 'cdn', 'ads', 'tracker'] as const).map((host) => `${host}: ${server.seen(token, host).map((r) => `${r.kind}:${r.path}`).join(' ')}`),
        decisions: decisions.filter((entry) => entry.includes(`t=${token}`)),
        image: await evaluate(tab.contents, "(() => { const i = document.getElementById('ok'); return i ? { complete: i.complete, width: i.naturalWidth, src: i.currentSrc } : null; })()").catch(() => '[unavailable]'),
        resources: await evaluate(tab.contents, "performance.getEntriesByType('resource').map((e) => e.name.split('/').pop() + ' ' + Math.round(e.startTime) + '-' + Math.round(e.responseEnd))").catch(() => '[unavailable]'),
      }, null, 1));
    }
""" + ASSERT_OLD

DONE_OLD = """void run().then(() => {
  clearTimeout(timeout); fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });"""
DONE_NEW = """void run().then(async () => {
  await networkLog?.discard();
  clearTimeout(timeout); fs.mkdirSync(path.join(ROOT, 'test-results'), { recursive: true });"""

FAIL_OLD = "}).catch((error: unknown) => { console.error(`FAIL [https] ${stage}`, error); clearTimeout(timeout); app.exit(1); });"
FAIL_NEW = """}).catch(async (error: unknown) => {
  console.error(`FAIL [https] ${stage}`, error);
  const changes = await networkLog?.changesSince(lastPass).catch(() => []) ?? [];
  const kept = await networkLog?.keep().catch(() => []) ?? [];
  if (kept.length) console.error(`Network logs kept: ${kept.join(', ')}`);
  clearTimeout(timeout);
  if (changes.length) {
    console.error(`ENVIRONMENT [https] Windows reported ${changes.join(', ')} during "${stage}"; Chromium aborts in-flight requests on network changes (ERR_NETWORK_CHANGED).`);
    app.exit(NETWORK_CHANGE_EXIT); return;
  }
  app.exit(1);
});"""

SCRIPT_OLD = '"test:https": "electron out/test/https/run.js",'
SCRIPT_NEW = '"test:https": "node scripts/retry-on-network-change.mjs out/test/https/run.js",'

apply('BUG-066 network-change evidence', [
    (RUN, IMPORT_OLD, IMPORT_NEW),
    (RUN, STAGE_OLD, STAGE_NEW),
    (RUN, PASS_OLD, PASS_NEW),
    (RUN, START_OLD, START_NEW),
    (RUN, PROFILE_OLD, PROFILE_NEW),
    (RUN, ASSERT_OLD, ASSERT_NEW),
    (RUN, DONE_OLD, DONE_NEW),
    (RUN, FAIL_OLD, FAIL_NEW),
    ('package.json', SCRIPT_OLD, SCRIPT_NEW),
])
