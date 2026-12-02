---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-11-25]], [[Session Log 2026-11-24 (late)]], [[Session Log 2026-11-24]], [[Session Log 2026-11-24 (day)]] and [[Session Log 2026-11-23 (early)]] (archived).

## 2026-11-27: researcher, real Riot API responses and note tidy (RJ's request)
- No recorded successful `riftbound-content-v1` response found, and no source saying the API is incomplete. Reports: `media[]` instead of `art`; 403 without Riftbound access, dev keys included (affects H-020 / SPEC-001 CARD-067); approval waits of months. [[Card Data & Images]] #17-#22 and Impacts.
- Tidied [[Card Data & Images]] (now `conflict`), [[RiftHunt API]] (side-by-side field table), ADR-0009 links and the Research Index. ADR-0009 stays deferred. No new board rows, specs, code or git.

## 2026-11-27: RiftHunt coverage and ADR draft (RJ's request)
- RJ: not yet. [[ADR-0009 RiftHunt Card Data]] is deferred; compare the two when Riot API access is approved (checklist in the ADR, pointer on H-021). The RiftHunt board row (H-686) is closed as deferred.
- Measured all 1,732 printings (counts only, in [[RiftHunt API]]) and drafted [[ADR-0009 RiftHunt Card Data]] (proposed: preview only, temporary). Preview shares the production Firebase project. No git. The RiftHunt board row (H-686) went into the H-093 commit (`0f12115`); `loop/H-682-email-notice` uses H-686 for another item, so one needs renumbering at merge.

## 2026-11-27: researcher, RiftHunt API evaluation (RJ's request)
- Added [[RiftHunt API]]: use with conditions; Riot's "assets only from the Riot API" policy still applies; 2v2 Fight or Flight flag conflicts with the Rules Hub. [[Card Data & Images]] unchanged. RJ decides in H-686 before any change. No git.

## 2026-11-26 (all day): Decks finished and released (orchestrator, one session; RJ on the phone)
- Usage rules adopted (memory): trim the board into [[Completed Items Handoff Board]], validate in bulk, ui-engineer only when needed, pick each agent's model by task size.
- Merged: #112 (H-197), #113 (board trim 263 KB to about 60 KB), #114 (H-194 + H-344 legality), #115 (H-662/663, H-148/233/486), #116 and #117 (specs), #118 (H-665 card-name locks, H-667 instant sync, H-668 to H-671), #119 (H-672/673), #120 (H-674 to H-676), #121 (H-084, H-345; gates H-340 and H-382 closed), #123 (H-679 guest test data and the "Card data not loaded" fix, H-680 notice OK / swipe, H-681).
- Firestore rules (locks cap 400 to 6000) deployed to production with RJ's OK. **Released** to production: #122 (Collection + Decks, What's new 0.0.2) and #124 (guest test data, card-data fix); both GitHub Actions deploys succeeded.
- origin/dev was deleted by the release merge; restored at 2da96dd with RJ's OK. Tournaments left as is.
- Open: H-677, H-678 (P3), H-186, H-653 items 3 and 4, the rest of H-484; real card data waits on the Riot key (H-020; the live demo can back the H-011 application).

