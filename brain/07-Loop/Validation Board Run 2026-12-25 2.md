---
tags: [loop, validation]
updated: 2026-12-25
---
# Validation Board Run 2026-12-25 2

H-1464, H-1813, H-1766, H-1747, H-1821, H-1811, H-1776, H-1812, H-1778, H-1822 · `loop/board-2026-12-25-run2` at 734941f1, base e74e2bd6 · **FAIL**: nine items pass, H-1776 fails; one spec follow-up.

Read-only pass: no tests, build, lint or browser was run here. Claims that a test fails without its fix are by reading.

## Checks run
- **Reused from the builder (734941f1), numbers as relayed; the saved output was not opened here:** GitHub run 51810592973, 36 of 37 jobs green: unit 4,655 of 4,655, speed 2 of 2, main browser set 480 passed and 1 skipped, prices-h1513 15, types, lint, build; camera files pass except `camera-scan-low-confidence-h1710` (known H-1779; no scan code changed). On the PC: rules 142 of 142, changed browser files 82 of 82, H-1822 60 of 60, functions 220 passed and 1 skipped (27673b19; `functions/` unchanged since), emulator files camera-scan-signout 2, friends-two-user 8, marks-compat-h1559 9, trades-two-user 1.
- **Not in yet:** `stand-in-label-h1810.emu.ts`, `whats-new-h1507.emu.ts`, `password-sign-in.emu.ts`.
- **L-002:** `NG0` codes and unhandled errors not scanned (no unit output opened).
- **L-007:** no new MUST IDs; every changed requirement has a test title naming it. Older MUST IDs with no title, untouched by this run: Wishlist 13, Collection Import 23, My Collection 30, Trades 5, TCGplayer Prices 0.
- **L-011:** failed for three new clauses (H-1827). WISH-012, WISH-074 and IMP-073 keep RJ's words and *default, proposed* apart and are in Open questions.
- **L-014:** no spec, service note or string still has the old notice sentence. **L-035, L-036:** see H-1822 and H-1776. **V-010 to V-012:** nothing in the added lines; no package change.
- **Pre-check WARN and CHECK lines:** the four W7 quotes are left to the author; the specs citing IMP-073, COLL-062, COLL-119, WISH-012, WISH-074 and TRADE-004 (b) do not contradict them.

## Items
- **H-1464 PASS.** Import and trade notices and their tests read the new sentence; SPEC-003 0.43 and SPEC-016 0.3.3 agree.
- **H-1813 PASS.** Open question 28 and AC 36 cover gone, off and found nowhere; the three tests assert the build.
- **H-1766 PASS.** Both switches are read inside the transaction, before the writes. Emulator tests cover a switch-off during the run, both ways, and the first run. Live only after a deploy.
- **H-1747 PASS** (spec follow-up H-1827). Each point has a test. Point 3 has no code change here: its fix is H-1460's, already in the base.
- **H-1821 PASS** (H-1827). The 390 browser test loads with unreadable folders and records no shift.
- **H-1811 PASS** (H-1827). Both Accept cases are tested. When copies sit under both ids, Sending shows two lines that read alike.
- **H-1776 FAIL.** See Failures. A page opened signed in does swap the catalog and keep the draft, search, picker and focus.
- **H-1812 PASS.** The three tests exist and assert the Accept.
- **H-1778 PASS.** In decks, a folder, and after Undo in four places.
- **H-1822 PASS.** Cause named; four AC 89 (375) tests and two new ones 60 of 60; no timeout raised. No hang found: the wait uses the same queue as the dialog's next push. A second sheet opened before the Back lands could bring the fault back once; not reachable by hand.

## Failures
| Item | Check | Expected | Actual |
|---|---|---|---|
| H-1776 | Accept (by reading) | A new browser opened on a trade with a stand-in shows its name and picture without reopening | A new browser is signed out, so the user signs in on that page. `TradeCards` has already loaded the catalog, and `CardData.loadSnapshotCatalog` skips the stand-in side while the gate is signed out. Signing in changes no catalog source, so `sourceChanged` never fires, the list is not asked for and `checkPrintings` does nothing. `friend-space.ts` loads once the same way. The new tests give the page a stub `CardData` and fire `sourceChanged` themselves. Row H-1826 |
| H-1747, H-1821, H-1811 (spec) | L-011 | A *default, proposed* clause is named in an open Open question | COLL-062 and COLL-119 (v0.53) and TRADE-004 (b) (v0.1.27) are in none. Row H-1827 |

## Note
`web/pw-emu-shell.config.ts` is untracked (a local headless-shell test config); do not commit it by accident.
