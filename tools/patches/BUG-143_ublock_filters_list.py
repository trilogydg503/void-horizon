"""BUG-143 part 2: bundle and update uBlock Origin's "uBlock filters" list (owner decision 2026-11-28).

Edits existing files only; new files (src/main/shield/list-format.ts, the list, its licence text,
tests) are separate. The list itself is written by tools/update_baseline.py after this patch.

Run from the repository root:  python "tools\\patches\\BUG-143_ublock_filters_list.py"
Idempotent: an already-applied hunk is detected and skipped. Any anchor whose count is wrong
aborts the whole run before anything is written.
"""

from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

# (file, anchor, replacement, applied-marker). The marker is a string present only after the hunk.
HUNKS: list[tuple[str, str, str, str]] = [
    # --- Maintainer tool: per-list licence and header format, uBlock list, licence text file. ---
    (
        "tools/update_baseline.py",
        "LICENSE = 'GPL-3.0-or-later OR CC-BY-SA-3.0 (or later), at the user\\'s option'\n"
        "ATTRIBUTION = 'The EasyList authors (https://easylist.to/)'\n"
        "LICENSE_URL = 'https://easylist.to/pages/licence.html'\n"
        "LISTS = [\n"
        "    {'name': 'easylist', 'title': 'EasyList', 'url': 'https://easylist.to/easylist/easylist.txt'},\n"
        "    {'name': 'easyprivacy', 'title': 'EasyPrivacy', 'url': 'https://easylist.to/easylist/easyprivacy.txt'},\n"
        "    {'name': 'fanboy-annoyance', 'title': \"Fanboy's Annoyance List\", 'url': 'https://easylist.to/easylist/fanboy-annoyance.txt', 'mode': 'strict'},\n"
        "]\n",
        "EASYLIST = {\n"
        "    'license': 'GPL-3.0-or-later OR CC-BY-SA-3.0 (or later), at the user\\'s option',\n"
        "    'licenseUrl': 'https://easylist.to/pages/licence.html',\n"
        "    'attribution': 'The EasyList authors (https://easylist.to/)',\n"
        "}\n"
        "# BUG-143 (owner decision 2026-11-28): uBlock filters for its scriptlet rules, Balanced and Strict.\n"
        "# Shipped unmodified as its own file, with the GPL text it is published under.\n"
        "UBLOCK = {\n"
        "    'license': 'GPL-3.0',\n"
        "    'licenseUrl': 'https://github.com/uBlockOrigin/uAssets/blob/master/LICENSE',\n"
        "    'attribution': 'The uBlock Origin uAssets contributors (https://github.com/uBlockOrigin/uAssets)',\n"
        "    'format': 'ublock',\n"
        "    'licenseFile': 'ublock-filters-LICENSE.txt',\n"
        "    'licenseSource': 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/LICENSE',\n"
        "}\n"
        "LISTS = [\n"
        "    {'name': 'easylist', 'title': 'EasyList', 'url': 'https://easylist.to/easylist/easylist.txt', **EASYLIST},\n"
        "    {'name': 'easyprivacy', 'title': 'EasyPrivacy', 'url': 'https://easylist.to/easylist/easyprivacy.txt', **EASYLIST},\n"
        "    {'name': 'fanboy-annoyance', 'title': \"Fanboy's Annoyance List\", 'url': 'https://easylist.to/easylist/fanboy-annoyance.txt', 'mode': 'strict', **EASYLIST},\n"
        "    {'name': 'ublock-filters', 'title': 'uBlock filters', 'url': 'https://ublockorigin.github.io/uAssets/filters/filters.min.txt', **UBLOCK},\n"
        "]\n"
        "MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']\n",
        "'name': 'ublock-filters'",
    ),
    (
        "tools/update_baseline.py",
        "def validate(spec, data):\n"
        "    text = data.decode('utf-8')\n"
        "    if not text.startswith('[Adblock Plus'):\n"
        "        raise ValueError(f\"{spec['name']}: missing Adblock Plus header\")\n"
        "    title = header(text, 'Title')\n"
        "    if title != spec['title']:\n"
        "        raise ValueError(f\"{spec['name']}: unexpected title {title!r}\")\n"
        "    version = header(text, 'Version')\n"
        "    if version is None or not re.fullmatch(r'\\d{12}', version):\n"
        "        raise ValueError(f\"{spec['name']}: missing or malformed version {version!r}\")\n",
        "def list_version(text, list_format):\n"
        "    \"\"\"Same rule as src/main/shield/list-format.ts: `! Version:`; uBlock only: else `! Last modified:` in UTC.\"\"\"\n"
        "    version = header(text, 'Version')\n"
        "    if version is not None or list_format != 'ublock':\n"
        "        return version if version is not None and re.fullmatch(r'\\d{12}', version) else None\n"
        "    modified = header(text, 'Last modified') or ''\n"
        "    match = re.fullmatch(r'(?:[A-Z][a-z]{2}, )?(\\d{1,2}) ([A-Z][a-z]{2}) (\\d{4}) (\\d{2}):(\\d{2})(?::\\d{2})? (?:\\+0000|UTC|GMT)', modified)\n"
        "    if match is None or match.group(2) not in MONTHS:\n"
        "        return None\n"
        "    day, month, year, hour, minute = match.groups()\n"
        "    return f'{year}{MONTHS.index(month) + 1:02d}{int(day):02d}{hour}{minute}'\n"
        "\n"
        "\n"
        "def validate(spec, data):\n"
        "    text = data.decode('utf-8')\n"
        "    expected_start = '! Title: ' if spec.get('format') == 'ublock' else '[Adblock Plus'\n"
        "    if not text.startswith(expected_start):\n"
        "        raise ValueError(f\"{spec['name']}: missing {expected_start!r} header\")\n"
        "    title = header(text, 'Title')\n"
        "    if title != spec['title']:\n"
        "        raise ValueError(f\"{spec['name']}: unexpected title {title!r}\")\n"
        "    version = list_version(text, spec.get('format'))\n"
        "    if version is None:\n"
        "        raise ValueError(f\"{spec['name']}: missing or malformed version\")\n",
        "def list_version(text, list_format):",
    ),
    (
        "tools/update_baseline.py",
        "        'license': LICENSE,\n"
        "        'licenseUrl': LICENSE_URL,\n"
        "        'attribution': ATTRIBUTION,\n"
        "    }\n",
        "        'license': spec['license'],\n"
        "        'licenseUrl': spec['licenseUrl'],\n"
        "        'attribution': spec['attribution'],\n"
        "        **({'licenseFile': spec['licenseFile']} if 'licenseFile' in spec else {}),\n"
        "    }\n",
        "'license': spec['license'],",
    ),
    (
        "tools/update_baseline.py",
        "        data = fetch(spec['url'])\n"
        "        downloaded.append((validate(spec, data), data))\n"
        "        print(f\"validated {spec['title']}: {len(data)} bytes\")\n"
        "    OUT.mkdir(parents=True, exist_ok=True)\n"
        "    for entry, data in downloaded:\n"
        "        write_atomic(OUT / entry['file'], data)\n",
        "        data = fetch(spec['url'])\n"
        "        entry = validate(spec, data)\n"
        "        print(f\"validated {spec['title']}: {len(data)} bytes\")\n"
        "        if 'licenseFile' in spec:\n"
        "            notice = fetch(spec['licenseSource'])\n"
        "            head = notice[:400].decode('utf-8', 'replace')\n"
        "            if 'GNU GENERAL PUBLIC LICENSE' not in head or 'Version 3' not in head:\n"
        "                raise ValueError(f\"{spec['name']}: licence text is not the GPL version 3\")\n"
        "            entry['licenseSha256'] = hashlib.sha256(notice).hexdigest()\n"
        "            licences.append((spec['licenseFile'], notice))\n"
        "        downloaded.append((entry, data))\n"
        "    OUT.mkdir(parents=True, exist_ok=True)\n"
        "    for entry, data in downloaded:\n"
        "        write_atomic(OUT / entry['file'], data)\n"
        "    for file, notice in licences:\n"
        "        write_atomic(OUT / file, notice)\n",
        "for file, notice in licences:",
    ),
    (
        "tools/update_baseline.py",
        "                if hashlib.sha256(data).hexdigest() != entry['sha256']:\n"
        "                    raise ValueError('Existing baseline is corrupt; refusing partial refresh')\n",
        "                if hashlib.sha256(data).hexdigest() != entry['sha256']:\n"
        "                    raise ValueError('Existing baseline is corrupt; refusing partial refresh')\n"
        "                if 'licenseFile' in entry:\n"
        "                    notice = (OUT / entry['licenseFile']).read_bytes()\n"
        "                    if entry.get('licenseFile') != spec.get('licenseFile') or hashlib.sha256(notice).hexdigest() != entry.get('licenseSha256'):\n"
        "                        raise ValueError('Existing licence text is missing or modified; refusing partial refresh')\n",
        "Existing licence text is missing or modified",
    ),
    (
        "tools/update_baseline.py",
        "    downloaded = []\n    previous = {}\n",
        "    downloaded = []\n    licences = []\n    previous = {}\n",
        "    licences = []\n",
    ),
    # --- App: header formats in one place. ---
    (
        "src/main/shield/baseline.ts",
        "import type { FilterListSource } from './shield';\n",
        "import { isFilterListText } from './list-format';\n"
        "import type { FilterListSource } from './shield';\n",
        "import { isFilterListText } from './list-format';",
    ),
    (
        "src/main/shield/baseline.ts",
        "      if (!content.startsWith('[Adblock Plus')) throw new Error(`${title}: not an Adblock Plus filter list`);\n",
        "      if (!isFilterListText(content)) throw new Error(`${title}: not a filter list`);\n",
        "if (!isFilterListText(content))",
    ),
    (
        "src/main/shield/filter-cache.ts",
        "import { MAX_LIST_BYTES } from './baseline';\n",
        "import { MAX_LIST_BYTES } from './baseline';\n"
        "import { formatProblem, listHeader, listVersion } from './list-format';\n"
        "\n"
        "export { listHeader };\n",
        "export { listHeader };",
    ),
    (
        "src/main/shield/filter-cache.ts",
        "/** `! Key: value` from a list header. */\n"
        "export function listHeader(text: string, key: string): string | undefined {\n"
        "  const match = new RegExp(`^! ${key.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}: (.+?)\\\\r?$`, 'm').exec(text.slice(0, 8192));\n"
        "  return match?.[1]?.trim();\n"
        "}\n\n",
        "",
        "__REMOVED_LISTHEADER__",
    ),
    (
        "src/main/shield/filter-cache.ts",
        "    if (!text.startsWith('[Adblock Plus') || listHeader(text, 'Title') !== bundled.title || listHeader(text, 'Version') !== entry.version)\n",
        "    if (formatProblem(text, bundled.text) !== undefined || listHeader(text, 'Title') !== bundled.title || listVersion(text) !== entry.version)\n",
        "listVersion(text) !== entry.version",
    ),
    # --- Updater: per-list approved hosts; redirects stay on the list's own host. ---
    (
        "src/main/shield/filter-updates.ts",
        " * - Only the approved sources recorded in the bundled PROVENANCE.json, over HTTPS on\n"
        " *   `easylist.to`. Redirects are followed one hop at a time and only to HTTPS on the\n"
        " *   same host (at most 3). No subscriptions named inside list metadata are fetched.\n",
        " * - Only the approved sources recorded in the bundled PROVENANCE.json, over HTTPS on\n"
        " *   `easylist.to` or (uBlock filters, BUG-143) `ublockorigin.github.io`. Redirects are followed\n"
        " *   one hop at a time and only to HTTPS on the list's own host (at most 3). No subscriptions\n"
        " *   named inside list metadata are fetched (uBlock's `!#include` is already merged upstream).\n",
        "`ublockorigin.github.io`. Redirects",
    ),
    (
        "src/main/shield/filter-updates.ts",
        "import { BUNDLED_MANIFEST, type FilterCache, listHeader, type ListRecord, type Manifest, manifestFor } from './filter-cache';\n",
        "import { BUNDLED_MANIFEST, type FilterCache, listHeader, type ListRecord, type Manifest, manifestFor } from './filter-cache';\n"
        "import { formatProblem, listVersion } from './list-format';\n",
        "import { formatProblem, listVersion } from './list-format';",
    ),
    (
        "src/main/shield/filter-updates.ts",
        "export const APPROVED_HOST = 'easylist.to';\n",
        "/** List hosts the updater may fetch from; each list stays on its own recorded host. */\n"
        "export const APPROVED_HOSTS: ReadonlySet<string> = new Set(['easylist.to', 'ublockorigin.github.io']);\n",
        "export const APPROVED_HOSTS",
    ),
    (
        "src/main/shield/filter-updates.ts",
        "/** An approved list URL: HTTPS, the approved host, default port, no credentials. */\n"
        "export function approvedListUrl(raw: string): URL {\n",
        "/** An approved list URL: HTTPS, an approved host (and `host` when given), default port, no credentials. */\n"
        "export function approvedListUrl(raw: string, host?: string): URL {\n",
        "export function approvedListUrl(raw: string, host?: string)",
    ),
    (
        "src/main/shield/filter-updates.ts",
        "  if (url.protocol !== 'https:' || url.hostname !== APPROVED_HOST || url.port !== '' || url.username !== '' || url.password !== '')\n",
        "  if (url.protocol !== 'https:' || !APPROVED_HOSTS.has(url.hostname) || (host !== undefined && url.hostname !== host) ||\n"
        "      url.port !== '' || url.username !== '' || url.password !== '')\n",
        "!APPROVED_HOSTS.has(url.hostname)",
    ),
    (
        "src/main/shield/filter-updates.ts",
        "    this.set({ status: 'checking', operation: 'check', detail: `Checking ${APPROVED_HOST} for newer lists…` });\n",
        "    const hosts = [...new Set(this.records.filter((record) => !this.disabled.includes(record.name)).map((record) => new URL(record.url).hostname))];\n"
        "    this.set({ status: 'checking', operation: 'check', detail: `Checking ${hosts.join(' and ')} for newer lists…` });\n",
        "Checking ${hosts.join(' and ')}",
    ),
    (
        "src/main/shield/filter-updates.ts",
        "        const version = listHeader(text, 'Version')!;\n",
        "        const version = listVersion(text)!;\n",
        "const version = listVersion(text)!;",
    ),
    (
        "src/main/shield/filter-updates.ts",
        "    if (!text.startsWith('[Adblock Plus')) throw new UpdateError(`${record.title}: not an Adblock Plus filter list`);\n",
        "    const problem = formatProblem(text, record.text);\n"
        "    if (problem !== undefined) throw new UpdateError(`${record.title}: ${problem}`);\n",
        "const problem = formatProblem(text, record.text);",
    ),
    (
        "src/main/shield/filter-updates.ts",
        "    const version = listHeader(text, 'Version');\n"
        "    if (version === undefined || !/^\\d{12}$/.test(version)) throw new UpdateError(`${record.title}: missing or malformed version`);\n",
        "    const version = listVersion(text);\n"
        "    if (version === undefined) throw new UpdateError(`${record.title}: missing or malformed version`);\n",
        "    const version = listVersion(text);\n    if (version === undefined)",
    ),
    (
        "src/main/shield/filter-updates.ts",
        "        try { url = approvedListUrl(target.href); } catch {",
        "        try { url = approvedListUrl(target.href, start.hostname); } catch {",
        "approvedListUrl(target.href, start.hostname)",
    ),
    # --- Engines: uBlock's !#if blocks, evaluated for Chromium on every engine. ---
    (
        "src/main/shield/engine-options.ts",
        "  /** BUG-142: keep procedural rules (`#?#`, `:has-text`, ...); hide-only, applied by `procedural-preload.ts`. */\n"
        "  loadExtendedSelectors: true,\n"
        "} as const;\n",
        "  /** BUG-142: keep procedural rules (`#?#`, `:has-text`, ...); hide-only, applied by `procedural-preload.ts`. */\n"
        "  loadExtendedSelectors: true,\n"
        "  /** BUG-143: honour `!#if` blocks (uBlock filters) with `SHIELD_ENV`; the EasyList family has none. */\n"
        "  loadPreprocessors: true,\n"
        "} as const;\n"
        "\n"
        "/**\n"
        " * BUG-143: the `!#if` environment. VOID HORIZON is Chromium on the desktop and is not uBlock\n"
        " * Origin (Lite): no HTML filtering, no Safari/Firefox/mobile rules. Unknown names read false.\n"
        " * Applied after every parse and deserialize (`HorizonShield`), since the env is not serialized.\n"
        " */\n"
        "export const SHIELD_ENV: ReadonlyArray<readonly [string, boolean]> = Object.freeze([\n"
        "  ['env_chromium', true], ['env_firefox', false], ['env_safari', false], ['env_mobile', false],\n"
        "  ['cap_html_filtering', false], ['cap_ipaddress', false], ['ext_ubol', false],\n"
        "]);\n",
        "export const SHIELD_ENV",
    ),
    (
        "src/main/shield/engine-options.ts",
        "  enableMutationObserver: false,\n  loadCSPFilters: false,\n} as const;\n",
        "  enableMutationObserver: false,\n  loadCSPFilters: false,\n"
        "  /** BUG-143: `popupFilterText` keeps `!#if` lines, so conditional `$popup` rules keep their condition. */\n"
        "  loadPreprocessors: true,\n"
        "} as const;\n",
        "conditional `$popup` rules keep their condition",
    ),
    (
        "src/main/shield/shield.ts",
        "import { ENGINE_OPTIONS, POPUP_ENGINE_OPTIONS, type ParsedEngine } from './engine-options';\n",
        "import { ENGINE_OPTIONS, POPUP_ENGINE_OPTIONS, SHIELD_ENV, type ParsedEngine } from './engine-options';\n",
        "POPUP_ENGINE_OPTIONS, SHIELD_ENV,",
    ),
    (
        "src/main/shield/shield.ts",
        "    /** BUG-141: the lists' `$popup` rules, rewritten (`popup-filters.ts`). Pop-up targets only. */\n"
        "    private readonly popups: ElectronBlocker,\n"
        "  ) {}\n",
        "    /** BUG-141: the lists' `$popup` rules, rewritten (`popup-filters.ts`). Pop-up targets only. */\n"
        "    private readonly popups: ElectronBlocker,\n"
        "  ) {\n"
        "    // BUG-143: `!#if` conditions are evaluated against an environment that is not serialized.\n"
        "    const env = new Map(SHIELD_ENV);\n"
        "    engine.updateEnv(env);\n"
        "    popups.updateEnv(env);\n"
        "  }\n",
        "engine.updateEnv(env);",
    ),
    (
        "src/main/shield/popup-filters.ts",
        "  for (const line of text.split('\\n')) {\n"
        "    const rule = popupRule(line);\n"
        "    if (rule !== undefined) rules.push(rule);\n"
        "  }\n"
        "  return { text: rules.join('\\n'), count: rules.length };\n",
        "  const lines: string[] = [];\n"
        "  for (const line of text.split('\\n')) {\n"
        "    const rule = popupRule(line);\n"
        "    if (rule !== undefined) { rules.push(rule); lines.push(rule); continue; }\n"
        "    // BUG-143: keep uBlock's `!#if` structure so a conditional `$popup` rule keeps its condition.\n"
        "    const directive = line.trim();\n"
        "    if (directive.startsWith('!#if ') || directive === '!#else' || directive === '!#endif') lines.push(directive);\n"
        "  }\n"
        "  return { text: lines.join('\\n'), count: rules.length };\n",
        "keep uBlock's `!#if` structure",
    ),
    (
        "src/main/shield/list-selection.ts",
        "  'fanboy-annoyance': 'Annoyances: social widgets, popups and cookie-banner hiding',\n",
        "  'fanboy-annoyance': 'Annoyances: social widgets, popups and cookie-banner hiding',\n"
        "  'ublock-filters': 'Ads, pop-ups and site scripts (uBlock Origin)',\n",
        "'ublock-filters':",
    ),
    # --- Packaging and its gate: the GPL text named by provenance ships next to the list. ---
    (
        "scripts/package-windows.mjs",
        "  for (const list of provenance.lists) await copy(`assets/filters/${list.file}`);\n",
        "  for (const list of provenance.lists) {\n"
        "    await copy(`assets/filters/${list.file}`);\n"
        "    // BUG-143: a list published under its own licence text (uBlock filters, GPL-3.0) ships with it.\n"
        "    if (list.licenseFile !== undefined) {\n"
        "      if (!/^[a-z0-9][a-z0-9-]{0,63}-LICENSE\\.txt$/.test(list.licenseFile)) throw new Error(`Unsafe licence file name: ${list.licenseFile}`);\n"
        "      await copy(`assets/filters/${list.licenseFile}`);\n"
        "    }\n"
        "  }\n",
        "Unsafe licence file name",
    ),
    (
        "test/packaged/freshness.ts",
        "  const provenance = JSON.parse(fs.readFileSync(path.join(root, 'assets/filters/PROVENANCE.json'), 'utf8')) as { lists?: { file?: unknown }[] };\n",
        "  const provenance = JSON.parse(fs.readFileSync(path.join(root, 'assets/filters/PROVENANCE.json'), 'utf8')) as { lists?: { file?: unknown; licenseFile?: unknown }[] };\n",
        "licenseFile?: unknown",
    ),
    (
        "test/packaged/freshness.ts",
        "    files.push(`assets/filters/${list.file}`);\n",
        "    files.push(`assets/filters/${list.file}`);\n"
        "    if (list.licenseFile !== undefined) {\n"
        "      assert.ok(typeof list.licenseFile === 'string' && /^[a-z0-9][a-z0-9-]{0,63}-LICENSE\\.txt$/.test(list.licenseFile), 'Unsafe bundled licence filename');\n"
        "      files.push(`assets/filters/${list.licenseFile}`);\n"
        "    }\n",
        "Unsafe bundled licence filename",
    ),
    # --- List scripts never run anywhere in the YouTube family (BUG-128 governs YouTube). ---
    (
        "src/main/shield/scriptlets.ts",
        "export const MAX_SCRIPTLET_CALLS = 128;\n",
        "/**\n"
        " * Sites where list scriptlets never run. uBlock filters carries YouTube scriptlet rules for more\n"
        " * hosts than the two player origins; YouTube stays under the BUG-128 \"Remove YouTube video ads\"\n"
        " * setting, so no list script reaches any YouTube site. Matched as the site or a subdomain of it.\n"
        " */\n"
        "export const SCRIPTLET_EXCLUDED_SITES: readonly string[] = Object.freeze(['youtube.com', 'youtube-nocookie.com', 'youtubekids.com']);\n"
        "\n"
        "export function scriptletsExcluded(hostname: string): boolean {\n"
        "  const host = hostname.toLowerCase().replace(/\\.$/, '');\n"
        "  return SCRIPTLET_EXCLUDED_SITES.some((site) => host === site || host.endsWith(`.${site}`));\n"
        "}\n"
        "\n"
        "export const MAX_SCRIPTLET_CALLS = 128;\n",
        "export function scriptletsExcluded(",
    ),
    (
        "src/main/shield/shield.ts",
        "import { planScriptlets, type ParsedScript, type ScriptletPlan } from './scriptlets';\n",
        "import { planScriptlets, scriptletsExcluded, type ParsedScript, type ScriptletPlan } from './scriptlets';\n",
        "planScriptlets, scriptletsExcluded,",
    ),
    (
        "src/main/shield/shield.ts",
        "  scriptletsFor(url: string): ScriptletPlan {\n"
        "    const parsed = parseDomain(url);\n",
        "  scriptletsFor(url: string): ScriptletPlan {\n"
        "    const parsed = parseDomain(url);\n"
        "    if (scriptletsExcluded(parsed.hostname ?? '')) return { calls: [], unsupported: 0 };\n",
        "if (scriptletsExcluded(parsed.hostname ?? ''))",
    ),
    (
        "test/unit/scriptlets.test.ts",
        "import { canonicalScriptlet, MAX_SCRIPTLET_ARG_LENGTH, MAX_SCRIPTLET_CALLS, planScriptlets } from '../../src/main/shield/scriptlets';\n",
        "import { canonicalScriptlet, MAX_SCRIPTLET_ARG_LENGTH, MAX_SCRIPTLET_CALLS, planScriptlets, scriptletsExcluded } from '../../src/main/shield/scriptlets';\n",
        "planScriptlets, scriptletsExcluded }",
    ),
    (
        "test/unit/scriptlets.test.ts",
        "test('planScriptlets keeps implemented names once, bounds arguments and counts the rest', () => {\n",
        "test('BUG-143: list scriptlets skip the whole YouTube family and nothing that only looks like it', () => {\n"
        "  for (const host of ['youtube.com', 'www.youtube.com', 'music.youtube.com', 'TV.YouTube.com', 'www.youtube.com.', 'youtube-nocookie.com',\n"
        "    'www.youtube-nocookie.com', 'youtubekids.com', 'www.youtubekids.com']) assert.equal(scriptletsExcluded(host), true, host);\n"
        "  for (const host of ['ssyoutube.com', 'youtube.com.evil.example', 'notyoutube.com', 'youtubetomp3.cc', 'nsfwyoutube.com', 'example.com', ''])\n"
        "    assert.equal(scriptletsExcluded(host), false, host);\n"
        "});\n"
        "\n"
        "test('planScriptlets keeps implemented names once, bounds arguments and counts the rest', () => {\n",
        "list scriptlets skip the whole YouTube family",
    ),
    (
        "scripts/package-windows.mjs",
        "    filter: async (file) => (await fs.lstat(file)).isDirectory() || /\\/(NOTICE\\.md|PROVENANCE\\.json)$/.test(file.replaceAll('\\\\', '/')) });\n",
        "    filter: async (file) => (await fs.lstat(file)).isDirectory() || /\\/(NOTICE\\.md|PROVENANCE\\.json|[a-z0-9-]+-LICENSE\\.txt)$/.test(file.replaceAll('\\\\', '/')) });\n",
        "|[a-z0-9-]+-LICENSE\\.txt)$/",
    ),
    (
        "test/packaged/run.ts",
        "  pass('full dependency license texts, source archives, runtime notices and filter provenance are shipped');\n",
        "  // BUG-143: every list licence text named by provenance (uBlock filters: GPL-3.0) sits beside the notices.\n"
        "  const filterProvenance = JSON.parse(fs.readFileSync(path.join(directory, 'resources/filter-notices/PROVENANCE.json'), 'utf8')) as { lists: { licenseFile?: string }[] };\n"
        "  for (const list of filterProvenance.lists.filter((item) => item.licenseFile !== undefined))\n"
        "    assert.ok(fs.readFileSync(path.join(directory, 'resources/filter-notices', list.licenseFile!), 'utf8').includes('GNU GENERAL PUBLIC LICENSE'), `Missing ${list.licenseFile!}`);\n"
        "  pass('full dependency license texts, source archives, runtime notices and filter provenance are shipped');\n",
        "every list licence text named by provenance",
    ),
    # --- Tests: the loopback list server also stands in for uBlock's host, and never goes online. ---
    (
        "test/fixtures/list-server.ts",
        " * Test-only filter-list server. Production code accepts only https://easylist.to; tests\n"
        " * keep that policy intact and swap only the transport, which maps the approved URL to\n"
        " * this loopback server and maps redirect locations back. No production TLS changes.\n",
        " * Test-only filter-list server. Production code accepts only https://easylist.to and (BUG-143)\n"
        " * https://ublockorigin.github.io; tests keep that policy intact and swap only the transport, which\n"
        " * maps the approved URLs to this loopback server and maps redirect locations back. A URL the\n"
        " * transport cannot map is refused, so a test never reaches the internet. No production TLS changes.\n",
        "never reaches the internet",
    ),
    (
        "test/fixtures/list-server.ts",
        "const APPROVED = 'https://easylist.to';\n",
        "const APPROVED = 'https://easylist.to';\n"
        "/** BUG-143: uBlock filters' host, served under this path prefix. */\n"
        "const UBLOCK = 'https://ublockorigin.github.io';\n"
        "const UBLOCK_PREFIX = '/ublockorigin.github.io';\n"
        "export const UBLOCK_LIST_PATH = `${UBLOCK_PREFIX}/uAssets/filters/filters.min.txt`;\n",
        "export const UBLOCK_LIST_PATH",
    ),
    (
        "test/fixtures/list-server.ts",
        "  /** Approved URL to loopback; anything else is left alone (and refused by policy first). */\n"
        "  toLocal(url: string): string { return url.startsWith(`${APPROVED}/`) ? this.origin + url.slice(APPROVED.length) : url; }\n"
        "  /** Loopback redirect targets back to the approved host, so the policy judges real URLs. */\n"
        "  toApproved(location: string | undefined): string | undefined {\n"
        "    return location?.startsWith(this.origin) ? APPROVED + location.slice(this.origin.length) : location;\n"
        "  }\n",
        "  /** Approved URL to loopback; anything else throws (the policy refuses it before any fetch). */\n"
        "  toLocal(url: string): string {\n"
        "    if (url.startsWith(`${UBLOCK}/`)) return this.origin + UBLOCK_PREFIX + url.slice(UBLOCK.length);\n"
        "    if (url.startsWith(`${APPROVED}/`)) return this.origin + url.slice(APPROVED.length);\n"
        "    throw new Error(`test list transport refuses ${url}: only approved list hosts map to loopback`);\n"
        "  }\n"
        "  /** Loopback redirect targets back to the approved host, so the policy judges real URLs. */\n"
        "  toApproved(location: string | undefined): string | undefined {\n"
        "    if (location?.startsWith(`${this.origin}${UBLOCK_PREFIX}/`)) return UBLOCK + location.slice(this.origin.length + UBLOCK_PREFIX.length);\n"
        "    return location?.startsWith(this.origin) ? APPROVED + location.slice(this.origin.length) : location;\n"
        "  }\n",
        "test list transport refuses",
    ),
    (
        "test/fixtures/list-server.ts",
        "    for (const name of ['easylist', 'easyprivacy', 'fanboy-annoyance'])\n"
        "      this.serve(`/easylist/${name}.txt`, fs.readFileSync(path.join(root, 'assets/filters', `${name}.txt`)));\n",
        "    for (const name of ['easylist', 'easyprivacy', 'fanboy-annoyance'])\n"
        "      this.serve(`/easylist/${name}.txt`, fs.readFileSync(path.join(root, 'assets/filters', `${name}.txt`)));\n"
        "    this.serve(UBLOCK_LIST_PATH, fs.readFileSync(path.join(root, 'assets/filters', 'ublock-filters.txt')));\n",
        "this.serve(UBLOCK_LIST_PATH,",
    ),
    (
        "test/unit/baseline.test.ts",
        "  assert.deepEqual(startup.status.lists.map((list) => list.title), ['EasyList', 'EasyPrivacy']);\n",
        "  assert.deepEqual(startup.status.lists.map((list) => list.title), ['EasyList', 'EasyPrivacy', 'uBlock filters']);\n",
        "['EasyList', 'EasyPrivacy', 'uBlock filters']);",
    ),
    (
        "test/unit/baseline.test.ts",
        "list.title), ['EasyList', 'EasyPrivacy', \"Fanboy's Annoyance List\"]);\n",
        "list.title), ['EasyList', 'EasyPrivacy', \"Fanboy's Annoyance List\", 'uBlock filters']);\n",
        "\"Fanboy's Annoyance List\", 'uBlock filters']);",
    ),
    (
        "test/unit/filter-updates.test.ts",
        "  assert.deepEqual(restarted?.status.lists.map((list) => list.origin), ['downloaded', 'bundled']);\n",
        "  assert.deepEqual(restarted?.status.lists.map((list) => list.origin), ['downloaded', 'bundled', 'bundled']);\n",
        "restarted?.status.lists.map((list) => list.origin), ['downloaded', 'bundled', 'bundled']);",
    ),
    (
        "test/unit/baseline.test.ts",
        "  assert.match(notList.ok ? '' : notList.error, /not an Adblock Plus filter list/);\n",
        "  assert.match(notList.ok ? '' : notList.error, /not a filter list/);\n",
        "notList.error, /not a filter list/);",
    ),
    (
        "test/unit/filter-updates.test.ts",
        "import { bundledText, ListServer, newerList, nodeTransport } from '../fixtures/list-server';\n",
        "import { bundledText, ListServer, newerList, nodeTransport, UBLOCK_LIST_PATH } from '../fixtures/list-server';\n",
        "nodeTransport, UBLOCK_LIST_PATH }",
    ),
    (
        "test/unit/filter-updates.test.ts",
        "['EasyList:downloaded', 'EasyPrivacy:bundled']);\n",
        "['EasyList:downloaded', 'EasyPrivacy:bundled', 'uBlock filters:bundled']);\n",
        "'uBlock filters:bundled']);",
    ),
    (
        "test/unit/filter-updates.test.ts",
        "  ['not a filter list', () => { serveAll('<html>captive portal</html>'); }, /not an Adblock Plus filter list/],\n",
        "  ['not a filter list', () => { serveAll('<html>captive portal</html>'); }, /EasyList: not a filter list/],\n"
        "  // BUG-143: a list keeps its header format; uBlock filters is dated by `! Last modified:` and stays on its host.\n"
        "  ['header format changed', () => { serveAll(`! Title: EasyList\\n${newerList(bundledText(ROOT, 'easylist'), NEWER).replace(/^\\[Adblock Plus[^\\n]*\\n/, '')}`); },\n"
        "    /EasyList: the list header changed format/],\n"
        "  ['uBlock filters without a date', () => { serveAll(); server.serve(UBLOCK_LIST_PATH, bundledText(ROOT, 'ublock-filters').replace(/^! Last modified: .*$/m, '')); },\n"
        "    /uBlock filters: missing or malformed version/],\n"
        "  ['uBlock filters redirected to another approved host', () => { serveAll(); server.redirect(UBLOCK_LIST_PATH, 'https://easylist.to/easylist/easylist.txt'); },\n"
        "    /uBlock filters: refused redirect to https:\\/\\/easylist\\.to/],\n",
        "['header format changed',",
    ),
    (
        "test/unit/filter-updates.test.ts",
        "  assert.deepEqual(applied.at(-1)!.balanced.status.lists.map((list) => list.origin), ['bundled', 'bundled']);\n",
        "  assert.deepEqual(applied.at(-1)!.balanced.status.lists.map((list) => list.origin), ['bundled', 'bundled', 'bundled']);\n",
        "applied.at(-1)!.balanced.status.lists.map((list) => list.origin), ['bundled', 'bundled', 'bundled']);",
    ),
    (
        "test/unit/filter-updates.test.ts",
        "    assert.deepEqual(fallback?.status.lists.map((list) => list.origin), ['bundled', 'bundled']);\n",
        "    assert.deepEqual(fallback?.status.lists.map((list) => list.origin), ['bundled', 'bundled', 'bundled']);\n",
        "fallback?.status.lists.map((list) => list.origin), ['bundled', 'bundled', 'bundled']);",
    ),
    (
        "test/unit/filter-updates.test.ts",
        "  assert.deepEqual(startup?.status.lists.map((list) => list.origin), ['bundled', 'bundled']);\n",
        "  assert.deepEqual(startup?.status.lists.map((list) => list.origin), ['bundled', 'bundled', 'bundled']);\n",
        "startup?.status.lists.map((list) => list.origin), ['bundled', 'bundled', 'bundled']);",
    ),
    (
        "test/unit/filter-updates.test.ts",
        "test('updates are refused while Shield is unprotected or another check is running', async () => {\n",
        "test('BUG-143: uBlock filters updates by its Last modified date, from its own host, and its scripts apply', async () => {\n"
        "  const ublock = bundledText(ROOT, 'ublock-filters').replace(/^! Last modified: .*$/m, '! Last modified: Thu, 31 Dec 2099 23:59:41 +0000');\n"
        "  serveAll();\n"
        "  server.serve(UBLOCK_LIST_PATH, `${ublock}\\n||ublock-marker.example^\\nnews.example##+js(nowoif)\\n`);\n"
        "  server.requests.length = 0;\n"
        "  const { updater, applied, cacheDir } = await setup();\n"
        "  const state = await updater.check();\n"
        "  assert.equal(state.status, 'updated', state.detail);\n"
        "  assert.match(state.detail, /^Updated uBlock filters 2099-12-31 23:59 UTC\\./);\n"
        "  assert.ok(server.requests.includes(UBLOCK_LIST_PATH));\n"
        "  assert.equal(applied[0]!.balanced.shield.decide(script('https://ublock-marker.example/a.js')).action, 'block');\n"
        "  assert.equal(applied[0]!.strict?.shield.decide(script('https://ublock-marker.example/a.js')).action, 'block');\n"
        "  assert.ok(applied[0]!.balanced.shield.scriptletsFor('https://news.example/').calls.some((call) => call.name === 'nowoif'));\n"
        "  const manifest = JSON.parse(fs.readFileSync(path.join(cacheDir, MANIFEST), 'utf8')) as { lists: { name: string; version: string }[] };\n"
        "  assert.deepEqual(manifest.lists.map((entry) => `${entry.name}@${entry.version}`), ['ublock-filters@209912312359']);\n"
        "  const restarted = await initializeShield(ROOT, () => assert.fail('must load'), { cacheDir });\n"
        "  assert.equal(restarted?.cacheNotice, '');\n"
        "  assert.deepEqual(restarted?.status.lists.map((list) => `${list.title}:${list.origin}`), ['EasyList:bundled', 'EasyPrivacy:bundled', 'uBlock filters:downloaded']);\n"
        "});\n"
        "\n"
        "test('updates are refused while Shield is unprotected or another check is running', async () => {\n",
        "BUG-143: uBlock filters updates by its Last modified date",
    ),
    (
        "test/unit/list-selection.test.ts",
        "  assert.deepEqual(selectLists(records, ['easyprivacy']).enabled.map((r) => r.name), ['easylist', 'fanboy-annoyance']);\n"
        "  const all = selectLists(records, ['easylist', 'easyprivacy', 'fanboy-annoyance']);\n"
        "  assert.deepEqual(all.enabled.map((r) => r.name), ['easylist', 'easyprivacy']); assert.deepEqual(all.disabled, ['fanboy-annoyance']);\n",
        "  assert.deepEqual(selectLists(records, ['easyprivacy']).enabled.map((r) => r.name), ['easylist', 'fanboy-annoyance', 'ublock-filters']);\n"
        "  const all = selectLists(records, ['easylist', 'easyprivacy', 'fanboy-annoyance', 'ublock-filters']);\n"
        "  assert.deepEqual(all.enabled.map((r) => r.name), ['easylist', 'easyprivacy', 'ublock-filters']); assert.deepEqual(all.disabled, ['fanboy-annoyance']);\n",
        "['easylist', 'easyprivacy', 'fanboy-annoyance', 'ublock-filters']);",
    ),
    (
        "test/unit/list-selection.test.ts",
        "  assert.deepEqual(records.map((r) => [r.license !== '', r.attribution]), records.map(() => [true, 'The EasyList authors (https://easylist.to/)']));\n",
        "  assert.deepEqual(records.map((r) => [r.name, r.license !== '', r.attribution]), [\n"
        "    ...['easylist', 'easyprivacy', 'fanboy-annoyance'].map((name) => [name, true, 'The EasyList authors (https://easylist.to/)']),\n"
        "    ['ublock-filters', true, 'The uBlock Origin uAssets contributors (https://github.com/uBlockOrigin/uAssets)']]);\n"
        "  assert.equal(records.find((r) => r.name === 'ublock-filters')?.license, 'GPL-3.0');\n",
        "The uBlock Origin uAssets contributors",
    ),
    (
        "test/unit/list-selection.test.ts",
        "  assert.deepEqual(off.status.lists.map((l) => l.title), ['EasyList']); assert.deepEqual(off.disabled, ['easyprivacy']);\n"
        "  assert.equal(off.records.length, 3, 'every approved list stays listed');\n",
        "  assert.deepEqual(off.status.lists.map((l) => l.title), ['EasyList', 'uBlock filters']); assert.deepEqual(off.disabled, ['easyprivacy']);\n"
        "  assert.equal(off.records.length, 4, 'every approved list stays listed');\n",
        "assert.equal(off.records.length, 4,",
    ),
    (
        "test/unit/list-selection.test.ts",
        "  const guarded = await startup(['easylist', 'easyprivacy']);\n",
        "  const guarded = await startup(['easylist', 'easyprivacy', 'ublock-filters']);\n",
        "startup(['easylist', 'easyprivacy', 'ublock-filters']);",
    ),
    (
        "test/unit/list-selection.test.ts",
        "  assert.deepEqual(applied[0]!.balanced.status.lists.map((l) => l.title), ['EasyList']);\n"
        "  assert.deepEqual(saved, [['easyprivacy']]);\n"
        "  assert.deepEqual(updater.catalog.map((l) => `${l.name}:${l.enabled}:${l.origin}`), ['easylist:true:bundled', 'easyprivacy:false:bundled', 'fanboy-annoyance:true:bundled']);\n"
        "  assert.equal(updater.catalog[0]!.source, 'https://easylist.to/easylist/easylist.txt');\n",
        "  assert.deepEqual(applied[0]!.balanced.status.lists.map((l) => l.title), ['EasyList', 'uBlock filters']);\n"
        "  assert.deepEqual(saved, [['easyprivacy']]);\n"
        "  assert.deepEqual(updater.catalog.map((l) => `${l.name}:${l.enabled}:${l.origin}`),\n"
        "    ['easylist:true:bundled', 'easyprivacy:false:bundled', 'fanboy-annoyance:true:bundled', 'ublock-filters:true:bundled']);\n"
        "  assert.equal(updater.catalog[0]!.source, 'https://easylist.to/easylist/easylist.txt');\n"
        "  assert.equal(updater.catalog[3]!.source, 'https://ublockorigin.github.io/uAssets/filters/filters.min.txt');\n",
        "'ublock-filters:true:bundled']);",
    ),
    (
        "test/unit/list-selection.test.ts",
        "  const { updater, applied, saved } = await setup(['easyprivacy']);\n"
        "  assert.throws(() => updater.setListEnabled('easylist', false), /At least one ads or tracker list must stay on/);\n",
        "  const { updater, applied, saved } = await setup(['easyprivacy', 'ublock-filters']);\n"
        "  assert.throws(() => updater.setListEnabled('easylist', false), /At least one ads or tracker list must stay on/);\n",
        "await setup(['easyprivacy', 'ublock-filters']);",
    ),
    (
        "test/unit/youtube-coverage.test.ts",
        "import { installPlayerPruning } from '../../src/main/shield/youtube-preload';\n",
        "import { HorizonShield } from '../../src/main/shield/shield';\n"
        "import { isPlayerOrigin } from '../../src/main/shield/youtube-policy';\n"
        "import { installPlayerPruning } from '../../src/main/shield/youtube-preload';\n",
        "import { isPlayerOrigin } from '../../src/main/shield/youtube-policy';",
    ),
    (
        "test/unit/youtube-coverage.test.ts",
        "  // The bundled engine attributes each block to the exact cited rule.\n"
        "  for (const mode of coverage.modes) {\n",
        "  // The cases cite EasyList-family rules. uBlock filters (BUG-143) blocks several of the same\n"
        "  // endpoints with its own rules and wins the attribution in the full set, which must still\n"
        "  // pass every case (above); exact attribution is checked on the EasyList family alone.\n"
        "  const cited = evaluateCoverage('bundled EasyList family', (await bundledRecords()).filter((record) => record.name !== 'ublock-filters'));\n"
        "  assertCovered(cited);\n"
        "  assert.ok(coverage.youtubeScriptletRules > 0, 'uBlock filters carries YouTube scriptlet rules');\n"
        "  assert.ok(isPlayerOrigin('https://www.youtube.com/watch?v=x'), 'list scriptlets are never sent to YouTube player pages (BUG-128)');\n"
        "  const full = HorizonShield.fromLists((await bundledRecords()).filter((record) => !record.strictOnly).map((record) => ({ name: record.title, text: record.text })));\n"
        "  for (const host of ['www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'tv.youtube.com', 'www.youtube-nocookie.com', 'www.youtubekids.com'])\n"
        "    assert.deepEqual(full.scriptletsFor(`https://${host}/watch?v=x`), { calls: [], unsupported: 0 }, `no list scriptlets on ${host}`);\n"
        "  assert.ok(full.scriptletsFor('https://www.pornhub.com/').calls.length > 0, 'uBlock filters scriptlets do reach other sites');\n"
        "  for (const mode of cited.modes) {\n",
        "const cited = evaluateCoverage('bundled EasyList family'",
    ),
    (
        "test/unit/youtube-coverage.test.ts",
        "    assert.equal(mode.droppedScripts, 0, 'bundled lists produce no YouTube scriptlets');\n"
        "  }\n"
        "  assert.equal(coverage.youtubeScriptletRules, 0);\n",
        "    assert.equal(mode.droppedScripts, 0, 'the EasyList family produces no YouTube scriptlets');\n"
        "  }\n"
        "  assert.equal(cited.youtubeScriptletRules, 0);\n",
        "assert.equal(cited.youtubeScriptletRules, 0);",
    ),
    (
        "test/unit/bug128-diagnostics.test.ts",
        "/** Balanced outcomes for one variant, keyed by case id. */\n"
        "async function balanced(variantId: string): Promise<Map<string, CaseOutcome>> {\n"
        "  const variant = bug128Variant(variantId);\n"
        "  assert.ok(variant);\n"
        "  const coverage = evaluateCoverage(`variant ${variantId}`, variantRecords(await bundledRecords(), variant));\n",
        "/**\n"
        " * Balanced outcomes for one variant, keyed by case id. uBlock filters (BUG-143) is left out: it\n"
        " * blocks several of the same endpoints with its own rules, which would hide what the EasyList\n"
        " * part of each variant does. Real canary runs keep it, like production.\n"
        " */\n"
        "async function balanced(variantId: string): Promise<Map<string, CaseOutcome>> {\n"
        "  const variant = bug128Variant(variantId);\n"
        "  assert.ok(variant);\n"
        "  const easyListFamily = (await bundledRecords()).filter((record) => record.name !== 'ublock-filters');\n"
        "  const coverage = evaluateCoverage(`variant ${variantId}`, variantRecords(easyListFamily, variant));\n",
        "const easyListFamily = (await bundledRecords())",
    ),
    (
        "test/lists/run.ts",
        "    stage = 'keyboard turn off';\n",
        "    stage = 'keyboard turn off';\n"
        "    // BUG-143: uBlock filters is also an ads list. Off first, so EasyList becomes the last ads/tracker list\n"
        "    // once EasyPrivacy is off, and the guard below is exercised as before.\n"
        "    await choose(shell, 'ublock-filters', false);\n",
        "await choose(shell, 'ublock-filters', false);",
    ),
    (
        "test/lists/run.ts",
        "    assert.deepEqual(savedLists(), ['easyprivacy']);\n",
        "    assert.deepEqual(savedLists(), ['easyprivacy', 'ublock-filters']);\n",
        "    assert.deepEqual(savedLists(), ['easyprivacy', 'ublock-filters']);\n",
    ),
    (
        "test/lists/run.ts",
        "    assert.equal(enabled(shell, 'easylist'), true); assert.deepEqual(savedLists(), ['easyprivacy']);\n",
        "    assert.equal(enabled(shell, 'easylist'), true); assert.deepEqual(savedLists(), ['easyprivacy', 'ublock-filters']);\n",
        "'easylist'), true); assert.deepEqual(savedLists(), ['easyprivacy', 'ublock-filters']);",
    ),
    (
        "test/lists/run.ts",
        "    assert.equal(shell.state().shield.mode, 'strict'); assert.deepEqual(savedLists(), ['easyprivacy']);\n",
        "    assert.equal(shell.state().shield.mode, 'strict'); assert.deepEqual(savedLists(), ['easyprivacy', 'ublock-filters']);\n",
        "'strict'); assert.deepEqual(savedLists(), ['easyprivacy', 'ublock-filters']);",
    ),
    (
        "test/lists/run.ts",
        "    await choose(second.shell, 'easyprivacy', true);\n"
        "    assert.deepEqual(savedLists(), []);\n",
        "    await choose(second.shell, 'easyprivacy', true);\n"
        "    assert.deepEqual(savedLists(), ['ublock-filters']);\n"
        "    await choose(second.shell, 'ublock-filters', true);\n"
        "    assert.deepEqual(savedLists(), []);\n",
        "await choose(second.shell, 'ublock-filters', true);",
    ),
    (
        "test/lists/run.ts",
        "      ['easylist:true:bundled:false', 'easyprivacy:true:bundled:false', 'fanboy-annoyance:true:bundled:true']);\n",
        "      ['easylist:true:bundled:false', 'easyprivacy:true:bundled:false', 'fanboy-annoyance:true:bundled:true', 'ublock-filters:true:bundled:false']);\n",
        "'ublock-filters:true:bundled:false']);",
    ),
    (
        "test/scheduled/run.ts",
        "assert.equal(updater.state.status, 'updated', updater.state.detail); assert.equal(lists.requests.length, 3);\n",
        "assert.equal(updater.state.status, 'updated', updater.state.detail); assert.equal(lists.requests.length, 4, 'one request per approved list');\n",
        "'one request per approved list'",
    ),
    (
        "test/updates/run.ts",
        "    assert.deepEqual(restarted.shell.state().shield.lists.map((list) => list.origin), ['downloaded', 'bundled']);\n",
        "    assert.deepEqual(restarted.shell.state().shield.lists.map((list) => list.origin), ['downloaded', 'bundled', 'bundled']);\n",
        "['downloaded', 'bundled', 'bundled']);",
    ),
    (
        "test/updates/run.ts",
        "    assert.deepEqual(restarted.shell.state().shield.lists.map((list) => list.origin), ['bundled', 'bundled']);\n",
        "    assert.deepEqual(restarted.shell.state().shield.lists.map((list) => list.origin), ['bundled', 'bundled', 'bundled']);\n",
        "list.origin), ['bundled', 'bundled', 'bundled']);",
    ),
]


