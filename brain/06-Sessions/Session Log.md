---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-01]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-25]], [[Session Log 2026-11-24 (late)]], [[Session Log 2026-11-24]], [[Session Log 2026-11-24 (day)]] and [[Session Log 2026-11-23 (early)]] (archived).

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
## 2026-12-01: /board operator run #3 (8 rounds asked; 1 group)
- Preflight: local `dev` had one unpushed brain commit (`fb8bfda`, the deck-building preview redeploy line) and could not fast-forward to `origin/dev`; carried it onto the run branch instead of touching `dev`. Run #2 (PR #158, still open) had already taken every other actionable item and renumbered the dialog spec items H-761/H-762 to H-770/H-769, so this run branch `loop/board-2026-12-01-1800` is stacked on `loop/board-2026-12-01-1516`: merge it after PR #158. Trimmed 14 done rows to the archive.
- One Sonnet sub-session for the dialog group: H-769 (shared dialog conventions in the specs) and H-770 (Back / Escape close every dialog, phone bottom sheet; OWN-153, ACs 70-75). Try 1 FAIL: Import deck width drift (spec said 40rem, build 45rem), filed H-771. Try 2: H-769 and H-771 PASS, H-770 FAIL: on phones the Collection import opened as a swipe-to-close sheet while SPEC-007 says full screen, filed H-772. Operator chose to fix the build to match the spec (the builder default already said import dialogs hold pasted text, so no swipe): H-773 adds the collection import panel to `NOT_A_SHEET`. Try 3: H-770, H-772, H-773 PASS. [[Validation H-769 H-770]] · [[Validation H-770 H-772 H-773]]
- **Run close:** 5 items done (H-769, H-770, H-771, H-772, H-773). No gates parked. Left: H-753 waits on RJ (H-745). Current State not edited by this run: another session was reworking it (brain-upkeep) in the same checkout.
