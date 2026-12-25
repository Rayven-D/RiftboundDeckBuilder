---
tags: [loop, validation]
board: H-1764, H-1769, H-1772, H-1773, H-1774
---
# Validation H-1764 H-1769 H-1772

2026-12-24 · stand-ins in the app, special sets and promo stand-ins, a bad list entry never stops the prices · commit e1f8c443, `loop/H-1764-stand-ins-app` · **H-1764 FAIL (PASS on retry 2 and 3, below) · H-1769 PASS · H-1772 PASS · H-1773, H-1774 PASS by reading (retry 3)**

H-1764 fails on missing proof, not on a fault found: 15 browser test files, the scan tests among them, have not run on this branch.
The validator ran no tests, build or lint (limit of this run). All test results are reused from GitHub.

### Checks
- **Reused, 180af469** (run 51724741122): unit 4389 of 4389 in 271 files, lint, build (first download 580.08 kB), emulator tests 42 of 42, browser 410 passed, 1 skipped, 2 failed. The `ci/` copy adds only workflow files. Since then only the stand-in browser test, four test titles and documents changed.
- **The 2 failures are closed:** `stand-ins-h1764.e2e.ts` passed 20 of 20 (4 tests, 5 times) with the fix b07363e7 (run 51728395097, a copy of that commit plus workflow files). A run of the unfixed file failed again (51728103033).
- **Reused, 68eb5e6f** (run 51722535153): functions 218 passed, 1 skipped; rules 142 of 142. `functions/`, `shared/` and `firestore.rules` are the same on e1f8c443.
- **H-1772:** the test covers a `productId` that is missing, null and text. Prices equal the usual run, no list write, and the error log says "could not be built: entry SFD-R01".
- **H-1769:** the tests for SPEC-001 ACs 33 to 36, SPEC-021 AC 45, SPEC-003 ACs 83 and 84, SPEC-007 ACs 107 and 108 and SPEC-014 AC 26 were read and assert what the ACs say. The case marked both foil and promo is there. Tile screenshots opened at 1440 and 390, dark and light, and two dialogs (from the run's `browser-7` files): chips, order, landscape battlefield, label and Promo row are right.
- **Review fixes, read with their tests:** each test asserts something the old code gets wrong (judged by reading, not by running the old code; only the browser test was run unfixed).
- **Replace import, by script:** a copy of the `keepHeldIds` logic on 300,000 random cards with up to three ids per printing. Total, copies per printing and marks per kind always stayed the file's, and no id had more marks than copies.
- **`|` in tile ids, read:** mark tiles, history reopen, bulk delete and bulk tags all turn the tile id back into the stored id, with the card key beside it.
- **Stored records:** `stand-ins-kept.spec.ts` compares collection, folders, decks, tags and wishlist as data (not as bytes, change times left out) through other saves and a reload: no list, unreadable, another version, off, full, replaced, renumbered, gone. All equal.
- **Legality:** the evaluator reads the snapshot's own catalog (`catalog.riot`); same object with the list off and full.
- **Pictures and data:** a stand-in copies a Riot printing's `art`; no web address is in the added code. Test lists are invented; real product ids are only those the specs name.
- **Unit log:** NG0912 and NG0955 warnings; the same NG0955 key is in combined's log (7bd4ce8b), so it is not from this change.
- **Lessons:** L-001, L-002, L-003, L-007, L-014, L-020, L-035, L-036, L-039.

### Failures
- **H-1764 · test-not-run · Accept "existing scan tests still pass".** Expected: the scan browser tests pass with this code. Actual: the browser jobs leave out `camera-scan-*` (14 files) and `prices-h1513.e2e.ts`; every earlier run of this branch that had camera jobs was cancelled. Only the scan unit tests and two scan emulator tests ran. `camera-scan-h1229`, `camera-scan-strip-h1569` and `prices-h1513` passed on 7bd4ce8b, which has no H-1764 code. This change touches what they use: `PriceData.doc`, deck and place totals, the scanner's card list.

### Skipped
- **H-1764 Accept "the H-1761 ACs pass":** H-1761 is not written yet, so there are no such ACs. The row can't be closed by its present text.

### Notes
- **SPEC-021 AC 41 has no test of its own.** The parts are tested: a stand-in's own entry in the price document, none when gone or off, place totals, and the chip and link for a printing in the document. No test opens an owned stand-in's card dialog with prices on. Not a failure; a test row is proposed.
- **Known items, none blocks dev:** without a deployed list no stand-in shows. Before the list goes live for users, H-1761's picture label outside Collection (CARD-086 is a MUST) and H-1773 (a typed number moving to another card) should be done.
- **Two small cases for H-1770 or H-1775:** where Riot reused an id, a trade picker row of the first card is not found by number (`trade-screen.ts:453`), and the tag usage count takes one of the two cards that share the id (`tag-edit.ts:227`). No data is lost.
- The pre-check's 7 version pins are in files other sessions own.

## Retry 2
2026-12-25 · H-1764 only · commit 0d515e4e · **H-1764 PASS** against its new Accept (scan matching is H-1777). H-1769 and H-1772 stay PASS.
The validator ran no tests (limit of this run); every result is reused, from logs it read.

- **Diff since e1f8c443:** no app code. Only this note and `collection-stand-ins.spec.ts` changed. The GitHub commits 86232869 and b53dc557 add only workflow files to 0d515e4e.
- **GitHub, run 51729992705:** types pass; unit 4396 of 4396 in 271 files; the 15 missing browser files: 394 passed, 1 skipped, 3 failed. `camera-scan-stack-h1600:223` (320 wide, 3 s a read) is among the passes as a declared `test.fail` known limit.
- **New tests:** SPEC-021 AC 41 (5 cases: listed, gone, list off, switch off, document off) and SPEC-007 AC 96's last clause (2 cases) assert what the ACs say. The page file passed, 20 of 20. They close the AC 41 note above.
- **Scan code:** H-1764 changes no scan file. The shared code the scanner uses did change (`add-list`, `card-search`, `foil-option`, `card-art`, `price-data`), and by reading none of it sets focus, handles Enter or decides when a card is read or asked about.

The three failures do not leave "existing scan tests still pass" unproven. Each fails with the same message on a commit without H-1764's code, and each passes on the laptop at 0d515e4e (21 of 21: 3 rounds).

| Test | 0d515e4e on GitHub | Without H-1764, on GitHub |
|---|---|---|
| `camera-scan-strip-h1569:607` (AC 85) | full run failed; repeats 3 of 10 failed | e4af3620: 2 of 10 failed |
| `camera-scan-strip-h1569:1781` (AC 109, "another name, then its own") | full run failed; repeats 1 of 10 failed | e4af3620: 0 of 10; 519ab938: failed in the full run, then 0 of 10 |
| `camera-scan-low-confidence-h1710:58` (AC 170) | failed, picker after 1470 ms, not 2500 | 99a60887: failed, 925 ms; 519ab938: failed, 900 ms |

- **Limits:** the proof for `:1781` is the thinnest, one failure without H-1764, on the scanner branch, whose scan code differs. The causes given for the two strip tests are not shown by the logs, and their fixes have not run.
- **`:58` is not a rare flake:** it failed in all 3 GitHub runs read, always too early. Either the test's clock or the 2.5 s rule is wrong there; a row is proposed.

## Retry 3 (short, reading only)
2026-12-25 · H-1764 (what changed since 0d515e4e), H-1773, H-1774 · commit 3611c8a2 · **H-1764 PASS · H-1773 PASS · H-1774 PASS, by reading only**
**Nothing was run except the pre-check and git. The PASS counts only once GitHub's full run on 3611c8a2 is green.** The laptop result (6 card dialog files, 49 of 49) and run 51742115142 are the builder's reports; no logs were opened.

- **Merges:** conflicts were only in `brain/`. `functions/`, `shared/`, `firestore.rules` and `data/` equal 0d515e4e. Against 054c3e34, only three files that the icons changed differ (`card-dialog.ts`, `wishlist-details.ts`, `friend-wishlist.ts`), each only by this branch's own lines. No changelog line, Spec Index row or board row is lost or doubled. Pre-check against dev: 0 FAIL, 4 WARN, all on the card data and card symbols specs, from the other branches.
- **H-1773:** Previous, Next, `[`, `]` and another printing all commit first, to the card still shown. A number whose row is gone is dropped. A save still waiting keeps its own card, and the boxes are redrawn from the new card. A deck link and Close save on blur, as COLL-139 (d) says; Escape discards. No way found for a number to reach another card.
- **H-1774:** gone: its own code, last in the list. Off, or replaced by Riot: Riot's printing. Reused by Riot: this card's own `<id>!<cardKey>`. Found nowhere: its code. Any entry: Any printing, nothing added. Nothing is saved until the user picks.
- **Prices and pictures (CARD-087 (d)):** `priceId` is set only where Riot reused the id. The dialog, Wishlist details and friend details read the card's own price; the grid's price filter, sort and chip already did.
- **`allLocked`:** one case was right and now shows nothing: your only copy is in a locked deck under another id of the same printing. H-1811's Accept already covers it. In return, "All in locked decks" no longer shows while folders can't be read.

Notes, none a failure:
- No test presses another printing ("You own N across all printings") with a typed number, none checks the friend details' price id, and none shows "All in locked decks" on a friend's Wishlist when it should.
- Closing without a blur (the system Back, or a phone browser that keeps the focus on a tap) loses a typed number. COLL-139 (d) saves only on Enter and blur, so this follows the spec.
- WISH-012's new text is *default, proposed*, but no Open question names it and it has no AC. For an id found nowhere the spec says "with its label"; the select shows only the code.
- The H-640 row says 0.51 changed only `entryId` and AC 109; it also changed COLL-144 (e).
