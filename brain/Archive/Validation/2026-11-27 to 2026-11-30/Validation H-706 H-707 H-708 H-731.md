---
tags: [validation]
item: H-706, H-707, H-708, H-731
archived: true
archived_on: 2026-12-13
---
# Validation H-706 H-707 H-708 H-731

2026-11-29 · H-706 · FAIL · V-009, spec cross-check, attribution, cross-brief check · 1 failure (Deck stats placement contradicts Brief H-731)
2026-11-29 · H-707 · PASS · V-009, spec cross-check, attribution · no failures
2026-11-29 · H-708 · FAIL · V-009, spec cross-check, attribution · 3 failures (desktop tab icon vs WISH-002; "no tooltip" vs WISH-060; count-line live region vs WISH-020 / SEARCH-055)
2026-11-29 · H-731 · PASS · V-009, spec cross-check, contrast recomputed · no failures (the cross-brief conflict is filed under H-706)

Scope: documentation only (four untracked briefs in `brain/04-UI/`, branch loop/H-706-final-briefs). No app tests run, as asked. V-008 and V-010 to V-012 are not in scope (no code or data changed). V-009: every `[[wikilink]]` in the four briefs resolves (checked by script against `brain/`, Archive excluded). The spec versions H-706 cites match the files (SPEC-014 0.4.1, SPEC-006 0.23.1, SPEC-005 0.24.1, SPEC-015 0.1.2).

## H-706 Search and Deck Editor: FAIL
- **PASS** Builder notes are checkable (A9, B14 and Part C accept lists; Builder notes list components, reuse, styleguide previews).
- **PASS** Follows the specs where the draft differed (seven departures listed with spec IDs: Cost rows SEARCH-026, Location = rail SEARCH-035, no Undo COPY-035, per-deck locks DECK-123, "Own N · M in deck · F free" DECK-125 / COPY-077). Checked against SEARCH-001…081, DECK-110…128, OWN-122…128, 149, 151 and COPY-035 / 077: strings, zones, notices and Save / Discard rules match. Part C matches DECK-130…144.
- **PASS** Attribution: RJ quotes ("Cost means the energy and power costs", "Yes to 717", explicit Save, per-deck locks, Clear all keeps text, New deck in the title row) are all recorded in the ADR-0010 answers or the specs. Added items are labelled "default, proposed" (B9, B5 notice, B7 saving state, B8 helper focus, Part C route, copy table, five open choices).
- **FAIL** Contradicts [[Brief H-731 Deck Stats Chart]] on where Deck stats sits in the editor. `Brief H-706 Search and Deck Editor.md:276` (B9), the diagram at `:188`, the phone layout at `:207`, the tab order at `:290`, AC 11 at `:316` and open choice 1 at `:344` put the disclosure at the **bottom** of the deck panel, the Deck tab and after the zones, and say "placement is this brief's". `Brief H-731 Deck Stats Chart.md:163-165` (5.2) puts it at the **top** of the deck panel under the legality block, at the top of the Deck tab and under the legality line on phones, with a live summary line while closed, and says placement "was left to this brief". DECK-145 leaves placement to one brief, so a builder now has opposite instructions.
- Minor (not filed as a failure): `:63` "Escape when empty blurs" is not in SEARCH-012 and is not labelled default, proposed.
- Spec issues the brief names or exposes (for spec-writer): SEARCH-060 still lists Energy and Power under More (the brief follows SEARCH-026); SEARCH-070 lists the keys `cost`, `energy`, `power`, while AC 13 and the brief use `cost=2,7plus`.

## H-707 Collection Folders: PASS
- **PASS** Builder notes are checkable (§15 H-723 acceptance list, Builder notes, components, glyphs to add).
- **PASS** Follows SPEC-015 and SPEC-007: COPY-010…017 (40 characters, duplicate warning, 100 cap, states), COPY-021 / 023 / 024 (Move dialog, notices, Select), COPY-041, 070…077, COLL-112…119, COPY-094, COPY-104. Departures from the draft are listed with reasons (Remove from folder vs Delete from collection; decks only when they need the card; no Location filter; section rename).
- **PASS** Attribution: the RJ items (Q2, Q3, Q5, Q6, Q8, both delete actions, tag beats folder, "In decks") match ADR-0010. Glyphs, sheet title "Show", the full-screen dialog, "Folder created.", the popover and the "Excluded from decks" chip are labelled default, proposed.
- Notes: `Brief H-707 Collection Folders.md:108` sends the user to Not in a folder after Delete folder, which COPY-015 does not say and the brief does not label default, proposed. The Move dialog example (`:154`) lists a locked deck as "needs 2 more · Locked", which follows COPY-021, but COPY-074 says a locked deck is complete and never "needs" (spec-internal, for spec-writer).

## H-708 Wishlist: FAIL
- **PASS** Builder notes are checkable (§10 acceptance 1 to 13, §12). Contrast recomputed: accent 5.47 / 5.82, chip outline 3.55 / 3.45, text 16.60 / 11.79, danger 7.07 / 5.66 / 6.51 all match.
- **PASS** Strings and behaviour match WISH-001, 003…006, 012, 014, 015, 020…022, 030…034, 040…043, 050…056, 060…062, 070…077, 080…084, OWN-152 and SYNC-150 (h). The spec-wins list in §11 is accurate (first entry selected, import-notice sentence, Undo only).
- **PASS** Attribution: the RJ items (Events label, `bookmark`, Wishlist-only sidebar, count-down, live chip, "chip or small subtext") are in the ADR; everything else is labelled default, proposed.
- **FAIL** `Brief H-708 Wishlist.md:41` (2.2) makes the desktop tabs "text only". WISH-002 (MUST) says "Icon `bookmark` on both tab bars", outlined, filled when active. SYNC-150 (h) is silent on icons, so WISH-002 stands. The departure is not listed in §11.
- **FAIL** `:88` (3.3) says a tooltip "is not added". WISH-060 says the full deck name is in the accessible name **and tooltip**. Not listed in §11.
- **FAIL** `:66` (3.1) makes the count line `aria-live` off and shows no search count line. WISH-020 says the count line follows SEARCH-050…055, and SEARCH-055 makes the count line the only live region. Needs a brief change or a spec clarification (WISH-004 (b) count line vs SEARCH-051).
- Note: `:107` cites "H-706 §2.3", which is the draft's numbering; the final brief's host table is H-706 A6.

