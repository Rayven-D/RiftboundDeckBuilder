---
tags: [loop, validation]
updated: 2026-12-05
---
# Validator Lessons

Read by the **validator** before every check (via the `/validate` skill). Each lesson is a
check to add, learned from [[Validator Ledger]]. Lessons never replace [[Validation Checks]].
Rules for adding, retiring and proposing: `.claude/skills/validate/SKILL.md` Step 4.

## Active
- **L-001** · scope: any spec or brain change · Check that every spec whose version the diff bumps has its new version in [[Spec Index]] and in the Depends-on pins of specs and board rows that cite it. · added 2026-12-01 · evidence: H-725, H-742, H-815 · hits 5 · last-hit 2026-12-04 · proposed: H-846
- **L-002** · scope: any change under `web/src/app/` · After the unit run, scan its output for `NG0` codes and unhandled errors; a green exit code is not enough. · added 2026-12-01 · evidence: H-721 (NG0205) · hits 2 · last-hit 2026-12-02
- **L-003** · scope: items with a spec AC list · For each AC in the Accept column, find a test whose title names it; when an AC and its requirement text disagree, report it as a NOTE and check a `spec-writer` row exists. · added 2026-12-01 · evidence: H-723 (AC 4 vs COPY-021), H-722 (AC 19) · hits 4 · last-hit 2026-12-06
- **L-004** · scope: any spec change · Check the pin to every other spec the changed spec cites (e.g. Test Data cites SPEC-015 0.1.3, now 0.2) against that spec's current version, and report a lag as a NOTE. · added 2026-12-01 · evidence: H-754 (MISSED) · hits 4 · last-hit 2026-12-04
- **L-007** · scope: items built from a spec with MUST requirement IDs · Grep the tests for every MUST ID of the built spec (including layout, motion and no-layout-shift IDs) and every AC; a layout ID checked only by hand in a browser is a traceability failure, not a pass. Do it as a scripted grep of every ID in the spec (not only the ones you notice) and write the unnamed list into the validation note. · added 2026-12-02 · evidence: H-787 (MISSED; HOME-060…063, 071, 072), H-860 (MISSED), H-880 (MISSED; scripted grep) · hits 6 · last-hit 2026-12-06 · proposed: H-863, H-884 (duplicates; one decision)
- **L-008** · scope: any spec, note or board row that gives a number as measured · Find the command, test or probe output that produced it; a number converted from a tolerance or estimated is a FAILURE (over-claim) unless the text says so. Applies to the validator's own notes too. · added 2026-12-03 · evidence: H-805 (MISSED; 20 to 60 px) · hits 1 · last-hit 2026-12-03
- **L-009** · scope: any spec AC that sets up data or filters · Check each AC's Given against the data model and the test fixtures it relies on (field types, single vs multi-value filters, the fixture decks' states); a setup that cannot exist is a FAILURE. · added 2026-12-03 · evidence: H-813 (MISSED; AC 89 chips vs single-value own filter and TEST-025) · hits 1 · last-hit 2026-12-03
- **L-010** · scope: a spec change that adds, removes or reorders a nav item, menu item or other listed UI set · Grep every spec for the set's other members and for its count words ("four", "exactly 3 dividers") and check each place names the change or points to the new requirement; a list left unchanged is a FAILURE (spec-drift). · added 2026-12-04 · evidence: H-829, H-837 (Friends nav in SPEC-010, SPEC-012, SPEC-016) · hits 0 · last-hit —
- **L-012** · scope: any spec that states write or stamp rules for server or sync writes · For each document type the spec writes, apply every write rule (per item and per document) together and check they do not contradict each other (e.g. a deck doc's `updatedAt` vs a copies-only change). · added 2026-12-04 · evidence: H-835 · hits 0
- **L-011** · scope: any spec or brief that labels a clause *RJ* or *RJ-approved* · Check each such label clause by clause against the exact quoted or approved item text (e.g. brief §11.n), and fail any clause it does not contain unless that clause is marked *default, proposed*; and check that the Summary, the "RJ decided" list and the Open questions give each clause the same source as its requirement label. · added 2026-12-04 · evidence: H-835 · hits 1 · last-hit 2026-12-04
- **L-013** · scope: a change that adds a keyboard or click handler to an element that also has a native action (button, link, tile) · In a real browser (Playwright), check the native action (Enter, Space, click) still works outside the new mode; jsdom does not perform native activation, and an Angular template listener returning `false` cancels the event. · added 2026-12-05 · evidence: H-833/H-870 (MISSED; Space no longer opened the card dialog) · hits 0 · last-hit —

## Retired
- **L-005** · research notes citing web pages · fetch the page and grep "Last updated" for any "no date" claim · retired 2026-12-01 (no hit in 15 ledger items since added; evidence H-732)
- **L-006** · specs or UI notes stating a dialog's width or phone behaviour · open the dialog at 1440 and 390 px and compare; grep `updateSize`, `addPanelClass`, `NOT_A_SHEET` · retired 2026-12-03 (no hit in 15 ledger items since added; evidence H-769, H-770)
