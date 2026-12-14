---
tags: [loop, validation]
items: [H-958, H-960]
date: 2026-12-09
archived: true
archived_on: 2026-12-13
---
# Validation H-958 H-960

Branch `loop/H-958-import-autofill` against `origin/dev`. Items: [[Physical Copies and Folders]] 0.4 (COPY-067), [[Collection Import]] 0.21 (IMP-081), [[Wishlist]] 0.1.16, [[Your Decks Ownership View]] 0.35.2; brief [[Brief H-959 Import Fill Step]].

2026-12-09 · H-958 · FAIL · L-001, L-003, L-004, L-011, L-014, V-009 · ACs 26/29/30 contradict the example data (H-961); SPEC-003 and SPEC-006 Depends-on still pin SPEC-015 v0.3 (H-962); IMP-081 / COPY-067 source labels disagree with Open questions (H-963)
2026-12-09 · H-960 · PASS · V-008 (test 175 files / 2728 tests, lint, build), V-010, V-011, V-012, L-002, L-003, L-007 · none

| Check | Result | Detail |
|---|---|---|
| V-008 unit | PASS | `npm test -- --watch=false`: 175 files, 2728 tests passed, exit 0. |
| L-002 | PASS | No `NG0` code, no unhandled error in the run output (only jsdom `scrollTo` not-implemented lines). |
| V-008 lint / build | PASS | `npm run lint` all files pass; `npm run build` complete, exit 0. |
| V-010 / V-011 / V-012 | PASS | Added web lines: no metagame terms, no Firebase import, no `RGAPI-`. |
| L-003 ACs | PASS | Test titles name SPEC-015 ACs 24 to 33 (`core/copies/import-fill.spec.ts`, `core/import/collection-import-fill.spec.ts`), AC 17 (`shared/deck/fill-notices.spec.ts`), SPEC-003 ACs 51 (Add line, `collection-import-places.spec.ts`) and 52 to 57, SPEC-016 AC 21. `planImportFill` has a test per rule: createdAt then id, take only (e), locked and read-only (h, AC 28), excluded and not-for-decks (AC 27), added cards only (AC 30, (a)), deterministic and pure (j). |
| L-007 | PASS for this item | Scripted grep of every `\| ID \| MUST` row against `it(`/`test(`/`describe(` titles. Every new or changed ID is named: COPY-030, 060, 064, 067, 080, 105; IMP-049, 073, 081; WISH-072. Unnamed, all older and untouched here: SPEC-015 COPY-005, 006, 008, 012, 014, 025, 037, 038, 039, 043, 044, 050, 054, 092, 094, 095, 096, 101, 103, 106; SPEC-003 IMP-001 to 006, 008, 010, 013, 017, 018, 021, 022, 024, 031 to 037, 036a, 039 to 043, 045, 054, 058, 059, 063, 070, 076 to 080; SPEC-016 WISH-007, 010, 011, 016, 031, 050, 053, 056, 073, 077, 085, 090, 092 to 094. |
| L-001 Spec Index | PASS | Index reads SPEC-003 0.21, SPEC-005 0.35.2, SPEC-015 0.4, SPEC-016 0.1.16. |
| L-001 Depends-on pins | **FAIL** | Grep of every live spec's `**Depends on:**` line: [[Collection Import]] 0.21 pins `[[Physical Copies and Folders]] v0.3` (its own frontmatter `pins:` says 0.4, and IMP-081 cites COPY-067); [[Deck Import]] 0.27 pins it at v0.3 too (the H-958 change moved only its SPEC-003 pin). Everything else reads 0.4 / 0.21 / 0.1.16 / 0.35.2. Row H-962. |
| L-004 | PASS | SPEC-015's other pins (SPEC-001 0.6.1, SPEC-006 0.27, SPEC-007 0.24.1, SPEC-010 0.28.3, SPEC-014 0.4.11) and SPEC-003's SPEC-001 0.6.1 match the Index. |
| L-011 labels | **FAIL** | IMP-081's source marks only "title, explanation, button texts, row format, (e) and (i)" as *default, proposed*; the SPEC-003 Open questions H-958 block calls the deck sentence (f), the Undo (g) default too, and (d) one write set (COPY-105) and (h) wishlist (WISH-072) are *default, proposed* in the specs they come from. COPY-067's source does not mark (a)'s "quantity rose" rule default while Open question 22 does. SPEC-015's Open-questions header says "everything below is *default, proposed*" but item 24 is RJ's words. Row H-963. |
| L-014 | n/a | No "Impacts on other notes" list in SPEC-015, SPEC-003 or SPEC-016. |
| Testable ACs (H-958 Accept) | **FAIL** | Example data for ACs 24 to 33: Jinx Aggro, Kennen Tempo, Rakan Midrange all present and each needing 2 Ion Arc "unless an AC says otherwise". AC 26 (Kennen holds 0, import 1 + 1 in Main binder), AC 29 (Kennen holds 0, import 2) and AC 30 (Kennen short 1 Ion Arc) state no holding for Jinx Aggro, which is older; by COPY-067 (b) Jinx takes the copies first, so the stated result needs Kennen alone or Jinx full. The builder tested them with Kennen alone (reasonable, but an assumption). AC 24 "Kennen Tempo takes 1 (held 1 of 2)" reads like a start state next to "Given all three decks hold 0"; the builder read it as the result, which is the only reading consistent with 3 copies. AC 27 is consistent either way (the new copy is excluded). Row H-961. |
| V-009 | PASS | Specs have numbered requirements and Given/When/Then; new wikilinks ([[Brief H-959 Import Fill Step]], [[Physical Copies and Folders]], [[Collection Import]], [[Wishlist]]) resolve. |
| Brief H-959 | NOTE | §3 "Card name at weight 500, the rest muted" is not built: each row is one muted string (`.fill-rows`, `fillRowText`). Not in H-960's Accept; no row filed. |
| Browser a11y / design audit | SKIPPED | Not in the Accept; the step's focus, list labelling, status and alert regions, button order and Saving state are covered by `fill-step.spec.ts`. No real-browser probe run. |

