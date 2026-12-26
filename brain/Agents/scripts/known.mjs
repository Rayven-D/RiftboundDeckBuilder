// Reads Playwright's JSON result. usage: known.mjs <results.json> known|star
// known: green only if nothing failed except the tests in KNOWN, each with its own message. star: green only if the count on real card pictures was skipped.
import { readFileSync } from 'node:fs';
const [file, what] = process.argv.slice(2);
// One entry per open board row of a red test: { row: 'H-1234', title: /^the start of its title/, message: 'part of its error' }. None today (H-1779 was fixed 2026-12-25).
const KNOWN = [];
const all = [];
const walk = (s) => { for (const x of s.specs ?? []) for (const t of x.tests) all.push({ title: x.title, status: t.status, results: t.results }); for (const c of s.suites ?? []) walk(c); };
const json = JSON.parse(readFileSync(file, 'utf8'));
json.suites.forEach(walk);
if (json.errors?.length || !all.length) { console.log('The run itself has an error, or no test ran', json.errors); process.exit(1); }
for (const t of all) console.log(t.status, '|', t.title.slice(0, 160));
let bad;
if (what === 'star') {
  const count = all.filter((t) => t.title.startsWith('AC 231, AC 232'));
  bad = count.length !== 1 || count[0].status !== 'skipped';
  console.log(bad ? 'AC 231, AC 232 WAS NOT SKIPPED' : 'AC 231, AC 232 is skipped, as it should be here');
} else {
  const red = all.filter((t) => t.status === 'unexpected' || t.status === 'flaky');
  const known = (t) => KNOWN.find((k) => k.title.test(t.title));
  for (const t of red) for (const r of t.results) for (const e of r.errors) console.log('line', e.location?.line, (e.message ?? '').replace(/\x1b\[[0-9;]*m/g, '').slice(0, 500));
  bad = red.some((t) => !known(t) || t.results.some((r) => r.errors.some((e) => !(e.message ?? '').includes(known(t).message))));
  console.log(bad ? 'A NEW FAILURE' : red.length ? `Only known failures: ${[...new Set(red.map((t) => known(t).row))].join(', ')}` : 'Nothing failed');
}
process.exit(bad ? 1 : 0);
