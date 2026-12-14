---
tags: [loop, validation]
item: H-864
archived: true
archived_on: 2026-12-13
---
# Validation H-864

Trade pickers as the SPEC-014 search add mode (SPEC-019 TRADE-011 / TRADE-012, brief H-830 §7.2). Branch `claude/wizardly-bassi-41c318`, HEAD 48ac6d7, diff base ccb562d (origin/loop/H-829-friends-trades). Build note: [[Trade Screens Build H-834]].

## Run 1 (2026-12-06)

2026-12-06 · H-864 · PASS · lint, build, web unit, e2e:emulators, L-001, L-002, L-003, L-004, L-007 scripted ID grep, L-008, V-009, V-010, V-011, V-012 · failures: none

| Check | Result |
|---|---|
| `npm run lint` (web) | exit 0, "All files pass linting." |
| `npm run build` (web) | exit 0 |
| `npm test -- --watch=false` (web) | exit 0; 172 files, 2606 of 2606 passed |
| L-002 (unit output) | 0 `NG0` codes, no unhandled errors (only jsdom's known scrollTo noise); the new spec closes each picker (`close(t)` in every test) |
| `npm run e2e:emulators` (JDK 21 first) | exit 0; 1 passed (53.3 s), the two-user trade picks through the new picker. Emulator ports free before. |
| test:rules / test:functions | not run: nothing in `firestore.rules`, `functions/` or `@shared` changed (diff is `web/` and `brain/` only) |
| Other card-search hosts | `HOST_GROUPS` for deck-editor, collection and wishlist unchanged in the diff (one added key, `trade`); their specs pass in the 2606 |
| Shared components reused | picker imports `CardSearchBar`, `buildGroups`, `matchItems`, `cardCountLine`, `emptyFilters`, `hasFilters` from `shared/search`; no new search or filter component |
| L-007 scripted ID grep (spec specs' test titles) | TRADE-011 (4 spec files), TRADE-012 (5), SEARCH-001, 002, 004, 005, 010, 020, 023, 027, 034, 040, 050, 051, 052 each named in at least 2 spec files; unnamed: none |
| L-003 AC list | TRADE-011 / TRADE-012 text (counts, locked reason, Add `aria-disabled`, Add keeps open with polite status, results shown not hidden) each asserted in `trade-picker.spec.ts` |
| L-001 / L-004 | no spec version bumped (only API Contracts 1.55 to 1.56, recorded in its changelog and header); SPEC-014 and SPEC-019 do not yet name the `trade` host or the pickers' filters, filed by the builder as H-866 (P3, spec-writer), so not re-filed |
| L-008 | no measured number claimed in the notes beyond test counts, which match the runs above |
| V-009 | wikilinks in the changed notes resolve; `TRADE_TEXT.pickerSearch` / `pickerEmpty` are removed from code, and only API Contracts mentions them (as removed) |
| V-010 / V-011 / V-012 | no meta stats, no Firebase imports, no secrets in the diff (diff is `web/src/app` UI and `brain/` only) |
| Screenshots | four PNGs present under `brain/04-UI/screenshots/H-864/` (sending, receiving at 1440 and 390); not re-judged |

Notes
- A stray `G:\tmp_unit.txt` (unit run output, my redirect went one level too high) could not be deleted by the validator (the safety check refused `rm`); RJ may delete it.
