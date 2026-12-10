// Builds riot-contents.fixture.json: a small live-shape fixture (SPEC-001 0.5) cut from a saved
// riftbound-content-v1 response. Real entries, unmodified; only `data.lastUpdated` is replaced by the fixture's own
// value so its raw copy in data/raw/ never overwrites the live one (CARD-042).
//   node data/samples/fixture/generate.mjs <saved-response.json>
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FIXTURE_LAST_UPDATED = '2026-12-07T17:46:38.000000+00:00';

// Each id is here for a SPEC-001 0.5 acceptance criterion (AC) or rule.
const IDS = [
  'OGN-205/298', 'OGN-205a/298', // AC3 base + alt art, champion unit Yasuo, Windrider
  'OGN-269/298', 'OGN-310/298', 'OGN-310*/298', // AC4 The Boss: * printing, sort order, default
  'OGN-303/298', 'UNL-238/219', 'RAD-184/167', // AC5 overnumbered by recordType / by set size
  'OGN-039/298', 'VEN-SP1/006', // AC6 special alt of Kai'Sa, Survivor
  'OGN-112/298', 'RAD-063/167', // AC7 the other Kai'Sa units; AC15 no illustration (RAD-063)
  'OGN-248/298', // AC8 Signature card Icathian Rain; AC14 stats
  'SFD-T01', 'UNL-T04', // AC9 tokens (UNL-T04 has no cardTypeIds)
  'OGN-042/298', 'OGN-042a/298', 'RAD-R02', 'RAD-R02a', 'VEN-R02', // AC10 Calm Rune printings
  'OGN-247/298', 'OGN-299/298', 'OGN-299*/298', // AC11 Daughter of the Void (Kai'Sa Legend)
  'OGS-017/024', // AC11 an OGS Starter Legend (Dark Child)
  'OGN-281/298', 'OGN-292/298', // AC12 battlefield; AC17 The Dreaming Tree
  'RAD-009/167', // AC13 no cardTypeIds / domainIds
  'SFD-200/221', 'OGN-019/298', // AC14 power "C " and power ""
  'OGN-235/298', 'OGN-036/298', // AC16 Karma tagged vi (Vi, Destructive makes "vi" a champion)
  'OGN-109/298', // CARD-026 Dr. Mundo, tag dr.mundo
  'RAD-123/167', // CARD-028 mightBonus, effect
  'VEN-190*/166', // CARD-045 recordType ["Signature","Overnumber"]
  'RAD-149/167', 'RAD-114/167', // CARD-039 Riven, The Exile
];

const src = process.argv[2];
if (!src) {
  console.error('usage: node generate.mjs <saved riftbound-content-v1 response.json>');
  process.exit(2);
}
const raw = JSON.parse(readFileSync(src, 'utf8'));
const wanted = new Set(IDS);
const sets = raw.data.sets.map((s) => ({ ...s, cards: s.cards.filter((c) => wanted.has(c.id)) }));
const found = new Set(sets.flatMap((s) => s.cards.map((c) => c.id)));
const missing = IDS.filter((id) => !found.has(id));
if (missing.length > 0) {
  console.error(`not in the response: ${missing.join(', ')}`);
  process.exit(1);
}
const out = { data: { ...raw.data, lastUpdated: FIXTURE_LAST_UPDATED, sets }, metadata: raw.metadata };
const file = path.join(path.dirname(fileURLToPath(import.meta.url)), 'riot-contents.fixture.json');
writeFileSync(file, `${JSON.stringify(out, null, 2)}\n`);
console.log(`wrote ${file}: ${found.size} printings in ${sets.length} sets`);
