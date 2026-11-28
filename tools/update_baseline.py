"""Refresh the bundled Horizon Shield filter-list baseline (maintainer tool).

The browser never runs this and never fetches lists at startup; it loads the
files committed in assets/filters/ and verifies them against PROVENANCE.json.

What this does:
- downloads each approved list over HTTPS (timeout, size cap, two attempts,
  redirects only to HTTPS on the same host);
- validates the Adblock Plus header, the expected title, the version stamp and
  a minimum number of filter lines;
- only when every list validates, writes the raw bytes atomically (temp file +
  os.replace) and records provenance: source URL, version, upstream commit,
  SHA-256, size, licence and attribution.

Usage (PowerShell, from the repository folder):
    python tools\\update_baseline.py
Then review `git diff --stat -- assets/filters` and PROVENANCE.json, run the
tests, and commit the lists together with their provenance.
"""
import argparse
import datetime
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'filters'
MAX_BYTES = 16 * 1024 * 1024
TIMEOUT_SECONDS = 60
ATTEMPTS = 2
MIN_FILTER_LINES = 10_000
EASYLIST = {
    'license': 'GPL-3.0-or-later OR CC-BY-SA-3.0 (or later), at the user\'s option',
    'licenseUrl': 'https://easylist.to/pages/licence.html',
    'attribution': 'The EasyList authors (https://easylist.to/)',
}
# BUG-143 (owner decision 2026-11-28): uBlock filters for its scriptlet rules, Balanced and Strict.
# Shipped unmodified as its own file, with the GPL text it is published under.
UBLOCK = {
    'license': 'GPL-3.0',
    'licenseUrl': 'https://github.com/uBlockOrigin/uAssets/blob/master/LICENSE',
    'attribution': 'The uBlock Origin uAssets contributors (https://github.com/uBlockOrigin/uAssets)',
    'format': 'ublock',
    'licenseFile': 'ublock-filters-LICENSE.txt',
    'licenseSource': 'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/LICENSE',
}
LISTS = [
    {'name': 'easylist', 'title': 'EasyList', 'url': 'https://easylist.to/easylist/easylist.txt', **EASYLIST},
    {'name': 'easyprivacy', 'title': 'EasyPrivacy', 'url': 'https://easylist.to/easylist/easyprivacy.txt', **EASYLIST},
    {'name': 'fanboy-annoyance', 'title': "Fanboy's Annoyance List", 'url': 'https://easylist.to/easylist/fanboy-annoyance.txt', 'mode': 'strict', **EASYLIST},
    {'name': 'ublock-filters', 'title': 'uBlock filters', 'url': 'https://ublockorigin.github.io/uAssets/filters/filters.min.txt', **UBLOCK},
]
MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']


