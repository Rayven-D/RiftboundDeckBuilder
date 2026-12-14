---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1190

2026-12-10 · H-1190 · FAIL (minor, docs) · checks: Accept, L-011, L-001, L-019, L-014, L-003, L-018, wikilinks, spec-vs-code (4 files) · failures: 1 (H-1194)

Scope: commit f558b18 (SPEC-014 0.6 section F2, SEARCH-066 to 069, AC 25, Open question 18; WISH-021 0.2.13; COLL-134 (c) 0.39, Open question 26; DECK-112 0.34; Spec Index; pins). Spec-only, so L-007, L-016, L-017, L-021 are SKIPPED (no code).

## Accept
- One section names the element, parts, tokens and host differences: PASS (F2, host table).
- All three hosts cite it: PASS (WISH-021, COLL-134 (c), DECK-112).
- H-1191 exists: PASS (builder row, pins 0.6 / 0.2.13 / 0.39 / 0.34).
- Versions and pins current: PASS (below).
- RJ's words verbatim and nothing else labelled his: PASS (below).

## L-011 (RJ labels)
- RJ's sentence appears 20 times in the diff, identical each time, and equals the board row's.
- Every `*RJ*` clause is limited to: add dialogs look the same, one reusable element, decks too. Parts, tokens, 3 across on phones, sort in Collection, Clear search focus, sheet focus on open, no Wishlist footer, editor keeping its tile are all *default, proposed* in SEARCH-066 to 069 source cells, AC 25 header, Open question 18 (a) to (i), WISH-021, COLL-134 (c), Open question 26, DECK-112 and its Open item.
- The row's "Collection's current dialog is the visual reference" is labelled *default, proposed* ("the board's reading of RJ's comparison") in F2's source key and Open question 18 (i); the spec then chooses the Wishlist's insets and says so. Not presented as RJ's.
- COLL-134's "RJ: the same dialog llto add a card to wishlist" is genuine (RJ 2026-12-09, in SEARCH-065 and the archived board since H-1105).
- Quotes reused as RJ's: DECK-147 "Yes, everywhere", WISH-024 "Put it on the middle right", DECK-125 "Move it to the bottom right" all exist in their specs.
- Summaries, Open lines and Spec Index cells of SPEC-014, 016, 007, 006 give each clause the same source as the requirement.

## L-001 (pins, scripted; joined wrapped Depends-on lines, frontmatter `pins:`, prose, Spec Index, non-done board rows)
- Bumped: SPEC-014 0.6, SPEC-016 0.2.13, SPEC-007 0.39, SPEC-006 0.34. No live spec Depends-on or `pins:` holds an older primary pin. The only older numbers are in the superseded SPEC-008 (Shared Cards and Lock-in, status superseded) and in changelog history.
- Board: todo/blocked rows (H-1185, H-1179, H-094, H-132, H-1130, H-640) checked. H-640's "Current pins" cite Deck Import 0.34 and My Collection 0.39; no stale pin.
- Spec Index cells for SPEC-005, 006, 007, 011, 013, 014, 015, 016, 017, 018, 019 match.

## L-019
Parenthesis count of every edited Depends-on / `pins:` line, before and after (scripted): all balanced (0 / 0) in 13 files.

## L-014 (Impacts list)
- Wishlist, My Collection, Deck Import: say it. Pins in Collection Import, Physical Copies, Trades, Accounts and Sync, Friends, Home, Test Data: done.
- Your Decks Ownership View OWN-163: spec says "unchanged". OWN-163 (a) names only the editor's and the Wishlist's Add cards sheet; Collection's Search for a card is named only by SEARCH-065 (a). FAIL, see H-1194.
- brain/04-UI/Dialog Conventions.md "What uses what" still lists "wishlist dialogs, editor sheets" under "left as they are". The spec defers the line to the builder; H-1191 carries it ("Add one line to Dialog Conventions"). OK, not a failure.
- The changelog's "Impacts (applied)" names Deck Import DECK-125 and DECK-147; the diff changes only DECK-112. FAIL, see H-1194.

