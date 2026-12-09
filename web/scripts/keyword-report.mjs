// SPEC-011 KW-035 / KW-038: the keyword report of the card snapshot, next to SPEC-001 CARD-065's cards.report.json.
// Runs the app's own extractor (src/app/core/cards/keywords.ts, Node type stripping) on data/cards.json and prints the
// report as JSON: keywords printed bare with no reminder anywhere (Empowered today), bare keywords whose kind has no
// index entry, mixed values and wording variants. Usage: npm run report:keywords [-- <cards.json>]
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const file = process.argv[2] ?? here('../../data/cards.json');
const { buildReminderIndex, keywordReport } = await import(pathToFileURL(here('../src/app/core/cards/keywords.ts')).href);
const snapshot = JSON.parse(readFileSync(file, 'utf8'));
const index = buildReminderIndex(snapshot);
const report = { asOf: index.asOf, indexEntries: index.entries.length, rows: keywordReport(snapshot) };
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
