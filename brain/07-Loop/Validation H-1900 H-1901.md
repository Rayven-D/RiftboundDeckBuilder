---
tags: [loop, validation]
updated: 2026-12-25
status: done
---
# Validation H-1900 H-1901

2026-12-25 · H-1900 ([[Camera Card Scan]] 0.10.0, [[Card Data Model]] 0.12.0), H-1901 ([[Accounts and Sync]] 0.48.0) · `loop/board-2026-12-25-run5` at d7f42186, base 528490c8 · **PASS, pending `camera-scan-signout` on the merged state** (see Retry 1)

First check, at 0bcba7be (base a2833008): FAIL, 4 gaps in proof or spec text, all closed in Retry 1. The sections up to Retry 1 are that first check.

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
Never filed: all four were closed in the same PR (Retry 1).

| ID | P | Owner | From | Item | Accept |
|---|---|---|---|---|---|
| H-1903 | P1 | builder | validator | Finish the real-card count (H-1900): the other 28 signed prints and their twins, plus L-027's `a` and `*` placements against the previous build. If a sample is enough, ask spec-writer to say so in AC 231 (*default, proposed*) first | AC 231 passes as written; no new wrong card or second row |
| H-1904 | P1 | builder | validator | Test SPEC-001 AC 38's second part (H-1900) | A test named for AC 38 asserts folder, deck, wishlist, foil mark, tag and picture for `RAD-176*/167`, and passes |
| H-1905 | P1 | builder | validator | Test the missing cases of SPEC-010 ACs 146 and 148 (H-1901) | Each case in the failure row has a passing browser test that measures the drawn box |
| H-1906 | P3 | spec-writer | validator | SPEC-020: SCAN-183 (g) covers movement; section V and Open question 53 (g) say what was measured | Spec and build agree |

## Retry 1

2026-12-25 · d7f42186, base origin/dev 528490c8 · **PASS, pending `camera-scan-signout` on the merged state**. Reading only: nothing heavy was run here.

### The four gaps
| Gap | Result |
|---|---|
| H-1903 | **Closed.** AC 231 is met as written: all 45 signed prints and all 45 twins, five lays each. L-027's 300 lays per build is met on the new build only (below) |
| H-1904 | **Closed.** The AC 38 test in `stand-ins-kept.spec.ts` checks folder, deck, wishlist, foil mark, tag, counts and picture under the old id, that Aphelios is unchanged, and that nothing stored is rewritten |
| H-1905 | **Closed.** The three notices are each dragged while opening and after 2 s, 60 px right then left, measured on the drawn box. Drags from Undo, OK and Open, short and past the threshold, press nothing. AC 148 now names Open: no notice has View deck since H-1422 |
| H-1906 | **Closed.** SCAN-183 (g), AC 229 and Open question 53 (f) say any movement ends the look, as `ScanDecider.moved`, `picture` and `handleSoft` do. Section V's numbers match the lines |

### Real cards, recounted from the raw lines
| Set of lays | Build | Lays | Star | Plain | Asked | Wrong card | Nothing |
|---|---|---|---|---|---|---|---|
| Signed, all 45 | new | 225 | 160 | 7 | 33 | 0 | 25 |
| Signed, first 17 | previous | 85 | 55 | 9 | 15 | 0 | 6 |
| Unsigned twins, all 45 | new | 230 | 0 | 167 | 50 | 0 | 13 |

| Alternate arts, 20 prints, three ways | Lays | Right | Base print | Asked | Nothing | Second rows |
|---|---|---|---|---|---|---|
| New | 60 | 51 | 3 | 5 | 1 | 0 |
| Previous | 60 | 50 | 4 | 5 | 1 | 1 |

- **VEN-197\*** (4 star, 1 nothing) was laid alone; its raw lines were added to the summary after this pass, by the builder session, and match the totals.
- **False stars:** 0 in 230. **Missed stars:** 7; five are VEN-195\*, whose picture shows no star. The others are SFD-225\* moved and OGN-310\* darker.
- **Alternate arts:** the same result on both builds in 59 of 60 lays. RAD-020a still was wrong on the previous build only.
- **L-027's 300 lays of `a` and `*` prints, with the 24 side-by-side pairs:** new 309, previous 169. The previous build is short, as agreed with the orchestrator. I judge it enough to pass: the same-card comparisons show no new wrong card and fewer missed stars (1 against 6 without VEN-195\*).
- **What that leaves open:** 28 signed prints were never laid on the previous build, so whether their 19 questions and 19 "nothing" are old is not proven. The first 17 gave almost the same on both (14 and 15 questions, 6 and 6 nothing).
- Second rows were watched for 3 s after a signed card and 1.5 s after the others, so a later one would be missed.

### Test results
- **Reused, GitHub run 51871375836 on 693a428d (its test copy differs only in workflow files), recounted from the saved results:** types, lint, build; unit 5,018 of 5,018, speed 2 of 2; main browser set 515 passed, 1 skipped; `notice-dialog` 17 of 17 in each of 3 tries; `camera-scan-star-h1900` 7 passed, 1 skipped (the count) in each of 3; AC 61 168 of 168. One failure, the known H-1779. d7f42186 changes the brain only.
- **Reused, the PC on 146b7244:** functions 228 passed, 1 skipped (the full price pull, which needs a cache); `camera-scan-signout` 4, `displayed-cards-h1892` 5, password sign-in 16.
- **L-002:** only the known `NG0912` and `NG0955`.
- **Merge 693a428d:** every line of both sides is there except version and pin lines, which take the newer number. The two sides changed no code file in common. SPEC-001 0.12.0, SPEC-010 0.48.0 and SPEC-020 0.10.0 are above dev's 0.11.1, 0.47 and 0.9.2.
- **Pending:** `camera-scan-signout` once more on the merged state.
- **Added after this pass (Session Orchestrator's decision, too little free memory on the PC):** sign-out test passed 4 of 4 on 146b7244; not repeated after the merge with dev, which changed no scanner or sign-out code. In the scanner folder the merge changed only two values that place the variant chip.
- Firestore rules tests left out on purpose: no rules change since run 4's 153 of 153.

### For RJ's staging list
- **Speed, open doubt.** Side by side (new against previous, mean): normal cards 1.16 s against 1.23 s, signed cards 1.49 s against 1.86 s. Dark unsigned twins: +0.45 s in 30 pairs, +0.45 s in 10 (probe), -0.14 s in 25 with the pages swapped; together 0.22 s slower in 65 pairs. The same build differs from itself by 0.49 s, so a small slowdown is neither shown nor ruled out. In the first count, runs about 40 minutes apart, signed cards took 0.2 to 0.8 s longer (median). The probe's numbers come from the summary.
- **Two old faults, on both builds, in board run 6 under H-1853:** VEN-192 dark followed by a wrong VEN-190 (previous 2 of 8, new 1 of 8), and OGN-308 bright added as OGN-303 (1 of 2 on each).
- **Not live:** the Jarvan IV correction needs a functions deploy with RJ's OK.
- **Not tested:** a signed card held in the hand, where movement ends the look; glare; a dark room; a real phone; Safari on an iPhone; physical and foil cards.
- **H-1901:** RJ's try on a phone on staging is still open.

### Note, not a failure
- Section V names the VEN-190 fault but not OGN-308 added as OGN-303, which was seen only in the side-by-side test. Its "6 second looks in all" covers the counts; the side-by-side test did not record looks.