## Retry 1

Retry 1 of H-958 with H-961, H-962, H-963 (commit 549f94e, text only; compared with ffd393c and `origin/dev`). No file under `web/`, `services/` or `data/` changed since the H-960 PASS, and no AC outcome changed, so the unit tests were not re-run.

2026-12-09 · H-958 (retry 1) · FAIL · L-001, L-003, L-011, L-017, V-009, H-961/H-962/H-963 Accepts · IMP-081 (c) "fill is the default and primary action" unlabelled in the source while Open question (1) calls it default, proposed (H-964)
2026-12-09 · H-961 · PASS · L-017, L-003 · none
2026-12-09 · H-962 · PASS · L-001 · none
2026-12-09 · H-963 · FAIL · L-011 · see H-958 retry 1 (H-964)

| Check | Result | Detail |
|---|---|---|
| L-017 / H-961 | PASS | Applied the example data (Jinx Aggro 2026-11-01, Kennen Tempo 2026-11-10, Rakan Midrange 2026-11-20, each needing 2 Ion Arc; Ion Arc owned 0, places empty, unless stated) to ACs 24 to 33. AC 24: 3 copies, Jinx 2, Kennen 1 ("now holds 1 of 2"), Rakan 0 and not listed, Card Inbox 0: follows (b), (d). ACs 26, 29, 30 now say Jinx Aggro and Rakan Midrange have no Ion Arc (or Gust) in their lists, and the example-data block says such an AC overrides the 2-per-deck need, so only Kennen Tempo is short and each stated result follows. AC 27 (excluded new copy) and AC 28 (locked / read-only) follow whatever the other decks hold. AC 32: Rakan (newer than Kennen) is also short 2 but Kennen is older, so "Kennen takes the 2 added copies" follows; its second Given (3 copies held by a deck needing 2) is odd but its result (no added card, no step) follows. AC 33 follows AC 24. |
| H-960 tests vs ACs 24, 26, 29, 30 | PASS | `core/copies/import-fill.spec.ts`: AC 24 uses all three decks with 3 × OGN-012 and expects Jinx 2, Kennen 1, Rakan unlisted; ACs 26, 29, 30 use Kennen Tempo as the only deck, the same state as "the other decks have no Ion Arc in their lists". `collection-import-fill.spec.ts` AC 52 / AC 24 uses Jinx and Kennen only (Rakan takes 0 either way). No builder row needed. |
| L-001 / H-962 | PASS | Spec Index: SPEC-003 0.21.1, SPEC-015 0.4.1. Frontmatter: SPEC-003 0.21.1 with `pins: "SPEC-015 0.4.1"`, SPEC-015 0.4.1. Grep of every live spec's `**Depends on:**` line: Accounts and Sync, Deck Import, My Collection, Test Data, Trades, Wishlist pin SPEC-003 0.21.1; Collection Import, Deck Import, Friends and Visibility, My Collection, Test Data, Trades, Wishlist, Your Decks Ownership View, Home Page pin SPEC-015 0.4.1; SPEC-015 pins SPEC-003 0.21.1. Only lower pins: Shared Cards and Lock-in (superseded, SPEC-008) and a historical v0.2 note in Test Data. No open `todo` row cites an older SPEC-015 or SPEC-003. |
| L-011 / H-963 COPY-067 | PASS | Source marks (a) "quantity rose", (b) read-only, (e), (g), (i), (k) *default, proposed*; Open questions 19 to 23 match those clauses (23 Undo = COPY-064, labelled default there); the header now says 19 to 23 are default and 24 is RJ's words; RJ's quotes unchanged. |
| L-011 / H-963 IMP-081 | **FAIL** | Source now marks title, explanation, button texts, row format, (d), (e), (f), (g), (h), (i) *default, proposed*, matching Open-question items (2) to (5). But (c) "**Add and fill decks** ... the default and the primary action" is not in that list (the label says only "(c)'s skip choice" follows RJ), while Open question (1) says "'fill' is the default choice" is *default, proposed*. The rest of (b) (every deck listed, the list scrolls, locked / read-only / unaffected decks not listed) and of (c) (Back and Cancel write nothing, Saving state) is in neither RJ's quoted words nor the default list. Row H-964. |
| L-003 | PASS | ACs 24, 26, 29, 30 each named by a test title (`import-fill.spec.ts` lines 84, 102, 166, 171; `fill-step.spec.ts` AC 26); ACs and COPY-067 text agree. |
| V-009 | PASS | Wikilinks added in 549f94e resolve; specs keep numbered requirements and Given/When/Then; all 13 changed files are CRLF only. |
| V-008, V-010 to V-012 | SKIPPED (no code changed since the H-960 PASS) | `git diff ffd393c HEAD -- web services data` is empty. |

