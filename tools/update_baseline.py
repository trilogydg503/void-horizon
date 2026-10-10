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
LICENSE = 'GPL-3.0-or-later OR CC-BY-SA-3.0 (or later), at the user\'s option'
ATTRIBUTION = 'The EasyList authors (https://easylist.to/)'
LICENSE_URL = 'https://easylist.to/pages/licence.html'
LISTS = [
    {'name': 'easylist', 'title': 'EasyList', 'url': 'https://easylist.to/easylist/easylist.txt'},
    {'name': 'easyprivacy', 'title': 'EasyPrivacy', 'url': 'https://easylist.to/easylist/easyprivacy.txt'},
    {'name': 'fanboy-annoyance', 'title': "Fanboy's Annoyance List", 'url': 'https://easylist.to/easylist/fanboy-annoyance.txt', 'mode': 'strict'},
]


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


def validate(spec, data):
    text = data.decode('utf-8')
    if not text.startswith('[Adblock Plus'):
        raise ValueError(f"{spec['name']}: missing Adblock Plus header")
    title = header(text, 'Title')
    if title != spec['title']:
        raise ValueError(f"{spec['name']}: unexpected title {title!r}")
    version = header(text, 'Version')
    if version is None or not re.fullmatch(r'\d{12}', version):
        raise ValueError(f"{spec['name']}: missing or malformed version {version!r}")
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
        'license': LICENSE,
        'licenseUrl': LICENSE_URL,
        'attribution': ATTRIBUTION,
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
                downloaded.append((entry, data))
            continue
        data = fetch(spec['url'])
        downloaded.append((validate(spec, data), data))
        print(f"validated {spec['title']}: {len(data)} bytes")
    OUT.mkdir(parents=True, exist_ok=True)
    for entry, data in downloaded:
        write_atomic(OUT / entry['file'], data)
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
