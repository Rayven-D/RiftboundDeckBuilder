---
tags: [loop, validation]
updated: 2026-12-25
status: open
---
# Validation H-1900 H-1901

2026-12-25 · H-1900 ([[Camera Card Scan]] 0.10.0, [[Card Data Model]] 0.12.0), H-1901 ([[Accounts and Sync]] 0.48.0) · `loop/board-2026-12-25-run5` at 0bcba7be, base a2833008 · **FAIL, provisional** (4 failures, all proof or spec text, no wrong behaviour proven; more results pending)

Reading-only pass: nothing heavy was run here.

## Checks run
- **Reused from the builder (877fefa4, GitHub run 51861068535), recounted from the saved results:** types, lint, build; unit 5,016 of 5,016 in 317 files, speed 2 of 2; main browser set 503 passed, 1 skipped; camera files 495 passed, 7 skipped; `camera-scan-star-h1900` 7 passed, 1 skipped (the count) in each of 3 tries; `notice-dialog` 15 of 15 in each of 3; `prices-h1513` 15; AC 61 168 of 168; H-1779 1 failure with its known message.
- Since 877fefa4 only `camera-scan-star-h1900.e2e.ts` changed (the count test and its helper). Pending below.
- **H-1901 tests catch the fault:** the saved counter-check log shows all five new notice tests failing on the old notice code.
- **L-002:** `NG0912` and the `move-dialog` `NG0955`, as in earlier runs; no unhandled error.
- **By script:** every changed MUST has a named test. Old MUSTs with none: SPEC-020 none; SPEC-010 SYNC-010, 011, 015, 064, 067, 070, 092, 117, 130, 131, 163, 165, 166; SPEC-001 CARD-001, 003, 007, 023a, 027, 046, 047, 040, 057, 071, 051.
- **Pre-check WARNs:** AC 147 has test titles (`notice-dialog.e2e.ts`). The old changelog lines of all three specs are still in the spec or its archived changelog; nothing lost or reworded.
- **CHECK lines:** claims about SYNC-162 (FRND-046) and CARD-094 (PRICE specs) still hold; no other spec names SCAN-021, 022, 025, 027 or 031.
- **RJ's answers:** spec and code agree: a `*` seen with no signed card asks, unsigned card first, with a line saying a `*` was seen; no star found adds the plain print at once. Own additions are marked *default, proposed*. No look for a normal card (SCAN-183, SCAN-184; tested by AC 223).
- **Functions (Jarvan IV):** the spec says it is live only after a deploy that needs RJ's OK. It is **not** live.
- **V-010, V-011, V-012:** nothing in the added lines; no picture files added. `firestore.rules` unchanged.

## Failures
| Row | Category | Check | Expected | Actual |
|---|---|---|---|---|
| H-1903 | test-gap | SPEC-020 AC 231; L-027 count | Each of the 45 prints with a `*` twin and the 45 signed pictures; 300 or more placements of real `a` and `*` prints on branch and base | 17 of 45 signed and their 17 twins; 85 signed placements a build |
| H-1904 | traceability | SPEC-001 AC 38 (L-003) | Copies under the old id in a folder, a deck and the wishlist, with a foil mark and tag, read as `RAD-176*/167` with the `RAD-176/167` picture | No test titled for it. The `was` mapping is tested (functions, `stand-ins.spec.ts`, `stand-ins-kept.spec.ts`), but the seeded Jarvan IV copy is in no folder, deck or wishlist and the picture isn't asserted |
| H-1905 | traceability | SPEC-010 ACs 146, 148 (L-037, L-003) | Three notices ("Test data loaded.", Undo, longest import), each dragged during its opening and after 2 s, 60 px both ways; a drag starting on Undo past the threshold closes and undoes nothing; a View deck drag opens nothing | "Test data loaded." not dragged in a browser; Undo only during its opening; import notice only after opening and only leftwards; no past-threshold drag starting on a button; no View deck case |
| H-1906 | spec-drift | SPEC-020 section V (L-036) | The spec says what the build does and what is measured | SCAN-183 (g) names a card taken away or swapped; the build ends the look on any movement event (`ScanDecider.moved`) and adds the plain print. Section V and Open question 53 (g) still say nothing was measured |

