---
tags: [loop, validation]
board: H-1620
---
# Validation H-1620

2026-12-22 · H-1620 (daily price run, SPEC-021 0.2.7; uncommitted on top of e9d8d569, `loop/board-2026-12-14-1656`) · **FAIL** (1 failure) · checks: functions `npm run test:functions` (JDK 21, FUNCTIONS_DISCOVERY_TIMEOUT=60) 159/159, own run; functions build (inside that run) OK; web `npm run lint` clean; web `npm run build` OK; Accept check (schedule `0 21 * * *`, `UTC`, PRICE-010 test asserts both, no retries); L-001 scripted pin scan; L-011 RJ quote check (11 occurrences of "let's do daily at 21:00 UTC", all verbatim, only for the schedule; PRICE-113 about 3 days marked *default, proposed*); L-025 (API Contracts header 1.99, v1.99 entry, section label 0.2.7 agree); L-030 (no PNG changes, only untracked `price-screens/`); app week-assumption check. Browser tests: none, no web code changed (not run).

- **FAIL, L-001 / Accept "SPEC-021 0.2.7 pinned everywhere":** [[Spec Index]] gives SPEC-021 0.2.7 for SPEC-003, 006, 007, 010 and 015, but their `**Depends on:**` lines still read 0.2.6: Collection Import line 67 (its frontmatter `pins:` is already 0.2.7), Deck Import line 75, My Collection line 78, Accounts and Sync line 126, Physical Copies and Folders line 51. Board row H-1621.

### Notes
- App: `PRICE_READ_EVERY_MS` (24 h) and `PRICE_NO_DOC_READ_EVERY_MS` (1 h) in `web/src/app/core/prices/price-data.ts` assume no weekly run; `attributionLine` prints the document's `buildAt`. Nothing in web code names a week.
- The 0.0.7 What's New fixture (`web/src/app/shared/changelog/testing/whats-new-data.ts`, `whats-new-prompt.spec.ts` line 97) says "Prices update once a week." It is the shipped 0.0.7 text, kept as a test fixture; not changed. It is no longer true of the app; RJ may want the next release entry to say so.
- [[ADR-0016 TCGplayer Prices via TCGCSV]] still has "the weekly sync" in the Decision preamble (line 67) and the default "Mondays" under decision 2 (line 71), each followed by the dated amendment; left as history, not filed.
- PRICE-010 labels the whole row *RJ*; the cron string and explicit `UTC` zone are the builder's wording (RJ said "daily at 21:00 UTC"); harmless.
- `next_id` on the board was 1620 although H-1620 exists; set to 1622.

## Retry 2

2026-12-22 · H-1620 retry 2 + H-1621 (uncommitted on top of e9d8d569) · **H-1620 PASS, H-1621 PASS** · checks: L-001 scripted scan of every live spec Depends-on (wrapped lines joined), `pins:` and board "Current pins" for SPEC-021 below 0.2.7 (none outside history/changelog and the H-1621 row itself) and SPEC-020 0.6.1; Spec Index SPEC-003/006/007/010/015/020/021 cells; ADR-0016 amendment; web unit `npx ng test --watch=false` 4042/4042 on rerun (first run 4041/4042: `decks-list.spec.ts` AC 26 tournament tile, a file not touched; passed on full rerun, flaky, not a failure, L-002); no NG0 codes; web lint clean; web build OK; functions `npm run test:functions` (JDK 21) 159/159. Retry 1 results (schedule, L-011, L-025, L-030) unchanged and still hold.