## Retry 2

Retry 2 of H-958 with H-963 (retry 1), H-964 and H-985 (commits dac836f text only, 3da2066 code; compared with f3ac34e and `origin/dev`).

2026-12-09 · H-958 (retry 2) · FAIL · L-001, L-011, V-009, H-958 Accept · SPEC-003 Summary v0.21 bullet and the Open questions H-958 block do not give IMP-081's default clauses the label's source (H-986)
2026-12-09 · H-963 (retry 1) · FAIL · L-011 · see H-958 retry 2 (H-986)
2026-12-09 · H-964 · FAIL · L-011, L-001 · "fill is the default and primary action" is *default, proposed* in the label and Open question (1) but absent from the Summary (H-986)
2026-12-09 · H-985 · PASS · V-008 (test 175 files / 2729 tests, lint, build), V-010, V-011, V-012, NG0 scan, H-985 Accept · none

| Check | Result | Detail |
|---|---|---|
| V-008 unit | PASS | `npm test -- --watch=false`: 175 files, 2729 tests passed, exit 0. |
| NG0 scan (L-002 style) | PASS | No `NG0` code and no unhandled error in the run output (only jsdom `scrollTo` not-implemented lines). |
| V-008 lint / build | PASS | `npm run lint` all files pass; `npm run build` complete, exit 0. |
| V-010 / V-011 / V-012 | PASS | Added web lines: no metagame terms, no Firebase or AWS import, no `RGAPI-` in tracked files outside `brain/`. |
| H-985 Accept | PASS | `import-dialog.ts` wraps the card name in `<span class="fill-card">`, `.fill-card { font-weight: 500 }`; test `fill-step.spec.ts` "H-985 / Brief H-959 §3: the card name in each fill-step row renders at font-weight 500" reads `getComputedStyle(...).fontWeight === '500'` on every row and the row text is unchanged ("Ion Arc · 2 · from Card Inbox"). NOTE: the name inherits `--color-text-muted` from `.fill-rows`; Brief §3 mutes only "the rest", but the Accept names weight only. No row filed. |
| L-001 pins (0.21.2) | PASS | Spec Index SPEC-003 0.21.2; frontmatter 0.21.2. Grep of every live spec's `**Depends on:**` line: Accounts and Sync, Deck Import, My Collection, Test Data, Trades, Wishlist, and SPEC-015 pin SPEC-003 0.21.2. Only lower pin: Shared Cards and Lock-in (superseded). |
| L-011 IMP-081 label vs RJ's words | PASS | Label: RJ's words cover only the step before saving, which decks take which cards, and the skip; every other clause of (a) to (c) and (d) to (j) is *default, proposed*. Each clause checked against the H-958 Request quotes; no clause outside them is labelled RJ. RJ's quotes are verbatim in the label and the Open questions. |
| L-011 Summary | **FAIL** | SPEC-003 Summary v0.21 bullet, after "RJ picked 'Ask first'", says the step shows "which cards and **from which place**", "Skipping, or **nothing short, commits as before**", "**the one Undo restores the decks too**", and marks only "the step's name, buttons and sentences" *default, proposed*. The label (row format, (a) no step, (g) Undo) and Open question (4) call these default; the Summary leaves them under the RJ sentence. It also never says "fill is the default and primary action" is *default, proposed* (H-964 Accept: label, Summary and Open question (1) alike). Row H-986. |
| L-011 Open questions | **FAIL** | The H-958 Open-questions block lists (1) to (5) but not three clauses the label marks default: (a) "a Replace asks after its confirmations, and the exact moment", (d) "the one write set (COPY-105)", (h) "the wishlist note"; SPEC-015 Open questions 19 to 24 cover neither (d) nor (h). Retry 1 counted (d) and (h) as matched: MISSED. Row H-986. |
| L-011 COPY-067 | PASS | Unchanged since retry 1 (SPEC-015 diff is pins and history only). |
| V-009 | PASS | All 10 changed brain files CRLF only; wikilinks in [[Collection Import]] resolve; numbered requirements and Given/When/Then kept. |
| origin/dev | NOTE | `origin/dev` is 3 commits ahead (H-965 domain swatches); a test merge conflicts only in `brain/` files (SPEC-015, Spec Index, Trades, Wishlist, Handoff Board, Session Log, Validator Ledger and Lessons), no `web/` conflict. |
| Design skills | SKIPPED | A font-weight change only; covered by the computed-style test. |

