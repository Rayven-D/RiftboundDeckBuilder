---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-725

2026-11-30 · H-725 · **FAIL** · V-009 (docs) on the uncommitted brain/ diff, branch `loop/board-2026-11-30-1930`; spec only, so no lint, build or tests (V-008 SKIPPED, no code changed). Fix row: H-750.

## Failures
1. `05-Handoffs/Handoff Board.md` line 3: row H-749 exists but `next_id` stayed 749 (expected 750; [[Current State]] says "750+"). While filing H-750 the validator set it to 751, so this one is closed.
2. [[Brief H-731 Deck Stats Chart]] §3.1 (line 88): still says "Deck detail opens by default from **64rem** and starts closed below it; a toggle by the user lasts until the page unmounts". Contradicts OWN-129, AC 54 and the brief's own §5.1 and §9.3 (always open, no control).
3. [[Deck Import]] DECK-060: still "COPY-030 (d), *default, proposed*". COPY-030 (d) is now RJ's (Open question 6), as DECK-064, DECK-084 and DECK-098 say. The v0.25 notes omit DECK-060, and it has no Undo mention.
4. [[Deck Import]] DECK-145, Source cell: "the editor shows the same stats live" is still *default, proposed*. RJ approved it (SPEC-005 Open question 25 (h); OWN-138 says so). SPEC-006 has no blanket "resolved" note. Only the source tag needs to change; the disclosure placement stays *default, proposed*.
5. Over-claim: COPY-035 (a) and (c) are *default, proposed* (which notices get Undo; saved cards, restored version and new deck stay). DECK-119 ("keeps the saved cards and version"), DECK-132 ("the restored version stays") and DECK-140 ("the new deck stays") put (c) under "RJ 2026-11-30". OWN-146 (Duplicate / fork notice Undo), OWN-143, COPY-080 and the H-722 board note ("every auto-fill ... notice") cite RJ for the extent in (a) with no tag, while DECK-084 tags the same Duplicate Undo *default, proposed*. Expected: RJ is cited only for "the fill notice has Undo, which puts every copy back"; the rest is tagged *default, proposed*. The SPEC-005 v0.26 Summary line and the SPEC-015 0.2 changelog should not read wider than that.

## Passed
- RJ's other picks are recorded: Card Inbox (COPY-009, unstated details *default, proposed*), SPEC-015 questions 3 to 18, SPEC-016 1 to 16, SPEC-010 21 and 22 (22 (e) changed), SPEC-005 25 to 27.
- No live user-facing "Not in a folder" left; the hits are rename notes, changelogs, ADR-0010 and the dated UI Index row.
- No live "no Undo for auto-fill" text. Delete dialog: SYNC-095, SYNC-103, ACs 38 and 55 and [[Privacy Notice Draft]] 0.5 agree; the built app still has the old text, which H-749 covers.
- Spec Index versions match frontmatter for all 16 specs. H-725 is done and H-721 no longer depends on it; the H-722, H-723 and H-730 Accept updates fit the new ACs; H-749 is well formed.
- CRLF: all 21 changed files have no bare LF.

## Retry 1

2026-11-30 · H-725 · **PASS** · re-checked failures 2 to 5 (V-009) through the diff: all fixed. Brief H-731 §3.1 limits the closed state to the editor; DECK-060 and DECK-145 tags are current; DECK-119 / 132 / 140, OWN-143 / 146, COPY-080, the H-722 note, the SPEC-005 and SPEC-006 notes and the SPEC-015 0.2 changelog now separate RJ's Undo from the *default, proposed* details. H-750 is done; no new rows.
