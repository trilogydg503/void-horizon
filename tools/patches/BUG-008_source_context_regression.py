"""Regression for BUG-008: $third-party / domain= rules must use the real request source.

Adds a no-referrer fixture page plus a first-party control frame, four test-only rules,
and a 'source-context' spike scenario asserting on server-observed requests.
Apply before BUG-008_source_context.py to observe the failures.
"""
from patchlib import apply

SERVER = 'test/fixtures/server.ts'
SPIKE = 'test/spike/run.ts'

apply('BUG-008 regression', [
    (SERVER,
     "  '##.late-ad',\n"
     "].join('\\n');\n",
     "  '##.late-ad',\n"
     "  // Source-context rules (BUG-008): judged against the requesting document, not the referrer.\n"
     "  // `^*` tolerates the fixture port between host and path.\n"
     "  '||cdn.localhost^*/tp-script.js$third-party',\n"
     "  '||cdn.localhost^*/tp-ws$third-party',\n"
     "  '||cdn.localhost^*/scoped-img.png$domain=site.localhost',\n"
     "  '||cdn.localhost^*/scoped-frame.html$subdocument,domain=site.localhost',\n"
     "].join('\\n');\n"),
    (SERVER,
     "  'cdn/frame.html': (s, t) => `<!doctype html>\n",
     "  // No referrer is sent, so only browser-derived frame/initiator context can match the rules.\n"
     "  'site/noref.html': (s, t) => `<!doctype html>\n"
     "<html><head><meta charset=\"utf-8\"><meta name=\"referrer\" content=\"no-referrer\"><title>noref</title>\n"
     "<script src=\"${s.origin('cdn')}/tp-script.js?t=${t}\"></script>\n"
     "</head><body>\n"
     "<img src=\"${s.origin('cdn')}/scoped-img.png?t=${t}\">\n"
     "<iframe src=\"${s.origin('cdn')}/scoped-frame.html?t=${t}\"></iframe>\n"
     "<iframe src=\"${s.origin('cdn')}/first-party.html?t=${t}\"></iframe>\n"
     "<script>try { new WebSocket('ws://cdn.localhost:${s.port}/tp-ws?t=${t}'); } catch (e) {}</script>\n"
     "</body></html>`,\n"
     "\n"
     "  // First-party control: the same resources requested by a cdn.localhost document must load.\n"
     "  'cdn/first-party.html': (s, t) => `<!doctype html>\n"
     "<html><head><meta charset=\"utf-8\"><meta name=\"referrer\" content=\"no-referrer\"><title>first party</title>\n"
     "<script src=\"${s.origin('cdn')}/tp-script.js?t=${t}fp\"></script>\n"
     "</head><body>\n"
     "<img src=\"${s.origin('cdn')}/scoped-img.png?t=${t}fp\">\n"
     "<script>try { new WebSocket('ws://cdn.localhost:${s.port}/tp-ws?t=${t}fp'); } catch (e) {}</script>\n"
     "</body></html>`,\n"
     "\n"
     "  'cdn/frame.html': (s, t) => `<!doctype html>\n"),
    (SPIKE,
     "async function scenarioNavigationPolicy(ctx: Context): Promise<void> {\n",
     "/** BUG-008: rule source is the requesting document (frame/initiator), not the referrer. */\n"
     "async function scenarioSourceContext(ctx: Context): Promise<void> {\n"
     "  const scenario = 'source-context';\n"
     "  const tab = ctx.tabs.createTab(ctx.normal);\n"
     "  await ctx.tabs.navigate(tab, `${ctx.server.origin('site')}/noref.html?t=srcctx`);\n"
     "  await delay(1500);\n"
     "  const seen = (token: string): string[] => ctx.server.seen(token, 'cdn').map((r) => `${r.kind}:${r.path}`);\n"
     "  const third = seen('srcctx');\n"
     "  const first = seen('srcctxfp');\n"
     "  check(scenario, 'no-referrer page loaded with its first-party control frame', third.includes('http:/first-party.html'), third.join(', '));\n"
     "  for (const blocked of ['http:/tp-script.js', 'upgrade:/tp-ws', 'http:/scoped-img.png', 'http:/scoped-frame.html']) {\n"
     "    check(scenario, `third-party/domain-scoped request never reached server: ${blocked}`, !third.includes(blocked), third.join(', '));\n"
     "  }\n"
     "  for (const allowed of ['http:/tp-script.js', 'upgrade:/tp-ws', 'http:/scoped-img.png']) {\n"
     "    check(scenario, `first-party control reached server: ${allowed}`, first.includes(allowed), first.join(', ') || 'none');\n"
     "  }\n"
     "  await ctx.tabs.closeTab(tab.id);\n"
     "}\n"
     "\n"
     "async function scenarioNavigationPolicy(ctx: Context): Promise<void> {\n"),
    (SPIKE,
     "    ['cold-load', scenarioColdLoad],\n",
     "    ['cold-load', scenarioColdLoad],\n"
     "    ['source-context', scenarioSourceContext],\n"),
])
