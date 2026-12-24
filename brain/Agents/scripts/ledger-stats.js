#!/usr/bin/env node
// First-try pass rate per owner and author model, from the Validator Ledger.
//   node brain/Agents/scripts/ledger-stats.js [from YYYY-MM-DD] [to YYYY-MM-DD]
const fs = require('fs');
const path = require('path');
const [from = '0000', to = '9999'] = process.argv.slice(2);
const rows = fs.readFileSync(path.resolve(__dirname, '../../07-Loop/Validator Ledger.md'), 'utf8').split(/\r?\n/)
  .filter(l => /^\| 20\d\d-/.test(l)).map(l => l.split('|').slice(1, -1).map(c => c.trim())).filter(r => r[0] >= from && r[0] <= to);
const first = rows.filter(r => /^try 1$/.test(r[5]));
const groups = {}, causes = {};
for (const [, , owner, model, verdict] of first) {
  // Model cell: "sonnet" (the validator's), or "sonnet, by opus" once the author's model is recorded.
  const key = `${owner || '?'} by ${/by (\w+)/.exec(model)?.[1] || 'not recorded'}`;
  const g = groups[key] ??= { items: 0, passedFirst: 0 };
  g.items++;
  if (verdict.startsWith('PASS')) g.passedFirst++;
}
for (const r of rows) if (r[4].startsWith('FAIL')) for (const c of r[6].split(/,\s*/)) causes[c.replace(/\s*\(.*/, '')] = (causes[c.replace(/\s*\(.*/, '')] || 0) + 1;
console.log(`${rows.length} validations, ${first.length} first tries`);
for (const [k, g] of Object.entries(groups).sort((a, b) => b[1].items - a[1].items)) console.log(`${k}: ${g.passedFirst} of ${g.items} passed first try (${Math.round(100 * g.passedFirst / g.items)}%)`);
console.log('failure causes:', Object.entries(causes).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ') || 'none');
