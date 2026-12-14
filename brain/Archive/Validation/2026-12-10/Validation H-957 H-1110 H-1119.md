---
tags: [validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-957 H-1110 H-1119

2026-12-10 · H-957 + H-1110 + H-1119 · **PASS** · branch `loop/board-2026-12-10-0046`, uncommitted working tree on `fe3d81f` · checks run: V-008 (lint, prod build, 7 full unit runs), L-002, L-003, L-007, L-020 (base reruns), Accept e2e x16, V-010/V-011/V-012 greps on the diff · failures: none · spec note filed: H-1122

## Checks run
- Lessons applied: L-002, L-003, L-007, L-020 (L-001, L-011, L-014, L-019 out of scope: no spec edited; L-016 applied as a unit test on the committed live snapshot, which is what the H-1119 Accept asks; L-017, L-021 out of scope: no visual or focus change).
- `npm run lint`: all files pass. `npm run build` (prod): complete, no warnings or errors.
- Unit `ng test --watch=false` on the fixed tree: 7 full runs in a row, each 198 files, 3112 passed, 1 todo; no `NG0` codes, no unhandled errors (L-002).
- **H-957 (L-020).** Base commit `fe3d81f` in a clean worktree (`npm ci`): full suite 2 runs, the second failed `dialog-history.spec.ts` AC 12 with "expected 2 to be 3" (the reported flake, reproduced); isolated on base 6 of 6 pass (whole-suite order dependent). Fixed tree: isolated 5 of 5 and full suite 7 of 7. Accept (3 full runs in a row; lint; build) met.
- **H-1110 (L-020).** `E2E_PORT=4341 npx playwright test e2e/tag-editor.e2e.ts:199 --repeat-each=8`: 8 of 8, and again 8 of 8. Whole `tag-editor.e2e.ts --repeat-each=2`: 14 of 14. Base (old `getAttribute` read): 5 of 8 failed at `expect(received).toBeTruthy()`, so the flake was real and the web-first `toHaveAttribute('aria-activedescendant', /.+/)` fixes it. No other e2e reads `aria-activedescendant` with `getAttribute`.
- **H-1119.** New tests pass in every run: `legality.spec.ts` "LEGAL-016 / LEGAL-019a (H-1119): banStatus with the full lookup agrees with the rule check; Standard unchanged" (live snapshot, 2v2, 2026-11-28: LEGAL-016 message "Wuju Bladesman is banned in 2v2 as of Nov 28, 2026.", `banStatus(..., keyOf)` = banned, Standard not-banned, Standard results equal with and without `keyOf` for `fight or flight`, `zhonyas hourglass`) and `format-legality.spec.ts` (live snapshot 2v2 Rule check `banned` = `[{ text: 'Wuju Bladesman, banned', zone: 'Legend' }]`).
- **Other callers (builder's question).** Probe (temporary unit spec on base, removed) over every `name` in `data/banlist.json` against the live snapshot: the only card entry where `nameKey` and the full SPEC-001 lookup differ is 2v2 `Master Yi, Wuju Bladesman` (the other differences are wave names, not entries). Every caller left on `nameKey` is either Standard-only (collection view, wishlist page, wishlist add dialog, friend wishlist) or suppresses 2v2 (OWN-155: `deck-ownership-view.ts` `cardBan`, `deck-editor.ts` search and results set `bans = null` for 2v2). So no visible wrong ban label remains.
- Traceability (L-003, L-007): scripted grep of all 61 SPEC-002 MUST IDs in test titles (`web/src`, `web/e2e`, `services/test`). LEGAL-016, LEGAL-019a, LEGAL-B10 are named. Still unnamed, none touched by this change: LEGAL-009, 014, 015, B04, B07, C06, R01, R02, R05, R06, T02. H-1110 covers COLL-026/128/129 ACs 64, 65, 70, 71 (named in the test title).
- V-010 / V-011 / V-012: the diff adds no metagame strings, no Firebase or AWS imports, no `RGAPI-`.

## Notes
- Spec gap (L-003): LEGAL-019a names only LEGAL-019 and LEGAL-B05; LEGAL-B10 still describes `banStatus(cardKey, format, region, asOf)` with no name lookup, so the built `keyOf` behaviour is not stated. AC 29 quotes "Master Yi, Wuju Bladesman is banned in 2v2 …" while LEGAL-R07 gives "Wuju Bladesman …" on the live snapshot. Filed H-1122 (spec-writer).
- `banLookup` now caches per `keyOf` function in a `WeakMap`; `formatLegality` and `reviewLegality` build a new `banKey` closure on each call, so those two callers rebuild the lookup every call (no leak; the cache only helps callers that pass the same function). Fine at current sizes; not a failure.
- Untracked `web/public/import/`, `brain/Build Matching.md`, `.claude-h788.txt` and the line-ending-only change in `Validation H-454.md` are not part of these items.

## Failures
None.
