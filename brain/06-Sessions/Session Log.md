---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-06 to 2026-12-09]], [[Session Log 2026-12-02 to 2026-12-06]], [[Session Log 2026-12-01]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-25]], [[Session Log 2026-11-24 (late)]], [[Session Log 2026-11-24]], [[Session Log 2026-11-24 (day)]] and [[Session Log 2026-11-23 (early)]] (archived).

## 2026-12-10: Board run 2026-12-10-0830, `/board` (one session, one PR; `loop/board-2026-12-10-0830`)
- Before the run, RJ asked in chat for Collection Select mode Move to… and Remove in every place, with deck and locked-deck confirmations; built as H-1136, PR #195 (merged by RJ), and RJ said "Stay where they are" for locked decks.
- Trimmed 1 done row (H-1136). Round 1: H-1137 spec text (My Collection 0.33, Physical Copies and Folders 0.5, pins in ten specs and the Spec Index); validation failed on try 1 (COPY-024 intro, Open questions, read-only unmarked), fix row H-1138, PASS on retry 1. [[Validation H-1137]].
- Not filed: [[Collection Components]] line 281 still says "Select only in Card Inbox and folders" (UI note, outdated).
- Board empty of actionable items at the end. One brain-only PR into `dev`, merged by the loop (step e3).

## 2026-12-10: Board run 2026-12-10-0046, `/board 10` (one session, in order, one PR; `loop/board-2026-12-10-0046`)
- RJ: "commit those brain-curator files here with the board run. on this board run, let's do one big pr. use usage-saving mode as well". Waited for PR #193 (variant chips) to merge first. 0 done rows to trim. Brain-curator agent files committed first (CLAUDE.md, brain/Agents).
- Round 1, card data: H-947 spec gaps (SPEC-001 0.6.6, SPEC-002 0.8.8, SPEC-003 0.23; passed on retry 2 after stale pins), H-946 (COLL-124 "Card data as of", F1 live-id tests), H-951 (CARD-004/017/067 tests), H-1115 (flavorText, championTag per card), H-1116 (prefixed `R02a` / `T01` codes), H-1117 (CARD-039 lookup in legality), H-1120 pins, H-1121 (COLL-124 (c), My Collection 0.32.1). [[Validation H-946 H-947 H-951 H-1115 H-1116 H-1117]], [[Validation H-1120 H-1121]].
- Round 2: H-1110 and H-957 flaky tests fixed (both reproduced on the base by the validator), H-1119 ban labels use the full lookup. [[Validation H-957 H-1110 H-1119]].
- Round 3, spec text: H-1122 (Deck Legality 0.8.9), H-1118 (Collection Import 0.23.1), H-917 (Trades 0.1.13), H-918 (Friends 0.2.4, "Trade waiting for you" chip), fixes H-1126 to H-1129 (retry 2). H-1124 (picker singular wording) parked `needs-RJ`: it changes RJ-approved text. [[Validation H-917 H-918 H-1118 H-1122]].
- Round 4: H-1125 chip and `/friends/trades?with=<uid>` filter, H-1123 test tidy. H-132 `blocked` (no CAT-070/074 controls yet; COLL-074 withdrawn), follow-up H-1130 `blocked` on the Tournaments event list. [[Validation H-1123 H-1125]].
- Round 5, image host: H-956 research (versioned `<data.version>/` folders exist, 1-year cache vs 32 s on `latest/`, no CORS headers; headers from the orchestrator's `curl -I`), H-1131 (SPEC-001 0.6.7 CARD-055 versioned base, CARD-072 plain `<img>` only), H-1132 (ingest default base, snapshot re-derived offline), fixes H-1133 to H-1135. [[Validation H-956 H-1131 H-1132]].
- Board empty of actionable items at the end. One PR into `dev` (code and CLAUDE.md, so RJ merges).

## 2026-12-09: Board run 2026-12-09-2138, the UI sweep rows (orchestrator, parallel, one PR; `loop/board-2026-12-09-2138`)
- RJ: "run as much as you can in parallel each on their subsessions. you are the orchestrator. for this board run, we're going to only have one big pr with everything we changed". Trimmed 43 done rows first.
- Four parallel sub-sessions in worktrees: A H-1049, H-1054, H-1050 (d), H-1056 (10, 16, 17) (Add cards dialog, sign-in panel, search bar); B H-1052, H-1053, H-1050 (a, b, c, e), H-1056 (11, 12, 15) (Wishlist page, Deck detail; H-1066 found and fixed on retry); C H-1055 (pages open at the top after a forward navigation; `list-scroll.ts`, `app.ts`); D H-1051, H-1057 specs (Wishlist 0.2.7, written 0.2.5 before the merge of dev, PR #189; Card Search 0.5.2, Accounts and Sync 0.29.2) and H-1082 to H-1085 pins (passed on retry 2).
- Follow-ups as subagents in worktrees (the app refused new sessions from an automated turn): H-1080 text-only no-match with Clear search on six hosts (Opus build and validation); H-1067 WISH-060 narrow chip (0.2.8); H-1068, H-1069 spec text (Wishlist 0.2.9, Home 0.1.3, Your Decks 0.38.2; written 0.2.6, 0.2.7 and 0.37.1 before the merge of dev, PR #189); H-1070 the flaky WISH-042 Undo test (a test race, already flaky on the base); H-1071 SPEC-005 pins (retry 1 PASS).
- Every item passed `/validate`; ledger and lessons updated (L-020 now asks for isolated reruns on the base). Open for RJ: SYNC Open question 26 (H-1081), Wishlist Open question 24 (was 23), the 99-copies line placement vs Note H-977.
- One PR into `dev` (code, RJ merges). PR #189 (`loop/H-1400-variant-ribbons`) also edits `wishlist-tile.ts`: expect a small conflict for whichever merges second.
