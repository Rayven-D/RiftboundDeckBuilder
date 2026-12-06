---
tags: [sessions]
---
# Session Log

Newest first. One short entry per working session.

Older entries: [[Session Log 2026-12-02 to 2026-12-06]], [[Session Log 2026-12-01]], [[Session Log 2026-11-26 to 2026-11-30]], [[Session Log 2026-11-25]], [[Session Log 2026-11-24 (late)]], [[Session Log 2026-11-24]], [[Session Log 2026-11-24 (day)]] and [[Session Log 2026-11-23 (early)]] (archived).

## 2026-12-06: H-864 trade pickers as the card search (builder, `claude/wizardly-bassi-41c318`)

- The trade pickers (TRADE-011 / TRADE-012) are now the brief H-830 §7.2 `app-card-search` add mode: new SPEC-014 host `trade` (`HOST_GROUPS.trade`: Domain, Type, Set; Owned off), results still one per printing (`pickSearchItems`), same counts, locked-deck reasons and Add with the polite status. `TradePickerData.catalog` added; the shared search bar itself is unchanged. [[Trade Screens Build H-834]] "Pickers (H-864)" lists the choices (*default, proposed*).
- Tests: 6 in the new `trade-picker.spec.ts`, 2 in `trade-screen.spec.ts`, 2 in `card-search.spec.ts`; the H-834 picker tests pass unchanged. Lint clean, build clean, unit 2606/2606, rules 115/115, functions 99/99, e2e on the emulators passed (its picker selectors still fit).
- Filed H-866 (spec-writer): name the trade host in SPEC-014 and the pickers' filters in SPEC-019. Screenshots: `brain/04-UI/screenshots/H-864/`.

## 2026-12-06: Friends and trades run, orchestrator (`loop/H-829-friends-trades`)

- Orchestrated parallel sub-sessions (RJ 2026-12-04): specs H-829 / H-835, UI brief H-830, builds H-836, H-831 / H-832, H-833, H-860, H-880, H-881, H-834, H-865, with the follow-ups they filed. Each branch was merged into the run branch as it passed validation; conflicts were in brain notes and `functions/src/index.ts` only (both sides kept; H-884 marked a duplicate of H-863).
- Combined checks after the H-880 merge: lint, build, unit 2389/2389, rules 111/111, functions 97/97 (one earlier functions run failed 74 tests right after the unit run, then passed twice unchanged: emulator start-up, not a code fault). Final checks (validator, H-865 on 3613a02): unit 2596/2596, rules 115/115, functions 99/99, e2e:emulators 1/1 (two-user trade).
- Open: H-864 (P2), H-845 (P3); RJ items in [[Current State]] "Waiting on RJ".

## 2026-12-06: H-865 friend pages on a cold load (builder, `claude/wizardly-bassi-41c318`)

- Root cause fixed in `FriendViews`: it clears every view only on a real account switch (uid A → B) or sign-out (uid → null), not when the first uid arrives at session restore (null → uid). Each clear bumps an epoch and drops calls in flight, so an answer for the old account is never stored under the new one. Friend pages also open the view again after a switch; the trade editor's re-open-an-emptied-view workaround is removed. [[Friend Pages Build H-860]], [[Trade Screens Build H-834]].
- Tests (FRND-068): 5 new in `friend-space.spec.ts` (answer then uid, uid while in flight, switch re-opens, switch in flight never stores the old answer, sign-out clears), 2 in `trade-editor.spec.ts`; the 3 race tests fail on the old code.
- e2e on the emulators now uses `demo-rift-builder` (new `emulators` Angular configuration, `environment.emulators.ts`) and deep-links B into A's wishlist (a real cold load); passed. [[Browser Tests]].