## Retry 3

Retry 3 of H-958 with H-963 (retry 2), H-964 (retry 1) and H-986 (commit 8885f4a, spec text only; compared with e0b7e4b). No file under `web/`, `services/` or `data/` changed since the retry-2 unit run (2729 pass), so V-008 was not rerun.

2026-12-09 · H-958 (retry 3) · FAIL · L-001, L-011, V-009, H-958 Accept · SPEC-015 Summary COPY-060…067 bullet leaves COPY-067 default clauses under the RJ heading (H-987)
2026-12-09 · H-963 (retry 2) · FAIL · L-011 · SPEC-015 Summary vs COPY-067 label (H-987)
2026-12-09 · H-964 (retry 1) · PASS · L-011, L-001 · none
2026-12-09 · H-986 · PASS · L-011, L-001, V-009 · none

| Check | Result | Detail |
|---|---|---|
| L-011 IMP-081 label vs RJ's words | PASS | Unchanged since retry 2: RJ's words cover only the step before saving, which decks take which cards, and the skip; (a) to (j) every other clause *default, proposed*. RJ's quotes ("ccards" included) verbatim and untouched in the diff. |
| L-011 SPEC-003 Summary | PASS | v0.21 bullet: under RJ only the request, "Ask first", "shows which decks take which cards and lets the user skip the fill"; then "RJ's words stop there. Everything below is *default, proposed*": deck list, places, Add and fill decks "(the default and primary action)", Replace after its confirmations, one write set, notice, Undo, wishlist, names and sentences. No IMP-081 default clause left under RJ. NOTE: "Skipping ... commits as before (copies in Card Inbox)" is listed as default while the label puts the skip under RJ (an under-claim, not filed). |
| L-011 SPEC-003 Open questions | PASS | H-958 block now lists every label default: (1) title, explanation, buttons, row format, total, fill as primary, every row listed / scrolls / locked, read-only and unaffected not listed, no step when nothing moves, Back / close / Cancel, Saving, (a) Replace timing, (d), (h), (j); (2) (f); (3) (e); (4) (g); (6) (i). |
| L-011 COPY-067 label and Open questions | PASS | Source now marks the lead's one write set and the COPY-060 wishlist note default; new Open question 25 covers both; 19 to 23 and 25 default, 24 RJ's words; header matches. (i) and (k)'s notice part are listed in SPEC-003 Open questions (1), (2) (cross-spec, accepted). |
| L-011 SPEC-015 Summary | **FAIL** | Line 31, COPY-060…067 bullet, under "Key rules (RJ unless marked *default, proposed*)" and "v0.4 (H-958, RJ ...)": "Each unlocked, **writable** deck" (COPY-067 (b) read-only, Open question 19), "Skip, **or nothing short**, leaves the copies in Card Inbox" (COPY-067 (i)), "The import's Undo restores the decks' copies too (COPY-064)" (COPY-067 (k), Open question 23) and "a card the import added" ((a), Open question 22) are unmarked; only "It only takes, never releases" is marked. Retries 1 and 2 checked COPY-067's label and Open questions but not this Summary: MISSED. Row H-987. |
| L-011 WISH-072 | PASS | Label: v0.1.16 import-fill clause *default, proposed*; new Open question 18 lists it; the Summary's WISH-070…077 bullet does not mention it (absent is allowed). NOTE: the Summary line "**Open:** none for RJ" now disagrees with Open question 18 (folded into H-987). |
| L-001 pins | PASS | Spec Index SPEC-003 0.21.3, SPEC-015 0.4.2, frontmatter matches. Every live Depends-on line and `pins:` citing them reads 0.21.3 / 0.4.2 (Accounts and Sync, Deck Import, Friends and Visibility, My Collection, Trades, Wishlist, Test Data, Your Decks Ownership View, Home Page, SPEC-003, SPEC-015); only lower pin Shared Cards and Lock-in (superseded). Older numbers left are history text. |
| V-009 | PASS | 13 changed files; `git ls-files --eol`: index LF, worktree CRLF, as before. Wikilinks in changed lines resolve; numbered requirements and Given/When/Then kept. **SPEC-016 Open question 18 without a version bump:** not a V-009 break: V-009 does not govern versions, a dated Changelog line ("Open-question-only fix 2026-12-09 (H-986; no version bump ...)") records it, and no requirement or AC changed, so consumers' 0.1.16 pins stay true. NOTE: SPEC-016's own 0.1.14 bumped for Open-question text, so the convention is inconsistent; the Spec Index SPEC-016 cell does not mention the fix. |
| H-964 Accept | PASS | Every clause of (b) and (c) has a source; fill-as-primary *default, proposed* in label, Summary and Open question (1). |
| H-986 Accept | PASS | Summary and Open questions match IMP-081's label (above); pins moved. |
| Code / tests | SKIPPED | No code changed since retry 2 (`git diff e0b7e4b..HEAD --stat`: brain only). |

