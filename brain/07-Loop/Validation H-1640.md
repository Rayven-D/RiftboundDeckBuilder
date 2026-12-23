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
