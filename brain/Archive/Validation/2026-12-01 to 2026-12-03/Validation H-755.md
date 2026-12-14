---
tags: [loop, validation]
item: H-755
date: 2026-12-01
verdict: PASS
archived: true
archived_on: 2026-12-13
---
# Validation H-755: two red card sheet e2e tests

Branch `loop/board-2026-12-01-0906`, uncommitted change in `web/e2e/card-sheet.e2e.ts` only. Earlier finding: [[Validation H-726]].

**Verdict: PASS.** Both causes are in the tests. No app defect is hidden and no assertion is weaker.

## Checks run
| Check | Result |
|---|---|
| Accept: `npx playwright test card-sheet -g "upward and sideways" --repeat-each=20` | PASS, 20 / 20 |
| Accept: `npx playwright test` | PASS, 73 / 73 (includes the other card sheet and motion tests) |
| `-g "AC 20" --repeat-each=10` | PASS, 10 / 10 |
| V-008 `npm run lint`, `npm run build`, `npm test -- --watch=false` | PASS, 1958 / 1958 in 129 files |
| L-001, L-002, L-003 | not applicable (no spec, `web/src/app/` or AC list change) |

Design skills not loaded: no UI changed.

## The builder's claims, checked on their own
1. **AC 20.** Temporary probe in the app at 1440, 8 runs: the head buttons appeared 32 to 71 ms after the overlay pane (4 to 10 ms from click to pane). So a one-time read can see `[]`, and this short gap is not an app defect. The new `expect.poll` keeps the same exact list in the same order; it only allows up to 10 s for it.
2. **Lost tap.** Confirmed in two ways.
   - In the app with the original drags, 1 of 8 runs lost the first tap: `touchstart`, `touchend`, no `click`, nothing `defaultPrevented`. The second tap clicked and switched the printing, so the dialog does not stay stuck.
   - Control: a static page with one scrolling box and **no app code**, 20 runs per variant. Original drags lost the first tap 18 / 20; the new drags 0 / 20. The second tap always worked. This is Chromium behaviour, not the app's touch handlers.

## Notes
- The control shows the **sideways** drag is the cause: old upward with new sideways lost 0 / 20; new upward with old sideways lost 16 / 20. The hold on the upward drag is harmless but not what fixes it. The new code comment ("Both setup drags hold still") is a little broader than the evidence.
- Coverage is the same: both drags travel the same distance, and the transform, visibility and tap assertions are unchanged. A sideways drag is never captured (`axis === 'x'`), so lift speed does not reach app logic.
- Older limit, not changed here: "never move the sheet" reads the transform only after release, so it would not see a sheet that moved and then snapped back.
- **Seen by the builder, not by this run:** `motion.e2e.ts:350` "check 7 / S6 (sheet 375)" failed once in the builder's first full run, then passed 20 / 20 alone and in the second full run (73 / 73). It passed in this full run too. The file is untouched. From reading the code (not reproduced): `expect(await enter())` reads the animations once, right after the click, while `playEnter` runs in `afterNextRender`, so a likely one-time-read race. No board row filed.

## Result
2026-12-01 · H-755 · PASS · accept (20/20, e2e 73/73), AC 20 x10, V-008, in-app probe, no-app control · no failures
