---
tags: [loop, validation]
item: H-833
archived: true
archived_on: 2026-12-13
---
# Validation H-833

Owner-side hiding (`state/sharing`, FRND-040…047), Hide controls, owner marks, Collection Select mode (COLL-118, COPY-024). Branch `claude/competent-neumann-676854`, diff base `origin/loop/H-829-friends-trades` (66 files). Links: [[Friends and Visibility]] · [[My Collection]] · [[Physical Copies and Folders]] · [[Plan Friends and Trades]].

## Run 1 (2026-12-05)

2026-12-05 · H-833 · FAIL · V-008 (lint, build, unit), test:rules, V-009, V-010, V-011, V-012, L-002, L-003, L-007, L-008 · 2 traceability failures (H-870, H-871)

**Checks run**
- V-008 web: `npm run lint` all files pass; `npm run build` OK (exit 0); `npm test -- --watch=false` 151 files, 2213/2213 pass, exit 0.
- L-002: unit output scanned: 0 `NG0` codes, 0 unhandled errors (only jsdom's "Not implemented: scrollTo" line).
- test:rules (JDK 21.0.13): ports 8080/9099/4400 were held by another session's emulators, so the run used a temp config on 8181/9199 (deleted afterwards) and the 8 Firestore files (sharing, delete-all, indexes, firestore.rules, test-data, username, folders-adapter, wishlist-adapter): 109/109 pass. `auth.test.ts` and `email-link-return.test.ts` (hard-coded 9099, unchanged by this item) SKIPPED (port held by another session). The builder's session log reports 121/121 on the default ports.
- V-010 (no metagame terms in added lines), V-011 (no Firebase imports outside adapters), V-012 (`RGAPI-` only in two docs that describe the check): pass.
- V-009: wikilinks added in the brain diff resolve; 14 screenshots in `brain/04-UI/screenshots/H-833/`.
- L-008: the session log's "unit 2213/2213" matches this run.
- L-003 / L-007: every ID FRND-040…047, COLL-118, COPY-024, SYNC-171, SYNC-172 has at least one test naming it (FRND-040 10 titles, FRND-047 9, COLL-118 8, COPY-024 5, FRND-045 2). SPEC-018 AC 13 and AC 22 are named.

**Failures**
1. traceability (L-007) · SPEC-007 AC 54 / 55 / 56 · expected tests naming them and covering Done + `aria-pressed`, Space, Escape / Cancel / rail switch leaving Select mode, filter deselect, the full check box name, Remove Cancel keeping the selection, In decks · actual: no test names these ACs; those behaviours have no test (code exists: `collection-page.ts` 641, 655, 981). → H-870
2. traceability (L-007) · FRND-045 (a), (b), (d) · expected tests of Deck detail delete tombstoning after the Undo window, folder delete + Undo restoring the entry, fork of a hidden deck starting hidden · actual: only `Sharing.forget()` (service) and Duplicate are tested; the `deck-detail.ts` 1255, `collection-page.ts` 1218 and `deck-history.ts` fork paths have none. → H-871

**Notes**
- FRND-045 (d) "Add another copy": that control is not built yet (`tournaments-page.ts`), so nothing to wire.
- SPEC-015 AC 23 is covered in substance by `copies-places.spec.ts` "COPY-024 (b) / COLL-118 (i) …" but the title does not name AC 23 (folded into H-870).
- No accessibility or design-critique skill run: the a11y items checked were by code and test (role=checkbox, aria-checked, aria-disabled with reasons, 44 px phone icon buttons tested).

## Retry 1 (2026-12-05)

2026-12-05 · H-833 (with H-870, H-871) · FAIL · V-008 (lint, build, unit), test:rules, V-010, V-011, V-012, L-002, L-003, L-007, real-browser probe · 1 runtime failure (H-872). H-871 PASS; H-870 tests PASS but its `collection-tile.ts` change causes the failure.

**Checks run**
- V-008 web: `npm run lint` all files pass; `npm run build` exit 0; `npm test -- --watch=false` 151 files, 2224/2224 pass, exit 0 (2213 in run 1, plus 11 new tests).
- L-002: unit output has 0 `NG0` codes and 0 unhandled errors (only jsdom's "Not implemented: scrollTo").
- test:rules (JDK 21.0.13, default ports free this time): 10 files, 121/121 pass.
- V-010 (no metagame terms in added lines), V-011 (no Firebase imports outside adapters), V-012 (`RGAPI-` only in brain docs that describe the check): pass.
- L-003 / L-007, H-870: `collection-page.spec.ts` now names SPEC-007 AC 54 (Done + `aria-pressed`, exact name "Select <name>, <printing>", Space, Escape / Cancel / rail switch, search deselect, Move to... ends Select mode), AC 55 (Remove Cancel writes nothing and keeps the selection), AC 56 (In decks: Hide enabled, Move / Remove `aria-disabled` with the reason, a press does nothing). SPEC-015 AC 23 is named on the page's COPY-024 (b) Remove test.
- L-003 / L-007, H-871: FRND-045 (a) / SPEC-018 AC 13 in `deck-detail.spec.ts` (entry kept during the Undo window, tombstoned in the log when it ends; Undo keeps it hidden); FRND-045 (b) in `collection-page.spec.ts` (folder delete tombstones, folder Undo restores and re-hides); FRND-045 (d) in `deck-history.spec.ts` (fork of a hidden deck starts hidden, of a visible one does not).
- Real-browser probe (Playwright, Chromium, Large test set, temp spec on port 4310, deleted afterwards): in Select mode Space on a focused check box toggles it once (checked, then unchecked), no dialog opens, Escape leaves Select mode. Outside Select mode see failure 1.

**Failures**
1. runtime / a11y (keyboard) · Space on a focused Collection tile outside Select mode · expected: the card dialog opens (as Enter and click do; at commit 7cd031e Space opened it: 1 dialog) · actual at HEAD 8a4c519: no dialog (0), on a fresh page and after leaving Select mode; Enter and click still open it. Cause: `collection-tile.ts` `(keyup.space)="selecting() && $event.preventDefault()"` evaluates to `false` when not selecting, and Angular calls `preventDefault()` when a listener returns `false`, so the button's native key-up click is cancelled. The unit test only checks Select mode. → H-872

**Notes**
- SPEC-015 AC 23's "Card Inbox and Jinx Aggro still hold their copies" and "a failed write changes nothing" are tested in `copies-places.spec.ts` (COPY-024 (b) titles without "AC 23"); the page test names AC 23. Together they cover it.
- `aria-describedby` on the aria-disabled Move / Remove buttons is in the template (`sel-move-reason`, `sel-remove-reason`) but tests only check `title`.
- FRND-045 (d) "Add another copy" is still not built (as in run 1).
- AC 13's `{ h: false, t }` tombstone is the sync log's deleted stamp on the wire ([[API Contracts]] sharing log); the page tests check the log stamp, the push is covered by `sync-engine-sharing.spec.ts`.

## Retry 2 (2026-12-05)

2026-12-05 · H-833 (with H-870, H-872) · PASS · V-008 (lint, build, unit), test:rules, V-010, V-011, V-012, L-002, L-003, L-007, L-013 (real-browser probe) · no failures. H-833 try 3 PASS, H-870 try 2 PASS, H-872 try 1 PASS.

**Checks run** (HEAD 833abbd, diff base `origin/loop/H-829-friends-trades`, 71 files)
- V-008 web: `npm run lint` all files pass (exit 0); `npm run build` exit 0; `npm test -- --watch=false` 151 files, 2225/2225 pass, exit 0 (2224 in retry 1, plus the H-872 test).
- L-002: unit output has 0 `NG0` codes and 0 unhandled errors.
- test:rules (JDK 21.0.13, default ports free): 10 files, 121/121 pass.
- V-010 (no metagame terms in added `web/src` lines), V-011 (0 Firebase imports outside `core/sync/adapters/`), V-012 (`RGAPI-` only in brain notes that describe the check; `.env` ignored): pass.
- L-003 / L-007: `collection-page.spec.ts` names SPEC-007 AC 54 (four tests), AC 55, AC 56, and SPEC-015 AC 23 on the COPY-024 (b) Remove test; FRND-040…047, COLL-118, COPY-024, SYNC-172 in unit specs and SYNC-171 in `rules-tests/sharing.test.ts` and `indexes.test.ts`.
- H-872 unit test "H-872 / COLL-118 (b)": outside Select mode key-down and key-up Space are not `defaultPrevented`, also after leaving Select mode; in Select mode key-up Space is. Passes.
- L-013 real-browser probe (Playwright, Chromium 1440, Large test set, Firebase blocked, temp spec on port 4311, deleted afterwards), on `/collection?in=none`: fresh page Space, Enter and click each open the card dialog (1 dialog each); in Select mode Space toggles the focused check box once (`aria-checked` true, then false), click toggles, 0 dialogs; Escape leaves Select mode (role removed); after leaving, Space, Enter and click each open the dialog again (1 each). Console errors: only 3 `net::ERR_FAILED` from the blocked Firebase requests.
- L-013 scope: the only key handlers added in the diff are the tile's `keydown.space` / `keyup.space`; the other added `(click)` bindings call methods returning nothing.

**Failures**
- none

**Notes**
- FRND-045 (d) "Add another copy" is still not built (as in run 1 and retry 1).
- `aria-describedby` on the aria-disabled Move / Remove buttons is still checked only through `title` in tests (as in retry 1; not an Accept item).
- No accessibility or design-critique skill run: the one UI change since retry 1 is the Space key-up handler, checked in the real browser above.
