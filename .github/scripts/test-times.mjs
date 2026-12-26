// H-1745: the result and time of every Playwright test file, slowest first, from the JSON report of web-tests.yml.
// Goes to the log and to the run's summary page. Usage: node .github/scripts/test-times.mjs <report.json> <title>
import { appendFileSync, existsSync, readFileSync } from 'node:fs';

const [reportPath, title] = process.argv.slice(2);
if (!existsSync(reportPath)) {
  console.log(`${title}: no report (the tests never started)`);
  process.exit(0);
}

const report = JSON.parse(readFileSync(reportPath, 'utf8'));
const files = new Map();

function walk(suite) {
  for (const child of suite.suites ?? []) walk(child);
  for (const spec of suite.specs ?? []) {
    const row = files.get(spec.file) ?? { ms: 0, passed: 0, failed: 0, skipped: 0, failures: [] };
    files.set(spec.file, row);
    for (const test of spec.tests) {
      row.ms += test.results.reduce((sum, r) => sum + r.duration, 0);
      if (test.status === 'skipped') row.skipped++;
      else if (test.status === 'expected') row.passed++;
      else {
        row.failed++;
        row.failures.push(spec.title);
      }
    }
  }
}
for (const suite of report.suites) walk(suite);

const rows = [...files].sort((a, b) => b[1].ms - a[1].ms);
const lines = [`### ${title}`, '', '| File | Passed | Failed | Skipped | Seconds |', '|---|---|---|---|---|'];
for (const [file, r] of rows) lines.push(`| ${file} | ${r.passed} | ${r.failed} | ${r.skipped} | ${(r.ms / 1000).toFixed(1)} |`);
const failed = rows.flatMap(([file, r]) => r.failures.map((name) => `- ${file}: ${name}`));
if (failed.length > 0) lines.push('', '**Failed**', '', ...failed);
for (const error of report.errors ?? []) lines.push('', `Error outside a test: ${(error.message ?? '').split('\n')[0]}`);

const text = lines.join('\n') + '\n';
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n');
