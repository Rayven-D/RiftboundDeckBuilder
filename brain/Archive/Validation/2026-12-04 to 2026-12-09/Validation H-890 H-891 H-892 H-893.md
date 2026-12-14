---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-890 H-891 H-892 H-893

2026-12-06 · H-890, H-891, H-892, H-893 · **FAIL (3 low rows; builds and tests green)** · lint, build, unit (172 files, 2611 tests, no NG0 or unhandled errors), `check:privacy-release`, pin sweep, word-for-word notice compare, RJ-marker audit, L-001..L-014 · failures: H-894, H-895, H-896.

## Checks
- V-008: `npm run lint` pass; `npm run build` pass; `npx ng test --watch=false` 2611/2611 (L-002: no NG0 codes). Rules, functions and e2e not run (no such behaviour changed; the e2e diff is one comment).
- **H-890 PASS.** Trades 0.1.8 body Depends-on now SPEC-007 v0.24, SPEC-010 v0.28.2, SPEC-014 v0.4.8, SPEC-015 v0.3, SPEC-016 v0.1.15; every spec version in the diff matches the Spec Index row (L-001, L-004).
- **H-891 PASS.** Built `privacy-notice.md` compared with the "Proposed 0.6 changes" blocks of [[Privacy Notice Draft]] 0.6.1: every block is word for word (username bullet, three new bullets, Why, Who receives, Who can read, DNT, retention sentence, Your choices). "Last updated" is the friends marker, "Effective 2026-11-25" unchanged. `check:privacy-release` fails only on the release-date placeholder, as the Accept says. NOTE: the approved text puts a full stop after the trades bullet while the "times you locked" bullet still follows it (a list ends in a full stop mid-list); the approved text, so not changed. Spec-writer may fold the stop into the draft later.
- **H-892 PASS.** `activeIcon` and `bookmark_filled` are gone from `app.ts`, `app.html`, `icon.ts` (no other user, grep). `app.spec.ts` test names WISH-002 / SYNC-150 (h) and compares the drawn glyphs on sidebar and tab bar idle vs Wishlist active (aria-current kept).
- **H-893 PASS with a trace gap.** `placeholder` computed in `card-search-bar.ts`: phone and label "Search cards by name" gives "Search cards"; aria-label stays `label()`. Three unit tests name SEARCH-010 (phone, desktop, Collection). The Accept says "plus an e2e name check" and "shows in full at 360 and 390 px"; no e2e or browser check exists: H-895.
- L-007 (scripted ID grep): SEARCH-010, WISH-002, SYNC-150 (h) and SYNC-174 (c) are named in tests; no other MUST ID is built by these rows.

## Builder note: does SEARCH-010's "card-level hosts" include the trade host?
Unclear in the spec. SEARCH-064 calls the trade host "card-level base set" and defers name search to SEARCH-010, which would give it "Search cards by name" and the phone placeholder; the builder (and the Wishlist host) pass "Search by name", and `trade-picker.spec.ts` expects it. The spec does not say which, so this is spec-drift, not a build bug: H-894 (spec-writer).

## RJ-answer over-claim audit
Quotes match RJ's words and claim no more: H-822 and H-825 ("All defaults good" + "H-822 and H-825"), ADR-0011 ("Accept ADR-0011"), Privacy Notice Draft 0.6/0.6.1 ("Privacy notice 0.6.1"), Friends and Trades "Answered by RJ" lines ("Friends/trades defaults"), H-823 / H-824 ("Those 3 open are good on those"). Findings:
- **H-826:** the Outcome quotes RJ only and does not say the checks were run. NOTE: the row is `done` although its Accept is "Each checked, or a builder item filed per problem"; nothing in the diff shows a check (account menu, Safari, Firefox, phone keyboard). RJ's words only approve leaving it; if the orchestrator keeps `done`, the Outcome should say "not checked; RJ accepted leaving it". Not filed as a row (RJ's call).
- **Trades Open question 13** ("the spec's default stands"): which default RJ meant is an inference: H-896.
- Current State and Session Log lines say "H-823, H-824, H-826 done" only; no claim that the checks ran.
- The "Answered by RJ" lines for H-823 and H-824 say RJ "was told" the proposal; the text of what he was shown is not in the diff (taken from the chat summary given to the validator).

## Lessons
Used: L-001, L-002, L-003, L-004, L-007, L-011, L-014. L-010 not in scope (no nav set change; the icon rule is stated in WISH-002, SYNC-150 (h), and Design Direction was updated).

## Retry 2
2026-12-06 · H-890..H-896 · **FAIL (1 low row: H-897)** · lint pass, build pass, unit 172 files / 2611 tests (no NG0 or unhandled errors), e2e `search-placeholder.e2e.ts` 3/3 pass, pin sweep, RJ-marker audit.
- **H-894 PASS.** SEARCH-010 (0.4.9) names the hosts: trade and Wishlist keep "Search by name" as built, the deck editor is the card-level host; Open question 7 is *default, proposed* (no RJ words claimed). Spec Index and Current State show 0.4.9; Trades pins SPEC-014 0.4.9.
- **H-895 PASS.** Three tests named SEARCH-010 (H-895): 360 and 390 px placeholder "Search cards" measured to fit (canvas text width within field room, no page overflow), aria-label "Search cards by name"; 1440 px placeholder "Search cards by name". Ran with Playwright, 3 passed.
- **H-896 FAIL (partial).** Open question 13 now says "Open for RJ (*default, proposed*, not RJ's words)", the 0.1.9 changelog and the line 37 Open summary agree, and the Spec Index row is 0.1.9. But Trades line 419 still says items "2 to 11, 13, 14, 16 and 17 were answered on 2026-12-06": H-897. Old-string grep: no live pin to SPEC-019 0.1.8 or SPEC-014 0.4.8 remains outside "was" notes and changelogs.
- NOTE (L-004): Wishlist Depends-on still pins SPEC-019 v0.1.5 and SPEC-014 0.4.7 (a lag from before this run; the 0.4.9 text names the Wishlist host's label, so a pin-only bump is due; not filed, spec-writer can fold into H-897).
- Try-1 failures: H-893 trace gap closed by H-895; H-890..H-892 unchanged and still PASS.
- Used: L-001, L-002, L-003, L-004, L-007, L-011, L-014.
