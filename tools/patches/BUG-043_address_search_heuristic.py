"""BUG-043: bare words with a dot (3.14, node.js, index.html) are searches, not hosts.

URL parsing reads `3.14` as IPv4 shorthand 3.0.0.14, and `node.js` became a request
for a host that cannot exist. A bare host now opens only when it is an IP address,
`localhost`/`*.localhost`, has a known public suffix (tldts, ICANN or private), or a
port/path makes the address explicit (`router.lan/`). Everything else is searched.
"""
from patchlib import apply

ADDRESS = 'src/main/address.ts'
TEST = 'test/unit/browser.test.ts'

apply('BUG-043 address search heuristic', [
    (ADDRESS, "import type { SearchProvider } from '../shared/browser';\n",
     "import { parse } from 'tldts';\n"
     "import type { SearchProvider } from '../shared/browser';\n"),
    (ADDRESS, '/** No suggestion traffic: this function is used only on submission. */\n',
     '/** `host[:port][/path?#]` typed without a scheme. */\n'
     'const BARE_ADDRESS = /^(localhost|\\[[\\da-f:]+\\]|[\\w\\p{L}-]+(?:\\.[\\w\\p{L}-]+)+)(:\\d+)?([/?#].*)?$/iu;\n'
     '\n'
     '/**\n'
     ' * A bare host opens as a website when it is an IP address, `localhost`, or has a known\n'
     ' * public suffix. Other names (`node.js`, `index.html`) are searches unless a port or\n'
     ' * path makes the address explicit, as in `router.lan/`.\n'
     ' */\n'
     'function namesWebsite(hostname: string, explicit: boolean): boolean {\n'
     "  if (hostname.startsWith('[') || hostname === 'localhost' || hostname.endsWith('.localhost')) return true;\n"
     '  const info = parse(hostname, { allowPrivateDomains: true });\n'
     '  return info.isIp === true || info.isIcann === true || info.isPrivate === true || explicit;\n'
     '}\n'
     '\n'
     '/** No suggestion traffic: this function is used only on submission. */\n'),
    (ADDRESS,
     '  const explicitWeb = /^https?:\\/\\//i.test(text);\n'
     "  const hostLike = !/\\s/.test(text) && /^(?:localhost|\\[[\\da-f:]+\\]|[\\w\\p{L}-]+(?:\\.[\\w\\p{L}-]+)+)(?::\\d+)?(?:[/?#]|$)/iu.test(text);\n"
     '  if (explicitWeb || hostLike) {\n'
     '    let url: URL;\n'
     '    try { url = new URL(explicitWeb ? text : `https://${text}`); }\n'
     "    catch { throw new Error('Invalid web address.'); }\n"
     "    if (requiresSeparateNetwork(url.hostname)) throw new Error('.onion and .i2p addresses require a separate network/browser.');\n"
     "    if (url.username || url.password) throw new Error('Addresses containing credentials are not supported.');\n"
     '    return url.href;\n'
     '  }\n',
     '  const explicitWeb = /^https?:\\/\\//i.test(text);\n'
     '  const bare = !explicitWeb && !/\\s/.test(text) ? BARE_ADDRESS.exec(text) : null;\n'
     '  // A number such as `3.14` is a search: URL parsing would read it as IPv4 shorthand (3.0.0.14).\n'
     "  const number = bare !== null && /^[\\d.]+$/.test(bare[1]!) && parse(bare[1]!).isIp !== true;\n"
     '  if (explicitWeb || bare && !number) {\n'
     '    let url: URL;\n'
     '    try { url = new URL(explicitWeb ? text : `https://${text}`); }\n'
     "    catch { throw new Error('Invalid web address.'); }\n"
     "    if (requiresSeparateNetwork(url.hostname)) throw new Error('.onion and .i2p addresses require a separate network/browser.');\n"
     "    if (url.username || url.password) throw new Error('Addresses containing credentials are not supported.');\n"
     '    if (explicitWeb || namesWebsite(url.hostname, bare![2] !== undefined || bare![3] !== undefined)) return url.href;\n'
     '  }\n'),
    (TEST,
     "test('special networks and unsupported schemes never become clear-web navigation or search', () => {\n",
     "test('BUG-043: bare dotted words and numbers are searched; real hosts, IPs and explicit addresses open', () => {\n"
     "  for (const input of ['3.14', '1.5', '1.2.3', 'node.js', 'index.html', 'e.g', 'router.lan', 'nas.local'])\n"
     "    assert.equal(new URL(resolveAddress(input, 'duckduckgo')).searchParams.get('q'), input, input);\n"
     "  for (const [input, url] of [['example.com', 'https://example.com/'], ['news.bbc.co.uk', 'https://news.bbc.co.uk/'],\n"
     "    ['user.github.io', 'https://user.github.io/'], ['foo.zip', 'https://foo.zip/'], ['b\\u00fccher.de', 'https://xn--bcher-kva.de/'],\n"
     "    ['127.0.0.1', 'https://127.0.0.1/'], ['192.168.1.1:8080', 'https://192.168.1.1:8080/'], ['[::1]', 'https://[::1]/'],\n"
     "    ['localhost', 'https://localhost/'], ['site.localhost:8123', 'https://site.localhost:8123/'],\n"
     "    ['router.lan/', 'https://router.lan/'], ['nas.local:5000', 'https://nas.local:5000/'], ['http://node.js/', 'http://node.js/']] as const)\n"
     "    assert.equal(resolveAddress(input, 'duckduckgo'), url, input);\n"
     "  for (const input of ['3.14.onion', 'node.onion'])\n"
     "    assert.throws(() => resolveAddress(input, 'duckduckgo'), Error, input);\n"
     "});\n"
     "\n"
     "test('special networks and unsupported schemes never become clear-web navigation or search', () => {\n"),
])
