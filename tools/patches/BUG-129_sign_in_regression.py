"""BUG-129 regression scaffolding (applied before the fix, so the new suite fails first).

The loopback fixture gains a stand-in sign-in page (cdn/signin.html, with a blocked ad
script, a same-site image from another host and a generic cosmetic target) and an
ordinary-site redirect into it (site/to-signin, as Gmail sends signed-out visitors), a
redirect back out (cdn/leave-signin, as a finished sign-in returns to YouTube) and a
redirect loop across the boundary (site/loop <-> cdn/loop).
`npm run test:sign-in` runs the new Electron suite and joins `npm test` after
`test:router-login`. Google is never contacted.
New files (written directly): test/sign-in-identity/run.ts, test/unit/sign-in-identity.test.ts.
"""
from patchlib import apply

apply('BUG-129_sign_in_regression', [
    ('test/fixtures/server.ts',
     "  'cdn/page-tools-frame.html': () => '<!doctype html><p>horizon</p>',\n",
     "  'cdn/page-tools-frame.html': () => '<!doctype html><p>horizon</p>',\n"
     "  // BUG-129: stand-in for accounts.google.com (the sign-in suite maps cdn.localhost to a sign-in host).\n"
     "  'cdn/signin.html': (s, t) => `<!doctype html><meta charset=\"utf-8\"><title>Sign-in fixture</title>\n"
     "<script src=\"${s.origin('ads')}/ad.js?t=${t}\"></script>\n"
     "<img id=\"ok\" src=\"${s.origin('site')}/ok.png?t=${t}\"><div class=\"sponsored\">sponsored</div>\n"
     "<form id=\"identifier\"><input name=\"identifier\" autocomplete=\"off\"></form>`,\n"),
    ('test/fixtures/server.ts',
     "      case 'cdn/redirect':\n",
     "      case 'site/to-signin':\n"
     "        // BUG-129: an ordinary page redirecting into the sign-in host (Gmail sends signed-out visitors there).\n"
     "        res.writeHead(302, { location: `${this.origin('cdn')}/signin.html?t=${token}`, 'cache-control': 'no-store' });\n"
     "        res.end();\n"
     "        return;\n"
     "      case 'cdn/leave-signin':\n"
     "        // BUG-129: the sign-in host redirecting back out, as a finished sign-in returns to YouTube.\n"
     "        res.writeHead(302, { location: `${this.origin('site')}/basic.html?t=${token}`, 'cache-control': 'no-store' });\n"
     "        res.end();\n"
     "        return;\n"
     "      case 'site/loop': case 'cdn/loop':\n"
     "        // BUG-129: a redirect loop across the sign-in boundary must still end.\n"
     "        res.writeHead(302, { location: `${this.origin(host === 'site' ? 'cdn' : 'site')}/loop?t=${token}`, 'cache-control': 'no-store' });\n"
     "        res.end();\n"
     "        return;\n"
     "      case 'cdn/redirect':\n"),
    ('package.json',
     '    "test:router-login": "electron out/test/router-login/run.js",\n',
     '    "test:router-login": "electron out/test/router-login/run.js",\n'
     '    "test:sign-in": "electron out/test/sign-in-identity/run.js",\n'),
    ('package.json',
     'npm run test:router-login && npm run test:instance',
     'npm run test:router-login && npm run test:sign-in && npm run test:instance'),
])
