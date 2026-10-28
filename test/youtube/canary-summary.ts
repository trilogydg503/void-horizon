/**
 * Finish one canary run (plain Node, test-only): merge the PowerShell isolation evidence into
 * the git-ignored JSON report and append one summary row to docs/YOUTUBE-CANARY.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import { markdownRow, parseEvidenceJson, type Verdict } from './canary-verdict';

const ROOT = path.join(__dirname, '../../..');
const arg = (name: string): string | undefined => process.argv.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
const TABLE_HEADER = '| Date (UTC) | Label | Commit | App / runtime | Engine | Mode | Lists (version, origin) | Lists updated | PASS | FAIL | INCONCLUSIVE | Overall | Notes |';

interface Report {
  label: string; finishedAt: string; commit: string; app: string; electron: string; engine: string; mode: string;
  listSource: string; listUpdate: { status: string } | null; listsUpdatedAt: string;
  lists: { title: string; version: string; origin: string }[]; coverage: { failures: string[] };
  videos: { verdict: Verdict; reasons: string[] }[]; counts: Record<Verdict, number>; overall: Verdict;
  isolation: Record<string, unknown>;
}

const reportFile = arg('report');
const isolationFile = arg('isolation');
if (!reportFile || !isolationFile) { console.error('usage: canary-summary.js --report=<json> --isolation=<json> [--note=<text>]'); process.exit(2); }
const report = parseEvidenceJson(fs.readFileSync(reportFile, 'utf8')) as Report;
const isolation = parseEvidenceJson(fs.readFileSync(isolationFile, 'utf8')) as { ownerUnchanged: boolean; profileDeleted: boolean; ownerRunning: number };
report.isolation = { ...report.isolation, ...isolation };
fs.writeFileSync(reportFile, JSON.stringify(report, null, 2));

const notes = [
  report.listUpdate ? `lists updated first (${report.listUpdate.status})` : `lists: ${report.listSource}`,
  `owner browser ${isolation.ownerRunning > 0 ? (isolation.ownerUnchanged ? 'running, untouched' : 'CHANGED') : 'not running'}`,
  `profile ${isolation.profileDeleted ? 'deleted' : 'NOT DELETED'}`,
  ...(report.coverage.failures.length ? [`Layer 1 lost ${report.coverage.failures.length} case(s)`] : []),
  ...report.videos.filter((video) => video.verdict === 'FAIL').map((video) => video.reasons[0] ?? 'ad observed'),
  ...(arg('note') ? [arg('note')!] : []),
].join('; ');
const row = markdownRow({ date: report.finishedAt.slice(0, 16).replace('T', ' '), label: report.label, commit: report.commit, app: report.app,
  electron: report.electron, engine: report.engine, mode: report.mode, lists: report.lists, listsUpdatedAt: report.listsUpdatedAt,
  counts: report.counts, overall: report.overall, note: notes });
const doc = path.join(ROOT, 'docs', 'YOUTUBE-CANARY.md');
const text = fs.readFileSync(doc, 'utf8');
if (!text.includes(TABLE_HEADER)) { console.error('docs/YOUTUBE-CANARY.md has no run-log table header; row not appended.'); process.exit(1); }
const newline = text.includes('\r\n') ? '\r\n' : '\n';
fs.writeFileSync(doc, `${text.replace(/\s*$/, '')}${newline}${row}${newline}`);
console.log(row);
