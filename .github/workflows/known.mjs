// Reads Playwright's JSON result. usage: known.mjs <results.json> known|star
// known: green only if nothing failed except H-1779's test at its known line. star: green only if the count on real card pictures was skipped.
import { readFileSync } from 'node:fs';
const [file, what] = process.argv.slice(2);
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
  const known = (t) => /^AC 170 \/ SCAN-052 \(e\), Open question 34 \(h\) \(390\): every read at confidence 45/.test(t.title);
  for (const t of red) for (const r of t.results) for (const e of r.errors) console.log('line', e.location?.line, (e.message ?? '').replace(/\x1b\[[0-9;]*m/g, '').slice(0, 500));
  bad = red.some((t) => !known(t) || t.results.some((r) => r.errors.some((e) => !(e.message ?? '').includes('not before 2.5 s of sharp frames'))));
  console.log(bad ? 'A NEW FAILURE' : red.length ? "Only H-1779's test failed (the message above is compared by hand)" : 'Nothing failed, H-1779 neither');
}
process.exit(bad ? 1 : 0);
