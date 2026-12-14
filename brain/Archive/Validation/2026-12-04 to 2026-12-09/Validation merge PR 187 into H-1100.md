---
tags: [validation]
archived: true
archived_on: 2026-12-13
---
# Validation merge PR 187 into H-1100

2026-12-09 · merge of origin/dev (PR #187, H-1300) into `loop/H-1100-add-cards-research` (merge commit af46b38; ours f3f7127, dev cad89b5) · H-1105/H-1107/H-1106/H-1108/H-1109 re-check · **FAIL** on try 1, **PASS** on retry 2 (see below)

## Checks run
- Lessons applied: L-001, L-002, L-019, L-020 (L-003, L-007, L-011, L-014 passed on the earlier runs; this merge adds no new spec text beyond COLL-131 (f) and SEARCH-065 (a), both marked *default, proposed*).
- No conflict markers in brain/, web/src, web/e2e, services, data: none.
- L-001 scripted pin scan (SPEC-003 0.22, SPEC-005 0.37, SPEC-006 0.29, SPEC-007 0.30, SPEC-014 0.5.1, SPEC-016 0.2.4): frontmatter equals the Spec Index row for all six. Every live Depends-on pin leads with the current version; the only older numbers are history clauses inside the same lines (checked by hand: Accounts and Sync v0.10.x, Physical Copies and Folders and Wishlist "Pin check" notes, Friends and Visibility SPEC-006 0.29 history, Trades has no SPEC-005 pin). Prose "pinned at 0.37 above" in Wishlist is current.
- L-019 paren and bracket balance on every Depends-on / pins line of all live specs: balanced everywhere; 9 lines changed by the merge vs dev, all balanced.
- SPEC-007: frontmatter 0.30; changelog has v0.30 (H-1105) and v0.29 (H-1300) in the header list and in the history list; Spec Index row 0.30.
- `npm run lint`: all files pass.
- `npm run build` (prod): exit 0.
- Unit: 192 files, 3025 tests passed; no `NG0` (L-002); H-957 did not flake.
- Full e2e (`E2E_PORT=4337`): 250 tests, 248 passed, 1 skipped, 1 failed. add-menu-h1106.e2e.ts all pass; tag-editor.e2e.ts:199 (H-1110) passed this run. Rerun of sheet-height.e2e.ts: same failure, 3 of 4 pass (deterministic, L-020).
- H-1106-*.png rewritten by the e2e run: restored with git checkout.

## Failure
- `e2e/sheet-height.e2e.ts:125` OWN-163 (a) at 390 x 844: step "Add to your collection (COLL-094 (k))" clicks the button and expects the dialog heading at once; on this branch the button opens the Add menu (H-1105), so the heading is never found (10 s timeout). Expected: every tall sheet incl. the collection add dialog has the same 12 px top. Actual: test fails before measuring it. Row H-1112 (builder, P0).

## Retry 2
- H-1112 fix (uncommitted `web/e2e/sheet-height.e2e.ts`): opens the dialog via the Add menu's Paste item and adds a Search for a card measurement. Test title now names OWN-163 (a), SPEC-005 AC 92 and SEARCH-065 (a).
- `npm run lint`: all files pass.
- `E2E_PORT=4337 npx playwright test e2e/sheet-height.e2e.ts e2e/add-menu-h1106.e2e.ts`: 19 passed, 0 failed.
- Only that e2e file changed since the full run (full e2e 248 passed plus this file now passing). H-1106-*.png restored; no server left running.
- Result: **PASS**.