def read(path: Path) -> tuple[str, str]:
    raw = path.read_bytes().decode("utf-8")
    newline = "\r\n" if "\r\n" in raw else "\n"
    return raw.replace("\r\n", "\n"), newline


def main() -> int:
    texts: dict[str, tuple[str, str]] = {}
    changed: dict[str, int] = {}
    skipped = 0
    for relative, anchor, replacement, marker in HUNKS:
        if relative not in texts:
            path = ROOT / Path(relative)
            if not path.is_file():
                print(f"ABORT: missing {relative}", file=sys.stderr)
                return 1
            texts[relative] = read(path)
        text, newline = texts[relative]
        # A removal hunk is applied once its anchor is gone; every other hunk once its marker is present.
        applied = (anchor not in text) if marker == "__REMOVED_LISTHEADER__" else (marker in text)
        if applied:
            skipped += 1
            continue
        count = text.count(anchor)
        if count != 1:
            print(f"ABORT: {relative}: anchor found {count} times (expected 1): {anchor[:70]!r}", file=sys.stderr)
            return 1
        texts[relative] = (text.replace(anchor, replacement, 1), newline)
        changed[relative] = changed.get(relative, 0) + 1

    for relative in changed:
        text, newline = texts[relative]
        path = ROOT / Path(relative)
        fd, temporary = tempfile.mkstemp(dir=path.parent, prefix=path.name, suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8", newline="") as handle:
                handle.write(text.replace("\n", newline))
            os.replace(temporary, path)
        except BaseException:
            if os.path.exists(temporary):
                os.remove(temporary)
            raise

    for relative, count in changed.items():
        print(f"patched {relative}: {count} hunk(s)")
    print(f"BUG-143 part 2: {sum(changed.values())} hunk(s) applied, {skipped} already applied")
    return 0


if __name__ == "__main__":
    sys.exit(main())
