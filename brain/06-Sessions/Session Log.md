---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-06 to 2026-12-09]], [[Session Log 2026-12-02 to 2026-12-06]], [[Session Log 2026-12-01]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-25]], [[Session Log 2026-11-24 (late)]], [[Session Log 2026-11-24]], [[Session Log 2026-11-24 (day)]] and [[Session Log 2026-11-23 (early)]] (archived).

## 2026-12-09: RJ's answers part 2, orchestrator side session (combined PR #183)
- Recorded RJ's part 2 answers: ADR-0008 accepted ("I accept adr 0008 to keep empowered description empty"); H-1003, H-1018 "patch", H-1019, H-1021 and H-1028. Built keyword explanations (H-1000, H-1001), "master yi" search and Riot tag filters removed (H-1003), the Your tags filter (H-1027) and the Collection tag editor (H-1029).
- Validation part 2 ran 4 rounds; the final gate was green (lint, build, 2965 unit tests, 223 e2e). KW-012a (object keywords borrow by object phrase) took one extra spec-and-build round: it changes Gutter Guardian's Show Off text and the source card on 4 Stun rows only, checked on all 868 real keyword rows.
- Open for RJ: gate 2 UI review of the tag editor; H-1030 to H-1032 future tag ideas; H-997.

## 2026-12-09: H-1029 Collection tag editor, builder
- RJ: "Bring the tag editor only to collection"; on the defaults "Let's keep it for now" (bulk, merge, colours are H-1030 to H-1032). Built SPEC-007 0.28.1 COLL-125 to COLL-129 (ACs 62 to 72): Tags button beside Export CSV (icon on phones, also on the empty collection), Your tags dialog (create, rename, Exclude from decks switch with confirm, delete with confirm, no Undo), Tags section in the Collection card dialog (chips, ARIA combobox, create on the fly). Pure edits in `shared/collection/tag-edit.ts`, writes through `TagStore.save` only. A deleted tag leaves the Collection `tag` selection and URL and the deck editor's selection (other tab) with "1 filter value not found and was ignored". Tests: tag-edit.spec.ts, collection-page.spec.ts (H-1029 block), e2e tag-editor.e2e.ts (1440 and 390, AC 69 other pages). API Contracts v1.65.
