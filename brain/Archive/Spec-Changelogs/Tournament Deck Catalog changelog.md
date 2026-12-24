---
tags: [archive, changelog]
archived: true
archived_on: 2026-11-23
reason: spec changelog
superseded_by: "[[Tournament Deck Catalog]]"
---
# Tournament Deck Catalog changelog

Moved out of [[Tournament Deck Catalog]] on 2026-11-23 (H-039). Newest first. New changelog entries for the spec go here.

- 0.6 (2026-11-24, H-171, [[ADR-0007 Firebase Accounts and Firestore]] amendment 2, account-only): CAT-077 now saves
  the copy in the signed-in user's account (browser = cache only, SPEC-010 SYNC-140…SYNC-145; ADR-0005 #1
  superseded), CAT-078 gate always on (no local-only exception, "legacy local deck" wording gone). New CAT-079:
  smooth scrolling for the event list and decklist rows, no page numbers or Previous / Next, rule defined in
  SPEC-007 COLL-093. ACs 23 (event list scrolls without pages) and 24 (gate always on). Definitions, data-contract
  comment and Summary reworded.
- 0.5.1 (2026-11-25, H-160, finishing H-071 against SPEC-010 v0.11 "Impacts"): CAT-077 "stores the copy in the
  browser only" now reads by mode (local-only mode: browser only; account-required mode: a browser cache of the
  signed-in account, cleared on sign-out); its no-popularity-data rule is unchanged (SYNC-102). New CAT-078
  (SYNC-009 gate note: no Add / In your decks / Add another copy control while the gate is not open; Tournaments
  stays public). The `TournamentDeckSource` storage comment follows.
- 0.5 (2026-11-23): H-050. Versions the H-044 copy change already in the text: user-facing strings use lower-case
  "your". CAT-076 and AC16 confirmation `Added to Your decks` → `Added to your decks`; CAT-074 and AC17 button
  `In Your decks` → `In your decks`; CAT-070 action "Add to Your decks" → "Add to your decks", with the same change
  wherever the action is quoted (Summary, Purpose, Definitions, CAT-032, CAT-053, section heading, data-contract
  comment, ACs 16, 17, 18). No requirement meaning changes. Consumer pins updated: SPEC-005 Summary and SPEC-006
  Summary now name SPEC-004 v0.5.
- 0.4 (2026-11-23): H-039. CAT-021 table row fixed (source in its own column); CAT-071 cites SPEC-006 DECK-065; CAT-073 trims the default name to 80 characters like DECK-062; removed the stale open question about SPEC-006 v0.1's source shape. Summary block added; changelog moved to this archive note.
- 0.3 (2026-11-23): H-035: CAT-050 compares by `cardKey`; `BannedCardRef.kind` looked up from `banlist.json` via SPEC-002
  `banStatus()` (LEGAL-B10) (CAT-017, mapping table, AC21); CAT-072 states `TournamentDeckSource` is the tournament variant of
  SPEC-006's single `DeckSource`; ADR-0006 Gate H-036: default name `<Legend>: <pilot> (<placingLabel>, <event name>)`
  (CAT-073, AC16), `In Your decks` button + `Add another copy` link (CAT-074, AC17); sources added for CAT-021, CAT-022,
  CAT-053; open questions refreshed (removed the notes-bucket item and the answered duplicate question). H-037: one meaning
  for `legal_as_of` = event start date, `asOf` = check date (CAT-017, CAT-018, data contract, mapping table, AC20); new
  CAT-037 shared display rules (dates `Nov 23, 2026`, incomplete = `Not fully checked`) applied to CAT-041, CAT-045 and ACs
  8, 10, 15, 16, 22.