## Spec vs code
Read from the SCSS and templates (not run in a browser):
- (i) Collection `.sheet-body` margin -24 px with 24 px padding and the shared dialog padding 0: consistent with "runs to the edges". (ii) Collection `.foot` has no side padding above 40rem; the phone body (chrome without footer) adds `--space-6` + safe area and the footer adds the safe area again: matches. (iv) Collection has no sort (comment "no sort"), Wishlist has `ADD_SORTS`: matches. (v) Collection `autoFocus: 'input'`, Wishlist `phone ? 'dialog' : 'input'`: matches. (vi) only the Wishlist's `clearSearch()` focuses the box; Collection's is `setText('')`: matches.
- Editor: grid gap `--space-4 --space-3`, margin-top `--space-3`, 3 columns `--space-2` on phones, tray padding `--space-2`, body padding `--space-4` (chrome with footer) plus `app-editor-search` padding-bottom `--space-4`: matches the doubling claim. `--tile-min` 9rem global, so SEARCH-068 (c) changes nothing there.
- Wishlist phone grid 2 columns / `--space-3`: matches.
- Spacing scale 4/8/12/16/24/32 and font sizes (xs 12, sm 14, xl 26): match `styles.scss`.
- NOTE (iii): the spec says Collection's limit help "sits in the flow under the name". In the template the `.help` span is a sibling of `.face`, not inside it, and the shared `.help` rule is `position: absolute` (bottom 0, left 0, right 0). So in code it is probably positioned against a far ancestor, not in flow. The spec admits it is unmeasured; the builder (H-1191) measures first. No row.

## L-003 / L-018
AC 25a to 25h check against SEARCH-066 to 069 (1024 x 810, 24 px insets, 16 px gaps, 3 across at 8 px, 56 px footer, 12 px padding, focus rules, sort order, no-match text, host differences): consistent. The shared fixture sets up everything each sub-AC needs (25c states its own "list line at 99").

## Wikilinks
All new `[[...]]` targets resolve.

## Result
FAIL, one docs row: H-1194 (spec-writer, P1).

## Retry 2
2026-12-10 · H-1190 / H-1194 · FAIL (minor, docs) · checks: SPEC-014 0.6 changelog vs diff, OWN-163 (a), F2 (iii), Open question 18 (h), L-011, L-001 (scripted), L-019 (scripted), L-014, Spec Index · failures: 1 (H-1197)

- Changelog "Impacts (applied)": now names only DECK-112 as changed, with DECK-125, DECK-146, DECK-147 "checked, no change needed": matches the diff. PASS (H-1194 part 1).
- OWN-163 (a) names Collection's Search for a card, labelled *default, proposed*; SPEC-005 0.41.1 in frontmatter, changelog, Summary and Spec Index; the changelog impact line cites it. PASS (part 2).
- F2 item (iii) and Open question 18 (h) now say the help is a sibling of the art, placed against a far ancestor, and the fix puts it on the art's bottom edge. PASS.
- L-011: new text in SPEC-005 0.41.1, SPEC-014 changelog and the Spec Index cell marks every added clause *default, proposed* and credits no RJ words. PASS.
- L-001 scripted (joined Depends-on and `pins:` lines of all live specs, first pin per spec; Spec Index version and Depends cells; "pinned at" prose; non-done board rows) for SPEC-014 0.6, SPEC-016 0.2.13, SPEC-007 0.39, SPEC-006 0.34, SPEC-005 0.41.1, SPEC-010 0.35, SPEC-017 0.1.7: every live spec's primary pin is current; Spec Index versions match; only SPEC-008 (superseded) has older cells. Board: H-1193 cites SPEC-005 0.41 (already H-1195, todo); H-1191 and H-1194 current. Other old numbers in H-1031, H-1032, H-132, H-1130, H-640 are history mentions, not pins.
- L-001 prose miss: SEARCH-065 (a) in SPEC-014 still pins "SPEC-005 0.37 OWN-163 (a)" and says "OWN-163 does not name this dialog". Untrue since 0.41.1. FAIL, H-1197.
- L-019 scripted over all 13 edited spec files (new vs `dev`): every Depends-on / `pins:` line balanced. PASS.
- L-014: Impacts list now consistent with the diff. PASS.

## Retry 3
2026-12-10 · H-1190 / H-1197 · PASS · checks: H-1197 fix (SEARCH-065 (a)), L-001 (scripted, SPEC-014 0.7 and its consumers), L-011, L-019 · failures: none for this item (H-1199's text problems are in [[Validation H-1191]], row H-1202)
- SEARCH-065 (a) cites SPEC-005 **0.41.1** OWN-163 (a) and says OWN-163 (a) names this sheet since 0.41.1 (H-1194), *default, proposed*; "OWN-163 does not name" appears 0 times. PASS (H-1197).
- The spec is now 0.7 (H-1199 superseded the planned 0.6.1 text bump); every live pin to SPEC-014 is 0.7 and the Spec Index shows 0.7. PASS.
- The H-1190 Accept still holds after H-1199: one section (F2) names the element, its parts, tokens and the host table; every host cites it (WISH-021, COLL-134 (c), TRADE-011 / TRADE-012; the deck editor is RJ's exception); RJ's first quote is unchanged.
