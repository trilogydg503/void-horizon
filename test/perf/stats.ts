/**
 * Benchmark statistics and a non-personal environment record.
 *
 * Results describe the machine and build, never the owner: no host name, user name,
 * home/temp paths, profiles, URLs outside the loopback fixture or browsing data.
 */
import { spawnSync } from 'node:child_process';
import os from 'node:os';

export interface Summary {
  readonly count: number;
  readonly min: number;
  readonly p50: number;
  readonly p95: number;
  readonly p99: number;
  readonly max: number;
  readonly mean: number;
}

/** Nearest-rank percentile of an ascending array. */
export function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) throw new Error('No samples');
  if (!(p > 0 && p <= 100)) throw new Error(`Invalid percentile: ${p}`);
  return sorted[Math.min(sorted.length, Math.ceil((p / 100) * sorted.length)) - 1]!;
}

export function summarize(samples: readonly number[], digits = 3): Summary {
  if (samples.length === 0) throw new Error('No samples');
  if (samples.some((value) => !Number.isFinite(value))) throw new Error('Non-finite sample');
  const sorted = [...samples].sort((a, b) => a - b);
  const round = (value: number): number => Number(value.toFixed(digits));
  return {
    count: sorted.length, min: round(sorted[0]!), p50: round(percentile(sorted, 50)), p95: round(percentile(sorted, 95)),
    p99: round(percentile(sorted, 99)), max: round(sorted.at(-1)!), mean: round(sorted.reduce((sum, value) => sum + value, 0) / sorted.length),
  };
}

/** `p50 / p95 / max` for console tables. */
export function brief(summary: Summary, unit: string): string {
  return `p50 ${summary.p50} ${unit} | p95 ${summary.p95} ${unit} | max ${summary.max} ${unit} (n=${summary.count})`;
}

export interface Environment {
  readonly os: string;
  readonly osRelease: string;
  readonly arch: string;
  readonly cpu: string;
  readonly logicalCpus: number;
  readonly totalMemoryGiB: number;
  readonly versions: Readonly<Record<string, string | undefined>>;
  readonly commit: string;
  readonly uncommittedChanges: boolean;
}

export function environment(root: string): Environment {
  const git = (args: string[]): string => {
    const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true });
    return result.status === 0 ? result.stdout.trim() : '';
  };
  const cpus = os.cpus();
  return {
    os: os.version(), osRelease: os.release(), arch: os.arch(),
    cpu: cpus[0]?.model.trim() ?? 'unknown', logicalCpus: cpus.length,
    totalMemoryGiB: Number((os.totalmem() / 2 ** 30).toFixed(1)),
    versions: { node: process.versions.node, electron: process.versions['electron'], chrome: process.versions['chrome'], v8: process.versions.v8 },
    commit: git(['rev-parse', '--short', 'HEAD']) || 'unknown',
    uncommittedChanges: git(['status', '--porcelain']) !== '',
  };
}

/** `--name=value` positive integer argument, for sample counts. */
export function countArgument(argv: readonly string[], name: string, fallback: number): number {
  const raw = argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 1000) throw new Error(`--${name} must be an integer from 1 to 1000`);
  return value;
}
