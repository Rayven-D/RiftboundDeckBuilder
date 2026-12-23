// SPEC-021 AC 6 (H-1512): the full-pull link counts on the local 2026-12-14 TCGCSV cache. The cache is TCGplayer data
// and git-ignored (the repo is public), so this runs only where `data/cache/tcgcsv/2026-12-14/` exists and skips
// everywhere else (CI). Reads the files from disk; no network.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { linkPrices, printingRefs, type CardSnapshotLike, type GroupData } from '../src/price-link';

const ROOT = join(__dirname, '..', '..');
const CACHE = join(ROOT, 'data', 'cache', 'tcgcsv', '2026-12-14');
const read = (f: string): unknown => JSON.parse(readFileSync(join(CACHE, f), 'utf8'));

describe.skipIf(!existsSync(join(CACHE, 'groups.json')))('SPEC-021 AC 6 full pull on the local 2026-12-14 cache', () => {
  it('PRICE-020 to PRICE-025 AC 6: 1,394 linked, 7 name mismatches, 14 no match, no product claimed twice', () => {
    const groups = (read('groups.json') as { results: GroupData['group'][] }).results.map((group) => ({
      group,
      products: (read(`${group.groupId}.products.json`) as { results: GroupData['products'] }).results,
      prices: (read(`${group.groupId}.prices.json`) as { results: GroupData['prices'] }).results,
    }));
    const snap = JSON.parse(readFileSync(join(ROOT, 'data', 'cards.json'), 'utf8')) as CardSnapshotLike;
    const r = linkPrices(printingRefs(snap), groups);

    expect(r.stats.linked).toBe(1394);
    expect(r.stats.nameMismatch).toEqual(['OGN-271/298', 'OGN-272/298', 'OGN-273/298', 'OGN-274/298', 'SFD-T01', 'SFD-T02', 'SFD-T03']);
    expect(r.stats.noMatch).toEqual([
      ...['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08'].map((t) => `UNL-${t}`),
      ...['T01', 'T02', 'T03', 'T04', 'T05', 'T06'].map((t) => `VEN-${t}`),
    ]);
    expect(r.sharedProduct).toEqual([]);
    const ids = Object.values(r.p).map((v) => v.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(1401);
    // PRICE-024 (v0.2): 412 = 386 single-number products plus 26 pair products.
    expect(r.stats.unlinkedProducts).toBe(412);
    // PRICE-041 note: none of the 1,401 linked printings lacked a market price on 2026-12-14.
    expect(Object.values(r.p).filter((v) => v.n === undefined && v.f === undefined)).toEqual([]);
    // PRICE-110: far under Firestore's 1 MiB document limit.
    expect(JSON.stringify(r.p).length).toBeLessThan(200_000);
  });
});
