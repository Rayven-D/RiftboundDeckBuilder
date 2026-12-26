---
tags: [loop, validation]
updated: 2026-12-25
---
# Validation Board run 9 2026-12-25

H-1799, H-1441, H-1492, H-1842, H-1898, H-1221 at commit 84045567 (base 693a428d). Links: [[Handoff Board]], [[Validation Checks]], [[Validator Lessons]].

## Verdict

| Item | Verdict |
| --- | --- |
| H-1492 | PASS |
| H-1842 | PASS, conditional |
| H-1898 | PASS, conditional |
| H-1799 | FAIL (spec wording only, H-1941) |
| H-1441 | FAIL (spec wording only, H-1941) |
| H-1221 | FAIL (evidence missing, H-1942) |

"Conditional" means: the builder's full browser-test run, after the last merge of dev, is still to come.

## Checks

The machine was short of memory: no build, lint, type check, unit test or browser was run by the validator.

- Read only: diff against 693a428d; plain Node scripts over `data/cards.json` and `keywords.ts` (base and head).
- Reused from GitHub (read with `gh run view`; each test copy differs from its commit only under `.github/`):
  - 51877642040 (f7ccdd79): types, lint and build green; unit 5025 of 5025 and 2 of 2 timing. Its button test was 4 of 5 (place name at 320 px) and its emulator hover job failed; both are green in later runs.
  - 51878806810 (84045567): lint, build, button-wrap-h1842 5 of 5, six more browser files green.
  - 51878141942 (78cd886d): `lift-still-h1898.emu` 1 of 1; on the base app code it fails for the friend and the trade tile.
  - 51876831478 (f38d9ba4): `lift-still-h1898.e2e` 4 of 4; on the base app code 3 of 4 fail.
- Not run by anyone: the full browser-test run; any look at a picture.

## Findings

- **H-1799:** data agrees with the spec (34 gear cards with `effect`, 43 with `mightBonus`, all gear, none differing from `might`). ACs 10a, 25, 90a, 90b have tests. Failures: see H-1941 (1) to (3).
- **H-1441:** ACs 17a and 17b hold on the real cards. 16 cards change rows: 13 gear that gain their `effect` keywords, Garen, Staunch Survivor, One-Two Punch. No wording borrowed by other cards changes. Failure: H-1941 (2).
- **H-1492:** all three points done.
- **H-1842:** the one tonal button has no least height from the new rules but keeps its own 44 px. Buttons with a fixed height outside Material are icon only, so the test's narrowing to wrapped, visible text hides no case found. Signed-in Friends and trade pages and most dialogs are not in the test; the rule is global.
- **H-1898:** all six kinds of `.lift` card and the Add button are covered by a test with a red counter-proof.
- **H-1221:** points 1 to 4 are gone or ruled out (OWN-170 (c) for 1). Point 5 is unmeasured: H-1942. The same 8 px gap showed the name in full on 2026-12-11, on older code.

## Notes (not failures)

- The tonal button would shrink if a page ever used it without its own least height.
- A Material button whose label already wraps at 100 % text now grows by about 8 px. The 100 % test compares one-line buttons only.
- The Move dialog gap of 8 px at phone width differs from [[Brief No Middle Dot]] B3 (`--space-3`).
- The unit output has NG0955 (duplicate keys) from `move-dialog.spec.ts` and NG0912, in tests this run did not change.
- MUST IDs of the three changed specs with no test title, none changed by this run: KW-001, KW-030a, KW-033a; OWN-001, 012, 014, 016, 021, 027, 030, 031, 032, 034, 035, 036, 043, 055, 081, 082, 091, 092, 093, 120, 148; SEARCH-007, 013, 035, 038, 055, 072, 081.

## Retry 1

H-1799 and H-1441 only, at commit bad99028c7d184fa2acedc313f109494ac35ae86 (base 693a428d). Read only: the diff of `brain/02-Specs` since 84045567 and the live requirement lines. No build, test or browser. No code of these two items changed since 84045567; the reused unit run stands.

| Item | Verdict |
| --- | --- |
| H-1799 | PASS, conditional |
| H-1441 | PASS, conditional |

"Conditional" as above: the full browser-test run after the last merge of dev.

- **H-1941 (1):** OWN-014b now writes the question out, with "yes, both, with no extra label" as its option A, then RJ's answer. This rests on the orchestrator's chat, which the validator cannot read.
- **H-1941 (2):** OWN-014b, SEARCH-011, KW-005 and the two KW-034 rules now read "*default, proposed*, decided by the orchestrator, 2026-12-25". RJ's words and these defaults are clearly apart. They are not listed as open questions for RJ (only KW-005's is touched by Open question 3 (d)), by the orchestrator's decision. This is not an approval by RJ, and the row's Accept cell asks for open questions.
- **H-1941 (3):** KW-036 and AC 18 now read `effect` too and agree with KW-005 and AC 25. KW-053 names no card field and needed no change.

Notes (not failures):

- KW-056 still says a card whose `text` is `null` has no keywords. With an `effect` that would not hold; no card in the data has a `null` text. The first pass named KW-053 and missed KW-056.
- Spec versions, pins, changelog lines and the Spec Index are not yet bumped; that is planned for the last merge of dev.

## Pictures and measurements (builder, 2026-12-25)

Taken on the PC; the pictures with real cards stay out of the repo.

- **Gear (H-1799), 1440 and 390 px:** Doran's Shield `Might: +1` and Tank right under Equip, Tank also in Keywords; B.F. Sword `Might: +3`, no second text and no empty line; Hand Hammer `Might: +1` and its second text. No extra label.
- **Move dialog, 390 px:** "Generated Binder" is whole, 113 of 113 px, where From is plain text. The From list is measured by `move-names-h1942.e2e.ts`.
- **Collection place name (H-1842), folder with four tools (196 px, gap 12 px), normal text:** row 278 px at 320, so 70 px is left and 22 px of it for the words; 110 px left at 360, 140 px at 390. The tools go under the name only at 320. At 200 % they go under it at all three widths, for Master collection too, and the name is whole.
- **Still cut or broken:** H-1943 (200 % text), H-1944 (normal text). On the Wishlist "Search" is cut in its field at 320 and 360 px with 200 % text.