- 0.2 (2026-11-23): applied [[ADR-0006 Two Imports - Collection and Decks]] and [[ADR-0005 MVP Product Defaults]]
  decision 3: catalog shown on the Tournaments screen only; removed CAT-042, CAT-043, CAT-044 (Your decks toggle,
  empty state, persistence); historical lists shown by default with label (CAT-040, CAT-041). Added "Add to Your decks"
  (CAT-070…CAT-077, `TournamentDeckSource`) and legality display (CAT-045, CAT-046). H-016: format id `standard`;
  `cardKey` replaces `cardId`; `DecklistLegality` now derived from SPEC-002 `LegalityResult` (historical = LEGAL-016
  fails today, `legalAtEvent` = LEGAL-016 at event start, tri-state `verdict` replaces `legalNow`, `checkedAsOf` →
  `asOf`, `banListVersion` → `banListDataVersion`, added `catalogVersion`, `bannedCards[]` carry `cardKey`/`zone`)
  with a mapping table. H-017: AC7 rewritten with a genuinely unknown name, AC7a added. H-018: ADR-0003 references
  linked, CAT-004 no longer cites a non-existent CAT-030 tie-break; CAT-028 uses exact `nameKey` lookup with no
  alias table. ACs 10 and 14 rewritten (no "Decks I can build"); ACs 15–19 added. Decklist template: `format: standard`,
  `placing` = published rank.
- 0.1 (2026-11-23): draft. Event and decklist models, JSON storage, Riot text conversion, display order,
  historical-list handling (default excluded from "Your decks" with toggle), duplicate handling,
  ADR-0003 prohibitions.

## Moved 2026-12-24
### Summary as it stood on 2026-12-24 (SPEC-004 0.9.2)
> Read this first. Full detail below only if needed.

**Purpose:** store and show published tournament results (events and their full Top 8, placings as published) on the Tournaments screen. Legality is computed by [[Deck Legality]]; no metagame statistics (ADR-0003).