## 2026-11-26 (night): builder H-679 + H-680 (branch `loop/H-679-guest-test-data`, not pushed)
- H-679 (SPEC-013 0.2): signed-out **Load test data** on the sign-in panel (Collection, Decks, deck URL) fills fresh memory-only stores; `AppStores.stores` became a facade over the account cache or the guest stores, the sync engine keeps `AppStores.account`. Guest banner with Change set / Remove; imports stay sign-in only; sign-in discards guest data first. TEST-070 bug fix: `CardData.sourceChanged` re-resolves the catalog when the test marker changes (first sync, pull, load, remove, guest on/off) and forgets a failed `/api` result. [[Build H-679]].
- H-680 (SPEC-010 0.20.1 SYNC-162): one notice component for every snack bar: OK on plain notices, only the action on action notices, 44 px, swipe left / right to dismiss on touch (never runs the action). [[Build H-680]].
- Checks: lint, build (initial 461.58 kB), `ng test`, `npm run e2e` (Playwright from another worktree's `node_modules`: the junctioned one has no `@playwright/test`).

## 2026-11-26 (late): builder H-665 + H-667, then H-668 to H-671 (one branch `loop/H-665-H-667-name-locks-sync`)
- H-665: SPEC-008 0.6.1 card-name locks (engine, StoredDeckLocks v2 with the local and cloud v1 migration, per-name Lock / Unlock in the card dialog, lock icon on tiles and rows, removal confirmation in Replace and Undo, sync drop with one notice replacing H-148's text, rules cap 6000, Test Data name locks). state/locks measured: 4,000 entries 475,790 B; 6,000 entries 715,290 B.
- H-667: SYNC-126 immediate pull-then-push on six major actions, one queued follow-up, deletions after their Undo window. Then RJ's chat items H-668 (⋮ on the title row, two-line expandable name), H-669 (Copy missing list in the Missing panel), H-670 ("Can't lock. Missing n cards / copies.", reason line removed), H-671 (all notices at the top).
- Web: lint clean, build OK (461.6 kB initial), 1527 unit tests, 90 rules tests, e2e 5 / 5; not pushed. Notes, proposal wording and gaps: [[Build H-665 H-667]].

## 2026-11-26: builder H-148, H-233, H-486 (one branch `loop/H-148-H-233-H-486`)
- H-148 (SYNC-074): `SyncEngine.afterMerge` sends one `info` notice for all short locked decks (`lockedShortfallNotice`); combined wording = spec sentence per deck joined by a space (RJ to confirm). Takes effect once H-075 wires the hook.
- H-233 (TEST-033 / AC 12): a Replace import calls `removeTestDecks` in the same commit; imports now resolve against `CardData.loadApiCatalog()` so a Replace over test data writes the real `catalogVersion` (gap found: it would have written `'generated'`).
- H-486: flaky `app.spec.ts` cause = non-isolated Vitest + a leaked `sessionExpected` sync log made the real Firebase adapter load; stubbed `SYNC_ADAPTERS` and cleared storage in `app.spec.ts`. Notes: [[Build H-148 H-233 H-486]].


## 2026-11-26 (night): H-662 + H-663, Deck detail lock icon and no other-deck info on tiles (builder)
- Branch `loop/H-662-deck-lock-icon` from `origin/dev` @ `33a1411`, not pushed, one commit per item. H-662: the lock is an icon-only toggle after the deck name (same lock logic), no badge or lock date, no Lock in / Unlock button. H-663: card tiles and rows (Card and List view) show no "Also in N other decks"; the card dialog keeps it.
- Web: lint clean, build OK, 1472 unit tests pass (93 files), e2e 5 / 5. Choices and questions for RJ: [[Build H-662 H-663 Deck Detail]].

## 2026-11-26 (evening): H-194 + H-344, SPEC-002 engine and legality in the Deck Import review (builder)
- One branch `loop/H-194-H-344-legality` from `origin/dev` @ `cb1235b`, not pushed. Built `data/banlist.json` (Standard + 2v2 `unverified` snapshot), `data/formats.json`, the pure engine in `web/src/app/core/legality/` (LEGAL-001…019, set legality, SAMPLE stub, data check) and the review's "Rule check" block (DECK-050…056); `loadBans()` now returns real data.
- Web: lint clean, build OK, 1470 unit tests pass (93 files). Notes, choices and chosen wording: [[Legality Build H-194 H-344]]; contracts v1.35.

## 2026-11-26 (afternoon): `/board` remaining Decks follow-ups (orchestrator; RJ on the phone)
- RJ said "run everything", so four area sessions started (Import & Collection, Accounts & Sync, Legality & research, UI & Tournaments); RJ then corrected it to **Decks items only**. Two sessions were cut to their Decks items and two were stopped. A stopped session's background agents kept running and merged brain-only PRs before an explicit stop message reached them: lesson, a stop must also tell the session to stop its subagents and merge nothing.
- **Decks items:** H-501 (spec-writer, SPEC-006 / SPEC-003 text catch-up) PASS, [#108](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/108) merged by the loop; H-321 (ui-engineer, stale % text in [[Decks]]) PASS, [#101](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/101) merged; **H-560** (flaky styleguide spec) and **H-521** (singular "1 of 1 copy", RJ's call still open) PASS, code in [PR #109](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/109) for RJ. H-344 not run (needs the legality engine, H-197 → H-194).
- **Out-of-scope work merged before the stop (brain only, all validator PASS, kept):** H-291 [#100](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/100), H-300 [#99](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/99), H-196 [#102](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/102), H-072 [#103](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/103), H-195 [#104](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/104), H-169 + H-192 [#105](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/105), H-210 [#106](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/106), H-070 [#107](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/107). New rows from them: H-620 (needs-RJ), H-621, H-645, H-648, H-652.
- **Left local, unpushed (pick up in a later run):** H-197 validated PASS on `loop/H-197-sample-exclusion` (SPEC-002 0.5, rows H-640/641/653), H-093 WIP on `loop/legality-2026-11-26`, Accounts code WIP (H-075/H-148/H-084) on `loop/accounts-sync-work`, SPEC-010 0.18.0 draft on `loop/H-128-H-136-spec010-catchup`, uncommitted H-173 / H-675 drafts in the UI worktree. Their board rows are unchanged on `dev`.

## 2026-11-26: `/board` all remaining Decks items (orchestrator; RJ on the phone, one session per area, all in parallel)
- RJ answered last night's questions first, in chat, recorded in [PR #86](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/86): SPEC-006 0.12 approved, H-392's six answers (spec H-481, build H-482), H-452 strings, H-453 phone full screen, H-454 S3 = hold, Back keeps answers (H-479 → H-480), `@playwright/test` allowed (H-440 / H-431). `brain/Build Matching.md` and `riot.txt` stay local (RJ).
- Four worktree sessions: **Deck Import review** (H-410, H-451, H-452, H-453, H-469, H-480, H-500; specs H-479 → SPEC-006 0.13 [#94](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/94), H-454 → 0.14 `review` [#95](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/95)); **Deck detail** (H-462, H-464, H-466, H-467, H-468 (1)(4)(5)(10), H-482, H-520; specs H-481 [#87](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/87), H-477 [#88](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/88), H-476 [#89](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/89)); **Decks list** (H-463, H-465, H-478, H-400, H-468 (7)(8)(9), tile % 16px / 600); **tests** (H-420, H-430, H-431, H-440 with Playwright, `npm run e2e`). Every item passed the validator on attempt 1. Brain PRs #87, #88, #89, #94, #95 merged by the loop.
- RJ asked to put all code PRs into one: #90, #91, #92, #93, #96 combined into [PR #97](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/97) (`loop/decks-batch-2026-11-26`; only board-row conflicts, each row kept at its furthest status; H-468 and H-482 done once both halves were in) and closed. On the combined branch: lint, build, 1421 unit tests and 5 / 5 Playwright tests pass.
- Gate parked: **H-483** SPEC-006 0.14 `review` (S4 proposal DECK-105, S5–S7 open questions). Follow-ups: H-501 (spec text catch-up), H-521 (singular "copy"), H-560 (flaky styleguide spec). `next_id` 484.

## 2026-11-27: `/board 5`, first run in usage-saving mode (one session, grouped items, right-sized models)
- `/board` now has an always-on usage-saving section (`.claude/commands/board.md`): trim first, read light, group items, one session, ui-engineer only when needed, models by task size, short briefs and reports. The board had no `done` rows to trim.
- Round 1, SPEC-010 text (spec-writer + validator on Sonnet): H-214, H-211, H-136, H-137, H-130, H-131, H-128, H-129, H-190, H-678 → [[Accounts and Sync]] 0.21.0, [PR #126](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/126) merged by the loop. Follow-ups H-682 (builder), H-683 (blocked on deploy), gate **H-684**.
- Round 2, Collection / import text (Sonnet): H-186, H-271, H-257, H-096, H-161, H-184, H-199, H-241 → SPEC-003 0.18, SPEC-007 0.18.1 and patch bumps, [PR #127](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/127) merged by the loop.
- Round 3, UI polish (builder + validator on Sonnet): H-677, H-258, H-088, H-290, H-198 → [PR #128](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/128) for RJ.
- Round 4, Collection page (Sonnet): H-188 → [PR #129](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/129) for RJ; the ui-engineer look was skipped (rule 3), optional H-685.
- Round 5, sync (builder on Opus, validator on Sonnet): H-682 part 1 + H-133 → [PR #130](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/130) for RJ; full web suite 1598 pass. H-682 part 2 waits on H-684.
- All passed on attempt 1. `next_id` 686.

## 2026-11-27 evening: `/board` (usage-saving mode, one session)
- Trim: 26 done rows to the archive ([#134](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/134), merged by the loop). RJ answered H-684 before the run (email-link deletion notice approved, Google notice shelved; [#132](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/132)).
- Round 1 (builder Opus, validator Sonnet): H-682 part 2 + H-075 → [PR #135](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/135) for RJ. Follow-up H-686 (spec-writer).
- Round 2 (Sonnet): H-648 services lookup + H-064 hosting `/api` regex → [PR #136](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/136) for RJ. Gate **H-687**: RJ checks the regex on a preview channel; H-064 stays open until then.
- Round 3 (builder Opus, validator Sonnet): H-093 keyword engine → [PR #137](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/137) for RJ (no visible change until a glossary ships). Follow-up H-690.
- Round 4 (ui-engineer + validator Sonnet): H-270 import review audit (code read; visual pass H-697) + H-173 scrolling guidance (measurement H-696) → [#138](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/138) merged by the loop.
- Round 5 (researcher + validator Sonnet): H-621 Firestore Data Shape → [#139](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/139) merged by the loop.
- All attempt 1. Code PRs #135–#137 each bump the board's `next_id` and #135/#137 both touch [[API Contracts]]: expect small merge conflicts; keep the highest `next_id` (698). Another session's uncommitted brain work (ADR-0009 RiftHunt, H-021 row) was left unstaged.

## 2026-11-28: Claude (discussion session): deck building idea
- Did: talked through deck building with RJ in chat; recorded his decisions as [[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]] and filed H-700…H-708 (researcher: formats; spec-writer: search, editor, physical copies + folders, legality formats, wishlist; ui-engineer: three briefs). No code.
- Changed notes: [[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]], [[Handoff Board]], [[Decision Log]], [[Current State]], [[Inbox]]
- Open questions: none for RJ now; the spec-writer asks what the ADR leaves open (H-703 migration details, H-704 format picker).
- Next: H-701, then H-702, H-703, H-705; H-700 in parallel. H-698 (card dialog cleanup, another session) keeps its ID; `next_id` is 709.

## 2026-11-28: Claude (discussion session): formats research + UI directions
- Did: researcher H-700 (Sonnet) → [[Format Catalog]]; ui-engineer (Opus) → [[Direction H-706 Search and Deck Editor]], [[Direction H-707 Collection Folders]], [[Direction H-708 Wishlist]]; one validator pass (Sonnet), both PASS attempt 1 ([[Validation H-700 H-706]]). Filed RJ gate H-709 for the drafts' open questions.
- Changed notes: [[Format Catalog]], [[Formats]], [[Ban List]], [[Research Index]], [[UI Index]], the three directions, [[Handoff Board]], [[Current State]]
- Open questions: H-709 (RJ). The H-698 brief link in the H-708 draft resolves once that session commits its brief.
- Next: RJ answers H-709, then spec-writer H-701 → H-702 → H-703 → H-705, H-704 after H-702.

## 2026-11-28: Claude (discussion session): search and deck editor specs
- Did: recorded RJ's H-709 answers in ADR-0010 (parts 1–3, incl. deck version history); spec-writer (Opus) wrote SPEC-014 [[Card Search and Filters]] and updated SPEC-005/006/007; validator (Sonnet) PASS attempt 1 ([[Validation H-701 H-702]]). Filed builder H-710…H-713, spec-writer H-714 (SPEC-010 impacts), RJ H-715.
- Changed notes: [[Card Search and Filters]], [[Deck Import]], [[Your Decks Ownership View]], [[My Collection]], [[Spec Index]], [[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]], [[Handoff Board]], [[Current State]], [[Decision Log]]
- Open questions: H-715 (RJ); `cost` field waits on H-020 (SEARCH-026).
- Next: H-710 → H-711 → H-712 (with H-714); H-713; spec-writer H-703 → H-705, H-704.

## 2026-11-28: Claude (discussion session): deck fork + cost filter
- Did: RJ "Yes to all" on H-715; new fork from any version (H-716, spec-writer Sonnet) and Cost = energy + power (SEARCH-026); validator PASS ([[Validation H-716]]); read-only/locked fork labelled default, proposed. Filed RJ H-717, spec-writer H-718; H-712 and H-710 pins updated.
- Changed notes: [[Deck Import]], [[Your Decks Ownership View]], [[Card Search and Filters]], [[Spec Index]], [[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]], [[Handoff Board]], [[Current State]]
- Open questions: H-717 (RJ).
- Next: builder H-710 → H-711 → H-712 (with H-714); H-713; spec-writer H-703 → H-705, H-704.

## 2026-11-28: Claude (discussion session): all deck-building specs
- Did: RJ asked to finish every spec from the deck-building discussion, build nothing, and keep the build next on deck. Specs: deck stats (H-719, SPEC-005 section O), physical copies + folders (H-703, new SPEC-015, SPEC-008 superseded), 2v2 (H-704, SPEC-002 0.8.1; RJ shelved the teammate check, 2v2 sideboard warning, single-deck notice), Wishlist (H-705, new SPEC-016), sync impacts (H-714, SPEC-010 0.23), H-718, SPEC-013/014 follow-ups. One bulk validation: H-703 failed on labels (Restore/Fork auto-fill and editor live stats had been cited as RJ's; fixed as default, proposed) and stale pins; re-check PASS ([[Validation H-719 H-703 H-704 H-705 H-714]]).
- Changed notes: [[ADR-0010 Deck Building, Physical Copies, Folders and Wishlist]], the specs above, [[Spec Index]], [[Handoff Board]], [[Current State]]
- Open questions: H-725 (RJ, default, proposed items).
- Next: builder chain H-710…H-730 (P1, next on deck); ui-engineer H-706, H-707, H-708, H-731; researcher H-732.

## 2026-11-28: H-699 card dialogs on phones + Back closes them + list scroll on Back (builder, worktree `loop/H-699`)
- Built [[Brief H-698 Card Dialog Mobile]] (RJ request): both card dialogs are a bottom sheet at 40rem and below (handle, fixed head, scrolling body, deck step bar, swipe down to close, slide motion, reduced motion instant). Shared code: `web/src/app/shared/card-sheet/` (config, sheet behaviour, SCSS mixin). 768 and 1440 are pixel-identical to before.
- Back closes any card dialog at every width (RJ 2026-11-28): `shared/dialog-history.ts` `closeOnBack` (one same-URL pushState entry; other closes remove it with a swallowed `history.back()`; links in the dialog use `replaceUrl`). Reusable for other MatDialogs (open them with `closeOnNavigation: false`).
- Scroll on Back (COLL-093 (e), OWN-084): root cause was `/decks` reading `scrollY` in `onDestroy`, after Angular had already removed the list (clamped to 0). Now saved on `NavigationStart` with a top-tile anchor (`shared/list-scroll.ts`), restored over a few frames; Collection gets the same (it had none).
- Checks: lint clean; web unit tests 1660 pass, 1 fail that was already on `dev` (`preview-deploy.spec`: `firebase.preview.json` not mirrored after the H-064 regex); build OK; Playwright 23 / 23 (new: `card-sheet.e2e.ts`, `list-scroll-back.e2e.ts`). Not pushed.
- RJ tried the preview (2026-11-28): swipe down now also works from the **body** once it is at its top, including a drag that starts mid-scroll (the sheet moves from where the top was reached). Touch events, non-passive `touchmove` cancelled only while the sheet moves, `overscroll-behavior-y: none` meanwhile. Brief S6 updated. Tests: `bodyDragMove` unit tests and real-touch (CDP) e2e for (a), (b), a mid-scroll drag that does not close, sideways/upward drags and row taps.
- RJ 2026-11-28: a card dialog is now part of the history stack. A link in it keeps the dialog's entry (no more `replaceUrl`) and records kind + card id in that entry's `history.state`; Back from the linked page rebuilds the page, restores its scroll, then reopens the dialog on the same card (deck dialog: current step) on that entry (`takeDialogReopen` + `adopt`); next Back closes it; Forward returns to the linked page. Only on Back/Forward, never after a reload; a stale card opens nothing. Deck detail got a Back scroll restore of its own. The reopen waits for the route's view transition, and a history move to another page closes the sheet without its animation: an overlay opening or animating during the transition crashed Chromium's renderer in the e2e. Brief S7 and check 14 updated. New `e2e/dialog-reopen.e2e.ts`.
- Spec follow-ups to file: SPEC-005 OWN-113 (phone step bar, Back), OWN-084 / SPEC-007 COLL-093 (e) (now built for both lists), Collection Components §6 / Decks Components §12 (sheet on phones).

## 2026-11-28: H-734 motion fluidity pass (builder, worktree `loop/H-698-card-dialog-mobile`)
- Built [[Brief H-733 Motion Fluidity]] P1 and most of P2 (RJ: "not too much motion, but not too blocky"). RJ decisions recorded in the brief: no deck-title morph; no minimum skeleton time, nothing may delay content.
- New shared code: `shared/scoped-transition.ts` (`startScopedTransition`: in-page view transitions styled by a class on `<html>`; skipped under reduced motion, during a route or another scoped transition, or while a dialog / menu / select overlay is open), `shared/motion.ts` (`DIALOG_MOTION`, `playEnter`, token readers), `shared/deck-detail/view-anchor.ts` (S1 anchor). Tokens `--move-rise` 6px, `--move-shift` 12px, `--move-enter` 8px ([[Design Direction]]).
- P1: S1 Card / List keeps the section at the reading line (±4 px) and cross-fades in place; S2 a link in a card dialog closes it with the page swap so the route transition fades it out, Back to a reopened dialog is instant behind it and the dialog fades in place; S4 footer fades; S5 (1-2) chips keep their width, the active-filter row grows and shrinks; S7 dialogs rise 8 px from 98 % (no 80 % zoom), exit 120 ms, notices come down from the header, swipe timings from tokens. `MAT_DIALOG_DEFAULT_OPTIONS` would add 29 kB to the initial bundle, so every `dialog.open` spreads `DIALOG_MOTION` instead.
- P2: S3 theme cross-fade; S5 (3) tile moves on chip / filter-chip / Clear filters (tiles named only near the viewport, max 24; Filters "Show" and list-jumps cross-fade); S6 Previous / Next enter from the side, panel pick and Card / Missing fade; S8 art fade on load; S10 tab indicators slide; S11 FAB label eases, the FAB fades in with each page. Skipped: S9 skeleton fade (see report), P3 (S12–S15).
- Checks: lint clean; build OK (initial 471.06 kB, was 464.27); web unit tests 1677 pass, 1 known fail (preview-deploy.spec); dialog-history.spec AC 12 failed once in 4 full runs (jsdom history timing, logic untouched, passes alone); Playwright 49 / 49 (new e2e/motion.e2e.ts, 17 tests by check number). S2 link-out fade reverted: the captured dialog crashed Chromium's renderer on a deck-to-deck link. Not pushed.

## 2026-11-28: card sheet + motion session (orchestrator)
- RJ asked for a cleaner phone card dialog, Back/swipe to close, list scroll kept on Back, then a motion pass. ui-engineer briefs H-698, H-733 → builder H-699, H-734 → validator (bulk) → [PR #147](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/147), merged by RJ. RJ tested each step on the `card-sheet` preview channel (expires 2026-12-05).
- ID clash: the motion items were H-716/H-717 on the branch while dev used those IDs; renumbered to H-733/H-734.
- Follow-ups H-735 (spec catch-up), H-736 (`firebase.preview.json` `/api` regex), H-737 (missing tests), H-738 (motion P3). Board trimmed: 23 done rows to the archive.

## 2026-11-28 ui-engineer: H-698 card dialog mobile brief
- RJ asked to clean up the card dialog on phones. Looked at both card dialogs via `/styleguide` (pane forced to the phone config) at 375 x 812 and 360 x 780, light and dark; no console errors. Found: no sheet affordance, sticky header slides 16 px off the top (bug), no top safe-area inset, crowded header, focus ring on open, the two dialogs use different type sizes, gaps and list styles.
- Wrote [[Brief H-698 Card Dialog Mobile]] (bottom sheet with grab handle, swipe-down from the head and system Back close it per RJ, deck Previous / Next in a bottom step bar, shared rhythm, motion on tokens, 21 acceptance checks). Desktop unchanged. Board row left to the orchestrator.

## 2026-11-29/30: /board 10 (one branch, usage-saving mode)
- Branch `loop/board-2026-11-29-2159`, one PR into `dev` (RJ asked mid-run: everything on one branch; usage-saving mode is now the default for all work and the nightly run, board.md and the nightly prompt updated). Rounds 1–3 ran in parallel worktrees before RJ's correction; rounds 4–10 one at a time.
- Round 1: final briefs H-706 (search + deck editor), H-707 (Collection folders), H-708 (Wishlist), H-731 (deck stats chart); [[Validation H-706 H-707 H-708 H-731]] (H-706, H-708 PASS on attempt 2).
- Round 2: H-736 (already fixed on dev), H-737 brief check tests, H-738 motion P3 S12–S15 + cold-load e2e; [[Validation H-736 H-737 H-738]] (H-738 attempt 2).
- Round 3: spec text H-735 (phone sheet / Back), H-690 (keyword behaviours); [[Validation H-735 H-690]].
- Round 4: H-710 shared card search on Collection; [[Validation H-710]].
- Round 5: H-713 owned but not available; [[Validation H-713]].
- Round 6: H-711 deck editor + New deck (rules: `cardsEditedAt`, `format` 2v2); [[Validation H-711]] (attempt 2: DECK-126…128 tests).
- Round 7: H-712 version history + fork (rules: `history`, `forkedFrom`); [[Validation H-712]] (attempt 2: e2e flake from an incomplete `web/node_modules`, repaired).
- Round 8: H-720 formats + 2v2; [[Validation H-720]].
- Round 9: spec text H-740, H-741, H-742, H-746, H-747; [[Validation H-740 H-741 H-742 H-746 H-747]] (H-740 attempt 2, pins).
- Round 10: H-748 Decks list legality, H-739 tests (found and fixed: pre-v0.22 local decks read as Not fully checked), H-743 motion e2e + flake; [[Validation H-748 H-739 H-743]] (cloud-path concern ruled out: rules always required `format`).
- Filed: H-739…H-748 (H-745 gate for RJ). Trimmed done rows to the archive at start (1) and end (22). `next_id` 749.
- 2026-11-30 after the run: RJ merged PR #151. Deployed preview channel `deck-building` (`web-preview-f9ea1bd`, expires 2026-12-07) and, at RJ's request, the Firestore rules and indexes from `f9ea1bd` (adds `cardsEditedAt`, `history`, `forkedFrom`, format `2v2`). Smoke check with guest test data passed; signed-in save left for RJ (H-745).

## 2026-11-30: H-725 recorded (spec-writer, run `loop/board-2026-11-30-1930`)
- RJ answered H-725 in chat: system folder **Card Inbox**; **Undo** on the auto-fill notice; deck stats **always open** on Deck detail; the Delete account dialog names folders and the wishlist; every other asked default approved.
- SPEC-015 0.2, 005 0.26, 006 0.25, 010 0.24, 016 0.1.3, 003 0.19.3, 007 0.21.1, 013 0.3.3, 014 0.4.3; Privacy Notice Draft 0.5. Filed H-749 (dialog + notice text). H-721…H-730 no longer depend on H-725.

## 2026-11-30: H-721 physical copies core (builder, run `loop/board-2026-11-30-1930`)
- Built `core/copies/` (places, auto-fill and Undo, removal plan, COPY-065 repair, v2 → copies migration, `Copies` service loaded after the first frame), `computeDeckPool` bridge, locks v3 `d|<deckId>`, `state/folders` sync, rules and indexes, `repairAfterPull` hook; per-name lock control withdrawn (COPY-050).
- Lint, build (initial 474 kB), 1888 unit tests, 104 rules tests green; validator PASS on retry 1 ([[Validation H-721]]).
- *Default, proposed:* legacy pool before the migration; COPY-063 re-key before the removal step; read-only decks skipped by repair and migration; signed-in migration waits for the first pull.
- 2026-11-30 builder H-722 (physical copies, deck side): auto-fill with COPY-035 notice and Undo on editor Save, Restore, Fork, Duplicate and Import deck (`FillNotices`, two-action notice); Deck detail "In this deck", shortfall lines with Fill with free copies and Move here, OWN-126 rows for every deck and not-for-decks folder; Missing-area Fill; Decks tile hint (OWN-145); delete line and COPY-055 hold; COPY-053 lock texts; editor F = held + free. Lint, build, 1912 unit tests, 9 e2e green; validator PASS ([[Validation H-722]]). Defaults, proposed: Move here moves at once; the Decks list hint may count a deleted deck's copies as free during its Undo window.
- 2026-11-30 builder H-723 (Collection places UI): location rail and phone "Show" sheet (Master, Card Inbox, In decks, folders), New / Edit folder, folder ⋮ menu, Move dialog (single and Select), Remove from folder, Delete from collection with Undo, deck band on tiles, card dialog "Where your copies are" and "Decks that need this card"; `Copies` gains move / folder / delete actions. Lint, build, 1937 unit tests, 2 e2e green; ui-engineer critique ([[Critique H-723 Collection Places]], no must-fix; 2 fixed), validator PASS ([[Validation H-723]]). Filed H-751 (spec AC 4), H-752, H-753; screen added to H-745. Defaults, proposed: [[Collection Components]] §11.

## 2026-11-30: /board operator run closed (`loop/board-2026-11-30-1930`)
- Operator mode (RJ 2026-11-30): one sub-session per item, sequential, operator picks the model (Sonnet for spec text and validators, Opus for builds). Done: H-725, H-721, H-722, H-723; all validator PASS.
- RJ stopped the run for the day. Not started: H-724, H-726, H-727, H-749, H-728, H-729, H-730. Filed this run: H-749, H-751, H-752, H-753.

## 2026-12-01 operator run (`loop/board-2026-12-01-0906`)
- 2026-12-01 builder H-724 (import removal step): Replace and Undo take Card Inbox first, then "Where should the rest come from?" (IMP-050a, IMP-050b; COPY-061…064) as a second step of the confirmation dialog; collection, placements and unlocks written as one held change; Undo restores places when unchanged since the commit; old name-lock lines removed. Lint, build, 1941 unit tests green; validator PASS ([[Validation H-724]]). Defaults, proposed: step lives in the confirmation dialog (Undo: own dialog, no Back); Undo puts back locks the commit dropped.
- 2026-12-01 builder H-726 (test data in the SPEC-015 shape, TEST-020…027): test decks hold `copies` (filled by `autoFill`), two locked by one `DeckLock` each, folders "Generated Binder" / "Generated Box", Remove and Replace take them out, Load / Remove = 6 writes (Remove reads measured 8). Fixed the `decks-scroll-kept` e2e (it also failed with the old seed shape). Lint, build, 1958 unit and 104 rules tests green; e2e 73/73 for the builder (72 in the full run, the fixed one re-run alone); the validator saw two `card-sheet` e2e fail, on HEAD too (H-755); validator PASS ([[Validation H-726]]). Filed H-754, H-755. Defaults, proposed: the user’s own folders and decks are never changed; a test deck that can’t get all its copies is not locked; test folders only within the 100-folder limit; an existing `copiesMigratedAt` is kept.
- 2026-12-01 builder H-755 (`card-sheet.e2e.ts` red): test timing, no app change. AC 20 read the head buttons before the dialog content rendered (now polled); the tap test left a fling running that could use up the tap (setup drags now hold before lifting). Full e2e 73/73 on the second run; `motion.e2e.ts` check 7 (sheet 375) failed once in the first (20/20 alone). [[Validation H-755]] PASS.
- 2026-12-01 builder H-727 (Wishlist core): `StoredWishlist` / `WishlistStore` (`rift.wishlist`), pure engine (`computeWishlistView`, `addCard`, `setWant`, `setPrinting`, `removeEntry` + Undo, `addMissing`, `applyArrivals`, `mergeWishlist`) and the `Wishlist` service; import commit counts the wishlist down with its notice sentence and Undo; `state/wishlist` sync (per-entry merge, WISH-091 duplicate rule, map cap 2000) and rules. Lint, build, 1990 unit and 110 rules tests green; validator PASS ([[Validation H-727]]); its pin note H-756 fixed in the same commit. Defaults, proposed: when the 99 cap limits Want, `fromDecks` grows only by the copies actually added; Undo restores an entry with a fresh `updatedAt`.
- 2026-12-01 builder H-749 (Delete account wording): the dialog (both states) and `/privacy` name folders and the wishlist (SYNC-095, SYNC-103 item 15); notice last updated 2026-12-01 (effective stays 2026-11-25); new undated changelog 0.0.3, so the release step must date it (LOG-052). Lint, build, unit 1991/1991; validator PASS ([[Validation H-749]]).
- 2026-12-01 builder H-728 (Wishlist page): `/wishlist` behind the sign-in gate (guest test data shows the panel), five phone tabs (Wishlist `bookmark` filled when active, "Events" label), desktop tab Wishlist; page with Add cards, count line as the polite live region, Wishlist-host search and Sort in the URL, full-colour tiles with the "Needed for" chip, shared `app-wishlist-details` in the 64rem sidebar / tablet dialog / H-698 phone sheet, Remove with Undo, Add cards over the whole catalog. ui-engineer review: no must-fix, F1/F2 fixed, rest H-757 and RJ's H-745. Lint, build, 2014 unit tests, e2e wishlist 5 + motion 17 green; validator PASS ([[Validation H-728]]). Defaults, proposed: native Printing select everywhere; an empty wishlist shows its empty state even without card data.
- 2026-12-01 builder H-729 (Deck detail "Add to wishlist", OWN-152, WISH-050…056): button after Copy missing list (both now 44px), one click, notice with 10 s Undo, read-only decks included, `aria-disabled` with the WISH-055 reason, hidden in guest mode. First validation FAIL found H-758 (an unreadable, read-only deck's `fromDecks` key was dropped, so it was added twice), fixed with `decks.unreadableIds()`. Lint, build, 2022 unit tests, e2e wishlist + section bar 10/10 green; validator PASS on retry 1 ([[Validation H-729]]). Defaults, proposed: no button in guest mode.
- 2026-12-01 builder H-730 (Deck stats, OWN-129…139, DECK-145): pure `computeDeckStats` + one `app-deck-stats` component; always open on Deck detail between the section bar and the Legend (RJ H-725), closed disclosure in the editor fed by the 150 ms draft; energy bars with domain segments and a hover / tap / keyboard tooltip, average might, stacked domain bar + list, patterns, Show as table; `--chart-*` tokens measured in [[Design Direction]]; fixture values until H-020. ui-engineer critique: phone tab order fixed, double ring and close-on-resize fixed, rest filed as H-759. Validator PASS ([[Validation H-730]]); unit 2073, e2e `deck-stats` 8/8.

## 2026-12-01: /board operator run closed (`loop/board-2026-12-01-0906`)
- Operator mode: one sub-session per item, sequential; Opus for H-724, H-727, H-728, H-730; Sonnet for H-726, H-755, H-749, H-729 and every validator; ui-engineer critiques on H-728 and H-730.
- Done (all validator PASS): H-724, H-726, H-755, H-727 (+H-756), H-749, H-728, H-729 (+H-758), H-730. Filed and open: H-754, H-757, H-759.
- The app refused one automatic sub-session start from an event turn (H-755); RJ started it from the card.
- 2026-12-01 after the run: RJ merged PR #153 (`dev` @ `4b99982`). Redeployed preview channel `deck-building` from `4b99982` (https://riftbound-deckbuilder--deck-building-b72ij1a4.web.app, expires 2026-12-08). Guest smoke check passed: five tabs with Wishlist, Small test data with per-deck locks, Deck detail stats always open, Collection rail (Master, Card Inbox, In decks, test folders); no console errors. Firestore rules and indexes deployed afterwards at RJ's request ("Deploy the rules") from `4b99982` (`state/folders`, `state/wishlist`, deck `copies`, locks v3); compiled and released cleanly. Signed-in check of copies, folders and wishlist left for RJ (H-745).

## 2026-12-01: Deck stats moved into the Deck detail header (RJ, chat)
- RJ asked to move the Deck stats into the header space right of the status lines, small and concise, with an "Expand" button that shows the detail in a dialog.
- Built on `claude/deck-stats-header`: new `DeckStatsCompact` card (count + average might, mini energy bars, domain bar; screen-reader sentences for both charts) and `DeckStatsDialog` (the full `DeckStatsSection` with a new `embedded` input: no second heading or frame). The fill patterns moved to `shared/deck-stats/_fills.scss`. Header gets `.header-body` (info left, card right from 40rem, under it on phones). Styleguide shows the card in four states.
- Checked in the browser (guest test data at 1280 and 375, fixture values on `/styleguide`, tooltip inside the dialog). Unit 2077 green, lint clean, e2e `deck-stats`, `deck-detail-section-bar`, `guest-test-data` 13/13.
- Spec catch-up filed as H-760 (OWN-129, AC 54). Not committed yet: waiting on RJ.
- RJ merged PR #154 (`dev` @ `a8a4db1`) and asked to push `dev` to preview: redeployed preview channel `deck-building` from `a8a4db1` (https://riftbound-deckbuilder--deck-building-b72ij1a4.web.app, `web-preview-a8a4db1`, expires 2026-12-08). Guest smoke check passed: Small test data, Deck detail header card "40 cards", Expand opens the "Deck stats" dialog, no section on the page, no console errors. Browsers that had the old preview open may need a hard reload: a cached `index.html` asks for the old `main-*.js`, which is gone.

## 2026-12-01 operator run (`loop/board-2026-12-01-1420`)

- H-754 (spec-writer): SPEC-013 [[Test Data]] 0.3.4. Load/Remove = 6 writes (7 after a build change), Remove 8 reads, ACs 28-31 for TEST-026/027, the three H-726 defaults and Remove with own placements recorded; validated PASS ([[Validation H-754]]).
- H-760 (spec-writer): SPEC-005 [[Your Decks Ownership View]] 0.27. OWN-129 and AC 54 now describe the Deck detail header stats card and Expand dialog (RJ words quoted; card contents and 52rem dialog *default, proposed*), pins updated. PASS ([[Validation H-760]]). Stale "always open" wording left in Brief H-731, API Contracts, Current State.
- H-751 (spec-writer): SPEC-015 [[Physical Copies and Folders]] 0.2.1 AC 4 now lists a locked deck that holds the card, disabled "Locked, complete" (COPY-021). SPEC-007 0.21.2 COLL-109 (b)/(c) and AC 40 use "Decks that need this card" and the built unreadable-decks text; pins updated. PASS, [[Validation H-751]]
- H-759 (builder): Deck stats chart polish: tooltip flips below the bar when it would cover the heading, faint right-edge fade on the phone table; forced colors and reduced motion checked in Chromium and kept, recorded in [[Decks Components]] section 20. PASS, [[Validation H-759]]

## 2026-12-01: /board operator run closed (`loop/board-2026-12-01-1420`)
- Operator mode: one sub-session per item, sequential, all on Sonnet (spec text and a small polish; validators via `/validate`). Done, all PASS on attempt 1: H-754, H-760, H-751, H-759. No follow-up rows filed. Board trimmed first (10 done rows to the archive).
- Stopped after 4 of 5 rounds: another session (Deck stats expansion UI) was editing `web/` in this checkout, so H-696 (Collection scroll measure) was not started, to avoid mixing its work. The run branch also carries `7853ead` (preview-channel note from another session).
- Left from H-760: stale "always open" Deck stats wording in [[Brief H-731 Deck Stats Chart]] and [[API Contracts]] (Current State fixed here).

## 2026-12-01: Back and Escape close every dialog; phone dialogs are sheets (RJ, chat)
- RJ asked that phone dialogs feel like the card dialog (swipe down closes, Back closes), and that Back and Escape close every dialog at every width.
- Built on `claude/dialogs-back-sheet`: `AppDialog` (extends `MatDialog`, provided in `app.config.ts`, so no call site changed) gives each dialog that doesn't handle Back itself the H-699 history entry (`trackDialogBack`, split out of `closeOnBack`). On phones a plain dialog opens as a bottom sheet (`.dialog-sheet-panel`, a handle element, slide up). `DialogSheet` wraps `ref.close` so every close slides down, and handles swipe from the handle or title (pointer) and from the content at its top (touch), with the card sheet thresholds. Skipped: the card dialogs (`card-dialog-panel`), a dialog opened with `closeOnNavigation: true` (the editor's leave warning, opened during a navigation). The import dialog keeps its full-screen phone layout (no swipe) but gets Back.
- Checked with Playwright at 390 and 1280 (Rule check, Deck stats): Back, Escape, Close, backdrop and swipe close it, a short drag snaps back, and no history entry is left behind. Unit 2085 (new `app-dialog.spec.ts`, 8 tests), lint clean. Full e2e first run: 89/90; the one failure (collection-places desktop "Delete folder" button not stable) passed 2/2 alone and 8/8 under 4 workers. A second full run passed 90/90.
- Spec text filed as H-770 (filed as H-761; renumbered at the PR #158 merge, the ID was also used by the board run).

## 2026-12-01: Dialogs share one shell, one confirm and four sizes (RJ, chat)
- RJ: "yes let's centralize common components like dialogs, so stylings can be consistent". Started from `origin/dev` @ `73b1fcc` (the worktree was first cut from `main`; reset on the starting session's request).
- Built on `claude/dialog-shell-3294df`: `web/src/app/shared/dialog/` with `DialogShell` (Material title, content, end-aligned actions slot; optional ✕, `form`, `stackActions`; `display: contents`, so `AppDialog`'s phone sheet and drag zones are unchanged), `ConfirmDialog` + `openConfirmDialog` / `confirmDialog` (`alertdialog`, true / false / nothing) and `dialogConfig(size)` with small 28 / medium 32 / large 40 / wide 52 rem.
- Moved onto the confirm: Delete deck, Lock in, the test-data confirms, the editor's Discard / Overwrite-or-reload / Restore (their components are gone). Onto the shell: Sign in, Finish signing in, Sign out, Delete account, Account Information, Username, Load test data, Rename, Rule check, Deck stats, folder, Move, Delete copies, import Replace / Undo. Left alone: the card-sheet family, phone Deck filters, the import dialog (now `large`). Styleguide "Dialogs" section added.
- Conventions are *default, proposed* in [[Dialog Conventions]]; spec text filed as H-769 (filed as H-762; renumbered at the PR #158 merge).
- Unit 2103 green (new `dialog-shell.spec.ts`, `confirm-dialog.spec.ts`, a styleguide test; two sync specs updated for the shell's stack class and the standard max width), lint clean, Playwright 90/90 (`collection-places` now finds the Delete folder confirm as an `alertdialog`). Checked in the browser at 1280 (styleguide confirm and shell with ✕) and 390 (Load test data and Delete deck as bottom sheets), no console errors.

## 2026-12-01 operator run 2 (`loop/board-2026-12-01-1516`)

- H-696 (Collection scroll measure, Large 5,000 set at 390 px): PASS on try 1. Frames 0 over 100 ms, max 22 card nodes, list CLS was 7.6-31 and is now 0 (rows placed by index x row height). New `collection-scroll.e2e.ts`. [[Validation H-696]]
- H-697 (signed-in import review pass, Firebase emulators, 1440/390 dark+light): PASS on try 1. Radio rows 40 px (60 px at 390); filed H-762..H-765 (44 px targets, radio names, Saving… too early, 4 px scrollbar/390 wrap). [[Validation H-697]]
- H-732 (Firestore Data Shape refresh: deck history/copies, folders, wishlist; ~2,630 accounts per 1 GiB at a 90/10 mix; map-field index exemption covers subfields): PASS on try 2 (try 1: wrong "no last updated" claim, fixed; H-766 done). [[Validation H-732]]
- H-744 (card search loose ends): PASS on try 1. Keywords filter field reachable by keyboard, `/styleguide` search preview with every group filled, comma in a filter value survives the URL (Collection and Wishlist), keyboard + dark + reduced-motion e2e pass; unresolved vs "Unknown" kept (default, proposed), filed H-767 (spec wording). Lint, build, 2082 unit tests, card-search e2e 3/3 green.

- H-752 (collection places polish): PASS on try 1. No CSS change needed: Move/Locked row actions already have a 44 px minimum height on phones (new e2e "H-752 phone 390"); rail count text contrast is 5.91 light and 4.93 dark at worst, kept and recorded in [[Collection Components]]. Lint, build, 2082 unit tests green. [[Validation H-752]]

- H-757 (wishlist a11y): PASS on try 1. Desktop sidebar Want press is now announced once (stepper value no longer live there, the count line speaks; dialog and sheet keep the live "Want n"); sidebar body shows a scroll-edge shadow and scrolls by keyboard. Lint, build, 2084 unit tests, wishlist e2e 6/6 green. [[Validation H-757]]
- H-761 (stale "always open" Deck stats wording): FAIL on try 1. Brief H-731 and API Contracts now point to SPEC-005 0.27 and Current State is fixed, but Brief H-731 §9 acceptance item 3 still says no collapse control; follow-up H-768. [[Validation H-761 H-767]]

- H-767 (COLL-111 (b) / SEARCH-041 unresolved-record wording): PASS on try 1. Both sentences added, marked default, proposed; SPEC-007 0.21.3 and SPEC-014 0.4.4 with Spec Index pins bumped. [[Validation H-761 H-767]]

- H-762–H-765 (import dialog polish, H-697 pass): PASS on try 1. 44 px radio rows and dialog buttons, radio names are the short label with the hint as description, "Saving…" starts only after Replace is confirmed, no phantom scroll at 1440 and a stable button row at 390. Unit 2087 and lint pass; browser-checked at 1440 and 390 (the "Saving…" frame is covered by unit tests only). [[Validation H-762 H-763 H-764 H-765]]

- H-761 (try 2) and H-768 (Brief H-731 §9 item 3, stale "always open"): PASS. Item 3 now describes the SPEC-005 0.27 OWN-129 header card with Expand dialog; wider grep of brain/ outside Archive/ finds only history and struck-through text. [[Validation H-761 H-768]]

- **Run close (operator, 9 groups, Sonnet sub-sessions):** 14 items done (H-696, H-697, H-732, H-744, H-752, H-757, H-761, H-762, H-763, H-764, H-765, H-766, H-767, H-768; H-732 and H-761 on try 2). One PR into dev from this branch; it touches `web/`, so RJ merges it. Left: H-753 waits on RJ (H-745); H-685, H-242 only if RJ asks; H-132, H-021 blocked by depends. `next_id` 771 after the dev merge (dev's dialog spec items renumbered to H-769, H-770).