## Retry 4

Retry 4 of H-958 with H-963 (retry 3) and H-987 (commit 742b07c, spec text only; compared with bbce75a). 13 files under `brain/` changed; nothing under `web/`, `services/` or `data/`, so V-008 was not rerun (2729 pass at retry 2).

2026-12-09 · H-958 (retry 4) · FAIL · L-001, L-011, V-009, H-958 Accept · COPY-030 (f) "many-decks" default vs RJ's "any decks"; SPEC-015 Summary Open line; COPY-067 (b) `id` tie-break; Spec Index SPEC-015 0.4 / SPEC-003 0.21 cells (H-988)
2026-12-09 · H-963 (retry 3) · FAIL · L-011 · COPY-067 (b) "then `id`" unlabelled; COPY-030 (f) disagrees with COPY-067 (b) (H-988)
2026-12-09 · H-987 · FAIL · L-011, L-001, V-009 · Summary bullet and SPEC-016 Open line fixed, but its new COPY-030 source marks "many-decks" *default, proposed* (H-988)

| Check | Result | Detail |
|---|---|---|
| L-011 SPEC-015 Summary COPY-060…067 bullet | PASS | Clause by clause vs COPY-067's source: "unlocked" (RJ's locked-deck sentence), "short of a card it needs", "any free copy" (RJ), writable and "added"/"quantity rose" marked default; `createdAt` order and "filled as far as it can before the next" ("Created first" option text; (d) not labelled default, consistent); "only takes" default; Ask first and the skip RJ; nothing short, the Fill button and Undo default. RJ quotes verbatim ("ccards" untouched). |
| L-011 COPY-030 (f) source (changed in H-987) | **FAIL** | New text: "the take-only, **many-decks**, added-cards-only and writable-only details of (f) are *default, proposed*". "Many decks" is RJ's request ("auto update **any decks** that is needing that card"); COPY-067 (b) and the SPEC-015 Summary give every short deck to RJ, and no Open question lists "many decks" (grep "many deck": only COPY-030). Same clause, two sources. Row H-988. |
| L-011 COPY-067 (b) | **FAIL** | "sorted by `createdAt` ascending, **then `id`**": the tie-break is not in RJ's words ("Oldest deck by creation date gets filled first."), not in the source's default list, and in no Open question (19 to 25). Retries 1 to 3 missed it. Row H-988. |
| L-011 SPEC-015 Summary "Open:" line | **FAIL** | "RJ answered Open questions 3 to 18 ... Unconfirmed: the details marked *default, proposed* in COPY-009 and COPY-035, and other tags that no Open question covered." It leaves out Open questions 19 to 23 and 25 (*default, proposed*, not asked of RJ), the same fault H-987 fixed in SPEC-016's Open line. Row H-988. |
| L-011 Spec Index rows | **FAIL** | SPEC-015 cell 0.4: "(... RJ 2026-12-09, chat ...): new COPY-067 import fill (unlocked, **writable** decks short of a card **the import added** ..., **take only**); ... new 19 to 24 (*default, proposed*)": default clauses under RJ, and 24 is RJ's words (the spec's own 0.4 changelog says "19 to 23 *default, proposed*; 24 records RJ's words"). SPEC-003 cell 0.21: "(RJ 2026-12-09, chat ...): New IMP-081 (the **"Fill your decks?"** step, accept or skip, **one write**, **plan-changed line**)": title, one write and re-check are *default, proposed* in IMP-081. The 0.4.3 / 0.21.4 cells are fine. Row H-988. |
| L-011 SPEC-003 Summary, IMP-081, Open questions | PASS | Unchanged rules; Summary bullet keeps only the request, "any free copy", "Created first", "Ask first" with the skip and the locked sentence under RJ. NOTE (not filed, as retry 3): "a skip commits as before, copies in Card Inbox" reads as default in the Summary while IMP-081 (c) and SPEC-015's Summary give it to RJ's skip (under-claim, wording ambiguous). |
| L-011 SPEC-016 | PASS | "**Open:**" line names Open question 18 (*default, proposed*); WISH-072 label and Open question 18 agree; WISH-070…077 Summary bullet does not mention the fill. |
| L-011 SPEC-005 | PASS | 0.35.2 changes only ACs 59 and 62 ("whose fill the user skipped"); no RJ credit for the fill. |
| L-001 pins | PASS | Spec Index SPEC-003 0.21.4, SPEC-015 0.4.3, SPEC-016 0.1.17 match frontmatter. Every live Depends-on line and `pins:` reads 0.21.4 / 0.4.3 / 0.1.17 (Accounts and Sync, Collection Import, Deck Import, Friends and Visibility, Home Page, My Collection, Physical Copies and Folders, Test Data, Trades, Wishlist, Your Decks Ownership View); lower numbers left are history text (Test Data "0.15 (pin-only, H-197)", "SPEC-016 0.1.4 to now"; SPEC-005 "SPEC-015 v0.1.1, SPEC-016 v0.1 (v0.24 ...)") and superseded Shared Cards and Lock-in. |
| V-009 | PASS | 13 changed files, `git ls-files --eol` i/lf w/crlf for all; wikilinks in added lines resolve; requirement IDs and Given/When/Then kept. |
| H-987 Accept | FAIL | Summary clause by clause: met; SPEC-016 Open line: met; RJ words unchanged; pins moved. But the patch's new COPY-030 source text puts a clause of RJ's request under *default, proposed* (above). |
| Code / tests | SKIPPED | No code changed since retry 2 (`git diff bbce75a..HEAD --stat`: brain only). |

