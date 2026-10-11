import assert from 'node:assert/strict';
import type { FixtureServer } from '../fixtures/server';
import { PERF_ALLOWED_CDN, PERF_BLOCKED, PERF_LOADED_PATH, PERF_STRICT_ONLY } from '../fixtures/perf-page';

/** Server time (performance.now()) of the first request for `pathname` in one sample. */
export function firstSeen(fixture: FixtureServer, token: string, pathname: string): number | undefined {
  return fixture.seen(token).find((request) => request.path === pathname)?.time;
}

/**
 * Every timed sample must also be a protected, complete load, judged by what the server
 * actually received: no list-blocked request arrived, Strict's extra request arrived only
 * in Balanced, and all allowed resources plus the load signal arrived exactly once.
 */
export function assertProtectedLoad(fixture: FixtureServer, token: string, mode: 'balanced' | 'strict'): void {
  const seen = fixture.seen(token);
  const count = (pathname: string): number => seen.filter((request) => request.path === pathname).length;
  for (const blocked of PERF_BLOCKED) assert.equal(count(blocked), 0, `${blocked} reached the server (${token})`);
  const strictOnly = count(PERF_STRICT_ONLY);
  assert.equal(strictOnly, mode === 'strict' ? 0 : 1, `${PERF_STRICT_ONLY} in ${mode} (${token})`);
  assert.equal(seen.filter((request) => request.host === 'cdn').length - strictOnly, PERF_ALLOWED_CDN, `allowed cdn requests (${token})`);
  assert.equal(count('/perf.html'), 1, `document requests (${token})`);
  assert.equal(count(PERF_LOADED_PATH), 1, `load signals (${token})`);
}
