/** On-demand research command; optional pinned-source fetch, never a browsing subscription. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { parityProbes } from './parity-probes';
import { sourceUrl, UPSTREAM_PINS, verifyUpstream } from './parity-upstream';

async function run(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== '--verify-upstream') || args.length > 1) throw new Error('Use no arguments (offline), or --verify-upstream');
  const online = args.includes('--verify-upstream');
  const report = {
    schema: 1, kind: 'youtube-parity-audit', createdAt: new Date().toISOString(),
    scope: 'synthetic production-hook boundary probes and pinned upstream source inventory; no live signed-in evidence',
    sourceInventory: 'textual active/commented counts; preprocessor conditions and installed Brave component versions are NOT resolved',
    pins: UPSTREAM_PINS.map((pin) => ({ ...pin, url: sourceUrl(pin) })),
    upstreamVerification: online ? await Promise.all(UPSTREAM_PINS.map((pin) => verifyUpstream(pin))) : 'NOT RUN (offline)',
    probes: await parityProbes(),
  };
  const directory = path.resolve(__dirname, '../../..', 'test-results');
  await fs.mkdir(directory, { recursive: true });
  const destination = path.join(directory, online ? 'youtube-parity-upstream.json' : 'youtube-parity-offline.json');
  await fs.writeFile(destination, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ report: destination, upstreamSourcesVerified: online ? UPSTREAM_PINS.length : 0, probes: report.probes }, null, 2));
}
void run().catch((error: unknown) => { console.error(error instanceof Error ? error.message : 'Parity audit failed'); process.exitCode = 1; });