## Retry 5

Retry 5 (last) of H-958 with H-963 (retry 4), H-987 (retry 1) and H-988 (commit f31429c, spec text only; compared with 96c26ce). 12 files under `brain/` changed (SPEC-015 0.4.4, SPEC-003 0.21.5, Spec Index, pins in 8 specs, board); nothing under `web/`, `services/` or `data/`, so V-008 was not rerun (2729 pass at retry 2). Lessons applied: L-011 in full, L-001, plus V-009.

2026-12-09 · H-958 (retry 5) · FAIL · L-001, L-011, V-009, H-958 Accept · Spec Index SPEC-015 0.4 entry still says "new 19 to 24 (*default, proposed*)"; SPEC-003 0.21 entry's "*Default, proposed:*" runs over IMP-049 and COPY-067 (H-989, needs-RJ)
2026-12-09 · H-963 (retry 4) · PASS · L-011 · IMP-081 and COPY-067 labels, Summaries and Open questions agree clause by clause
2026-12-09 · H-987 (retry 1) · PASS · L-011, L-001 · SPEC-015 Summary bullet clause by clause, SPEC-016 Open line, pins
2026-12-09 · H-988 · FAIL · L-011, L-001, V-009 · items (1) to (3) met; item (4) half met: SPEC-015 0.4 cell still calls 24 *default, proposed* (H-989)