**v0.9.2 (H-1226, 2026-12-14; text only; *default, proposed*, none is RJ's decision):** CAT-080 gets one line for the caption's capitals: the caption is typeset in capitals by CSS (`.panel-bar` `text-transform`), and Chrome's computed accessible name and the copied text are upper case ("RIFT BUILDER / TOURNAMENTS"), measured on Home at 1440 and 390 on 2026-12-11 (H-1221). The H-1221 WIP's claim that a screen reader and copy-paste read the mixed case is not written, because Chrome does not do it. No behaviour change. Home's captions follow ([[Home Page]] 0.2.1).

**v0.9.1 (H-1420, 2026-12-13; copy and layout; RJ, chat, 2026-12-13, verbatim: "Bugs + all copy as proposed"):** CAT-080 drops the line "Winning decks will appear here.", the page lede, the "Example " event-name prefix and the per-row "Top 8" chip ([[Copy Review]] H10, H11, HOME-C4). *Default, proposed* (operator, H-1420), not RJ's words (Open question "CAT-080 defaults"): the 390 bug fix, all eight placings of the example Top 8 visible at 390 wide, wrapping onto more lines, with no horizontal scroll in the panel (Home finding 2 offered "All eight placings reachable, or a clear cue that it is cut"; the default takes "reachable"); the caption chip form, the panel being inert and the replacement rule stay defaults too. Home's copy of the panel follows ([[Home Page]] 0.2.0).

**v0.9 (H-1211, 2026-12-11; text only; RJ, chat, 2026-12-11, verbatim: "Go with idea B (layout does the separating) i like those chips too"):** CAT-080's caption no longer quotes a middle dot: "Rift Builder / Tournaments" with an "Example" chip. RJ's words give the direction (chips and layout instead of the `·`); the caption wording is *default, proposed* ([[Brief No Middle Dot]]). Builder row H-1212.

**v0.8 (H-785, RJ 2026-12-01, chat, R-27 "27 - yes"):** new CAT-080: until real events are loaded, Tournaments shows Home's example Top 8 panel labelled "example" (inert, no deck controls) with the line "Winning decks will appear here." (removed in v0.9.1), and the real list replaces it as soon as one event exists. Builder item to follow (Handoff Board).

**Key requirements**
- CAT-001/010: event and decklist models; placing label and pilot copied verbatim (CAT-011/012).
- CAT-001 / CAT-002 / CAT-006 (v0.7, H-167, from [[Tournament Results]] facts 7 to 9, as of 2026-11-24; the note's status is `unverified`): the RC Europe event `name` is **"Riftbound Regional Championship: Europe"** (Riot's name); Riot published **no bracket or match results** for it (only the Top 8 order and the winner), so the catalog has **no bracket model** (CAT-006); Riot printed **no player total**, so `playerCount` is `null` and derived counts are not data (CAT-002).
- CAT-013/014: card entries `{ cardKey, name, qty }`; main deck stored without the Chosen Champion.
- CAT-016/017: legality is never stored as source data; computed with `asOf` = the check date.
- CAT-020/021: one `data/events/<event-id>.json` per event; ids `<YYYY-MM>-<slug>` and `<event-id>-<rank>`.
- CAT-025/028: curated manual import; exact `nameKey` lookup, unknown names block the import.
- CAT-037: shared display rules (dates `Nov 23, 2026`, `incomplete` = "Not fully checked").
- CAT-040/041: historical lists shown by default, labelled `Contains cards banned since <date>`.
- CAT-045: legality label mapping (historical, illegal, incomplete, legal).
- CAT-070…074: one-click "Add to your decks" via SPEC-006 (DECK-060…065); default name trimmed to 80; "In your decks" / "Add another copy".
- CAT-077/078 (v0.6, account-only): the copy is saved in the signed-in user's account (the browser only caches it, SPEC-010 SYNC-140…); the deck controls are hidden while the SYNC-009 gate is not open (Tournaments stays public).
- CAT-079 (v0.6): smooth scrolling: the event list and decklist rows scroll continuously with no pagination, no page numbers (rule: SPEC-007 COLL-093).
- CAT-060…064 (MUST NOT): no play/win rates, tiers, shares, aggregates or player ratings.

**Shared types:** `TournamentEvent` · `CatalogDecklist` · `CardEntry` · `EventFile` (one file) · `DecklistLegality` (computed legality view) · `BannedCardRef` · `TournamentDeckSource` (defined in SPEC-006, mirrored here).
**Depends on:** [[Card Data Model]], [[Deck Legality]], [[Deck Import]]. **Consumers:** Tournaments screen; copies land in [[Your Decks Ownership View]].
**BLOCKED:**
- Needs research: verbatim Riot decklist text layout (CAT-026).
- Resolved in 0.7 (H-167, [[Tournament Results]] facts 7 to 9): the official event name, that no bracket was published, and that no player total was printed (see CAT-001, CAT-002, CAT-006, CAT-011).
- Policy: whether copying decklists from Riot articles is allowed (H-011); CAT-025 stays manual.

### Changelog entries
- 0.8 (H-785, 2026-12-01; RJ 2026-12-01, chat, R-27): new CAT-080 (example Top 8 panel on Tournaments until real data, labelled "example", inert, replaced by the CAT-030 list). No data, model or other requirement changed.
Note (2026-11-25, H-291, no version bump, no requirement change): RJ closed the two 0.7 open questions with the 0.7 defaults (official name everywhere; no event structure in the header); see Open questions. Current: 0.7 (2026-11-25, H-167, from [[Tournament Results]] facts 7 to 9: RC Europe `name` is `Riftbound Regional Championship: Europe` (CAT-001, examples, ACs 1, 2, 16, 17, `TournamentDeckSource.eventName`); new CAT-006 no bracket or match model; CAT-002 no official player total and derived counts are not data; CAT-011 source note; ACs 25, 26; three BLOCKED items resolved; pins SPEC-006 examples only). Previous: 0.6 (2026-11-24, H-171, ADR-0007 amendment 2, account-only: CAT-077 and CAT-078 without modes; new CAT-079 smooth scrolling, no pagination; ACs 23, 24). Earlier: 0.5.1 (2026-11-25, H-160). Earlier: 0.5 (2026-11-23). Full history: [[Tournament Deck Catalog changelog]] (archived). New entries go in the archive note.

