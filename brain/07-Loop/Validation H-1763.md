---
tags: [loop, validation]
board: H-1763
---
# Validation H-1763

2026-12-24 · H-1763 (stand-in list, promo versions, rules; SPEC-001 0.9.0, SPEC-021 0.3.0) · commit f314a8e7, `loop/H-1763-stand-in-list` · **PASS**

The validator ran no tests, build or lint in this run (the test slot was in use). Test results are the builder's, on the same commit.

### Checks
- **Reused from the builder (f314a8e7):** `npm run test:functions` 202 passed, 1 skipped (13 files passed, 1 skipped), with the functions build in the same log; `npm run test:rules` 142 of 142 in 14 files. Both logs opened; both end with code 0. They print totals only, no test names.
- **The skipped file** is `price-link-cache.test.ts` by deduction: it is the only skip condition not met (no 2026-12-14 TCGCSV cache on this computer). It tests `linkPrices`, which this change does not touch.
- **Rules by script on TCGplayer's own product list** (`data/cache/riot-gaps/2026-12-24/coverage.json`, 412 products, git-ignored): 98 stand-ins on 97 codes, 26 pairs, 29 with no set, 191 promo printings, one `!` id (Jarvan IV). All equal the spec's counts. The three normal and oversized pairs link to the normal product. All gone, then all back: the same list.
- **Price document, old code against new code, by script:** the same JSON in 6,000 random runs and in one run over all 1,415 printings, with the list missing, on and off.
- **Ids, by script:** 6,000 random histories of 6 runs (renumbered, renamed, withdrawn, Riot adding `SFD-R01`). No id changed card, none was lost, every `was` value was an entry, no `gone` entry had a price, and the function could read back every list it made.
- **Off switch:** kept as stored, and read again inside the write's transaction. It becomes `true` only when the document or field does not exist.
- **Firestore rules, read:** one new block, `get` for signed-in users, no list or write. No other block changed and no wildcard rule matches the path.
- **Size, by script:** the 98 entries without prices plus `promo` are 13 KB as JSON; 4,000 long entries are about 820 KB. The limit is 1 MiB.
- **No live call, no data:** each test that runs the sync replaces the HTTP call, and the emulator ignores the scheduled function. The only real product id in the added test code is 652799, which was already in the fixtures and the spec.
- **Lessons:** L-001, L-003, L-007, L-033 and L-036 applied. API Contracts 1.104 and Cloud Functions agree with the code. Each skip condition matches PRICE-011.

### Failures
None.

### Notes
- **A product with no `productId` would stop the prices.** Input: SFD `R01` `Fury Rune` without `productId`. `buildStandIns` returns an entry with `id: undefined`, Firestore refuses the write, and neither document is written; before this change the prices would have been written. With `productId` null or text, the write goes through, but the next run finds the list unusable and leaves it frozen until it is repaired by hand. TCGCSV is not known to send this. PRICE-013 names only an unusable stored list and a failed build, and AC 39 lets a failed write change neither document, so this is not a failure. Checking the new list with `readStandInList` before the write would close it.
- **Out-of-date test comment:** `stand-ins.test.ts` says AC 38 names product 900001. The spec now says 900033, and the test has the two ids swapped (rune 900001, Gust 900033). The behaviour tested is the same.
- **Changelog warning from the pre-check:** harmless. The 0.8.0 line only lost its "Current:" label, and 0.7.2 moved word for word to the archive.
- Not deployed. The function and the Firestore rules need RJ's OK.
