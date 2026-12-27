---
tags: [loop, validation]
date: 2026-12-23
items: [H-1450, H-1451, H-1453, H-1454, H-1462, H-1463]
branch: loop/board-2026-12-23-copy
commit: a93228c5
---
# Validation H-1450 to H-1463

Branch `loop/board-2026-12-23-copy` at `a93228c5`, compared with `origin/dev` (`44bedee1`; dev moved only `brain/` since the merge base `b4a0fa20`). RJ approved this copy on 2026-12-13, verbatim: "Bugs + all copy as proposed".

2026-12-23 · H-1450 · PASS · lint, build, unit, e2e decks-copy-h1450 (4/4), dialog measurement 1440 + 390 · none
2026-12-23 · H-1451 · PASS · unit app.spec EDIT-C11, e2e decks-copy-h1450 crumb (1440, 390) · none
2026-12-23 · H-1453 · FAIL · strings in code vs DECK-001 and Copy Review, collection long forms vs SPEC-003, L-007 test-title grep · SPEC-006 AC 70 (new in 0.40) has no test whose title names it
2026-12-23 · H-1454 · FAIL · grep web/src for old forms, SPEC-017 0.2.3 vs code, OWN-010 (f) · styleguide deck header sample now reads "21 of 40 available"; the header form is "x of y copies available" (OWN-010 (f), DECK-C3)
2026-12-23 · H-1462 · FAIL · unit fill-notices FRND-C6, lint, Accept "unit + e2e" · no e2e; no test of the friend deck page's notice with copies moved (Open + Undo); 2 new lint warnings in notices.ts
2026-12-23 · H-1463 · PASS · unit friend-space FRND-C8 · none
2026-12-23 · branch · FAIL · build budget vs origin/dev, L-001 pin scan · initial bundle 600.05 kB, 46 bytes over the 600 kB budget (origin/dev 600.00 kB, no warning); Handoff Board H-640 "Current pins" still [[Collection Import]] 0.37 and [[Deck Import]] 0.39

## Checks run

- **Lint** (`npm run lint`): exit 0, 0 errors, **2 warnings**, both new: `web/src/app/core/copies/notices.ts` 33:3 and 35:3 "Unused eslint-disable directive". The new used parameter `withCopiesWord` after `_placeName` and `_folderOrder` makes the two `no-unused-vars` disables unused (args after-used). origin/dev has no lint warnings there.
- **Build** (`npm run build`): exit 0 with `bundle initial exceeded maximum budget. Budget 600.00 kB was not met by 46 bytes with a total of 600.05 kB`. origin/dev built in a clean worktree (node_modules linked on the same drive): `Initial total 600.00 kB`, no budget warning. **This branch causes the warning.**
- **Unit** (`npm test -- --watch=false`): 242 files, **4045/4045 passed**; no `NG0` code and no unhandled error in the output (L-002).
- **E2E**, my own run, `E2E_PORT=4323`, 19 files (decks-copy-h1450, decks-copy-h1422, deck-editor, deck-detail-section-bar, deck-history, deck-stats, decks-scroll-kept, home-h787, home-hero-spacing, shell-home-h1420, notice-dialog, page-bound-notice-h1081, dialog-reopen, import-format-line-h1149, import-export-shapes-h1163, redesign-h788, fade-click, idea-b-h1217, no-space-comma-h1219): **154 passed, 2 failed**.
  - `notice-dialog.e2e.ts:69` SYNC-161 (c) 1440x800 (818 > 800): rerun alone failed again; `--repeat-each=4` failed 5 of 8 on the branch and 2 of 8 on origin/dev (L-020). Pre-existing flake, already filed as H-1509 (and H-1493). No new row.
  - `shell-home-h1420.e2e.ts:106` /privacy dates: expects "Last updated [set on release: date dev → main ships prices]", the page shows "Last updated December 23, 2026" (the release dated the notice). Fails alone and on origin/dev too: **pre-existing**, no board row covers it. Proposed row H-1675.
- **Emulator suite** (L-024 grep): no `e2e/*.emu.ts` file quotes any changed string ("copies available", "moved in", the crumb, the import strings). The two-user suite was not run (the diff adds no emulator test).
- **H-1450 measurement** (temporary script, deleted after): gap from the content's last line to the action bar's divider, Delete confirm 16 px at 1440 and 390, Rename ("Deck details") 16 px at 1440 and 390; content padding-bottom 16 px, divider 1 px. Screenshots: ![[H-1450-delete-1440.png]] ![[H-1450-delete-390.png]] ![[H-1450-rename-1440.png]] ![[H-1450-rename-390.png]]
- **V-010** (metagame terms in added code lines): none. **V-011** (Firebase imports): none added. **V-012**: `git grep RGAPI-` hits only notes that describe the check.
- **L-030**: no evidence PNG rewritten by the runs (`git diff HEAD --stat -- '*.png'` empty); the four H-1450 PNGs above are new and uncommitted.

## Spec checks

