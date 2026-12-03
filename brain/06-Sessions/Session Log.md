---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-01]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-25]], [[Session Log 2026-11-24 (late)]], [[Session Log 2026-11-24]], [[Session Log 2026-11-24 (day)]] and [[Session Log 2026-11-23 (early)]] (archived).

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