class SameHostHttpsRedirects(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        old = urllib.parse.urlsplit(req.full_url)
        new = urllib.parse.urlsplit(newurl)
        if new.scheme != 'https' or new.hostname != old.hostname:
            raise urllib.error.HTTPError(newurl, code, f'refused redirect to {newurl}', headers, fp)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch(url):
    opener = urllib.request.build_opener(SameHostHttpsRedirects)
    request = urllib.request.Request(url, headers={'User-Agent': 'VOID-HORIZON-baseline-tool'})
    last_error = None
    for attempt in range(1, ATTEMPTS + 1):
        try:
            with opener.open(request, timeout=TIMEOUT_SECONDS) as response:
                data = response.read(MAX_BYTES + 1)
            if len(data) > MAX_BYTES:
                raise ValueError(f'{url}: larger than {MAX_BYTES} bytes')
            return data
        except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
            last_error = error
            if attempt < ATTEMPTS:
                time.sleep(3 * attempt)
    raise RuntimeError(f'{url}: download failed: {last_error}')


def header(text, key):
    match = re.search(rf'^! {re.escape(key)}: (.+?)\r?$', text, re.MULTILINE)
    return match.group(1).strip() if match else None


def list_version(text, list_format):
    """Same rule as src/main/shield/list-format.ts: `! Version:`; uBlock only: else `! Last modified:` in UTC."""
    version = header(text, 'Version')
    if version is not None or list_format != 'ublock':
        return version if version is not None and re.fullmatch(r'\d{12}', version) else None
    modified = header(text, 'Last modified') or ''
    match = re.fullmatch(r'(?:[A-Z][a-z]{2}, )?(\d{1,2}) ([A-Z][a-z]{2}) (\d{4}) (\d{2}):(\d{2})(?::\d{2})? (?:\+0000|UTC|GMT)', modified)
    if match is None or match.group(2) not in MONTHS:
        return None
    day, month, year, hour, minute = match.groups()
    return f'{year}{MONTHS.index(month) + 1:02d}{int(day):02d}{hour}{minute}'


def validate(spec, data):
    text = data.decode('utf-8')
    expected_start = '! Title: ' if spec.get('format') == 'ublock' else '[Adblock Plus'
    if not text.startswith(expected_start):
        raise ValueError(f"{spec['name']}: missing {expected_start!r} header")
    title = header(text, 'Title')
    if title != spec['title']:
        raise ValueError(f"{spec['name']}: unexpected title {title!r}")
    version = list_version(text, spec.get('format'))
    if version is None:
        raise ValueError(f"{spec['name']}: missing or malformed version")
    filter_lines = sum(
        1 for line in text.splitlines()
        if line.strip() and not line.startswith('!') and not line.startswith('[')
    )
    if filter_lines < MIN_FILTER_LINES:
        raise ValueError(f"{spec['name']}: only {filter_lines} filter lines")
    return {
        **({'mode': 'strict'} if spec.get('mode') == 'strict' else {}),
        'fetchedAt': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'name': spec['name'],
        'title': title,
        'file': f"{spec['name']}.txt",
        'url': spec['url'],
        'version': version,
        'lastModified': header(text, 'Last modified') or '',
        'upstreamCommit': header(text, 'Commit') or '',
        'sha256': hashlib.sha256(data).hexdigest(),
        'bytes': len(data),
        'filterLines': filter_lines,
        'license': spec['license'],
        'licenseUrl': spec['licenseUrl'],
        'attribution': spec['attribution'],
        **({'licenseFile': spec['licenseFile']} if 'licenseFile' in spec else {}),
    }


def write_atomic(path, data):
    temporary = path.with_name(path.name + '.tmp')
    temporary.write_bytes(data)
    os.replace(temporary, path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--list', choices=[spec['name'] for spec in LISTS], help='Refresh one approved list, preserving the others byte-for-byte')
    selected = parser.parse_args().list
    downloaded = []
    licences = []
    previous = {}
    if selected and (OUT / 'PROVENANCE.json').exists():
        old = json.loads((OUT / 'PROVENANCE.json').read_text(encoding='utf-8'))
        previous = {entry['name']: entry for entry in old['lists']}
        for entry in previous.values():
            entry.setdefault('fetchedAt', old['fetchedAt'])
    for spec in LISTS:
        if selected and selected != spec['name']:
            entry = previous.get(spec['name'])
            if entry is not None:
                if entry['file'] != spec['name'] + '.txt':
                    raise ValueError('Existing provenance has an unexpected file path')
                data = (OUT / entry['file']).read_bytes()
                if hashlib.sha256(data).hexdigest() != entry['sha256']:
                    raise ValueError('Existing baseline is corrupt; refusing partial refresh')
                if 'licenseFile' in entry:
                    notice = (OUT / entry['licenseFile']).read_bytes()
                    if entry.get('licenseFile') != spec.get('licenseFile') or hashlib.sha256(notice).hexdigest() != entry.get('licenseSha256'):
                        raise ValueError('Existing licence text is missing or modified; refusing partial refresh')
                downloaded.append((entry, data))
            continue
        data = fetch(spec['url'])
        entry = validate(spec, data)
        print(f"validated {spec['title']}: {len(data)} bytes")
        if 'licenseFile' in spec:
            notice = fetch(spec['licenseSource'])
            head = notice[:400].decode('utf-8', 'replace')
            if 'GNU GENERAL PUBLIC LICENSE' not in head or 'Version 3' not in head:
                raise ValueError(f"{spec['name']}: licence text is not the GPL version 3")
            entry['licenseSha256'] = hashlib.sha256(notice).hexdigest()
            licences.append((spec['licenseFile'], notice))
        downloaded.append((entry, data))
    OUT.mkdir(parents=True, exist_ok=True)
    for entry, data in downloaded:
        write_atomic(OUT / entry['file'], data)
    for file, notice in licences:
        write_atomic(OUT / file, notice)
    provenance = {
        'schema': 1,
        'fetchedAt': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'tool': 'tools/update_baseline.py',
        'lists': [entry for entry, _ in downloaded],
    }
    write_atomic(OUT / 'PROVENANCE.json', (json.dumps(provenance, indent=2) + '\n').encode('utf-8'))
    for entry, _ in downloaded:
        print(f"{entry['title']} {entry['version']} ({entry['filterLines']} filter lines) sha256 {entry['sha256']}")
    print('Wrote assets/filters/. Review the diff, run the tests, then commit.')


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(f'update_baseline: FAILED, nothing written: {error}', file=sys.stderr)
        sys.exit(1)
