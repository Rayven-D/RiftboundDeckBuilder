---
tags: [loop, ui-sweep]
date: 2026-12-13
commit: acda858
---
# UI Sweep 2026-12-13: Sign-in

## Run
Branch `loop/H-1310-password-sign-in` at acda858 (PR #236), emulators build on http://localhost:4330 (worktree vibrant-bose-1ced42), Firebase emulators 9099/8080/5001. Area: the email + password sign-in surfaces (SPEC-010 section Q). Sizes 1440×900 and 390×844, light and dark, reduced motion. Model: Opus (`ui-tester`). Throwaway `@example.test` accounts, RUN `nmzgj`. Area note: [[Sign-in]].

## Result
| Area | P1 | P2 | P3 | Elements | Scenarios | Note |
|---|---|---|---|---|---|---|
| Sign-in (email + password) | 2 | 7 | 8 | ~24 | ~70 | [[Sign-in]] |

## P1 findings
- Sign-in · / · any · Set a password offline: Sign out closed the required dialog while the sign-out failed, leaving a signed-in account with no password. Fixed on the branch before the merge.
- Sign-in · / · 390 · "Page crashed" right after Set a password appeared on a new account's first email-link sign-in (1 of 4). H-1322, raised to P2.

## Disposition
- #1: fixed on this branch: Sign out and Save password disabled offline with "You're offline." (SYNC-185 (e))
- #2: H-1322 (raised to P2)
- #3: H-1325
- #4: fixed: a status hint under Email on the link way (SYNC-177 (d))
- #5: fixed: the DOM order follows the visual order on phones (SYNC-177)
- #6: fixed: the same status hint announces the change of way
- #7: fixed with #1
- #8: H-1326
- #9: fixed: Password row margin and the button aligned
- #10 to #17 (P3): H-1327.

## Patterns
- Offline handling was uneven across the three surfaces (no reason shown, no live recovery, sign-out allowed). Set a password is fixed; the Sign in dialog's live recovery is H-1326.
- The email link way gave no feedback. Fixed with one status line.

## Could not test
The "older session" step (the emulator never answers requires-recent-login), too-many-requests, weak-password on Set a password, Google, and a real phone swipe.

## Board rows filed
H-1325, H-1326, H-1327; H-1322 updated. Inventory: in the area note's "Inventory additions" (not merged into Coverage.md here, because another session's sweep is editing it today).
