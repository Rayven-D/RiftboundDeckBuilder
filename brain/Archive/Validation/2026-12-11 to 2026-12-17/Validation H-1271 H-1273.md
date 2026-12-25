---
archived: true
archived_on: 2026-12-24
reason: finished validation note
tags: [loop, validation]
---
# Validation H-1271 H-1273

2026-12-12 · H-1271, H-1272, H-1273 ([[Camera Card Scan]] SPEC-020 0.2.10, SCAN-022, SCAN-028, SCAN-053, ACs 57 to 60) and the release state of `loop/scan-release-fixes` at 60901b1 (origin/dev a068b11 plus 4 commits) · **PASS** (all three Accepts met) · checks: V-008, V-009, V-010, V-011, V-012 (none touched), lessons L-001, L-002, L-003, L-007, L-011, L-014, L-019, L-020, L-023, L-024, L-025, Accept of each row, own measured scanner runs · rows filed: H-1275 (P1), H-1276 (P1), H-1277 (P3).

**Failures (the Accepts pass; these are new findings)**
- spec-drift (H-1275, H-1276): a card held with a small hand shake still gets a wrong card added, then counted again. One confident misread of a nearby code (`OGN 200/298` c88, `OGN 260/298` c71, `OGN * 205/298` c63) locks that card as an exact code, which SCAN-028 0.2.10 allows while the last card is in view; the real card's next sure read locks it again. 11 of 27 runs at 60901b1 (Herald of the Arcane 9 of 9, Battle Mistress 2 of 9, Daughter of the Void 0 of 9). The same runs on a068b11 counted the card again in 17 of 18 (up to x6), so this change is a large improvement, but the sweep's "a wrong card is added" is not gone.
- pins (H-1277): [[UI Index]] still gives the brief as SPEC-020 0.2.9.
- docs (H-1277): the Summary says "Open questions 1 to 29" (30 is new); the SCAN-100 table has no row for the new tuned values; frontmatter `updated` and `as_of` are 2026-12-11.

**Runs on 60901b1 (one heavy suite at a time)**
- `web/`: lint clean; build OK with no size warnings (initial 598.16 kB raw, scan-screen chunk 96.93 kB); `check:changelog-release` and `check:privacy-release` pass; unit 220 files, 3535 of 3535, no `NG0` or unhandled errors (H-1258 did not fail).
- Full e2e: 443 passed, 1 skipped, 1 failed (34.3 min). The failure is `bulk-tags.e2e.ts:73` (COLL-027 AC 84, AC 87, Tab did not reach the Tag box), a file this branch does not touch; rerun with `--repeat-each=4`: 4 of 4 pass. It was flaky before (H-1174), so it is a note, not a row. H-1241's add-cards test passed.
- Emulator suite on JDK 21.0.13 (ports 9099, 8080, 5001, 4400 were free): 9 of 9.
- The screenshots the runs rewrote in `brain/07-Loop/` were restored; my temporary spec files and the base worktree were removed.

**My own runs, real reader, the card fixed in the stream (not following the guide box), cards and positions other than the builder's**
- Still card 20 s at 390, list open: 12 of 12 stayed x1 with one buzz (OGN-247, OGN-265, SFD-203, OGN-147, OGN-001, RAD-010; seven positions, scale 0.94 to 1.08). List closed: 6 of 6. 1440: 2 of 2. 60 s, list open and closed: 2 of 2.
- P1 no. 2 with the reader as it is (the builder's AC 58 test raises every read to confidence 90): Remove, Remove before the pause ends, Remove another row, Undo, Start over, each 15 s with the card in view, 3 runs each at 390 (three cards) and 1 at 1440: 20 of 20 added nothing. Then taken away 1.2 s or 3 s (no tray change) and shown again: re-added in 14 of 16 across both sizes; the 2 misses were my test reading the list before Remove or Undo had been saved, and the fixed rerun at 390 (Remove and Undo, 3 runs each, away 1.2 s) was 6 of 6.
- Taken away about 1 s and shown again: counted again in 6 of 6 (110 to 300 ms); in the pause: counted after it. Straight swap to another card with no gap: locked in 6 of 6 (75 to 183 ms), and back to the first: counted.
- Add another, then 15 s still: stays x2; away and back: x3. Picker choice: no ask and no add for 15 s; Skip on a name-only card: quiet 12 s; a coded card then locks in 361 ms; a name-only card after it opens the picker in 1.4 s.
- Hide and show three times with the card in view, list open and closed: no extra count; away and back counts.
- Focus on Try again while the page hides and shows (camera still failing, and recovered): stays on Try again, never the body.

**Read and checked**
- ACs 57 to 60 and every one of the 63 MUST IDs are named in test titles (scripted grep). The tests assert the clauses, with three gaps covered by my runs: AC 57's 60 s runs at 20 s unless `AC57_MS` is set; AC 58 uses a reader with confidence raised to 90; AC 60's "Try again, then the page hides and shows" has no e2e test (only the unit level and my run).
- Pins: SPEC-020 0.2.10 in the Spec Index, the brief, [[API Contracts]], the board rows; no Depends-on or `pins:` line cites an older SPEC-020 (scripted, wrapped lines joined); only [[UI Index]] is stale (above). Depends-on brackets unchanged.
- [[API Contracts]]: header 1.75, section pins 0.2.10, changelog v1.75; no earlier change uses 1.75 (L-025).
- Over-claims: none. Every new rule in SCAN-022, SCAN-028, ACs 57 to 60 and Open question 30 is marked *default, proposed*; no RJ words were added or changed.
- CRLF: all 15 changed text files are CRLF in the working tree; `git diff --check` is clean.

**Notes**
- If the tray is opened or closed while the card is away, it must stay away about 2.3 s (the 1.5 s layout hold plus the 0.8 s soft gap) before it counts again; at 1.9 s it was still "Already added" for a card that was no longer on the list (in spec, *default, proposed*).
- Release view: the Accepts of H-1271 to H-1273 are met and the suites are green apart from one known flake. H-1275/H-1276 is the same kind of problem as the sweep's blocking finding 1 (a wrong card on the list), now only when the card moves. Every card still goes through the import review before it is saved. Real phones are untested.
