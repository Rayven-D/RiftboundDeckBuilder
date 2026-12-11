---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-06 to 2026-12-09]], [[Session Log 2026-12-02 to 2026-12-06]], [[Session Log 2026-12-01]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-25]], [[Session Log 2026-11-24 (late)]], [[Session Log 2026-11-24]], [[Session Log 2026-11-24 (day)]] and [[Session Log 2026-11-23 (early)]] (archived).

## 2026-12-11: Board run 2026-12-11-1142 (one PR, code; `loop/board-2026-12-11-1142`)
- Done: H-1194 (already fixed in the tree, no edits), H-1218 (app: a jump end waits one frame for a late scroll event), H-1185 (app: anchor share no longer capped at 1), H-1220 (test: reduced-motion check waits out earlier animations, fails on any animation over 1 ms), H-1222 (Trades row hidden ", " inside the time). [[Validation H-1194 H-1218 H-1185 H-1220 H-1221]], [[Validation H-1221 H-1222 H-1223]].
- Failed, WIP on local `loop/H-1221-sr-nits`: H-1221 (try 3, now needs-RJ), H-1223, H-1225, H-1226 (spec lines for nits 1, 2, 4, OWN-110 (f), OWN-160 (a), pins). Gaps left: HOME-024 caption line and Home Summary count (H-1227), Card Search 0.8 history entry rewritten (H-1228).
- Filed H-1224 (needs-RJ, builder.md sentence on hidden separators). Lessons: L-021, L-022 retired; L-023 extended. Round cap 5 reached.

## 2026-12-11: Silent hotfix (PR #219, merge `187a564`)
- RJ: "Let's do a hotfix to prod as well for this". Shipped PR #218: no middle dot on screen (chips, muted second lines, "Page | Rift Builder" titles, stacked privacy dates) and the card dialog details line "Origins (OGN) 066a/298" with the rarity on its own line. No rules, indexes, functions, undated changelog or privacy placeholders. Hosting deploy succeeded; live check: /, /collection, /privacy and /riot.txt return 200, /privacy shows "Effective 2026-11-25" and "Last updated 2026-12-10" on separate lines, and the tab title reads "Privacy notice | Rift Builder". The card dialog needs a signed-in account and was not opened on production. `origin/dev` kept. H-1220 (flaky redesign e2e) is filed in this PR.
