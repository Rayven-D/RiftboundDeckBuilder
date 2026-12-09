---
tags: [archive, changelog]
archived: true
archived_on: 2026-11-23
reason: spec changelog
superseded_by: "[[Card Data Model]]"
---
# Card Data Model changelog

Moved out of [[Card Data Model]] on 2026-11-23 (H-039). Newest first. New changelog entries for the spec go here.

- 0.6 (2026-12-09): H-948, from [[Riot Content API Live Shape]] L28 (image host named by RJ in chat 2026-12-09, checked by the orchestrator's GETs; Riot's own domain, not in Riot's docs). CARD-055: absolute image URL = media base `https://map.rgpub.io/public/riftbound/latest/` + `media[].url`, joined with one `/`; the base is a committed ingest default, `RIOT_MEDIA_BASE_URL` overrides it and an empty value writes no image URLs (*default, proposed*); new `art.illustrationUrl` (*default, proposed*). CARD-056: shown image `card_image_mockup`, RJ 2026-12-09 ("use the card_image_mockups for it as well sinec those are the full card arts"); `illustration` kept as art only; landscape note. CARD-005 restated (link only, no file in `data/`). Data contract comments, AC 15 rewritten. Open question 18 closed, 22 narrowed, 24 (landscape images, RJ) and 25 (versioned paths, hotlinking) new. `schemaVersion` stays `'0.3'`; `catalogVersion` unchanged by a base change (CARD-068).
- 0.5 (2026-12-08): H-941 part b, from [[Riot Content API Live Shape]] (L1-L22, live payload 2026-12-08) and payload counts by the spec-writer. The model reads the live response: CARD-009 live wrapper (`data.sets`, `metadata`), printings keyed by `id` with `collectorNumber` taken from the id (Riot's numeric number drops suffixes), new CARD-037 prefixed form (`R01a`, `T01`), CARD-036 accepts every live id form; card identity = `name` + `subtitle` with champion units named `"<name>, <subtitle>"` (CARD-012, CARD-018, CARD-019, *default, proposed*); CARD-039 Legend lookup by `"<champion>, <title>"` (*default, proposed*); flags from `superTypeIds` (CARD-026, CARD-027), `championTag` slug rule, tokens CARD-046, runes CARD-047 (30, all basic); domains from `domainIds` with `colorless` = no domain (CARD-025); stats with pip strings (CARD-028); variant rule list v1 from `recordType` (CARD-045; new kinds `special-alt`, `ultimate`); images from `media[]` with an unknown base address, `art.*Url` null until set (CARD-055, CARD-056); `keywords` always `[]`; no SAMPLE or preview source (CARD-006, CARD-008, CARD-044); set order observed alphabetical, kept as API order pending RJ (CARD-071). Snapshot `schemaVersion` `'0.2'` → `'0.3'`. Open questions 1-4, 7, 12, 14 closed; 18-23 new. Status stays `review`. Pins to SPEC-001 0.4.2 moved to 0.5 (pin-only) in SPEC-003, 005, 006, 007, 015, 016, 019 and the Spec Index. Builder item H-943.
- 0.4 (2026-11-25): H-165, from H-022 research ([[Ban List]] #10, [[Sets]] #6, [[Deck Construction Rules]] #17). New CARD-034 (MUST, `partial`): a lookup with no exact `nameKey` retries without one leading "the", exact match wins, unique match only, no alias table (so "Dreaming Tree" finds "The Dreaming Tree"); CARD-033 points to it; AC 6 rewritten (was `not-found`). CARD-023 promo codes OPP / JDG / PR stated with research status (legal by name is SPEC-002 LEGAL-C07, `partial`). New CARD-023a (`ARC` = Arcane Box Set, not a Standard set, `unverified` source). New CARD-044 (MAY, reserved SAMPLE marker, no field name, BLOCKED H-020) for SPEC-002 LEGAL-C10. Open questions 6, 12 updated, new 15–17. ACs 21–23. Data contract: comment only, `schemaVersion` stays `'0.2'`. Status `draft` → `review` (matching behaviour changed). Pins to SPEC-001 0.3 moved to 0.4 in SPEC-003, 005, 006, 007, 008 and the Spec Index.
- 0.3 (2026-11-23): H-039. CARD-016 `defaultPrintingId` SHOULD → MUST, with rationale (SPEC-007 COLL-012/014 are MUST and depend on it). Summary block added; changelog moved to this archive note. Data contract unchanged (`schemaVersion` stays `'0.2'`).
- 0.1 (2026-11-23): first draft (H-003).
- 0.2 (2026-11-23): H-015, H-017, H-026 (ADR-0005/0006). Shared contract: `domains`, `isChampionUnit`
  (renamed from `isChampion`), `isSignature`, `championTag`, `isPreview` are nullable, null = unknown
  (new CARD-029); overnumbered only as `variant.kind`; `type` verbatim + `category` enum
  `legend|champion|unit|spell|gear|rune|battlefield|token|unknown` with a mapping table (CARD-024);
  `cardKey` is the only playable-card key; new `catalogVersion` (CARD-068) and `variantRulesVersion`.
  CARD-036 set + collector-number lookup is now MUST; new CARD-037 collector-number normalization.
  New CARD-070 `printingSortKey` and CARD-071 `setOrder` (API order, no curated dates) for SPEC-007's
  default sort. New CARD-008 `CardSet.releaseStatus` (API only) for SPEC-002 set legality. Removed
  CARD-022 (curated release dates) and CARD-034 (curated alias table) per ADR-0005; CARD-050 external
  IDs is MAY + BLOCKED on H-011; CARD-051 no longer a curated file. CARD-015/016 use set order instead
  of release dates. Fixed AC5 (`Star-Crossed`/`Star Crossed` don't collide); AC6 now shows no alias;
  AC8/AC10 updated; new AC17–20. Schema version `0.2`.
