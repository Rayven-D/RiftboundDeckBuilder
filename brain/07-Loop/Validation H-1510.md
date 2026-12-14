---
tags: [loop, validation]
updated: 2026-12-14
---
# Validation H-1510

2026-12-14 · H-1510 (SPEC-021 TCGplayer Prices 0.1 + cross-spec edits, ADR-0016) · **FAIL** · checks: L-001 scripted pin scan (specs, frontmatter `pins:`, Depends-on lines, Spec Index cells, board rows), L-019 paren balance, L-011 RJ quote diff and default/Open-question trace, L-014 impacts and old-string sweep, L-003/L-007 AC trace (by PRICE ID), research citation check, past-changelog-edit diff, Spec Index cell-by-cell history diff, wikilinks, AC arithmetic, link rules re-run on the real 2026-12-14 cache · failures: 5 (rows H-1515 to H-1519)

## Passed
- **RJ quotes (L-011):** every quoted phrase in the Source column of SPEC-021 is a substring of the numbered RJ word it cites (script, case-sensitive, all 15). Defaults are labelled *default, proposed*; the deviations from RJ's "Yes" (missing cards priced at the default printing) are disclosed in Open question 7.
- **Research facts:** every cited fact (1.4, 1.6, 3.1 to 3.6, 4.1, 7.1 to 7.9) exists in [[TCGplayer Card Prices 2026-12-14]] with `as_of` 2026-12-14 and says what the spec says (395 unlinked, 16 tokens named, 1,399 linked, 33 requests).
- **Pins (L-001):** every Depends-on line, `pins:` line and Spec Index cell of every live spec (except superseded SPEC-008, whose pins are old history) carries the new versions of SPEC-001 0.8.0, 003 0.34, 005 0.48, 007 0.45, 010 0.39, 015 0.9, 016 0.3.0, 020 0.3.0, 021 0.1. Each version equals its spec's frontmatter and its Spec Index cell. YDOV line 99's "SPEC-001 v0.6.8" is labelled history ("the older pins below are history").
- **History (L-001 note):** no past changelog entry edited in any changed spec (script over each `## Changelog` section against `origin/dev`; the only rewritten line is Card Data Model's "- Current:" pointer, kept as its own 0.7.3 entry). Spec Index: all 17 changed rows keep their old status text (only prefixes and pin digits changed). Changelog spec AC 3's pin moved 0.38.3 to 0.39 (a pin, not history; no version bump).
- **L-019:** all edited Depends-on lines balanced.
- **Wikilinks:** all resolve (one pre-existing broken link in the archive file, not this item).
- **AC arithmetic:** AC 9, 10, 13, 14, 16, 17 recomputed from the fixture prices: all correct ($12.34, $14.44, $4.40 / $2.90 / $0.80, $23.08, $3.70).

## Failures
1. **H-1515 spec-drift.** Re-running PRICE-020 to PRICE-025 on `data/cards.json` + `data/cache/tcgcsv/2026-12-14/`: 1,394 matching names, 7 name mismatches (OGN-271 to 274, SFD-T01 to T03), 14 no match (UNL-T01 to T08, VEN-T01 to T06). PRICE-022, PRICE-023, AC 6 say 1,396 / 3 / 16 (research 7.5's looser rule).
2. **H-1516 pins.** Blocked row H-640's "Current pins" block pins Collection Import 0.33, My Collection 0.44, Your Decks Ownership View 0.47.1 (now 0.34, 0.45, 0.48).
3. **H-1517 traceability (L-011).** Summary names "the 8-day freshness" as listed in the Open questions; no Open question names it. PRICE-002, 033, 042, 054, 055, 060 (hosts beyond RJ's words), 061, 067, 072, 101, 111 are defaults with no Open question.
4. **H-1518 traceability (L-003/L-007).** No AC names PRICE-001, 002, 010, 014, 032, 033, 041, 042, 054, 055, 067, 072, 110, 113.
5. **H-1519 spec-drift (L-014).** FRND-071 (c) closed list and Deck Import (editor details) silent on the chip PRICE-060 puts there; Home footer notice not in HOME-005 / SYNC-104 (e) and PRICE-090 contradicts AC 21 on whether it shows with prices off; price cache not named in SYNC-091 / SYNC-141 (e) (SYNC-187 (c) cites SYNC-090 for the log clear); COLL-138 (b) "name ends ', total $4.40'" vs PRICE-071 appended text.

## Notes
- SPEC-010's Spec Index cell pins the Privacy notice (SPEC-010-NOTICE) at 0.7 while it is 0.10: pre-existing, not a spec this item bumps.
- OWN-055 ("the missing list has no prices, shop or buying links") stays true for the list rows; a card dialog opened from a missing row now carries the TCGplayer link chip (PRICE-060). Worth one sentence when the builder row is written.
- Board row H-1179 (todo) cites Accounts and Sync 0.38.3 for a "conflict" note, not a pin: left alone.
