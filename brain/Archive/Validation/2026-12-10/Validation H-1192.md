---
tags: [loop, validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1192

2026-12-10 · H-1192 · FAIL (try 1) · checks: RJ words (L-011), grep of live spec text for /tournaments links, spec vs code, L-014 impacts, L-001 pin scan (script, HEAD baf6c1a, both H-1190 and H-1192 sets, todo/blocked rows, Spec Index, prose), L-019 paren count (script), wikilinks · failures: pins (H-1193 row cites SPEC-005 0.41, now 0.41.1), L-014 (two live 04-UI notes still show the removed links; no v0.35 impacts entry) → rows H-1195, H-1196

## Results
- **RJ words (L-011): PASS.** The quote "while were here, tournaments can still be linked from an empy deck list. let's remove all tournaments page linkage anywhere" is identical in all 12 places (SPEC-010 Summary, SYNC-150 (i), AC 117, Open questions 29 and 31, changelog; SPEC-017 Summary, HOME-024, Open question 7, changelog; SPEC-005 OWN-008, changelog; Spec Index). The label "RJ's words give" covers only the removal; the replacements (nothing for the empty state, band kept with trimmed text, "anywhere" read as every app link, Add to your decks unchanged) are labelled *default, proposed* in Summary and in Open questions 31 (a) to (d) and Home 7, both directions. The route staying is attributed to H-1182 ("Keep the page there").
- **Links gone from spec text: PASS.** grep over `brain/02-Specs` for "See winning decks", "/tournaments", "link to Tournaments": every remaining hit is struck through, a changelog or history line, the "no link" statement, the route/gate (SYNC-009), or an address-bar-only mention. Route stays (AC 117 and AC 4 say it opens by URL).
- **Spec vs code: PASS.** `web/src/app/pages/decks/decks-page.html` line 66 (`routerLink="/tournaments"`, "Tournaments") and `pages/home/home-page.html` line 164 ("See winning decks") exist as the spec and H-1193 say. Grep of `web/src/app` (html, ts, non-spec) finds no other `/tournaments` link; `app.routes.ts` route and `app.ts` title map (`tournaments: 'Tournaments'`) are not links. NOTE: the Home data contract in HOME-024 (`HomeAction`, `HomeBand`) has no counterpart in `home-page.ts` (the band is plain HTML), so H-1193 step 2 "the `HomeAction` data ... go too" has nothing to remove; harmless, pre-existing.
- **L-001 pins: FAIL (1) at baf6c1a.** Pin scan of every live spec's `pins:` and Depends-on (wrapped lines joined), prose "pinned at", Spec Index cells and all non-done board rows. SPEC-010 0.35, SPEC-017 0.1.7, SPEC-014 0.6, SPEC-016 0.2.13, SPEC-007 0.39, SPEC-006 0.34, SPEC-005 0.41.1 all clean in specs and Index (Shared Cards and Lock-in is superseded; Test Data/Wishlist/Friends hits are history text). At 731a77e itself, Accounts and Sync cited SPEC-005 v0.40 and Wishlist said "pinned at 0.40 above"; both were fixed by H-1194 (baf6c1a). Remaining: board row H-1193 cites [[Your Decks Ownership View]] 0.41 (current 0.41.1). Blocked rows H-132, H-1130, H-640, H-1031, H-1032 mention old versions only as history, not pins.
- **L-019: PASS.** Every Depends-on and `pins:` block edited between 731a77e~1 and baf6c1a has balanced parentheses (Accounts and Sync 21/21, Collection Import 9/9, Friends 5/5, Physical Copies 30/30, Test Data 23/23, Trades 7/7, Wishlist 38/38, Your Decks 47/47) and balanced `[[ ]]`; none was unbalanced before either.
- **L-014: FAIL.** The v0.35 changelog and Impacts section name no impacted notes. Live notes still showing the links: `brain/04-UI/Design Direction.md` line 126 (Home actions "See winning decks `/tournaments`") and `brain/04-UI/Decks.md` line 468 (L3 empty state "Import deck + Tournaments", "as built", true until H-1193 lands). Tournament Deck Catalog spec has no inbound-link text; Deck Import "Add to your decks from Tournaments" is covered by Open question 31 (d). Dated log lines (Design Direction 238, Brief H-786 line 71, Review H-189) are history and stay.
- Skipped: L-002, L-003, L-007, L-016, L-017, L-020, L-021 (no code change; spec-only item). Code ACs 117, Home 3/4/5/11 and OWN 22 are checked by H-1193.

## Rows filed
- H-1195 (spec-writer): H-1193 pin to SPEC-005 0.41.1; add the v0.35 impacts entry naming the two notes.
- H-1196 (ui-engineer, depends H-1195): update Design Direction line 126 and 04-UI/Decks.md line 468.

## Retry 2
2026-12-10 · H-1192 H-1195 H-1196 · FAIL (try 2, H-1192) · checks: retry 1 failures re-checked, RJ words (L-011), grep of brain/04-UI live notes for Tournaments links, L-001 scripted pin scan on H-1193 row, L-014 impacts text · failure: Decks Components.md still lists the Tournaments button -> row H-1198
- **Fixed (PASS):** H-1193 row now cites Accounts and Sync 0.35, Home Page 0.1.7, Your Decks Ownership View 0.41.1 (all match spec versions; L-001 clean). v0.35 impacts entry exists in Accounts and Sync. Design Direction line 126 and Decks.md L3 no longer list the links.
- **L-011: PASS.** The new text quotes nothing new; "RJ 2026-12-10" tags on the removal only, no replacement labelled RJ's.
- **L-014: FAIL.** `brain/04-UI/Decks Components.md` line 471 (empty list row, OWN-008) still has actions `Import deck` · `Tournaments`. The v0.35 entry says live UI notes were updated "in the same change" and names two, so it is incomplete. Other grep hits in brain/04-UI are the nav tab, route, Source label "From Tournaments", the Events phone tab (brief H-708) and dated history/briefs; nav and tab are covered by Open question 31 as kept by default. Brief H-786 line 71 is a dated brief.
- NOTE: the impacts entry cites Your Decks Ownership View 0.41 (version at the time of the change; SPEC-005 is now 0.41.1); history text, not a pin.
- Row filed: H-1198 (ui-engineer).

## Retry 3
2026-12-10 · H-1192 / H-1198 · PASS · checks: H-1198 fix, grep of brain/04-UI live notes, L-014, L-011; code check through H-1193 (real browser, prod and emulator builds) · failures: none for the Accept; one MISSED drift filed as H-1202 (d)
- `brain/04-UI/Decks Components.md` line 471: the empty-list row's action is `Import deck` (the Tournaments button marked removed, H-1192). The Accounts and Sync v0.35 impacts entry names Decks Components. PASS (H-1198).
- No live spec or UI note offers a link to /tournaments; /tournaments opens by URL (checked in the prod build); 0 `a[href*="/tournaments"]` signed out (prod) and signed in (emulators) at 1440 and 390, both themes.
- MISSED in tries 1 and 2: OWN-008 v0.41 says the empty state's "only action is Import deck … no other link or button", and AC 22 says "an **Import deck** button". But OWN-123 (RJ, H-715, "Yes to all") puts **New deck** next to Import deck in the empty state, and the build shows both. The spec text is wrong, not the code: H-1202 (d).
