---
tags: [validation]
archived: true
archived_on: 2026-12-13
---
# Validation H-1182

2026-12-10 · H-1182 · **FAIL (minor docs drift)** · checks run: RJ words verbatim and labels (L-011, all five specs, Summaries, Open questions, Spec Index cells); spec vs code (app.ts `nav`/`tabs`, app.html footer, app.scss `repeat(5`, app.routes.ts, environments, home-page.spec.ts key check, styleguide `isDevMode`); L-001 scripted pin scan (every live spec Depends-on/pins, joined wraps, Spec Index dep cells, todo/blocked board rows, prose "pinned at") for SPEC-010 0.33, SPEC-013 0.4.0, SPEC-016 0.2.12, SPEC-018 0.2.5; L-019 scripted paren count (all balanced); wikilinks (all resolve); L-014 impacts; L-003/L-007 SKIPPED (spec-only item, no code).

- PASS: RJ's quote matches the board verbatim in SYNC-150 (i), Summary, AC 117, SYNC-104 (e), Test Data, changelogs; RJ-only clauses (removal, page stays, Assets link, no user can load test data) separated from *default, proposed* (Open questions 29, 11); Spec Index cells and consumer specs (Wishlist, Friends) carry RJ's quote or defer to it.
- PASS: code facts match (nav has 5 items incl. Tournaments, tabs has Events, footer has 2 links, `/styleguide` route public, no nav item for it, `testDataEnabled` true in environment.ts, dev true, `isDevMode` guards the sample tool, `?add=1`/`?import=1` exist, home-page.spec lines 334-341).
- PASS: pins: no live spec, Index cell or todo/blocked row left at a bumped spec's old version (hits are history parentheticals; ADR-0012 pins SPEC-010 0.28.3 / SPEC-018 0.2.4, pre-existing, not a spec).
- FAIL (H-1184, spec-writer, P1): Home Page AC 3 "no link goes to /styleguide" now contradicted by the footer link; Accounts SYNC-150 (h) / SYNC-164 / AC 79 keep unstruck "Friends before Tournaments" and "now five" text; no v0.33 Impacts entry (L-014); Friends Summary Open line lacks a pointer to Accounts Open question 29.
- L-014 judgement: not bumping SPEC-004 is right (no nav text; CAT-080 is the page content). Not bumping SPEC-005 / SPEC-007 is defensible (TEST-040 / TEST-080 own the flag) but OWN-066 / COLL-092 and ACs 48 / 43 say Load test data shows with no flag condition, so they are wrong in the production config; fixed by a one-line condition (in H-1184), no bump needed.

## Retry 2

2026-12-10 · H-1182 + H-1184 · **PASS** · checks run: each retry-1 failure re-read in the working-tree diff; L-001 scripted pin scan (every live spec Depends-on / `pins:` with wrapped lines joined, Spec Index cells, todo/blocked board rows) for SPEC-010 0.33, SPEC-013 0.4.0, SPEC-016 0.2.12, SPEC-018 0.2.5 and the new SPEC-017 0.1.4; L-019 scripted paren count on every Depends-on / `pins:` line (balanced; Home Page `pins:` line edited only in `board:`/version); L-011 on the new text; wikilinks (all resolve); L-014 impacts. L-003 / L-007 SKIPPED (spec-only).

- PASS: Home Page AC 3 now says "no link in the page body" and names the footer Assets link; 0.1.4 bumped in front matter, Spec Index row and Changelog; no spec pins SPEC-017.
- PASS: SYNC-164 and AC 79 header strikes done; SYNC-150 (h) struck the "before Tournaments" order.
- PASS: v0.33 entry present in Accounts "Impacts on other specs and checks" (Home AC 3, OWN-066 / AC 48, COLL-092 / AC 43, SPEC-004 none).
- PASS: OWN-066, AC 48, COLL-092 and AC 43 carry "only while `testDataEnabled` is true (false in production since Test Data 0.4.0, TEST-080)". Judgement: no SPEC-005 0.40 / SPEC-007 0.38 bump needed. L-001 acts on versions the diff bumps; the flag is owned by SPEC-013, the condition only quotes TEST-001 / TEST-080 and is listed in the Impacts entry, so every existing pin stays correct and no consumer behaviour changes. NOTE only: those two specs have no changelog line for the one-line AC edit.
- PASS: Friends Summary **Open:** line points to Accounts Open question 29 as *default, proposed*.
- PASS: L-001: every live pin / Index cell / todo-blocked row is at the new version; remaining hits are history parentheticals (Wishlist, Physical Copies "0.24.1 to 0.27" notes; Index "before that" lists; board rows at SPEC-010 v0.12, pre-existing blocked rows' history text).
- NOTE (trivial, no row): SYNC-150 (h) v0.27 text still reads "a fifth sidebar item, Friends" inside a v0.27 history clause; Friends is now the fourth item. Harmless, the clause is dated v0.27 and the v0.33 text beside it says "Friends is last".
- Rows filed: none. H-1184 can close; H-1183 (builder) is unblocked.
