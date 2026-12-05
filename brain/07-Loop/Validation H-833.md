---
tags: [loop, validation]
item: H-833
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