| Check | Result | Detail |
| --- | --- | --- |
| L-011 COPY-030 (f) | PASS | "any decks" is RJ's request; take-only, added-only, writable-only *default, proposed* (Open questions 19, 20, 22), same as the Summary and COPY-067. |
| L-011 COPY-067 (b) tie-break | PASS | `id` tie-break *default, proposed* in the source and (b), new Open question 26; Summary credits RJ only with `createdAt` order. |
| L-011 SPEC-015 Summary + Open line | PASS | Bullet: RJ credit only on the request, "any free copy" (with "if it needs any of the new cards"), "Created first", "Ask first" + skip; writable, "quantity rose", take only, nothing short, Undo marked default. Open line names 19 to 23, 25, 26 default and 24 RJ's. |
| L-011 SPEC-015 Open questions | PASS (NOTE) | 19 to 26 match the COPY-067 default list, except (i) no step and (k) no separate notice, which are covered by SPEC-003's H-958 Open question (1) and (2), not by a SPEC-015 item. (j) "pure and deterministic" is unlabelled under RJ; a technical restatement, not a product choice. |
| L-011 SPEC-003 Summary, IMP-081, Open question | PASS | Summary credits RJ with the five allowed items and the skip; the Card Inbox result of a skip is called a design rule (IMP-049); every other clause listed default. IMP-081 source and Open question (1) to (6) agree; (5) names SPEC-015 19 to 23, 25, 26. |
| L-011 Spec Index cells | FAIL | (1) line 26, SPEC-015 0.4 entry: "Open question 7 reopened, new 19 to 24 (*default, proposed*)" contradicts "the locked-deck sentence (Open question 24)" in the same entry. (2) line 14, SPEC-003 0.21 entry: "*Default, proposed:* New IMP-081 (...); IMP-049, IMP-052, IMP-073 (deck sentence) and IMP-075 cover the fill; ACs 52 to 57; rules in SPEC-015 0.4 COPY-067." puts RJ's skip (IMP-049) and COPY-067's RJ rules under the default label. |
| L-011 RJ words | PASS | Quotes in SPEC-015, SPEC-003 and the H-958 row unchanged; no RJ credit outside the five allowed items. |
| L-001 pins | PASS (NOTE) | Spec Index SPEC-003 0.21.5, SPEC-015 0.4.4 match frontmatter; Depends-on / `pins:` at 0.21.5 / 0.4.4 in Accounts and Sync, Collection Import, Deck Import, Friends and Visibility, Home Page, My Collection, Physical Copies and Folders, Test Data, Trades, Your Decks Ownership View. NOTE: SPEC-016 Wishlist still pins SPEC-003 0.21.4 / SPEC-015 0.4.3 on purpose (loop/H-970-ui-tweaks has SPEC-016 0.2); builder row H-960 cites 0.4 / 0.21 (the build reads the current text). |
| V-009 | PASS | All 12 changed files CRLF throughout; wikilinks in added lines resolve; requirement IDs and Given/When/Then kept. |
| Audit spot-check | NOTE | The spec-writer's audit says the Spec Index cells are fixed and lists (i), (k) as covered by SPEC-015 Open questions; neither holds as written (see above). |
| Code / tests | SKIPPED | No code changed since retry 2 (brain only). |

Last retry: the two remaining lines go to RJ as one row, H-989 (needs-RJ, P2).
