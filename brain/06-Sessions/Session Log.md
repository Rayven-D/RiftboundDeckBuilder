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

## 2026-12-11: No middle dot, build (H-1212, H-1207; `loop/board-2026-12-11-no-dot`)
- RJ: "yeah i hate it. i want to remove it", "Go with idea B (layout does the separating) i like those chips too", "Yes, build it". Built [[Brief No Middle Dot]] B1 to B6 and SPEC-005 OWN-170: the shared `app-meta-chip` (`web/src/app/shared/meta-chip.ts`, token `--color-chip-bg`) replaces every visible `·` in `web/src/app`; tab titles go through `pageTitle()` (`web/src/app/core/page-title.ts`, `<page> | Rift Builder`) and the breadcrumbs parse them with `titleParts()`. Plain-text strings use commas or brackets (B6). H-1207: rendered card-dialog test "SPEC-007 COLL-004 / AC 88" (`card-dialog-printing.spec.ts`). Departures in the builder summary (delete-copies select stays native; offline chip without an icon). Only HTML comments keep a `·`.

## 2026-12-10: Silent hotfix (PR #216, merge `e1be09d`)
- RJ: "let's do a hotfit to prod". Shipped PR #215: one shared Add cards element (Collection, Wishlist, trade pickers; deck editor unchanged) and no links to Tournaments. Hosting deploy succeeded; live check: no /tournaments link on Home or /decks, /tournaments returns 200, the `app-add-cards-body` element is in the deployed chunks; the Add cards dialogs themselves need a signed-in account and were not opened on production. `origin/dev` kept.

## 2026-12-10: One shared Add cards element; no links to Tournaments (`loop/board-2026-12-10-add-cards`, parallel builders)
- RJ: "i thought we would use the same reusable elemtn for both and for decks too"; answers "1) yes it's good to take thw wishlilst spacing 2) 3 across all 3) tap to add overlay 4) yes"; "if you're searching for any card to add it somewhere, that will look the same no matter where"; then "actually just keep the deck editor the same as it is now". And "let's remove all tournaments page linkage anywhere". Specs H-1190 / H-1192 / H-1199 (+ fixes H-1194, H-1195 to H-1198, H-1202 to H-1204). Builds in parallel worktrees: H-1191 (+ H-1201) shared element in `web/src/app/shared/add-cards/` for Collection's Search for a card, the Wishlist's Add cards and the trade pickers (deck editor untouched); H-1193 removes the Decks empty-state and Home links (route stays). Validation: [[Validation H-1190]], [[Validation H-1192]], [[Validation H-1191]] (unit 3318, e2e, trades emulator suite). The last text fixes (H-1204) were made by the orchestrator after the final check and are not re-validated.

