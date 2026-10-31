/**
 * BUG-128 matrix summary (test-only). Reads the canary reports one matrix run wrote and prints,
 * per variant, how many videos YouTube refused, played or left inconclusive. Rules that blocked
 * requests only in refused videos are listed as suspects; a rule also seen in a clean video
 * is not. Writes summary.json next to the reports.
 *
 *   node out/test/youtube/bug128-summary.js --dir=test-results\bug128\<run>
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseEvidenceJson } from './canary-verdict';

interface VideoResult {
  readonly videoId: string;
  readonly verdict: string;
  readonly reasons: readonly string[];
  readonly observation: { readonly refusalSignals?: readonly string[]; readonly playedSeconds: number };
  readonly requests: { readonly rules?: Readonly<Record<string, number>> };
}
interface Report { readonly bug128Variant: { readonly id: string; readonly label: string } | null; readonly videos: readonly VideoResult[] }

export interface VariantRow { variant: string; label: string; runs: number; videos: number; refused: number; played: number; adSeen: number; inconclusive: number }

export function summarize(reports: readonly Report[]): { rows: VariantRow[]; suspects: { rule: string; refusedVideos: number }[]; refusedWithoutRules: number } {
  const rows = new Map<string, VariantRow>();
  const refusedRules = new Map<string, number>();
  const cleanRules = new Set<string>();
  let refusedWithoutRules = 0;
  for (const report of reports) {
    const id = report.bug128Variant?.id ?? 'production';
    const row = rows.get(id) ?? { variant: id, label: report.bug128Variant?.label ?? 'no variant', runs: 0, videos: 0, refused: 0, played: 0, adSeen: 0, inconclusive: 0 };
    rows.set(id, row);
    row.runs++;
    for (const video of report.videos) {
      row.videos++;
      const refused = (video.observation.refusalSignals ?? []).length > 0;
      const rules = Object.keys(video.requests.rules ?? {});
      if (refused) {
        row.refused++;
        if (rules.length === 0) refusedWithoutRules++;
        for (const rule of rules) refusedRules.set(rule, (refusedRules.get(rule) ?? 0) + 1);
      } else {
        if (video.verdict === 'PASS') row.played++;
        else if (video.verdict === 'FAIL') row.adSeen++;
        else row.inconclusive++;
        // Only real playback clears a rule: an inconclusive video proves nothing either way.
        if (video.verdict === 'PASS') for (const rule of rules) cleanRules.add(rule);
      }
    }
  }
  const suspects = [...refusedRules].filter(([rule]) => !cleanRules.has(rule))
    .map(([rule, refusedVideos]) => ({ rule, refusedVideos })).sort((a, b) => b.refusedVideos - a.refusedVideos || a.rule.localeCompare(b.rule));
  return { rows: [...rows.values()].sort((a, b) => a.variant.localeCompare(b.variant)), suspects, refusedWithoutRules };
}

function main(): void {
  const dir = process.argv.find((item) => item.startsWith('--dir='))?.slice(6);
  if (!dir || !fs.existsSync(dir)) { console.error('Usage: --dir=<matrix result directory>'); process.exit(2); }
  const reports = fs.readdirSync(dir).filter((name) => /^\d+_[A-F]\.json$/.test(name))
    .map((name) => parseEvidenceJson(fs.readFileSync(path.join(dir, name), 'utf8')) as Report);
  const summary = summarize(reports);
  console.log('Variant | runs | videos | REFUSED | played (no ad) | ad seen | inconclusive | setup');
  for (const row of summary.rows) {
    console.log(`${row.variant} | ${row.runs} | ${row.videos} | ${row.refused} | ${row.played} | ${row.adSeen} | ${row.inconclusive} | ${row.label}`);
  }
  console.log(summary.suspects.length ? 'Rules that blocked only in refused videos (never in a clean playback):' : 'No rule blocked only in refused videos.');
  for (const item of summary.suspects.slice(0, 40)) console.log(`  ${item.refusedVideos}x ${item.rule}`);
  if (summary.refusedWithoutRules) console.log(`${summary.refusedWithoutRules} refused video(s) had no blocked request at all.`);
  fs.writeFileSync(path.join(dir, 'summary.json'), JSON.stringify({ writtenAt: new Date().toISOString(), reports: reports.length, ...summary }, null, 2));
}

if (require.main === module) main();