## Real cards (ACs 231, 232)
Riot's pictures through a fake camera on the PC, five lays each. Recounted from the lines.

| Set of lays | Build | Lays | Star | Plain | Asked, other reason | Nothing |
|---|---|---|---|---|---|---|
| Signed, 17 prints | new | 85 | 59 | 6 | 14 | 6 |
| Signed, same 17 | previous | 85 | 55 | 9 | 15 | 6 |
| Signed without VEN-195* | new | 80 | 59 | 1 | 14 | 6 |
| Signed without VEN-195* | previous | 80 | 55 | 6 | 13 | 6 |
| Unsigned twins, 17 | new | 85 | 0 | 65 | 18 | 2 |
| Battlefields turned right, 4 | new | 20 | 0 | 19 | 0 | 1 |
| Control, 4 | new | 20 | 0 | 20 | 0 | 0 |
| Control, 4 | previous | 20 | 0 | 20 | 0 | 0 |

- **False stars:** 0 in 125 unsigned lays. **Missed stars:** 1 on the new build and 6 on the previous one, without VEN-195*.
- **Changed lay by lay** (80): 5 plain became star; 1 star became a question (SFD-223*, set code read as SFO). Nothing wrong was added by that.
- **VEN-195\*:** Riot's own picture shows "195/166" without a star, so its 5 lays can't show one. We don't know whether the printed card has a star.
- **Added time:** 4 second looks, about 230 ms (p95 313 ms), none ran to the limit. Control, laid to added: median 1,384 ms against 1,291 ms, p95 3,128 against 2,914 (one run each, so the run's spread is not known).
- **Second row:** one, VEN-192/166 darker, then VEN-190/166. Pending.
- **AC 231 judged:** the sample shows the look helps and invented no star, but it is 17 of 45. The AC is not met as written.

## Not measured
- Glare and a dark room not measured. Nor a real phone's speed, Safari on an iPhone, or physical and foil cards.
- Battlefields turned right were measured for sharpness only: 60 of Riot's 77 landscape prints (17 stored upright were skipped), lowest 3047, median 3805, with some blur 243; turned left 2019 and 186; the limit is 15.
- Older scanner pictures were not retaken: no template or style changed, and none of the cards shown has a `*` print.

## Pending
- VEN-192 dark on both builds (one lay added a second row; cause unknown). If it repeats on the new build only, it is a wrong card (L-027).
- Functions tests and build on the merged state (81 of 81 before the merge).
- `camera-scan-signout`, `displayed-cards-h1892`, password sign-in on the merged state.
- Types, lint and `camera-scan-star-h1900` on 5abf2c16 and 0bcba7be.
- Firestore rules tests left out on purpose (no rules change).
- **H-1901:** RJ's try on a phone on staging is open (not a failure).

## Proposed board rows
| ID | P | Owner | From | Item | Accept |
|---|---|---|---|---|---|
| H-1903 | P1 | builder | validator | Finish the real-card count (H-1900): the other 28 signed prints and their twins, plus L-027's `a` and `*` placements against the previous build. If a sample is enough, ask spec-writer to say so in AC 231 (*default, proposed*) first | AC 231 passes as written; no new wrong card or second row |
| H-1904 | P1 | builder | validator | Test SPEC-001 AC 38's second part (H-1900) | A test named for AC 38 asserts folder, deck, wishlist, foil mark, tag and picture for `RAD-176*/167`, and passes |
| H-1905 | P1 | builder | validator | Test the missing cases of SPEC-010 ACs 146 and 148 (H-1901) | Each case in the failure row has a passing browser test that measures the drawn box |
| H-1906 | P3 | spec-writer | validator | SPEC-020: SCAN-183 (g) covers movement; section V and Open question 53 (g) say what was measured | Spec and build agree |
