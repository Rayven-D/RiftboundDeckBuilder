---
tags: [loop, validation]
board: H-1640
date: 2026-12-23
---
# Validation H-1640

2026-12-23 · H-1640 (specs for in-app foil marking: SPEC-020 0.7.0, SPEC-007 0.47, SPEC-003 0.38, SPEC-005 0.49, SPEC-021 0.2.8; builder row H-1641) · **FAIL** (4 failures) · branch `loop/H-1640-foil-marking` at bb462cf3, diff `origin/dev...HEAD` = 15 specs + Handoff Board, `brain/` only.

## Checks run
- **Accept, RJ's words verbatim (L-011, scripted):** RJ's Q59 (board row text, double space in "5 seconds  at most" kept), Q60, Q61, Q62, Q63 and "But they'll still count as the named card in decks" each found character for character in [[Camera Card Scan]] section S, [[My Collection]] section V, [[Collection Import]] IMP-083 (m), [[Your Decks Ownership View]] OWN-173 and the [[Spec Index]] cells (Q62 quoted as a prefix, Q59 with "..." elision). W13 quote in SCAN-164 found in [[TCGplayer Prices]]. **One misquote:** "5 seconds at most" (one space) in the Camera Card Scan v0.7.0 Summary bullet and section S.
- **Accept, builder row filed:** H-1641 (builder) exists, lists every new requirement and AC (My Collection 95 to 97, Camera Card Scan 168 to 172, Collection Import 80, 81, Your Decks Ownership View 99); 11 cells like the other rows.
- **L-011 labels, Summaries, Open questions, Index cells:** checked every new requirement's Source column against RJ's words and each spec's Open questions. Failures H-1644 (default clauses not in any Open question) and H-1645 (clauses and Index cells that read as RJ's).
- **L-001 pins (scripted, wrapped Depends-on lines joined, `pins:`, "pinned at" prose, Spec Index cells, open board rows' Current pins):** own versions SPEC-003 0.38, SPEC-005 0.49, SPEC-007 0.47, SPEC-020 0.7.0, SPEC-021 0.2.8 match the Spec Index. Stale: [[Accounts and Sync]] `[[Your Decks Ownership View]]` v0.48 (wrapped line 127); [[Wishlist]] "SPEC-005 (pinned at 0.48 above". Claimed but absent: Collection Import 0.38 and My Collection 0.47 changelogs say they pin Camera Card Scan 0.7.0; neither has the pin. Other hits are history text or superseded SPEC-008. H-640 Current pins moved correctly. Spec Index history cells diffed cell by cell against `origin/dev`: only pin moves and new history entries, no history rewritten.
- **L-001 "unchanged / ignores" claims:** [[TCGplayer Prices]] Summary and Open question 18 still say the scan ignores marks (H-1643). No other live note says scans add only unmarked copies (grep over 01 to 05 and Current State; [[Firestore Data Shape]] line 265 "marks come only from imports ... and trades" is builder-owned, as-built, noted for H-1641).
- **L-001 counts:** COLL-140's figures (606 / 38 / 464 base; 126 / 154 / 11 Foil only) match [[TCGplayer Card Prices 2026-12-14]] 7.7; "1 to 2 rows per set, 12 in OPP" matches 3.6; "no foil field" matches [[Riot Content API Live Shape]] L18.
- **L-014:** none of the changed specs has an Impacts list. Storage rule: SCAN-163 (a) adds a foil count to the session list; SYNC-141 (d) says "printing codes and counts" and SYNC-091 the sign-out clear, both still hold.
- **L-019:** "(" and ")" balanced on every edited Depends-on and `pins:` line (scripted, new and `origin/dev` both 0).
- **L-032:** SCAN-160 (a) "never shown with no strip" agrees with SCAN-116 (d), (e) and SCAN-157 (d); the route is not built, so the load check is SKIPPED (no code).
- **V-009 docs:** every new wikilink resolves (scripted); `brain/04-UI/screenshots/H-1640/rj-scan-foil-checkbox-mockup.jpg` exists; new requirements numbered, new ACs Given/When/Then; AC numbers 168 to 172, 95 to 97, 80, 81, 99 and Open questions 49, 32, 46 are new and unique (Your Decks Ownership View's duplicate OQ 29 and 36 are on `origin/dev` too). CRLF kept in all 16 files.
- **V-010:** no metagame words in the new text ("share" is a place's share of marks).
- **V-008 lint, build, unit; e2e:** SKIPPED (no code, test, config or package change; diff is `brain/` only). No builder run to reuse.
- **L-025 / API Contracts:** out of scope at the spec stage (builder-owned, H-1641).

## Failures
1. pins · L-001 · Accounts and Sync pins SPEC-005 v0.48 and Wishlist prose "pinned at 0.48", expected 0.49; Collection Import 0.38 and My Collection 0.47 claim a Camera Card Scan 0.7.0 pin that is not there. → **H-1642** (spec-writer)
2. spec-drift · L-001 · TCGplayer Prices Summary "decks and the scan without marks" and Open question 18 "the scan ignore[s] marks" vs PRICE-033 / PRICE-061 0.2.8 (scan foil row at the Foil price); the 0.2.8 default is in no TCGplayer Prices Open question. → **H-1643** (spec-writer)
3. docs · L-011 · Default clauses not named in any Open question: Camera Card Scan OQ 49 misses SCAN-160 (a), (b) forced colours, (d), (g), SCAN-161 (b), (e), SCAN-162, SCAN-163, SCAN-165 (e), SCAN-166 (Summary lists SCAN-161 to SCAN-163 as default); My Collection OQ 32 misses COLL-139 (a) exclusions, (c) scope per place, (d), (g); Collection Import OQ H-1640 misses (m6) `u`, (m2) In decks order and read-only decks, (m3) merge rule, (m4). → **H-1644** (spec-writer)
4. over-claim · L-011 · "5 seconds at most" misquotes RJ's "5 seconds  at most"; SCAN-160 (g) and COLL-139 (d), (e), (g) not marked default in their Source columns; Spec Index SPEC-020 cell gives "kept list, review and commit with a foil count" and SPEC-007 cell "price document's Normal price, else variant kind" with no *default, proposed*. → **H-1645** (spec-writer)

## Notes
- During this run an untracked `brain/04-UI/H-1640 Foil Marking Brief.md` and a [[UI Index]] row appeared in the worktree, written by another session. H-1641 cites that brief. It is not in HEAD; the caller should commit it. Its section 7 lists spec points that conflict with SCAN-160 (for example the right edge inset by `--radius-lg`, a 40 px tab against SCAN-160's 44 px, and a 120 ms fade against SCAN-165's 150 ms). Those points need spec-writer rows when the brief lands. The mockups RJ approved are in the git-ignored `.claude/mockups/`.
- H-1641 is already `doing`; it should take in H-1642 to H-1645 (all text only).

## Retry 1

2026-12-23 · H-1640, H-1642, H-1643, H-1644, H-1645 (retry 1 of the spec stage) · **FAIL** (3 failures) · branch `loop/H-1640-foil-marking` at cc947343, diff `61cf7388..HEAD` = 7 specs + Handoff Board; whole change `origin/dev...HEAD` `brain/` only.

### Checks run
- **H-1642 (L-001 pins, scripted; wrapped Depends-on lines joined, `pins:`, "pinned at" prose, Spec Index version cells, open board rows' Current pins):** SPEC-003 0.38, SPEC-005 0.49, SPEC-007 0.47, SPEC-020 0.7.0, SPEC-021 0.2.8 everywhere they are cited; Accounts and Sync and Wishlist now 0.49. Only hits: superseded SPEC-008 and Deck Import's history "pinned at 0.28 since v0.33". Changelog pin claims checked: Camera Card Scan "Pins SPEC-003 0.38, SPEC-007 0.47" and TCGplayer Prices "Pin SPEC-020 0.7.0" are in `pins:`; My Collection "Pin SPEC-003 0.38 (in `depends_on`)" is in its Depends-on; Collection Import and My Collection now call Camera Card Scan a cross-reference, not a pin. **PASS.**
- **H-1643:** TCGplayer Prices Summary and Open question 18 now say a scan's foil row is priced at the Foil price (PRICE-061); new open Open question 30 holds the 0.2.8 default; W13 quote matches [[ADR-0016 TCGplayer Prices via TCGCSV]] line 86. **PASS.**
- **H-1645 (L-011 quote diff, scripted, case-sensitive, over Camera Card Scan, My Collection, Collection Import, Your Decks Ownership View, TCGplayer Prices, Spec Index and the brief):** Q59 (two spaces kept), Q60 to Q63, "But they'll still count as the named card in decks" and W13 found character for character; no "5 seconds at most" left. SCAN-160 (a), (d), (g) and COLL-139 (d), (e), (g) now default in their Source columns; Spec Index SPEC-020 and SPEC-007 cells mark the defaults. **PASS**, but see failure 3 (SPEC-003 cell, not in H-1645's list).
- **H-1644 (L-011, clause by clause over each Source column against its Open question):** the clauses try 1 named are now in Open questions 49, 32 and H-1640; further default clauses are not (failure 2). **FAIL.**
- **Brief and specs (the caller's check):** brief 7 (1) inset 14 px, (2) compact chip, (3) typable box, (4) above the place block, (5) 120 ms, (6) 40 px drawn with a 44 px hit area are all in SCAN-160 (b), (c), SCAN-161 (a), SCAN-165 (e), COLL-139 (a), (b), each *default, proposed*. Strings of brief 4 match SCAN-160 (f), SCAN-165 (b), COLL-139 (b), (f). Disagreements: corner radius and the compact chip's width condition (failure 1).
- **H-1640 Accept:** RJ's words verbatim (above); builder row H-1641 filed. Held back by failures 1 to 3.
- **L-019:** "(" and ")" balanced on every edited Depends-on and `pins:` line (scripted, HEAD and `origin/dev` both 0).
- **L-014:** no Impacts lists in the changed specs; no new storage rule.
- **V-009:** every new wikilink resolves (scripted); CRLF kept in every changed file; the brief is now in HEAD with a [[UI Index]] row.
- **V-010:** no metagame words in the new text.
- **V-008 lint, build, unit; e2e:** SKIPPED (diff is `brain/` only). No builder run to reuse.
- **L-025 / API Contracts, Firestore Data Shape:** out of scope at the spec stage (builder-owned, H-1641).

### Failures
1. spec-drift · brief vs spec · SCAN-160 (b) "8 px of corner radius" vs brief 1.2 14 px (`--radius-lg`); SCAN-161 (a) compact chip 16 px / 10 px on every list thumbnail vs brief 2.3, 7 (2) and Open question 49 (j) "at 22.5rem and narrower"; Open question 49 (b) "the 44 px size" vs SCAN-160 (b) 40 px drawn, 44 px hit. → **H-1646** (spec-writer)
2. docs · L-011 · default clauses in no Open question: SCAN-160 (c) no-cover and no-move, (f) description; SCAN-161 (a) key, (c) badge, (d) scans add unmarked; SCAN-165 (a), (c), (f); COLL-139 (e) and (b)'s label; IMP-083 (m1), (m5). Also "Builder: filed by the orchestrator." left in 5 places (Camera Card Scan Summary and changelog, My Collection Summary, Your Decks Ownership View Summary and changelog) and the Spec Index SPEC-020 cell, while H-1641 exists. → **H-1647** (spec-writer)
3. over-claim · L-011 · Spec Index SPEC-003 cell and Collection Import v0.38 Summary give the `setFoil` relabel and "no second storage" after RJ's quote with no *default, proposed*. → **H-1648** (spec-writer)

### Notes
- Try 1 missed failure 2's extra clauses (it listed a subset) and failure 3.
- H-1642 and H-1643 pass on their own; H-1645 passes on its listed points. H-1641 (builder, doing) should take in H-1646 to H-1648 (text only, plus the radius choice).

## Retry 2

2026-12-23 · H-1640, H-1646, H-1647, H-1648 (retry 2 of the spec stage) · **FAIL** (1 failure) · branch `loop/H-1640-foil-marking` at 6f744f65, diff `cc947343..HEAD` = 6 specs + Handoff Board; whole change `origin/dev...HEAD` `brain/` only.

### Checks run
- **L-011 clause by clause (by hand over every lettered clause, with scripted greps of each Open question):** SCAN-160 (a) to (h), SCAN-161 (a) to (e), SCAN-162 (a) to (f), SCAN-163 (a) to (d), SCAN-164, SCAN-165 (a) to (f), SCAN-166 against Camera Card Scan Open question 49 (a) to (s); COLL-139 (a) to (g), COLL-140 against My Collection Open question 32 (a) to (s); IMP-083 (m), (m1) to (m8), IMP-084 (c), (d) against Collection Import Open question v0.38 (a) to (o); OWN-173 (a) to (c) against Open question 46 (a) to (d); PRICE-033, PRICE-061 against TCGplayer Prices Open question 30. Every clause is RJ-quoted or named, except two (failure 1). All Summaries' default lists are in open Open questions. Spec Index SPEC-003, SPEC-005, SPEC-007, SPEC-020 and SPEC-021 cells mark every clause after RJ's quote *default, proposed*.
- **"filed by the orchestrator":** gone from every live note (grep over 02-Specs, 04-UI, Current State; the only hit is the H-1647 row text). TCGplayer Prices v0.2.8 says "Builder: with the H-1640 scan item" (H-1641).
- **L-011 quote diff (scripted, case-sensitive):** Q59 (two spaces kept), Q60 to Q63, "But they'll still count as the named card in decks" and W13 found in full in Camera Card Scan, Your Decks Ownership View, TCGplayer Prices and the Spec Index; every quoted phrase in the added text of `origin/dev...HEAD` that shares 4 words with an RJ quote is an exact substring, except the Spec Index SPEC-007 cell's "..." elision; the brief's RJ decided list matches too.
- **Brief vs specs (sections 1 to 3 and 7, point by point):** 1.2 (40 px drawn, 44 px hit, 14 px top corners, bottom square, 14 px inset), 1.3 (rise with the strip), 1.4 (2 px, colours, 3 s linear, both themes, still under reduced motion, 1 px `CanvasText`, CSS only), 1.5 (white 16 px 600 label, checkbox colours, whole tab the hit area, never disabled), 1.6 (no move, no-cover list, overlap figures at the four sizes, left 60 %, z-order), 1.7 (checked from the row, no-strip states, no timer, 120 ms `--ease-out` fade, no re-entrance), 1.8 (tab order, name, description, inside focus ring, not live, focus fallback), 2.1 to 2.4 (FOIL chip, strip badge, compact list chip only at 22.5rem and narrower, 64 px row, ", foil" names, review row name), 3.1 to 3.5 (place above the place block, not rendered, typable box, sizes, wrap, states, `disabledInteractive`, commit rule, switch in place, names, announcement, tab order) and 7 (1) to (6) all match SCAN-160 to SCAN-165, IMP-084 (d) and COLL-139. **H-1646 PASS.**
- **H-1648:** Spec Index SPEC-003 cell and Collection Import v0.38 Summary mark the `setFoil` relabel and no second storage *default, proposed*. **PASS.**
- **H-1647:** its listed clauses (1) to (3) are now named (SCAN-160 (c) through 49 (j), (p); (f) 49 (q); SCAN-161 (a), (c), (d) 49 (r); SCAN-165 (a), (c), (f) 49 (s); COLL-139 (b), (e) 32 (s), (r); IMP-083 (m1), (m5) (k), (l)) and (4) is fixed, but its Accept (every default clause of SCAN-160 to SCAN-166 named) fails on SCAN-160 (d) (failure 1). **FAIL.**
- **L-001 pins (scripted; wrapped Depends-on lines joined, `pins:`, "pinned at" prose, Spec Index version cells, open board rows' Current pins):** SPEC-003 0.38, SPEC-005 0.49, SPEC-007 0.47, SPEC-020 0.7.0, SPEC-021 0.2.8 own versions and Index cells match; every other hit is a changelog history line or the superseded Shared Cards and Lock-in; H-640 Current pins current. No pin moved since retry 1.
- **L-019:** no Depends-on or `pins:` line edited since retry 1; all such lines in `origin/dev...HEAD` balanced (scripted).
- **L-014:** no Impacts lists; no new storage rule since retry 1.
- **V-009:** every wikilink added since retry 1 resolves (scripted); CRLF kept in every changed file.
- **V-008 lint, build, unit; e2e:** SKIPPED (diff is `brain/` only). No builder run to reuse.
- **API Contracts, Firestore Data Shape:** out of scope at the spec stage (builder-owned, H-1641).

### Failures
1. docs · L-011 · (a) [[Camera Card Scan]] SCAN-160 (d) "It works while scanning is paused" is not RJ's and is in no part of Open question 49 (try 1 named it in H-1644; retry 1 missed it). (b) [[Your Decks Ownership View]] OWN-173's Source cites "Open question 46 (a)" for "`deckOwnership()` never reads `marks`", but Open question 46 names only the list of figures, the fill order, no mark shown and the price. → **H-1649** (spec-writer)

### Notes
- Wording nits, not failures: OWN-173's Source "(a, a)" reads as a typo; SCAN-163 (d) cites 49 (k) for "no promo from a scan" while (k) names only the foil count, review rows and commit (49 (m) "no promo box" covers it); SCAN-165 (e)'s `--ease-out` is in the Source ("the fade token and ease") but 49 (l) names only the token; COLL-139 (b)'s definition of `<m>` (unmarked plus foil-only, promo not counted) is named only through Collection Import Open question (k); Open question 49 (j) reuses SCAN-160's letters ((b), (d), (g)) inside the question's own lettering, which makes "49 (b)" ambiguous; the brief 1.7 still says "The spec says 150 ms" (the spec is now 120 ms; brief is ui-engineer-owned).
- H-1642 to H-1645 stay passed from retry 1; H-1644's Accept is not fully met while SCAN-160 (d) is open (H-1649 carries it). H-1641 (builder, doing) should take in H-1649 (text only).

**Gate 4 waived (2026-12-23):** after try 3 (retry 2) failed on two missing Open question mentions (H-1649, text only), the orchestrator session waived the 3-attempt gate and told this session to carry on. If spec validation fails a 4th time on anything other than a one-line text slip, H-1640 is parked as needs-RJ.

## Retry 3

2026-12-23 · H-1640, H-1647, H-1649 (retry 3, the 4th try of the spec stage) · **FAIL** (1 failure, text only) · branch `loop/H-1640-foil-marking` at c1cabf43, diff `f2c289ff..c1cabf43` = 3 specs + Handoff Board; whole change `origin/dev...c1cabf43` `brain/` only (the H-1641 builder's `web/` and `brain/05-Services/` commits are out of scope).

### Checks run
- **L-011 clause by clause (by hand over every lettered clause, each Source letter checked against the Open question text):** SCAN-160 (a) to (h) (Source letters (j), (n); (b), (j), (o); (j), (p); (c), (j), (t); (a); (h), (q); (j); (q) each name their clause), SCAN-161 (a) to (e) ((r), (j), (r), (r), (j)), SCAN-162 (49 (j)), SCAN-163 (49 (k), (m)), SCAN-164 (49 (f), [[TCGplayer Prices]] 30), SCAN-165 (49 (h), (l) now with `--ease-out`, (s)), SCAN-166 (49 (d), (m)); COLL-139 (a) to (g) and COLL-140 against My Collection Open question 32 (b) to (s) (now with COLL-139 letters inside the question and the `<m>` definition in (s)); IMP-083 (m), (m1) to (m8) and IMP-084 (c), (d) against Collection Import Open question H-1640 (a) to (o); OWN-173 (a) to (c) against Open question 46 (a) to (e); PRICE-033, PRICE-061 against TCGplayer Prices Open question 30. Every clause is RJ-quoted or named in an open Open question. **H-1649 PASS** (49 (t) names works-while-paused; 46 (e) names never-reads-`marks`, and OWN-173's Source cites it). **H-1647 PASS** (its Accept clauses all named). Failure 1 is the changelog / Spec Index / Source-cell half of L-011.
- **L-011 quote diff (scripted, case-sensitive):** Q59 (the full H-1640 row quote, two spaces in "5 seconds  at most") in Camera Card Scan and the brief; Q60 to Q63, "But they'll still count as the named card in decks" (6 in Your Decks Ownership View, 1 in Spec Index) and W13 (Camera Card Scan, TCGplayer Prices) found character for character; "5 seconds at most" (one space) only in the H-1645 row text, which quotes the old misquote.
- **L-001 pins (scripted; `pins:`, Depends-on blocks, "pinned at" prose, Spec Index version cells):** SPEC-003 0.38, SPEC-005 0.49, SPEC-007 0.47, SPEC-020 0.7.0, SPEC-021 0.2.8 match front matter, Spec Index and every live `pins:` (Camera Card Scan, Collection Import, Home Page, TCGplayer Prices, Your Decks Ownership View); other hits are history lines, the superseded Shared Cards and Lock-in, and the H-1642 row text. No pin moved since retry 2.
- **L-019:** no Depends-on or `pins:` line edited since retry 2.
- **L-014:** no Impacts lists; no new storage rule.
- **V-009:** every wikilink on added lines resolves; CRLF kept in every changed file.
- **V-010:** no metagame words in the added text.
- **V-008 lint, build, unit; e2e:** SKIPPED (spec stage, `brain/02-Specs` only in scope; no builder run to reuse).
- **API Contracts, Firestore Data Shape, `web/`:** out of scope (builder-owned, H-1641).

### Failures
1. docs · L-011 (H-1420 retry 5 and H-1640 try 3 additions) · the clauses H-1649 added are not named where the lesson asks: Your Decks Ownership View v0.49 Summary bullet and 0.49 history line state "`deckOwnership()` never reads `marks`" before "RJ's words give the rule" and their default lists omit Open question 46 (c), (e); Spec Index SPEC-005 cell omits the same; Spec Index SPEC-020 cell and the Camera Card Scan v0.7.0 Summary bullet omit 49 (t) (no catch-all); IMP-084's Source cites Open question H-1102 for the v0.38 foil sentences named in Open question H-1640 (d), (j), (o). One-line text slips (six lines or cells in four files). → **H-1650** (spec-writer)

### Notes
- Wording nits, no check broken: PRICE-061's Source still says "no marks ... *default, proposed*" though the clause now prices foil rows (the clause itself cites Open question 30); SCAN-163 (d) "promo is never set by a scan" cites 49 (m) "no promo box" (Collection Import Open question H-1640 (o) names it exactly); SCAN-160 (d)'s "the unmarked row goes at 0" and SCAN-161 (a)'s "the row stays 64 px" are consequences not named word for word; brief section 7 (5) still says "SCAN-165 (e) gives a 150 ms fade" (history of the brief's spec points; brief 1.7 now says 120 ms).
- Under the gate 4 waiver, this 4th failure is text only, so H-1640 is not parked. H-1641 (builder, doing) is unaffected.

**Gate 4 waived again (2026-12-23):** after try 4 (retry 3) failed on six one-line cross-reference edits (H-1650, no behaviour), the orchestrator session waived the gate a second time. The 5th spec validation is the last: if it fails on anything, H-1640 is parked as needs-RJ.

## Retry 4

2026-12-23 · H-1640, H-1650 (retry 4, the 5th and last try of the spec stage) · **PASS** · branch `loop/H-1640-foil-marking` at c83f70d4, diff `9cdb6e0f..c83f70d4` = 5 specs, Spec Index, Handoff Board; whole change `origin/dev...c83f70d4` `brain/` (the H-1641 builder's `web/` and `brain/05-Services/` work is out of scope).

### Checks run
- **H-1650 (1):** [[Your Decks Ownership View]] v0.49 Summary bullet and 0.49 history line now say "RJ's words give the rule. **Everything else is *default, proposed*** (Open question 46)" and then name `deckOwnership()` never reads `marks` (46 (e)), the figures (46 (a)), the fill order (46 (b)), no mark in decks (46 (c)) and the price (46 (d)); "never reads `marks`" no longer sits before the RJ sentence. [[Spec Index]] SPEC-005 cell names the same five letters. **PASS.**
- **H-1650 (2):** [[Camera Card Scan]] v0.7.0 Summary bullet and the SPEC-020 Index cell carry "everything beyond RJ's words is *default, proposed*, Open question 49 (including ... 49 (t))"; the 0.7.0 history line names 49 (t) too. **PASS.**
- **H-1650 (3):** [[Collection Import]] IMP-084's Source adds "v0.38 (H-1640): the scan line's foil count in (c) and the foil review rows in (d) are *default, proposed* (Open question v0.38 (H-1640) (o) ... (j) ...)"; (o) names the foil count, (d) and (j) the review rows. **PASS.**
- **L-011 four places, every H-1640 spec (by hand, each Source letter set against the Open question text):** Camera Card Scan: Summary, changelog, Index cell catch-all; SCAN-160 to SCAN-166 Sources cite 49 (a) to (f), (h) to (t) (new: (i) for SCAN-160 (a)'s data rule, (e) for SCAN-162's same-card rule, Collection Import (o) for SCAN-163 (d)); 49 (g) is not a clause default, it says [[TCGplayer Prices]] 0.2.8 carries the rule. Collection Import: Summary catch-all, changelog, Index cell; IMP-083 Source cites H-1640 (a) to (o), all 15. My Collection: Summary, changelog, Index cell; COLL-139 Source cites 32 (a), (c) to (f), (h) to (m), (o) to (s), COLL-140 (b), (g), (n): all 19 letters. Your Decks Ownership View: as above; OWN-173 Source cites 46 (a) to (e). TCGplayer Prices: Summary, changelog, Index cell catch-all (Open question 30); PRICE-061's Source now cites Open question 30. No superseded Open question is cited. **H-1640 PASS** (builder row H-1641 filed).
- **L-011 quote diff (scripted, case-sensitive, specs + brief + board):** Q59 (two spaces in "5 seconds  at most") in Camera Card Scan, the brief and the H-1640 row; Q60 to Q63 in Camera Card Scan and the brief (Q63 also in Spec Index); "But they'll still count as the named card in decks" (6 in Your Decks Ownership View, 1 Spec Index, 1 board); W13 (Camera Card Scan 1, TCGplayer Prices 2): character for character. "5 seconds at most" (one space) only in the H-1645 row, which quotes the old misquote. No new quoted RJ text since retry 3.
- **L-001 pins (scripted):** SPEC-003 0.38, SPEC-005 0.49, SPEC-007 0.47, SPEC-020 0.7.0, SPEC-021 0.2.8 match front matter, Spec Index, every live `pins:` and every live Depends-on line; Camera Card Scan's changelog "Pins SPEC-003 0.38, SPEC-007 0.47" exists in its `pins:`. H-640 Current pins unchanged.
- **L-019:** no Depends-on or `pins:` line edited since retry 3; every Depends-on line added in `origin/dev...HEAD` balanced (scripted).
- **V-009:** every wikilink on lines added since retry 3 resolves (scripted); CRLF kept in all 8 changed files.
- **V-008 lint, build, unit; e2e:** SKIPPED (spec stage, `brain/02-Specs` only in scope; no builder run to reuse).

### Notes
- Wording nits, no check broken: PRICE-033's Source cites only "ADR decision 8; decks ignoring marks after RJ H-1520" and not Open question 30 for dropping the scan from the no-marks hosts (Open question 30's heading names PRICE-033); IMP-084's "(o) for (c), (d) and (j) for (d)" reads ambiguously (meant: (o) for (c); (d) and (j) for (d)); the Your Decks and My Collection Summary bullets describe the figure list and "uses the existing marks" before the RJ sentence, though both are then named *default, proposed*.
- The earlier notes (SCAN-160 (d) "unmarked row at 0", brief section 7 (5) "150 ms") still stand as nits.

## Retry 2 note (after merging dev)
2026-12-23 · spec checks re-run on ea96a9f3 with H-1641 retry 2 ([[Validation H-1641]]): L-001 pins (scripted, all live specs, Spec Index, board) current for SPEC-003 0.39, SPEC-005 0.49, SPEC-006 0.40, SPEC-007 0.47, SPEC-020 0.7.0, SPEC-021 0.2.8; L-019 parentheses balanced; L-011 Q63 to Q67 quotes equal the pre-merge Q59 to Q63 text; L-025 API Contracts v1.103 in header, section and changelog. The specs themselves pass. Two stale references outside the specs ([[UI Index]], [[Firestore Data Shape]]) → H-1725.
