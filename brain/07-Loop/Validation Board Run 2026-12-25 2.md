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

## Retry 1
H-1776 with H-1826 and H-1827 · 8e64eed2 (fix: 734941f1..8e64eed2), base e74e2bd6 · **PASS** (the runs that were pending are in, see "Last results").

Read-only again: nothing was run here.

### Checks run
- **Reused, numbers as relayed; the saved output was not opened here:** GitHub run 51813540763 on 8e64eed2: types, lint, build pass; unit 4,660 of 4,660 (five more than before, the five new tests); speed 2 of 2. With `card-data.ts` put back to 734941f1, exactly the four H-1826 tests fail; the fifth new test asserts that nobody is told, so it passes both ways.
- **Not in yet:** on GitHub the main browser set, prices, camera files, `stand-in-label-h1810.emu.ts`, `whats-new-h1507.emu.ts`, `trades-two-user.emu.ts`, `friends-two-user.emu.ts`; on the PC `password-sign-in.emu.ts`.
- **L-001, L-011, L-014:** the three clauses, their Open questions and the changelog lines agree. **L-002:** output not scanned for `NG0` codes. **L-035, L-036:** each path below read; one gap, H-1828. **V-010 to V-012:** nothing in the added lines; no package change.

### Items
- **H-1826 PASS, pending the files above.** A page that loads the catalog signed out sets a mark; when the gate opens, `CardData` joins the list and tells the pages if their cards change. The trade and friend tests use the real `CardData` and `SignInGate` and end with the stand-in shown after one read, on the same page.
- **H-1776 PASS, pending the files above.** The failure of the first try is gone. `checkPrintings` works after such a sign-in: the list side is loaded by then, and the new catalog runs the trade page's check again.
- **H-1827 PASS.** SPEC-007 Open question 37 (a) COLL-062 and (b) COLL-119; SPEC-019 Open question 26 for TRADE-004 (b). All *default, proposed*, no RJ words claimed.
- **The nine earlier verdicts stand by reading.** The only app file changed is `card-data.ts`; the rest is tests, test helpers and notes.

### Paths read
- **First sync:** the gate goes signed out, first sync, open; the join waits for open. A page that first loads during the first sync gets the list side itself.
- **Sign-out, then another user:** a load while signed out sets the mark again; without one the page still has its stand-ins.
- **Test data or guest mode:** nobody is told while test data is the source; the source check tells them when it ends.
- **Failed snapshot:** nobody is told; Try again loads with the list side.
- **Told twice:** only when a held list is older than 24 hours and the new one has other printings, or when guest test data ends at the same sign-in. Collection, Decks, deck detail, history, the deck editor and Wishlist read no cards while signed out (guest test data aside), so they normally load once, after the sign-in; if told while open, the deck editor swaps only the catalog and keeps the draft.
- **Lost session:** not covered, see H-1828. Outside the Accept.

### Not covered by a test
The page tests set the gate straight to open, with a sync stand-in that is signed in from the start. No test signs in through the real dialog and first sync on an open trade page; `stand-in-label-h1810.emu.ts` signs in on `/decks`.

### Last results
Added by the builder, 2026-12-25, on 8e64eed2. PC: `password-sign-in.emu.ts` 16 of 16. GitHub run 51813540763, stage 2, numbers as relayed: main browser set 480 passed and 1 skipped; prices-h1513 15; emulator files friends-two-user 8, trades-two-user 1, stand-in-label-h1810 2, whats-new-h1507 7; every camera file passes except `camera-scan-low-confidence-h1710` (known H-1779). With these, no verdict is pending any more.
