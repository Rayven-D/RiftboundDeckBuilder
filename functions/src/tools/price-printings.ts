// SPEC-021 section C (H-1512): build step, run by `npm run build` after tsc. Extracts what price linking needs from the
// card snapshot `data/cards.json` (ADR-0013) into `lib/price-printings.json`, which deploys with the functions and is
// read by `syncTcgPrices` (price-sync.ts `bundledPrintings`). A new card snapshot reaches the sync on the next
// functions deploy; until then a new printing is no match (PRICE-042).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { printingRefs, type CardSnapshotLike } from '../price-link';

const lib = join(__dirname, '..', '..', '..');
const snap = JSON.parse(readFileSync(join(lib, '..', '..', 'data', 'cards.json'), 'utf8')) as CardSnapshotLike;
const refs = printingRefs(snap);
writeFileSync(join(lib, 'price-printings.json'), JSON.stringify(refs));
console.log(`price-printings.json: ${refs.length} printings`);
