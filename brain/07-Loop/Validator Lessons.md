---
tags: [loop, validation]
updated: 2026-12-09
---
# Validator Lessons

Read by the **validator** before every check (via the `/validate` skill). Each lesson is a
check to add, learned from [[Validator Ledger]]. Lessons never replace [[Validation Checks]].
Rules for adding, retiring and proposing: `.claude/skills/validate/SKILL.md` Step 4.

## Active
- **L-001** · scope: any spec or brain change · Check that every spec whose version the diff bumps has its new version in [[Spec Index]] and in the Depends-on pins of specs and board rows that cite it. · added 2026-12-01 · evidence: H-725, H-742, H-815 · hits 8 · last-hit 2026-12-06 · proposed: H-846
- **L-002** · scope: any change under `web/src/app/` · After the unit run, scan its output for `NG0` codes and unhandled errors; a green exit code is not enough. · added 2026-12-01 · evidence: H-721 (NG0205) · hits 3 · last-hit 2026-12-06
- **L-003** · scope: items with a spec AC list · For each AC in the Accept column, find a test whose title names it; when an AC and its requirement text disagree, report it as a NOTE and check a `spec-writer` row exists. · added 2026-12-01 · evidence: H-723 (AC 4 vs COPY-021), H-722 (AC 19) · hits 6 · last-hit 2026-12-08
- **L-004** · scope: any spec change · Check the pin to every other spec the changed spec cites (e.g. Test Data cites SPEC-015 0.1.3, now 0.2) against that spec's current version, and report a lag as a NOTE. · added 2026-12-01 · evidence: H-754 (MISSED) · hits 6 · last-hit 2026-12-06
- **L-007** · scope: items built from a spec with MUST requirement IDs · Take the ID list from the spec's requirement table itself (every `| <ID> | MUST |` row, expanding shorthand like CARD-012/013 into each ID), then grep test-title lines only (`it(`, `test(`, `describe(`) for every MUST ID of the built spec (including layout, motion and no-layout-shift IDs) and every AC; a layout ID checked only by hand in a browser is a traceability failure, not a pass. Do it as a scripted grep of every ID in the spec (not only the ones you notice) and write the unnamed list into the validation note. For every ID a builder or row calls process-only, check it really cannot be tested (H-950: CARD-004, 017, 067 could). · added 2026-12-02 · evidence: H-787 (MISSED; HOME-060…063, 071, 072), H-860 (MISSED), H-880 (MISSED; scripted grep), H-943 (MISSED try 1) · hits 9 · last-hit 2026-12-08 · proposed: H-863, H-884 (duplicates; one decision)
- **L-011** · scope: any spec or brief that labels a clause *RJ* or *RJ-approved* · Check each such label clause by clause against the exact quoted or approved item text (e.g. brief §11.n), and fail any clause it does not contain unless that clause is marked *default, proposed*; and check that the Summary, the "RJ decided" list and the Open questions give each clause the same source as its requirement label. · added 2026-12-04 · evidence: H-835 · hits 2 · last-hit 2026-12-06
- **L-014** · scope: items built from a spec that has an "Impacts on other notes" list · For every impact the spec lists, open the other spec and check it already says it; file each one it doesn't as spec-drift, not only the one the builder flagged. · added 2026-12-06 · evidence: H-881 (MISSED; SPEC-010 SYNC-041/045/030/011) · hits 1
- **L-015** · scope: changes that move, shrink or cap dialogs, sheets or notices · Probe at short viewports too (1024x700 and 1440x800, not only 1440x900 and 390x844): Tab to the dialog's last control and check it is fully on screen and `elementFromPoint` hits it. · added 2026-12-06 · evidence: H-936 (retry 3 caught overflow retry 2 missed at 1440x900) · hits 1 · last-hit 2026-12-07
- **L-016** · scope: an item whose Accept says the app shows real or live data (cards, a snapshot, a feed) · Probe it in a real browser on a build that loads that data (not the generated test catalog the e2e suite uses), e.g. search a known live card and check it appears with zero `/api` requests; a green e2e run alone is a traceability FAILURE. · added 2026-12-08 · evidence: H-942 (MISSED) · hits 0

## Retired
- **L-008** · any spec, note or board row that gives a number as measured · retired 2026-12-08 (no hit in 15 ledger items since its last hit or since added; evidence H-805 (MISSED; 20 to 60 px))
- **L-009** · any spec AC that sets up data or filters · retired 2026-12-08 (no hit in 15 ledger items since its last hit or since added; evidence H-813 (MISSED; AC 89 chips vs single-value own filter and TEST-025))
- **L-010** · a spec change that adds, removes or reorders a nav item, menu item or other listed UI set · retired 2026-12-08 (no hit in 15 ledger items since its last hit or since added; evidence H-829, H-837 (Friends nav in SPEC-010, SPEC-012, SPEC-016))
- **L-012** · any spec that states write or stamp rules for server or sync writes · retired 2026-12-08 (no hit in 15 ledger items since its last hit or since added; evidence H-835)
- **L-013** · a change that adds a keyboard or click handler to an element that also has a native action (button, link, tile) · retired 2026-12-08 (no hit in 15 ledger items since its last hit or since added; evidence H-833/H-870 (MISSED; Space no longer opened the card dialog))
- **L-005** · research notes citing web pages · fetch the page and grep "Last updated" for any "no date" claim · retired 2026-12-01 (no hit in 15 ledger items since added; evidence H-732)
- **L-006** · specs or UI notes stating a dialog's width or phone behaviour · open the dialog at 1440 and 390 px and compare; grep `updateSize`, `addPanelClass`, `NOT_A_SHEET` · retired 2026-12-03 (no hit in 15 ledger items since added; evidence H-769, H-770)
