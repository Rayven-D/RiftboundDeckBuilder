---
archived: true
archived_on: 2026-12-13
---
# Validation H-712

2026-11-30 · H-712 · FAIL (one e2e check) · lint, build, `npm test`, `npm run test:rules`, e2e deck-history + deck-editor, traceability (V-005)

## Results
| Check | Result |
|---|---|
| `npm run lint` | PASS (all files pass) |
| `npm run build` (prod) | PASS |
| `npm test` | PASS, 119 files, 1816 tests |
| `npm run test:rules` (JDK 21) | PASS, 7 files, 96 tests (history, forkedFrom, kinds, fromName 80, 15 older denied, index exemption) |
| e2e `deck-history.e2e.ts` | PASS, 2 of 2 (desktop and phone) |
| e2e `deck-editor.e2e.ts` | FAIL, 1 of 2: `e2e/deck-editor.e2e.ts:52` desktop test; the console shows "TimeoutError: Transition was aborted because of timeout in DOM update", expected no errors. Failed 3 of 3 runs (the first in the combined run, two alone). Phone test passes. |
| V-005 traceability | PASS: DECK-130 to 144, OWN-127, OWN-128, SPEC-006 ACs 52 to 59 and SPEC-005 ACs 52, 53 each appear in a test name or comment in the four spec files and the e2e |

## e2e failure
The H-711 desktop test saves, goes back to Deck detail, resizes to 768 and opens Edit cards. A View Transition times out in the DOM update at that step. The H-712 diff touches nothing in the editor route's transition code (deck-detail.html menu link, editor-draft `history`, editor-dialogs `body` and `closeOnNavigation`). I could not compare against HEAD (a worktree run did not start: Angular build timeout). The cause is unproven, either a regression from H-712 (for example the new `history` write or the extra route) or a machine-load flake. The builder should rerun on `dev` and then on this branch.

## Judgements
1. **Worst case 506,395 B vs about 441 KB:** meets DECK-137 and SPEC-010. It is under the 1 MiB limit and under SYNC-123's 700 KB warning, and the test asserts `< 700 * 1000`. Adding about 15 KB for copies gives about 521 KB, still under 700 KB. The spec estimate (100 B per entry) is low for the test's 47-character names, not wrong for real names. The test comment says "≈ 30 characters" but builds 47-character names (deck-history.spec.ts:371 vs 379). Follow-up for the spec-writer: update the DECK-137 (c) and SYNC-018 numbers (about 456 KB) to the measured figure and the entry size (about 120 B). Follow-up for the builder: fix the comment.
2. `savedAt` as an ISO string: matches the data contract (`IsoDateTime`); the rules don't check it. OK.
3. `fromName` also on `duplicated`: needed for DECK-136's "Duplicated from `<name>`"; the contract names it only for `forked`, and the rules accept it on any kind. Not a break; the spec-writer should add it to the data contract.
4. Pre-feature decks show one "Before version history" version: matches DECK-136. OK.
5. No-op restore writes nothing but says "Restored version n.": DECK-132 and DECK-130 don't cover it; no break. Open spec question: should it say "Already matches version n."?
6. Damaged history refuses restore and fork: matches DECK-144; the restore wording "Can't restore this version." is the builder's.
7. Route `/decks/:id/history`: the brief's proposal; OK.
8. Derived SPEC-008 lock for the restore refusal: fine until the per-deck lock build; DECK-135 is met for the lock that exists today.
9. Decks Components §18 departures (7): none breaks a requirement. Departure 3 matches the brief; departures 1, 2 and 4 are additions; departure 6 (no COPY-035 sentences) is deferred to H-722.
10. API Contracts 1.45 matches the code: types, kinds, rules keys, sync handling, 506,395 B.
11. Rules: `validHistory` checks only `current` and `older.size() <= 14`; entries are validated on the client (SYNC-047). Accepted, owner-only; recorded in the rules comment.

## Follow-ups
- Spec-writer: worst-case figures; `fromName` on `duplicated` in the data contract; the no-op restore wording.
- Builder: the test comment on name length.

## Re-check (attempt 2, 2026-11-30)
PASS. `npm run e2e -- e2e/deck-editor.e2e.ts e2e/deck-history.e2e.ts --repeat-each=3` gave 12 of 12 passed (E2E_PORT 4394). `git status` shows no change to package.json or the lockfile. The comment at deck-history.spec.ts:371 is fixed. The earlier failure was most likely the incomplete `web/node_modules` (environment), not H-712 code. Remaining follow-ups are spec-writer only (worst-case figures, `fromName` on `duplicated`, no-op restore wording).
