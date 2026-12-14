---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1137

2026-12-10 · H-1137 · FAIL · checks run: RJ quotes verbatim (3 of 3), default-labelling (L-011), Spec Index cells and pins (L-001, scripted scan of every live spec), paren balance on edited Depends-on / pins lines (L-019, 12 files, all balanced), stale-phrase grep, spec vs build strings (`collection-select.ts`, `collection-page.ts`), wikilinks in changed text. SKIPPED: L-002/L-003/L-007/L-016/L-017/L-021 (no code or UI changed).

Passed:
- Quote 2 verbatim in COLL-118 (i) and COPY-066 (b). Quote 1 sits in COLL-118 (f) (first sentence) and (h) (second sentence, "If a card..."), split at RJ's own full stop; quote 3 is split into "Stay where they are." and "Tell the user ... ignored." Both appear verbatim, typos kept ("multipel").
- SPEC-007 0.33 and SPEC-015 0.5 are in the Spec Index and in every live pin (Accounts and Sync, Collection Import, Deck Import, Friends and Visibility, Home Page, Trades, Wishlist, Your Decks Ownership View, both specs' frontmatter `pins:`). Remaining older numbers are "was" history.
- Build strings match the spec: title, deck sentence, locked sentence, body line, "Delete `<c>` copies", "Move", all-locked reason, no Undo.

Failures:
- docs (L-011 / L-018): COPY-024 intro still says "available in every place, the actions below only where the From place is clear" (Physical Copies and Folders.md line 100), contradicting (a) "every place".
- docs (L-011): no Open question lists the *default, proposed* clauses (scope rule, all-locked reason, labels, body line, final full stop, order, write order) in My Collection (Open questions end at 20) or Physical Copies; SPEC-015 Summary **Open:** line not updated.
- docs (L-011): COLL-118 (f) "(or a read-only one)" and COPY-024's "locked or read-only deck" are not RJ's words and not marked *default, proposed*.

Notes: older summaries (v0.24) and Spec Index history cells still say "Card Inbox and folders only"; that is dated history. [[Collection Components]] (04-UI) line 281 "Select only in Card Inbox and folders" is outdated UI-note text (ui-engineer / builder note, not filed).

Board row: H-1138 (spec-writer, P1).

## Retry 1

2026-12-10 · H-1137 · PASS · checks run: the three earlier failures, RJ quotes verbatim (all pieces present, typos kept), pins scan of all live specs (only "was"/history numbers remain older), paren balance on every Depends-on / pins line (balanced).
- COPY-024 stale phrase gone; (a) and (b) say every place.
- Open question 23 (My Collection) and 27 (Physical Copies) list the default clauses; the SPEC-015 Summary Open line has a v0.5 entry.
- "read-only" is marked *default, proposed* in COLL-118 (f) and COPY-024.
Board row H-1138 set to done.
