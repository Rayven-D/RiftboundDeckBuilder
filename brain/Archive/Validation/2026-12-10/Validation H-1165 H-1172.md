---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1165 H-1172

2026-12-10 · H-1165 H-1172 · PASS · spec text only (no code changed) · failures: none

Checks run (the working tree of `loop/board-2026-12-10-1824`, read against the code, no tests needed):
- **Seven choices stated, labelled *default, proposed*, listed in an Open question** (SPEC-003 0.29: IMP-067 promo (i), (ii) and (2) `-STAR`, IMP-046 (c), IMP-083 (g) delete Undo, Open question (15) (a) to (g); SPEC-019 0.1.16: TRADE-090, TRADE-106, Open question 20 (e), (f)): 7 of 7 pass.
- **Matches the code:** `collection-commit.ts` (mismatch pick with no promo note; ambiguous promo keeps `UNKNOWN_PRINTING`; `withSuffix` replaces `[A-Za-z*]*` on the number), `parse-card-list.ts` (`Number(c)` for digit cells with a code; sum when no code), `copies.service.ts` (`addCopies`/`undoDelete` with `marks`), `functions/src/trade-data.ts` (`card()` returns null for an invalid `m`, skipped from the collection), `shared/trade-rebase.ts` + `shared/marks.ts` (`clampMarks` drops a key with no copy): 7 of 7 match.
- **L-011:** the diff of SPEC-003 and SPEC-019 is insertions only; no RJ quote changed; every new clause says *default, proposed*, "no RJ words"; Summary, Open question and Spec Index cells agree.
- **L-001 (scripted):** every live `**Depends on:**` or `pins:` that cites SPEC-003 or SPEC-019 reads 0.29 / 0.1.16 (Accounts and Sync, Deck Import, My Collection, Physical Copies and Folders, Test Data, Trades, Wishlist, Spec Index cells for SPEC-006, 007, 010, 013, 014, 015, 016, 019); board rows: H-640 (blocked) reads 0.29, no other todo or blocked row pins either spec. Remaining 0.28.x / 0.1.15 strings are changelog history, the doing rows H-1165 and H-1172 themselves, and `brain/05-Services` (see NOTE).
- **L-019:** "(" and ")" counts on every edited Depends-on line equal those on `dev` (Accounts and Sync 20/20, Deck Import 4/4, My Collection 0/0, Physical Copies 26/26, Test Data 20/20, Trades 5/5, Wishlist 33/33).

Notes:
- `brain/05-Services/API Contracts.md` (lines 1055, 1060, 1085) and `Firestore Data Shape.md` (143) cite SPEC-003 0.28.1 and SPEC-019 0.1.15. They are builder-owned "as built in H-1168" headings with no Depends-on or `pins:` line, so they are point-in-time citations, not pins; no row filed.
- SPEC-015 COPY-073 still says Undo "restores the quantity and the copies" without naming marks; IMP-083 (g) now states the marks case, which meets the Accept ("IMP-083 (g) or COPY-073"). SPEC-019 Summary **Open:** line names question 20 as v0.1.15 only; (e), (f) are in the question itself.
