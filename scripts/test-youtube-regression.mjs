/** Focused offline/native YouTube gate. Never opens YouTube or an owner profile. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import console from 'node:console';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, URL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const started = new Date().toISOString();
const directory = path.join(root, 'test-results', 'youtube-regression', started.replaceAll(/[:.]/g, '-'));
fs.mkdirSync(directory, { recursive: true });
const electronCli = path.join(root, 'node_modules/electron/cli.js');
const units = fs.readdirSync(path.join(root, 'out/test/unit')).filter((name) => /^(youtube-|bug128-).*\.test\.js$/.test(name)).sort();
assert.ok(units.length >= 8, 'build the YouTube unit suites first');
const stages = [
  { name: 'units', args: ['--test', ...units.map((name) => `out/test/unit/${name}`)], timeout: 180_000, marker: /(?:# |ℹ )fail 0\b/ },
  ...[
    ['rules', 'run', 'youtube-results.json', 'YouTube fixture summary: 12 PASS'],
    ['player', 'player', 'youtube-player-results.json', 'Player fixture summary: 14 PASS'],
    ['variants', 'variants', 'youtube-variant-results.json', 'Variant fixture summary: 6 PASS'],
  ].map(([name, file, report, marker]) => ({ name, args: [electronCli, `out/test/youtube/${file}.js`], report, marker, timeout: 180_000 })),
  ...['default', 'full', 'field-ad-slots'].map((arm) => ({ name: `lifecycle-${arm}`, args: [electronCli, 'out/test/youtube/lifecycle.js', `--arm=${arm}`], report: `youtube-lifecycle-${arm}.json`, marker: `PASS [youtube-lifecycle] ${arm}: closing destroys every owned website/UI contents including the playing tab`, timeout: 180_000 })),
];
const results = [];
for (const stage of stages) {
  console.log(`RUN [youtube-regression] ${stage.name}`);
  const report = stage.report && path.join(root, 'test-results', stage.report);
  // An exit without output or a fresh report cannot reuse a previous PASS.
  if (report) fs.rmSync(report, { force: true });
  const begin = Date.now();
  const child = spawnSync(process.execPath, stage.args, { cwd: root, encoding: 'utf8', timeout: stage.timeout, maxBuffer: 8 * 1024 * 1024, windowsHide: true });
  const output = `${child.stdout ?? ''}${child.stderr ?? ''}`;
  fs.writeFileSync(path.join(directory, `${stage.name}.log`), output);
  const complete = typeof stage.marker === 'string' ? output.includes(stage.marker) : stage.marker.test(output);
  let validReport = !report;
  if (report && fs.existsSync(report)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(report, 'utf8'));
      validReport = Number.isSafeInteger(parsed.passed) && parsed.passed > 0 && parsed.results.length === parsed.passed;
      if (validReport) fs.copyFileSync(report, path.join(directory, stage.report));
    } catch { validReport = false; }
  }
  const passed = !child.error && child.status === 0 && complete && validReport;
  results.push({ name: stage.name, passed, exitCode: child.status, signal: child.signal, elapsedMs: Date.now() - begin, complete, validReport });
  fs.writeFileSync(path.join(directory, 'summary.json'), JSON.stringify({ started, scope: 'offline/native synthetic fixtures; owner/live refusal checks separate', passed: passed && results.length === stages.length, results }, null, 2));
  console.log(`${passed ? 'PASS' : 'FAIL'} [youtube-regression] ${stage.name} (${Date.now() - begin} ms)`);
  if (!passed) {
    console.error(child.error?.message ?? output.slice(-6000));
    console.error(`Evidence: ${directory}`);
    process.exit(1);
  }
}
console.log(`YouTube regression: ${results.length}/${stages.length} stages PASS. Evidence: ${directory}`);
