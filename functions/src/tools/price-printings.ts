// SPEC-021 sections C and O (H-1512, H-1763): build step, run by `npm run build` after tsc. Extracts what price linking
// and the stand-in list need (printings with their card and names, and the set sizes) from the
// card snapshot `data/cards.json` (ADR-0013) into `lib/price-printings.json`, which deploys with the functions and is
// read by `syncTcgPrices` (price-sync.ts `bundledSnapshot`). A new card snapshot reaches the sync on the next
// functions deploy; until then a new printing is no match (PRICE-042).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { printingRefs, setSizes, type CardSnapshotLike, type SnapshotRefs } from '../price-link';

const lib = join(__dirname, '..', '..', '..');
const snap = JSON.parse(readFileSync(join(lib, '..', '..', 'data', 'cards.json'), 'utf8')) as CardSnapshotLike;
const refs: SnapshotRefs = { sets: setSizes(snap), printings: printingRefs(snap) };
writeFileSync(join(lib, 'price-printings.json'), JSON.stringify(refs));
console.log(`price-printings.json: ${refs.printings.length} printings, ${refs.sets.length} sets`);
