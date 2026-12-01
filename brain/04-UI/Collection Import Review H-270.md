---
tags: [ui, review, collection, import]
updated: 2026-11-27
status: review
---
# Collection Import Review (H-270)

Review of the H-158 Owned Cards Import pieces ([[Collection Import]]): the dialog's review step, the Replace and Undo
confirmations, the 10 s Undo snack bar. Done 2026-11-27, usage-saving run.

## What I could and could not look at
- **Looked at in a browser (Playwright, ~1040 wide, light):** Collection with the Small test set loaded as a guest (375 copies of
  50 cards, test-data banner, tiles). **No import FAB signed out** (H-679: imports are sign-in only), so the import dialog
  itself was not reachable. Seeding the signed-in state the way `web/e2e/fixtures.ts` does failed because the real
  Firebase session restore signed the page out (Firebase can't be blocked from the MCP browser).
- **Not looked at in a browser:** the review step, Replace/Undo confirmations, Undo snack bar, 390 px, dark mode.
- **Read in code instead:** `shared/import/import-dialog.ts` (+ `.scss`), `import-launch.ts`, `import-confirm-dialog.ts`,
  `collection-commit.ts`. Findings below are code-level and marked as such. A signed-in pass (RJ's own browser, or an e2e
  run with Firebase blocked and a screenshot step) is still needed for visual points: see builder row H-697.

## Decision: Add / Replace stays on the second step (RJ 2026-11-25)
Agreed as built. The paste step stays a single job (get the list in); the second step shows what will be counted (Ready line,
left-out lines) and then asks how, so the choice comes with the numbers it affects. **Do not reopen.**

## Findings (code-level)
| # | Finding | Verdict |
|---|---|---|
| 1 | Radio group has `aria-label` (words.modeLabel); each radio's label includes the hint text, so the name reads "Add to my collection <hint>". | Pass. Check the spoken name is not too long (see 5) |
| 2 | Focus: after close, `import-launch.ts` returns focus FAB, then opener, then the empty-state button (H-189 finding 2). Review step focuses its heading (`tabindex=-1`). | Pass |
| 3 | Back / Cancel / primary: Back is pushed left (`margin-right:auto`), Cancel and the primary on the right; busy state shows "Saving…" on the primary and keeps it focusable (`disabledInteractive`). | Pass |
| 4 | Status/alert roles: Ready line `role="status"`, none-matched and submit errors `role="alert"`; left-out and note lines use icon + "Line n:" text, not colour alone. | Pass |
| 5 | Radio rows: Material radio touch target is about 40 px; the whole label (two lines) is clickable, so the row passes 44 px when the hint wraps but a one-line hint at 390 px may measure under 44 px. | Measure, fix if under (H-697) |
| 6 | Left-out list is capped by `maxIssues` with "+n more": fine; the "+n more" line has no way to see them. | Note only, RJ call |
| 7 | Snack bar Undo lasts 10 s (spec). Keyboard users reach it only by moving focus into the snack bar; there is no later way to Undo. | Note: matches spec IMP-072..075; flag to RJ only if he wants a longer or persistent Undo |

## Seen in the browser (nits, not blocking)
- Collection tile: a long card name sits under the count badge ("Varrow, Ashen Blade" runs into "x2") and the locked
  line truncates ("3 of this card locked in Generated Locke…") in the 6-column layout at about 1040 px. Cosmetic; belongs to
  [[Collection]] polish, not H-158. Included in H-697 as an optional check.

## Signed-in browser pass (H-697, 2026-12-01)
**How I got signed in:** `ng serve` from the worktree (dev build, `useEmulators: true`) plus the Firebase **Auth + Firestore
emulators** (`firebase emulators:start --only auth,firestore`, 9099 / 8080), no real project. Email-link sign-in on the
emulator: send the link from the app's Sign in dialog, read the link from
`http://127.0.0.1:9099/emulator/v1/projects/riftbound-deckbuilder/oobCodes`, open it in the page. Session restore works
across reloads here (the earlier failure was a faked session against real Firebase). Card names: `services` `npm run dev`
after `npm run ingest:fixture` (writes gitignored `data/cards.json`; the import is refused while test data is loaded, so
the generated catalog could not be used). Everything stopped afterwards.

**Seen in the browser:** review step at 1440 dark and light, 390 light and dark; Replace confirmation (both copies: "No card
you have now is removed or changed." and "3 names removed (…), 1 changed (Cinder Recruit 3 → 1)."), Cancel from it (label
restored, focus back on the primary), Replace then the 10 s Undo snack bar, Undo ("Import undone." + OK).

| # | Result | Verdict |
|---|---|---|
| 1 | Radio rows: **40 px** tall at 1440 (one-line hint, 577 wide), **60 px** at 390 (wrapped hint), 8 px gap between rows; the Material radio target is 40 px. | Under 44 at 1440: H-762 |
| 2 | Dialog buttons (Back, Cancel, Add cards / Replace collection) and the confirmation's Cancel / Replace: **40 px** tall at both widths. Snack bar Undo: **59 × 44 px**. | Under 44: H-762 |
| 3 | Spoken radio names: label + hint joined, e.g. "Add to your collection Adds these copies to the cards you already have."; group "How to add them"; no `aria-label` or `aria-labelledby` on the inputs. Long, and repeats the dialog title. | H-763 |
| 4 | "Saving…" appears on the primary (dimmed) behind the Replace confirmation before it is answered. | H-764 |
| 5 | 1440 × 900, one left-out line: content scrolls by 4 px (233 vs 229), so a scrollbar shows for nothing. At 390 "Replace collection" wraps the primary onto its own row (Add cards fits beside Cancel); buttons jump when the radio changes. | H-765 |
| 6 | Left-out and note lines wrap cleanly at 390 (long name, three lines), icon + "Line n:" text, warning vs error icons; Ready line reads right ("Ready: 7 copies of 4 cards."); no horizontal overflow (scrollWidth 375 at 390). | Pass |
| 7 | Dark: ring, text, primary and snack bar all legible; unselected radio ring clear (border rgb 215,230,225 on the 45,52,60 surface). Light: as designed. | Pass |
| 8 | Snack bar sits at the top, 344 × 48, `aria-live="polite"`; it expires at 10 s (my first Undo attempt, about 14 s after Replace, found it gone). At 390 it covers the page heading while shown. | Pass; note only |
| 9 | Collection tiles at about 1040 (Small test set, 4 columns with the rail, tiles 174 px wide): the lock band "N in Generated Locked A" fits, no clipped text in the DOM. The card names and "×n" badge are drawn inside the sample art, so long-name clipping could not be judged; the 6-column case from the guest pass (rail hidden) was not reproduced. | Not conclusive; leave to [[Collection]] polish |

**Not checked:** Tab order and focus ring through the review step (not run); reduced motion; `Saving…` itself (the write on
the emulator finished before a screenshot could catch it, only the early dim behind the confirmation was caught); the
Add-mode snack bar text; long-name clipping on real card art.

## Builder items
- **H-762** (radio rows and dialog buttons 44 px), **H-763** (radio names), **H-764** ("Saving…" too early), **H-765**
  (review step layout nits), all filed from the H-697 pass.
- **H-697** (P3): signed-in browser pass of the review step, confirmations and snack bar at 1440 and 390, dark and light,
  with the 44 px radio measurement (finding 5).
