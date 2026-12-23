---
tags: [loop, validation]
---
# Validation H-1616

2026-12-22 · H-1616 · **FAIL** · spec, docs and pin checks only (no code changed since d0c4771f; `git diff d0c4771f --stat -- web functions shared services data package.json` empty) · 2 docs failures, both filed as [[Handoff Board]] row H-1619.

## Checks run
- Accept: Trades TRADE-091 (a) to (c) and Physical Copies COPY-109 "In a trade" read against `shared/trade-plan.ts` (`take()` legacy branch, `placeTradeMarks`, `clampToCounts`): they match. The AC 31 / AC 43 example (Gust x10, f5 p1 fp4, inbox 2, 9 sent) worked by hand: receiver f5 p1 fp3, giver fp1, Compat Deck keeps 1. PASS. API Contracts bullet "Trades with marks not (yet) placed" matches too.
- RJ quote: the question and "Confirm" are verbatim in Trades, Physical Copies and the board row. Only (a) is labelled RJ in TRADE-091, COPY-109, both Source cells, both Open questions, both Spec Index cells, both changelogs and API Contracts. PASS, except the AC 31 header below.
- L-001 (scripted): every live spec's Depends-on and `pins:` lines, Spec Index cells, board rows' Current pins and brain/05-Services for SPEC-015 0.12 and SPEC-019 0.1.25: no stale pin. Pins in headings of older API Contracts sections and "Pins: SPEC-015 0.11, SPEC-019 0.1.24" at API Contracts line 2256 (H-1558 price-cache note) and Deck Import line 496 (a data-shape comment) name the version each was built or written against; left, not failures. History: word diff of every changed line; only pin tokens and added H-1616 text changed, no changelog or history line rewritten (Spec Index SPEC-015 and SPEC-019 rows changed only in the version cell, the new history entry and the Depends-on cell).
- L-019: parentheses balanced on every Depends-on / `pins:` line in the live specs (0 unbalanced).
- L-025: API Contracts 1.98 in the header, the Marks sections and the changelog; no earlier use. PASS.
- L-011: quoted RJ phrase checked verbatim; clause labels checked; FAIL, see below.
- L-030: no PNG changed. PASS.
- CRLF: Trades, Physical Copies, API Contracts, Current State, Handoff Board, Spec Index all fully CRLF (0 LF-only lines); Firestore Data Shape LF-only as designed.

## Failures
1. docs, L-011: [[Trades]] AC 31 header says `RJ, 2026-12-22, "Confirm"` over the whole AC, but its first Given needs the clamp (c) for Ari's `{fp: 1}` and its second Given is the half-converted case (b), both *default, proposed*. AC 43 in [[Physical Copies and Folders]] words it correctly.
2. docs, L-011: Summary **Open:** lines are stale. Trades names only questions 18, 20, 22 and 23 (not 24 (b), (c)); Physical Copies' ends at Open question 31 (not 32).

Board row: H-1619 (spec-writer, P1).

## Retry 1

2026-12-22 · H-1616 try 2 and H-1619 · **PASS** · docs checks only (`git diff --stat -- web functions shared` empty; no PNG changed).

- H-1619 Accept, scripted scan of every "Confirm" and RJ label in [[Trades]] and [[Physical Copies and Folders]] (Summary, TRADE-091, COPY-109 Source cells, AC 31 and AC 43 headers, Open questions 24 and 32, changelogs, Spec Index cells): "Confirm" is labelled RJ only for (a); (b) and (c) are *default, proposed* everywhere. AC 31 header now reads `"Confirm" for (a); (b) and (c) *default, proposed*`, like AC 43.
- Open lines: Trades Summary names Open question 24 (b), (c) with (a) answered; Physical Copies' names Open question 32 (b), (c). Both match Open questions 24 and 32 (each says "(a) answered by RJ, (b) and (c) open, *default, proposed*").
- Verbatim question and "Confirm" unchanged and identical in both specs.
- Brackets: every Depends-on and `pins:` line balanced; CRLF: 0 LF-only lines in Trades, Physical Copies, Spec Index, Handoff Board, API Contracts, Current State.
- L-001 rerun (scripted, Depends-on, `pins:`, board Current pins, Spec Index cells): no pin of SPEC-015 below 0.12 or SPEC-019 below 0.1.25; Index history cells changed only in version and the new entry. API Contracts 1.98 (L-025) unchanged.

Failures: none. No new board rows.