- **L-001 pins** (scripted, Depends-on paragraphs with history in parentheses removed, `pins:` lines, every [[Spec Index]] Depends-on cell, board rows): SPEC-003 0.38, SPEC-006 0.40 and SPEC-017 0.2.3 are current in every live spec and Index cell; the Index version cells read 0.38, 0.40, 0.2.3; the history lines the pin moves touched were diffed cell by cell and only current pins changed. **Stale:** [[Handoff Board]] H-640 (blocked builder row) "Current pins" block: [[Collection Import]] 0.37 and [[Deck Import]] 0.39 (H-1453 and H-1454 changed neither IMP-077 nor DECK-106). Proposed row H-1680. Prose: [[Deck Import]] DECK-010 "SPEC-003 0.26, pinned at 0.28 since v0.33" is stale but already filed (H-1484 (4)).
- **L-019**: every edited Depends-on line, `pins:` line and Index row keeps the same "(" / ")" balance as on the base.
- **L-011**: the seven DECK-001 strings match the Copy Review Proposed column of EDIT-C4, EDIT-C5, EDIT-C6, I10 and I10b word for word; the clauses no row states (group number from 1, the bare "Group skipped: unknown set.") are *default, proposed* and listed in the v0.40 Open question, the changelog and the Index cell. EDIT-C11 (Proposed offers "Edit"; or back link "Deck") keeps the picked option as *default, proposed* in DECK-110, the Summary, the Open questions and the Index cell. Home Page 0.2.3 quotes D13's Proposed text exactly.
- **L-014 old-string sweep**: no live spec quotes "55 of 66 copies available" for the Home tile, "Edit `<name>`" as the crumb, or "N moved in." for the friend deck notice. Older briefs ([[Brief H-786 Home and Redesign]] line 80, [[Brief No Middle Dot]]) still show "55 of 66 copies available"; they are build history, not specs (note only).
- **H-1453 Accept "SPEC-003 quotes them"**: SPEC-003 does not quote the six deck strings; since SPEC-006 0.40 they are in DECK-001 and AC 70, and SPEC-003 IMP-012 points there and keeps the collection's long forms, which match `parse-card-list.ts` and `import-dialog.ts`. I count the Accept as met in substance (note only).
- **L-007** (scripted grep of test titles for every `| ID | MUST |` row): [[Home Page]] all 26 named. [[Deck Import]] unnamed (all pre-existing): DECK-004, 005, 006, 010, 013, 014, 031, 044, 060, 061, 062, 063, 065, 072, 080, 086, 088, 106. [[Friends and Visibility]] unnamed (pre-existing): FRND-014, 020, 024, 026, 060, 061, 065, 092. **New SPEC-006 AC 70 is named by no test** (the strings are tested under the Copy Review names EDIT-C4 to EDIT-C6, I10, I10b in `deck-import-text.spec.ts` and `import-dialog.spec.ts`; no test checks AC 70's last clause, the long forms in Add to your collection, under that AC). Proposed row H-1676.

## Failures

1. **H-1454, copy:** `web/src/app/pages/styleguide/styleguide-page.ts` deck header sample (`<header class="page-header deck-header">`, `.summary`) was changed from "21 of 40 copies available" to "21 of 40 available". D13 applies to the deck **tile** only; the deck detail header keeps "x of y copies available" (SPEC-005 OWN-010 (f), DECK-C3; e2e `idea-b-h1217` asserts the header line). Expected "21 of 40 copies available", actual "21 of 40 available". Row H-1677.
2. **H-1462, traceability:** Accept "unit + e2e": no e2e was added (friend decks need the emulators, but `friends-two-user.emu.ts` already runs two real users there). The unit test calls `afterWrite(JINX, 'Added to your decks.', undefined, { copiesWord: true })` with no Open action; no test shows the friend deck page's notice with copies moved, "Added to your decks. N copies moved in." with **Open** and **Undo**. Plus the 2 new lint warnings in `notices.ts`. Row H-1678.
3. **Branch, build:** initial bundle 600.05 kB, 46 bytes over the 600 kB budget; origin/dev 600.00 kB with no warning. Row H-1679.
4. **H-1453, traceability:** SPEC-006 AC 70 has no test whose title names it. Row H-1676.
5. **Pins:** Handoff Board H-640 "Current pins" [[Collection Import]] 0.37 and [[Deck Import]] 0.39 (now 0.38 and 0.40). Row H-1680.
6. **Pre-existing test failure:** `shell-home-h1420.e2e.ts:106` expects the unreleased privacy date marker; fails on origin/dev too. Row H-1675.

## Proposed rows (not on the board; IDs reserved H-1675 to H-1684)

| ID | P | owner | status | depends | from | Item | Accept | Link |
|---|---|---|---|---|---|---|---|---|
| H-1675 | P0 | builder | todo | none | validator | `shell-home-h1420.e2e.ts:106` fails on origin/dev and on this branch: it expects "Last updated [set on release: date dev → main ships prices]" on /privacy, the released notice reads "Last updated December 23, 2026". Make the test independent of the release date (pre-existing) | the test passes on dev, 3 runs | [[Validation H-1450 to H-1463]] |
| H-1676 | P1 | builder | todo | none | validator | SPEC-006 0.40 AC 70 (Import deck dialog short strings, and the long forms in Add to your collection) has no test whose title names it | a test title names "AC 70" (SPEC-006) and covers each AC 70 clause, including the collection long forms | [[Deck Import]] |
| H-1677 | P1 | builder | todo | none | validator | Styleguide deck header sample reads "21 of 40 available"; the deck header form is "x of y copies available" (OWN-010 (f), DECK-C3; D13 is the tile only). Put the header sample back | /styleguide header sample reads "21 of 40 copies available"; grep of web/src finds the short form only on tiles | [[Your Decks Ownership View]] |
| H-1678 | P1 | builder | todo | none | validator | H-1462 Accept "unit + e2e" not met: no e2e of a friend deck's Add to my decks with copies moved, no test with Open and Undo together; remove the 2 unused eslint-disable directives in `core/copies/notices.ts` | an emulator e2e (or a page-level unit test, if RJ waives the e2e) shows "Added to your decks. N copies moved in." with Open and Undo; `npm run lint` has 0 warnings | [[Friends and Visibility]] |
| H-1679 | P1 | builder | todo | none | validator | `ng build` warns the initial bundle is 600.05 kB, 46 bytes over the 600 kB budget; origin/dev is 600.00 kB with no warning (this branch adds it) | `npm run build` shows no budget warning | [[Validation H-1450 to H-1463]] |
| H-1680 | P1 | spec-writer | todo | none | validator | Handoff Board H-640 "Current pins" still [[Collection Import]] 0.37 and [[Deck Import]] 0.39; move to 0.38 and 0.40 (IMP-077 and DECK-106 unchanged) | L-001 scan finds no stale pin in H-640 | [[Handoff Board]] |

## Retry 1

Branch at `b6295082` (fixes `bcb2b8a1` H-1453, `8d2a10a7` H-1462, `b6295082` H-1454 and the bundle budget; `d2ef5935` H-640 pins by the coordinator).

2026-12-23 · H-1453 · PASS · L-007 grep, unit · eight tests titled "AC 70 (1)" to "AC 70 (7)" under "SPEC-006 AC 70 …" in `import-dialog.spec.ts` cover every clause, including the collection long forms (IMP-012, IMP-021, empty Continue)
2026-12-23 · H-1454 · PASS · grep web/src, OWN-010 (f) · the styleguide deck header sample reads "21 of 40 copies available" again; the short form is left only on the Home example tile (D13) and its text alternative
2026-12-23 · H-1462 · PASS · lint, unit, diff review of the emulator test · the unit test passes Open and expects the labels Undo and Open (2); emulator test "2c" in `friends-two-user.emu.ts` checks "Added to your decks. … N cop(y|ies) moved in." with Open and Undo; the two eslint-disable lines are gone (the unused place parameters were removed and the 2 callers in `copies.spec.ts` updated)
2026-12-23 · branch · PASS · lint, build budget, unit, e2e 19 files, L-001 · none new
2026-12-23 · H-1450, H-1451, H-1463 · PASS · unchanged; reran their tests as part of the run below · none

- **Lint**: "All files pass linting.", 0 warnings.
- **Build**: `Initial total 599.99 kB`, no budget warning (it was 600.05 kB). The margin is about 10 bytes, so the next addition to the initial bundle will warn again (note only).
- **Unit**: 242 files, **4053/4053 passed**; no `NG0` code or unhandled error (L-002).
- **E2E**, my own run, `E2E_PORT=4323`, the same 19 files: **154 passed, 2 failed**. These are `notice-dialog.e2e.ts:69` SYNC-161 (c) at 1024x700 (the known flake H-1509 and H-1493, which also fails on origin/dev) and `shell-home-h1420.e2e.ts:106` (the privacy date marker, also pre-existing on dev, which the coordinator moved to the flaky/test-fix group; not counted). `decks-copy-h1450` (Delete gap and the "Edit" crumb) passed at 1440 and 390.
- **Emulator suite**: SKIPPED by me (optional, per the coordinator). Not reused either: the builder reports `friends-two-user.emu.ts` all passed on the emulators (JDK 21), but no saved output was handed over.
- **Review of the bundle trims** (`app.ts`): the two `afterNextRender` lazy imports are now one callback (both still load after the first frame); `take(1)` became `first(...)` upstream of `takeUntilDestroyed` (no EmptyError, since the router's events never complete); the crumb test is now `segments[2] === 'edit'`, and the only route with `edit` as its third segment is `decks/:id/edit` (`app.routes.ts`), so nothing else changes. `autoFillNotice` lost its two unused place parameters, and every caller has been updated (build and unit pass).
- **L-001**: H-640 "Current pins" now reads [[Collection Import]] 0.38 and [[Deck Import]] 0.40, each with a history clause. The scripted scan finds no stale current pin for SPEC-003, SPEC-006 or SPEC-017 (what remains are history mentions).
- **L-030**: no evidence PNG rewritten.

Proposed rows H-1676 to H-1680 are resolved by these fixes. H-1675 (privacy marker test) is left to the coordinator's flaky/test-fix group.
