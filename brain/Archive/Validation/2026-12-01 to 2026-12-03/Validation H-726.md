---
tags: [loop, validation]
item: H-726
date: 2026-12-01
verdict: PASS
archived: true
archived_on: 2026-12-13
---
# Validation H-726: test data in the SPEC-015 shape

Branch `loop/board-2026-12-01-0906`, uncommitted working tree on `fe163c5`. Spec: [[Test Data]] 0.3.3, [[Physical Copies and Folders]].

**Verdict: PASS.** The only red checks are two e2e tests that also fail on a clean copy of HEAD (H-755).

## Checks run
| Check | Result |
|---|---|
| V-008 `npx ng lint` | PASS |
| V-008 `npm run build` | PASS (initial 476.07 kB) |
| V-008 `npx ng test --watch=false` | PASS, 1958 / 1958 in 129 files |
| L-002 unit output scanned for `NG0` and unhandled errors | none |
| `npm run test:rules` (JDK 21) | PASS, 104 / 104 in 8 files |
| `npx playwright test` | 71 passed, 2 failed, both in `card-sheet.e2e.ts` and both reproduced without H-726 (below) |
| Browser probe, guest Small and Large at 1440 (temporary spec in a scratch copy) | PASS: Small rail 375 = Card Inbox 172 + In decks 187 + Binder 10 + Box 6 (not used for decks); two decks locked in 66 of 66, Generated Open 55 of 66; no repair notice, no console errors |
| TEST-020, 021, 026 (a) to (f) | PASS: `test-places.spec.ts`, `test-data-ops.spec.ts` (6 writes, a second device gets copies, folders and `copiesMigratedAt`; own folders kept), `collection-import.spec.ts` (Replace, and a failed Replace), rules tests with `state/folders`, guest e2e |
| TEST-027 | PASS: no write or storage key matching `wish`. No wishlist exists yet, so H-727 must keep this test meaningful |
| TEST-050 Remove text | PASS: signed-in string matches the spec (unit); guest dialog keeps the TEST-064 (a) text (browser) |
| L-003 AC titles | AC 3 to 10a, 12 and 18 have named tests. No AC covers TEST-026 / 027 (tests are named by requirement ID). NOTE below |
| L-001 spec version bumps | not applicable (no spec changed) |
| V-010, V-011, V-012 | PASS (no metagame terms in added app text; no SDK import outside the adapters; no `RGAPI-`; `.env` ignored) |
| V-009 (API Contracts change) | PASS (no new wikilinks or research facts) |

Design skills not loaded: no template or style changed (one dialog string).

## The two e2e failures are not from H-726
Compared with a `git archive HEAD` copy in the session scratchpad (own `node_modules`, since removed):
- `card-sheet.e2e.ts:238` fails on HEAD with the same error (head button labels `[]`).
- `card-sheet.e2e.ts:358` is flaky: on HEAD 8 of 20 repeats failed in one run and 1 of 10 in another; with H-726 it failed 5 of 10, 4 of 10 and 1 of 10. The rate moves between runs on the same code.

Both are filed as **H-755**.

## Notes
- AC 4 and AC 10 still say 5 writes; TEST-026 and the board row say 6, which is what the code does (L-003). Filed as **H-754** (spec-writer).
- Builder choices marked *default, proposed*: `copiesMigratedAt` is kept if the account has one; an incomplete test deck is not locked; test folders are skipped at 100 folders. In H-754.

## Result
2026-12-01 · H-726 · PASS · V-008, V-009, V-010, V-011, V-012, L-002, L-003, test:rules, e2e, browser probe · no H-726 failures; pre-existing e2e failures filed as H-755, spec text as H-754