## H-731 Deck Stats Chart: PASS
- **PASS** Builder notes are checkable (§9 acceptance 1 to 12, §10 notes, token list).
- **PASS** Follows OWN-129…139 and DECK-145: counted set, bars 1 to 8+, 0 bar only when present, OWN-132 order, tooltip text, roving tab stop, Show as table, OWN-137 states and strings, no Riot symbols. The 2 px gap refinement of OWN-136 (b) is flagged.
- **PASS** Attribution: RJ quotes are from ADR-0010 part 5; the palette, patterns, measurements and placement are labelled default, proposed.
- **PASS** Contrast recomputed with the WCAG relative-luminance formula for **all 8 light and all 8 dark colours**, plus the dark tooltip surface. Every value in the §1 table matches to 2 decimals (for example Fury #b3261e on #ffffff 6.54; Calm #23995a 3.64; Unknown #8a939d 3.12; dark Fury #e0554a on #242a31 3.84 and on #2d343c 3.34; dark Chaos 4.52 / 3.93; dark Order 4.48 / 3.89). The surfaces match `web/src/styles.scss`. The hue-only pair range matches (light 1.01 to 1.82, dark 1.01 to 1.24), Calm on `--color-bg` is 3.36 (the brief says "about 3.3"), and the text and muted ratios match.
- **SKIPPED** The CVD ΔE figures (dataviz validator output) were not re-run; the validator script is outside this task.
- Minor (not filed as a failure): `Brief H-731 Deck Stats Chart.md:16` says "One refinement is flagged", but the brief also sets a 4 px minimum bar height (`:116`) and a 3 px minimum segment (`:124`, `:127`). These depart from OWN-131 (c) "height is its number of copies" and OWN-135. They are explained in the text and the exact figures stay in the tooltip, list and table, but they should be listed as departures. The placement conflict with H-706 is recorded above.

## Proposed follow-ups
1. ui-engineer: reconcile Deck stats placement between Brief H-706 (B9, B2, B11, AC 11, open choice 1) and Brief H-731 (5.2); one brief owns it and the other points to it.
2. ui-engineer (or spec-writer if RJ wants text-only desktop tabs): fix Brief H-708 `:41` against WISH-002, `:88` against WISH-060, and settle the Wishlist count line live region (`:66`) against WISH-020 / SEARCH-055.
3. ui-engineer: list the minimum bar and segment sizes as departures in Brief H-731 §0; label the Escape-when-empty and delete-folder navigation additions as default, proposed.
4. spec-writer: SEARCH-060 More list vs SEARCH-026; SEARCH-070 key list vs AC 13; COPY-021 vs COPY-074 on locked decks in the Move list; WISH-020 count line vs WISH-004 (b).

## Re-check (attempt 2, 2026-11-29)

2026-11-29 · H-706 · PASS · re-read after fixes · no failures
2026-11-29 · H-707 · PASS · re-read after fixes · no failures
2026-11-29 · H-708 · FAIL · re-read after fixes · 1 failure (`:107` cites a section that does not exist)
2026-11-29 · H-731 · PASS · re-read after fixes · no failures

- **H-706 PASS.** B9 (`:272-275`) defers Deck stats placement to Brief H-731 section 5.2 (top of panel, Deck tab and phone list, closed by default). The old diagram line, phone layout line, tab order (`:287`), AC 11 (`:313`) and open choice 1 (`:341`) now agree with H-731. Escape when empty is labelled default, proposed (`:63`). No conflict with H-731 remains.
- **H-707 PASS.** `:108` labels the post-delete navigation default, proposed and notes COPY-015 is silent; `:154` now reads "Kennen Tempo · Locked, complete" with the COPY-074 reason, so it no longer says a locked deck "needs" copies.
- **H-708 FAIL.** Fixed and matching the specs: `:41` bookmark icon on desktop tabs (WISH-002), `:88` accessible name and tooltip (WISH-060), `:66` count line is the polite live region (WISH-020 / SEARCH-055), and all three listed in section 11 (`:237-239`). **Still failing:** `Brief H-708 Wishlist.md:107` says "add mode ... (H-706 §2.3)". Brief H-706 has no section 2.3; its headings are A1 to A9 and B1 to B14, and the add-mode host row is in A6 (Hosts table, `Brief H-706...md:125`). Fix: point the reference to "Brief H-706 A6".
- **H-731 PASS.** `:16` now lists the 4 px minimum bar and 3 px minimum segment as departures from OWN-131 (c) and OWN-135, labelled default, proposed. Placement section 5.2 is consistent with H-706 B9.

## Re-check 2 (coordinator, 2026-11-29)

Brief H-708 Wishlist.md:107 now links [[Brief H-706 Search and Deck Editor]] A6 (the Hosts table; its Wishlist add mode row exists). That was the only open failure, so **H-708 PASS**. All four briefs PASS.