## 2026-12-10: Silent hotfix (PR #213, merge `b66e5cb`)
- RJ: "lets make it a hotfix with no release version". Shipped the short Riot footer line (H-1186 to H-1189, PR #212). Hosting deploy succeeded; live check: /decks footer shows "Not endorsed by Riot Games." → /privacy#who-we-are (heading at 64 px, below the 57 px header); Home shows the full text. `origin/dev` kept.

## 2026-12-10: Shorter Riot footer notices (`loop/board-2026-12-10-footer-short`)
- RJ asked whether the long Riot text must be on every page; told the General Policies ask only "where players can readily see it"; RJ chose "Middle ground". Spec H-1186 (+ H-1188 wording fix), PASS on retry 2: [[Validation H-1186]]. Build H-1187 (+ H-1189 anchor offset under the sticky header), PASS on retry 2: [[Validation H-1187]]. Home keeps both full paragraphs; every other page shows "Not endorsed by Riot Games." linking to /privacy#who-we-are. Unit 3304.

## 2026-12-10: Silent release (PR #210, merge `d10cd00`)
- RJ: "Let's just do a silent release. No need to release notes". 13 commits: Tournaments out of the nav, Assets footer link, test data off (H-1182 to H-1184). Hosting deploy succeeded; live check: sidebar Decks · Collection · Wishlist · Friends, footer Privacy notice · What's new · Assets, no Load test data. `origin/dev` kept.

## 2026-12-10: Nav and footer clean-up, test data off (`loop/board-2026-12-10-nav-cleanup`, parallel builders)
- RJ asked for Tournaments out of the nav, /styleguide as a footer link "Assets", and no "add test data"; then "Run multiple subsessions and builders at once that can run parallel". Spec H-1182 (+ fixes H-1184), PASS on retry 2: [[Validation H-1182]]. Two builders in parallel worktrees (shell: nav, tabs, Assets link; test data: `testDataEnabled: false` in production), merged cleanly; H-1183 PASS: [[Validation H-1183]] (unit 3302, production build probed at 1440 and 390). Pre-existing e2e failure filed: H-1185 (motion AC 85 at 375, fails on dev too).

## 2026-12-10: Release 2026-12-10 (PR #206, merge `29a740b`)
- Shipped 442 commits: friends and trades, unique usernames, real Riot card data and images, Add menu, collection export import, bulk tagging, foil and promo marks (not shown). Hosting deploy succeeded; /changelog shows 0.0.4 dated December 10, 2026; `origin/dev` kept.
- RJ merged #206 before the functions deploy; `firebase deploy --only functions,firestore` ran right after (14 functions updated in us-south1, rules and indexes released). No username migration: RJ (verbatim) "Nah I'll just save them myself so we don't have to do the migration" (only his two accounts; re-saving a name writes its `usernames/` claim).
- riot.txt retired: RJ (verbatim) "We don't have to do riot.txt anymore since we have the API key".

## 2026-12-10: Release fixes and prep (`loop/board-2026-12-10-release-fixes`)
- Release check: tests green on origin/dev; Riot policy audit (PR #204, rows H-1175 to H-1179). RJ (verbatim): "They only give production key to riftbound api" (H-1175 done).
- H-1180 spec (SPEC-010 0.32.1, SPEC-012 0.1.6, Privacy Notice Draft 0.7), RJ: "Ok I approve all". Built H-1176 (Riot General Policies line), H-1177 (image host in the notice), H-1181 (What's new 0.0.4): PASS. Release dated 2026-12-10 (changelog 0.0.4, notice Last updated); release-state tests moved to the dated state as in #162.

## 2026-12-10: Board run 2026-12-10-1824 (one PR, code; `loop/board-2026-12-10-1824`)
- H-1173 (stale band e2e tests, SPEC-007 v0.31), H-1174 (bulk-tags test race), H-1166 (duplicate `import-format-hint` in Import deck): PASS [[Validation H-1166 H-1173 H-1174]]; full e2e 284 pass, unit 3298.
- H-1165, H-1172: the H-1163 / H-1168 builds' seven choices written into SPEC-003 0.29 Open question (15) and SPEC-019 0.1.16 Open question 20 (e), (f), all *default, proposed*: PASS [[Validation H-1165 H-1172]].

## 2026-12-10: Board run 2026-12-10-1545 (one PR, code; `loop/board-2026-12-10-1545`)
- RJ answered (chat, verbatim): "Column by name now"; "Track at least foil per printing and per card. Same card/prtinign can ben foiled or not. Not display for it yet"; "Promo counts. Track if a card is promo"; "Yes" (Legend alias). Spec H-1167 (+ fixes H-1169 to H-1171), PASS on retry 3: [[Validation H-1167]]. Build H-1168 (marks per copy in import, copies, sync, trades, functions; nothing displayed), PASS: [[Validation H-1168]]. Pre-existing e2e failures filed: H-1173, H-1174 (P1). Builder choices: H-1172.
- Spec text: H-1158, H-1160, H-1161, H-1162 (SPEC-003 0.27, SPEC-006 0.32; builder rows H-1163, H-1164). PASS try 1: [[Validation H-1158 H-1160 H-1161 H-1162]]. Build PASS try 1: [[Validation H-1163 H-1164]]. Follow-ups H-1165 (spec-writer), H-1166 (builder).
- H-1163 (SPEC-003 0.27 IMP-046, IMP-064 (f), IMP-067, IMP-069 (c)): `.csv`/`.xlsx` uploads whose title row matches shape A, B or C are read by column name into `<count> <name> <code>` lines (B, C sum counts), `UploadInfo.exportShape`, reason "uploaded file <name>, read by its column names"; `-p`/`-Nexus`/`-Worlds` promo (card only, `UNKNOWN_PRINTING` promo text), `-STAR` as `*`, `S`/`*` tried for each other, `-Foil` dropped; `PrintingHint.suffixWord`. Deck Import shares it (promo note does not block).
- H-1164: IMP-068 (a)/(b) match through the CARD-039 Legend alias (both imports); hint now "3 Lightning Rush VEN 156/166" in both dialogs; AC 16/18/33 and SPEC-006 AC 22 test titles; DECK-076 legacy `'tts'` tests (pull check, Firestore rules, no import writes it).
- Tests: new `collection-export-shapes.spec.ts` (ACs 66 to 72, IMP-046 (c) count cases, shape order), deck-import-f1, import-dialog, deck-fields, rules test, `e2e/import-export-shapes-h1163.e2e.ts` (1440, 390). Lint, build, 3247 unit tests, 116 rules tests, 10 e2e pass. Fixture rows invented. Contracts updated.
- H-1168 (builder, left `doing` for validation; SPEC-003 0.28.1 IMP-046 (b), (c), IMP-064 (f), IMP-067, IMP-083; SPEC-015 0.6 COPY-108; SPEC-010 0.31 SYNC-013/047/060/112/114/175 (a); SPEC-019 0.1.15 TRADE-091/092/104/106; SPEC-006 0.33 DECK-015): foil and promo marks per copy key (`shared/marks.ts`, `CollectionCard.marks?`, cloud `m`), `-Foil` alone or after a promo word or `-STAR` sets `PrintingHint.foil`, shape A's `Foil` true adds `-Foil`, B and C write the foil count as its own line; Add adds, Replace sets, Undo restores; deletes and trades take unmarked copies first and trades move the marks (receipt `m` delta, rebase adds and clamps); nothing displays a mark. Web unit 3296 pass, rules 117 pass, functions emulator 100 pass, lint and build clean, import e2e 27 pass at 1440 and 390. Docs: [[API Contracts]] v1.70, [[Firestore Data Shape]]. Filed H-1172 (spec-writer). COLL-120 (h) waits for H-640 (helper `dropMarksOf` ready).
