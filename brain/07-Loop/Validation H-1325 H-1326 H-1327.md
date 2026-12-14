---
tags: [loop, validation]
---
# Validation H-1325 H-1326 H-1327

2026-12-14 · H-1325, H-1326, H-1327 (builder; UI Sweep 2026-12-13 sign-in items, [[Sign-in]] #3, #8, #10 to #17; [[Accounts and Sync]] SPEC-010 0.38.2 → 0.38.3, SYNC-177, 178, 179, 185, Open question 36 (a) to (h)) on `loop/board-2026-12-14-1040`, uncommitted changes against HEAD 17ffda8f · **FAIL** · checks: Accept of all three rows, V-008 (web), V-009, V-010, V-011, L-001, L-002, L-003, L-007, L-011, L-014, L-019, L-023, L-024 (e2e grep), L-030 · 1 failure

**Failures**
- runtime / spec-drift (H-1502): SYNC-185 and H-1327 (14) say Set a password's read-only **Email address** is "in the muted text colour". The new `.fixed-email { color: var(--color-text-muted) }` rule loses to Material's input colour. Input: an email-link account in the emulators opens Set a password, light theme, at 1440 and at 390. Expected: the input's computed `color` is `--color-text-muted` (#56606b = rgb(86, 96, 107)). Actual: rgb(22, 29, 27) at both widths, the same colour as the editable New password field. In the screenshot the field still looks editable, which was finding #14. The Tab-order half works: `tabindex="-1"`, and Tab cycles Show password, Sign out, Save password, New password, never Email address. The unit test checks only `tabIndex`.

**Passed**
- H-1325 Accept: the unit test "a wrong password submitted before the opening focus has run ends with focus in Password" passes. With the `acted` guard removed (a temporary mutation, then restored byte for byte), it and the "typing alone" test fail (2 of 11), so the test catches the race. The e2e at 1440 ran 5 repeats of open, fill and Enter at once, with no wait for the heading. Focus was in Password with the mismatch line each time, and still there 600 ms later, past the enter animation. `signInDialogConfig` has `autoFocus: false`. With nothing typed, the opening focus lands in Email address at 1440 and at 390 (my run).
- H-1326 Accept: `online` is `Signal<boolean>` (`sync.service.ts` passes `this.online`). The unit test flips false → true → false. In my emulator run at 1440, `setOffline(true)`, then open Sign in and fill both fields: "You're offline." is shown and Sign in is `aria-disabled`. After `setOffline(false)`, the line goes and Sign in, Forgot password? and Email me a sign-in link are enabled. SYNC-177 says the dialog follows the connection.
- H-1327: (10) SYNC-179 now says (c) and (d) mark and focus Email address. The unit test "SYNC-179 (c)" and my 390 e2e agree: Email address is focused with `aria-invalid="true"`. (11) The new text "An account already uses this email. Choose Sign in below, then Forgot password? to set a password." matches the code, the spec and the e2e. At 390 the Sign in text button sits below the error line (error bottom 675, button top 691). (12) The status clears on edit (unit test). (13) The hint shows after blur and goes once the address has an @ (unit test). The Chrome AX description of Email address is "Enter a valid email address." at 1440 and at 390. (15) Every `aria-describedby` in the dialogs lists each id once: Create account's Password has `pw-hint-1` and its AX description is "At least 8 characters." once; New password's AX description is "At least 8 characters.". (16) Both dialogs have a single name, "Show password", with `pressed` false → true in Chrome's AX tree (CDP `getFullAXTree`), the same pattern as the Dark theme button (`theme-toggle.ts`). (17) Answered here, since no CSS changed: the builder's e2e shows the fine print and the Create account hint keep at least 12 px above the actions at 1440 and at 390. My run measured Set a password's hint 20 px above the actions at both widths. The 0 to 4 px the sweep saw no longer happens.
- V-008 web: full `ng test` 228 files / 3693 tests passed, exit 0, no `NG0` code or unhandled error (L-002). The 6 new and changed specs alone pass 118/118. `ng lint` is clean.
- Emulator e2e (JDK 21, `FUNCTIONS_DISCOVERY_TIMEOUT=60`, one Playwright run): `password-sign-in.emu.ts` 13/13 plus my 6 temporary checks, 19 passed. The temporary file was deleted afterwards. No PNG changed (`git diff --name-only -- '*.png'` is empty), and the emulators and ng serve exited with `emulators:exec` (no listener on 4320, 9099, 8080 or 5001).
- L-001 pins (scripted, Depends-on lines joined): every live depth-0 Depends-on and `pins:` cites SPEC-010 at 0.38.3 (Camera Card Scan, Collection Import, Friends and Visibility, Home Page, Physical Copies and Folders, Test Data, Trades, Wishlist, Your Decks Ownership View). The hits at older versions are history clauses in "Pin check" notes or changelog lines. Shared Cards and Lock-in (v0.19.1) is `superseded`. In the [[Spec Index]], every changed cell moves only the current SPEC-010 pin. The SPEC-010 row keeps the 0.38.2 history after the new 0.38.3 clause. Open board rows have no stale SPEC-010 pin: H-1179 is at 0.38.3, and H-132 and H-1130 cite v0.12 as history.
- L-019: paren counts on the Depends-on and `pins:` lines are unchanged from base in every edited spec (for example, Wishlist 58/58 and Physical Copies 40/40).
- L-011: every new clause is labelled *default, proposed*, and none claims RJ's words. RJ's "Bugs + all copy as proposed" is cited only for what it covers. Open question 36 (a) to (h) lists each one, the changelog line names them, and the SYNC-177 source column adds them.
- L-014 / L-024: none of the old strings ("Sign in, or use Forgot password? to set a password.", a flipping "Hide password") is left in live specs, `brain/04-UI`, `web/src` or `web/e2e`. The only remaining "Hide password" is the null assertion in the unit test.
- L-007 / L-003: test titles name SYNC-177 (15), SYNC-178 (2), SYNC-179 (7), SYNC-185 (10), H-1325 (6), H-1326 (2), and H-1327 (11) to (17) one each. (10) is covered by "SYNC-179 (c) an email already in use marks the email field".
- V-009: the new wikilink [[Sweep 2026-12-13 Sign-in]] resolves. V-010: no metagame terms. V-011: no Firebase import outside the adapters.

**Notes (not failures)**
- The [[Spec Index]] SPEC-010 cell names Open question 36 (g) as "Create account's email errors mark and focus Email address". It does not say that the email-in-use text is new too; the changelog line does.
- [[Home Page]] line 33 (Summary) still says "owned by [[Accounts and Sync]] 0.35 SYNC-104 (e)". That is a dated v0.1.5 statement and was already stale before this change.
- The Accept of H-1327 says "answered in the note", but [[Sign-in]] was not edited; this note records the answer to (17).

## Retry 1

2026-12-14 · H-1325, H-1326, H-1327, H-1502 · **PASS** · checks: H-1502 Accept, a re-measure in Chrome (light and dark, 1440 and 390), `password-sign-in.emu.ts`, a mutation check of the new e2e, core/sync unit specs, `ng lint`, L-030 · 0 failures

**Fix:** Set a password's `mat-form-field` has the class `fixed-email-field`, which sets Material's token `--mat-form-field-outlined-input-text-color: var(--color-text-muted)` (no `!important`). The e2e has a new test, "H-1327 (14)", at 1440 and 390.

**Passed**
- Computed colours in Chrome (emulators, an email-link account opening Set a password; my temporary file was deleted afterwards). Light, at 1440 and 390: the read-only Email address is rgb(86, 96, 107), which equals `--color-text-muted`; New password is rgb(22, 29, 27). Dark (`colorScheme: 'dark'`), at 1440 and 390: Email address is rgb(156, 165, 175), which equals `--color-text-muted`; New password is rgb(221, 228, 225). `tabindex="-1"` in all four runs. Contrast on the dialog surface stays above 4.5:1: about 6.3:1 on white and about 6.4:1 on rgb(38, 43, 49).
- `password-sign-in.emu.ts`: 15/15, plus my 4 colour checks (19 passed; JDK 21, `FUNCTIONS_DISCOVERY_TIMEOUT=60`).
- Mutation check: I put back the first-pass CSS (`.fixed-email { color: var(--color-text-muted) }`, no token) and ran `-g "H-1327 \(14\)"`. It failed: expected "rgb(86, 96, 107)", received "rgb(22, 29, 27)". Then I restored `sync-dialogs.ts` and confirmed it matches byte for byte (`cmp`).
- Unit specs `src/app/core/sync/**`: 13 files / 220 tests pass, no `NG0`. `ng lint` is clean.
- `git diff --name-only -- '*.png'` is empty. Nothing is listening on 4320, 9099, 8080 or 5001.

The two notes from the first pass are still open: the Spec Index cell does not mention the new email-in-use text, and Home Page line 33 was already stale.
