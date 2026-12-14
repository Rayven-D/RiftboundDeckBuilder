---
tags: [loop, validation]
---
# Validation UI Sweep Merge 2026-12-14

2026-12-14 · H-1420 + H-1421 + H-1422 + H-1423 (+ H-1467) merged with `origin/dev` 8fdf190 on `loop/ui-sweep-fixes-2026-12-13` at `1ac89b6b` · **FAIL** · 1 failure (pins); 1 nits row (L-024).

Merge commits checked: `3ae22e9` (H-1420), `8dbfea4` (dev, PR #241), `cc29ba24` (H-1421), `2b5197e` (H-1423), `dbcf8b0e` (H-1422), then `8b733519` and `1ac89b6b` (merge fixes). Copy decisions: [[Copy Review]] (RJ: "Bugs + all copy as proposed").

## Checks run
- **Lessons applied:** L-001, L-002, L-003 (renumbered AC titles), L-007 (renumbered IDs in test titles only; per-item traceability was done on the branches), L-011 and L-014 (spot checks only), L-019, L-020, L-023/L-024 (no new hidden-text change at the merge; e2e and emulator runs are the orchestrator's), L-025/L-026/L-027/L-028 out of scope.
- **Unit** (`ng test --watch=false`): 227 files, 3671/3671 pass. No `NG0` codes, no unhandled or uncaught errors in the output.
- **Lint** (`ng lint`): all files pass.
- **Spec versions** (front matter, scripted): SPEC-001 0.6.13, 002 0.8.11, 003 0.32, 004 0.9.1, 005 0.47, 006 0.37, 007 0.44, 010 0.38.2, 011 0.4.0, 012 0.2.1, 013 0.5.0, 014 0.8.2, 015 0.8.1, 016 0.2.17, 017 0.2.0, 018 0.3.3, 019 0.1.20, 020 0.2.13 (008 0.9.1, 009 0.3.1, NOTICE 0.10 unchanged).
- **Pin scan** (scripted over every live note: `pins:` lines, joined Depends-on paragraphs, `[[Spec]] vX` and `SPEC-NNN X` forms, Spec Index version and Depends-on cells, Current State rows, open/blocked/todo board rows; run on HEAD and on all five parents): every `pins:` line, Depends-on pin, Spec Index cell and Current State row names the current version. The Accounts and Sync, Shared Cards and Lock-in and Validator Lessons hits are history text, the same on the base. One board row fails (below).
- **Spec Index history** (token diff, cell by cell, against the base 8fdf190): every changed number is a pin in a Depends-on cell or the row's own version and newest note; no history clause was rewritten. One clause is duplicated (nits row).
- **Changelogs** (scripted over live `## Changelog` sections plus `Archive/Spec-Changelogs`): one line per version, no duplicate versions, newest first, top line = front matter, for every spec the merge touched. The issues the script lists (SPEC-005 0.41.1/0.41.2 order, SPEC-007 0.39/0.39.1, SPEC-016 0.2.13/0.2.14, SPEC-020 repeated 0.2.9 notes, archive duplicates) are the same on 8fdf190: none is new.
- **Requirement IDs** (scripted: requirement-table IDs, AC numbers, Open question numbers per spec, HEAD vs each parent): nothing on any parent is missing on HEAD. COLL-124 and AC 57 stay as REMOVED stubs (H-1421). No duplicate ID within a spec except SPEC-005 Open questions 29 and 36 (same on the base) and the Deck Legality / My Collection tables that repeat IDs by design (same on the base). SPEC-012's old duplicate LOG-060 is gone. SPEC-005 Open questions 40 (OWN-171), 41 (H-1420 padding) and 42 (H-1422 copy) are distinct. SPEC-010 AC 119 (password sign-in) and AC 128 (H-1420) are distinct, and the tests use AC 128 for H-1420. Open question 35 is H-1420's.
- **LOG-073:** LOG-073 is the 0.0.6 "leaves out" rule, and LOG-060 is the sign-in release rule. AC 13, the 0.1.10 and 0.2.1 changelog lines and the Spec Index cell agree. No other live note, test or code names LOG-060 for the 0.0.6 rule.
- **Merged copy** (scripted over all 204 [[Copy Review]] rows against non-test `web/src/app` sources, then by hand): 128 rows match as a literal string, and the rest are templated. Spot-checked by hand: H2, H4, S4, S5, S14, SHELL-C1, S16a, C22b, K2, K3, K4, D9, D13, E20, I3, EDIT-C12, S23, W6, W4, F3, F10, F12, T5, T6, HOME-C1/C2, COLL-C3/C4. All show the approved text, or the old text is only in a comment, an unrendered field (Home example data, which the unit test asserts is not shown) or a different surface (the "No tags yet." tag editor, the trade picker's "That's all you can send.", which the TRADE-013 v0.1.20 note keeps).
- **dev overlap (PR #241):** the friend card dialog heading is "Where they are" and the count is "9 across all printings", "Ask for this card", "All in locked decks." (`shared/friends/friend-view.ts`). The friend wishlist details show `Wants {n}` (`FRIEND_TEXT.wants`, `friend-wishlist.ts:349`). `friends-two-user.emu.ts` asserts both. The Collection count line counts distinct cards, and COLL-136 AC 89's e2e now asserts `1 ≤ Showing ≤ tiles` (8b733519). The deck save notice is "Deck saved." with Undo, and there's no View deck or copy sentence (`core/import/deck-import.ts`). Restore and Duplicate show "Restored." and "Deck created.". The wishlist notice is "Added N cards." (`core/wishlist/wishlist.ts:426`, SPEC-005 AC 68/69). Every details view uses the one `app-card-facts` line (K2), and the details art is `state="full"` (OWN-171).
- **H-1420 sign-in on dev's password dialog:** `core/sync/sync-dialogs.ts` hides the intro once the link is sent (SHELL-C1), uses the sent-line form S7/S7b and has Send again. "Enter a valid email address." shows on the email-link form, and the password form maps `auth/invalid-email` to it. Unit test `sign-in-password.spec.ts:303` (SYNC-006 / AC 128) passes.
- **Old strings in e2e** (L-024 addendum: every old Copy Review string, against all `*.e2e.ts` and `*.emu.ts`): each positive hit is unchanged text ("Any printing", "Your wishlist is empty", "No cards yet" in the add list / scan tray); the rest are `toHaveCount(0)` or comments.
- **Depends-on parentheses** (L-019, every Depends-on paragraph the merge changed): all balanced (Accounts and Sync 49/49, Collection Import 35/35, Deck Import 17/17, Deck Legality 13/13, Friends 24/24, My Collection 16/16, Physical Copies 46/46, Trades 19/19, Wishlist 78/78).
- **Wikilinks** in the 62 changed brain notes: all resolve (the `[[Spec Name]]` hit in Validator Lessons is a literal example in backticks).
- **Board, Ledger and Lessons:** every row ID on each of the five parents exists on HEAD (H-1423 moved to `Archive/Board/Completed Items Handoff Board.md`), and none is duplicated. `next_id` was 1470.
- **Line endings** (worktree files, scripted): no changed brain note has mixed endings. 11 notes are LF-only in this worktree (Card Data Model, Keyword Explanations, 04-UI Collection and Collection Components, the seven 2026-12-13 sweep reports). The index holds LF for every brain file (`git ls-files --eol`: i/lf), and `git status` is clean, so the commits are unaffected.
- **V-010 / V-011 / V-012** on the diff: no metagame words, no Firebase/AWS imports outside the adapters, no `RGAPI-`.
- **Playwright** (L-020, the two tests the orchestrator called flaky, `--repeat-each=4`, one run at a time): `camera-scan-left.e2e.ts:92` (8 variants) and `card-sheet.e2e.ts:290`, 36/36 passed (13.9 min); not flaky on HEAD, so no base run was needed. Merge-fix file `card-details-h1471.e2e.ts`: 8/8 passed. `friends-two-user.emu.ts` (1ac89b6b) was not rerun: the change is two literal strings that match the code above, and the orchestrator's emulator run was 20/20 after `1ac89b6b`.
- Not run: full e2e and emulator suites (orchestrator: 504/507 then 3 pass, 20/20), screenshot diffs (no shared markup changed at the merge beyond the branches), `npm run build` (the orchestrator ran tsc for the app and the spec; ng test and e2e compile the app).

## Failures
1. **pins** (H-1483, spec-writer, P1): on the [[Handoff Board]], blocked row H-640's "Current pins" block still pins `[[Collection Import]] 0.31` (IMP-077). Collection Import is now 0.32 (H-1421). Expected 0.32 with a note that 0.32 changed only strings, not IMP-077. The H-1422 merge moved the same block's SPEC-005, SPEC-006 and SPEC-007 pins but not SPEC-003, and H-1421's branch missed it too. Per L-001, a blocked row's stale pin counts as a failure.

## Nits (one follow-up row, L-024: H-1484, no FAIL loop)
- [[Spec Index]] SPEC-001 status cell repeats the clause `0.6.13, H-1421, 2026-12-13, text only: the "Card data as of" line is gone and the card facts are one line, K2;` twice (a merge artifact: it appears once on the H-1421 parent `467bb39`).
- `8b733519` recommitted 16 older evidence screenshots under `brain/07-Loop/` (H-1106, H-1229, H-1250, H-1252, H-1266, H-1268 PNGs). `add-menu-h1106.e2e.ts` and `camera-scan-h1229.e2e.ts` rewrite them on every e2e run. The images now show the merged UI, not what those items validated. Restore them from `916256be`.
- [[Accounts and Sync]] Depends-on: "pinned at v0.7 above since v0.31" about SPEC-015, which is pinned at 0.8.1 above. This was stale on the base too.

## Notes
- `origin/dev` moved on to `e64c0a5b` after 8fdf190. It now uses SPEC-003 0.32, SPEC-002 0.8.11 and SPEC-020 0.2.13 (H-1481), the same numbers this branch gives to H-1421 and H-1422, and board IDs H-1480 to H-1482. The PR into dev will conflict and needs one more renumber. This validation's rows start at H-1483.
- Dead code left by the copy pass: `shared/collection/card-data-as-of.ts` (only its spec imports it) and `WISHLIST_TEXT.noNeed` (unused). There are also stale comments: `core/import/deck-import.ts:46` ("offers View deck") and `shared/collection/card-dialog.ts:58` ("Where {name}'s copies are"). None of these is shown to users.
- 8b733519 relaxed COLL-136 AC 89's count assertion from `Showing = tiles` to `1 ≤ Showing ≤ tiles`. That matches COLL-010 (distinct cards), but the check is weaker.

## Retry 2

2026-12-14 · H-1420..H-1423 merged, retry 2 · `loop/ui-sweep-fixes-2026-12-13` at `751f6ed5` (merge of `0a2c190c` with `origin/dev` `e64c0a5b`, PR #242) · **FAIL** · 2 failures (H-1485 pins, H-1486 spec-drift).

### Checks run
- **Lessons applied:** L-001 (scripted, whole live tree), L-002, L-011/L-014 (old-string sweep of dev's H-1481 text against our copy), L-019, L-024 (nits only to H-1484), L-029 (no untracked files; the one new source file `services/src/domain/legend-names.ts` is tracked), L-030. L-003/L-007 per-item traceability was done on the branches; L-020/L-023/L-027/L-028 out of scope (no Playwright or emulators: the orchestrator runs them).
- **Try-1 failure (H-1483):** fixed. H-640's "Current pins" block names Collection Import 0.33, Deck Import 0.37, My Collection 0.44 and Your Decks Ownership View 0.47, all current, with a note for each version in between. The only other "Current pins" blocks are in done rows.
- **Spec versions** (front matter, scripted, HEAD vs both parents): SPEC-001 0.7.1 (dev 0.7.0, ours 0.6.13), 002 0.8.12 (both parents 0.8.11), 003 0.33 (both 0.32), 020 0.2.14 (both 0.2.13); every other spec keeps our parent's number.
- **Pin scan** (scripted over every live note, run on HEAD and both parents: `pins:` lines, joined Depends-on paragraphs with parenthesised notes removed, `[[Spec]] vX` and `SPEC-NNN X`, Spec Index version and Depends-on cells, Current State rows, open/todo/blocked board rows): all `pins:` lines, all 20 Current State rows and every Spec Index version cell are current. Every stale hit is dated history except two (failure 1). Prose "pinned at" hits are history or H-1484 (3).
- **Spec Index history** (word diff, cell by cell, against `e64c0a5b`): every changed number is a pin or the row's own version. The SPEC-020 clause "SCAN-101 strings, SPEC-001 0.6.12" is back to the base text (dev's blanket replace had rewritten it to 0.7.0). `friendlyName: string \| null` is now escaped in its table cell.
- **Changelogs** (scripted, live `## Changelog`): top line = front matter for all four renumbered specs. Each renumbered line sits above dev's line and says "built as X, renumbered at the merge". There are no duplicate versions. The other script hits (SPEC-020 0.2/0.2.9 notes, SPEC-005 0.41.1/0.41.2, SPEC-007 0.39/0.39.1, SPEC-016 0.2.13/0.2.14, SPEC-012 0.1/0.1.3) are the same on `0a2c190c`.
- **Requirement IDs** (scripted, requirement-table IDs, AC and Open-question numbers per spec, HEAD vs `0a2c190c` and vs `e64c0a5b`): nothing is missing against either parent. The duplicates are the known by-design or base ones (Deck Legality and My Collection tables, IMP-050a history row, SPEC-005 Open questions 29/36). Dev's duplicate LOG-060 stays fixed. The literal `\n` / `\r\n` escapes in DECK-085, Deck Import AC 13 and IMP-010 match `8fdf190` and `e64c0a5b` again.
- **Merged code:** `shared/import/deck-import.ts`, `pages/trades/trade-cards.ts` and `shared/wishlist/wishlist-add-dialog.ts` keep every PR #242 `displayName` call (sort, mismatch, promo, codeUsed, token, removed lines, default Legend name, ban lines; trade `name()`; wishlist sort and tile name), plus the sweep copy (I8 "Used {card}." / "Used closest printing.", C27 promo, skipped lines, `readableKey`, WISH-C2 no count at 0 plus "No matches."). Scripted: in all 25 files both sides changed, every added line from either parent is on HEAD, except lines where one side's text replaced the other's (checked by hand). Dev-only and ours-only files are byte-equal to their side.
- **Copy Review spot-checks (8):** C25 and C27 (`fill-step.ts`, `collection-commit.ts`: "Used code {code}.", "{code} added as {card}, no printing.", names via `displayName`), I8 (deck-import.ts), I9 (`core/import/deck-import.ts`), WISH-C2, W7 (applied except the last notice, H-1464 todo), T3 (`trade-screen.ts` reviewFooter) and T13 ("{a} available"). All match the proposed text.
- **Unit** (`ng test --watch=false`): 227 files, 3682/3682 pass. No `NG0` codes, no unhandled or uncaught errors. **Lint** (`ng lint`): all files pass.
- **Line endings:** all 23 brain files changed since `0a2c190c` are CRLF-only in the worktree (no LF-only or lone CR). The index holds LF (i/lf), as for every brain file. `next_id` was 1485, and the highest row was H-1484.
- **Evidence PNGs (L-030):** `git diff origin/dev --stat -- '*.png'` and `git diff 0a2c190c --stat -- '*.png'` are both empty.
- **Depends-on parentheses (L-019):** every Depends-on line the merge changed is balanced. **Wikilinks** in the 23 changed brain notes all resolve. **V-010/011/012** on the diff: clean (`tier: 1` in `keywords.ts` is a reminder tier, not meta).

### Failures
1. **pins** (H-1485, spec-writer, P1). Input: [[Accounts and Sync]] `**Depends on:**`, wrapped line 119. Expected: `[[Your Decks Ownership View]] v0.47`, as the Spec Index SPEC-010 cell says. Actual: `v0.46.1`. This was stale at `0a2c190c` too, and try 1 missed it. Open row H-1482 (1), from dev, asks for 0.45.1, which is now the wrong target. Also: the Spec Index SPEC-007 Depends-on cell pins `SPEC-008 0.8` (current 0.9.1, superseded) without the "history" mark the SPEC-006 and SPEC-010 cells use. That is the same on both parents.
2. **spec-drift** (H-1486, spec-writer, P1). Input: [[Deck Legality]] Open question 19, live sentence (dev H-1481). Expected: it quotes AC 29's current message, "Master Yi, Wuju Bladesman is banned." (0.8.12, H-1422). Actual: it says AC 29 and AC 36 read "Master Yi, Wuju Bladesman is banned in 2v2 …". Each parent alone was consistent; the merge combined them.

### Notes
- Inline source cites "SPEC-001 0.7.0" in requirement text (Deck Legality `category`/`domains` rows, Deck Import DECK-070/085/086, Collection Import, My Collection COLL-040, Card Search) name the version that brought the rule, not a pin. Our parent left the matching 0.6.12 cites alone at 0.6.13 too. They are not filed.
- H-1482 (todo, from dev) also lists CARD-032 / Open question 20 (L-011) and the empty `brain/Build Matching.md`; not rechecked here.

## Retry 3

2026-12-14 · H-1420..H-1423 merged, retry 3 · `loop/ui-sweep-fixes-2026-12-13` at `1792829e` · **FAIL** · 3 failures (H-1487 pins, H-1488 spec-drift, H-1489 spec-drift).

### Checks run
- **Lessons applied:** L-001 (scripted, whole live tree, wrapped Depends-on lines joined), L-011/L-014 (scripted old-string sweep of live specs), L-019 (the two edited Depends-on lines: no paren change), L-024 (invisible nits to H-1484). Unit tests not rerun (code unchanged since retry 2's 3682/3682).
- **Retry-2 failures:** `git diff 751f6ed5..HEAD` is brain text only. H-1485 (1) fixed: Accounts and Sync Depends-on pins [[Your Decks Ownership View]] v0.47 with a pin-only note. H-1485 (2) fixed: Spec Index SPEC-007 cell reads "SPEC-008 0.8 (history: superseded)". H-1486 fixed: Deck Legality Open question 19 quotes "Master Yi, Wuju Bladesman is banned." since 0.8.12 and marks the long form as history. Not done: H-1485's Accept also asked that H-1482 (1) no longer name 0.45.1 as the target; it still does (failure 1 (2)).
- **Pin scan** (scripted over every live note: `pins:` lines, joined Depends-on paragraphs, `[[Spec]] vX` and `SPEC-NNN X`, every Spec Index cell, open/todo/blocked board rows, Current State): every stale hit is history or superseded-marked (Shared Cards and Lock-in is itself superseded; the "Pin check, H-812/H-844" clauses in Physical Copies and Wishlist; Spec Index "before that" and "follow SPEC-010 0.33" clauses; SPEC-008 pins marked history/superseded) except todo row H-1179 (failure 1 (1)). "pinned at" prose: Deck Import DECK-010 "pinned at 0.28 since v0.33" (nit, H-1484 (4)).
- **Old-string sweep** (scripted over every live spec, each hit read in context): "banned in 2v2" — only rule text (LEGAL-F04, YDOV AC 77 and AC 67 data setup), "was …" history and the 0.8.11 changelog line. "Where {name}'s copies are" — only the Friends merge-fix changelog line. Friend "Want {n}" — Friends FRND-071 / AC 26 read "Wants {n}" ("was" history); the other "Want n" hits are the owner's Wishlist (unchanged) or Trades data setup. "Added N cards to your wishlist" — only "was" text and the 0.47 changelog line. "Signed in as" — current in AC 119 (failure 2); Open question 4 and Decisions are history but Open question 4 has no mark (failure 2). "Showing x of y" — COLL-136 (b) calls it a count of tiles (failure 3); COLL-010, AC 6/45, SEARCH-066 and the Wishlist lines are current. Sign-in intro — only quoted as "replaces …" for the email-link dialog; SYNC-177 quotes it for the password dialog, which matches `sync-dialogs.ts:54`.
- **Line endings:** the 7 brain files changed since `751f6ed5` (plus the board and this note after this run) are CRLF only, no lone LF or CR. `next_id` was 1487 (highest row H-1486); now 1490.

### Failures
1. **pins** (H-1487, spec-writer, P1). (1) Input: todo row H-1179. Expected: `[[Accounts and Sync]] 0.38.2 SYNC-104 (e)`. Actual: `0.37 … unchanged since 0.36` (stale since dev's 0.38; retry 2 missed it). (2) Input: H-1482 (1) and its Accept. Expected (H-1485 Accept): no 0.45.1 target. Actual: still "pins Your Decks Ownership View 0.45.1".
2. **spec-drift** (H-1488, spec-writer, P1). Input: [[Accounts and Sync]] AC 119. Expected: the account menu shows "pw@example.com" alone (SYNC-003 since 0.38.1; `password-sign-in.emu.ts:192`). Actual: "Signed in as pw@example.com". Open question 4 also still calls "Signed in as `{email}`" the accepted first line, unmarked.
3. **spec-drift** (H-1489, spec-writer, P1). Input: [[My Collection]] COLL-136 (b). Expected: no claim that "Showing X of Y" counts tiles (COLL-010 counts distinct cards since 0.44). Actual: "the tiles … (the ones counted by 'Showing X of Y', COLL-010)".

### Nits (added to H-1484)
- (4) Deck Import DECK-010 "pinned at 0.28 since v0.33" while the pin is v0.33. (5) Current State "SPEC-001 0.6 `review`" bullet lists Open question 20 as waiting; SPEC-001 is 0.7.1 and RJ answered it on 2026-12-14.

## Retry 4

2026-12-14 · retry 4, narrow (`git diff 1792829e..1f57ce44`) · `loop/ui-sweep-fixes-2026-12-13` at `1f57ce44` · **PASS** · 0 failures.

### Checks run
- **H-1487 fixed:** H-1179 cites [[Accounts and Sync]] 0.38.2 SYNC-104 (e); H-1482 (1) now says the pin is 0.47 (0.45.1 only as history). Front matter: SPEC-010 0.38.2, SPEC-007 0.44.
- **H-1488 fixed:** AC 119 reads "pw@example.com" alone (SYNC-003 v0.38.1); Open question 4 has "History: since v0.38.1 (H-1420) the line is `{email}` alone". Accurate against SYNC-003 and the 0.38.1 changelog.
- **H-1489 fixed:** COLL-136 (b) says the tiles behind "Showing X of Y", which counts distinct cards since v0.44, so X can be lower than the tile count. Matches COLL-010 (v0.44, H-1421).
- **No new stale pin or old string:** the diff (6 files) adds no old pin or string; grep of live notes for "0.37 SYNC-104" and "Signed in as pw" finds only the failure rows' own quotes. L-031 is a lesson line only.
- **Line endings:** the 6 changed brain files are CRLF throughout. Rows H-1487 to H-1489 are done; `next_id` is 1490.

### Failures
None. Invisible nits stay with H-1484 (L-024).
