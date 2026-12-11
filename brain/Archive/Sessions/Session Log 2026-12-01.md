---
tags: [archive, sessions]
archived: true
archived_on: 2026-12-01
reason: older session entries
superseded_by: "[[Current State]]"
---
# Session Log, 2026-12-01 (archived, earlier entries)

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
- RJ merged PR #156 (`dev` @ `73b1fcc`) and asked for a preview deploy: preview channel `deck-building` redeployed from `73b1fcc` (https://riftbound-deckbuilder--deck-building-b72ij1a4.web.app, `web-preview-73b1fcc`, expires 2026-12-08). Guest smoke check at 390 px: the Load test data dialog and Rule check open as bottom sheets with a handle; Back, Escape and a swipe down each close Rule check and stay on the page; no console errors.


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

## Moved 2026-12-02
## 2026-12-01: Dialogs share one shell, one confirm and four sizes (RJ, chat)
- RJ: "yes let's centralize common components like dialogs, so stylings can be consistent". Started from `origin/dev` @ `73b1fcc` (the worktree was first cut from `main`; reset on the starting session's request).
- Built on `claude/dialog-shell-3294df`: `web/src/app/shared/dialog/` with `DialogShell` (Material title, content, end-aligned actions slot; optional ✕, `form`, `stackActions`; `display: contents`, so `AppDialog`'s phone sheet and drag zones are unchanged), `ConfirmDialog` + `openConfirmDialog` / `confirmDialog` (`alertdialog`, true / false / nothing) and `dialogConfig(size)` with small 28 / medium 32 / large 40 / wide 52 rem.
- Moved onto the confirm: Delete deck, Lock in, the test-data confirms, the editor's Discard / Overwrite-or-reload / Restore (their components are gone). Onto the shell: Sign in, Finish signing in, Sign out, Delete account, Account Information, Username, Load test data, Rename, Rule check, Deck stats, folder, Move, Delete copies, import Replace / Undo. Left alone: the card-sheet family, phone Deck filters, the import dialog (now `large`). Styleguide "Dialogs" section added.
- Conventions are *default, proposed* in [[Dialog Conventions]]; spec text filed as H-769 (filed as H-762; renumbered at the PR #158 merge).
- Unit 2103 green (new `dialog-shell.spec.ts`, `confirm-dialog.spec.ts`, a styleguide test; two sync specs updated for the shell's stack class and the standard max width), lint clean, Playwright 90/90 (`collection-places` now finds the Delete folder confirm as an `alertdialog`). Checked in the browser at 1280 (styleguide confirm and shell with ✕) and 390 (Load test data and Delete deck as bottom sheets), no console errors.

## 2026-12-01: /board operator run #3 (8 rounds asked; 1 group)
- Preflight: local `dev` had one unpushed brain commit (`fb8bfda`, the deck-building preview redeploy line) and could not fast-forward to `origin/dev`; carried it onto the run branch instead of touching `dev`. Run #2 (PR #158, still open) had already taken every other actionable item and renumbered the dialog spec items H-761/H-762 to H-770/H-769, so this run branch `loop/board-2026-12-01-1800` is stacked on `loop/board-2026-12-01-1516`: merge it after PR #158. Trimmed 14 done rows to the archive.
- One Sonnet sub-session for the dialog group: H-769 (shared dialog conventions in the specs) and H-770 (Back / Escape close every dialog, phone bottom sheet; OWN-153, ACs 70-75). Try 1 FAIL: Import deck width drift (spec said 40rem, build 45rem), filed H-771. Try 2: H-769 and H-771 PASS, H-770 FAIL: on phones the Collection import opened as a swipe-to-close sheet while SPEC-007 says full screen, filed H-772. Operator chose to fix the build to match the spec (the builder default already said import dialogs hold pasted text, so no swipe): H-773 adds the collection import panel to `NOT_A_SHEET`. Try 3: H-770, H-772, H-773 PASS. [[Validation H-769 H-770]] · [[Validation H-770 H-772 H-773]]
- **Run close:** 5 items done (H-769, H-770, H-771, H-772, H-773). No gates parked. Left: H-753 waits on RJ (H-745). Current State not edited by this run: another session was reworking it (brain-upkeep) in the same checkout.
## 2026-12-01: /board operator run #4 (`loop/board-2026-12-01-1840`)
- RJ answered the board’s open questions in chat (multiple choice): H-745 screens approved ("i revewed the ui and i liked all the changes"); H-056 riot.txt "Keep it out of git", analytics "Set to false"; H-653 pre-marker SAMPLE copies "Drop them, with a notice", 2v2 ban status "Data only for now", then H-777 "(b) Hide 2v2 status"; H-685 and H-242 to run; preview checks "Yes, run both".
- Operator checks: production Firestore rules equal `dev`’s `firestore.rules` (Rules API, released 2026-12-01 19:13 UTC). Preview `sync-test` deployed from `39e983a` (web = `dev` @ `de6fccb`): H-687 PASS (`/api` paths 404, app routes 200), so H-064 done; H-138 preview part PASS (Sign in, `web-preview-39e983a`, expiry 2026-12-08, `live` untouched), prod part waits for the next release.
- Group 1 (Sonnet): H-774 analytics false, H-242 (link already on the legal line), H-776 H-745 approvals in the component notes, H-775 SAMPLE / 2v2 answers in the specs. PASS. H-777 filed for RJ and answered (b).
- Group 2 (Sonnet): H-753 Collection rail active-bar slide + skeleton rows, H-685 H-188 look (filed H-778 rail 2 px overflow). PASS.
- Group 3 (Sonnet): H-779 2v2 status hidden in the specs, H-780 hidden in the app, H-778 rail fix; H-779 passed on try 2 with H-782 (AC 76 ban date Mar 31, 2026); H-781 (Decks Components §19) passed on try 2 with H-783.
- **Run close:** done H-745, H-056, H-653, H-777, H-687, H-064, H-774, H-242, H-776, H-775, H-753, H-685, H-778, H-779, H-780, H-781, H-782, H-783. No gates parked. Left for RJ: H-020 (Riot API key) and what it blocks, H-042, H-484, H-203; H-138 prod check at the next release.
## 2026-12-01: Release to production (`/release`)
- `check` READY after prep (lint clean, 2,117 unit tests, build OK; rules and indexes already live). Prep [PR #162](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/162): changelog 0.0.3 "Build and edit your decks" dated 2026-12-01 (RJ chose "Add feature bullets"). Release [PR #163](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/163) merged by RJ, `main` @ `8b46226`.
- `after`: `origin/dev` kept (`0283097`); Actions deploy success, live `web-prod-8b46226`; `/changelog` shows 0.0.3 December 1, 2026; `/api/health` 404. riot.txt was removed by the deploy and restored with RJ’s OK by a local `firebase deploy --only hosting` from `main` @ `8b46226` (served text/plain, 36 bytes). H-138 done.
## 2026-12-01: H-788 redesign batch 1 (builder)
- R-01 widths (88rem content, 44rem reading column, Deck detail tile 8rem), R-05 one page header (`app-back-link`, `.page-title-row`), R-06 skeletons (root cause: one long main-thread block from cache-resolved awaits plus a reload that superseded the first load with no timer; fix: CSS compositor reveal + `afterPaint`; Wishlist and Version history skeletons added), R-02 compact Deck detail header (OWN-156), R-08 dialog titles in Archivo, Move dialog Material selects, dialog growth (OWN-159). Design Direction and Dialog Conventions 8 written. Lint clean, build OK (initial budget warning 533 kB, known), 143 files / 2140 tests pass, e2e `redesign-h788` 11 pass. Not committed; awaiting validation.

## Moved 2026-12-03 (run 1956)
## 2026-12-03: RJ's three picks (`loop/board-2026-12-03-1945`)

- H-790 A, H-795 C, H-797 A built and validated (H-800, H-801, H-802). PR #167 had merged without them, so they were cherry-picked onto a new branch from `dev`.
- SPEC-005 text (H-803) failed three tries: anchor wording, an unmeasured drift figure the orchestrator repeated in a brief, and two old page lengths. RJ allowed a fourth ("Yes, fix and open PR"); H-805, H-808, H-809 done. Lesson L-008 added.

## 2026-12-02: H-800, H-801, H-802 (`loop/board-2026-12-02-2054`)

- H-800: Missing behind Show / Hide below 64rem (OWN-161), in `deck-missing.ts`. H-801: a Card / List switch cut short by the page end is remembered in memory and returned to (OWN-160); the place is also held for 6 frames, because under reduced motion the new view still changes height after the first layout (56 px at 1440). At 375 it is Card view that is shorter for the late sections, so AC 85's e2e runs List to Card to List there. H-802: wishlist e2e expects 6 columns.

## 2026-12-02: /board run (`loop/board-2026-12-02-2054`, 5 rounds)

- H-791, H-794, H-796, H-798 done (validated, Sonnet); H-790, H-795, H-797 parked for RJ; H-799 filed (deck-editor e2e, intermittent, also on `dev` code). PR: [#167](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/167), RJ merges.
- During H-795 a builder stopped processes by name pattern: 8 PIDs, identities unknown. Later briefs allowed only recorded PIDs. Two unit failures in one H-795 run were not captured; one H-798 unit run failed a timing assertion (161.8 against 150 ms). Both passed on rerun.

## 2026-12-02: H-798 skeleton scroll (`loop/board-2026-12-02-2054`)

- The CDK window viewport measures itself before its spacer has a height, so Collection was 812 px tall for one layout at 375 and the scroll was clamped (kept at 0 on a slow phone). `.grid-host` now has a min-height of rows × row height. Test: `web/e2e/skeleton-scroll.e2e.ts`. Decks and Wishlist do not jump.

## 2026-12-02: H-796 and H-797 e2e failures (`loop/board-2026-12-02-2054`)

- H-796: the test scrolled to 1500 while Collection still showed its skeleton (page 1049 px, max scroll 237); it now waits for the first card, assertions unchanged. H-797: no change; SPEC-016 WISH-005 says 4 columns at 1440 and also 9rem minimum, which gives 6 on the R-01 canvas; question for RJ.

## 2026-12-02: H-795 Card / List anchor at 1440 (`loop/board-2026-12-02-2054`)

- Cause measured, no code change: the List page at 1440 ends at scroll 1044 and Battlefields needs 1219, so it lands 175 px low (since H-788 `0cfb505`; `76a04a2` passes). End of page, so options go to RJ. Decks Components §8 now says scroll position, not IntersectionObserver.

## 2026-12-02: H-791 deck detail section bar (`loop/board-2026-12-02-2054`)

- A stale `scrollend` right after a jump started ended it early; a jump now ends only on arrival or when the user scrolls away or stops it short (`deck-detail.ts`). Unit 2158 and section-bar e2e 8/8 green, lint and build clean. Not from this change: `motion.e2e.ts` check 1 / S1 (1440) also fails at the base.

## 2026-12-02: H-787 home rework (`loop/H-787-home-rework`)

- Initial bundle budget: the prod build warned at 533.38 kB (main 498.23 kB + styles 35.15 kB) against the 500 kB `maximumWarning`; nothing cheap to lazy-load, so RJ (chat) had `maximumWarning` for `initial` raised to 600kB in both configurations in `web/angular.json` (`maximumError` stays 1MB).

## Moved 2026-12-03 (follow-up 2204)

## 2026-12-03: H-799, H-806 view transitions (`loop/board-2026-12-03-1956`)

- H-799: the test resized the window while the Save to Deck detail route transition ran. Between the DOM update's end and `ready` Chromium either aborts it (InvalidStateError) or draws nothing until its 4 s limit (TimeoutError; the DOM update itself took about 12 ms). The test now waits for the transition; `shared/stalled-transition.ts` skips one still not ready 1 s after its update, so the freeze is 1 s instead of 4. A plain page did not reproduce the stall; why this page does is unknown.
- H-806: a separate cause. The transition's picture takes the click (`<html>` is the target; `pointer-events: none` did not help in Chromium). A click on the section bar now ends the Card / List fade and reaches the control (`scoped-transition.ts` `clickable`).

## Moved 2026-12-03 (follow-up 2204)

## 2026-12-03: /board run, operator mode (`loop/board-2026-12-03-1956`)

- H-799, H-806 (Opus), H-804 (Sonnet), H-807, H-810 (Sonnet) done, one sub-session per task in order, all validated on try 1. Parked for RJ: H-811. Filed: H-812. PR: [#169](https://github.com/Rayven-D/RiftboundDeckBuilder/pull/169), RJ merges.
- H-804: WISH-095 was slowed by parallel test workers (25-35 ms alone, 68-153 ms in the suite, builder-measured); the test now warms up and takes the fastest of 12. 10 of 10 full unit runs passed; the slow-render proof was not re-run by the validator. Its session reported the row `done` but committed `doing`; the operator fixed it (096f6d2).
- H-799: why the page stalls about 4 s is not known. Not run on the final branch: the full e2e suite, other browsers, rules tests.
